// Cài CMS lên máy chủ (production) từ gói đã build trên Store — lớp mỏng, logic cài vẫn là script shell trong gói:
//   ecomweb install --docker  [--domain d] [--dir D] [--name n] [--http-port p] [--https-port p] [--lock-extensions] [--version X]
//   ecomweb install --systemd [mọi tuỳ chọn của deploy/baremetal/install.sh: --domain, --url, --db, --redis, --no-caddy, --lock-extensions…]
//   Không ghi --docker / --systemd: hỏi một câu (theo ý người cài, không tự đoán).
// Gói tải từ Store công khai (không cần tài khoản GitHub hay khoá), kiểm chữ ký Store + SHA-256 như nút Cập nhật trong admin.
// Cách cài bằng shell không qua npm vẫn y nguyên: tải gói, giải nén, chạy scripts/install.sh hoặc deploy/baremetal/install.sh.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { installDoctor, printDoctor } from "./doctor.mjs";
import { builtFromStore, recentReleases } from "./store-cms.mjs";
import { c, run } from "./util.mjs";

/** Tuỳ chọn của chính lệnh install — không chuyển cho script. */
const OWN = new Set(["_", "docker", "systemd", "version", "store", "store-key", "dir", "yes"]);
/** Tuỳ chọn scripts/install.sh (Docker) nhận. */
const DOCKER_FLAGS = new Set(["domain", "name", "http-port", "https-port"]);

/** args (parseArgs) → danh sách tham số dòng lệnh cho script, bỏ tuỳ chọn riêng của lệnh install. */
export function scriptArgs(args, allow) {
  const out = [];
  for (const [k, v] of Object.entries(args)) {
    if (OWN.has(k) || (allow && !allow.has(k))) continue;
    if (v === true) out.push(`--${k}`);
    else if (v !== false && v !== undefined) out.push(`--${k}`, String(v));
  }
  return out;
}

/** Một dòng trong danh sách chọn bản: "1) 1.52.0 — 10/12/2026 — bản vá bảo mật". */
export function versionLine(r, i) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(r.publishedAt ?? "");
  return `  ${i + 1}) ${r.version}${m ? ` — ${m[3]}/${m[2]}/${m[1]}` : ""}${r.security ? " — bản vá bảo mật" : ""}${i === 0 ? " (mới nhất)" : ""}`;
}

/** Số người cài gõ → chỉ số trong danh sách; Enter = 0 (mới nhất); sai → -1. */
export function parseChoice(answer, count) {
  const a = answer.trim();
  if (!a) return 0;
  return /^\d+$/.test(a) && +a >= 1 && +a <= count ? +a - 1 : -1;
}

/**
 * Hỏi phiên bản: 5 bản ổn định mới nhất từ Store, Enter = mới nhất. Trả về số bản đã chọn, hoặc undefined (= bản mới nhất)
 * khi Store không trả lời — chỉ báo nhẹ, không dừng cài. `rl` có `question()`, `list` trả danh sách (đều thay được khi test).
 */
export async function pickVersion(rl, list, say = console.log) {
  let releases;
  try { releases = await list(); } catch { releases = []; }
  if (!releases.length) { say("Chưa xem được danh sách phiên bản từ Store — sẽ cài bản mới nhất."); return undefined; }
  say(`Cài phiên bản nào?\n${releases.map(versionLine).join("\n")}`);
  for (;;) {
    const i = parseChoice(await rl.question(`Chọn 1-${releases.length} (Enter = bản mới nhất): `), releases.length);
    if (i >= 0) return releases[i].version;
    say(`Chưa đúng — gõ một số từ 1 đến ${releases.length}, hoặc Enter để lấy bản mới nhất.`);
  }
}

/** Hỏi khi chạy không tuỳ chọn: cách cài (bắt buộc), tên miền (bỏ qua được — đặt sau ở Cài đặt › Chung) và phiên bản. */
async function ask(args, list, preflight) {
  if (!process.stdin.isTTY) throw new Error("Chọn cách cài: ecomweb install --docker (Docker) hoặc --systemd (cài thẳng lên Linux, không Docker)");
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    let mode = args.docker ? "docker" : args.systemd ? "systemd" : "";
    if (!mode) {
      console.log(`Bạn muốn cài kiểu nào?\n  1) Docker — Linux, macOS, Windows (Docker Desktop)\n  2) Cài thẳng lên máy Linux, không Docker (systemd)`);
      while (!mode) { const a = (await rl.question("Chọn 1 hoặc 2: ")).trim(); mode = a === "1" ? "docker" : a === "2" ? "systemd" : ""; }
    }
    let domain = typeof args.domain === "string" ? args.domain : "";
    while (!domain) {
      const a = (await rl.question("Tên miền của website (vd shop.example.com — Enter để bỏ qua, đặt sau trong trang quản trị): ")).trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!a) break;
      if (isDomain(a)) domain = a; else console.log("Tên miền chưa đúng (vd shop.example.com)");
    }
    const selected = { ...args, [mode]: true, ...(domain ? { domain } : {}) };
    await preflight(selected);
    if (typeof args.version !== "string") selected.version = await pickVersion(rl, list);
    return selected;
  } finally { rl.close(); }
}

