import { db } from "../config/database.js";
import type { CreateFolderInput } from "../validators/folder.validator.js";

export class RepositoryNotFoundError extends Error {}
export class NotRepositoryMemberError extends Error {}
export class FolderPermissionError extends Error {}
export class ParentFolderNotFoundError extends Error {}

async function getRepositoryRole(
  repositoryId: string,
  userId: string
) {
  const repository = await db.orm.public.Repository
    .where({ id: repositoryId })
    .first();

  if (!repository) {
    throw new RepositoryNotFoundError("Repository not found");
  }

  const membership = await db.orm.public.WorkspaceMember
    .where({
      workspaceId: repository.workspaceId,
      userId,
    })
    .first();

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
      })
      .first();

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
  userId: string
) {
  await getRepositoryRole(repositoryId, userId);

  const folders = await db.orm.public.Folder
    .where({ repositoryId })
    .all();

  return folders;
}