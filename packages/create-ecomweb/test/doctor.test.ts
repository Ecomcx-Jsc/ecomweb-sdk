import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { doctor, installDoctor, printDoctor } from "../lib/doctor.mjs";
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { DEFAULT_ENV_PORT } from "../lib/env-ports.mjs";

const GB = 1024 ** 3;
const output = (stdout: string) => ({ ok: true, stdout, stderr: "" });
const failure = (code: string, stderr = "") => ({ ok: false, stdout: "", stderr, code });
const dir = os.tmpdir();
const inputs = { dir, nodeVersion: "20.19.5", nodeEngine: ">=20" };
const info = (ram: number, desktop = false) =>
  output([ram, "/docker-data", desktop ? "Docker Desktop" : "Linux", "linux"].map((v) => JSON.stringify(v)).join("\t"));
const defaults = {
  "docker --version": output("Docker version 29.0.0"),
  "docker compose version --short": output("2.35.0"),
  "docker context inspect --format {{.Endpoints.docker.Host}}": output("unix:///var/run/docker.sock"),
};
function fake(values = {}) {
  const calls: string[] = [];
  const commands = new Map(Object.entries({ ...defaults, info: info(8 * GB), ...values }));
  const run = async (command: string, args: string[]) => {
    const key = [command, ...args].join(" ");
    calls.push(key);
    return commands.get(command === "docker" && args[0] === "info" ? "info" : key) ?? failure("ENOENT");
  };
  return {
    calls,
    options: {
      platform: "linux", home: dir, env: {}, totalMemory: 8 * GB, run,
      freeDisk: () => 8 * GB, linuxSwap: () => 4 * GB,
      port: async (_port: number) => "free",
      fetch: async (_url: URL, _init: RequestInit) => new Response(null, { status: 200 }),
    },
  };
}

type Check = { id: string; status: string; message: string; fix?: string };
const byId = ({ checks }: { checks: Check[] }, id: string) => {
  const row = checks.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
};

test("doctor: Docker chưa cài, bỏ qua các bước phụ thuộc và báo cách cài Windows", async () => {
  const { options, calls } = fake({ "docker --version": failure("ENOENT") });
  const report = await doctor(inputs, { ...options, platform: "win32" });
  assert.deepEqual(calls, ["docker --version"]);
  assert.equal(report.exitCode, 1);
  assert.match(byId(report, "docker-cli").fix!, /windows-install/);
});

test("doctor: daemon tắt và chỉ có Compose v1", async () => {
  const { options } = fake({ info: failure("1"), "docker compose version --short": output("1.29.0") });
  const report = await doctor(inputs, options);
  assert.equal(report.exitCode, 1);
  assert.match(byId(report, "docker-daemon").fix!, /systemctl start docker/);
  assert.equal(byId(report, "docker-compose").status, "fail");
});

test("doctor: phiên bản Node so theo major, minor, patch từ engines", async () => {
  const { options } = fake();
  for (const [version, status] of [["20.9.9", "fail"], ["20.10.0", "ok"], ["21.0.0", "ok"]]) {
    const report = await doctor({ ...inputs, nodeVersion: version, nodeEngine: ">=20.10.0" }, options);
    assert.equal(byId(report, "node").status, status);
    assert.equal(report.exitCode, status === "fail" ? 1 : 0);
  }
});

test("doctor: các ngưỡng RAM máy, chế độ ít RAM và swap Linux", async () => {
  const { options } = fake();
  for (const [ram, status] of [[1.5, "fail"], [2, "warn"], [3, "warn"], [4, "ok"]] as const) {
    const report = await doctor(inputs, { ...options, totalMemory: ram * GB });
    assert.equal(byId(report, "host-ram").status, status);
    assert.equal(report.exitCode, ram < 2 ? 1 : 0);
  }
  const report = await doctor(inputs, { ...options, totalMemory: 2 * GB, linuxSwap: () => GB });
  assert.equal(byId(report, "host-swap").status, "fail");
  const preflight = await installDoctor({ systemd: true, "no-caddy": true }, { ...options, totalMemory: 2 * GB, linuxSwap: () => GB });
  assert.equal(byId(preflight, "host-swap").status, "warn");
  assert.equal(preflight.exitCode, 0);
});

test("doctor: RAM Docker Desktop độc lập RAM máy, đo đĩa theo DataFolder đã cấu hình", async (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "doctor-desktop-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const settings = path.join(home, "Library", "Group Containers", "group.com.docker", "settings-store.json");
  fs.mkdirSync(path.dirname(settings), { recursive: true });
  fs.writeFileSync(settings, JSON.stringify({ DataFolder: "/Volumes/External/Docker" }));
  const { options } = fake({ info: info(GB, true), "docker compose version --short": output("5.3.1") });
  const report = await doctor(inputs, {
    ...options, home, platform: "darwin",
    freeDisk: (location: string) => {
      assert.equal(location, "/Volumes/External/Docker");
      return 4 * GB;
    },
  });
  assert.equal(byId(report, "docker-ram").status, "fail");
  assert.equal(byId(report, "host-ram").status, "ok");
  assert.equal(byId(report, "docker-disk").status, "warn");
  assert.match(byId(report, "docker-disk").message, /4\.0 GB/);
  assert.equal(byId(report, "docker-compose").status, "ok");
});

