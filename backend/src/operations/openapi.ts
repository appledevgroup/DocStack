import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

type JsonObject = Record<string, any>;
const methods = new Set(["get", "put", "post", "delete", "options", "head", "patch", "trace"]);

// Each spec owns its components: namespace them so identical names in
// independent documents cannot accidentally override each other.
function namespace(value: unknown, prefix: string): unknown {
  if (Array.isArray(value)) return value.map(item => namespace(item, prefix));
  if (!value || typeof value !== "object") return value;
  const result: JsonObject = {};
  for (const [key, item] of Object.entries(value)) {
    if (key === "$ref" && typeof item === "string") {
      result[key] = item.replace(/^#\/components\/([^/]+)\/([^/]+)/, (_match, type: string, name: string) => `#/components/${type}/${prefix}_${name}`);
    } else if (key === "security" && Array.isArray(item)) {
      result[key] = item.map((requirement: Record<string, unknown>) => Object.fromEntries(Object.entries(requirement).map(([scheme, scopes]) => [`${prefix}_${scheme}`, scopes])));
    } else result[key] = namespace(item, prefix);
  }
  return result;
}

export function buildOpenApi(): JsonObject {
  const combined: JsonObject = {
    openapi: "3.0.3",
    info: { title: "DocStack API", version: "0.1.0", license: { name: "MIT", url: "https://opensource.org/license/mit" }, description: "Implemented backend APIs. State-changing requests require the configured Origin. See the individual feature specifications for details." },
    servers: [{ url: "/api/v1" }], paths: {}, components: {},
  };
  for (const prefix of ["core", "auth", "version", "comparison", "repository"]) {
    const file = fileURLToPath(new URL(`../../docs/${prefix}.openapi.yaml`, import.meta.url));
    const source = namespace(parse(readFileSync(file, "utf8")), prefix) as JsonObject;
    for (const [type, components] of Object.entries(source.components ?? {})) {
      combined.components[type] ??= {};
      for (const [name, item] of Object.entries(components as JsonObject)) combined.components[type][`${prefix}_${name}`] = item;
    }
    for (const [path, pathItem] of Object.entries(source.paths as JsonObject)) {
      const target = combined.paths[path] ??= {};
      for (const [key, item] of Object.entries(pathItem as JsonObject)) {
        if (key in target) throw new Error(`Duplicate OpenAPI path/method: ${path} ${key}`);
        if (methods.has(key) && source.security && !("security" in (item as JsonObject))) {
          target[key] = { ...(item as JsonObject), security: source.security };
        } else target[key] = item;
      }
    }
  }
  return combined;
}
