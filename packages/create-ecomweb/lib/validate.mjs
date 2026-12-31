import { isAdminLanguage } from "./language.mjs";
import fs from "node:fs";
import path from "node:path";
import { IntlMessageFormat } from "intl-messageformat";
import { readJson, backendSources, expandSources } from "./util.mjs";
import { aiRules } from "./validate-ai.mjs";

const SLUG = /^[a-z0-9][a-z0-9-]{1,63}$/;
const SEMVER = /^\d+\.\d+\.\d+(?:[-+].*)?$/;
const FIELD_TYPES = ["text", "textarea", "number", "checkbox", "select", "color", "media", "url", "email", "richtext", "menu"];

/** Kiểm tra theme hoặc plugin. Trả về { kind, manifest, errors, warnings }. */
export function validate(dir) {
  const errors = [];
  const warnings = [];
  const themeJson = path.join(dir, "theme.json");
  const pluginJson = path.join(dir, "plugin.json");
  const kind = fs.existsSync(themeJson) ? "theme" : fs.existsSync(pluginJson) ? "plugin" : null;
  if (!kind) return { kind: null, manifest: null, errors: ["Không tìm thấy theme.json hoặc plugin.json"], warnings };
  const manifest = readJson(kind === "theme" ? themeJson : pluginJson);
  if (!manifest) return { kind, manifest: null, errors: [`${kind}.json không phải JSON hợp lệ`], warnings };

  if (!manifest.name) errors.push("Thiếu name");
  if (!SLUG.test(manifest.slug ?? "")) errors.push("slug chỉ gồm a-z, 0-9, dấu gạch ngang (2–64 ký tự)");
  if (!SEMVER.test(manifest.version ?? "")) errors.push("version phải theo semver, vd 1.0.0");
  const dicts = checkLocales(dir, errors, warnings);
  checkLabelKeys(manifest, dicts, kind, errors, warnings);
  // Bản dịch kiểu cũ (khoá là chuỗi gốc): { "en": { "Chuỗi gốc": "Translation" } } — vẫn chạy, nên chuyển sang locales/*.json
  if (manifest.translations !== undefined) {
    warnings.push(kind === "plugin"
      ? '"translations" (khoá là chuỗi gốc) đã cũ — chuyển sang locales/{vi,en}.json + createT()/Text.T(); nhãn trong plugin.json viết "%khoá%" (xem plugin-guide › Đa ngôn ngữ)'
      : '"translations" (khoá là chuỗi gốc) đã cũ — nhãn trong theme.json viết "%khoá%" và dịch trong locales/{vi,en}.json (CMS ≥ 1.8.0, xem theme-guide › Đa ngôn ngữ)');
    const t = manifest.translations;
    const okShape = t && typeof t === "object" && !Array.isArray(t) && Object.entries(t).every(([code, d]) =>
      /^[a-z]{2}(-[a-z0-9]{2,8})?$/i.test(code) && d && typeof d === "object" && !Array.isArray(d) && Object.values(d).every((v) => typeof v === "string"));
    if (!okShape) errors.push('translations phải có dạng { "en": { "Chuỗi gốc": "Bản dịch" } }');
  }
  if (!manifest.requires?.cms) warnings.push('Nên khai báo requires.cms, vd ">=1.0.0 <2.0.0"');
  else if (narrowCmsUpperBound(manifest.requires.cms)) warnings.push(narrowCmsUpperBound(manifest.requires.cms));
  checkPermissions(manifest.permissions, errors, warnings);
  checkCsp(manifest.csp, errors);

  if (kind === "theme") {
    const templates = path.join(dir, "templates");
    const hasIndex = ["index.tsx", "index.ts", ...(manifest.editing === "blocks" ? ["index.json"] : [])].some((f) => fs.existsSync(path.join(templates, f)));
    if (!manifest.parent && !hasIndex)
      errors.push(manifest.editing === "blocks" ? "Theme cần templates/index.json hoặc index.tsx (template dự phòng cuối cùng)" : "Theme cần templates/index.tsx (template dự phòng cuối cùng)");
    if (manifest.editing != null && !["code", "hybrid", "blocks"].includes(manifest.editing)) errors.push(`editing "${manifest.editing}" không hợp lệ (code, hybrid, blocks)`);
    // Khối riêng của theme (chỉ dùng trong template / phần / pattern của theme; không đưa vào bài viết — core từ chối khi lưu)
    if (manifest.blocks != null) {
      if (!Array.isArray(manifest.blocks)) errors.push('blocks phải là mảng các khai báo khối (defineBlock)');
      else {
        const seen = new Set();
        for (const b of manifest.blocks) {
          const n = b?.name;
          if (typeof n !== "string" || !n.startsWith(`${manifest.slug}/`) || !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(n)) errors.push(`blocks: tên khối "${n}" phải có dạng "${manifest.slug}/ten-khoi" (chữ thường, số, gạch ngang)`);
          else if (seen.has(n)) errors.push(`blocks: trùng tên khối "${n}"`);
          else seen.add(n);
          if (b && !["none", "inline", "blocks"].includes(b.content ?? "none")) errors.push(`blocks: "${n}" có content "${b.content}" không hợp lệ (none, inline, blocks)`);
        }
        if (manifest.blocks.length && manifest.editing === "code") warnings.push('blocks chỉ hiện trong Trình dựng — theme "editing": "code" không có Trình dựng');
      }
    }
    for (const name of Object.keys(manifest.regions ?? {}))
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(name)) errors.push(`regions: tên vùng "${name}" không hợp lệ (chữ thường, số, dấu gạch ngang)`);
    if (manifest.regions && manifest.editing !== "hybrid") warnings.push('regions chỉ được dùng khi theme.json có "editing": "hybrid"');
    // Vùng chuẩn của core: header/footer bọc trong EditableRegion thì plugin thay được với mọi theme
    const layoutFile = ["layout.tsx", "layout.ts"].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));
    if (layoutFile && manifest.editing !== "blocks") {
      const src = fs.readFileSync(layoutFile, "utf8");
      for (const name of ["header", "footer"])
        if (!new RegExp(`<EditableRegion[^>]*name=["']${name}["']`).test(src))
          warnings.push(`${path.basename(layoutFile)}: nên bọc ${name} trong <EditableRegion name="${name}" data={data}> để plugin thay được ${name}`);
    }
    for (const folder of ["templates", "parts"]) {
      const d = path.join(dir, folder);
      if (!fs.existsSync(d)) continue;
      for (const f of fs.readdirSync(d).filter((f) => f.endsWith(".json"))) {
        if (!/^[a-z0-9][a-z0-9-]{0,63}\.json$/.test(f)) errors.push(`${folder}/${f}: tên file chỉ gồm chữ thường, số, gạch ngang`);
        try { const j = JSON.parse(fs.readFileSync(path.join(d, f), "utf8")); if (!Array.isArray(j.blocks) && j.type !== "doc") errors.push(`${folder}/${f}: không phải nội dung khối ({ version, blocks })`); }
        catch (e) { errors.push(`${folder}/${f}: JSON lỗi — ${e.message}`); }
      }
      if (manifest.editing !== "blocks" && folder === "templates" && fs.readdirSync(d).some((f) => f.endsWith(".json")))
        warnings.push('templates/*.json chỉ được dùng khi theme.json có "editing": "blocks"');
    }
    warnings.push(...seoStructure(dir));
    warnings.push(...themeTokens(dir, manifest));
    for (const f of manifest.settings ?? []) {
      if (!f.key) errors.push("settings: thiếu key");
      if (!FIELD_TYPES.includes(f.type)) errors.push(`settings.${f.key}: type "${f.type}" không hợp lệ (${FIELD_TYPES.join(", ")})`);
      if (f.type === "select" && !f.options?.length) errors.push(`settings.${f.key}: select cần options`);
      if (f.preset != null && (f.type !== "color" || !/^[a-z][a-z0-9-]{0,30}$/.test(f.preset))) errors.push(`settings.${f.key}: preset "${f.preset}" chỉ dùng cho ô type "color" và là tên màu (chữ thường, số, gạch ngang)`);
    }
    const pageSlugs = new Set();
    for (const p of manifest.pages ?? []) {
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.slug ?? "")) errors.push(`pages: slug "${p.slug}" không hợp lệ (chữ thường, số, gạch ngang)`);
      else if (pageSlugs.has(p.slug)) errors.push(`pages: slug "${p.slug}" bị khai báo hai lần`);
      pageSlugs.add(p.slug);
      if (!p.title?.trim()) errors.push(`pages: trang "${p.slug}" thiếu title`);
      if (p.template != null && !/^[a-z0-9][a-z0-9-]{0,63}$/.test(p.template)) errors.push(`pages: template "${p.template}" của trang "${p.slug}" không hợp lệ`);
      else if (p.template && !["canvas", "full-width"].includes(p.template) && !fs.existsSync(path.join(templates, `${p.template}.tsx`)) && !fs.existsSync(path.join(templates, `${p.template}.ts`)))
        warnings.push(`pages: trang "${p.slug}" dùng template "${p.template}" nhưng không thấy templates/${p.template}.tsx`);
    }
    const patternsDir = path.join(dir, "patterns");
    if (fs.existsSync(patternsDir)) for (const f of fs.readdirSync(patternsDir).filter((f) => f.endsWith(".json"))) {
      if (!/^[a-z0-9][a-z0-9-]{0,63}\.json$/.test(f)) { errors.push(`patterns/${f}: tên file chỉ gồm chữ thường, số, gạch ngang`); continue; }
      try {
        const j = JSON.parse(fs.readFileSync(path.join(patternsDir, f), "utf8"));
        if (!j.title?.trim?.()) errors.push(`patterns/${f}: thiếu title`);
        if (!j.content || (typeof j.content !== "object")) errors.push(`patterns/${f}: thiếu content (cây khối)`);
        if (j.category && !/^[a-z][a-z0-9-]{0,30}$/.test(j.category)) errors.push(`patterns/${f}: category "${j.category}" không hợp lệ`);
      } catch (e) { errors.push(`patterns/${f}: JSON lỗi — ${e.message}`); }
    }
    contentDeclarations(manifest, errors, true);
    if (["postTypes", "taxonomies", "postMeta", "userMeta"].some((k) => manifest[k] && Object.keys(manifest[k]).length))
      warnings.push("Theme khai báo kiểu nội dung / phân loại / meta: cần CMS ≥ 1.15.0; đổi theme có khai báo khác thì API tự khởi động lại vài giây");
    for (const css of manifest.editorStyles ?? []) {
      // Cùng luật với core (ManifestValidator.IsEditorStylePath): tương đối trong gói, chỉ .css, không "..", không URL
      if (typeof css !== "string" || !/^(?!.*(^|\/)\.{1,2}(\/|$))[A-Za-z0-9_@-][A-Za-z0-9_.@-]*(\/[A-Za-z0-9_@-][A-Za-z0-9_.@-]*)*\.css$/i.test(css)) errors.push(`editorStyles "${css}" phải là đường dẫn .css trong theme (không "..", không URL)`);
      else if (!fs.existsSync(path.join(dir, css))) warnings.push(`Không thấy ${css} (editorStyles)`);
    }
    if (manifest.screenshot && !fs.existsSync(path.join(dir, manifest.screenshot))) warnings.push(`Không thấy ảnh ${manifest.screenshot}`);
    if (fs.existsSync(path.join(dir, "node_modules"))) warnings.push("node_modules sẽ bị loại khỏi gói");
  } else {
    const declared = ["collections", "settings", "postTypes", "taxonomies", "postStatuses", "postMeta", "userMeta", "imageSizes", "capabilities", "menus", "adminLanguages"].some((k) => manifest[k] && Object.keys(manifest[k]).length);
    for (const code of manifest.adminLanguages ?? []) {
      if (!isAdminLanguage(code)) errors.push(`adminLanguages: mã "${code}" không dùng được (vd ja, zh-Hant; vi và en có sẵn trong CMS)`);
      else if (!fs.existsSync(path.join(dir, "core-locales", `${code}.json`))) errors.push(`adminLanguages: thiếu core-locales/${code}.json`);
    }
    contentDeclarations(manifest, errors);
    menuCapabilities(manifest, errors, warnings);
    for (const [name, size] of Object.entries(manifest.imageSizes ?? {}))
      if (!/^[a-z0-9_-]{1,40}$/.test(name) || !(size?.width >= 1 && size.width <= 4000) || !((size.height ?? 0) >= 0 && (size.height ?? 0) <= 4000))
        errors.push(`imageSizes: cỡ "${name}" không hợp lệ (tên a-z 0-9 _ -, width 1–4000, height 0–4000)`);
    for (const name of Object.keys(manifest.pageTemplates ?? {}))
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(name)) errors.push(`pageTemplates: tên template "${name}" không hợp lệ (chữ thường, số, gạch ngang)`);
    if (!manifest.backend && !manifest.admin && !manifest.frontend && !declared) errors.push("Plugin cần ít nhất một phần: backend, admin, frontend hoặc khai báo (collections, settings, postTypes…)");
    for (const [name, c] of Object.entries(manifest.collections ?? {})) {
      if (!/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(name)) errors.push(`collections: tên bảng không hợp lệ: ${name}`);
      const types = ["text", "textarea", "email", "tel", "url", "integer", "number", "boolean", "date", "datetime", "time", "select"];
      for (const f of c.fields ?? []) {
        if (!/^[a-z][a-zA-Z0-9]{0,40}$/.test(f.key ?? "") || ["id", "createdAt", "updatedAt"].includes(f.key)) errors.push(`collections.${name}: tên trường không hợp lệ: ${f.key}`);
        if (!types.includes(f.type ?? "text")) errors.push(`collections.${name}.${f.key}: kiểu "${f.type}" không hợp lệ (${types.join(", ")})`);
        if (f.type === "select" && !f.options?.length) errors.push(`collections.${name}.${f.key}: select cần options`);
      }
      if (!(c.fields ?? []).length) errors.push(`collections.${name}: cần ít nhất một trường`);
    }
    if (declared && !/>=\s*1\.([7-9]|\d\d)/.test(manifest.requires?.cms ?? "")) warnings.push('khai báo trong plugin.json cần CMS ≥ 1.7.0 — nên ghi "requires": { "cms": ">=1.7.0" }');
    // Mô tả cho AI: chỉ AI đọc (website không phụ thuộc) — Store bắt buộc khi nộp, ở đây chỉ nhắc
    const ai = manifest.ai;
    if (ai == null) warnings.push('Thiếu mục "ai" (Store bắt buộc): { "summary": "plugin làm gì", "useWhen": ["khi nào nên dùng"], "avoidWhen": [...], "provides": "..." } + AI.md cho hướng dẫn dài');
    else if (typeof ai !== "object" || Array.isArray(ai)) errors.push('"ai" phải là object { summary, useWhen, avoidWhen, provides, notes, keywords }');
    else {
      const summary = typeof ai.summary === "string" ? ai.summary.trim() : "";
      if (summary.length < 20 || summary.length > 300) warnings.push("ai.summary: nên 20–300 ký tự, nói rõ plugin làm gì (Store bắt buộc)");
      if (!Array.isArray(ai.useWhen) || !ai.useWhen.some((x) => typeof x === "string" && x.trim())) warnings.push("ai.useWhen: cần ít nhất một tình huống nên dùng (Store bắt buộc)");
      for (const k of ["useWhen", "avoidWhen", "keywords"])
        if (ai[k] != null && (!Array.isArray(ai[k]) || ai[k].length > 20 || ai[k].some((x) => typeof x !== "string" || x.length > 200))) errors.push(`ai.${k}: mảng tối đa 20 chuỗi, mỗi chuỗi tối đa 200 ký tự`);
      for (const k of ["provides", "notes"])
        if (ai[k] != null && (typeof ai[k] !== "string" || ai[k].length > 1000)) errors.push(`ai.${k}: chuỗi tối đa 1000 ký tự`);
    }
    const sources = backendSources(manifest);
    if (sources) {
      for (const s of sources) if (!/^(?!\/)(?!.*\.\.)[A-Za-z0-9_\-./*]+\.cs$/.test(s)) errors.push(`backend: đường dẫn mã nguồn không hợp lệ: ${s}`);
      const files = expandSources(dir, sources);
      if (!files.length) errors.push("backend: không thấy file .cs nào");
      for (const f of files) if (!fs.existsSync(path.join(dir, f))) errors.push(`backend: không thấy ${f}`);
      if (!/>=\s*1\.([7-9]|\d\d)/.test(manifest.requires?.cms ?? "")) warnings.push('backend dạng mã nguồn cần CMS ≥ 1.7.0 — nên ghi "requires": { "cms": ">=1.7.0" }');
    } else if (manifest.backend && !/\.dll$/i.test(manifest.backend.assembly ?? "")) errors.push("backend.assembly phải là đường dẫn .dll, vd backend/MyPlugin.dll");
    if (manifest.admin && !/\.js$/i.test(manifest.admin.entry ?? "")) errors.push("admin.entry phải là file .js đã build, vd admin/index.js");
    if (manifest.admin?.loginEntry && !/\.js$/i.test(manifest.admin.loginEntry)) errors.push("admin.loginEntry phải là file .js đã build, vd admin/login.js (nguồn: admin/src/login.tsx)");
    if (manifest.frontend && !/\.(tsx?|jsx?)$/.test(manifest.frontend.entry ?? "")) errors.push("frontend.entry phải là .ts/.tsx/.js/.jsx");
    for (const r of manifest.frontend?.routes ?? [])
      if (typeof r !== "string" || !/^\/[a-z0-9._-]+(\/[a-z0-9._-]+)*$/.test(r) || /^\/(api|_next|admin|uploads|extensions|hubs|feed)(\/|$)|^\/(sitemap\.xml|robots\.txt|favicon\.ico)$/.test(r))
        errors.push(`frontend.routes: đường dẫn "${r}" không hợp lệ hoặc trùng đường dẫn của hệ thống`);
    if (manifest.frontend && !fs.existsSync(path.join(dir, manifest.frontend.entry))) errors.push(`Không thấy ${manifest.frontend.entry}`);
    if (manifest.admin && !fs.existsSync(path.join(dir, "admin", "src")) && !fs.existsSync(path.join(dir, manifest.admin.entry)))
      errors.push("Không thấy admin/src/index.tsx (source) hoặc bundle admin đã build");
    for (const w of checkSources(dir, manifest)) warnings.push(w);
    warnings.push(...singletonScopedDeps(dir, sources));
    if (manifest.frontend) warnings.push(...globalAugmentations(dir, manifest.frontend.entry));
    const legacy = findLegacyCalls(path.join(dir, "admin", "src"));
    if (legacy.length) warnings.push(`__("…") kiểu cũ ở ${legacy.slice(0, 3).join(", ")}${legacy.length > 3 ? ` (+${legacy.length - 3})` : ""} — dùng createT("${manifest.slug}") với locales/*.json`);
    if (manifest.backend && !sources && !(fs.existsSync(path.join(dir, "backend")) && fs.readdirSync(path.join(dir, "backend")).some((f) => f.endsWith(".csproj"))) && !fs.existsSync(path.join(dir, manifest.backend.assembly)))
      errors.push("Không thấy backend/*.csproj hoặc DLL đã build");
  }
  const aiCheck = aiRules(manifest, kind);
  errors.push(...aiCheck.errors);
  warnings.push(...aiCheck.warnings);
  warnings.push(...hardcodedColors(dir));
  // SDK 2.0: entry chính có server-only → Next báo lỗi build, nên chặn ngay khi đóng gói
  errors.push(...clientImportsServerEntry(dir));
  return { kind, manifest, errors, warnings };
}

/**
 * File "use client" import giá trị (không phải `import type`) từ entry chính của theme SDK → kéo phần chạy trên server
 * (next/headers, gọi API) vào bundle trình duyệt. Từ SDK 2.0 entry chính có server-only nên Next báo lỗi build; đổi sang ".../client".
 */
export function clientImportsServerEntry(dir) {
  const out = [];
  for (const file of sourceFiles(dir)) {
    const code = fs.readFileSync(file, "utf8");
    if (!/^\s*(\/\/[^\n]*\n\s*|\/\*[^]*?\*\/\s*)*["']use client["']/.test(code)) continue;
    for (const m of code.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s*from\s*["']@ecomcx\/ecomweb-theme-sdk["']/g)) {
      if (m[1]) continue;
      const values = m[2].split(",").map((x) => x.trim()).filter((x) => x && !x.startsWith("type "));
      if (values.length) out.push(`${path.relative(dir, file)}:${code.slice(0, m.index).split("\n").length}: component client import ${values.join(", ")} từ "@ecomcx/ecomweb-theme-sdk" — đổi sang "@ecomcx/ecomweb-theme-sdk/client" (entry chính chỉ chạy ở server, từ SDK 2.0 Next báo lỗi build)`);
    }
  }
  return out;
}

const LOCALE_FILE = /^[a-z]{2}(-[a-z0-9]{2,8})?\.json$/i;
const KEY = /^[A-Za-z0-9_][\w.-]*$/;
/** Tên biến của thông điệp ICU (kể cả trong plural/select lồng nhau). */
function argsOf(ast, out = new Set()) {
  for (const el of ast) {
    if (typeof el.value === "string" && el.type !== 0 && el.type !== 7) out.add(el.value);
    if (el.options) for (const o of Object.values(el.options)) argsOf(o.value, out);
    if (el.children) argsOf(el.children, out);
  }
  return out;
}

/** locales/{ngôn-ngữ}.json: { "khoa": "thông điệp ICU" } — cú pháp ICU, khoá và biến khớp giữa các ngôn ngữ. */
/** Quyền trong manifest: viết sai → lỗi; quyền toàn phần mà chỉ cần vài domain / thư mục riêng → gợi ý quyền hẹp (CMS ≥ 1.8.0). */
const CSP_DIRECTIVES = ["script-src", "style-src", "img-src", "font-src", "connect-src", "frame-src", "media-src", "worker-src", "form-action"];
// Giữ khớp CspSources (Cms.Packaging): host https/wss cụ thể, được "*." đầu host, cổng, đường dẫn
const CSP_SOURCE = /^(https|wss):\/\/(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*(:(\d{1,5}|\*))?(\/[A-Za-z0-9._~!$&()*+=:@%/-]*)?$/;

/** "csp": nguồn ngoài website cần nạp, vd { "font-src": ["https://fonts.gstatic.com"] } — CMS gộp vào CSP của website. */
function checkCsp(csp, errors) {
  if (csp === undefined) return;
  if (!csp || typeof csp !== "object" || Array.isArray(csp)) { errors.push('"csp" phải có dạng { "script-src": ["https://cdn.example.com"] }'); return; }
  for (const [directive, list] of Object.entries(csp)) {
    if (!CSP_DIRECTIVES.includes(directive)) { errors.push(`csp: chỉ thị "${directive}" không hỗ trợ (dùng: ${CSP_DIRECTIVES.join(", ")})`); continue; }
    if (!Array.isArray(list)) { errors.push(`csp.${directive} phải là mảng nguồn`); continue; }
    for (const src of list)
      if (typeof src !== "string" || src.length > 300 || !CSP_SOURCE.test(src))
        errors.push(`csp.${directive}: nguồn "${src}" không hợp lệ — chỉ nhận host https:// hoặc wss:// cụ thể, vd https://cdn.example.com (không "*", "https:", 'unsafe-…')`);
  }
}

function checkPermissions(perms, errors, warnings) {
  if (perms === undefined) return;
  if (!Array.isArray(perms) || perms.some((p) => typeof p !== "string")) { errors.push('"permissions" phải là mảng chuỗi'); return; }
  const host = /^network:(\*\.)?[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;
  for (const p of perms) {
    const known = ["network", "network:*", "auth:signin", "filesystem", "database:core", "admin:sensitive", "capabilities:grant", "content:unfiltered_html", "ai", "files"].includes(p) || host.test(p) || /^files:\d{1,6}(mb|gb)$/.test(p);
    if (!known) errors.push(`Quyền không hợp lệ: "${p}" — dùng network:<domain>, network:*.<domain>, network:*, auth:signin, files, files:<N>mb, network, filesystem, database:core, admin:sensitive, capabilities:grant, content:unfiltered_html, ai`);
  }
  if (perms.includes("network")) warnings.push('Quyền "network" toàn phần bị bộ quét cảnh báo — nếu chỉ gọi vài domain, khai báo "network:<domain>" và gọi qua ctx.Http (CMS ≥ 1.8.0)');
  if (perms.includes("network:*")) warnings.push('Quyền "network:*" cho plugin gọi mọi địa chỉ công khai qua ctx.Http — nếu chỉ gọi vài nơi cố định, khai báo "network:<domain>" cụ thể thay vì "network:*" (chủ site nhìn thấy quyền này khi cài)');
  if (perms.includes("filesystem")) warnings.push('Quyền "filesystem" toàn phần bị bộ quét cảnh báo — nếu chỉ cần lưu file của plugin, khai báo "files" (hoặc "files:500mb") và dùng ctx.Files (CMS ≥ 1.8.0)');
}

/** Nhãn "%khoá%" trong manifest phải có trong locales/*.json của gói (CMS dịch theo ngôn ngữ người xem, CMS ≥ 1.8.0). */
function checkLabelKeys(manifest, dicts, kind, errors, warnings) {
  const refs = new Set();
  const visit = (v) => {
    if (typeof v === "string") { const m = /^%([A-Za-z][\w.-]*)%$/.exec(v); if (m) refs.add(m[1]); }
    else if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === "object") Object.values(v).forEach(visit);
  };
  visit(manifest);
  if (!refs.size) return;
  const codes = Object.keys(dicts);
  if (!codes.length) { errors.push(`${kind}.json dùng nhãn "%khoá%" nhưng không có locales/*.json`); return; }
  for (const key of refs) if (!codes.some((c) => key in dicts[c])) errors.push(`Nhãn "%${key}%" không có trong locales/*.json`);
  if (!/>=\s*1\.([8-9]|\d\d)/.test(manifest.requires?.cms ?? "")) warnings.push('nhãn "%khoá%" cần CMS ≥ 1.8.0 (bản cũ hiện nguyên chữ) — nên ghi "requires": { "cms": ">=1.8.0" }');
}

function checkLocales(dir, errors, warnings) {
  const localesDir = path.join(dir, "locales");
  if (!fs.existsSync(localesDir)) return {};
  const dicts = {};
  for (const file of fs.readdirSync(localesDir).filter((f) => f.endsWith(".json"))) {
    if (!LOCALE_FILE.test(file)) { errors.push(`locales/${file}: tên file phải là mã ngôn ngữ, vd vi.json, en.json`); continue; }
    const dict = readJson(path.join(localesDir, file));
    if (!dict || typeof dict !== "object" || Array.isArray(dict) || !Object.values(dict).every((v) => typeof v === "string")) {
      errors.push(`locales/${file}: phải là JSON { "khoa": "thông điệp" }`); continue;
    }
    const code = file.slice(0, -5);
    dicts[code] = {};
    for (const [key, msg] of Object.entries(dict)) {
      if (!KEY.test(key)) errors.push(`locales/${file}: khoá "${key}" không hợp lệ (chữ, số, dấu chấm, gạch)`);
      try { dicts[code][key] = [...argsOf(new IntlMessageFormat(msg, code, undefined, { ignoreTag: true }).getAst())].sort().join(","); }
      catch (e) { errors.push(`locales/${file}: "${key}" sai cú pháp ICU (${e.message})`); }
    }
  }
  const codes = Object.keys(dicts);
  const keys = new Set(codes.flatMap((c) => Object.keys(dicts[c])));
  for (const key of keys) {
    const missing = codes.filter((c) => !(key in dicts[c]));
    if (missing.length) warnings.push(`locales: "${key}" thiếu ở ${missing.map((c) => `${c}.json`).join(", ")}`);
    const vars = new Set(codes.filter((c) => key in dicts[c]).map((c) => dicts[c][key]));
    if (vars.size > 1) errors.push(`locales: biến của "${key}" lệch giữa các ngôn ngữ (${codes.filter((c) => key in dicts[c]).map((c) => `${c}: {${dicts[c][key]}}`).join(" · ")})`);
  }
  return dicts;
}

/**
 * API đã đánh dấu bỏ (deprecated) — hợp đồng công khai (docs/public-contract.md của CMS): còn chạy ít nhất tới bản major kế tiếp,
 * `validate` cảnh báo để người viết plugin/theme chuyển trước. Bỏ API nào thì thêm một dòng ở đây (since = bản CMS/SDK bắt đầu cảnh báo).
 */
const DEPRECATIONS = [
  { re: /(?<![\w$.])registerTranslations\(/g, since: "1.4.0", message: "registerTranslations() đã cũ — dùng locales/*.json + createT(slug)" },
];

/** Mã nguồn của gói (bỏ node_modules, thư mục build). */
function sourceFiles(dir) {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name === "dist" || e.name === ".next" || e.name.startsWith(".")) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (/\.(tsx?|jsx?|mjs)$/.test(e.name)) out.push(p);
    }
  })(dir);
  return out;
}

/** Cảnh báo từ mã nguồn: API đã bỏ, tên khối defineBlock không theo dạng "slug/tên" (tên không có "/" dành cho khối lõi). */
/**
 * Mã C# của plugin: AddSingleton cho lớp có constructor nhận IPluginSettings / IPluginDb / DbContext → cảnh báo (không chặn).
 * Các dịch vụ này gắn với từng phiên xử lý yêu cầu (scoped); singleton sống suốt vòng đời ứng dụng nên giữ mãi bản đầu tiên,
 * dữ liệu có thể cũ hoặc lỗi "đã bị dispose". Dùng AddScoped.
 * Giới hạn: so khớp bằng regex trên tên lớp, không phân giải kiểu thật — đổi sang Roslyn nếu có báo nhầm.
 */
export function singletonScopedDeps(dir, sources) {
  let files = sources ? expandSources(dir, sources) : [];
  if (!files.length) {
    const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? (["bin", "obj", "node_modules"].includes(e.name) ? [] : walk(path.join(d, e.name))) : e.name.endsWith(".cs") ? [path.join(d, e.name)] : []) : [];
    files = walk(path.join(dir, "backend")).map((f) => path.relative(dir, f));
  }
  const codes = files.filter((f) => fs.existsSync(path.join(dir, f))).map((f) => [f, fs.readFileSync(path.join(dir, f), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, (m) => m.replace(/[^\n]/g, " "))]);
  const out = [];
  for (const [f, code] of codes) for (const m of code.matchAll(/\bAddSingleton\s*<\s*([\w.]+)(?:\s*,\s*([\w.]+))?\s*>/g)) {
    const impl = (m[2] ?? m[1]).split(".").pop();
    const ctor = new RegExp(`(?<!new\\s)\\b${impl}\\s*\\(([^)]*)\\)`, "g");
    const bad = codes.some(([, c2]) => [...c2.matchAll(ctor)].some((x) => /\b(IPluginSettings|IPluginDb|\w*DbContext)\b/.test(x[1])));
    if (bad) out.push(`${f}:${code.slice(0, m.index).split("\n").length}: AddSingleton<${impl}> nhưng ${impl} nhận IPluginSettings / IPluginDb / DbContext trong constructor — các thứ này gắn với từng yêu cầu (scoped) nên dịch vụ singleton sẽ giữ mãi bản đầu, dữ liệu dễ cũ hoặc bị đóng sớm; dùng AddScoped thay cho AddSingleton`);
  }
  return out;
}

function checkSources(dir, manifest) {
  const warnings = [];
  for (const file of sourceFiles(dir)) {
    const code = fs.readFileSync(file, "utf8");
    const at = (i) => `${path.relative(dir, file)}:${code.slice(0, i).split("\n").length}`;
    for (const d of DEPRECATIONS) for (const m of code.matchAll(d.re)) warnings.push(`${at(m.index)}: ${d.message} (đã cũ từ ${d.since}, bỏ ở bản major kế tiếp)`);
    for (const m of code.matchAll(/defineBlock\(\s*\{[^]*?\bname:\s*["'`]([^"'`]+)["'`]/g))
      if (!m[1].startsWith(`${manifest.slug}/`)) warnings.push(`${at(m.index)}: tên khối "${m[1]}" nên là "${manifest.slug}/${m[1].split("/").pop()}" — tên không có "/" dành cho khối lõi của CMS (vd callout, columns), dễ trùng ở bản sau`);
  }
  return warnings;
}

/**
 * Phần website của mọi plugin được CMS dựng chung thành MỘT app Next.js và chạy một lần tsc. Plugin khai báo kiểu toàn cục
 * (`declare global { interface Window { x } }`, `declare module "…"`) dễ xung đột với plugin khác dùng cùng tên (vd window.turnstile)
 * → cả lượt build thất bại, lỗi hiện ở plugin vừa cập nhật. Chỉ cảnh báo: khai báo tên riêng của plugin thì vô hại.
 */
export function globalAugmentations(dir, entry) {
  const root = path.join(dir, path.dirname(entry ?? "frontend/index.tsx"));
  if (!fs.existsSync(root)) return [];
  const hits = [];
  for (const file of sourceFiles(root)) {
    const code = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, "$1");
    const m = code.match(/\bdeclare\s+(?:global|module)\b/);
    if (m) hits.push(`${path.relative(dir, file)}:${code.slice(0, m.index).split("\n").length}`);
  }
  return hits.length ? [`${hits.slice(0, 3).join(", ")}${hits.length > 3 ? ` (+${hits.length - 3})` : ""}: khai báo kiểu toàn cục (declare global / declare module) trong phần website — plugin khác khai báo cùng tên (vd window.turnstile) sẽ làm hỏng build chung của cả website. Dùng ép kiểu cục bộ: (window as unknown as { x?: T }).x`] : [];
}

function findLegacyCalls(srcDir) {
  const out = [];
  if (!fs.existsSync(srcDir)) return out;
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== "node_modules") walk(p); continue; }
      if (!/\.(tsx?|jsx?)$/.test(e.name)) continue;
      const code = fs.readFileSync(p, "utf8");
      for (const m of code.matchAll(/(?<![\w$.])__\(\s*["'`]/g)) out.push(`${path.relative(path.dirname(srcDir), p)}:${code.slice(0, m.index).split("\n").length}`);
    }
  })(srcDir);
  return out;
}

/** Khai báo nội dung dùng chung cho plugin.json và theme.json (cùng quy tắc với core — Cms.Packaging/Manifests.cs). */
/** "capability" của menu: một quyền, hoặc mảng "có một là đủ" (CMS ≥ 1.60.0; CMS cũ hơn từ chối gói vì mục menu sai). */
function menuCapabilities(manifest, errors, warnings) {
  let lists = false;
  for (const m of Array.isArray(manifest.menus) ? manifest.menus : []) {
    const cap = m?.capability;
    if (cap == null || typeof cap === "string") continue;
    if (!Array.isArray(cap) || !cap.length || cap.some((c) => typeof c !== "string" || !c.trim()))
      errors.push(`menus "${m.id}": capability phải là một tên quyền hoặc mảng tên quyền không rỗng`);
    else lists = true;
  }
  const [, major = 0, minor = 0] = /(?:>=|\^|~|^)\s*(\d+)\.(\d+)/.exec(manifest.requires?.cms?.trim() ?? "") ?? [];
  if (lists && !(major > 1 || (major == 1 && minor >= 60)))
    warnings.push('menus có "capability" dạng mảng cần CMS ≥ 1.60.0 — nên ghi "requires": { "cms": ">=1.60.0" }');
}

function contentDeclarations(manifest, errors, checkNames = false) {
  for (const key of Object.keys(manifest.postMeta ?? {}))
    if (!/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,99}$/.test(key)) errors.push(`postMeta: khoá "${key}" không hợp lệ (chữ, số, _ - . :, tối đa 100 ký tự)`);
  for (const key of Object.keys(manifest.userMeta ?? {}))
    if (!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(key)) errors.push(`userMeta: khoá "${key}" không hợp lệ (chữ, số, _ - . :, tối đa 100 ký tự, không bắt đầu bằng _)`);
  if (checkNames) for (const name of [...Object.keys(manifest.postTypes ?? {}), ...Object.keys(manifest.taxonomies ?? {})])
    if (!/^[a-z][a-z0-9_-]{0,31}$/.test(name)) errors.push(`Tên kiểu nội dung / phân loại "${name}" không hợp lệ (a-z, 0-9, _ -, bắt đầu bằng chữ, tối đa 32 ký tự)`);
}

/**
 * Giới hạn trên hẹp hơn hết major (vd "<1.9.1", "<=1.9.0", "~1.6.0"): core 1.9.2 vẫn cài được (chỉ cảnh báo "chưa kiểm thử",
 * CMS ≥ 1.20.0) nhưng core cũ hơn 1.20.0 sẽ TỪ CHỐI cài. Core không bớt API trong một major → nên để mở tới major kế tiếp.
 */
export function narrowCmsUpperBound(range) {
  const parts = String(range).trim().split(/\s+/);
  const min = parts.map((p) => /^(?:>=|\^|~)?v?(\d+)\.(\d+)/.exec(p)).find(Boolean);
  const major = min ? Number(min[1]) : null;
  const narrow = parts.some((p) => {
    const m = /^(<=?|~)v?(\d+)(?:\.(\d+))?(?:\.(\d+))?/.exec(p);
    if (!m) return false;
    if (m[1] === "~") return true;
    const [maj, minor, patch] = [Number(m[2]), Number(m[3] ?? 0), Number(m[4] ?? 0)];
    return m[1] === "<=" || minor !== 0 || patch !== 0 || (major !== null && maj === major);
  });
  if (!narrow) return null;
  const suggest = major !== null && min ? `">=${min[1]}.${min[2]}.0 <${major + 1}.0.0"` : '">=1.0.0 <2.0.0"';
  return `requires.cms "${range}" chặn trước các bản core sau này dù vẫn tương thích (trong một major core chỉ thêm API, không bớt) — nên dùng ${suggest}`;
}

/**
 * SEO: mỗi template khối (ghép cả phần dùng chung) nên có đúng một H1 — tiêu đề bài (postTitle), tiêu đề trang lưu trữ (queryTitle)
 * hoặc khối tiêu đề cấp 1. Header có tên website là H1 làm mọi trang thành hai H1.
 */
export function seoStructure(dir) {
  const out = [];
  const read = (folder, name) => { try { const j = JSON.parse(fs.readFileSync(path.join(dir, folder, `${name}.json`), "utf8")); return j.blocks?.find((b) => b.type === "richtext")?.data ?? (j.type === "doc" ? j : null); } catch { return null; } };
  const h1s = (node, seen = new Set(), inLoop = false) => {
    if (!node || typeof node !== "object") return 0;
    let n = 0;
    const lvl = node.attrs?.level;
    if (!inLoop && ((node.type === "postTitle" || node.type === "queryTitle") && (lvl ?? 1) === 1)) n++;
    if (node.type === "heading" && lvl === 1) n++;
    if (node.type === "siteTitle" && lvl === 1) n++;
    if (node.type === "templatePart" && node.attrs?.slug && !seen.has(node.attrs.slug)) { seen.add(node.attrs.slug); n += h1s(read("parts", node.attrs.slug), seen, inLoop); }
    const loop = inLoop || node.type === "postTemplate";
    for (const c of node.content ?? []) n += h1s(c, seen, loop);
    return n;
  };
  const tdir = path.join(dir, "templates");
  if (!fs.existsSync(tdir)) return out;
  for (const f of fs.readdirSync(tdir).filter((x) => x.endsWith(".json"))) {
    const name = f.replace(/\.json$/, "");
    const n = h1s(read("templates", name));
    if (n === 0) out.push(`SEO: templates/${f} không có thẻ H1 — thêm "Tiêu đề bài" (postTitle) hoặc "Tiêu đề trang lưu trữ" (queryTitle)`);
    else if (n > 1) out.push(`SEO: templates/${f} có ${n} thẻ H1 (tính cả header / footer) — mỗi trang chỉ nên có một H1`);
  }
  return out;
}


/** Token v1 (content/docs/tokens.md): màu theo vai trò + phông mà theme nên điền để trang dựng bằng khối không mất màu khi đổi theme. */
export const REQUIRED_THEME_TOKENS = { colors: ["primary", "accent", "text", "background", "surface", "muted", "border"], fonts: ["body", "heading"] };

const cssFiles = (dir) => {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (["node_modules", "dist", ".next"].includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith(".css")) out.push(p);
  } };
  walk(dir);
  return out;
};

