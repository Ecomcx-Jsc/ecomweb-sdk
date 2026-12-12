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

// ── Hỏi phiên bản khi cài (kế hoạch 28 mục 12.4) ──
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { pickVersion, parseChoice, versionLine } from "../lib/install.mjs";

const rel = (version: string, publishedAt = "2026-12-10T08:00:00Z", security = false) => ({ version, publishedAt, security });
const five = [rel("1.52.0"), rel("1.51.0", "2026-12-05T08:00:00Z", true), rel("1.50.0"), rel("1.49.0"), rel("1.48.0")];
/** Người cài giả: trả lần lượt các câu trả lời, ghi lại lời nhắn. */
function fake(answers: string[]) {
  const said: string[] = [], asked: string[] = [];
  return { said, asked, say: (m: string) => said.push(m), rl: { question: async (q: string) => { asked.push(q); return answers.shift() ?? ""; } } };
}

test("hỏi phiên bản: đủ 5 bản, Enter lấy bản mới nhất", async () => {
  const f = fake([""]);
  assert.equal(await pickVersion(f.rl, async () => five, f.say), "1.52.0");
  const out = f.said.join("\n");
  assert.equal((out.match(/^\s+\d\) /gm) ?? []).length, 5);
  assert.match(out, /1\) 1\.52\.0 — 10\/12\/2026 \(mới nhất\)/);
  assert.match(out, /2\) 1\.51\.0 — 05\/12\/2026 — bản vá bảo mật/);
  assert.doesNotMatch(out, /1\.52\.0[^\n]*bảo mật/);
});

test("hỏi phiên bản: ít hơn 5 bản, chọn theo số", async () => {
  const f = fake(["2"]);
  assert.equal(await pickVersion(f.rl, async () => [rel("1.2.0"), rel("1.1.0")], f.say), "1.1.0");
  assert.match(f.asked[0], /1-2/);
  assert.equal(await pickVersion(fake(["5"]).rl, async () => five, () => {}), "1.48.0");
});

test("hỏi phiên bản: gõ sai thì hỏi lại, không văng", async () => {
  const f = fake(["abc", "0", "6", "-1", "1.5", "3"]);
  assert.equal(await pickVersion(f.rl, async () => five, f.say), "1.50.0");
  assert.equal(f.asked.length, 6);
  assert.equal(f.said.filter((m) => /Chưa đúng/.test(m)).length, 5);
  for (const [a, n, want] of [["", 3, 0], ["  2 ", 3, 1], ["3", 3, 2], ["4", 3, -1], ["0", 3, -1], ["1.0", 3, -1], ["x", 3, -1]] as const) assert.equal(parseChoice(a, n), want, a);
});

test("hỏi phiên bản: Store lỗi / trả danh sách rỗng thì dùng bản mới nhất, báo nhẹ, không hỏi", async () => {
  for (const list of [async () => { throw new Error("HTTP 503"); }, async () => []]) {
    const f = fake(["2"]);
    assert.equal(await pickVersion(f.rl, list, f.say), undefined);
    assert.equal(f.asked.length, 0);
    assert.match(f.said.join("\n"), /bản mới nhất/);
  }
});

test("hỏi phiên bản: dòng không có ngày vẫn đúng", () => {
  assert.equal(versionLine({ version: "1.0.0", publishedAt: null, security: false }, 1), "  2) 1.0.0");
});

test("install: Docker chưa sẵn sàng thì in cách sửa và dừng trước khi gọi Store", async (t) => {
  if (process.platform === "win32") return;
  const fetch = t.mock.method(globalThis, "fetch", () => { throw new Error("Đã gọi Store"); });
  const log = t.mock.method(console, "log", () => {});
  await assert.rejects(install({ _: [], docker: true }, undefined, {
    platform: "darwin", totalMemory: 8 * 1024 ** 3,
    run: async () => ({ ok: false, stdout: "", stderr: "", code: "ENOENT" }),
    port: async () => "free",
  }), /Hãy sửa các mục ✗/);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 1);
  assert.match(String(log.mock.calls[0].arguments[0]), /✗ Không tìm thấy lệnh docker.*mac-install/);
});
