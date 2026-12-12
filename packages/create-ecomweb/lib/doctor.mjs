import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DEFAULT_ENV_PORT, probePort } from "./env-ports.mjs";
import { OFFICIAL_STORE } from "./store-cms.mjs";
import { c, readJson } from "./util.mjs";
import { validate } from "./validate.mjs";

// core/ecomweb/docs/system-requirements.md — chạy website, chế độ ít RAM và đĩa.
const GB = 1024 ** 3;
const MIN_RAM = 2 * GB;
const HEADLESS_MIN_RAM = GB;
const RECOMMENDED_RAM = 4 * GB;
const LOW_MEMORY_BELOW = 3 * GB;
const MIN_SWAP = 3 * GB;
const RECOMMENDED_FREE_DISK = 5 * GB;
const REQUIREMENTS = "https://github.com/Ecomcx-Jsc/ecomweb/blob/main/docs/system-requirements.md";
const DESKTOP_SETTINGS = "https://docs.docker.com/desktop/settings-and-maintenance/settings/";
const WSL_SETTINGS = "https://learn.microsoft.com/en-us/windows/wsl/wsl-config";
const DOCKER_HELP = "https://docs.docker.com/engine/install/linux-postinstall/";
const DOTNET_HELP = "https://learn.microsoft.com/en-us/dotnet/core/install/";
const INSTALL_DOCKER = {
  linux: "https://docs.docker.com/engine/install/",
  darwin: "https://docs.docker.com/desktop/setup/install/mac-install/",
  win32: "https://docs.docker.com/desktop/setup/install/windows-install/",
};
const MARK = { ok: "✓", warn: "!", fail: "✗" };
const gb = (bytes) => `${(bytes / GB).toFixed(1)} GB`;
const check = (id, status, message, fix) => ({ id, status, message, ...(fix ? { fix } : {}) });

function runCommand(command, args, options) {
  return new Promise((resolve) => {
    execFile(command, args, { timeout: 4000, killSignal: "SIGKILL", windowsHide: true, ...options },
      (error, stdout, stderr) => resolve({ ok: !error, stdout, stderr, code: error?.code }));
  });
}

function freeDisk(location) {
  const { bsize, bavail } = fs.statfsSync(location);
  return bsize * bavail;
}

function linuxSwap() {
  const match = /^SwapTotal:\s+(\d+)\s+kB/m.exec(fs.readFileSync("/proc/meminfo", "utf8"));
  return match ? Number(match[1]) * 1024 : undefined;
}

function machine(options) {
  return {
    platform: process.platform, env: process.env, home: os.homedir(),
    totalMemory: os.totalmem(), run: runCommand, freeDisk, linuxSwap,
    port: probePort, fetch: globalThis.fetch,
    ...options,
  };
}

function nodeCheck(version, engine) {
  // engines.node của gói là cận dưới >=MAJOR[.MINOR[.PATCH]].
  const required = /^>=\s*(\d+(?:\.\d+){0,2})$/.exec(engine)?.[1];
  if (!required) return check("node", "warn", `Node.js ${version} — chưa xác định được phiên bản tối thiểu (${engine ?? "thiếu engines.node"})`,
    "Đối chiếu engines.node trong package.json và cài bản phù hợp tại https://nodejs.org/en/download");
  const actual = version.split("-")[0].split(".").map(Number);
  const minimum = required.split(".").map(Number);
  const comparison = actual[0] - minimum[0] || actual[1] - (minimum[1] ?? 0) || actual[2] - (minimum[2] ?? 0);
  return comparison < 0 || version.includes("-")
    ? check("node", "fail", `Node.js ${version} — cần ${engine}`, `Cài Node.js ${engine} cho hệ điều hành của bạn tại https://nodejs.org/en/download`)
    : check("node", "ok", `Node.js ${version} (yêu cầu ${engine})`);
}

function memoryCheck(id, label, bytes, fix, lowMemoryFix, minimum) {
  if (!Number.isFinite(bytes) || bytes <= 0)
    return check(id, "warn", `${label} — chưa đọc được dung lượng RAM`, fix);
  const message = `${label} — ${gb(bytes)}`;
  if (bytes < minimum) return check(id, "fail", `${message}, cần tối thiểu ${minimum / GB} GB`, fix);
  if (bytes < RECOMMENDED_RAM) {
    const low = bytes < LOW_MEMORY_BELOW ? "chế độ ít RAM áp dụng dưới 3 GB" : "khuyến nghị 4 GB";
    return check(id, "warn", `${message}, ${low}`, lowMemoryFix);
  }
  return check(id, "ok", message);
}

