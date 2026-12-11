// SDK C# cho phần backend của plugin (Ecomweb.Plugin.Sdk / .Testing) đi kèm gói npm này, thư mục dotnet/ — người viết plugin
// có gợi ý code, mô tả khi rê chuột, build và test trên máy mà không cần token GitHub hay nuget.org.
// Gói chỉ là phần khai báo (interface, kiểu, tên hook): lúc chạy plugin luôn dùng bản của CMS đang chạy, không sửa gì vào core.
// Cập nhật thư mục dotnet/ khi phát hành: node scripts/sync-dotnet-sdk.mjs <thư mục core> (lấy đúng bản core cùng đợt).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findCmsRepo, write } from "./util.mjs";

export const BUNDLED_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "dotnet");
/** Kho gói trong dự án plugin (pack không đóng .ecomweb/ vào gói; nên commit cùng dự án để clone về là build được). */
export const PROJECT_FEED = path.join(".ecomweb", "nuget");

const NUPKG = /^Ecomweb\.Plugin\.(Sdk|Testing)\.(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\.nupkg$/;

/** Gói .nupkg đi kèm: [{ name: "Sdk" | "Testing", version, file }]. */
export function bundledPackages(dir = BUNDLED_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).map((f) => NUPKG.exec(f)).filter(Boolean).map((m) => ({ name: m[1], version: m[2], file: path.join(dir, m[0]) }));
}

/** Phiên bản SDK C# đi kèm (Sdk và Testing luôn cùng bản). */
export function bundledSdkVersion(dir = BUNDLED_DIR) {
  const sdk = bundledPackages(dir).find((p) => p.name === "Sdk");
  if (!sdk) throw new Error(`Thiếu Ecomweb.Plugin.Sdk trong ${dir} (bản phát hành lỗi: chạy scripts/sync-dotnet-sdk.mjs)`);
  return sdk.version;
}

/** Chép gói đi kèm vào .ecomweb/nuget của dự án (bỏ bản cũ). Trả về thư mục đó. */
export function ensureProjectFeed(root) {
  const feed = path.join(root, PROJECT_FEED);
  fs.mkdirSync(feed, { recursive: true });
  for (const f of fs.readdirSync(feed)) if (NUPKG.test(f)) fs.rmSync(path.join(feed, f));
  for (const p of bundledPackages()) fs.copyFileSync(p.file, path.join(feed, path.basename(p.file)));
  return feed;
}

/**
 * nuget.config trong <dir>: nuget.org (EF Core, xUnit) + kho gói của dự án; trong repo core hoặc khi đặt CMS_NUGET_FEED thì
 * thêm kho đó (bản SDK đang phát triển). Khai báo XML phải là ký tự đầu tiên của file (dòng trống trước → dotnet restore lỗi).
 */
export function writeNugetConfig(dir, root) {
  const rel = (p) => path.relative(dir, p).split(path.sep).join("/") || ".";
  const extra = process.env.CMS_NUGET_FEED ? path.resolve(process.env.CMS_NUGET_FEED)
    : (() => { const repo = findCmsRepo(root); return repo ? path.join(repo, "sdk", "nuget") : null; })();
  write(path.join(dir, "nuget.config"), `<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <packageSources>
    <add key="nuget.org" value="https://api.nuget.org/v3/index.json" />
    <add key="ecomweb" value="${rel(path.join(root, PROJECT_FEED))}" />${extra ? `\n    <add key="cms-local" value="${extra}" />` : ""}
  </packageSources>
</configuration>
`);
}

/** using có sẵn khi CMS tự biên dịch plugin một file — dự án IDE dùng đúng bộ này để gợi ý code khớp. */
export const PLUGIN_USINGS = ["System.ComponentModel.DataAnnotations", "System.Text.Json.Nodes", "Microsoft.AspNetCore.Builder",
  "Microsoft.AspNetCore.Http", "Microsoft.AspNetCore.Routing", "Microsoft.EntityFrameworkCore", "Microsoft.Extensions.DependencyInjection",
  "Cms.Plugin.Sdk", "Cms.Plugin.Sdk.Contracts", "Cms.Plugin.Sdk.Data", "Cms.Plugin.Sdk.Hooks", "Cms.Plugin.Sdk.Jobs",
  "Cms.Plugin.Sdk.Localization", "Cms.Plugin.Sdk.Registry", "Cms.Plugin.Sdk.Services"];
export const usingItems = (indent = "    ") => PLUGIN_USINGS.map((u) => `${indent}<Using Include="${u}" />`).join("\n");

/** PackageReference tới SDK: chỉ để biên dịch / gợi ý code — lúc chạy dùng bản của CMS (không chép DLL vào gói). */
export const sdkReference = (version) => `    <PackageReference Include="Ecomweb.Plugin.Sdk" Version="${version}">
      <Private>false</Private>
      <ExcludeAssets>runtime</ExcludeAssets>
    </PackageReference>`;

/**
 * Dự án chỉ để IDE hiểu plugin một file (gợi ý code, gạch đỏ, nhảy tới định nghĩa; `dotnet build` để kiểm tra trên máy).
 * CMS không dùng file này: nó tự biên dịch các file .cs khai báo trong plugin.json khi cài; `pack` chỉ đóng các file đó.
 */
export function writeIdeProject(root, cls, version = bundledSdkVersion()) {
  write(path.join(root, `${cls}.csproj`), `<!-- Chỉ để IDE gợi ý code và \`dotnet build\` kiểm tra trên máy. CMS tự biên dịch các file .cs khai báo trong plugin.json khi cài
     (không dùng file này). Cập nhật SDK: create-ecomweb upgrade. -->
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>enable</ImplicitUsings>
    <RootNamespace>${cls}</RootNamespace>
    <OutputType>Library</OutputType>
  </PropertyGroup>
  <ItemGroup>
    <!-- Dự án test và giao diện React không thuộc phần CMS biên dịch -->
    <Compile Remove="tests/**;admin/**;frontend/**;node_modules/**;.ecomweb/**" />
  </ItemGroup>
  <ItemGroup>
    <FrameworkReference Include="Microsoft.AspNetCore.App" />
${sdkReference(version)}
  </ItemGroup>
  <ItemGroup>
${usingItems()}
  </ItemGroup>
</Project>
`);
}

/** VS Code gợi ý cài C# Dev Kit khi mở thư mục plugin; .gitignore bỏ thư mục build. */
export function writeEditorFiles(root) {
  write(path.join(root, ".vscode", "extensions.json"), JSON.stringify({ recommendations: ["ms-dotnettools.csdevkit"] }, null, 2) + "\n");
  const gi = path.join(root, ".gitignore");
  if (!fs.existsSync(gi)) write(gi, "bin/\nobj/\nnode_modules/\ndist/\n");
}

/** Đưa mọi tham chiếu Ecomweb.Plugin.Sdk / .Testing trong các .csproj của dự án lên bản đi kèm. Trả về danh sách file đã đổi. */
export function upgradeCsprojs(root, version = bundledSdkVersion()) {
  const changed = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (["node_modules", "bin", "obj", ".git", ".ecomweb", "dist"].includes(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".csproj")) {
        const s = fs.readFileSync(p, "utf8");
        const n = s.replace(/(<PackageReference\s+Include="Ecomweb\.Plugin\.(?:Sdk|Testing)"\s+Version=")[^"]*(")/g, `$1${version}$2`);
        if (n !== s) { fs.writeFileSync(p, n); changed.push(path.relative(root, p)); }
      }
    }
  };
  walk(root);
  return changed;
}
