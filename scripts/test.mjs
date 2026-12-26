// Test của các gói (packages/*/test/*.test.ts|tsx) — không cần thêm thư viện: esbuild (có sẵn) bundle rồi chạy bằng node --test.
//   node scripts/test.mjs            → mọi gói
//   node scripts/test.mjs content    → một gói
//   node scripts/test.mjs --core /path/to/core → đối chiếu ảnh chụp core trước khi chạy test
//   UPDATE_SNAPSHOTS=1 node scripts/test.mjs theme-sdk   → ghi lại ảnh chụp HTML (xem kỹ diff trước khi commit)
import { build } from "esbuild";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const { positionals: [only], values } = parseArgs({ allowPositionals: true, options: { core: { type: "string" } } });
const core = path.resolve(root, "../core/ecomweb");
const snapshot = values.core ?? (existsSync(path.join(core, "docs/api/openapi-public.json"))
  ? core : path.join(root, "scripts/fixtures/openapi-public.json"));
execFileSync(process.execPath, [path.join(root, "scripts/gen-api-types.mjs"), "--check", snapshot], { stdio: "inherit" });

const entries = [];
for (const pkg of readdirSync(path.join(root, "packages"))) {
  const dir = path.join(root, "packages", pkg, "test");
  if ((only && pkg !== only) || !existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((f) => /\.test\.tsx?$/.test(f))) entries.push(path.join(dir, f));
}
// Thư mục con của repo để Node tìm được các thư viện qua node_modules, kể cả khi đó là symlink.
const out = mkdtempSync(path.join(root, ".cms-sdk-test-"));
try {
  await build({
    entryPoints: entries, bundle: true, platform: "node", format: "esm", outdir: out, outbase: path.join(root, "packages"),
    outExtension: { ".js": ".mjs" }, jsx: "automatic", logLevel: "warning", packages: "external",
    // Gói trong repo (packages/x) được bundle từ nguồn TS; @ecomcx/ecomweb-content và thư viện ngoài (react…) lấy từ node_modules
    plugins: [{ name: "next-esm", setup(b) { b.onResolve({ filter: /^next\/[\w-]+$/ }, (a) => ({ path: `${a.path}.js`, external: true })); } },
      // Test chạy như Server Component: "server-only" (Next tự thay bằng file rỗng ở server) → file rỗng
      { name: "server-only", setup(b) { b.onResolve({ filter: /^server-only$/ }, () => ({ path: path.join(root, "node_modules", "server-only", "empty.js") })); } }, { name: "workspace", setup(b) { b.onResolve({ filter: /^@cms\/[\w-]+$/ }, (a) => {
      const src = path.join(root, "packages", a.path.slice(5), "src", "index.ts");
      if (existsSync(src)) return { path: src };
      // Gói @cms ngoài repo (vd @ecomcx/ecomweb-content cài từ GitHub): tìm từ thư mục của file đang import, bundle luôn vào test
      try { return { path: createRequire(path.join(a.resolveDir, "x.js")).resolve(a.path) }; } catch { return undefined; }
    }); } }],
    define: {
      "process.env.SDK_ROOT": JSON.stringify(root),
      // Thư mục gói @ecomcx/ecomweb-content (fixture hợp đồng) theo đúng bản theme-sdk đang dùng
      "process.env.CMS_CONTENT_DIR": JSON.stringify(path.dirname(createRequire(path.join(root, "packages", "theme-sdk", "x.js")).resolve("@ecomcx/ecomweb-content/package.json"))),
    },
  });
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) f.isDirectory() ? walk(path.join(d, f.name)) : files.push(path.join(d, f.name)); };
  walk(out);
  // store-cms.mjs đọc tệp này cạnh nó; gộp vào test thì "cạnh nó" là thư mục test
  const keys = path.join(out, "create-ecomweb/test");
  if (existsSync(keys)) copyFileSync(path.join(root, "packages/create-ecomweb/lib/release-keys.txt"), path.join(keys, "release-keys.txt"));
  if (existsSync(keys)) copyFileSync(path.join(root, "packages/create-ecomweb/lib/admin-language.en.json"), path.join(keys, "admin-language.en.json"));
  // Múi giờ cố định: snapshot có giờ tường (đếm ngược không rõ múi giờ dùng giờ của máy) phải giống nhau trên máy dev và CI (UTC)
  execFileSync(process.execPath, ["--test", ...files], { stdio: "inherit", env: { ...process.env, TZ: "Asia/Ho_Chi_Minh" } });
} finally { rmSync(out, { recursive: true, force: true }); }
