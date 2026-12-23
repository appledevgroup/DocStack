import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || new URL(databaseUrl).pathname !== "/docstack_test") throw new Error("Activity tests require an isolated docstack_test database");
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";
const { default: app } = await import("../src/app.js");
const { db } = await import("../src/config/database.js");
const { createSession } = await import("../src/services/session.service.js");
const { createInvitation, acceptInvitation } = await import("../src/services/invitation.service.js");
const { readinessHandler } = await import("../src/operations/readiness.js");
const ids = { owner: randomUUID(), viewer: randomUUID(), outsider: randomUUID(), workspace: randomUUID(), other: randomUUID() };
const users = [ids.owner, ids.viewer, ids.outsider];
const cookies: Record<string, string> = {};
let server: Server;
let base: string;

before(async () => {
  for (const id of users) {
    await db.orm.public.User.create({ id, name: `User ${id}`, email: `${id}@test.invalid`, passwordHash: "not-a-real-secret" });
    cookies[id] = `docstack_session=${(await createSession(id)).token}`;
  }
  await db.orm.public.Workspace.create({ id: ids.workspace, ownerId: ids.owner, name: "Activity test" });
  await db.orm.public.Workspace.create({ id: ids.other, ownerId: ids.outsider, name: "Other" });
  await db.orm.public.WorkspaceMember.create({ workspaceId: ids.workspace, userId: ids.owner, role: "OWNER" });
  await db.orm.public.WorkspaceMember.create({ workspaceId: ids.workspace, userId: ids.viewer, role: "VIEWER" });
  await db.orm.public.WorkspaceMember.create({ workspaceId: ids.other, userId: ids.outsider, role: "OWNER" });
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => { server.once("listening", resolve); server.once("error", reject); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    for (const workspaceId of [ids.workspace, ids.other]) {
      await db.orm.public.ActivityLog.where({ workspaceId }).deleteAll();
      await db.orm.public.Invitation.where({ workspaceId }).deleteAll();
      await db.orm.public.WorkspaceMember.where({ workspaceId }).deleteAll();
      await db.orm.public.Workspace.where({ id: workspaceId }).delete();
    }
    for (const id of users) await db.orm.public.User.where({ id }).delete();
  } finally { await db.close(); }
});
function get(path: string, user?: string) { return fetch(base + path, { headers: user ? { Cookie: cookies[user]! } : {} }); }

test("activity requires a current workspace membership and supports bounded filters and pagination", async () => {
  const url = `/api/v1/workspaces/${ids.workspace}/activity`;
  assert.equal((await get(url)).status, 401);
  assert.equal((await get(url, ids.outsider)).status, 403);
  assert.equal((await get(`/api/v1/workspaces/${randomUUID()}/activity`, ids.owner)).status, 404);
  for (const query of ["limit=0", "limit=101", "offset=-1", "actionType=OTHER", "unknown=x", "limit=1&limit=2"]) assert.equal((await get(`${url}?${query}`, ids.viewer)).status, 400);
  const createdAt = new Date("2025-01-01T00:00:00Z");
  for (const [workspaceId, actorId, actionType] of [[ids.workspace, ids.owner, "UPLOAD"], [ids.workspace, ids.viewer, "UPDATE"], [ids.workspace, ids.owner, "RESTORE"], [ids.other, ids.outsider, "DELETE"]] as const) {
    await db.orm.public.ActivityLog.create({ workspaceId, actorId, actionType, targetType: "VERSION", targetId: randomUUID(), createdAt, details: { fileId: "f1", password: "must not leak", token: "must not leak" } });
  }
  const first = await get(`${url}?limit=2`, ids.viewer);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get("cache-control"), "private, no-store");
  const page1 = await first.json() as { items: Array<{ id: string; workspaceId: string; actor: { id: string; name: string }; details: Record<string, unknown> }>; nextOffset: number | null };
  assert.equal(page1.items.length, 2);
  assert.equal(page1.nextOffset, 2);
  assert.ok(page1.items.every(row => row.workspaceId === ids.workspace && row.actor.name.startsWith("User ")));
  assert.deepEqual(page1.items[0]?.details, { fileId: "f1" });
  const page2 = await (await get(`${url}?limit=2&offset=2`, ids.viewer)).json() as { items: Array<{ id: string }>; nextOffset: number | null };
  assert.equal(page2.items.length, 1);
  assert.equal(page2.nextOffset, null);
  const allIds = [...page1.items, ...page2.items].map(row => row.id);
  assert.deepEqual(allIds, [...allIds].sort().reverse());
  const filtered = await (await get(`${url}?actionType=UPDATE&actorId=${ids.viewer}`, ids.owner)).json() as { items: Array<{ actor: { id: string }; actionType: string }> };
  assert.equal(filtered.items.length, 1);
  assert.equal(filtered.items[0]?.actor.id, ids.viewer);
  assert.equal(filtered.items[0]?.actionType, "UPDATE");
  await db.orm.public.WorkspaceMember.where({ workspaceId: ids.workspace, userId: ids.viewer }).delete();
  assert.equal((await get(url, ids.viewer)).status, 403);
});

