import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { validate } from "../lib/validate.mjs";
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { check } from "../lib/deploy.mjs";

const run = (capability: unknown, cms = ">=1.59.0") => {
  const dir = mkdtempSync(join(tmpdir(), "vpa-"));
  writeFileSync(join(dir, "plugin.json"), JSON.stringify({ name: "Demo", slug: "demo", version: "1.0.0", requires: { cms },
    menus: [{ id: "m", title: "M", path: "/m", capability }] }));
  return validate(dir) as { errors: string[]; warnings: string[] };
};
const needs = (r: { warnings: string[] }) => r.warnings.some((w) => w.includes("1.60.0"));

test("menu: một chuỗi như cũ; mảng được nhận và nhắc requires.cms từ 1.60.0", () => {
  assert.deepEqual(run("edit_posts").errors, []);
  assert.ok(!needs(run("edit_posts")));
  const any = run(["edit_posts", "moderate_comments"]);
  assert.deepEqual(any.errors, []);
  assert.ok(needs(any));
  for (const cms of [">=1.60.0", "^1.61.0", ">=2.0.0 <3.0.0"]) assert.ok(!needs(run(["edit_posts"], cms)), cms);
  for (const bad of [[], [""], [1], {}]) assert.ok(run(bad).errors.some((e) => e.includes("capability")), JSON.stringify(bad));
});

test("validate: plugin không khai ai không bị bảo là AI không dùng được", () => {
  const warnings = run("edit_posts").warnings;
  assert.ok(!warnings.some((w) => w.includes("Chưa dùng được với AI")));
  assert.ok(warnings.some((w) => w.includes("RequireCapability") && w.includes("ai.data")));
});

test("check: in lời nhắc theo tên chức năng, không đổi kết quả đạt / không đạt; CMS cũ không có thì bỏ qua", async () => {
  const zip = join(mkdtempSync(join(tmpdir(), "vpc-")), "demo.zip");
  writeFileSync(zip, "PK");
  const realFetch = globalThis.fetch, realLog = console.log;
  let aiStatus = 200;
  const lines: string[] = [];
  console.log = (...a: unknown[]) => { lines.push(a.join(" ")); };
  globalThis.fetch = (async (url: string) => {
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (String(url).endsWith("/api/admin/plugins/check")) return json({ ok: true, slug: "demo", version: "1.0.1" });
    if (String(url).endsWith("/api/admin/plugins/demo/ai-check")) return json({ version: "1.0.0", active: true,
      warnings: [{ function: "GET demo/open", issue: "no_capability" }, { function: "POST demo/bare", issue: "no_description" }, { function: "POST demo/loose", issue: "free_input" }] }, aiStatus);
    return json({}, 404);
  }) as typeof fetch;
  try {
    const run = () => check({ zipPath: zip, kind: "plugin" }, { url: "http://cms.test", token: "cmsp_test" });
    assert.equal(await run(), true);
    const out = lines.join("\n");
    for (const text of ["GET demo/open", "RequireCapability", "POST demo/bare", "WithSummary", "POST demo/loose", "1.0.0"]) assert.ok(out.includes(text), text);
    lines.length = 0; aiStatus = 404;
    assert.equal(await run(), true);
    assert.ok(!lines.join("\n").includes("demo/open"));
  } finally { globalThis.fetch = realFetch; console.log = realLog; }
});
