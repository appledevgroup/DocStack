import { db } from "../config/database.js";
import {
  WorkspaceNotFoundError,
  NotWorkspaceMemberError,
  type WorkspaceRole,
} from "./workspace.service.js";
import type { CreateRepositoryInput } from "../validators/repository.validator.js";
import type { Page } from "../utils/pagination.js";

export class RepositoryNotFoundError extends Error {}
export class InsufficientRoleError extends Error {}

export type RepositorySummary = {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdAt: Date;
};

/** Checks the workspace exists and the user is a member with an allowed role. */
async function requireWorkspaceRole(
  workspaceId: string,
  userId: string,
  allowedRoles?: WorkspaceRole[]
): Promise<void> {
  const workspace = await db.orm.public.Workspace
    .where({ id: workspaceId })
    .first();

  if (!workspace) {
    throw new WorkspaceNotFoundError("Workspace not found");
  }

  const membership = await db.orm.public.WorkspaceMember
    .where({ workspaceId, userId })
    .first();

  if (!membership) {
    throw new NotWorkspaceMemberError("Workspace membership required");
  }

  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new InsufficientRoleError("Insufficient role");
  }
}

function toSummary(repo: {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdAt: Date;
}): RepositorySummary {
  return {
    id: repo.id,
    workspaceId: repo.workspaceId,
    name: repo.name,
    description: repo.description,
    createdAt: repo.createdAt,
  };
}

/**
 * Owners and editors can create repositories. Viewers cannot.
 * The role check and the insert share one transaction that holds the workspace
 * row lock (the same lock the membership service takes), so a removal or role
 * change cannot slip in between them.
 */
export async function createRepository(
  workspaceId: string,
  userId: string,
  input: CreateRepositoryInput
): Promise<RepositorySummary> {
  return db.transaction(async (tx) => {
    const workspace = await tx.orm.public.Workspace
      .where({ id: workspaceId })
      .forUpdate()
      .first();

    if (!workspace) {
      throw new WorkspaceNotFoundError("Workspace not found");
    }

    const membership = await tx.orm.public.WorkspaceMember
      .where({ workspaceId, userId })
      .first();

    if (!membership) {
      throw new NotWorkspaceMemberError("Workspace membership required");
    }

    if (membership.role !== "OWNER" && membership.role !== "EDITOR") {
      throw new InsufficientRoleError("Insufficient role");
    }

    const repo = await tx.orm.public.Repository.create({
      workspaceId,
      name: input.name,
      description: input.description ?? null,
    });

    return toSummary(repo);
  });
}

/** Any member can list the repositories in their workspace. */
export async function listRepositories(
  workspaceId: string,
  userId: string,
  page?: Page
): Promise<(RepositorySummary & { fileCount: number; updatedAt: Date })[]> {
  await requireWorkspaceRole(workspaceId, userId);

  let query = db.orm.public.Repository
    .where({ workspaceId })
    .orderBy([repo => repo.createdAt.desc(), repo => repo.id.desc()]);
  if (page) query = query.offset(page.offset).limit(page.limit);
  const repos = await query.all();

  return Promise.all(
    repos.map(async (repo) => {
      const files = await db.orm.public.File
        .where({ repositoryId: repo.id, isDeleted: false })
        .orderBy((file) => file.updatedAt.desc())
        .all();
      return { ...toSummary(repo), fileCount: files.length, updatedAt: files[0]?.updatedAt ?? repo.createdAt };
    })
  );
}

/** Any member of the repository's workspace can read it. */
export async function getRepository(
  repositoryId: string,
  userId: string
): Promise<RepositorySummary> {
  const repo = await db.orm.public.Repository
    .where({ id: repositoryId })
    .first();

  if (!repo) {
    throw new RepositoryNotFoundError("Repository not found");
  }

  await requireWorkspaceRole(repo.workspaceId, userId);

  return toSummary(repo);
}
