import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import AdmZip from "adm-zip";
import { c, run, backendSources, expandSources } from "./util.mjs";
import { validate } from "./validate.mjs";

// .cms-env: CMS thử của `env up` chạy ngay trong thư mục theme/plugin — chứa mật khẩu admin (credentials.json), không bao giờ vào gói.
// .env*: biến môi trường / khoá riêng của máy người viết.
const EXCLUDE = new Set(["node_modules", ".git", "dist", ".DS_Store", "bin", "obj", ".next", ".cms-env", ".ecomweb"]);
export const excluded = (name) => EXCLUDE.has(name) || name === ".env" || name.startsWith(".env.");
const cliDir = path.dirname(fileURLToPath(import.meta.url));

function copyFiltered(src, dest, filter = () => true) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (excluded(e.name) || !filter(path.join(src, e.name), e)) continue;
    const s = path.join(src, e.name), d = path.join(dest, e.name);
    if (e.isDirectory()) copyFiltered(s, d, filter);
    else if (e.isFile()) fs.copyFileSync(s, d);
  }
}

/**
 * .ecomwebignore (theme): mỗi dòng một mẫu, # là chú thích. "tên" hoặc "thư-mục/" khớp ở mọi cấp, "a/b" khớp từ gốc, "*" thay cho
 * chuỗi bất kỳ trong một tên (vd "*.psd", "design/*.png"). Chưa hỗ trợ "!" phủ định / "**" — mẫu như vậy bị bỏ qua.
 */
