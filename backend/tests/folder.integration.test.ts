import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { checkPagination } from "./pagination.helper.js";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl || new URL(databaseUrl).pathname !== "/docstack_test") {
  throw new Error("Integration tests must use the docstack_test database");
}

const ORIGIN = "http://localhost:5173";

process.env.FRONTEND_ORIGIN = ORIGIN;
process.env.NODE_ENV = "test";

const { default: app } = await import("../src/app.js");
const { db } = await import("../src/config/database.js");

let server: Server;
let baseUrl: string;
const userIds: string[] = [];
const workspaceIds: string[] = [];

const password = "TestPassword123!";

async function request(
  method: string,
  path: string,
  body?: unknown,
  cookie?: string
): Promise<Response> {
  const headers = new Headers({ Origin: ORIGIN });

  if (body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (cookie) {
    headers.set("Cookie", cookie);
  }

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function registerAndLogin(label: string): Promise<{
  id: string;
  cookie: string;
}> {
  const email = `${label}-${randomUUID()}@example.com`;

  const registration = await request("POST", "/auth/register", {
    name: "Folder Test User",
    email,
    password,
  });

  assert.equal(registration.status, 201);
  const user = (await registration.json()) as { id: string };
  userIds.push(user.id);

  const login = await request("POST", "/auth/login", { email, password });
  assert.equal(login.status, 200);

  const setCookie = login.headers.get("set-cookie");
  assert.ok(setCookie);

  return { id: user.id, cookie: setCookie.split(";")[0]! };
}

type FolderBody = {
  id: string;
  name: string;
  repositoryId: string;
  parentFolderId: string | null;
};

let workspaceId: string;
let viewer: { id: string; cookie: string };
let editor: { id: string; cookie: string };
let owner: { id: string; cookie: string };
let outsider: { id: string; cookie: string };

before(async () => {
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
    server.once("error", reject);
  });

  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  owner = await registerAndLogin("folder-owner");
  outsider = await registerAndLogin("folder-outsider");
  viewer = await registerAndLogin("folder-viewer");
  editor = await registerAndLogin("folder-editor");

  const response = await request("POST", "/workspaces", { name: "Folder Tests" }, owner.cookie);
  assert.equal(response.status, 201);
  workspaceId = ((await response.json()) as { id: string }).id;
  workspaceIds.push(workspaceId);

  await db.orm.public.WorkspaceMember.create({ workspaceId, userId: viewer.id, role: "VIEWER" });
  await db.orm.public.WorkspaceMember.create({ workspaceId, userId: editor.id, role: "EDITOR" });
});

after(async () => {
  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }

    for (const id of workspaceIds) {
      await db.orm.public.Workspace.where({ id }).deleteAll();
    }

    for (const id of userIds) {
      await db.orm.public.User.where({ id }).deleteAll();
    }
  } finally {
    await db.close();
  }
});

// Give each test its own repository so tests can run in any order.
async function createRepository(): Promise<string> {
  const repository = await db.orm.public.Repository.create({
    workspaceId,
    name: `Test Repository ${randomUUID()}`,
    description: null,
  });
  return repository.id;
}

function folderPath(repositoryId: string): string {
  return `/repositories/${repositoryId}/folders`;
}

async function createRoot(repositoryId: string): Promise<FolderBody> {
  const response = await request("POST", folderPath(repositoryId), { name: "  Notes  " }, owner.cookie);
  assert.equal(response.status, 201);
  return (await response.json()) as FolderBody;
}

test("Folder endpoints require authentication", async () => {
  const path = folderPath(await createRepository());
  assert.equal((await request("GET", path)).status, 401);
  assert.equal((await request("POST", path, { name: "Notes" })).status, 401);
});

test("Creating a folder validates the name and rejects unexpected fields", async () => {
  const path = folderPath(await createRepository());
  for (const body of [
    {}, { name: "" }, { name: "   " }, { name: 123 },
    { name: "x".repeat(101) }, { name: "Ok", extra: true },
  ]) {
    const response = await request("POST", path, body, owner.cookie);
    assert.equal(response.status, 400, JSON.stringify(body));
  }
});

test("Creating a folder rejects a malformed parent ID", async () => {
  const path = folderPath(await createRepository());
  const response = await request("POST", path, { name: "Notes", parentFolderId: "abc" }, owner.cookie);
  assert.equal(response.status, 400);
});

test("Owner can create a root folder with a trimmed name", async () => {
  const id = await createRepository();
  const folder = await createRoot(id);
  assert.ok(folder.id);
  assert.equal(folder.name, "Notes");
  assert.equal(folder.repositoryId, id);
  assert.equal(folder.parentFolderId, null);
});

test("Owner can create a nested folder", async () => {
  const id = await createRepository();
  const parent = await createRoot(id);
  const response = await request("POST", folderPath(id), {
    name: "Week 1",
    parentFolderId: parent.id,
  }, owner.cookie);
  assert.equal(response.status, 201);
  const child = (await response.json()) as FolderBody;
  assert.equal(child.parentFolderId, parent.id);
  assert.equal(child.repositoryId, id);
  assert.notEqual(child.id, parent.id);
});

test("Listing folders returns only folders in the requested repository", async () => {
  const id = await createRepository();
  const folder = await createRoot(id);
  await createRoot(await createRepository());
  const response = await request("GET", folderPath(id), undefined, owner.cookie);
  assert.equal(response.status, 200);
  const rows = (await response.json()) as FolderBody[];
  assert.deepEqual(rows.map(row => row.id), [folder.id]);
});

