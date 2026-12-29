import { db } from "../config/database.js";
import type { CreateFolderInput } from "../validators/folder.validator.js";
import type { Page } from "../utils/pagination.js";

export class RepositoryNotFoundError extends Error {}
export class NotRepositoryMemberError extends Error {}
export class FolderPermissionError extends Error {}
export class ParentFolderNotFoundError extends Error {}
export class FolderNotFoundError extends Error {}

async function getRepositoryRole(
  repositoryId: string,
  userId: string
) {
  const repository = await db.orm.public.Repository.where({ id: repositoryId }).first();

  if (!repository) {
    throw new RepositoryNotFoundError("Repository not found");
  }

  const membership = await db.orm.public.WorkspaceMember.where({ workspaceId: repository.workspaceId, userId}).first();

  if (!membership) {
    throw new NotRepositoryMemberError(
      "Workspace membership required"
    );
  }

  return membership.role;
}

export async function createFolder(
  repositoryId: string,
  userId: string,
  input: CreateFolderInput
) {
  const role = await getRepositoryRole(repositoryId, userId);

  if (role !== "OWNER" && role !== "EDITOR") {
    throw new FolderPermissionError(
      "You do not have permission to create folders"
    );
  }
  if (input.parentFolderId) {
    const parentFolder = await db.orm.public.Folder
      .where({
        id: input.parentFolderId,
        repositoryId,
      }).first();

    if (!parentFolder) {
      throw new ParentFolderNotFoundError(
        "Parent folder not found in this repository"
      );
    }
  }

  const folder = await db.orm.public.Folder.create({
    name: input.name,
    repositoryId,
    parentFolderId: input.parentFolderId ?? null,
  });

  return folder;
}

export async function listFolders(
  repositoryId: string,
  userId: string,
  page?: Page
) {
  await getRepositoryRole(repositoryId, userId);

  let query = db.orm.public.Folder
    .where({ repositoryId })
    .orderBy([folder => folder.createdAt.desc(), folder => folder.id.desc()]);
  if (page) query = query.offset(page.offset).limit(page.limit);
  const folders = await query.all();

  return folders;
}
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function writableFolder(tx: Tx, folderId: string, userId: string) {
  const folder = await tx.orm.public.Folder.where({ id: folderId }).first();
  const repository = folder && (await tx.orm.public.Repository.where({ id: folder.repositoryId }).first());
  if (!folder || !repository) throw new FolderNotFoundError("Folder not found");

  await tx.orm.public.Workspace.where({ id: repository.workspaceId }).forUpdate().first();
  const member = await tx.orm.public.WorkspaceMember
    .where({ workspaceId: repository.workspaceId, userId })
    .first();
  // Outsiders get the same answer as for a folder that does not exist.
  if (!member) throw new FolderNotFoundError("Folder not found");
  if (member.role === "VIEWER") throw new FolderPermissionError("You do not have permission to change folders");

  return { folder, workspaceId: repository.workspaceId };
}

export async function renameFolder(folderId: string, userId: string, name: string) {
  return db.transaction(async (tx) => {
    const { folder, workspaceId } = await writableFolder(tx, folderId, userId);
    const renamed = await tx.orm.public.Folder.where({ id: folderId }).update({ name });
    await tx.orm.public.ActivityLog.create({
      workspaceId, actorId: userId, actionType: "UPDATE", targetType: "FOLDER", targetId: folderId,
      details: { previousName: folder.name, name },
    });
    return renamed;
  });
}

export async function deleteFolder(folderId: string, userId: string) {
  await db.transaction(async (tx) => {
    const { folder, workspaceId } = await writableFolder(tx, folderId, userId);
    const all = await tx.orm.public.Folder.where({ repositoryId: folder.repositoryId }).all();
    const ids = [folder.id];
    for (const parentId of ids) {
      ids.push(...all.filter((child) => child.parentFolderId === parentId).map((child) => child.id));
    }

    for (const id of ids) {
      const files = await tx.orm.public.File.where({ folderId: id, isDeleted: false }).all();
      for (const file of files) {
        await tx.orm.public.File.where({ id: file.id }).update({ isDeleted: true });
        await tx.orm.public.ActivityLog.create({
          workspaceId, actorId: userId, actionType: "DELETE", targetType: "FILE", targetId: file.id,
        });
      }
    }
    for (const id of [...ids].reverse()) await tx.orm.public.Folder.where({ id }).delete();
    await tx.orm.public.ActivityLog.create({
      workspaceId, actorId: userId, actionType: "DELETE", targetType: "FOLDER", targetId: folderId,
      details: { name: folder.name },
    });
  });
}