function hostChecks(m, { install = false, minimum = MIN_RAM } = {}) {
  const fix = `Tăng RAM máy lên ít nhất ${minimum / GB} GB (khuyến nghị 4 GB).`;
  const checks = [memoryCheck("host-ram", "RAM máy", m.totalMemory, fix,
    `${fix} Nếu dùng cấu hình ít RAM, xem ${REQUIREMENTS}`, minimum)];
  if (minimum === HEADLESS_MIN_RAM || m.platform !== "linux" || m.totalMemory < MIN_RAM || m.totalMemory >= LOW_MEMORY_BELOW) return checks;

  let swap;
  try { swap = m.linuxSwap(); } catch { /* /proc có thể bị giới hạn */ }
  const hasSwap = swap >= MIN_SWAP;
  // Cả hai trình cài core đều có bước tự cấp swap trên Linux.
  const status = hasSwap ? "ok" : (swap === undefined || install) ? "warn" : "fail";
  checks.push(check("host-swap", status,
    swap === undefined ? "Swap Linux — chưa đọc được dung lượng" : `Swap Linux — ${gb(swap)} (cần ít nhất 3 GB ở cấu hình tối thiểu)`,
    hasSwap ? undefined : `Bổ sung swap theo phần “Cài lần đầu trên máy 2 GB” tại ${REQUIREMENTS}`));
  return checks;
}

function desktopImageLocations(m) {
  // Dùng cú pháp đường dẫn của hệ điều hành đích, kể cả khi giả lập trong test.
  const join = m.platform === "win32" ? path.win32.join : path.posix.join;
  const folders = {
    linux: join(m.home, ".docker", "desktop"),
    darwin: join(m.home, "Library", "Group Containers", "group.com.docker"),
    win32: join(m.env.APPDATA || join(m.home, "AppData", "Roaming"), "Docker"),
  };
  const settings = readJson(join(folders[m.platform], "settings-store.json")) ?? readJson(join(folders[m.platform], "settings.json"));
  const configured = settings?.DiskImageLocation || settings?.diskImageLocation || settings?.DataFolder || settings?.dataFolder;
  if (typeof configured === "string" && configured) return [configured];
  if (m.platform === "darwin") {
    const dir = join(m.home, "Library", "Containers", "com.docker.docker", "Data", "vms", "0", "data");
    return [join(dir, "Docker.raw"), join(dir, "Docker.qcow2")];
  }
  if (m.platform === "win32") {
    const dir = join(m.env.LOCALAPPDATA || join(m.home, "AppData", "Local"), "Docker", "wsl");
    return [join(dir, "disk", "docker_data.vhdx"), join(dir, "data", "ext4.vhdx"), "C:\\ProgramData\\DockerDesktop\\vm-data\\DockerDesktop.vhdx"];
  }
  return [join(folders.linux, "vms", "0", "data", "Docker.raw")];
}

function dockerDisk(m, root, desktop, local) {
  const label = desktop ? "Đĩa chứa dữ liệu Docker Desktop" : "Đĩa chứa dữ liệu Docker";
  const fix = desktop
    ? `Mở Docker Desktop › Settings › Resources › Advanced, kiểm tra giới hạn đĩa và chọn ổ còn ít nhất 5 GB. ${DESKTOP_SETTINGS}`
    : `Kiểm tra ổ chứa DockerRootDir bằng df -h trên máy chạy Docker và để trống ít nhất 5 GB. ${REQUIREMENTS}`;
  for (const location of local ? (desktop ? desktopImageLocations(m) : [root].filter(Boolean)) : []) {
    let bytes;
    try { bytes = m.freeDisk(location); } catch { continue; }
    if (!Number.isFinite(bytes) || bytes < 0) continue;
    const enough = bytes >= RECOMMENDED_FREE_DISK;
    const status = enough ? "ok" : bytes === 0 ? "fail" : "warn";
    return check("docker-disk", status, `${label} — còn ${gb(bytes)} trên ổ lưu trữ`, enough ? undefined : fix);
  }
  return check("docker-disk", "warn", `${label} — chưa đo được dung lượng trống`, fix);
}

