import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";

let cachedSpec: Record<string, unknown> | null = null;

export function loadOpenApiSpec(): Record<string, unknown> {
  if (cachedSpec) return cachedSpec;

  const specPath = path.resolve(process.cwd(), "be_docs", "api", "openapi.yaml");
  const raw = fs.readFileSync(specPath, "utf-8");
  cachedSpec = YAML.parse(raw) as Record<string, unknown>;
  return cachedSpec;
}