export function ignoreMatcher(dir) {
  const f = path.join(dir, ".ecomwebignore");
  if (!fs.existsSync(f)) return () => false;
  const rules = fs.readFileSync(f, "utf8").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && !l.startsWith("!") && !l.includes("**"))
    .map((l) => {
      const dirOnly = l.endsWith("/");
      const body = l.replace(/^\/+|\/+$/g, "");
      const re = new RegExp("^" + body.split("*").map((x) => x.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*") + "$");
      return { re, dirOnly, anchored: body.includes("/") || l.startsWith("/") };
    });
  // Khớp theo từng đoạn đường dẫn: file nằm trong thư mục bị loại cũng khớp ("thư-mục/" chỉ khớp đoạn không phải đoạn cuối, hoặc đoạn cuối là thư mục)
  return (rel, isDir) => {
    const segs = rel.split("/");
    return rules.some((r) => {
      if (r.anchored) return [...segs.keys()].some((i) => (!r.dirOnly || i < segs.length - 1 || isDir) && r.re.test(segs.slice(0, i + 1).join("/")));
      return segs.some((seg, i) => r.re.test(seg) && (!r.dirOnly || i < segs.length - 1 || isDir));
    });
  };
}

/** Mã của @ecomcx/ecomweb-admin-sdk: trong repo CMS dùng src/*.ts; cài từ npm dùng dist/*.js (bản đã biên dịch). */
function adminSdkFiles() {
  const local = path.resolve(cliDir, "../../admin-sdk/src");
  if (fs.existsSync(path.join(local, "index.ts"))) return { dir: local, ext: ".ts" };
  return { dir: path.join(path.dirname(createRequire(import.meta.url).resolve("@ecomcx/ecomweb-admin-sdk/package.json")), "dist"), ext: ".js" };
}

/** esbuild plugin: import "./x.css" → chèn <style> khi bundle được nạp. */
const cssInject = {
  name: "css-inject",
  setup(build) {
    build.onLoad({ filter: /\.css$/ }, async (args) => ({
      contents: `const s=document.createElement("style");s.textContent=${JSON.stringify(await fs.promises.readFile(args.path, "utf8"))};document.head.appendChild(s);`,
      loader: "js",
    }));
  },
};

/** Tuỳ chọn esbuild cho bundle admin của plugin — dùng chung cho đóng gói (`pack`) và dev server (`dev --hmr`). */
export function adminBuildOptions(dir, name = "index") {
  const entry = [".tsx", ".ts", ".jsx", ".js"].map((ext) => path.join(dir, "admin", "src", name + ext)).find(fs.existsSync);
  if (!entry) return null;
  const { dir: sdk, ext } = adminSdkFiles();
  return {
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    jsx: "automatic",
    minify: true,
    sourcemap: false,
    legalComments: "none",
    plugins: [cssInject],
    alias: {
      react: path.join(sdk, "react" + ext),
      "react/jsx-runtime": path.join(sdk, "jsx-runtime" + ext),
      "react/jsx-dev-runtime": path.join(sdk, "jsx-runtime" + ext),
      "@ecomcx/ecomweb-admin-sdk": path.join(sdk, "index" + ext),
      // defineBlock (file khối dùng chung admin + website): dùng bản đi kèm CLI — plugin không cần cài gì thêm
      "@ecomcx/ecomweb-content": createRequire(import.meta.url).resolve("@ecomcx/ecomweb-content"),
    },
    logLevel: "warning",
  };
}

/** name: "index" (trang quản trị) hoặc "login" (admin.loginEntry — nạp trên trang đăng nhập, vd ô captcha). */
export async function buildAdmin(dir, outFile, name = "index") {
  const options = adminBuildOptions(dir, name);
  if (!options) return false;
  const esbuild = await import("esbuild");
  await esbuild.build({ ...options, outfile: outFile });
  return true;
}

/**
 * DLL mà core đã nạp sẵn: chép thêm vào gói sẽ nạp hai bản (lỗi kiểu/DI khó hiểu, gói phình vài chục MB).
 * Chỉ loại thứ core CHẮC CHẮN có: Cms.* (SDK plugin + lõi), EF Core, Npgsql.
 * Không loại System.* / Microsoft.Extensions.* / Microsoft.AspNetCore.*: thư viện của khung .NET không bao giờ nằm trong thư mục
 * publish, nên tên như vậy xuất hiện ở đó là gói NuGet mà core có thể không có (vd System.Linq.Dynamic.Core) — bỏ đi thì plugin hỏng.
 * Chép thừa thì vô hại: core nạp bản của chính nó trước nếu có.
 */
const CORE_PROVIDED = /^(Cms\.|Microsoft\.EntityFrameworkCore(\.|$)|Npgsql(\.|$))/;
export function isCoreProvided(file) {
  return /\.(dll|pdb|xml)$/i.test(file) && CORE_PROVIDED.test(file.replace(/\.(dll|pdb|xml)$/i, "").replace(/\.resources$/i, ""));
}

export async function pack(dir, { out } = {}) {
  dir = path.resolve(dir);
  const { kind, manifest, errors, warnings } = validate(dir);
  warnings.forEach((w) => console.log(c.yellow("  ! " + w)));
  if (errors.length) throw new Error("Gói không hợp lệ:\n" + errors.map((e) => "  - " + e).join("\n"));

  const staging = fs.mkdtempSync(path.join(os.tmpdir(), "cms-pack-"));
  const root = path.join(staging, manifest.slug);
  try {
    if (kind === "theme") {
      const ignored = ignoreMatcher(dir);
      copyFiltered(dir, root, (p, e) => !ignored(path.relative(dir, p).split(path.sep).join("/"), e.isDirectory()));
    } else {
      fs.mkdirSync(root, { recursive: true });
      fs.copyFileSync(path.join(dir, "plugin.json"), path.join(root, "plugin.json"));
      // AI.md: hướng dẫn dùng plugin cho AI của website (core đọc khi AI tra plugin) — đi cùng mục "ai" của plugin.json
      for (const extra of ["README.md", "AI.md", "LICENSE", "screenshot.png"]) if (fs.existsSync(path.join(dir, extra))) fs.copyFileSync(path.join(dir, extra), path.join(root, extra));
      // Bản dịch theo khoá (locales/{mã}.json) — CMS nạp cho cả admin lẫn backend
      for (const folder of ["locales", "core-locales"])
        if (fs.existsSync(path.join(dir, folder))) copyFiltered(path.join(dir, folder), path.join(root, folder), (p) => p.endsWith(".json"));
      // Kỹ năng AI (skills/*.md: frontmatter name/description/slots) — core nạp theo slot, chủ site tắt được
      if (fs.existsSync(path.join(dir, "skills"))) copyFiltered(path.join(dir, "skills"), path.join(root, "skills"), (p) => p.endsWith(".md"));
      // File tĩnh cho website (CMS ≥ 1.30): phục vụ tại /extensions/plugins/<slug>/public/… — chỉ đuôi CMS phục vụ
      if (fs.existsSync(path.join(dir, "public"))) copyFiltered(path.join(dir, "public"), path.join(root, "public"), (p, e) => e.isDirectory() || /\.(m?js|css|png|jpe?g|svg|webp|json|map)$/i.test(p));

      const sources = backendSources(manifest);
      if (sources) {
        // Mã nguồn C#: CMS tự biên dịch khi cài — chỉ chép file .cs
        for (const f of expandSources(dir, sources)) {
          fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
          fs.copyFileSync(path.join(dir, f), path.join(root, f));
        }
      } else if (manifest.backend) {
        const csproj = fs.existsSync(path.join(dir, "backend")) ? fs.readdirSync(path.join(dir, "backend")).find((f) => f.endsWith(".csproj")) : null;
        if (csproj) {
          console.log(c.cyan("  • Build backend (dotnet publish)…"));
          const pub = path.join(staging, "publish");
          await run("dotnet", ["publish", path.join(dir, "backend", csproj), "-c", "Release", "-o", pub, "--nologo", "-v", "q"], { quiet: true });
          fs.mkdirSync(path.join(root, "backend"), { recursive: true });
          for (const f of fs.readdirSync(pub)) {
            const own = path.basename(manifest.backend.assembly, ".dll");
            // assembly của plugin + .deps.json + .runtimeconfig.json luôn chép; còn lại bỏ DLL core đã có
            const mine = f === `${own}.dll` || f === `${own}.deps.json` || f === `${own}.runtimeconfig.json`;
            if (!mine && (isCoreProvided(f) || f.endsWith(".pdb") && !process.env.CMS_PACK_PDB)) continue;
            const s = path.join(pub, f);
            if (fs.statSync(s).isDirectory()) copyFiltered(s, path.join(root, "backend", f), (p, e) => e.isDirectory() || !isCoreProvided(path.basename(p)));
            else fs.copyFileSync(s, path.join(root, "backend", f));
          }
          if (!fs.existsSync(path.join(root, manifest.backend.assembly))) throw new Error(`Build xong nhưng không thấy ${manifest.backend.assembly}`);
        } else {
          copyFiltered(path.join(dir, "backend"), path.join(root, "backend"), (p) => !p.endsWith(".cs"));
        }
      }

      if (manifest.admin) {
        console.log(c.cyan("  • Bundle admin (esbuild)…"));
        const outFile = path.join(root, manifest.admin.entry);
        fs.mkdirSync(path.dirname(outFile), { recursive: true });
        if (!(await buildAdmin(dir, outFile))) fs.copyFileSync(path.join(dir, manifest.admin.entry), outFile);
        if (manifest.admin.loginEntry) {
          const loginOut = path.join(root, manifest.admin.loginEntry);
          fs.mkdirSync(path.dirname(loginOut), { recursive: true });
          if (!(await buildAdmin(dir, loginOut, "login"))) fs.copyFileSync(path.join(dir, manifest.admin.loginEntry), loginOut);
        }
      }

      if (manifest.frontend) {
        const feDir = path.dirname(path.join(dir, manifest.frontend.entry));
        copyFiltered(feDir, path.join(root, path.relative(dir, feDir)));
      }
    }

    const outDir = path.resolve(out ?? path.join(dir, "dist"));
    fs.mkdirSync(outDir, { recursive: true });
    const zipPath = path.join(outDir, `${manifest.slug}-${manifest.version}.zip`);
    const zip = new AdmZip();
    zip.addLocalFolder(root, manifest.slug);
    zip.writeZip(zipPath);
    return { kind, manifest, zipPath, size: fs.statSync(zipPath).size };
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
}
