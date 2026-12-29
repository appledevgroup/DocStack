import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { checkPagination } from "./pagination.helper.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || new URL(databaseUrl).pathname !== "/docstack_test") {
  throw new Error("Repository tests must use the isolated docstack_test database");
}
const origin = "http://localhost:5173";
process.env.FRONTEND_ORIGIN = origin;
process.env.NODE_ENV = "test";
const { default: app } = await import("../src/app.js");
const { db } = await import("../src/config/database.js");
const { createSession } = await import("../src/services/session.service.js");

const ids = {
  owner: randomUUID(),
  editor: randomUUID(),
  viewer: randomUUID(),
  outsider: randomUUID(),
  removedEditor: randomUUID(),
  demotedEditor: randomUUID(),
  workspace: randomUUID(),
  otherWorkspace: randomUUID(),
};

const users = [ids.owner, ids.editor, ids.viewer, ids.outsider, ids.removedEditor, ids.demotedEditor];
const cookies: Record<string, string> = {};
let server: Server;
let baseUrl: string;

type Repo = {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdAt: string;
};

before(async () => {
  for (const id of users) {
    await db.orm.public.User.create({
      id,
      name: `test-${id}`,
      email: `${id}@test.invalid`,
      passwordHash: "test-only",
    });
    const session = await createSession(id);
    cookies[id] = `docstack_session=${session.token}`;
  }

  await db.orm.public.Workspace.create({ id: ids.workspace, name: "repo test", ownerId: ids.owner });
  await db.orm.public.Workspace.create({ id: ids.otherWorkspace, name: "other repo test", ownerId: ids.editor });

  for (const [workspaceId, userId, role] of [
    [ids.workspace, ids.owner, "OWNER"],
    [ids.workspace, ids.editor, "EDITOR"],
    [ids.workspace, ids.viewer, "VIEWER"],
    [ids.workspace, ids.removedEditor, "EDITOR"],
    [ids.workspace, ids.demotedEditor, "EDITOR"],
    [ids.otherWorkspace, ids.editor, "OWNER"],
  ] as const) {
    await db.orm.public.WorkspaceMember.create({ workspaceId, userId, role });
  }

  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});

after(async () => {
  try {
    if (server) {
      await new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve()))
      );
    }
    for (const workspaceId of [ids.workspace, ids.otherWorkspace]) {
      await db.orm.public.Repository.where({ workspaceId }).deleteAll();
      await db.orm.public.ActivityLog.where({ workspaceId }).deleteAll();
      await db.orm.public.WorkspaceMember.where({ workspaceId }).deleteAll();
      await db.orm.public.Workspace.where({ id: workspaceId }).delete();
    }
    for (const id of users) await db.orm.public.User.where({ id }).delete();
  } finally {
    await db.close();
  }
});

