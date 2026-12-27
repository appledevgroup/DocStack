import { Router, type ErrorRequestHandler, type Request, type Response } from "express";
import multer from "multer";
import path from "node:path";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.middleware.js";
import {
  createInitialFile, createVersion, deleteFile, getFileForUser, getVersionMetadata,
  listFiles, listVersions, readCurrentFileContent, readVersionContent, renameFile,
  restoreVersion, VersionError,
} from "./service.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 4, fieldSize: 4096 } });
const router = Router();
router.use(requireAuth);
const note = z.string().trim().max(1000).optional().transform(value => value || null);
const initialFields = z.object({ folderId: z.string().min(1).optional(), changeNote: note }).strict();
const renameFields = z.object({
  name: z.string().trim().min(1).max(255)
    .refine(name => name !== "." && name !== ".." && !/[\\/\u0000-\u001f\u007f]/.test(name)),
}).strict();
const updateFields = z.object({ baseVersionId: z.string().min(1), changeNote: note }).strict();
const count = z.string().regex(/^\d{1,6}$/).transform(Number);
const pageFields = z.object({ limit: count.refine(n => n >= 1 && n <= 100).optional(), offset: count.optional() }).strict();
const restoreFields = z.object({ baseVersionId: z.string().min(1), changeNote: note }).strict();
const mimes: Record<string, string> = { ".txt": "text/plain; charset=utf-8", ".pdf": "application/pdf", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation" };
function validateUpload(file: Express.Multer.File | undefined) {
  if (!file) throw new VersionError(400, "INVALID_UPLOAD", "A file is required");
  const name = path.basename(file.originalname.replaceAll("\\", "/"));
  if (!name || name === "." || name.length > 255 || /[\u0000-\u001f\u007f]/.test(name)) throw new VersionError(400, "INVALID_UPLOAD", "Invalid file name");
  const ext = path.extname(name).toLowerCase();
  const mime = mimes[ext];
  if (!mime) throw new VersionError(415, "UNSUPPORTED_FILE", "Only TXT, PDF, DOCX and PPTX files are supported");
  if (ext === ".pdf" && file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") throw new VersionError(415, "UNSUPPORTED_FILE", "Invalid PDF file");
  if ((ext === ".docx" || ext === ".pptx") && !file.buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]))) throw new VersionError(415, "UNSUPPORTED_FILE", "Invalid Office file");
  if (ext === ".txt") {
    try { if (file.buffer.includes(0)) throw new Error(); new TextDecoder("utf-8", { fatal: true }).decode(file.buffer); }
    catch { throw new VersionError(415, "UNSUPPORTED_FILE", "TXT files must contain UTF-8 text"); }
  }
  return { name, mime };
}
function fields<T>(schema: z.ZodType<T>, body: unknown): T {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new VersionError(400, "INVALID_INPUT", "Invalid request fields");
  return parsed.data;
}
function actor(req: Request): string { if (!req.user) throw new VersionError(401, "UNAUTHENTICATED", "Authentication required"); return req.user.id; }
function sendAttachment(res: Response, fileName: string, mimeType: string, content: Buffer) {
  res.set("X-Content-Type-Options", "nosniff");
  res.attachment(fileName);
  res.type(mimeType);
  res.send(content);
}

router.post("/repositories/:repositoryId/files", upload.single("file"), async (req, res) => {
  const details = validateUpload(req.file);
  const input = fields(initialFields, req.body);
  const result = await createInitialFile(req.params.repositoryId, actor(req), details.name, input.folderId ?? null, req.file!.buffer, details.mime, input.changeNote);
  res.status(201).json(result);
});
router.get("/repositories/:repositoryId/files", async (req, res) => {
  const { limit, offset } = fields(pageFields, req.query);
  const page = limit === undefined && offset === undefined ? undefined : { limit: limit ?? 100, offset: offset ?? 0 };
  res.json(await listFiles(req.params.repositoryId, actor(req), page));
});
router.get("/files/:fileId", async (req, res) => { res.json(await getFileForUser(req.params.fileId, actor(req))); });
router.patch("/files/:fileId", async (req, res) => {
  const { name } = fields(renameFields, req.body);
  res.json(await renameFile(req.params.fileId, actor(req), name));
});
router.delete("/files/:fileId", async (req, res) => {
  await deleteFile(req.params.fileId, actor(req));
  res.status(204).end();
});
router.get("/files/:fileId/download", async (req, res) => {
  const { fileName, mimeType, content } = await readCurrentFileContent(req.params.fileId, actor(req));
  res.set("Cache-Control", "private, no-store");
  sendAttachment(res, fileName, mimeType, content);
});
router.post("/files/:fileId/versions", upload.single("file"), async (req, res) => {
  const details = validateUpload(req.file);
  const input = fields(updateFields, req.body);
  res.status(201).json(await createVersion(req.params.fileId, actor(req), input.baseVersionId, req.file!.buffer, details.mime, input.changeNote));
});
router.get("/files/:fileId/versions", async (req, res) => { res.json(await listVersions(req.params.fileId, actor(req))); });
router.get("/versions/:versionId", async (req, res) => { res.json(await getVersionMetadata(req.params.versionId, actor(req))); });
router.get("/versions/:versionId/download", async (req, res) => {
  const { metadata, fileName, content } = await readVersionContent(req.params.versionId, actor(req));
  sendAttachment(res, fileName, metadata.mimeType, content);
});
router.post("/versions/:versionId/restore", async (req, res) => {
  const input = fields(restoreFields, req.body);
  res.status(201).json(await restoreVersion(req.params.versionId, actor(req), input.baseVersionId, input.changeNote));
});
export const versionErrorHandler: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof VersionError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message, ...(error.currentVersionId ? { currentVersionId: error.currentVersionId } : {}) } });
    return;
  }
  if (error instanceof multer.MulterError) {
    res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: { code: error.code, message: "Invalid or oversized upload" } });
    return;
  }
  next(error);
};
export default router;