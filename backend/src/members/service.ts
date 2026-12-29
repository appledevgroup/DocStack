import { db } from "../config/database.js";
import type { Page } from "../utils/pagination.js";

export type MemberRole = "OWNER" | "EDITOR" | "VIEWER";
export type EditableRole = "EDITOR" | "VIEWER";

export class MembershipError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/** Lock the workspace so membership operations in this service run in order. */
async function withWorkspace<T>(workspaceId: string, action: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0], ownerId: string) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    const workspace = await tx.orm.public.Workspace.where({ id: workspaceId }).forUpdate().first();
    if (!workspace) throw new MembershipError(404, "NOT_FOUND", "Workspace not found");
    return action(tx, workspace.ownerId);
  });
}

export const membershipService = {
  async list(workspaceId: string, actorId: string, page?: Page) {
    return withWorkspace(workspaceId, async (tx) => {
      const actor = await tx.orm.public.WorkspaceMember.where({ workspaceId, userId: actorId }).first();
      if (!actor) throw new MembershipError(403, "FORBIDDEN", "Workspace membership required");
      let query = tx.orm.public.WorkspaceMember.where({ workspaceId })
        .include("user", (user) => user.select("id", "name"))
        .orderBy([member => member.joinedAt.asc(), member => member.userId.asc()]);
      if (page) query = query.offset(page.offset).limit(page.limit);
      const members = await query.all();
      return members.map((member) => {
        if (!member.user) throw new Error("Membership refers to a missing user");
        return { id: member.user.id, name: member.user.name, role: member.role, joinedAt: member.joinedAt };
      });
    });
  },

  async changeRole(workspaceId: string, actorId: string, userId: string, role: EditableRole) {
    return withWorkspace(workspaceId, async (tx, ownerId) => {
      const actor = await tx.orm.public.WorkspaceMember.where({ workspaceId, userId: actorId }).first();
      if (!actor || actor.role !== "OWNER" || ownerId !== actorId) throw new MembershipError(403, "FORBIDDEN", "Workspace owner access required");
      const target = await tx.orm.public.WorkspaceMember.where({ workspaceId, userId }).first();
      if (!target) throw new MembershipError(404, "NOT_FOUND", "Member not found");
      if (target.role === "OWNER" || userId === ownerId) throw new MembershipError(403, "OWNER_PROTECTED", "The workspace owner cannot be modified");
      if (target.role !== role) {
        await tx.orm.public.WorkspaceMember.where({ workspaceId, userId }).update({ role });
        await tx.orm.public.ActivityLog.create({ workspaceId, actorId, actionType: "ROLE_CHANGE", targetType: "MEMBER", targetId: userId, details: { previousRole: target.role, role } });
      }
      return { userId, workspaceId, role };
    });
  },

  async remove(workspaceId: string, actorId: string, userId: string) {
    await withWorkspace(workspaceId, async (tx, ownerId) => {
      const actor = await tx.orm.public.WorkspaceMember.where({ workspaceId, userId: actorId }).first();
      if (!actor || actor.role !== "OWNER" || ownerId !== actorId) throw new MembershipError(403, "FORBIDDEN", "Workspace owner access required");
      const target = await tx.orm.public.WorkspaceMember.where({ workspaceId, userId }).first();
      if (!target) throw new MembershipError(404, "NOT_FOUND", "Member not found");
      if (target.role === "OWNER" || userId === ownerId) throw new MembershipError(403, "OWNER_PROTECTED", "The workspace owner cannot be removed");
      const user = await tx.orm.public.User.where({ id: userId }).first();
      if (!user) throw new Error("Membership refers to a missing user");
      // The workspace lock also serializes invitation creation and acceptance.
      await tx.orm.public.Invitation.where({ workspaceId, email: user.email.trim().toLowerCase(), acceptedAt: null, revokedAt: null }).updateAll({ revokedAt: new Date() });
      await tx.orm.public.WorkspaceMember.where({ workspaceId, userId }).delete();
      await tx.orm.public.ActivityLog.create({ workspaceId, actorId, actionType: "MEMBER_REMOVE", targetType: "MEMBER", targetId: userId, details: { previousRole: target.role } });
    });
  },
};