test("Non-members cannot list or create folders", async () => {
  const path = folderPath(await createRepository());
  assert.equal((await request("GET", path, undefined, outsider.cookie)).status, 403);
  assert.equal((await request("POST", path, { name: "Notes" }, outsider.cookie)).status, 403);
});

test("Viewers can list folders", async () => {
  const id = await createRepository();
  const folder = await createRoot(id);
  const response = await request("GET", folderPath(id), undefined, viewer.cookie);
  assert.equal(response.status, 200);
  const rows = (await response.json()) as FolderBody[];
  assert.deepEqual(rows.map(row => row.id), [folder.id]);
});

test("Viewers cannot create folders", async () => {
  const path = folderPath(await createRepository());
  const response = await request("POST", path, { name: "Notes" }, viewer.cookie);
  assert.equal(response.status, 403);
});

test("Editors can create folders", async () => {
  const id = await createRepository();
  const response = await request("POST", folderPath(id), { name: "Notes" }, editor.cookie);
  assert.equal(response.status, 201);
  assert.equal(((await response.json()) as FolderBody).repositoryId, id);
});

test("Folder endpoints return 404 for a missing repository", async () => {
  const path = folderPath(randomUUID());
  assert.equal((await request("GET", path, undefined, owner.cookie)).status, 404);
  assert.equal((await request("POST", path, { name: "Notes" }, owner.cookie)).status, 404);
});

test("A missing parent folder returns 404", async () => {
  const path = folderPath(await createRepository());
  const response = await request("POST", path, {
    name: "Week 1",
    parentFolderId: randomUUID(),
  }, owner.cookie);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { message: "Parent folder not found in this repository" });
});

test("A parent from another repository is rejected without creating a folder", async () => {
  const parent = await createRoot(await createRepository());
  const path = folderPath(await createRepository());
  const response = await request("POST", path, {
    name: "Week 1",
    parentFolderId: parent.id,
  }, owner.cookie);
  assert.equal(response.status, 404);
  const listing = await request("GET", path, undefined, owner.cookie);
  assert.equal(listing.status, 200);
  assert.deepEqual(await listing.json(), []);
});

test("Editors can rename a folder; viewers and outsiders cannot", async () => {
  const folder = await createRoot(await createRepository());
  const path = `/folders/${folder.id}`;
  assert.equal((await request("PATCH", path, { name: "No" }, viewer.cookie)).status, 403);
  assert.equal((await request("PATCH", path, { name: "No" }, outsider.cookie)).status, 404);
  assert.equal((await request("PATCH", path, { name: "   " }, editor.cookie)).status, 400);
  const response = await request("PATCH", path, { name: " Plans " }, editor.cookie);
  assert.equal(response.status, 200);
  assert.equal(((await response.json()) as { name: string }).name, "Plans");
});

test("Deleting a folder removes subfolders and soft-deletes their files", async () => {
  const repositoryId = await createRepository();
  const root = await createRoot(repositoryId);
  const child = await db.orm.public.Folder.create({ repositoryId, parentFolderId: root.id, name: "Child" });
  const file = await db.orm.public.File.create({ repositoryId, folderId: child.id, name: "a.txt" });

  assert.equal((await request("DELETE", `/folders/${root.id}`, undefined, viewer.cookie)).status, 403);
  assert.equal((await request("DELETE", `/folders/${root.id}`, undefined, owner.cookie)).status, 204);
  assert.equal((await db.orm.public.Folder.where({ repositoryId }).all()).length, 0);
  assert.equal((await db.orm.public.File.where({ id: file.id }).first())?.isDeleted, true);
});

test("File and repository lists include the new fields and support paging", async () => {
  const repositoryId = await createRepository();
  for (const name of ["a.txt", "b.txt"]) {
    const form = new FormData();
    form.set("file", new Blob(["hello"], { type: "text/plain" }), name);
    const uploaded = await fetch(`${baseUrl}/repositories/${repositoryId}/files`, {
      method: "POST", headers: { Origin: ORIGIN, Cookie: owner.cookie }, body: form,
    });
    assert.equal(uploaded.status, 201);
  }
  const listed = await request("GET", `/repositories/${repositoryId}/files?limit=1`, undefined, viewer.cookie);
  const files = (await listed.json()) as { sizeBytes: string; versionNumber: number; uploader: { id: string } }[];
  assert.equal(files.length, 1);
  assert.equal(files[0]?.sizeBytes, "5");
  assert.equal(files[0]?.versionNumber, 1);
  assert.equal(files[0]?.uploader.id, owner.id);
  assert.equal((await request("GET", `/repositories/${repositoryId}/files?limit=0`, undefined, owner.cookie)).status, 400);

  const repos = await request("GET", `/workspaces/${workspaceId}/repositories`, undefined, owner.cookie);
  const repo = ((await repos.json()) as { id: string; fileCount: number }[]).find((r) => r.id === repositoryId);
  assert.equal(repo?.fileCount, 2);
});

test("Folder listing supports pagination", async () => {
  const repositoryId = await createRepository();

  for (let i = 1; i <= 3; i++) {
    const response = await request(
      "POST",
      folderPath(repositoryId),
      { name: `Pagination Folder ${i}` },
      owner.cookie
    );

    assert.equal(response.status, 201);
  }

  await checkPagination(query =>
    request(
      "GET",
      `${folderPath(repositoryId)}${query}`,
      undefined,
      owner.cookie
    )
  );
});