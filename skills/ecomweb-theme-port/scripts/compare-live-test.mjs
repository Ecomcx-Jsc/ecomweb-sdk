#!/usr/bin/env node
// Kiểm compare-live.mjs bằng hai nguồn TĨNH local (không truy cập site thật): hai ảnh chỉ khác nhau
// ở dải trên cùng, phần còn lại giống hệt. Với --skip-top đủ lớn → 0% khác; không skip → phần dải đó
// vẫn bị tính (đúng ngưỡng cũ: pixel khác > 40). Đồng thời chứng minh --skip-top đi được vào page.evaluate.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { serve } from "./serve.mjs";

const here = path.dirname(new URL(import.meta.url).pathname);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "clive-"));
const mk = (name, top) => {
  const d = path.join(dir, name);
  fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, "index.html"), `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;background:#fff}div{width:100%}</style></head><body>
<div style="height:300px;background:${top}"></div><div style="height:700px;background:#0000ff"></div>
</body></html>`);
  return d;
};
const origDir = mk("orig", "#ff0000");
const cloneDir = mk("clone", "#00ff00");
const out = path.join(dir, "out");
fs.mkdirSync(out);

const o = await serve(origDir);
const c = await serve(cloneDir);
const run = (...extra) => execFileSync(process.execPath,
  [path.join(here, "compare-live.mjs"), "--orig", o.url, "--clone", c.url, "--widths", "800", "--out", out, "--no-sync", ...extra],
  { encoding: "utf8" });

try {
  const pctOf = (txt) => {
    const m = /^800px: ([\d.]+)% khác\s+\(cao gốc (\d+) \/ theme (\d+)\)/m.exec(txt);
    assert.ok(m, `không đọc được dòng kết quả:\n${txt}`);
    assert.equal(m[2], m[3], "hai nguồn phải cùng chiều cao");
    return Number(m[1]);
  };

  const full = pctOf(run());                       // mặc định: so đủ ảnh
  assert.ok(Number.isFinite(full) && full > 20, `không skip phải thấy dải đầu khác nhau, nhận ${full}%`);

  const skipped = pctOf(run("--skip-top", "320")); // bỏ 320px đầu: dải khác nằm trong phần bỏ
  assert.ok(Number.isFinite(skipped) && skipped < 0.5, `skip-top 320 phải gần 0%, nhận ${skipped}%`);

  const all = pctOf(run("--skip-top", "0"));       // skip-top 0 = như mặc định
  assert.ok(Math.abs(all - full) < 0.01, `skip-top 0 phải bằng mặc định (${full} vs ${all})`);

  console.log(`compare-live-test: ĐẠT (mặc định ${full}% / skip-top 320 ${skipped}%)`);
} finally {
  o.close(); c.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
