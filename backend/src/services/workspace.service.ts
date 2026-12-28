import { db } from "../config/database.js";
import type { CreateWorkspaceInput } from "../validators/workspace.validator.js";
import type { Page } from "../utils/pagination.js";

export class WorkspaceNotFoundError extends Error {}
export class NotWorkspaceMemberError extends Error {}

export type WorkspaceRole = "OWNER" | "EDITOR" | "VIEWER";

export type WorkspaceSummary = {
  id: string;
  name: string;
  ownerId: string;
  role: WorkspaceRole;
  createdAt: Date;
  joinedAt: Date;
};

/**
 * Creates a workspace and makes its creator the OWNER member, in one
 * transaction, so a workspace never exists without its owner membership.
 */
export async function createWorkspace(
  ownerId: string,
  input: CreateWorkspaceInput
): Promise<WorkspaceSummary> {
  return db.transaction(async (tx) => {
    const workspace = await tx.orm.public.Workspace.create({
      name: input.name,
      ownerId,
    });

    const membership = await tx.orm.public.WorkspaceMember.create({
      workspaceId: workspace.id,
      userId: ownerId,
      role: "OWNER",
    });

    await tx.orm.public.ActivityLog.create({
      workspaceId: workspace.id,
      actorId: ownerId,
      actionType: "MEMBER_ADD",
      targetType: "MEMBER",
      targetId: ownerId,
      details: { role: "OWNER" },
    });

    return {
      id: workspace.id,
      name: workspace.name,
      ownerId: workspace.ownerId,
      role: membership.role,
      createdAt: workspace.createdAt,
      joinedAt: membership.joinedAt,
    };
  });
}

/** Lists the workspaces the user is a member of, newest membership first. */
export async function listWorkspaces(
  userId: string,
  page?: Page
): Promise<WorkspaceSummary[]> {
  let query = db.orm.public.WorkspaceMember
    .where({ userId })
    .include("workspace", (workspace) =>
      workspace.select("id", "name", "ownerId", "createdAt")
    )
    .orderBy([member => member.joinedAt.desc(), member => member.workspaceId.desc()]);
  if (page) query = query.offset(page.offset).limit(page.limit);
  const memberships = await query.all();

  return memberships.map((membership) => {
    if (!membership.workspace) {
      throw new Error("Membership refers to a missing workspace");
    }

    return {
      id: membership.workspace.id,
      name: membership.workspace.name,
      ownerId: membership.workspace.ownerId,
      role: membership.role,
      createdAt: membership.workspace.createdAt,
      joinedAt: membership.joinedAt,
    };
  });
}

/**
 * Returns the workspace with the requester's role. Only current members may
 * read it; membership is checked on every call, never taken from the client.
 */
export async function getWorkspace(
  workspaceId: string,
  userId: string
): Promise<WorkspaceSummary & { memberCount: number }> {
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

  const members = await db.orm.public.WorkspaceMember
    .where({ workspaceId })
    .select("userId")
    .all();

  return {
    id: workspace.id,
    name: workspace.name,
    ownerId: workspace.ownerId,
    role: membership.role,
    createdAt: workspace.createdAt,
    joinedAt: membership.joinedAt,
    memberCount: members.length,
  };
}
