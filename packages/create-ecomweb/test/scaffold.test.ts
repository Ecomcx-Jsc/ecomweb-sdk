import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { DEFAULT_ENV_PORT } from "../lib/env-ports.mjs";

// SDK C# (Ecomweb.Plugin.Sdk / .Testing) đi kèm gói npm (dotnet/): mọi plugin có phần C# được kho gói .ecomweb/nuget +
// nuget.config ở gốc (XML hợp lệ: <?xml …?> ở ký tự đầu tiên) — gợi ý code / build / test không cần token GitHub hay nuget.org.
// Chạy đúng CLI người dùng chạy (bin/ecomweb.mjs), không bundle lại mã nguồn.
const CLI = path.join(process.env.SDK_ROOT!, "packages", "create-ecomweb", "bin", "ecomweb.mjs");
const DOTNET_DIR = path.join(process.env.SDK_ROOT!, "packages", "create-ecomweb", "dotnet");
const bundled = () => /Ecomweb\.Plugin\.Sdk\.(\d+\.\d+\.\d+)\.nupkg/.exec(fs.readdirSync(DOTNET_DIR).join(" "))![1];
const scaffold = (args: string[], kind = "plugin") => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ecw-scaffold-"));
  // Ngoài repo core, không feed riêng: đúng như lập trình viên bên ngoài
  const env = { ...process.env, NO_COLOR: "1" }; delete env.CMS_NUGET_FEED;
  execFileSync(process.execPath, [CLI, kind, "Thu Nghiem", ...args], { cwd: dir, env, stdio: "pipe" });
  return { dir, root: path.join(dir, "thu-nghiem") };
};
const read = (root: string, file: string) => fs.readFileSync(path.join(root, file), "utf8");
const workflow = ".github/workflows/ci.yml";
const unitProject = "tests/ThuNghiem.Tests/ThuNghiem.Tests.csproj";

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
    assert.ok(!fs.existsSync(path.join(root, workflow)));
    assert.match(read(root, unitProject), /<ProjectReference Include="..\/..\/ThuNghiem\.csproj" \/>/);
    assert.match(read(root, "tests/ThuNghiem.Tests/EntryTests.cs"), /Entry\.FormatContact\(/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("plugin --project --tests: csproj ghim đúng bản đi kèm, một nuget.config ở gốc", () => {
  const { dir, root } = scaffold(["--project", "--tests", "--admin", "--ci"]);
  try {
    const v = bundled().replace(/\./g, "\\.");
    assert.match(fs.readFileSync(path.join(root, "backend", "ThuNghiem.csproj"), "utf8"), new RegExp(`Include="Ecomweb\\.Plugin\\.Sdk" Version="${v}"`));
    const tests = fs.readdirSync(path.join(root, "tests")).find((f) => f.endsWith(".csproj"))!;
    assert.match(fs.readFileSync(path.join(root, "tests", tests), "utf8"), new RegExp(`Ecomweb\\.Plugin\\.Testing" Version="${v}"`));
    assert.match(read(root, `tests/${tests}`), /<Compile Remove="ThuNghiem\.Tests\/\*\*" \/>/);
    assert.match(read(root, unitProject), /<ProjectReference Include="..\/..\/backend\/ThuNghiem\.csproj" \/>/);
    assert.ok(fs.readFileSync(path.join(root, "nuget.config"), "utf8").startsWith("<?xml"));

    const ci = read(root, workflow);
    assert.match(ci, /dotnet-version: '10\.0\.x'/);
    assert.ok(ci.includes(`run: dotnet test ${unitProject}`));
    assert.match(ci, /run: npm test/);
    assert.doesNotMatch(ci, /playwright|env up|dotnet test tests\/ThuNghiem\.Tests\.csproj/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("theme có script Playwright và workflow chỉ khi dùng --ci", () => {
  for (const args of [[], ["--ci"]]) {
    const { dir, root } = scaffold(args, "theme");
    try {
      const pkg = JSON.parse(read(root, "package.json"));
      assert.equal(pkg.scripts.test, "playwright test tests/smoke.spec.ts");
      assert.ok(pkg.devDependencies["@playwright/test"]);
      assert.ok(!pkg.dependencies["@playwright/test"]);
      const smoke = read(root, "tests/smoke.spec.ts");
      assert.ok(smoke.includes(`process.env.ECOMWEB_URL || "http://localhost:${DEFAULT_ENV_PORT}"`));
      assert.match(smoke, /toHaveTitle/);
      assert.equal((smoke.match(/status: 200/g) ?? []).length, 2);
      assert.match(smoke, /status: 404/);
      assert.equal(fs.existsSync(path.join(root, workflow)), Boolean(args.length));
      if (args.length) {
        const ci = read(root, workflow);
        assert.ok(ci.includes("ECOMWEB_URL: ${{ vars.ECOMWEB_URL }}"));
        assert.match(ci, /if: env\.ECOMWEB_URL != ''\n\s+run: npx playwright install/);
        assert.match(ci, /if: env\.ECOMWEB_URL != ''\n\s+run: npm test/);
        assert.match(ci, /create-ecomweb validate[\s\S]+create-ecomweb typecheck[\s\S]+create-ecomweb pack/);
      }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
});

test("theme có editor.css khung selector rỗng + theme.json khai editorStyles / editor", () => {
  for (const args of [[], ["--blocks"]]) {
    const { dir, root } = scaffold(args, "theme");
    try {
      const manifest = JSON.parse(read(root, "theme.json"));
      assert.deepEqual(manifest.editorStyles, ["editor.css"]);
      assert.deepEqual(manifest.editor, { contentClass: "", titleClass: "", contentWidth: "" });
      assert.equal(manifest.editing, args.length ? "blocks" : undefined); // `editing` vẫn là chế độ dựng (chuỗi)
      const css = read(root, "editor.css");
      for (const sel of ["body", ".ecx-doc-title", "h1", "h6", "p", "a", "ul, ol", "blockquote", "img", "figcaption", "table", ".ecx-button", "pre, code", ".ecx-group", ".ecx-columns", ".ecx-align-wide", ".ecx-align-full"]) assert.ok(css.includes(`\n${sel} {}`), sel);
      assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /:\s*[^;{}]+;/); // không có thuộc tính nào
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
});

test("plugin chỉ có admin chạy test Node bằng CLI và không sinh test C#", () => {
  const { dir, root } = scaffold(["--no-backend", "--admin", "--tests", "--ci"]);
  try {
    assert.deepEqual(fs.readdirSync(path.join(root, "tests")), ["admin.test.mjs"]);
    assert.ok(!fs.existsSync(path.join(root, "nuget.config")));
    assert.equal(JSON.parse(read(root, "package.json")).scripts.test, "node --test tests/admin.test.mjs");
    assert.doesNotMatch(read(root, workflow), /dotnet/);
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const output = execFileSync(process.execPath, [CLI, "test", root], { cwd: dir, env, encoding: "utf8" });
    assert.match(output, /Dùng bản nháp/);
    assert.ok(!fs.existsSync(path.join(root, "dist")));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("CLI chạy Playwright trong thư mục theme và truyền mã thoát", () => {
  const { dir, root } = scaffold([], "theme");
  try {
    const playwrightDir = path.join(root, "node_modules", "@playwright", "test");
    fs.mkdirSync(playwrightDir, { recursive: true });
    fs.writeFileSync(path.join(playwrightDir, "cli.js"), `
      console.log(JSON.stringify({ cwd: process.cwd(), args: process.argv.slice(2), url: process.env.ECOMWEB_URL }));
      process.exitCode = 7;
    `);
    const url = "http://localhost:8181";
    const result = spawnSync(process.execPath, [CLI, "test", root], { cwd: dir, env: { ...process.env, ECOMWEB_URL: url }, encoding: "utf8" });
    assert.equal(result.status, 7, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { cwd: fs.realpathSync(root), args: ["test", "tests/smoke.spec.ts"], url });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test("CLI vẫn đóng gói plugin cũ trước khi chạy xUnit tích hợp", { skip: process.platform === "win32" }, () => {
  const { dir, root } = scaffold(["--tests"]);
  try {
    fs.rmSync(path.join(root, "tests", "ThuNghiem.Tests"), { recursive: true });
    fs.writeFileSync(path.join(dir, "dotnet"), `#!${process.execPath}
const fs = require("node:fs");
const { CMS_TEST_PACKAGE, CMS_TEST_SLUG, CMS_URL } = process.env;
console.log(JSON.stringify({ args: process.argv.slice(2), zipExists: fs.existsSync(CMS_TEST_PACKAGE), slug: CMS_TEST_SLUG, url: CMS_URL }));
`, { mode: 0o755 });
    const url = "http://localhost:8181";
    const output = execFileSync(process.execPath, [CLI, "test", root, "--url", url], {
      cwd: dir, env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}` }, encoding: "utf8",
    });
    const dotnet = JSON.parse(output.trim().split("\n").at(-1)!);
    assert.deepEqual(dotnet, { args: ["test", path.join(root, "tests"), "--nologo"], zipExists: true, slug: "thu-nghiem", url });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

const hasDotnet = (() => { try { execFileSync("dotnet", ["--version"], { stdio: "pipe" }); return true; } catch { return false; } })();
test("MSBuild đọc được csproj xUnit và tìm đúng dự án plugin", { skip: !hasDotnet && "không có dotnet" }, () => {
  for (const [args, reference] of [[[], "ThuNghiem.csproj"], [["--project"], "backend/ThuNghiem.csproj"]] as const) {
    const { dir, root } = scaffold([...args]);
    try {
      const output = execFileSync("dotnet", ["msbuild", unitProject, "-nologo", "-getProperty:TargetFramework", "-getItem:ProjectReference"], { cwd: root, encoding: "utf8" });
      const { Properties, Items } = JSON.parse(output);
      assert.equal(Properties.TargetFramework, "net10.0");
      assert.deepEqual(Items.ProjectReference.map((item: { FullPath: string }) => item.FullPath), [path.join(fs.realpathSync(root), reference)]);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
});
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

