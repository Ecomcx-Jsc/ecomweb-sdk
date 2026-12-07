#!/usr/bin/env node
// Dò tính năng của site gốc từ các bản chụp, đối chiếu Store Ecomweb (+ CMS đang chạy) và ghi đề xuất plugin
// cho người dùng QUYẾT ĐỊNH. Agent phải hỏi người dùng các câu ở cuối FEATURES.md và DỪNG chờ trả lời.
//
//   node features.mjs <port/orig> [--out port/FEATURES.md] [--cms http://localhost:5120] [--store https://store.ecomcx.com]
//
// <port/orig> là thư mục chứa các thư mục snapshot (mỗi trang một thư mục có meta.json + dom-*.html).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { args, die, readJson, writeJson } from "./lib.mjs";

const a = args();
const root = path.resolve(a._[0] ?? die("cách dùng: node features.mjs <port/orig> [--out port/FEATURES.md] [--cms <url API CMS>]"));
const out = path.resolve(typeof a.out === "string" ? a.out : path.join(path.dirname(root), "FEATURES.md"));
const store = (typeof a.store === "string" ? a.store : "https://store.ecomcx.com").replace(/\/$/, "");
const map = readJson(path.join(path.dirname(fileURLToPath(import.meta.url)), "feature-map.json"));

const selected = typeof a.pages === "string" ? new Set(a.pages.split(",")) : null;
const pages = fs.readdirSync(root, { withFileTypes: true }).filter((d) => (!selected || selected.has(d.name)) && d.isDirectory() && fs.existsSync(path.join(root, d.name, "meta.json"))).map((d) => d.name);
if (!pages.length) die(`không có snapshot nào trong ${root} (chạy snapshot.mjs trước)`);

// Gom "bằng chứng": giá trị class/id/src/href/action/data-*, URL script/CSS, nội dung script inline — theo trang.
const corpus = {};
for (const p of pages) {
  const dir = path.join(root, p);
  const meta = readJson(path.join(dir, "meta.json"));
  const dom = fs.readdirSync(dir).filter((f) => /^dom-\d+\.html$/.test(f)).sort((x, y) => parseInt(y.slice(4)) - parseInt(x.slice(4)))[0];
  const html = dom ? fs.readFileSync(path.join(dir, dom), "utf8") : "";
  const attrs = [...html.matchAll(/\s(class|id|src|href|action|name|for|data-[\w-]+)=["']([^"']{0,400})["']/gi)].map((m) => `${m[1]}=${m[2]}`);
  const inline = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].slice(0, 3000));
  const genericForm = meta.inventory?.blocks.some((block) => block.kind === "form" && !/search|checkout|cart|login|register|comment/i.test(block.hints));
  corpus[p] = [...attrs, ...(genericForm ? ["port-generic-contact-form"] : []), ...(meta.scripts ?? []), ...(meta.sheets ?? []).map((s) => s.href ?? s.id ?? ""), ...inline, `body=${meta.body?.class ?? ""}`].join("\n");
}

const found = [];
for (const f of map.features) {
  const hits = {};
  for (const re of f.detect) {
    const r = new RegExp(re, "i");
    for (const [p, text] of Object.entries(corpus)) {
      const m = r.exec(text);
      if (m) { const line = text.slice(Math.max(0, text.lastIndexOf("\n", m.index) + 1), text.indexOf("\n", m.index) > 0 ? text.indexOf("\n", m.index) : undefined); (hits[p] ??= []).push(line.slice(0, 120)); }
    }
  }
  const where = Object.keys(hits);
  if (where.length) found.push({ ...f, pages: where, evidence: [...new Set(Object.values(hits).flat())].slice(0, 3) });
}

// Store + CMS
let catalog = null, active = null;
if (!a.offline) try {
  catalog = [];
  for (let pg = 1; pg < 20; pg++) {
    const r = await fetch(`${store}/api/catalog?kind=plugin&page=${pg}`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    catalog.push(...j.items);
    if (pg >= (j.totalPages ?? 1)) break;
  }
} catch (e) { catalog = null; console.log(`CẢNH BÁO: không đọc được Store (${e.message}); dùng bảng tra có sẵn`); }
if (!a.offline && typeof a.cms === "string") {
  try { active = (await (await fetch(`${a.cms.replace(/\/$/, "")}/api/public/site`, { signal: AbortSignal.timeout(5000) })).json()).activePlugins ?? null; }
  catch (e) { console.log(`CẢNH BÁO: không đọc được CMS ${a.cms} (${e.message})`); }
}
const onStore = (slug) => slug ? catalog?.find((x) => x.slug === slug) : null;
const state = (slug) => !slug ? "" : active ? (active.includes(slug) ? "đã bật" : "chưa bật") : "?";

const need = [...map.always.map((x) => ({ ...x, pages: ["(mọi trang)"], evidence: [] })), ...found];
const pluginRows = need.filter((x) => x.plugin && (x.status === "du" || x.status === "mot-phan"));
const uniqPlugins = [...new Map(pluginRows.map((x) => [x.plugin, x])).keys()];
const gaps = need.filter((x) => x.status === "khong-co" || x.status === "chua-co" || (x.status === "mot-phan" && x.propose));

let md = `# Tính năng của site gốc và đề xuất plugin\n\nNguồn: ${pages.length} trang đã chụp (${pages.join(", ")}). Store: ${catalog ? `${catalog.length} plugin (${store})` : "không đọc được"}. CMS: ${active ? `${active.length} plugin đang bật` : typeof a.cms === "string" ? "không đọc được" : "không kiểm (thêm --cms)"}.\n\n`;
md += `| ID | Tính năng | Plugin đề xuất | Phiên bản | CMS | Mức đáp ứng |
|---|---|---|---|---|---|
`;
const cell = (value) => String(value ?? "").replaceAll("|", "\\|").replace(/\s+/g, " ");
for (const x of need) {
  const version = onStore(x.plugin)?.version ?? (x.version ? x.version + " (mã cục bộ)" : "");
  const support = { du: "đủ", "mot-phan": "một phần", "khong-co": "chưa có plugin", "chua-co": "plugin có mục cấu hình" }[x.status];
  md += `| \`${x.id}\` | ${cell(x.label)} | ${x.plugin ?? x.theme ?? (x.core ? "core" : "—")} | ${version || "—"} | ${state(x.plugin) || "—"} | ${support}. ${cell(x.note)} |
`;
}
md += `
## Bằng chứng từ nguồn

`;
for (const x of need) md += `- \`${x.id}\` · ${x.pages.join(", ")}${x.evidence.length ? ` · ${x.evidence.map((item) => "\`" + item.replaceAll("\`", "'") + "\`").join(" / ")}` : ""}
`;
md += `
Hỏi người dùng chọn install, theme-only, drop hoặc new-plugin cho từng ID và chọn kiểu trang chủ locked hoặc editable. Ghi đúng lựa chọn vào port/decisions.json. Chờ lượt trả lời trước khi port.
`;
fs.writeFileSync(out, md);
writeJson(out.replace(/\.md$/, ".json"), { pages, plugins: uniqPlugins, found: need.map(({ detect, ...x }) => x), gaps: gaps.map((x) => x.id) });
console.log(md);
console.log(`đã ghi ${out}`);
