// Generates src/api/schema.d.ts from the backend's OpenAPI files.
// Needs the backend dependencies installed, but no running server or database.
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildOpenApi } from "../../backend/src/operations/openapi.ts";

const output = fileURLToPath(
  new URL("../src/api/schema.d.ts", import.meta.url),
);
const spec = buildOpenApi();

// Health, readiness and the spec itself live outside /api/v1, which every
// other path is relative to, so they are left out of the types.
for (const [route, item] of Object.entries(spec.paths)) {
  if (Object.values(item).some((operation) => operation.servers))
    delete spec.paths[route];
}

const folder = mkdtempSync(path.join(tmpdir(), "docstack-openapi-"));
try {
  writeFileSync(path.join(folder, "openapi.json"), JSON.stringify(spec));

  // openapi-typescript does not run on the TypeScript 7 this project uses, so
  // npx runs it with its own TypeScript 5 instead of it being a dependency.
  const { status, error } = spawnSync(
    "npx",
    [
      "--yes",
      "-p",
      "typescript@5.9.3",
      "-p",
      "openapi-typescript@7.13.0",
      "openapi-typescript",
      "openapi.json",
      "-o",
      "schema.d.ts",
    ],
    { cwd: folder, stdio: "inherit", shell: process.platform === "win32" },
  );
  if (error) throw error;
  if (status !== 0)
    throw new Error(`openapi-typescript exited with status ${status}`);

  // Upload fields are typed as string by default, but uploads send a File.
  const types = readFileSync(path.join(folder, "schema.d.ts"), "utf8").replace(
    /(\/\*\* Format: binary \*\/\s+file: )string;/g,
    "$1File;",
  );
  mkdirSync(path.dirname(output), { recursive: true });
  writeFileSync(output, types);
} finally {
  rmSync(folder, { recursive: true, force: true });
}
