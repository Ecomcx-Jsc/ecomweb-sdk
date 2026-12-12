import path from "node:path";
import { DEFAULT_ENV_PORT } from "./env-ports.mjs";
import { CLI, VERSION } from "./npm.mjs";
import { write } from "./util.mjs";

export const THEME_TEST = "tests/smoke.spec.ts";
export const ADMIN_TEST = "tests/admin.test.mjs";

export function scaffoldThemeTests(root, ci) {
  write(path.join(root, THEME_TEST), `import { expect, test } from "@playwright/test";

test.use({ baseURL: process.env.ECOMWEB_URL || "http://localhost:${DEFAULT_ENV_PORT}" });

const pages = [
  { name: "Trang chủ", path: "/", status: 200 },
  { name: "Bài viết", path: process.env.ECOMWEB_POST_PATH || "/chao-mung", status: 200 },
  { name: "Trang 404", path: "/ecomweb-smoke-page-does-not-exist", status: 404 },
];

for (const pageCase of pages) {
  test(pageCase.name, async ({ page }) => {
    const response = await page.goto(pageCase.path);
    expect(response?.status()).toBe(pageCase.status);
    await expect(page).toHaveTitle(/\\S/);
  });
}
`);
  write(path.join(root, ".ecomwebignore"), `/tests/\n/test-results/\n${ci ? "/.github/\n" : ""}`);
}

export function scaffoldBackendUnitTest(root, cls, backend) {
  const project = backend === "project" ? `backend/${cls}.csproj` : `${cls}.csproj`;
  const testDir = path.join(root, "tests", `${cls}.Tests`);
  write(path.join(testDir, `${cls}.Tests.csproj`), `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <IsPackable>false</IsPackable>
    <IsTestProject>true</IsTestProject>
  </PropertyGroup>
  <ItemGroup>
    <ProjectReference Include="../../${project}" />
    <PackageReference Include="Microsoft.NET.Test.Sdk" Version="17.14.1" />
    <PackageReference Include="xunit" Version="2.9.3" />
    <PackageReference Include="xunit.runner.visualstudio" Version="3.1.4" />
  </ItemGroup>
</Project>
`);
  write(path.join(testDir, "EntryTests.cs"), `using ${cls};
using Xunit;

public class EntryTests
{
    [Fact]
    public void FormatContact_IncludesNameAndEmail()
    {
        Assert.Equal("An <an@example.com>", Entry.FormatContact("An", "an@example.com"));
    }
}
`);
}

export function scaffoldAdminTest(root) {
  write(path.join(root, "admin", "src", "greeting.mjs"), `/** @param {string | null} draft @param {string | undefined} saved */
export function resolveGreeting(draft, saved) {
  return draft ?? saved ?? "";
}
`);
  write(path.join(root, ADMIN_TEST), `import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveGreeting } from "../admin/src/greeting.mjs";

test("Dùng bản nháp, kể cả khi người dùng xoá lời chào", () => {
  assert.equal(resolveGreeting("Xin chào!", "Đã lưu"), "Xin chào!");
  assert.equal(resolveGreeting("", "Đã lưu"), "");
  assert.equal(resolveGreeting(null, "Đã lưu"), "Đã lưu");
  assert.equal(resolveGreeting(null, undefined), "");
});
`);
}

export function scaffoldCi(root, { theme = false, backend, admin, frontend, cls } = {}) {
  write(path.join(root, ".github", "workflows", "ci.yml"), `name: CI

on: [push, pull_request]

jobs:
  verify:
    runs-on: ubuntu-latest
${theme ? `    env:
      ECOMWEB_URL: \${{ vars.ECOMWEB_URL }}
      ECOMWEB_POST_PATH: \${{ vars.ECOMWEB_POST_PATH }}
` : ""}    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '24'
${backend ? `      - uses: actions/setup-dotnet@v4
        with:
          dotnet-version: '10.0.x'
` : ""}${theme || admin || frontend ? `      - run: npm install
` : ""}      - run: npm install --global ${CLI}@${VERSION}
      - run: create-ecomweb validate
      - run: create-ecomweb typecheck
${backend ? `      - run: dotnet test tests/${cls}.Tests/${cls}.Tests.csproj
` : ""}${admin ? `      - run: npm test
` : ""}${theme ? `      - name: Cài Chromium cho Playwright
        if: env.ECOMWEB_URL != ''
        run: npx playwright install --with-deps chromium
      - name: Smoke test theme
        if: env.ECOMWEB_URL != ''
        run: npm test
` : ""}      - run: create-ecomweb pack
`);
}
