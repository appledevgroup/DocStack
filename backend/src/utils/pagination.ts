import { z } from "zod";

export type Page = { limit: number; offset: number };
export class PaginationError extends Error {}

const number = z.string().regex(/^\d{1,6}$/).transform(Number);
const schema = z.object({
  limit: number.refine(value => value >= 1 && value <= 100).optional(),
  offset: number.refine(value => value <= 100_000).optional(),
}).strict();

// Preserve the existing array response and unpaged behavior when omitted.
export function parsePage(query: unknown): Page | undefined {
  const parsed = schema.safeParse(query);
  if (!parsed.success) throw new PaginationError("limit must be 1–100 and offset must be 0–100000");
  const { limit, offset } = parsed.data;
  return limit === undefined && offset === undefined ? undefined : { limit: limit ?? 100, offset: offset ?? 0 };
}
