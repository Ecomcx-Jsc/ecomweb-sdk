#!/usr/bin/env node
// create-ecomweb — tạo, kiểm tra, đóng gói và triển khai theme/plugin cho Ecomweb.
//   create-ecomweb theme "Tên" [--parent default] [--blocks] [--ci] [--dir x]
//   create-ecomweb plugin "Tên" [--admin] [--frontend] [--project] [--no-backend] [--tests] [--ci] [--dir x]
//   create-ecomweb validate [thư-mục]
//   create-ecomweb upgrade [thư-mục]
//   create-ecomweb pack [thư-mục] [--out dist]
//   create-ecomweb deploy [thư-mục] [--url …] [--user …] [--password …] [--activate]
//   create-ecomweb dev [thư-mục] [--url …] [--user …] [--password …]   (tự đóng gói + cài lại khi sửa file)
//   create-ecomweb env up | status | down [--purge]
//   create-ecomweb doctor [--json]
import { CLI, NODE_ENGINE } from "../lib/npm.mjs";
import fs from "node:fs";
import path from "node:path";
import { c, parseArgs } from "../lib/util.mjs";
import { scaffoldPlugin, scaffoldTheme } from "../lib/scaffold.mjs";
import { ADMIN_TEST, THEME_TEST } from "../lib/scaffold-tests.mjs";
import { language } from "../lib/language.mjs";
import { validate } from "../lib/validate.mjs";
import { upgrade } from "../lib/upgrade.mjs";
import { pack } from "../lib/pack.mjs";
import { check, deploy } from "../lib/deploy.mjs";
import { env, findEnv } from "../lib/env.mjs";
import { install } from "../lib/install.mjs";
import { doctor, printDoctor } from "../lib/doctor.mjs";
import { connect, saveToken, verify } from "../lib/auth.mjs";
import { afterPush, clone, pull, pushGuard } from "../lib/remote.mjs";
import { devData } from "../lib/site.mjs";
import { requireTypecheck } from "../lib/typecheck.mjs";

const HELP = `${c.bold("create-ecomweb")} — công cụ viết theme/plugin cho Ecomweb

  ${c.cyan('theme "Tên"')} [--parent default]      tạo theme (child theme với --parent; --blocks: dựng bằng khối, sửa trong Trình dựng)
  ${c.cyan('plugin "Tên"')} [--admin] [--frontend] [--tests]   tạo plugin: plugin.json + một file C# (CMS tự biên dịch)
                                      kèm .csproj + SDK C# để IDE gợi ý code (cần .NET 10 cho gợi ý / build trên máy)
                                      --admin / --frontend: thêm giao diện React riêng · --project: dự án nhiều file · --no-backend
                                      --ci: tạo workflow GitHub Actions cho theme hoặc plugin
  ${c.cyan("language")} <mã> [--dir x]            gói ngôn ngữ cho trang quản trị (vd ja): tạo mới, hoặc thêm câu mới vào gói đang có
  ${c.cyan("validate")} [thư-mục]                  kiểm tra theme.json / plugin.json
  ${c.cyan("doctor")} [--json]                       kiểm tra máy trước khi cài CMS hoặc làm theme/plugin
  ${c.cyan("upgrade")} [thư-mục]                   đưa project theme/plugin lên SDK mới nhất (theme-sdk, admin-sdk trên npm; SDK C# đi kèm CLI) rồi kiểm tra lại
  ${c.cyan("test")} [thư-mục]                      chạy Playwright cho theme, test đơn vị và test tích hợp (nếu có) cho plugin
  ${c.cyan("check")} [thư-mục]                     chạy thử trên CMS: manifest, biên dịch, quét bảo mật (như khi cài / nộp Store)
  ${c.cyan("typecheck")} [thư-mục]                 kiểm tra kiểu TypeScript (deploy / push tự chạy; --skip-check để bỏ qua)
  ${c.cyan("pack")} [thư-mục] [--out dist]         đóng gói → dist/<slug>-<version>.zip
  ${c.cyan("deploy")} [thư-mục] [--activate]       đóng gói + cài lên CMS (--url, --user, --password; --accept-permissions, --accept-risk)
  ${c.cyan("dev")} [thư-mục]                       tự đóng gói + cài lại mỗi khi sửa file
  ${c.cyan("dev")} --hmr [--port 5294]             dev server cho admin của plugin (dùng với env up; in link mở admin): sửa admin/src là trang plugin tự tải lại, khỏi đóng gói + cài lại
  ${c.cyan("dev")} --data URL [--port 3000]        website chạy trên máy (Node, không Docker) với theme này, đọc dữ liệu thật của site (chỉ đọc)
  ${c.cyan("login")} --url URL --token cmsp_…      lưu token API của site (không qua mật khẩu/2FA)
  ${c.cyan("clone")} <slug> [thư-mục] [--plugin]   lấy mã nguồn theme (hoặc plugin) đang chạy trên site về máy
  ${c.cyan("pull")} [thư-mục]                      lấy phần server đã đổi; file bạn đã sửa được giữ, cùng sửa một file thì dừng
  ${c.cyan("push")} [thư-mục] [--force]            như deploy nhưng từ chối nếu server đã đổi từ lần pull gần nhất
  ${c.cyan("env")} up [--dev] [--build DIR] | status | logs [api|builder] [-f] | down [--purge]
                                      CMS chạy bằng Docker để thử theme/plugin (--dev: sửa là thấy, không build lại)
  ${c.cyan("install")} [--docker | --systemd] [--domain d] [--name n] [--dir D] [--version X] [--lock-extensions]
                                      cài CMS lên máy chủ thật từ gói đã ký trên Store (gọi scripts/install.sh hoặc
                                      deploy/baremetal/install.sh của gói; không ghi --docker / --systemd thì hỏi)

Mặc định CMS ở http://localhost:5100 (hoặc môi trường của \`env up\`, biến CMS_URL / CMS_USER / CMS_PASSWORD).`;

