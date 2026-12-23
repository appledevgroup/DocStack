import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes.js";
import invitationRoutes from "./routes/invitation.routes.js";
import workspaceRoutes from "./routes/workspace.routes.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { csrfProtection } from "./middleware/csrf.middleware.js";
import { requireAuth } from "./middleware/auth.middleware.js";
import { membershipRouter, membershipErrorHandler } from "./members/routes.js";
import folderRoutes from "./routes/folder.routes.js";
import comparisonRoutes from "./routes/comparison.routes.js";
import versionRoutes, { versionErrorHandler } from "./versions/routes.js";
import { activityRouter, activityErrorHandler } from "./activity/routes.js";
import { databaseReadiness } from "./operations/readiness.js";
import { operationsRouter } from "./operations/routes.js";
import repositoryRoutes from "./routes/repository.routes.js";

const app = express();

const frontendOrigin = process.env.FRONTEND_ORIGIN;

if (!frontendOrigin) {
  throw new Error("FRONTEND_ORIGIN is not configured");
}

app.use(cors({
  origin: frontendOrigin,
  credentials: true,
}));

app.use(express.json());
app.use(csrfProtection);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});
app.get("/ready", databaseReadiness);
app.use(operationsRouter);

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1", workspaceRoutes);
app.use("/api/v1", repositoryRoutes);
app.use("/api/v1", folderRoutes);
app.use("/api/v1", invitationRoutes);
app.use("/api/v1", activityRouter);
app.use("/api/v1/workspaces/:workspaceId/members", requireAuth, membershipRouter);
app.use("/api/v1", comparisonRoutes);
app.use("/api/v1", versionRoutes);

app.use(membershipErrorHandler);
app.use(versionErrorHandler);
app.use(activityErrorHandler);
app.use(errorHandler);

export default app;
