import { db } from "../config/database.js";
import type { Page } from "../utils/pagination.js";
import { readVersionContentByKey, removeUnreferencedVersionContent, storeVersionContent } from "../storage/version-storage.js";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export class VersionError extends Error {
  constructor(public status: number, public code: string, message: string, public currentVersionId?: string) { super(message); }
}
function missing(): never { throw new VersionError(404, "NOT_FOUND", "File or version not found"); }
function conflict(currentVersionId: string | null): never { throw new VersionError(409, "VERSION_CONFLICT", "The file has changed since you opened it", currentVersionId ?? undefined); }
async function checkedFile(tx: Tx, fileId: string, actorId: string, writer: boolean) {
  const original = await tx.orm.public.File.where({ id: fileId }).first();
  if (!original || original.isDeleted) return missing();
  const repo = await checkedRepository(tx, original.repositoryId, actorId, writer);
  const file = await tx.orm.public.File.where({ id: fileId }).forUpdate().first();
  if (!file || file.isDeleted || file.repositoryId !== repo.id) return missing();
  return { file, workspaceId: repo.workspaceId };
}
async function checkedRepository(tx: Tx, repositoryId: string, actorId: string, writer: boolean) {
  const repo = await tx.orm.public.Repository.where({ id: repositoryId }).first();
  if (!repo) return missing();
  // Use the same workspace-first lock order as membership removal.
  const workspace = await tx.orm.public.Workspace.where({ id: repo.workspaceId }).forUpdate().first();
  if (!workspace) return missing();
  const member = await tx.orm.public.WorkspaceMember.where({ workspaceId: repo.workspaceId, userId: actorId }).first();
  if (!member || (writer && member.role === "VIEWER")) throw new VersionError(403, "FORBIDDEN", "Workspace access denied");
  return repo;
}
function fileMetadata(file: {
  id: string;
  name: string;
  repositoryId: string;
  folderId: string | null;
  currentVersionId: string | null;
  updatedAt: Date;
}) {
  const { id, name, repositoryId, folderId, currentVersionId, updatedAt } = file;
  return { id, name, repositoryId, folderId, currentVersionId, updatedAt };
}
function serialize(version: { id: string; fileId: string; versionNumber: number; mimeType: string; sizeBytes: bigint; changeNote: string | null; uploadedById: string; createdAt: Date }, uploader: { id: string; name: string } | null) {
  if (!uploader) throw new Error("Version refers to a missing uploader");
  return { id: version.id, fileId: version.fileId, versionNumber: version.versionNumber, mimeType: version.mimeType, sizeBytes: version.sizeBytes.toString(), changeNote: version.changeNote, uploadedById: version.uploadedById, uploader, createdAt: version.createdAt };
}
export async function getFileForUser(fileId: string, actorId: string) {
  return db.transaction(async tx => {
    const { file } = await checkedFile(tx, fileId, actorId, false);
    return fileMetadata(file);
  });
}
export async function listFiles(repositoryId: string, actorId: string, page?: { limit: number; offset: number }) {
  return db.transaction(async tx => {
    await checkedRepository(tx, repositoryId, actorId, false);
    let query = tx.orm.public.File.where({ repositoryId, isDeleted: false })
      .orderBy([file => file.updatedAt.desc(), file => file.id.desc()]);
    if (page) query = query.offset(page.offset).limit(page.limit);
    const selected = await query.all();
    const result = [];
    for (const file of selected) {
      const version = file.currentVersionId
        ? await tx.orm.public.FileVersion.where({ id: file.currentVersionId, fileId: file.id }).first()
        : null;
      const uploader = version ? await tx.orm.public.User.where({ id: version.uploadedById }).first() : null;
      result.push({
        ...fileMetadata(file),
        versionNumber: version?.versionNumber ?? null,
        mimeType: version?.mimeType ?? null,
        sizeBytes: version?.sizeBytes.toString() ?? null,
        uploader: uploader ? { id: uploader.id, name: uploader.name } : null,
      });
    }
    return result;
  });
}
export async function renameFile(fileId: string, actorId: string, name: string) {
  return db.transaction(async tx => {
    const { file, workspaceId } = await checkedFile(tx, fileId, actorId, true);
    if (file.name === name) return fileMetadata(file);

    const renamed = await tx.orm.public.File.where({ id: fileId }).update({ name });
    if (!renamed) return missing();
    await tx.orm.public.ActivityLog.create({
      workspaceId, actorId, actionType: "UPDATE", targetType: "FILE", targetId: fileId,
      details: { previousName: file.name, name },
    });
    return fileMetadata(renamed);
  });
}
export async function deleteFile(fileId: string, actorId: string) {
  await db.transaction(async tx => {
    const { workspaceId } = await checkedFile(tx, fileId, actorId, true);
    await tx.orm.public.File.where({ id: fileId }).update({ isDeleted: true });
    await tx.orm.public.ActivityLog.create({
      workspaceId, actorId, actionType: "DELETE", targetType: "FILE", targetId: fileId,
    });
  });
}
export async function readCurrentFileContent(fileId: string, actorId: string) {
  const { fileName, mimeType, storageKey } = await db.transaction(async tx => {
    const { file } = await checkedFile(tx, fileId, actorId, false);
    if (!file.currentVersionId) return missing();
    const version = await tx.orm.public.FileVersion.where({ id: file.currentVersionId, fileId }).first();
    if (!version) return missing();
    return { fileName: file.name, mimeType: version.mimeType, storageKey: version.storageKey };
  });
  return { fileName, mimeType, content: await readVersionContentByKey(storageKey) };
}
export async function getVersionForUser(versionId: string, actorId: string) {
  return db.transaction(async tx => {
    const version = await tx.orm.public.FileVersion.where({ id: versionId }).include("uploader", user => user.select("id", "name")).first();
    if (!version) return missing();
    const { file } = await checkedFile(tx, version.fileId, actorId, false);
    return { version, fileName: file.name };
  });
}
/** Authorized helper for comparison. Never return the internal storage key to clients. */
export async function readVersionContent(versionId: string, actorId: string) {
  const { version, fileName } = await getVersionForUser(versionId, actorId);
  return { metadata: serialize(version, version.uploader), fileName, content: await readVersionContentByKey(version.storageKey) };
}
export async function getVersionMetadata(versionId: string, actorId: string) {
  const { version } = await getVersionForUser(versionId, actorId);
  return serialize(version, version.uploader);
}
export async function listVersions(fileId: string, actorId: string, page?: Page) {
  return db.transaction(async tx => {
    await checkedFile(tx, fileId, actorId, false);
    let query = tx.orm.public.FileVersion.where({ fileId }).include("uploader", user => user.select("id", "name")).orderBy(v => v.versionNumber.desc());
    if (page) query = query.offset(page.offset).limit(page.limit);
    const rows = await query.all();
    return rows.map(version => serialize(version, version.uploader));
  });
}
export async function createVersion(fileId: string, actorId: string, baseVersionId: string, content: Buffer, mimeType: string, changeNote: string | null) {
  // Check before writing to disk; repeat inside the transaction to handle role changes.
  await db.transaction(async tx => { await checkedFile(tx, fileId, actorId, true); });
  const key = await storeVersionContent(content);
  let readyToCommit = false;
  try {
    return await db.transaction(async tx => {
      const { file, workspaceId } = await checkedFile(tx, fileId, actorId, true);
      if (!file.currentVersionId || file.currentVersionId !== baseVersionId) return conflict(file.currentVersionId);
      const current = await tx.orm.public.FileVersion.where({ id: file.currentVersionId, fileId }).first();
      if (!current) throw new Error("Current version does not belong to the file");
      const latest = await tx.orm.public.FileVersion.where({ fileId }).orderBy(v => v.versionNumber.desc()).first();
      if (!latest) throw new Error("File has no version history");
      const version = await tx.orm.public.FileVersion.create({ fileId, versionNumber: latest.versionNumber + 1, storageKey: key, mimeType, sizeBytes: BigInt(content.length), changeNote, uploadedById: actorId });
      await tx.orm.public.File.where({ id: fileId }).update({ currentVersionId: version.id });
      await tx.orm.public.ActivityLog.create({ workspaceId, actorId, actionType: "UPDATE", targetType: "VERSION", targetId: version.id, details: { fileId, versionNumber: version.versionNumber } });
      const uploader = await tx.orm.public.User.where({ id: actorId }).select("id", "name").first();
      const result = serialize(version, uploader);
      readyToCommit = true;
      return result;
    });
  } catch (error) {
    // This key is unique to this upload and is not shared with an existing version.
    if (!readyToCommit) await removeUnreferencedVersionContent(key).catch(cleanupError => console.error("Unable to clean up unreferenced file", cleanupError));
    else console.error("Version transaction outcome unknown; retain storage object for reconciliation");
    throw error;
  }
}
export async function restoreVersion(versionId: string, actorId: string, baseVersionId: string, changeNote: string | null) {
  return db.transaction(async tx => {
    const source = await tx.orm.public.FileVersion.where({ id: versionId }).first();
    if (!source) return missing();
    const { file, workspaceId } = await checkedFile(tx, source.fileId, actorId, true);
    if (!file.currentVersionId || file.currentVersionId !== baseVersionId) return conflict(file.currentVersionId);
    const current = await tx.orm.public.FileVersion.where({ id: file.currentVersionId, fileId: file.id }).first();
    if (!current) throw new Error("Current version does not belong to the file");
    const latest = await tx.orm.public.FileVersion.where({ fileId: file.id }).orderBy(v => v.versionNumber.desc()).first();
    if (!latest) throw new Error("File has no version history");
    // The storage object is immutable and may be shared by restored versions.
    const version = await tx.orm.public.FileVersion.create({ fileId: file.id, versionNumber: latest.versionNumber + 1, storageKey: source.storageKey, mimeType: source.mimeType, sizeBytes: source.sizeBytes, changeNote, uploadedById: actorId });
    await tx.orm.public.File.where({ id: file.id }).update({ currentVersionId: version.id });
    await tx.orm.public.ActivityLog.create({ workspaceId, actorId, actionType: "RESTORE", targetType: "VERSION", targetId: version.id, details: { fileId: file.id, restoredVersionId: source.id, versionNumber: version.versionNumber } });
    const uploader = await tx.orm.public.User.where({ id: actorId }).select("id", "name").first();
    return serialize(version, uploader);
  });
}