const args = parseArgs(process.argv.slice(2));
const [cmd, ...rest] = args._;
const DIR_FIRST = ["theme", "plugin", "language", "env", "clone", "login"];

/** Thông tin đăng nhập: tham số dòng lệnh → môi trường của `env up` (.cms-env) → biến môi trường (deploy tự đọc). */
function connection() {
  const saved = findEnv();
  return {
    url: args.url ?? (process.env.CMS_URL ? undefined : saved?.url),
    user: args.user ?? (process.env.CMS_USER ? undefined : saved?.user),
    password: args.password ?? (process.env.CMS_PASSWORD ? undefined : saved?.password),
    token: args.token,
    activate: !!args.activate,
    acceptPermissions: !!args["accept-permissions"],
    acceptRisk: !!args["accept-risk"],
  };
}

function report({ kind, errors, warnings }, dir) {
  warnings.forEach((w) => console.log(c.yellow("  ! " + w)));
  errors.forEach((e) => console.log(c.red("  ✗ " + e)));
  if (errors.length) return false;
  console.log(c.green(`✓ ${kind === "theme" ? "Theme" : "Plugin"} hợp lệ`) + c.dim(` (${path.relative(process.cwd(), dir) || "."})`));
  return true;
}

async function packAndReport(dir) {
  const r = await pack(dir, { out: args.out });
  console.log(c.green(`✓ ${path.relative(process.cwd(), r.zipPath)}`) + c.dim(` (${(r.size / 1024).toFixed(0)} KB)`));
  return r;
}

/** Theo dõi thay đổi (bỏ dist, node_modules, bin, obj) rồi đóng gói + cài lại; gộp các lần lưu liên tiếp. */
async function dev(dir) {
  const conn = connection();
  let running = false, again = false, timer;
  const cycle = async () => {
    if (running) { again = true; return; }
    running = true;
    try { await deploy(await packAndReport(dir), { ...conn, activate: true }); }
    catch (e) { console.log(c.red("✗ " + e.message)); }
    running = false;
    if (again) { again = false; cycle(); }
  };
  await cycle();
  // Môi trường `env up --dev` đã gắn thẳng thư mục này vào website: phần website (theme, frontend/ của plugin) tự nạp lại,
  // chỉ cài lại khi đổi phần cần máy chủ (backend, admin, plugin.json, locales)
  const mounted = (findEnv()?.dev && (findEnv().mounts ?? []).some((m) => path.resolve(m.dir) === path.resolve(dir)));
  const live = (file) => mounted && (fs.existsSync(path.join(dir, "theme.json")) || /^frontend[\\/]/.test(file));
  console.log(c.dim(`• Đang theo dõi thay đổi…${mounted ? " (website tự nạp lại, không cần build)" : ""} (Ctrl+C để dừng)`));
  const ignored = /(^|[\\/])(dist|node_modules|bin|obj|\.git|\.next)([\\/]|$)/;
  fs.watch(dir, { recursive: true }, (_e, file) => {
    if (!file || ignored.test(file)) return;
    if (live(file)) { console.log(c.dim(`• ${file} — website tự nạp lại`)); return; }
    clearTimeout(timer);
    timer = setTimeout(() => { console.log(c.cyan(`\n• ${file} thay đổi`)); cycle(); }, 400);
  });
}

