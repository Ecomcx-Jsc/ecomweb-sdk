import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ADMIN_SDK, THEME_SDK, VERSION } from "./npm.mjs";
import { c, readJson, run } from "./util.mjs";
import { bundledSdkVersion, ensureProjectFeed, upgradeCsprojs, writeNugetConfig } from "./dotnet.mjs";

const SDK = [THEME_SDK, ADMIN_SDK];
/** Phiên bản mới nhất trên npm (dự phòng: phiên bản của CLI đang chạy). */
function latest(npmName) {
  try { return execFileSync("npm", ["view", npmName, "version"], { encoding: "utf8", shell: process.platform === "win32" }).trim(); }
  catch { return VERSION; }
}
const spec = (key) => `^${latest(key)}`;

/**
 * Đưa project theme/plugin lên SDK mới nhất trên npm (@ecomcx/ecomweb-theme-sdk, @ecomcx/ecomweb-admin-sdk).
 * Bỏ bản đang cài khỏi node_modules + package-lock.json rồi cài lại.
 * Website không phụ thuộc bản này: CMS build theme/plugin bằng SDK của chính nó; bản trong project dùng cho gợi ý code,
 * kiểm tra kiểu và `pack`.
 */
export async function upgrade(dir) {
  const dotnet = upgradeDotnet(dir);
  const pkgFile = path.join(dir, "package.json");
  const pkg = readJson(pkgFile);
  if (!pkg) {
    if (dotnet) return { upgraded: [], dotnet };
    throw new Error(`Không thấy package.json hay dự án C# (.csproj) ở ${dir}`);
  }
  const found = [];
  for (const section of ["dependencies", "devDependencies"])
    for (const name of SDK)
      if (pkg[section]?.[name] !== undefined) {
        const before = pkg[section][name];
        pkg[section][name] = spec(name);
        found.push({ name, before, installed: readJson(path.join(dir, "node_modules", ...name.split("/"), "package.json"))?.version ?? null });
      }
  if (!found.length) { console.log(c.dim("  Project không dùng @ecomcx/ecomweb-theme-sdk hay @ecomcx/ecomweb-admin-sdk — không có gì để nâng.")); return { upgraded: [] }; }
  fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + "\n");

  // Gỡ bản cũ khỏi lockfile + node_modules: npm giữ bản theo lockfile/cache nếu link không đổi
  const lockFile = path.join(dir, "package-lock.json");
  const lock = readJson(lockFile);
  if (lock?.packages) {
    for (const { name } of found) {
      delete lock.packages[`node_modules/${name}`];
      if (lock.packages[""]?.dependencies?.[name]) lock.packages[""].dependencies[name] = pkg.dependencies[name];
      if (lock.packages[""]?.devDependencies?.[name]) lock.packages[""].devDependencies[name] = pkg.devDependencies[name];
    }
    fs.writeFileSync(lockFile, JSON.stringify(lock, null, 2) + "\n");
  }
  for (const { name } of found) fs.rmSync(path.join(dir, "node_modules", ...name.split("/")), { recursive: true, force: true });

  console.log(c.cyan("• Cài SDK mới nhất…"));
  await run("npm", ["install", "--prefer-online", "--no-audit", "--no-fund", "--loglevel=error"], { cwd: dir, quiet: true, shell: process.platform === "win32" });
  const upgraded = found.map((f) => ({ ...f, now: readJson(path.join(dir, "node_modules", ...f.name.split("/"), "package.json"))?.version ?? null }));
  for (const u of upgraded) console.log(`  ${u.name.padEnd(16)} ${u.installed ?? "?"} → ${c.green(u.now ?? "?")}`);
  return { upgraded };
}

/**
 * Phần C# của plugin: SDK đi kèm bản CLI này → chép vào .ecomweb/nuget, nâng Ecomweb.Plugin.Sdk / .Testing trong mọi .csproj,
 * viết lại nuget.config (dự án cũ trỏ nuget.org / thư mục gói của máy khác). Không có .csproj → null.
 */
export function upgradeDotnet(dir) {
  const csprojs = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (["node_modules", "bin", "obj", ".git", ".ecomweb", "dist"].includes(e.name)) continue;
    if (e.isDirectory()) walk(path.join(d, e.name)); else if (e.name.endsWith(".csproj")) csprojs.push(path.join(d, e.name));
  } };
  walk(dir);
  if (!csprojs.length) return null;
  const version = bundledSdkVersion();
  ensureProjectFeed(dir);
  writeNugetConfig(dir, dir);
  // nuget.config cũ cạnh .csproj (backend/, tests/): viết lại cùng nguồn để không còn trỏ thư mục không tồn tại
  for (const p of csprojs) if (path.dirname(p) !== dir && fs.existsSync(path.join(path.dirname(p), "nuget.config"))) writeNugetConfig(path.dirname(p), dir);
  const changed = upgradeCsprojs(dir, version);
  console.log(`  ${"SDK C#".padEnd(16)} → ${c.green(version)}${changed.length ? c.dim(` (${changed.join(", ")})`) : ""}`);
  return { version, changed };
}
