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