try {
  const dir = path.resolve(rest[0] && !DIR_FIRST.includes(cmd) ? rest[0] : ".");
  switch (cmd) {
    case "theme":
    case "plugin": {
      const name = rest[0];
      if (!name) throw new Error(`Thiếu tên: create-ecomweb ${cmd} "Tên ${cmd}"`);
      const { root } = cmd === "theme"
        ? scaffoldTheme(name, { parent: args.parent, dir: args.dir, blocks: !!args.blocks, ci: !!args.ci })
        : scaffoldPlugin(name, { backend: args["no-backend"] ? false : args.project ? "project" : "source", admin: !!args.admin, frontend: !!args.frontend, tests: !!args.tests, dir: args.dir, ci: !!args.ci });
      console.log(c.green(`✓ Đã tạo ${cmd} ở ${path.relative(process.cwd(), root)}`));
      console.log(c.dim(`  cd ${path.relative(process.cwd(), root)} && npx ${CLI} dev`));
      break;
    }
    case "language": {
      const r = language(rest[0], path.resolve(args.dir ?? "."));
      console.log(c.green(`✓ ${path.relative(process.cwd(), r.file)}: đã dịch ${r.done}/${r.total} câu`));
      console.log(c.dim(`  Dịch phần bên phải của từng dòng, giữ nguyên chữ trong { }. Câu chưa dịch hiện tiếng Anh. CMS có bản mới: chạy lại lệnh này để thêm câu mới.`));
      break;
    }
    case "validate":
      if (!report(validate(dir), dir)) process.exit(1);
      break;
    case "doctor": {
      const report = await doctor({ nodeEngine: NODE_ENGINE });
      if (args.json) console.log(JSON.stringify(report, null, 2));
      else printDoctor(report);
      process.exitCode = report.exitCode;
      break;
    }
    case "upgrade":
      // Project tạo từ trước: lên SDK mới nhất rồi kiểm tra lại (validate báo API cũ / khai báo cần CMS mới hơn)
      await upgrade(dir);
      if (fs.existsSync(path.join(dir, "theme.json")) || fs.existsSync(path.join(dir, "plugin.json"))) report(validate(dir), dir);
      break;
    case "typecheck": {
      const { typecheck } = await import("../lib/typecheck.mjs");
      const r = typecheck(dir);
      if (r.status === "failed") { console.error(r.output); process.exit(1); }
      console.log(r.status === "ok" ? c.green("✓ kiểu TypeScript hợp lệ") : c.yellow(`• không kiểm được: ${r.reason}`));
      if (r.status === "missing") process.exit(1);
      break;
    }
    case "pack":
      await packAndReport(dir);
      break;
    case "deploy":
      requireTypecheck(dir, { skip: !!args["skip-check"] });
      await deploy(await packAndReport(dir), connection());
      break;
    case "login": {
      if (!args.url || typeof args.token !== "string") throw new Error("Dùng: create-ecomweb login --url https://site --token cmsp_…");
      await verify(await connect({ url: args.url, token: args.token }));
      saveToken(args.url, args.token);
      console.log(c.green("✓ Token hợp lệ, đã lưu") + c.dim(" (~/.config/ecomweb/config.json, quyền 600)"));
      break;
    }
    case "clone": {
      if (!rest[0]) throw new Error("Dùng: create-ecomweb clone <slug> [thư-mục] [--url …] [--token …]");
      if (args.plugin) throw new Error("clone chỉ cho theme: plugin cài trên server chỉ còn bản đã biên dịch (DLL, bundle), không có mã nguồn — giữ mã nguồn plugin ở repo của bạn rồi deploy");
      await clone(rest[0], { kind: "theme", dir: rest[1], ...connection() });
      break;
    }
    case "pull":
      await pull(dir, { force: !!args.force, ...connection() });
      break;
    case "push": {
      requireTypecheck(dir, { skip: !!args["skip-check"] });
      const conn = connection();
      const g = await pushGuard(dir, { force: !!args.force, ...conn });
      await deploy(await packAndReport(dir), { ...conn, url: conn.url ?? g.url, baseHash: g.baseHash, force: !!args.force });
      await afterPush(dir, g.meta, { ...conn, url: conn.url ?? g.url });
      break;
    }
    case "test": {
      const { spawnSync } = await import("node:child_process");
      const runTest = (command, argv, options) => {
        const r = spawnSync(command, argv, { stdio: "inherit", ...options });
        if (r.error) throw r.error;
        if (r.status !== 0) process.exitCode = r.status ?? 1;
        return r.status === 0;
      };

      if (fs.existsSync(path.join(dir, "theme.json")) && fs.existsSync(path.join(dir, THEME_TEST))) {
        const playwright = path.join(dir, "node_modules", "@playwright", "test", "cli.js");
        if (!fs.existsSync(playwright)) throw new Error("Chưa cài Playwright — chạy npm install trong thư mục theme");
        runTest(process.execPath, [playwright, "test", THEME_TEST], { cwd: dir });
        break;
      }

      const testsDir = path.join(dir, "tests");
      const entries = fs.existsSync(testsDir) ? fs.readdirSync(testsDir, { withFileTypes: true }) : [];
      const unitProjects = entries.filter((e) => e.isDirectory() && e.name.endsWith(".Tests"))
        .map((e) => path.join(testsDir, e.name, `${e.name}.csproj`)).filter(fs.existsSync);
      const adminTest = fs.existsSync(path.join(dir, ADMIN_TEST));
      const integrationTest = entries.some((e) => e.name.endsWith(".csproj"));
      if (!unitProjects.length && !adminTest && !integrationTest)
        throw new Error("Không thấy test trong tests/ — xem mục Test cho theme / plugin trong README của create-ecomweb");

      if (unitProjects.some((project) => !runTest("dotnet", ["test", project, "--nologo"], { cwd: dir }))) break;
      if (adminTest && !runTest(process.execPath, ["--test", ADMIN_TEST], { cwd: dir })) break;
      if (!integrationTest) break;

      // Cms.Plugin.Testing cài gói lên CMS thử rồi chạy các dự án tests/*.csproj như trước.
      const pkg = await packAndReport(dir);
      const conn = connection();
      const env = { ...process.env, CMS_TEST_PACKAGE: path.resolve(pkg.zipPath), CMS_TEST_SLUG: pkg.manifest.slug,
        ...(conn.url ? { CMS_URL: conn.url } : {}), ...(conn.user ? { CMS_USER: conn.user } : {}), ...(conn.password ? { CMS_PASSWORD: conn.password } : {}) };
      runTest("dotnet", ["test", testsDir, "--nologo"], { env });
      break;
    }
    case "check":
      if (!(await check(await packAndReport(dir), connection()))) process.exitCode = 1;
      break;
    case "dev":
      if (args.data) await devData(dir, { url: String(args.data), port: Number(args.port ?? 3000), source: args.source, storeUrl: args.store ?? process.env.STORE_URL, publicKey: process.env.STORE_PUBLIC_KEY });
      else if (args.hmr) {
        const { adminDevServer, enableSnippet, devLink, envSiteUrl, DEFAULT_HMR_PORT } = await import("../lib/admin-dev.mjs");
        const s = await adminDevServer(dir, { port: Number(args.port ?? DEFAULT_HMR_PORT) });
        console.log(c.green(`✓ Dev server admin của plugin ${s.slug}: http://localhost:${s.port}`));
        const site = envSiteUrl();
        if (site) {
          console.log(`  Mở link này trong trình duyệt (đã đăng nhập admin của môi trường thử), bấm "Nạp" — sửa admin/src là trang tự tải lại:`);
          console.log(c.cyan(`  ${devLink(site, s.slug, s.port)}`));
          console.log(c.dim("  Cần môi trường tạo bằng `create-ecomweb env up` (CMS mới); tắt bằng nút \"Tắt\" ở banner góc dưới trái admin. Ctrl+C để dừng."));
        } else {
          console.log(c.yellow("  ! Không thấy .cms-env (chưa chạy `create-ecomweb env up`). Mở admin chạy bằng vite (cd core/admin && npm run dev -- --port 5293), dán vào Console rồi Enter:"));
          console.log(c.cyan(`  ${enableSnippet(s.slug, s.port)}`));
          console.log(c.dim("  Tắt: localStorage.removeItem(\"ecomweb.devPlugins\"). Ctrl+C để dừng."));
        }
      } else await dev(dir);
      break;
    case "env":
      await env(rest[0], args);
      break;
    case "install":
      await install(args);
      break;
    case undefined:
    case "help":
    case "--help":
      console.log(HELP);
      break;
    default:
      console.log(HELP);
      process.exit(1);
  }
} catch (e) {
  console.error(c.red("✗ " + (e?.message ?? e)));
  process.exit(1);
}
