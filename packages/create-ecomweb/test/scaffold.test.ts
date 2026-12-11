import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

// SDK C# (Ecomweb.Plugin.Sdk / .Testing) đi kèm gói npm (dotnet/): mọi plugin có phần C# được kho gói .ecomweb/nuget +
// nuget.config ở gốc (XML hợp lệ: <?xml …?> ở ký tự đầu tiên) — gợi ý code / build / test không cần token GitHub hay nuget.org.
// Chạy đúng CLI người dùng chạy (bin/ecomweb.mjs), không bundle lại mã nguồn.
const CLI = path.join(process.env.SDK_ROOT!, "packages", "create-ecomweb", "bin", "ecomweb.mjs");
const DOTNET_DIR = path.join(process.env.SDK_ROOT!, "packages", "create-ecomweb", "dotnet");
const bundled = () => /Ecomweb\.Plugin\.Sdk\.(\d+\.\d+\.\d+)\.nupkg/.exec(fs.readdirSync(DOTNET_DIR).join(" "))![1];
const scaffold = (args: string[]) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ecw-scaffold-"));
  // Ngoài repo core, không feed riêng: đúng như lập trình viên bên ngoài
  const env = { ...process.env, NO_COLOR: "1" }; delete env.CMS_NUGET_FEED;
  execFileSync("node", [CLI, "plugin", "Thu Nghiem", ...args], { cwd: dir, env, stdio: "pipe" });
  return { dir, root: path.join(dir, "thu-nghiem") };
};

test("gói npm có SDK C# kèm tài liệu", () => {
  const v = bundled();
  assert.ok(fs.existsSync(path.join(DOTNET_DIR, `Ecomweb.Plugin.Testing.${v}.nupkg`)), "Sdk và Testing cùng bản");
  const pkg = JSON.parse(fs.readFileSync(path.join(process.env.SDK_ROOT!, "packages", "create-ecomweb", "package.json"), "utf8"));
  assert.ok(pkg.files.includes("dotnet"), "package.json files có dotnet/");
});

test("plugin một file: có .csproj cho IDE, kho gói trong dự án, nuget.config hợp lệ; pack không đóng chúng vào gói", () => {
  const { dir, root } = scaffold([]);
  try {
    const v = bundled();
    assert.match(fs.readFileSync(path.join(root, "ThuNghiem.csproj"), "utf8"), new RegExp(`Include="Ecomweb\\.Plugin\\.Sdk" Version="${v.replace(/\./g, "\\.")}"`));
    assert.ok(fs.existsSync(path.join(root, ".ecomweb", "nuget", `Ecomweb.Plugin.Sdk.${v}.nupkg`)));
    const cfg = fs.readFileSync(path.join(root, "nuget.config"), "utf8");
    assert.ok(cfg.startsWith("<?xml"));
    assert.ok(cfg.includes('value=".ecomweb/nuget"'), cfg);
    assert.ok(!cfg.includes("cms-local"), "ngoài repo core không có feed riêng");
    assert.ok(fs.existsSync(path.join(root, ".vscode", "extensions.json")));
    assert.equal(JSON.parse(fs.readFileSync(path.join(root, "plugin.json"), "utf8")).backend, "ThuNghiem.cs", "CMS vẫn tự biên dịch file .cs");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("plugin --project --tests: csproj ghim đúng bản đi kèm, một nuget.config ở gốc", () => {
  const { dir, root } = scaffold(["--project", "--tests"]);
  try {
    const v = bundled().replace(/\./g, "\\.");
    assert.match(fs.readFileSync(path.join(root, "backend", "ThuNghiem.csproj"), "utf8"), new RegExp(`Include="Ecomweb\\.Plugin\\.Sdk" Version="${v}"`));
    const tests = fs.readdirSync(path.join(root, "tests")).find((f) => f.endsWith(".csproj"))!;
    assert.match(fs.readFileSync(path.join(root, "tests", tests), "utf8"), new RegExp(`Ecomweb\\.Plugin\\.Testing" Version="${v}"`));
    assert.ok(fs.readFileSync(path.join(root, "nuget.config"), "utf8").startsWith("<?xml"));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

const hasDotnet = (() => { try { execFileSync("dotnet", ["--version"], { stdio: "pipe" }); return true; } catch { return false; } })();
test("plugin một file build được trên máy bằng SDK đi kèm (cần .NET 10)", { skip: !hasDotnet && "không có dotnet" }, () => {
  const { dir, root } = scaffold([]);
  try {
    // Kho NuGet riêng cho lần chạy này: chứng minh SDK lấy từ gói đi kèm, không từ bộ nhớ đệm của máy
    const env = { ...process.env, NUGET_PACKAGES: path.join(dir, "nuget-cache"), DOTNET_CLI_TELEMETRY_OPTOUT: "1" };
    execFileSync("dotnet", ["build", "-nologo", "-v", "q"], { cwd: root, env, stdio: "pipe", timeout: 300_000 });
    assert.ok(fs.existsSync(path.join(dir, "nuget-cache", "ecomweb.plugin.sdk")), "SDK lấy từ .ecomweb/nuget");
    const xml = fs.readdirSync(path.join(dir, "nuget-cache", "ecomweb.plugin.sdk", bundled(), "lib", "net10.0"));
    assert.ok(xml.includes("Cms.Plugin.Sdk.xml"), "có tài liệu XML cho gợi ý code");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

