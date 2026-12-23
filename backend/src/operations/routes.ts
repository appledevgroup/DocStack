import { Router } from "express";
import { buildOpenApi } from "./openapi.js";

export const operationsRouter = Router();
const specification = buildOpenApi();
operationsRouter.get("/api/openapi.json", (_req, res) => {
  res.set("Cache-Control", "no-cache");
  res.json(specification);
});
