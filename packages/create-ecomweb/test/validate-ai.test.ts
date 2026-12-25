import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { validate } from "../lib/validate.mjs";

const base = { name: "Demo", slug: "demo", version: "1.0.0", requires: { cms: ">=1.7.0" }, collections: { notes: { fields: [{ key: "title", type: "text" }] } } };
const run = (extra: Record<string, unknown>) => {
  const dir = mkdtempSync(join(tmpdir(), "vai-"));
  writeFileSync(join(dir, "plugin.json"), JSON.stringify({ ...base, ...extra }));
  return validate(dir) as { errors: string[]; warnings: string[] };
};
const ai = (o: Record<string, unknown>) => ({ ai: { aiContract: 1, ...o } });
const has = (list: string[], text: string) => list.some((x) => x.includes(text));

test("plugin chưa khai ai → chỉ cảnh báo, không đỏ", () => {
  const r = run({});
  assert.ok(has(r.warnings, "chức năng có khai quyền"));
  assert.ok(!r.errors.some((e) => e.includes("role") || e.includes("ai.")));
  // chuỗi không role ở plugin chưa tham gia hợp đồng cũng không đỏ
  assert.ok(!has(run({ blocks: [{ name: "demo/x", attributes: { title: { type: "string" } } }] }).errors, "role"));
});

test("thuộc tính khối là chuỗi hiện cho người xem mà không có role → đỏ; có role / visible:false → qua", () => {
  const blocks = (attributes: unknown) => run({ ...ai({ summary: "x" }), blocks: [{ name: "demo/x", attributes }] }).errors;
  assert.ok(has(blocks({ title: { type: "string" } }), "blocks.demo/x.title: chuỗi hiện cho người xem nhưng chưa khai role"));
  assert.ok(!has(blocks({ title: { type: "string", role: "label" } }), "role"));
  assert.ok(!has(blocks({ id: { type: "string", visible: false } }), "role"));
  assert.ok(!has(blocks({ cols: { type: "number" } }), "role"));
  assert.ok(has(blocks({ title: { type: "string", role: "bogus" } }), 'role "bogus" không hợp lệ'));
});

test("trường ai.data (object theo tên) thiếu role / role sai → đỏ; đủ → qua; lồng nhau duyệt tới con", () => {
  const d = (fields: unknown) => run(ai({ data: { faq: { fields } } })).errors;
  assert.ok(has(d({ q: { type: "text" } }), "ai.data.faq.q: chưa khai role"));
  assert.ok(has(d({ q: "bogus" }), 'ai.data.faq.q: role "bogus" không hợp lệ'));
  assert.deepEqual(d({ q: "text", n: { role: "config" } }).filter((e) => e.includes("ai.")), []);
  assert.ok(has(d({ items: { role: "text", fields: { title: "label", url: {} } } }), "ai.data.faq.items.url: chưa khai role"));
  assert.ok(!has(d({ group: { fields: { a: "text" } } }), "ai.data.faq.group"));
  const c = (public_: boolean) => run({ ...ai({ summary: "x" }), collections: { notes: { fields: [{ key: "title", type: "text", public: public_ }] } } }).errors;
  assert.ok(has(c(true), "collections.notes.title: cột hiện cho người xem"));
  assert.ok(!has(c(false), "role"));
});

test("tên kiểu bí mật mà role khác secret → đỏ", () => {
  const d = (fields: unknown) => run(ai({ data: { faq: { fields } } })).errors;
  assert.ok(has(d({ apiKey: "text" }), 'tên giống bí mật nhưng role "text"'));
  assert.ok(has(d({ password: "config" }), "phải là \"secret\""));
  assert.ok(!has(d({ apiKey: "secret" }), "bí mật"));
  assert.ok(has(run({ ...ai({}), blocks: [{ name: "demo/x", attributes: { token: { type: "string", role: "label" } } }] }).errors, "blocks.demo/x.token: tên giống bí mật"));
});

test("aiContract khác 1 (hoặc để ngoài ai) → đỏ", () => {
  assert.ok(has(run({ ai: { aiContract: 2 } }).errors, "aiContract"));
  assert.ok(has(run({ aiContract: 1 }).errors, "phải nằm trong"));
  assert.ok(!has(run(ai({ data: {} })).errors, "aiContract"));
});

test("audience visitor → đỏ; ai.actions trong plugin.json → đỏ (việc riêng khai bằng code)", () => {
  assert.ok(has(run(ai({ data: { faq: { audience: "visitor", fields: { q: "text" } } } })).errors, "chưa được hỗ trợ"));
  assert.ok(!has(run(ai({ data: { faq: { audience: "staff", fields: { q: "text" } } } })).errors, "audience"));
  assert.ok(has(run(ai({ actions: [{ id: "demo.x" }] })).errors, "khai bằng code"));
});

test("ai.data sai hình dạng (mảng) / tên loại lạ → đỏ", () => {
  assert.ok(has(run(ai({ data: [{ name: "faq" }] })).errors, "ai.data phải là object"));
  assert.ok(has(run(ai({ data: { "Bad Name": { fields: {} } } })).errors, "tên loại"));
});

test("ai.bindings: tên nguồn → quyền; sai kiểu → đỏ", () => {
  assert.ok(!has(run(ai({ bindings: { cost: "demo.cost.view" } })).errors, "ai.bindings"));
  assert.ok(has(run(ai({ bindings: { cost: 1 } })).errors, "ai.bindings"));
  assert.ok(has(run(ai({ bindings: ["cost"] })).errors, "ai.bindings"));
});
