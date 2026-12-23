import { db } from "../config/database.js";

export const activityActions = ["UPLOAD", "UPDATE", "RESTORE", "DELETE", "MEMBER_ADD", "MEMBER_REMOVE", "ROLE_CHANGE"] as const;
export type ActivityAction = typeof activityActions[number];
export class ActivityError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

// Details come from several feature services. Only publish approved keys and
// primitive values; never expose tokens, file contents, or arbitrary metadata.
function publicDetails(details: unknown): Record<string, string | number | boolean | null> | null {
  if (!details || typeof details !== "object" || Array.isArray(details)) return null;
  const allowed = ["fileId", "versionNumber", "restoredVersionId", "previousRole", "role", "previousName", "name"];
  const result: Record<string, string | number | boolean | null> = {};
  for (const key of allowed) {
    const value = (details as Record<string, unknown>)[key];
    if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") result[key] = value;
  }
  return Object.keys(result).length ? result : null;
}

export async function listActivity(workspaceId: string, actorId: string, options: { limit: number; offset: number; actionType?: ActivityAction; actorId?: string }) {
  return db.transaction(async tx => {
    // Serialize with member removal so an already removed user cannot start a read.
    const workspace = await tx.orm.public.Workspace.where({ id: workspaceId }).forUpdate().first();
    if (!workspace) throw new ActivityError(404, "NOT_FOUND", "Workspace not found");
    const member = await tx.orm.public.WorkspaceMember.where({ workspaceId, userId: actorId }).first();
    if (!member) throw new ActivityError(403, "FORBIDDEN", "Workspace membership required");
    let query = tx.orm.public.ActivityLog.where({ workspaceId });
    if (options.actionType) query = query.where({ actionType: options.actionType });
    if (options.actorId) query = query.where({ actorId: options.actorId });
    const rows = await query.include("actor", user => user.select("id", "name"))
      .orderBy([row => row.createdAt.desc(), row => row.id.desc()])
      .offset(options.offset).limit(options.limit + 1).all();
    const hasMore = rows.length > options.limit;
    return {
      items: rows.slice(0, options.limit).map(row => {
        if (!row.actor) throw new Error("Activity references a missing actor");
        return { id: row.id, workspaceId: row.workspaceId, actor: row.actor, actionType: row.actionType, targetType: row.targetType, targetId: row.targetId, details: publicDetails(row.details), createdAt: row.createdAt };
      }),
      nextOffset: hasMore ? options.offset + options.limit : null,
    };
  });
}