function dockerStartFix(platform, desktop, error = "") {
  if (/permission denied|access is denied/i.test(error) && platform === "linux" && !desktop)
    return `Cấp quyền dùng Docker theo hướng dẫn và đăng nhập lại. ${DOCKER_HELP}`;
  if (platform === "linux" && !desktop)
    return "Khởi động Docker bằng sudo systemctl start docker (Docker rootless: systemctl --user start docker), rồi thử docker info.";
  if (platform === "linux") return "Chạy systemctl --user start docker-desktop rồi thử docker info.";
  return `Mở Docker Desktop từ ${platform === "win32" ? "menu Start" : "Applications"}, đợi Docker chạy rồi thử docker info.`;
}

async function dockerChecks(m, minimum = MIN_RAM) {
  const install = INSTALL_DOCKER[m.platform] ?? INSTALL_DOCKER.linux;
  const cli = await m.run("docker", ["--version"]);
  if (!cli.ok) return { checks: [check("docker-cli", "fail",
    cli.code === "ENOENT" ? "Không tìm thấy lệnh docker" : "Lệnh docker không chạy được",
    `Cài Docker và mở lại terminal. ${install}`)] };

  const [compose, context, info] = await Promise.all([
    m.run("docker", ["compose", "version", "--short"]),
    m.run("docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"]),
    m.run("docker", ["info", "--format", "{{json .MemTotal}}\t{{json .DockerRootDir}}\t{{json .OperatingSystem}}\t{{json .OSType}}"]),
  ]);
  const endpoint = ((!m.env.DOCKER_CONTEXT && m.env.DOCKER_HOST) || context.stdout || "").trim();
  const local = /^(unix:\/\/|npipe:\/\/)/.test(endpoint);
  const [ram, root, operatingSystem, osType] = info.ok ? info.stdout.trim().split("\t").map((field) => {
    try { return JSON.parse(field); } catch { return undefined; }
  }) : [];
  const desktop = /docker desktop/i.test(operatingSystem ?? "") || /desktop|dockerDesktop/i.test(endpoint);
  const composeVersion = compose.ok ? compose.stdout.trim() : "";
  // Các bản Compose mới đánh số theo lịch phát hành; lệnh plugin "docker compose" vẫn tương thích v2.
  const composeV2 = Number(/^v?(\d+)\./.exec(composeVersion)?.[1]) >= 2;
  const checks = [
    check("docker-cli", "ok", `Docker CLI — ${cli.stdout.trim()}`),
    info.ok
      ? check("docker-daemon", "ok", "Docker daemon đang chạy")
      : check("docker-daemon", "fail", "Không kết nối được Docker daemon",
        endpoint && !local
          ? "Kiểm tra kết nối tới Docker từ xa hoặc chọn Docker cục bộ bằng docker context use default."
          : dockerStartFix(m.platform, desktop, info.stderr)),
    composeV2 ? check("docker-compose", "ok", `Docker Compose — ${composeVersion}`)
      : check("docker-compose", "fail", "Cần Docker Compose v2 trở lên (docker compose)",
        `Cài plugin Compose trên Linux hoặc cập nhật Docker Desktop. https://docs.docker.com/compose/install/`),
  ];
  if (!info.ok) return { checks, local: endpoint ? local : undefined };
  if (osType && osType !== "linux") {
    checks.push(check("docker-containers", "fail", "Docker cần chạy Linux containers",
      `Chọn “Switch to Linux containers” trong menu Docker Desktop. ${INSTALL_DOCKER.win32}`));
    return { checks, local };
  }

  if (desktop || !local || m.platform !== "linux") {
    const resources = m.platform === "win32"
      ? `Tăng Memory và Swap trong Docker Desktop › Settings › Resources, hoặc đặt memory và swap trong .wslconfig nếu dùng WSL 2. ${WSL_SETTINGS}`
      : desktop
        ? `Tăng RAM và Swap trong Docker Desktop › Settings › Resources › Advanced. ${DESKTOP_SETTINGS}`
        : "Tăng RAM của máy hoặc máy ảo đang chạy Docker, rồi kiểm tra lại bằng docker info.";
    checks.push(memoryCheck("docker-ram", "RAM Docker", ram, `${resources} Cần ít nhất ${minimum / GB} GB, khuyến nghị 4 GB.`,
      `${resources} Khuyến nghị 4 GB RAM. Với cấu hình ít RAM, xem ${REQUIREMENTS}`, minimum));
  }
  checks.push(dockerDisk(m, root, desktop, local));
  return { checks, local };
}

