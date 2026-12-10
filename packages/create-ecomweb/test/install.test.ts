import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { scriptArgs, install, isDomain } from "../lib/install.mjs";

test("install: chuyển tuỳ chọn cho script, bỏ tuỳ chọn riêng của lệnh", () => {
  const args = { _: ["install"], docker: true, version: "1.50.0", dir: "/x", domain: "shop.vn", name: "hoa", "http-port": "8080", "lock-extensions": true, db: "Host=a" };
  // Docker: chỉ những gì scripts/install.sh nhận
  assert.deepEqual(scriptArgs(args, new Set(["domain", "name", "http-port", "https-port"])), ["--domain", "shop.vn", "--name", "hoa", "--http-port", "8080"]);
  // systemd: mọi tuỳ chọn còn lại đi thẳng vào deploy/baremetal/install.sh (nó tự báo tuỳ chọn sai)
  assert.deepEqual(scriptArgs(args), ["--domain", "shop.vn", "--name", "hoa", "--http-port", "8080", "--lock-extensions", "--db", "Host=a"]);
});

test("install: không chọn được hai cách cùng lúc; không có terminal thì yêu cầu ghi rõ --docker / --systemd", async () => {
  await assert.rejects(install({ _: [], docker: true, systemd: true }), /Chọn một/);
  if (!process.stdin.isTTY) await assert.rejects(install({ _: [] }), /--docker.*--systemd/);
});

test("install: Store riêng cần file khoá; Store riêng với Docker chỉ hướng dẫn đặt .env", async () => {
  if (process.platform === "win32") return;
  await assert.rejects(install({ _: [], docker: true, store: "https://s.example" }), /--store-key/);
  await assert.rejects(install({ _: [], docker: true, store: "https://s.example", "store-key": "/k.pem" }), /STORE_URL, STORE_PUBLIC_KEY/);
});

test("install: kiểm tên miền", async () => {
  for (const d of ["shop.example.com", "a.vn", "xn--hoa-9na.vn", "my-shop.co.uk"]) assert.ok(isDomain(d), d);
  for (const d of ["", "localhost", "http://a.vn", "a..vn", "-a.vn", "a.vn/x", "shop example.com"]) assert.ok(!isDomain(d), d);
  await assert.rejects(install({ _: [], docker: true, domain: "http://x" }), /tên miền chưa đúng/);
});