test("accepting an invitation records member addition once", async () => {
  const invitation = await createInvitation(ids.workspace, ids.owner, { email: `${ids.outsider}@test.invalid`, role: "EDITOR" });
  await acceptInvitation(invitation.token, ids.outsider, `${ids.outsider}@test.invalid`);
  await assert.rejects(() => acceptInvitation(invitation.token, ids.outsider, `${ids.outsider}@test.invalid`));
  const events = await db.orm.public.ActivityLog.where({ workspaceId: ids.workspace, actionType: "MEMBER_ADD", actorId: ids.outsider }).all();
  assert.equal(events.length, 1);
  assert.equal(events[0]?.targetId, ids.outsider);
});

test("workspace creation records its owner's membership", async () => {
  const response = await fetch(`${base}/api/v1/workspaces`, {
    method: "POST",
    headers: { Cookie: cookies[ids.owner]!, Origin: "http://localhost:5173", "Content-Type": "application/json" },
    body: JSON.stringify({ name: "New workspace" }),
  });
  assert.equal(response.status, 201);
  const workspace = await response.json() as { id: string };
  try {
    const events = await db.orm.public.ActivityLog.where({ workspaceId: workspace.id, actionType: "MEMBER_ADD" }).all();
    assert.equal(events.length, 1);
    assert.equal(events[0]?.actorId, ids.owner);
    assert.equal(events[0]?.targetId, ids.owner);
  } finally {
    await db.orm.public.ActivityLog.where({ workspaceId: workspace.id }).deleteAll();
    await db.orm.public.WorkspaceMember.where({ workspaceId: workspace.id }).deleteAll();
    await db.orm.public.Workspace.where({ id: workspace.id }).delete();
  }
});

test("file deletion is visible in workspace activity", async () => {
  const storage = await mkdtemp(path.join(tmpdir(), "docstack-activity-storage-"));
  const previousStorage = process.env.DOCSTACK_STORAGE_DIR;
  process.env.DOCSTACK_STORAGE_DIR = storage;
  let repositoryId = "";
  try {
    const headers = { Cookie: cookies[ids.owner]!, Origin: "http://localhost:5173" };
    const repoResponse = await fetch(`${base}/api/v1/workspaces/${ids.workspace}/repositories`, {
      method: "POST", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Activity integration" }),
    });
    assert.equal(repoResponse.status, 201);
    repositoryId = (await repoResponse.json() as { id: string }).id;
    const form = new FormData();
    form.set("file", new Blob(["test document"], { type: "text/plain" }), "activity.txt");
    const upload = await fetch(`${base}/api/v1/repositories/${repositoryId}/files`, { method: "POST", headers, body: form });
    assert.equal(upload.status, 201);
    const { file } = await upload.json() as { file: { id: string } };
    const deletion = await fetch(`${base}/api/v1/files/${file.id}`, { method: "DELETE", headers });
    assert.equal(deletion.status, 204);
    const response = await get(`/api/v1/workspaces/${ids.workspace}/activity?actionType=DELETE`, ids.owner);
    assert.equal(response.status, 200);
    const page = await response.json() as { items: Array<{ actionType: string; targetType: string; targetId: string; actor: { id: string } }> };
    assert.equal(page.items.length, 1);
    assert.deepEqual({ action: page.items[0]?.actionType, targetType: page.items[0]?.targetType, targetId: page.items[0]?.targetId, actorId: page.items[0]?.actor.id },
      { action: "DELETE", targetType: "FILE", targetId: file.id, actorId: ids.owner });
  } finally {
    if (repositoryId) {
      const files = await db.orm.public.File.where({ repositoryId }).all();
      for (const file of files) {
        await db.orm.public.File.where({ id: file.id }).update({ currentVersionId: null });
        await db.orm.public.FileVersion.where({ fileId: file.id }).deleteAll();
        await db.orm.public.File.where({ id: file.id }).delete();
      }
      await db.orm.public.Repository.where({ id: repositoryId }).delete();
    }
    if (previousStorage === undefined) delete process.env.DOCSTACK_STORAGE_DIR;
    else process.env.DOCSTACK_STORAGE_DIR = previousStorage;
    await rm(storage, { recursive: true, force: true });
  }
});

test("health, readiness, and combined OpenAPI expose the implemented routes", async () => {
  assert.equal((await get("/health")).status, 200);
  const ready = await get("/ready");
  assert.equal(ready.status, 200);
  assert.deepEqual(await ready.json(), { status: "ok", database: "connected" });
  const spec = await (await get("/api/openapi.json")).json() as { paths: Record<string, unknown>; components: { securitySchemes: Record<string, unknown> } };
  for (const path of ["/health", "/ready", "/auth/login", "/workspaces", "/workspaces/{workspaceId}/activity", "/workspaces/{workspaceId}/members", "/invitations/accept", "/workspaces/{workspaceId}/repositories", "/repositories/{repositoryId}", "/repositories/{repositoryId}/folders", "/files/{fileId}/versions", "/files/{fileId}/compare"]) assert.ok(spec.paths[path], `missing ${path}`);
  assert.ok(spec.components.securitySchemes.core_sessionCookie);
  const failureApp = express();
  failureApp.get("/ready", readinessHandler(async () => { throw new Error("secret database failure"); }));
  const failureServer = failureApp.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => { failureServer.once("listening", resolve); failureServer.once("error", reject); });
  try {
    const response = await fetch(`http://127.0.0.1:${(failureServer.address() as AddressInfo).port}/ready`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { status: "unavailable", database: "unavailable" });
  } finally { await new Promise<void>((resolve, reject) => failureServer.close(err => err ? reject(err) : resolve())); }
});
