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
    name: "Workspace Test User",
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

type WorkspaceBody = {
  id: string;
  name: string;
  ownerId: string;
  role: string;
  createdAt: string;
  joinedAt: string;
  memberCount?: number;
};

let owner: { id: string; cookie: string };
let outsider: { id: string; cookie: string };

before(async () => {
  await new Promise<void>((resolve, reject) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
    server.once("error", reject);
  });

  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

  owner = await registerAndLogin("ws-owner");
  outsider = await registerAndLogin("ws-outsider");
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

test("Workspace endpoints require authentication", async () => {
  assert.equal((await request("GET", "/workspaces")).status, 401);
  assert.equal(
    (await request("POST", "/workspaces", { name: "No Auth" })).status,
    401
  );
  assert.equal((await request("GET", `/workspaces/${randomUUID()}`)).status, 401);
});

test("Creating a workspace validates input", async () => {
  for (const body of [{}, { name: "   " }, { name: "x".repeat(101) }, { name: "Ok", extra: 1 }]) {
    const response = await request("POST", "/workspaces", body, owner.cookie);
    assert.equal(response.status, 400, JSON.stringify(body));
  }
});

test("Owner can create, list and read a workspace; outsiders cannot", async () => {
  const createResponse = await request(
    "POST",
    "/workspaces",
    { name: "  Team Docs  " },
    owner.cookie
  );

  assert.equal(createResponse.status, 201);
  const created = (await createResponse.json()) as WorkspaceBody;
  workspaceIds.push(created.id);

  assert.equal(created.name, "Team Docs");
  assert.equal(created.ownerId, owner.id);
  assert.equal(created.role, "OWNER");

  const membership = await db.orm.public.WorkspaceMember
    .where({ workspaceId: created.id, userId: owner.id })
    .first();
  assert.equal(membership?.role, "OWNER");

  const listResponse = await request("GET", "/workspaces", undefined, owner.cookie);
  assert.equal(listResponse.status, 200);
  const listed = (await listResponse.json()) as WorkspaceBody[];
  assert.deepEqual(listed.map((w) => w.id), [created.id]);
  assert.equal(listed[0]!.role, "OWNER");

  const getResponse = await request(
    "GET",
    `/workspaces/${created.id}`,
    undefined,
    owner.cookie
  );
  assert.equal(getResponse.status, 200);
  const fetched = (await getResponse.json()) as WorkspaceBody;
  assert.equal(fetched.id, created.id);
  assert.equal(fetched.role, "OWNER");
  assert.equal(fetched.memberCount, 1);

  const outsiderList = await request("GET", "/workspaces", undefined, outsider.cookie);
  assert.equal(outsiderList.status, 200);
  assert.deepEqual(await outsiderList.json(), []);

  const outsiderGet = await request(
    "GET",
    `/workspaces/${created.id}`,
    undefined,
    outsider.cookie
  );
  assert.equal(outsiderGet.status, 403);

  const missing = await request(
    "GET",
    `/workspaces/${randomUUID()}`,
    undefined,
    owner.cookie
  );
  assert.equal(missing.status, 404);
});

test("Members see the workspace with their own role", async () => {
  const createResponse = await request(
    "POST",
    "/workspaces",
    { name: "Shared" },
    owner.cookie
  );
  const created = (await createResponse.json()) as WorkspaceBody;
  workspaceIds.push(created.id);

  const viewer = await registerAndLogin("ws-viewer");
  await db.orm.public.WorkspaceMember.create({
    workspaceId: created.id,
    userId: viewer.id,
    role: "VIEWER",
  });

  const getResponse = await request(
    "GET",
    `/workspaces/${created.id}`,
    undefined,
    viewer.cookie
  );
  assert.equal(getResponse.status, 200);
  const fetched = (await getResponse.json()) as WorkspaceBody;
  assert.equal(fetched.role, "VIEWER");
  assert.equal(fetched.ownerId, owner.id);
  assert.equal(fetched.memberCount, 2);

  const listResponse = await request("GET", "/workspaces", undefined, viewer.cookie);
  const listed = (await listResponse.json()) as WorkspaceBody[];
  assert.deepEqual(listed.map((w) => [w.id, w.role]), [[created.id, "VIEWER"]]);
});

test("Workspace listing supports pagination", async () => {
  for (let i = 1; i <= 3; i++) {
    const response = await request(
      "POST",
      "/workspaces",
      { name: `Pagination Workspace ${i}` },
      owner.cookie
    );

    assert.equal(response.status, 201);

    const workspace = (await response.json()) as WorkspaceBody;

    workspaceIds.push(workspace.id);
  }

  await checkPagination(query =>
    request("GET", `/workspaces${query}`, undefined, owner.cookie)
  );
});