export async function createInitialFile(repositoryId: string, actorId: string, name: string, folderId: string | null, content: Buffer, mimeType: string, changeNote: string | null) {
  async function checkRepository(tx: Tx) {
    const repo = await checkedRepository(tx, repositoryId, actorId, true);
    if (folderId) {
      const folder = await tx.orm.public.Folder.where({ id: folderId, repositoryId }).first();
      if (!folder) throw new VersionError(400, "INVALID_FOLDER", "Folder does not belong to the repository");
    }
    return repo;
  }
  await db.transaction(async tx => { await checkRepository(tx); });
  const key = await storeVersionContent(content);
  let readyToCommit = false;
  try {
    return await db.transaction(async tx => {
      const repo = await checkRepository(tx);
      const file = await tx.orm.public.File.create({ repositoryId, folderId, name, currentVersionId: null, isDeleted: false });
      const version = await tx.orm.public.FileVersion.create({ fileId: file.id, versionNumber: 1, storageKey: key, mimeType, sizeBytes: BigInt(content.length), changeNote, uploadedById: actorId });
      await tx.orm.public.File.where({ id: file.id }).update({ currentVersionId: version.id });
      await tx.orm.public.ActivityLog.create({ workspaceId: repo.workspaceId, actorId, actionType: "UPLOAD", targetType: "VERSION", targetId: version.id, details: { fileId: file.id, versionNumber: 1 } });
      const uploader = await tx.orm.public.User.where({ id: actorId }).select("id", "name").first();
      const result = { file: { id: file.id, name: file.name, repositoryId, folderId, currentVersionId: version.id }, version: serialize(version, uploader) };
      readyToCommit = true;
      return result;
    });
  } catch (error) {
    if (!readyToCommit) await removeUnreferencedVersionContent(key).catch(cleanupError => console.error("Unable to clean up unreferenced file", cleanupError));
    else console.error("Initial upload transaction outcome unknown; retain storage object for reconciliation");
    throw error;
  }
}