const portLabel = (port) => `Cổng TCP ${port}`;
const inspectPort = {
  linux: (port) => `ss -ltn 'sport = :${port}'`,
  darwin: (port) => `lsof -nP -iTCP:${port} -sTCP:LISTEN`,
  win32: (port) => `Get-NetTCPConnection -LocalPort ${port} -State Listen`,
};

async function portStatus(m, port) {
  const status = await m.port(port);
  if (status !== "unknown" || m.platform !== "linux") return status;
  // Linux có thể từ chối bind cổng thấp trước khi báo cổng bận.
  const listeners = await m.run("ss", ["-H", "-ltn", "sport", "=", `:${port}`]);
  if (!listeners.ok) return "unknown";
  return listeners.stdout.trim() ? "busy" : "free";
}

async function portChecks(m, ports, local) {
  return Promise.all(ports.map(async ({ port, option, note }) => {
    const number = /^\d{1,5}$/.test(port) ? Number(port) : 0;
    if (number < 1 || number > 65535)
      return check(`port-${option}`, "fail", `Giá trị ${option} không hợp lệ`, `Dùng ${option} với số từ 1 đến 65535.`);
    if (local === false)
      return check(`port-${number}`, "warn", `${portLabel(number)} — Docker chạy trên máy khác hoặc chưa xác định được máy`,
        `Chạy doctor trên máy chạy Docker để kiểm tra cổng ${number} tại đó.`);
    const status = await portStatus(m, number);
    if (status === "free") return check(`port-${number}`, "ok", `${portLabel(number)} đang trống`);
    const command = (inspectPort[m.platform] ?? inspectPort.linux)(number);
    const alternatives = option ? ` hoặc chọn cổng khác bằng ${option}` : "";
    // note: cổng chỉ cần khi cài website thật (doctor chung) → nên xem, không chặn người làm theme / plugin
    return status === "busy"
      ? check(`port-${number}`, note ? "warn" : "fail", `${portLabel(number)} đang được dùng${note ? ` (${note})` : ""}`, `Tìm dịch vụ bằng ${command}, rồi dừng dịch vụ đó${alternatives}.`)
      : check(`port-${number}`, "warn", `${portLabel(number)} — chưa xác định được cổng có trống hay không`, `Kiểm tra bằng ${command}${alternatives}.`);
  }));
}