test("doctor: cổng env mặc định bận, báo cách sửa cho Windows và in mỗi mục một dòng", async () => {
  const { options } = fake();
  const report = await doctor(inputs, { ...options, platform: "win32", port: async (p: number) => p === DEFAULT_ENV_PORT ? "busy" : "free" });
  const row = byId(report, `port-${DEFAULT_ENV_PORT}`);
  assert.equal(report.exitCode, 1);
  assert.match(row.fix!, /Get-NetTCPConnection.*env up --port/);
  const lines: string[] = [];
  printDoctor(report, { color: false, log: (line: string) => lines.push(line) });
  assert.equal(lines.length, report.checks.length);
  assert.ok(lines.every((line) => /^[✓!✗] [^\r\n]+$/.test(line)));
});

test("doctor: Linux dùng ss khi không thể tự bind cổng", async () => {
  const { options } = fake({ "ss -H -ltn sport = :80": output("LISTEN 0 128 0.0.0.0:80 0.0.0.0:*") });
  const report = await doctor(inputs, { ...options, port: async (p: number) => p === 80 ? "unknown" : "free" });
  // doctor chung: cổng 80 bận chỉ cảnh báo (cần khi cài website thật); installDoctor mới chặn
  assert.equal(byId(report, "port-80").status, "warn");
  const install = await installDoctor({ systemd: true }, { ...options, port: async (p: number) => p === 80 ? "unknown" : "free" });
  assert.equal(byId(install, "port-80").status, "fail");
});

test("doctor: kiểm manifest bằng validate và SDK theo framework cao nhất của plugin", async (t) => {
  const plugin = fs.mkdtempSync(path.join(os.tmpdir(), "doctor-plugin-"));
  t.after(() => fs.rmSync(plugin, { recursive: true, force: true }));
  fs.writeFileSync(path.join(plugin, "plugin.json"), "{}");
  const { options, calls } = fake({ "dotnet --list-sdks": output("9.0.301 [/dotnet/sdk]\n") });
  const withoutBackend = await doctor({ ...inputs, dir: plugin }, options);
  assert.match(byId(withoutBackend, "project").message, /[1-9]\d* lỗi/);
  assert.ok(!calls.includes("dotnet --list-sdks"));

  fs.mkdirSync(path.join(plugin, "backend"));
  fs.writeFileSync(path.join(plugin, "backend", "Project.csproj"),
    "<!-- <TargetFramework>net15.0</TargetFramework> --><Project><TargetFrameworks>net8.0;net10.0</TargetFrameworks></Project>");
  const report = await doctor({ ...inputs, dir: plugin }, options);
  assert.match(byId(report, "dotnet").fix!, /10\.0 trở lên/);
  assert.equal(byId(report, "dotnet").status, "fail");
  const newer = fake({ "dotnet --list-sdks": output("11.0.100 [/dotnet/sdk]\n") });
  assert.equal(byId(await doctor({ ...inputs, dir: plugin }, newer.options), "dotnet").status, "ok");
});

test("doctor: kết nối hai dịch vụ bằng GET công khai, có timeout, lỗi mạng chỉ cảnh báo", async () => {
  const { options } = fake();
  const visited = new Set<string>();
  const fetch = async (url: URL, init: RequestInit) => {
    visited.add(url.origin);
    assert.equal(init.method, "GET");
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "error");
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(init.headers, undefined);
    assert.equal(init.body, undefined);
    return new Response(null, { status: 503 });
  };
  const report = await doctor(inputs, { ...options, fetch });
  assert.deepEqual(visited, new Set(["https://store.ecomcx.com", "https://registry.npmjs.org"]));
  for (const id of ["store", "npm"]) assert.match(byId(report, id).message, /HTTP 503/);
  assert.equal(report.exitCode, 0);
});

test("install: chỉ kiểm các cổng được dùng và không gọi Docker khi cài systemd", async () => {
  const { options, calls } = fake();
  const ports: number[] = [];
  const port = async (p: number) => { ports.push(p); return "free"; };
  await installDoctor({ systemd: true, url: "https://proxy.example", port: "8081" }, { ...options, port });
  assert.deepEqual(calls, []);
  assert.deepEqual(ports.splice(0), [8081]);
  await installDoctor({ systemd: true, "no-caddy": true }, { ...options, port });
  assert.deepEqual(ports.splice(0), []);
  const docker = await installDoctor({ docker: true, "http-port": "9080", "https-port": "9443" }, { ...options, port });
  assert.deepEqual(ports, [9080, 9443]);
  assert.equal(docker.exitCode, 0);
});
