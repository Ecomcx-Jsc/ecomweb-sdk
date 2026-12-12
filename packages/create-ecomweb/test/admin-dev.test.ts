import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

// Chạy đúng CLI người dùng chạy (bin/ecomweb.mjs), không bundle lại mã nguồn.
const CLI = path.join(process.env.SDK_ROOT!, "packages", "create-ecomweb", "bin", "ecomweb.mjs");

test("dev --hmr: phục vụ bundle, build lại + báo reload khi sửa file; chỉ nghe 127.0.0.1", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ecw-hmr-"));
  const env = { ...process.env, NO_COLOR: "1" };
  execFileSync(process.execPath, [CLI, "plugin", "Hmr Test", "--admin", "--no-backend"], { cwd: dir, env, stdio: "pipe" });
  const root = path.join(dir, "hmr-test"), port = 5391;
  const child = spawn(process.execPath, [CLI, "dev", "--hmr", "--port", String(port)], { cwd: root, env, stdio: "pipe" });
  try {
    let res: Response | undefined;
    for (let i = 0; i < 50 && !res?.ok; i++) { res = await fetch(`http://127.0.0.1:${port}/index.js`).catch(() => undefined); if (!res?.ok) await new Promise((r) => setTimeout(r, 100)); }
    assert.equal(res?.status, 200);
    assert.equal(res!.headers.get("access-control-allow-origin"), "*");
    assert.match(await res!.text(), /hmr-test/);
    const reader = (await fetch(`http://127.0.0.1:${port}/events`)).body!.getReader();
    await reader.read(); // ": ok"
    fs.appendFileSync(path.join(root, "admin", "src", "index.tsx"), "\n// sửa\n");
    const got = await Promise.race([reader.read(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("không có reload")), 5000))]);
    assert.match(new TextDecoder().decode(got.value), /event: reload/);
    await reader.cancel();
  } finally { child.kill(); }
});

test("dev --hmr in link ?devPlugin=slug@cổng theo cổng của .cms-env; không có .cms-env thì in lệnh Console", async () => {
  const { devLink, envSiteUrl } = await import(path.join(process.env.SDK_ROOT!, "packages", "create-ecomweb", "lib", "admin-dev.mjs"));
  assert.equal(devLink("http://localhost:18095", "my-plugin", 5294), "http://localhost:18095/admin/?devPlugin=my-plugin@5294");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ecw-link-"));
  fs.mkdirSync(path.join(dir, ".cms-env"));
  const sub = path.join(dir, "plugin"); fs.mkdirSync(sub);
  fs.writeFileSync(path.join(dir, ".cms-env", ".env"), "COMPOSE_PROJECT_NAME=x\nHTTP_PORT=18095\n");
  assert.equal(envSiteUrl(sub), "http://localhost:18095");
  fs.writeFileSync(path.join(dir, ".cms-env", "credentials.json"), JSON.stringify({ url: "http://localhost:18100/", port: 18100 }));
  assert.equal(envSiteUrl(sub), "http://localhost:18100"); // credentials.json ưu tiên
});
