import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error — .mjs không có .d.ts
import { runKit, checkHiddenWithoutPermission, checkWriteRoundTrip, checkRoleCoverage } from "../kit.mjs";
// @ts-expect-error — .mjs không có .d.ts
import { harness } from "../example/harness.mjs";

const manifest = () => JSON.parse(readFileSync(join(process.env.SDK_ROOT!, "packages/conformance/example/plugin.json"), "utf8"));

test("plugin ví dụ đạt cả bộ kiểm chuẩn", () => {
  for (const r of runKit(manifest(), harness)) assert.deepEqual(r.errors, [], r.name);
});

test("thiếu role → bộ kiểm báo", () => {
  const m = manifest();
  delete m.ai.data.note.fields.body;
  m.ai.data.note.fields.body = {};
  assert.ok(checkRoleCoverage(m).some((e: string) => e.includes("ai.data.note.body")));
});

test("không quyền → không thấy việc; việc không khai quyền bị báo", () => {
  assert.equal(harness.can({ roles: [] }, "notes.view"), false);
  assert.deepEqual(checkHiddenWithoutPermission(harness), []);
  const noPerm = { ...harness, actions: [{ id: "notes.list", risk: "read" }] };
  assert.ok(checkHiddenWithoutPermission(noPerm).some((e: string) => e.includes("chưa khai")));
  assert.ok(checkHiddenWithoutPermission({ ...harness, can: () => true }).length > 0, "harness lỏng quyền phải bị bắt");
});

test("write: hoàn tác thiếu sót (không trả về y cũ) bị bắt; ghi thẳng khi đề xuất bị bắt", () => {
  const bad = { ...harness, revert: (it: { target: string }, s: { notes: Record<string, { title: string }> }) => { s.notes[it.target].title = "?"; } };
  assert.ok(checkWriteRoundTrip(bad).some((e: string) => e.includes("KHÁC trạng thái cũ")));
  const direct = { ...harness, propose: (id: string, s: { notes: Record<string, { title: string }> }) => { s.notes[1].title = "x"; return harness.propose(id, s); } };
  assert.ok(checkWriteRoundTrip(direct).some((e: string) => e.includes("ghi thẳng")));
});