/** Tên miền dạng shop.example.com (không giao thức, không đường dẫn). */
export const isDomain = (d) => /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d);

/** Store và khoá công khai theo tuỳ chọn / biến môi trường (dùng chung cho câu hỏi phiên bản và lúc tải gói). */
const storeOf = (args) => ({ storeUrl: args.store ?? process.env.STORE_URL, publicKey: args["store-key"] ? fs.readFileSync(String(args["store-key"]), "utf8") : process.env.STORE_PUBLIC_KEY });

async function checkInstall(args, options) {
  if (typeof args.domain === "string" && !isDomain(args.domain.toLowerCase())) throw new Error(`--domain: tên miền chưa đúng (${args.domain}) — vd shop.example.com`);
  if (args.systemd && process.platform !== "linux") throw new Error("Cài thẳng (systemd) chỉ có trên Linux — trên máy này dùng --docker");

  // --store-key: file khoá công khai (PEM) của Store riêng — giống deploy/baremetal/install.sh
  if (args.store && typeof args["store-key"] !== "string") throw new Error("--store cần --store-key <file khoá công khai PEM, lấy ở <Store>/api/public-key>");
  if (args.store && args.docker) throw new Error("Store riêng với Docker: cài như thường rồi đặt STORE_URL, STORE_PUBLIC_KEY trong .env (xem .env.prod.example)");
  const report = await installDoctor(args, options);
  printDoctor(report, { problemsOnly: true });
  if (report.exitCode) throw new Error("Hãy sửa các mục ✗ ở trên rồi chạy lại ecomweb install");
}

export async function install(args, list = () => recentReleases(storeOf(args)), doctorOptions) {
  if (args.docker && args.systemd) throw new Error("Chọn một: --docker hoặc --systemd");
  if (process.platform === "win32") throw new Error("Windows: mở Ubuntu (WSL2, đã bật tích hợp Docker Desktop) rồi chạy lệnh này trong đó — xem docs/deploy-windows.md");
  // Chạy kiểm tra trước cả câu hỏi phiên bản (câu hỏi đó cần gọi Store).
  if (!args.docker && !args.systemd) args = await ask(args, list, (selected) => checkInstall(selected, doctorOptions));
  else await checkInstall(args, doctorOptions);
  const log = (m) => console.log(m);
  const store = { ...storeOf(args), version: typeof args.version === "string" ? args.version : undefined, log };

  if (args.systemd) {
    // Gói giải nén ra thư mục tạm; deploy/baremetal/install.sh tự chép bản vào /opt/ecomweb/releases/<bản>
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ecomweb-install-"));
    const { version, dir } = await builtFromStore(tmp, store);
    log(c.green(`✓ Gói ${version} đã kiểm chữ ký Store`));
    const extra = scriptArgs(args);
    // Store riêng: cài xong vẫn cập nhật từ đúng Store đó
    if (args.store) extra.push("--store", String(args.store));
    if (args["store-key"]) extra.push("--store-key", path.resolve(String(args["store-key"])));
    const script = [path.join(dir, "deploy", "baremetal", "install.sh"), ...extra];
    if (process.getuid?.() === 0) await run("bash", script, { cwd: dir });
    else await run("sudo", ["bash", ...script], { cwd: dir });
    fs.rmSync(tmp, { recursive: true, force: true });
    return;
  }

  // Docker: scripts/install.sh cài ngay tại thư mục của gói → giải nén thẳng vào thư mục cài
  const name = typeof args.name === "string" ? args.name : "";
  const defaultDir = process.platform === "darwin" ? path.join(os.homedir(), name || "ecomweb") : `/opt/${name || "cms"}`;
  const target = path.resolve(typeof args.dir === "string" ? args.dir : defaultDir);
  if (fs.existsSync(path.join(target, ".env")) || fs.existsSync(path.join(target, "docker-compose.prod.yml")))
    throw new Error(`${target} đã có bản cài. Cập nhật: trang quản trị › Công cụ › Cập nhật. Cài thêm website: --name <tên> hoặc --dir <thư mục khác>`);
  if (!fs.existsSync(target)) {
    try { fs.mkdirSync(target, { recursive: true }); }
    catch { await run("sudo", ["mkdir", "-p", target]); await run("sudo", ["chown", `${os.userInfo().uid}:${os.userInfo().gid}`, target]); }
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ecomweb-install-"));
  const { version, dir } = await builtFromStore(tmp, store);
  log(c.green(`✓ Gói ${version} đã kiểm chữ ký Store`) + ` → ${target}`);
  fs.cpSync(dir, target, { recursive: true, preserveTimestamps: true });
  fs.rmSync(tmp, { recursive: true, force: true });
  // Các tuỳ chọn script không nhận: ghi vào .env trước (install.sh giữ giá trị đã có, chỉ thêm biến còn thiếu)
  const env = [];
  if (args["lock-extensions"]) env.push("LOCK_EXTENSIONS=true");
  if (env.length) {
    const example = path.join(target, ".env.prod.example");
    fs.writeFileSync(path.join(target, ".env"), (fs.existsSync(example) ? fs.readFileSync(example, "utf8") + "\n" : "") + env.join("\n") + "\n");
  }
  await run("bash", ["scripts/install.sh", ...scriptArgs(args, DOCKER_FLAGS)], { cwd: target });
}
