import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { checkPagination } from "./pagination.helper.js";


if (!process.env.DATABASE_URL || new URL(process.env.DATABASE_URL).pathname !== "/docstack_test") throw new Error("Version tests require the isolated docstack_test database");
process.env.FRONTEND_ORIGIN = "http://localhost:5173";
process.env.NODE_ENV = "test";
const { default: app } = await import("../src/app.js");
const { db } = await import("../src/config/database.js");
const { createSession } = await import("../src/services/session.service.js");
const { readVersionContent } = await import("../src/versions/service.js");
const ids = { owner: randomUUID(), editor: randomUUID(), viewer: randomUUID(), outsider: randomUUID(), workspace: randomUUID(), repo: randomUUID() };
const users = [ids.owner, ids.editor, ids.viewer, ids.outsider];
const cookies: Record<string, string> = {};
let server: Server;
let base: string;
let storage: string;

before(async () => {
  storage = await mkdtemp(path.join(tmpdir(), "docstack-versions-"));
  process.env.DOCSTACK_STORAGE_DIR = storage;
  for (const id of users) {
    await db.orm.public.User.create({ id, name: "Test", email: `${id}@test.invalid`, passwordHash: "test" });
    cookies[id] = `docstack_session=${(await createSession(id)).token}`;
  }
  await db.orm.public.Workspace.create({ id: ids.workspace, name: "Versions", ownerId: ids.owner });
  await db.orm.public.Repository.create({ id: ids.repo, name: "Test repo", workspaceId: ids.workspace, description: null });
  for (const [userId, role] of [[ids.owner, "OWNER"], [ids.editor, "EDITOR"], [ids.viewer, "VIEWER"]] as const) await db.orm.public.WorkspaceMember.create({ workspaceId: ids.workspace, userId, role });
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => { server.once("listening", resolve); server.once("error", reject); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
});
after(async () => {
  try {
    if (server) await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
    // Test-owned workspace and rows only; handle the file/current-version cycle first.
    const files = await db.orm.public.File.where({ repositoryId: ids.repo }).all();
    for (const file of files) {
      await db.orm.public.File.where({ id: file.id }).update({ currentVersionId: null });
      await db.orm.public.FileVersion.where({ fileId: file.id }).deleteAll();
      await db.orm.public.File.where({ id: file.id }).delete();
    }
    await db.orm.public.ActivityLog.where({ workspaceId: ids.workspace }).deleteAll();
    await db.orm.public.WorkspaceMember.where({ workspaceId: ids.workspace }).deleteAll();
    await db.orm.public.Repository.where({ id: ids.repo }).delete();
    await db.orm.public.Workspace.where({ id: ids.workspace }).delete();
    for (const id of users) await db.orm.public.User.where({ id }).delete();
  } finally {
    await db.close();
    if (storage) await rm(storage, { recursive: true, force: true });
  }
});
function headers(user: string) { return { Origin: "http://localhost:5173", Cookie: cookies[user]! }; }
function upload(url: string, user: string, text: string, extra: Record<string, string> = {}, filename = "doc.txt") {
  const form = new FormData();
  form.set("file", new Blob([text], { type: "text/plain" }), filename);
  for (const [key, value] of Object.entries(extra)) form.set(key, value);
  return fetch(base + url, { method: "POST", headers: headers(user), body: form });
}
function get(url: string, user: string) { return fetch(base + url, { headers: headers(user) }); }
function restore(versionId: string, user: string, baseVersionId: string) {
  return fetch(`${base}/versions/${versionId}/restore`, { method: "POST", headers: { ...headers(user), "Content-Type": "application/json" }, body: JSON.stringify({ baseVersionId }) });
}

test("version lifecycle preserves history, enforces access and rejects simultaneous stale updates", async () => {
  assert.equal((await upload(`/repositories/${ids.repo}/files`, ids.viewer, "forbidden")).status, 403);
  assert.equal((await upload(`/repositories/${ids.repo}/files`, ids.editor, "bad folder", { folderId: randomUUID() })).status, 400);
  assert.equal((await fetch(`${base}/files/unknown/versions`)).status, 401);
  const initial = await upload(`/repositories/${ids.repo}/files`, ids.editor, "first version");
  assert.equal(initial.status, 201);
  const created = await initial.json() as { file: { id: string; currentVersionId: string }; version: { id: string; versionNumber: number; sizeBytes: string } };
  const fileId = created.file.id, v1 = created.version.id;
  assert.equal(created.version.versionNumber, 1);
  assert.equal(created.version.sizeBytes, "13");
  assert.equal(created.file.currentVersionId, v1);
  assert.equal((await upload(`/files/${fileId}/versions`, ids.viewer, "no", { baseVersionId: v1 })).status, 403);
  assert.equal((await get(`/versions/${v1}`, ids.outsider)).status, 403);
  assert.equal((await get(`/versions/${v1}/download`, ids.outsider)).status, 403);
  const metadata = await (await get(`/versions/${v1}`, ids.viewer)).json() as Record<string, unknown>;
  assert.equal(metadata.id, v1);
  assert.deepEqual(metadata.uploader, { id: ids.editor, name: "Test" });
  assert.equal("storageKey" in metadata, false);
  assert.equal((await upload(`/files/${fileId}/versions`, ids.editor, "bad", {}, "data.exe")).status, 415);
  assert.equal((await upload(`/files/${fileId}/versions`, ids.editor, "bad")).status, 400);
  const [a, b] = await Promise.all([
    upload(`/files/${fileId}/versions`, ids.editor, "second version", { baseVersionId: v1 }),
    upload(`/files/${fileId}/versions`, ids.owner, "alternate version", { baseVersionId: v1 }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  const v2 = await (a.status === 201 ? a : b).json() as { id: string; versionNumber: number };
  assert.equal(v2.versionNumber, 2);
  const stale = a.status === 409 ? a : b;
  assert.equal((await stale.json() as { error: { currentVersionId: string } }).error.currentVersionId, v2.id);
  assert.equal((await readdir(storage)).length, 2, "failed update's file should be cleaned up");
  assert.equal(await (await get(`/versions/${v2.id}/download`, ids.viewer)).text(), a.status === 201 ? "second version" : "alternate version");
  const currentDownload = await get(`/files/${fileId}/download`, ids.viewer);
  assert.equal(currentDownload.status, 200);
  assert.equal(await currentDownload.text(), a.status === 201 ? "second version" : "alternate version");
  await checkPagination(query =>
  get(`/files/${fileId}/versions${query}`, ids.viewer)
);
  const history = await get(`/files/${fileId}/versions`, ids.viewer);
  assert.equal(history.status, 200);
  const versions = await history.json() as Array<{ id: string; versionNumber: number; storageKey?: string }>;
  assert.deepEqual(versions.map(v => v.versionNumber), [2, 1]);
  assert.ok(versions.every(v => !("storageKey" in v)));
  const old = await get(`/versions/${v1}/download`, ids.viewer);
  assert.equal(old.status, 200);
  assert.equal(await old.text(), "first version");
  assert.equal((await readVersionContent(v1, ids.viewer)).content.toString("utf8"), "first version");
  assert.equal((await restore(v1, ids.viewer, v2.id)).status, 403);
  assert.equal((await restore(v1, ids.owner, v1)).status, 409);
  const restored = await restore(v1, ids.owner, v2.id);
  assert.equal(restored.status, 201);
  const v3 = await restored.json() as { id: string; versionNumber: number };
  assert.equal(v3.versionNumber, 3);
  assert.equal(await (await get(`/versions/${v3.id}/download`, ids.viewer)).text(), "first version");
  assert.equal((await readdir(storage)).length, 2, "restore reuses immutable stored content");
  const details = await (await get(`/files/${fileId}`, ids.viewer)).json() as { currentVersionId: string };
  assert.equal(details.currentVersionId, v3.id);
  const logs = await db.orm.public.ActivityLog.where({ workspaceId: ids.workspace }).all();
  assert.deepEqual(logs.map(log => log.actionType).sort(), ["RESTORE", "UPDATE", "UPLOAD"]);
  const [updateRace, restoreRace] = await Promise.all([
    upload(`/files/${fileId}/versions`, ids.editor, "concurrent update", { baseVersionId: v3.id }),
    restore(v1, ids.owner, v3.id),
  ]);
  assert.deepEqual([updateRace.status, restoreRace.status].sort(), [201, 409]);
  const finalHistory = await (await get(`/files/${fileId}/versions`, ids.viewer)).json() as Array<{ versionNumber: number }>;
  assert.deepEqual(finalHistory.map(v => v.versionNumber), [4, 3, 2, 1]);
  await db.orm.public.File.where({ id: fileId }).update({ isDeleted: true });
  assert.equal((await get(`/versions/${v1}`, ids.viewer)).status, 404);
  assert.equal((await get(`/versions/${v1}/download`, ids.viewer)).status, 404);
});

test("file endpoints respect workspace roles and preserve version records on deletion", async () => {
  const repositoryFiles = `/repositories/${ids.repo}/files`;
  const initial = await upload(repositoryFiles, ids.editor, "file contents");
  assert.equal(initial.status, 201);
  const { file, version } = await initial.json() as {
    file: { id: string };
    version: { id: string };
  };
  const filePath = `/files/${file.id}`;
  const rename = (user: string, name: string) => fetch(base + filePath, {
    method: "PATCH",
    headers: { ...headers(user), "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  const remove = (user: string) => fetch(base + filePath, {
    method: "DELETE",
    headers: headers(user),
  });

  assert.equal((await fetch(base + repositoryFiles)).status, 401);
  assert.equal((await get(repositoryFiles, ids.outsider)).status, 403);
  assert.equal((await get(`/repositories/${randomUUID()}/files`, ids.viewer)).status, 404);
  assert.equal((await get(filePath + "/download", ids.outsider)).status, 403);
  assert.equal((await rename(ids.viewer, "no.txt")).status, 403);
  assert.equal((await remove(ids.viewer)).status, 403);
  assert.equal((await remove(ids.outsider)).status, 403);
  assert.equal((await rename(ids.editor, "../invalid.txt")).status, 400);
  assert.equal((await rename(ids.editor, "   ")).status, 400);
  assert.equal((await fetch(base + filePath, { method: "DELETE", headers: { Cookie: cookies[ids.editor]! } })).status, 403);

  const renamed = await rename(ids.editor, "  renamed.txt  ");
  assert.equal(renamed.status, 200);
  const metadata = await renamed.json() as Record<string, unknown>;
  assert.equal(metadata.name, "renamed.txt");
  assert.equal(metadata.currentVersionId, version.id);
  assert.equal("storageKey" in metadata, false);
  assert.equal((await rename(ids.editor, "renamed.txt")).status, 200);
  assert.deepEqual(await (await get(filePath, ids.viewer)).json(), metadata);

  const listed = await get(repositoryFiles, ids.viewer);
  assert.equal(listed.status, 200);
  const [entry] = (await listed.json()) as Record<string, unknown>[];
  const { versionNumber, mimeType, sizeBytes, uploader, ...rest } = entry!;
  assert.deepEqual(rest, metadata);
  assert.ok(versionNumber && mimeType && sizeBytes && uploader);

  const download = await get(filePath + "/download", ids.viewer);
  assert.equal(download.status, 200);
  assert.match(download.headers.get("content-disposition") ?? "", /^attachment; filename=(renamed\.txt|"renamed\.txt")$/);
  assert.match(download.headers.get("content-type") ?? "", /^text\/plain/);
  assert.equal(download.headers.get("x-content-type-options"), "nosniff");
  assert.equal(download.headers.get("cache-control"), "private, no-store");
  assert.equal(await download.text(), "file contents");

  const deletions = await Promise.all([remove(ids.editor), remove(ids.owner)]);
  assert.deepEqual(deletions.map(response => response.status).sort(), [204, 404]);
  for (const url of [filePath, filePath + "/download", `/versions/${version.id}/download`]) {
    assert.equal((await get(url, ids.viewer)).status, 404);
  }
  assert.deepEqual(await (await get(repositoryFiles, ids.viewer)).json(), []);
  assert.equal((await db.orm.public.File.where({ id: file.id }).first())?.isDeleted, true);
  assert.ok(await db.orm.public.FileVersion.where({ id: version.id }).first());
  const activity = await db.orm.public.ActivityLog.where({ targetType: "FILE", targetId: file.id }).all();
  assert.deepEqual(activity.map(entry => entry.actionType).sort(), ["DELETE", "UPDATE"]);
});