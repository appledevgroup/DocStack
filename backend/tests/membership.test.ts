import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { checkPagination } from "./pagination.helper.js";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || new URL(databaseUrl).pathname !== "/docstack_test") {
  throw new Error("Membership tests must use the isolated docstack_test database");
}
const origin = "http://localhost:5173";
process.env.FRONTEND_ORIGIN = origin;
process.env.NODE_ENV = "test";
const { default: app } = await import("../src/app.js");
const { db } = await import("../src/config/database.js");
const { createSession } = await import("../src/services/session.service.js");
const ids = { owner: randomUUID(), editor: randomUUID(), viewer: randomUUID(), outsider: randomUUID(), workspace: randomUUID(), otherWorkspace: randomUUID() };
const users = [ids.owner, ids.editor, ids.viewer, ids.outsider];
const cookies: Record<string, string> = {};
let server: Server;
let baseUrl: string;

before(async () => {
  for (const id of users) {
    await db.orm.public.User.create({ id, name: `test-${id}`, email: `${id}@test.invalid`, passwordHash: "test-only" });
    const session = await createSession(id);
    cookies[id] = `docstack_session=${session.token}`;
  }
  await db.orm.public.Workspace.create({ id: ids.workspace, name: "membership test", ownerId: ids.owner });
  await db.orm.public.Workspace.create({ id: ids.otherWorkspace, name: "other workspace", ownerId: ids.editor });
  for (const [workspaceId, userId, role] of [[ids.workspace, ids.owner, "OWNER"], [ids.workspace, ids.editor, "EDITOR"], [ids.workspace, ids.viewer, "VIEWER"], [ids.otherWorkspace, ids.editor, "OWNER"], [ids.otherWorkspace, ids.owner, "VIEWER"]] as const) {
    await db.orm.public.WorkspaceMember.create({ workspaceId, userId, role });
  }
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => { server.once("listening", resolve); server.once("error", reject); });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/workspaces`;
});

after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
    for (const workspaceId of [ids.workspace, ids.otherWorkspace]) {
      await db.orm.public.ActivityLog.where({ workspaceId }).deleteAll();
      await db.orm.public.WorkspaceMember.where({ workspaceId }).deleteAll();
      await db.orm.public.Workspace.where({ id: workspaceId }).delete();
    }
    for (const id of users) await db.orm.public.User.where({ id }).delete();
  } finally { await db.close(); }
});

function request(workspaceId: string, path = "", user?: string, method = "GET", body?: unknown, requestOrigin = origin) {
  return fetch(`${baseUrl}/${workspaceId}/members${path}`, {
    method,
    headers: { Origin: requestOrigin, ...(user ? { Cookie: cookies[user]! } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

test("membership uses real sessions, workspace-specific roles and transactional activity", async () => {
  assert.equal((await request(ids.workspace)).status, 401);
  assert.equal((await request(ids.workspace, "", ids.outsider)).status, 403);
  const listing = await request(ids.workspace, "", ids.viewer);
  assert.equal(listing.status, 200);
  const list = await listing.json() as Array<{ id: string; name: string; role: string; joinedAt: string }>;
  assert.equal(list.length, 3);
  await checkPagination(query =>
  request(ids.workspace, query, ids.viewer)
);
  assert.deepEqual(Object.keys(list[0]!).sort(), ["id", "joinedAt", "name", "role"]);
  // A user who owns one workspace is only a viewer in the other.
  assert.equal((await request(ids.otherWorkspace, `/${ids.editor}`, ids.owner, "DELETE")).status, 403);
  assert.equal((await request(ids.workspace, `/${ids.viewer}`, ids.editor, "PATCH", { role: "EDITOR" })).status, 403);
  assert.equal((await request(ids.workspace, `/${ids.owner}`, ids.owner, "DELETE")).status, 403);
  assert.equal((await request(ids.workspace, `/${ids.owner}`, ids.owner, "PATCH", { role: "VIEWER" })).status, 403);
  assert.equal((await request(ids.workspace, `/${ids.viewer}`, ids.owner, "PATCH", { role: "OWNER" })).status, 400);
  assert.equal((await request(ids.workspace, `/${ids.outsider}`, ids.owner, "DELETE")).status, 404);
  assert.equal((await request(ids.workspace, `/${ids.viewer}`, ids.owner, "PATCH", { role: "EDITOR" }, "https://bad.example")).status, 403);
  const changed = await request(ids.workspace, `/${ids.viewer}`, ids.owner, "PATCH", { role: "EDITOR" });
  assert.equal(changed.status, 200);
  assert.equal((await changed.json() as { role: string }).role, "EDITOR");
  const pendingToken = randomBytes(32).toString("hex");
  const pending = await db.orm.public.Invitation.create({
    workspaceId: ids.workspace, inviterId: ids.owner, email: `${ids.viewer}@test.invalid`, role: "VIEWER",
    tokenHash: createHash("sha256").update(pendingToken).digest("hex"),
    expiresAt: new Date(Date.now() + 60_000), acceptedAt: null, revokedAt: null,
  });
  const other = await db.orm.public.Invitation.create({
    workspaceId: ids.otherWorkspace, inviterId: ids.editor, email: `${ids.viewer}@test.invalid`, role: "VIEWER",
    tokenHash: createHash("sha256").update(randomBytes(32)).digest("hex"),
    expiresAt: new Date(Date.now() + 60_000), acceptedAt: null, revokedAt: null,
  });
  assert.equal((await request(ids.workspace, `/${ids.viewer}`, ids.owner, "DELETE")).status, 204);
  assert.equal((await request(ids.workspace, "", ids.viewer)).status, 403);
  assert.ok((await db.orm.public.Invitation.where({ id: pending.id }).first())?.revokedAt);
  assert.equal((await db.orm.public.Invitation.where({ id: other.id }).first())?.revokedAt, null);
  const accept = (token: string) => fetch(baseUrl.replace(/\/workspaces$/, "/invitations/accept"), {
    method: "POST", headers: { Origin: origin, Cookie: cookies[ids.viewer]!, "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  assert.equal((await accept(pendingToken)).status, 409);
  // A new invitation explicitly issued after removal can still be accepted.
  const { createInvitation } = await import("../src/services/invitation.service.js");
  const fresh = await createInvitation(ids.workspace, ids.owner, { email: `${ids.viewer}@test.invalid`, role: "VIEWER" });
  assert.equal((await accept(fresh.token)).status, 200);
  assert.equal((await request(ids.workspace, "", ids.viewer)).status, 200);
  const logs = await db.orm.public.ActivityLog.where({ workspaceId: ids.workspace }).all();
  assert.deepEqual(logs.map((log) => log.actionType).sort(), ["MEMBER_ADD", "MEMBER_REMOVE", "ROLE_CHANGE"]);
  // Removal and acceptance must be safe regardless of which request takes the lock first.
  const racing = await createInvitation(ids.workspace, ids.owner, { email: `${ids.viewer}@test.invalid`, role: "EDITOR" });
  const [removed, accepted] = await Promise.all([
    request(ids.workspace, `/${ids.viewer}`, ids.owner, "DELETE"),
    accept(racing.token),
  ]);
  assert.equal(removed.status, 204);
  assert.equal(accepted.status, 409);
  assert.equal((await request(ids.workspace, "", ids.viewer)).status, 403);
});
