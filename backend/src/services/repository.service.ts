import { db } from "../config/database.js";
import {
  WorkspaceNotFoundError,
  NotWorkspaceMemberError,
  type WorkspaceRole,
} from "./workspace.service.js";
import type { CreateRepositoryInput } from "../validators/repository.validator.js";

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

/** Owners and editors can create repositories. Viewers cannot. */
export async function createRepository(
  workspaceId: string,
  userId: string,
  input: CreateRepositoryInput
): Promise<RepositorySummary> {
  await requireWorkspaceRole(workspaceId, userId, ["OWNER", "EDITOR"]);

  const repo = await db.orm.public.Repository.create({
    workspaceId,
    name: input.name,
    description: input.description ?? null,
  });

  return toSummary(repo);
}

/** Any member can list the repositories in their workspace. */
export async function listRepositories(
  workspaceId: string,
  userId: string
): Promise<RepositorySummary[]> {
  await requireWorkspaceRole(workspaceId, userId);

  const repos = await db.orm.public.Repository
    .where({ workspaceId })
    .orderBy((repo) => repo.createdAt.desc())
    .all();

  return repos.map(toSummary);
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