/** Theme thiếu token bắt buộc — có trong theme.json › styles hoặc CSS của theme đặt --ecx-color-<tên> / --ecx-font-family-<tên>. Chỉ cảnh báo. */
export function themeTokens(dir, manifest) {
  // Theme con (theme.json "parent") thừa hưởng token của theme cha: gộp styles + CSS của cả chuỗi cha
  const chain = [{ dir, manifest }];
  for (let cur = manifest, guard = 0; cur?.parent && guard++ < 5;) {
    const pdir = path.join(dir, "..", cur.parent);
    // Giới hạn: chỉ tìm theme cha nằm cạnh (cùng thư mục themes/); cha là theme lõi của CMS (default, ecomweb-builder…) không có ở đây → coi như đủ token
    if (!fs.existsSync(path.join(pdir, "theme.json"))) return [];
    cur = JSON.parse(fs.readFileSync(path.join(pdir, "theme.json"), "utf8"));
    chain.push({ dir: pdir, manifest: cur });
  }
  const css = chain.flatMap((t) => cssFiles(t.dir)).map((f) => fs.readFileSync(f, "utf8")).join("\n");
  const missing = [];
  for (const [group, names] of Object.entries(REQUIRED_THEME_TOKENS))
    for (const n of names) {
      const v = group === "colors" ? `--ecx-color-${n}:` : `--ecx-font-family-${n}:`;
      if (chain.every((t) => t.manifest.styles?.[group]?.[n] == null) && !css.includes(v)) missing.push(`${group}.${n}`);
    }
  return missing.length ? [`token: theme chưa điền ${missing.join(", ")} (theme.json › styles hoặc biến CSS) — khối dựng bằng tên màu / phông sẽ lấy mặc định của core khi đổi sang theme này`] : [];
}

/** Mã màu hex cố định trong CSS (ngoài :root và giá trị dự phòng của var()) — nên dùng var(--ecx-…) để theo theme / Thiết kế. Chỉ cảnh báo. */
export function hardcodedColors(dir) {
  const hits = [];
  for (const f of cssFiles(dir)) {
    let css = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/:root\s*\{[^}]*\}/g, "");
    for (let prev = ""; prev !== css;) { prev = css; css = css.replace(/var\([^()]*\)/g, ""); }
    const n = (css.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).length;
    if (n) hits.push(`${path.relative(dir, f)} (${n})`);
  }
  return hits.length ? [`màu cố định: ${hits.slice(0, 5).join(", ")}${hits.length > 5 ? ` (+${hits.length - 5} file)` : ""} — nên dùng var(--ecx-color-…) (xem token v1 của core)`] : [];
}
