#!/usr/bin/env node
// Lấy SDK C# của plugin (Ecomweb.Plugin.Sdk / .Testing, kèm tài liệu XML) từ repo core vào packages/create-ecomweb/dotnet/ —
// đi kèm gói npm để người viết plugin có gợi ý code mà không cần token GitHub / nuget.org. Chạy khi phát hành, sau khi core
// đã nâng phiên bản (cùng đợt: content → editor/sdk → core thì chạy lại sau khi core bump, trước khi đóng gói sdk).
//   node scripts/sync-dotnet-sdk.mjs [thư mục core]     (mặc định ../core/ecomweb)
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const core = path.resolve(process.argv[2] ?? path.join(root, "..", "core", "ecomweb"));
if (!existsSync(path.join(core, "backend", "src", "Cms.Plugin.Sdk"))) { console.error(`Không thấy repo core ở ${core}`); process.exit(1); }
const out = mkdtempSync(path.join(os.tmpdir(), "ecw-dotnet-"));
try {
  for (const p of ["Cms.Plugin.Sdk", "Cms.Plugin.Testing"])
    execFileSync("dotnet", ["pack", path.join(core, "backend", "src", p), "-c", "Release", "-o", out, "--nologo", "-v", "q"], { stdio: "inherit" });
  const dest = path.join(root, "packages", "create-ecomweb", "dotnet");
  mkdirSync(dest, { recursive: true });
  for (const f of readdirSync(dest)) if (f.endsWith(".nupkg")) rmSync(path.join(dest, f));
  for (const f of readdirSync(out).filter((f) => f.endsWith(".nupkg"))) { copyFileSync(path.join(out, f), path.join(dest, f)); console.log("  " + f); }
} finally { rmSync(out, { recursive: true, force: true }); }