function request(path: string, user?: string, method = "GET", body?: unknown, requestOrigin = origin) {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      Origin: requestOrigin,
      ...(user ? { Cookie: cookies[user]! } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

const reposPath = (workspaceId: string) => `/workspaces/${workspaceId}/repositories`;

test("owners and editors can create repositories, viewers cannot", async () => {
  const asOwner = await request(reposPath(ids.workspace), ids.owner, "POST", {
    name: "owner repo",
    description: "made by owner",
  });
  assert.equal(asOwner.status, 201);
  const created = (await asOwner.json()) as Repo;
  assert.equal(created.name, "owner repo");
  assert.equal(created.description, "made by owner");
  assert.equal(created.workspaceId, ids.workspace);

  const asEditor = await request(reposPath(ids.workspace), ids.editor, "POST", { name: "editor repo" });
  assert.equal(asEditor.status, 201);
  assert.equal(((await asEditor.json()) as Repo).description, null);

  const asViewer = await request(reposPath(ids.workspace), ids.viewer, "POST", { name: "viewer repo" });
  assert.equal(asViewer.status, 403);
});

test("Repository listing supports pagination", async () => {
  for (let i = 1; i <= 3; i++) {
    const response = await request(
      reposPath(ids.workspace),
      ids.owner,
      "POST",
      { name: `Pagination Repository ${i}` }
    );

    assert.equal(response.status, 201);
  }

  await checkPagination(query =>
    request(`${reposPath(ids.workspace)}${query}`, ids.owner)
  );
});

test("any member can list and fetch, and the results are scoped to the workspace", async () => {
  const listing = await request(reposPath(ids.workspace), ids.viewer);
  assert.equal(listing.status, 200);
  const list = (await listing.json()) as Repo[];
  assert.ok(list.length >= 2);
  assert.ok(list.every((repo) => repo.workspaceId === ids.workspace));
  assert.ok(list.some((repo) => repo.name === "owner repo"));

  const one = await request(`/repositories/${list[0]!.id}`, ids.viewer);
  assert.equal(one.status, 200);
  assert.equal(((await one.json()) as Repo).id, list[0]!.id);
});

test("a repository in another workspace is not reachable by non-members", async () => {
  const made = await request(reposPath(ids.otherWorkspace), ids.editor, "POST", { name: "private repo" });
  assert.equal(made.status, 201);
  const secret = (await made.json()) as Repo;

  // The owner of the first workspace is not a member of the other one.
  assert.equal((await request(`/repositories/${secret.id}`, ids.owner)).status, 403);
  assert.equal((await request(reposPath(ids.otherWorkspace), ids.owner)).status, 403);

  const mine = (await (await request(reposPath(ids.workspace), ids.owner)).json()) as Repo[];
  assert.ok(!mine.some((repo) => repo.id === secret.id));
});

test("outsiders and anonymous users are rejected", async () => {
  assert.equal((await request(reposPath(ids.workspace))).status, 401);
  assert.equal((await request(reposPath(ids.workspace), ids.outsider)).status, 403);
  assert.equal(
    (await request(reposPath(ids.workspace), ids.outsider, "POST", { name: "sneaky" })).status,
    403
  );
  const list = (await (await request(reposPath(ids.workspace), ids.owner)).json()) as Repo[];
  assert.equal((await request(`/repositories/${list[0]!.id}`, ids.outsider)).status, 403);
  assert.equal((await request(`/repositories/${list[0]!.id}`)).status, 401);
});

test("input is validated and missing things return 404", async () => {
  assert.equal((await request(reposPath(ids.workspace), ids.owner, "POST", { name: "" })).status, 400);
  assert.equal((await request(reposPath(ids.workspace), ids.owner, "POST", { name: "   " })).status, 400);
  assert.equal(
    (await request(reposPath(ids.workspace), ids.owner, "POST", { name: "x", hacker: "yes" })).status,
    400
  );
  assert.equal(
    (await request(reposPath(ids.workspace), ids.owner, "POST", { name: "x".repeat(101) })).status,
    400
  );

  const missing = randomUUID();
  assert.equal((await request(reposPath(missing), ids.owner)).status, 404);
  assert.equal((await request(`/repositories/${missing}`, ids.owner)).status, 404);
});

test("a request from an unapproved origin is rejected", async () => {
  const res = await request(reposPath(ids.workspace), ids.owner, "POST", { name: "bad origin" }, "https://bad.example");
  assert.equal(res.status, 403);
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("creation is rejected if the member is removed while it waits for the workspace lock", async () => {
  let pending: ReturnType<typeof request> | undefined;

  await db.transaction(async (tx) => {
    // Plays the part of an owner removing a member: hold the workspace lock,
    // start the create request, then remove the member before releasing.
    await tx.orm.public.Workspace.where({ id: ids.workspace }).forUpdate().first();
    pending = request(reposPath(ids.workspace), ids.removedEditor, "POST", { name: "created during removal" });
    await sleep(300); // give the request time to reach the lock
    await tx.orm.public.WorkspaceMember.where({ workspaceId: ids.workspace, userId: ids.removedEditor }).delete();
  });

  assert.equal((await pending!).status, 403);
  const created = await db.orm.public.Repository
    .where({ workspaceId: ids.workspace, name: "created during removal" })
    .all();
  assert.equal(created.length, 0);
});

test("creation is rejected if the member is demoted to viewer while it waits for the workspace lock", async () => {
  let pending: ReturnType<typeof request> | undefined;

  await db.transaction(async (tx) => {
    await tx.orm.public.Workspace.where({ id: ids.workspace }).forUpdate().first();
    pending = request(reposPath(ids.workspace), ids.demotedEditor, "POST", { name: "created during demotion" });
    await sleep(300);
    await tx.orm.public.WorkspaceMember
      .where({ workspaceId: ids.workspace, userId: ids.demotedEditor })
      .update({ role: "VIEWER" });
  });

  assert.equal((await pending!).status, 403);
  const created = await db.orm.public.Repository
    .where({ workspaceId: ids.workspace, name: "created during demotion" })
    .all();
  assert.equal(created.length, 0);
});