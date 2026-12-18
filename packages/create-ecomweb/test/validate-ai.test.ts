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
const ai = (o: Record<string, unknown>) => ({ aiContract: 1, ai: o });
const action = (o: Record<string, unknown> = {}) => ({ id: "demo.list", description: "Liệt kê", risk: "read", ...o });
const has = (list: string[], text: string) => list.some((x) => x.includes(text));

test("plugin chưa khai ai.data / aiContract → chỉ cảnh báo, không đỏ", () => {
  const r = run({});
  assert.ok(has(r.warnings, "Chưa dùng được với AI"));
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

test("trường ai.data là chuỗi không role → đỏ; cột public không role → đỏ", () => {
  const d = (fields: unknown) => run(ai({ data: [{ name: "faq", fields }] })).errors;
  assert.ok(has(d([{ key: "q", type: "text" }]), "ai.data.faq.q: chuỗi chưa khai role"));
  assert.ok(!has(d([{ key: "q", type: "text", role: "text" }, { key: "n", type: "number" }]), "role"));
  const c = (public_: boolean) => run({ ...ai({ summary: "x" }), collections: { notes: { fields: [{ key: "title", type: "text", public: public_ }] } } }).errors;
  assert.ok(has(c(true), "collections.notes.title: cột hiện cho người xem"));
  assert.ok(!has(c(false), "role"));
});

test("việc write thiếu apply / revert / kind → đỏ; đủ → qua; read không cần", () => {
  const w = (o: Record<string, unknown>) => run(ai({ actions: [action({ id: "demo.fix", risk: "write", ...o })] })).errors;
  assert.ok(has(w({}), 'thiếu "apply"'));
  assert.ok(has(w({ kind: "demo/note", apply: true }), 'thiếu "revert"'));
  assert.ok(has(w({ apply: true, revert: true }), 'cần "kind"'));
  assert.ok(!w({ kind: "demo/note", apply: true, revert: true }).some((e) => e.includes("ai.actions")));
  assert.ok(!run(ai({ actions: [action()] })).errors.some((e) => e.includes("ai.actions")));
});

test("việc audience visitor → đỏ (chưa hỗ trợ); staff / bỏ trống → qua", () => {
  const a = (audience?: string) => run(ai({ actions: [action(audience ? { audience } : {})] })).errors;
  assert.ok(has(a("visitor"), "chưa được hỗ trợ"));
  assert.ok(!has(a("staff"), "audience"));
  assert.ok(!has(a(), "audience"));
});

test("schema đầu ra có trường secret → đỏ (theo role hoặc tên rõ là bí mật)", () => {
  const o = (properties: unknown) => run(ai({ actions: [action({ output: { type: "object", properties } })] })).errors;
  assert.ok(has(o({ key: { type: "string", role: "secret" } }), 'trường bí mật "key"'));
  assert.ok(has(o({ apiKey: { type: "string" } }), 'trường bí mật "apiKey"'));
  assert.ok(has(o({ rows: { type: "array", items: { type: "object", properties: { password: { type: "string" } } } } }), "rows[].password"));
  assert.ok(!has(o({ title: { type: "string", role: "text" }, tokenCount: { type: "number" } }), "bí mật"));
});

test("việc nhận id người dùng / danh tính từ tham số → đỏ", () => {
  const i = (properties: unknown) => run(ai({ actions: [action({ input: { type: "object", properties } })] })).errors;
  for (const name of ["userId", "user_id", "actor", "runAs", "role"]) assert.ok(has(i({ [name]: { type: "string" } }), `"${name}" là danh tính`), name);
  assert.ok(has(i({ filter: { type: "object", properties: { userId: { type: "number" } } } }), '"filter.userId"'));
  assert.ok(!has(i({ postId: { type: "number" }, query: { type: "string" } }), "danh tính"));
});

test("id việc phải có tiền tố slug; trùng id / risk lạ → đỏ", () => {
  assert.ok(has(run(ai({ actions: [action({ id: "other.x" })] })).errors, 'phải có dạng "demo.<việc>"'));
  assert.ok(has(run(ai({ actions: [action(), action()] })).errors, "trùng id"));
  assert.ok(has(run(ai({ actions: [action({ risk: "delete" })] })).errors, "risk"));
  assert.ok(has(run({ aiContract: 2 }).errors, "aiContract"));
});
