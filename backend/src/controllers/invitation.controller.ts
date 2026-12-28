import type { Request, Response, NextFunction } from "express";
import {
  createInvitationSchema,
  acceptInvitationSchema,
} from "../validators/invitation.validator.js";
import {
  createInvitation,
  listPendingInvitations,
  revokeInvitation,
  WorkspaceNotFoundError,
  NotWorkspaceOwnerError,
  InvitationNotFoundError,
  InvitationNotPendingError,
  acceptInvitation,
  InvitationEmailMismatchError,
  AlreadyWorkspaceMemberError,
} from "../services/invitation.service.js";
import { sendInvitationEmail } from "../services/email.service.js";
import { parsePage } from "../utils/pagination.js";


export async function createInvitationController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  const workspaceIdParam = req.params.workspaceId;

  if (typeof workspaceIdParam !== "string" || workspaceIdParam.length === 0) {
    res.status(400).json({ message: "Workspace ID is required" });
    return;
  }

  const result = createInvitationSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      message: "Invalid invitation data",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const created = await createInvitation(
      workspaceIdParam,
      req.user.id,
      result.data
    );

    await sendInvitationEmail({
      to_email: created.invitation.email,
      inviter_name: req.user.name,
      workspace_name: created.workspaceName,
      role: result.data.role,
      token: created.token,
    });

    res.status(201).json(created.invitation);
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError) {
      res.status(404).json({ message: "Workspace not found" });
      return;
    }

    if (error instanceof NotWorkspaceOwnerError) {
      res.status(403).json({
        message: "Only the workspace owner can invite members",
      });
      return;
    }

    next(error);
  }
}

export async function listPendingInvitationsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  const workspaceIdParam = req.params.workspaceId;

  if (typeof workspaceIdParam !== "string" || workspaceIdParam.length === 0) {
    res.status(400).json({ message: "Workspace ID is required" });
    return;
  }

  try {
    const invitations = await listPendingInvitations(
      workspaceIdParam,
      req.user.id,
      parsePage(req.query)
    );

    res.status(200).json(invitations);
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError) {
      res.status(404).json({ message: "Workspace not found" });
      return;
    }

    if (error instanceof NotWorkspaceOwnerError) {
      res.status(403).json({
        message: "Only the workspace owner can view invitations",
      });
      return;
    }

    next(error);
  }
}

export async function revokeInvitationController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  const workspaceId = req.params.workspaceId;
  const invitationId = req.params.invitationId;

  if (typeof workspaceId !== "string" || !workspaceId) {
    res.status(400).json({ message: "Workspace ID is required" });
    return;
  }

  if (typeof invitationId !== "string" || !invitationId) {
    res.status(400).json({ message: "Invitation ID is required" });
    return;
  }

  try {
    await revokeInvitation(workspaceId, invitationId, req.user.id);
    res.status(204).end();
  } catch (error) {
    if (error instanceof WorkspaceNotFoundError) {
      res.status(404).json({ message: "Workspace not found" });
      return;
    }

    if (error instanceof NotWorkspaceOwnerError) {
      res.status(403).json({
        message: "Only the workspace owner can revoke invitations",
      });
      return;
    }

    if (error instanceof InvitationNotFoundError) {
      res.status(404).json({ message: "Invitation not found" });
      return;
    }

    if (error instanceof InvitationNotPendingError) {
      res.status(409).json({ message: "Invitation is no longer pending" });
      return;
    }

    next(error);
  }
}

export async function acceptInvitationController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  const result = acceptInvitationSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      message: "Invalid invitation data",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const membership = await acceptInvitation(
      result.data.token,
      req.user.id,
      req.user.email
    );

    res.status(200).json(membership);
  } catch (error) {
    if (error instanceof InvitationNotFoundError) {
      res.status(404).json({ message: "Invitation not found" });
      return;
    }

    if (error instanceof InvitationNotPendingError) {
      res.status(409).json({ message: "Invitation is no longer pending" });
      return;
    }

    if (error instanceof InvitationEmailMismatchError) {
      res.status(403).json({ message: "Invitation email does not match your account" });
      return;
    }

    if (error instanceof AlreadyWorkspaceMemberError) {
      res.status(409).json({ message: "You are already a workspace member" });
      return;
    }

    next(error);
  }
}
