#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const vendored = path.join(root, "scripts/fixtures/openapi-public.json");
const output = path.join(root, "packages/theme-sdk/src/generated/public-api.ts");
const { values, positionals } = parseArgs({ options: { check: { type: "boolean" } }, allowPositionals: true });
if (positionals.length > 1) throw new Error("Dùng: node scripts/gen-api-types.mjs [--check] [core-worktree-hoặc-file-json]");

const core = positionals[0] ? path.resolve(positionals[0]) : path.resolve(root, "../core/ecomweb");
const input = statSync(core, { throwIfNoEntry: false })?.isFile() ? core : path.join(core, "docs/api/openapi-public.json");
if (!existsSync(input)) throw new Error(`Thiếu ảnh chụp ${input}. Hãy truyền đường dẫn worktree core hoặc file JSON.`);

const source = readFileSync(input, "utf8").replace(/\r\n/g, "\n");
const document = JSON.parse(source);
for (const route of Object.keys(document.paths)) {
  if (!/^\/api\/(public|auth)\//.test(route)) throw new Error(`Route ngoài hợp đồng công khai: ${route}`);
}

const { default: openapiTS, astToString } = createRequire(import.meta.url)("openapi-typescript");
const ast = await openapiTS(document, { defaultNonNullable: false });
const generated = "// Sinh từ docs/api/openapi-public.json bằng node scripts/gen-api-types.mjs. Không sửa tay.\n"
  + astToString(ast, { fileName: "public-api.ts" });

if (values.check) {
  for (const [file, expected] of [[vendored, source], [output, generated]]) {
    if (!existsSync(file) || readFileSync(file, "utf8").replace(/\r\n/g, "\n") !== expected) {
      throw new Error(`${path.relative(root, file)} lệch ảnh chụp. Chạy lại: node scripts/gen-api-types.mjs ${JSON.stringify(input)}`);
    }
  }
  console.log("Kiểu API công khai khớp ảnh chụp OpenAPI");
} else {
  mkdirSync(path.dirname(output), { recursive: true });
  mkdirSync(path.dirname(vendored), { recursive: true });
  writeFileSync(output, generated);
  writeFileSync(vendored, source);
  console.log("Đã cập nhật ảnh chụp SDK và kiểu API công khai");
}