async function dotnetCheck(dir, m) {
  const backend = path.join(dir, "backend");
  if (!fs.existsSync(backend)) return;
  const projects = fs.readdirSync(backend).filter((file) => /\.csproj$/i.test(file) && fs.statSync(path.join(backend, file)).isFile());
  if (!projects.length) return;
  const targets = projects.flatMap((file) => {
    const xml = fs.readFileSync(path.join(backend, file), "utf8").replace(/<!--[\s\S]*?-->/g, "");
    const declared = [...xml.matchAll(/<(TargetFrameworks?)\b[^>]*>([^<]*)<\/\1>/gi)];
    return declared.length ? declared.flatMap((match) => match[2].trim().split(/\s*;\s*/)) : [""];
  });
  const versions = targets.map((target) => /^net(\d+)\.(\d+)(?:-[\w.]+)?$/i.exec(target));
  const required = Math.max(0, ...versions.filter(Boolean).map((v) => Number(v[1]) * 1000 + Number(v[2])));
  const requirement = required ? ` ${Math.floor(required / 1000)}.${required % 1000} trở lên` : "";
  const fix = `Cài .NET SDK${requirement} cho hệ điều hành của bạn. ${DOTNET_HELP}`;
  const result = await m.run("dotnet", ["--list-sdks"], { cwd: backend, env: { ...m.env, DOTNET_CLI_TELEMETRY_OPTOUT: "1" } });
  const installed = [...result.stdout.matchAll(/^(\d+)\.(\d+)\.\d+\s+\[/gm)];
  if (!result.ok || !installed.length || (required && !installed.some((v) => Number(v[1]) * 1000 + Number(v[2]) >= required)))
    return check("dotnet", "fail", `Thiếu .NET SDK${requirement} cho backend plugin`, fix);
  if (!required || versions.includes(null))
    return check("dotnet", "warn", "Có .NET SDK nhưng chưa xác định được đầy đủ TargetFramework của backend",
      "Mở backend/*.csproj và đối chiếu TargetFramework với các bản SDK từ dotnet --list-sdks.");
  return check("dotnet", "ok", `.NET SDK đáp ứng ${[...new Set(targets)].join(", ")}`);
}

async function projectChecks(dir, m) {
  if (!["theme.json", "plugin.json"].some((file) => fs.existsSync(path.join(dir, file)))) return [];
  const checks = [];
  try {
    const { kind, errors, warnings } = validate(dir);
    const status = errors.length ? "fail" : warnings.length ? "warn" : "ok";
    checks.push(check("project", status, `Kiểm tra ${kind} — ${errors.length} lỗi, ${warnings.length} cảnh báo`,
      status === "ok" ? undefined : "Chạy ecomweb validate trong thư mục dự án để xem từng mục cần sửa."));
  } catch {
    checks.push(check("project", "fail", "Không đọc được đầy đủ dữ liệu của theme/plugin",
      "Chạy ecomweb validate để xem tệp cần sửa và kiểm tra quyền đọc."));
  }
  if (fs.existsSync(path.join(dir, "plugin.json"))) {
    try {
      const dotnet = await dotnetCheck(dir, m);
      if (dotnet) checks.push(dotnet);
    } catch {
      checks.push(check("dotnet", "warn", "Không đọc được dự án .NET của backend",
        "Kiểm tra quyền đọc và khai báo TargetFramework trong backend/*.csproj."));
    }
  }
  return checks;
}

async function networkCheck(m, id, label, url, endpoint) {
  try {
    const response = await m.fetch(new URL(endpoint, url), {
      method: "GET", redirect: "error", credentials: "omit", signal: AbortSignal.timeout(4500),
    });
    await response.body?.cancel();
    if (response.ok) return check(id, "ok", `Kết nối ${label} — ${url}`);
    return check(id, "warn", `${label} trả về HTTP ${response.status}`, `Mở ${url} và kiểm tra cài đặt mạng, proxy hoặc tường lửa.`);
  } catch {
    return check(id, "warn", `Không kết nối được ${label}`, `Mở ${url} và kiểm tra cài đặt mạng, proxy hoặc tường lửa.`);
  }
}

function result(checks) {
  return { checks, exitCode: checks.some(({ status }) => status === "fail") ? 1 : 0 };
}

export function printDoctor({ checks }, { log = console.log, problemsOnly = false, color = process.stdout.isTTY && !process.env.NO_COLOR } = {}) {
  const styles = { ok: c.green, warn: c.yellow, fail: c.red };
  for (const { status, message, fix } of checks) {
    if (problemsOnly && status === "ok") continue;
    const line = `${MARK[status]} ${message}${fix ? ` — ${fix}` : ""}`.replace(/[\r\n]+/g, " ");
    log(color ? styles[status](line) : line);
  }
}

export async function doctor({ dir = process.cwd(), nodeVersion = process.versions.node, nodeEngine } = {}, options) {
  const m = machine(options);
  const live = "chỉ cần trống khi cài website thật bằng ecomweb install";
  const ports = [{ port: 80, note: live }, { port: 443, note: live }, { port: DEFAULT_ENV_PORT, option: "ecomweb env up --port <số>" }];
  const [docker, port, project, store, npm] = await Promise.all([
    dockerChecks(m), portChecks(m, ports), projectChecks(dir, m),
    networkCheck(m, "store", "Store", OFFICIAL_STORE, "/api/core/releases"),
    networkCheck(m, "npm", "registry npm", "https://registry.npmjs.org", "/-/ping"),
  ]);
  return result([nodeCheck(nodeVersion, nodeEngine), ...docker.checks, ...hostChecks(m), ...port, ...project, store, npm]);
}

export async function installDoctor(args, options) {
  const m = machine(options);
  const minimum = m.env.HEADLESS === "1" ? HEADLESS_MIN_RAM : MIN_RAM;
  const docker = args.docker ? await dockerChecks(m, minimum) : { checks: [] };
  const ports = args.docker
    ? [{ port: args["http-port"] ?? 80, option: "--http-port" }, { port: args["https-port"] ?? 443, option: "--https-port" }]
    : args["no-caddy"] ? [] : args.url ? [{ port: args.port ?? 80, option: "--port" }] : [{ port: 80 }, { port: 443 }];
  const checks = await portChecks(m, ports, docker.local);
  if (args.docker && Number(ports[0].port) === Number(ports[1].port))
    checks.push(check("install-ports", "fail", "HTTP và HTTPS dùng cùng một cổng", "Chọn hai cổng khác nhau bằng --http-port và --https-port."));
  return result([...docker.checks, ...hostChecks(m, { install: true, minimum }), ...checks]);
}
