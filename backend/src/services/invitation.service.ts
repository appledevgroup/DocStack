import { createHash, randomBytes } from "node:crypto";
import { db } from "../config/database.js";
import type { CreateInvitationInput } from "../validators/invitation.validator.js";
import type { Page } from "../utils/pagination.js";

const INVITATION_DURATION_MS = 3 * 24 * 60 * 60 * 1000;

export class WorkspaceNotFoundError extends Error {}
export class NotWorkspaceOwnerError extends Error {}
export class InvitationNotFoundError extends Error {}
export class InvitationNotPendingError extends Error {}
export class InvitationEmailMismatchError extends Error {}
export class AlreadyWorkspaceMemberError extends Error {}

export async function createInvitation(
  workspaceId: string,
  inviterId: string,
  input: CreateInvitationInput
) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + INVITATION_DURATION_MS);

  const { invitation, workspace } = await db.transaction(async (tx) => {
    // Every membership/invitation write locks the workspace first.
    const workspace = await tx.orm.public.Workspace.where({ id: workspaceId }).forUpdate().first();
    if (!workspace) throw new WorkspaceNotFoundError("Workspace not found");
    if (workspace.ownerId !== inviterId) throw new NotWorkspaceOwnerError("Only the workspace owner can invite members");
    const invitation = await tx.orm.public.Invitation.create({
      workspaceId, email: input.email, role: input.role, tokenHash, inviterId,
      expiresAt, acceptedAt: null, revokedAt: null,
    });
    return { invitation, workspace };
  });

  return {
    invitation: {
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
    },
    workspaceName: workspace.name,
    token,
  };
}

export async function listPendingInvitations(
  workspaceId: string,
  requesterId: string,
  page?: Page
) {
  const workspace = await db.orm.public.Workspace
    .where({ id: workspaceId })
    .first();

  if (!workspace) {
    throw new WorkspaceNotFoundError("Workspace not found");
  }

  if (workspace.ownerId !== requesterId) {
    throw new NotWorkspaceOwnerError(
      "Only the workspace owner can view invitations"
    );
  }

  const now = new Date();
  let query = db.orm.public.Invitation
    .where({ workspaceId, acceptedAt: null, revokedAt: null })
    .where(invitation => invitation.expiresAt.gt(now))
    .orderBy([invitation => invitation.createdAt.desc(), invitation => invitation.id.desc()]);
  if (page) query = query.offset(page.offset).limit(page.limit);
  const invitations = await query.all();

  return invitations
    .map((invitation) => ({
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      createdAt: invitation.createdAt,
      expiresAt: invitation.expiresAt,
    }));
}

export async function revokeInvitation(
  workspaceId: string,
  invitationId: string,
  requesterId: string
): Promise<void> {
  await db.transaction(async (tx) => {
    const workspace = await tx.orm.public.Workspace.where({ id: workspaceId }).forUpdate().first();
    if (!workspace) throw new WorkspaceNotFoundError("Workspace not found");
    if (workspace.ownerId !== requesterId) throw new NotWorkspaceOwnerError("Only the workspace owner can revoke invitations");
    const invitation = await tx.orm.public.Invitation.where({ id: invitationId, workspaceId }).forUpdate().first();
    if (!invitation) throw new InvitationNotFoundError("Invitation not found");
    if (invitation.acceptedAt !== null || invitation.revokedAt !== null || new Date(invitation.expiresAt).getTime() <= Date.now()) {
      throw new InvitationNotPendingError("Invitation is not pending");
    }
    await tx.orm.public.Invitation.where({ id: invitationId, workspaceId }).updateAll({ revokedAt: new Date() });
  });
}

export async function acceptInvitation(
  token: string,
  userId: string,
  userEmail: string
) {
  const tokenHash = createHash("sha256").update(token).digest("hex");

  return db.transaction(async (tx) => {
    // Look up the workspace without locking, then lock workspace before invitation.
    const initial = await tx.orm.public.Invitation.where({ tokenHash }).first();
    if (!initial) throw new InvitationNotFoundError("Invitation not found");
    const workspace = await tx.orm.public.Workspace.where({ id: initial.workspaceId }).forUpdate().first();
    if (!workspace) throw new InvitationNotFoundError("Invitation not found");
    const invitation = await tx.orm.public.Invitation.where({ tokenHash, workspaceId: workspace.id }).forUpdate().first();

    if (!invitation) {
      throw new InvitationNotFoundError("Invitation not found");
    }

    const isPending =
      invitation.acceptedAt === null &&
      invitation.revokedAt === null &&
      new Date(invitation.expiresAt).getTime() > Date.now();

    if (!isPending) {
      throw new InvitationNotPendingError("Invitation is not pending");
    }

    if (invitation.email !== userEmail.trim().toLowerCase()) {
      throw new InvitationEmailMismatchError(
        "This invitation belongs to a different email address"
      );
    }

    const existingMembership = await tx.orm.public.WorkspaceMember
      .where({
        workspaceId: invitation.workspaceId,
        userId,
      })
      .first();

    if (existingMembership) {
      throw new AlreadyWorkspaceMemberError(
        "User is already a workspace member"
      );
    }

    await tx.orm.public.WorkspaceMember.create({
      workspaceId: invitation.workspaceId,
      userId,
      role: invitation.role,
    });

    await tx.orm.public.ActivityLog.create({
      workspaceId: invitation.workspaceId,
      actorId: userId,
      actionType: "MEMBER_ADD",
      targetType: "MEMBER",
      targetId: userId,
      details: { role: invitation.role },
    });

    await tx.orm.public.Invitation
      .where({ id: invitation.id })
      .updateAll({ acceptedAt: new Date() });

    return {
      workspaceId: invitation.workspaceId,
      role: invitation.role,
    };
  });
}
