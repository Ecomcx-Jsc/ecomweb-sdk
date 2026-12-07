#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { args, die, writeJson } from "./lib.mjs";
import { acfKey, adapters, applyDecisions, assertFile, checkDecisions, checkManifest, list, load, manifestBlocks, menuBindings, urlOf } from "./workflow.mjs";
import { hasMarker, hasRealAdapter, lintSources, menuLocations, renderGraph, scanBlock, sourceFiles, usesPlugin } from "./verify-source.mjs";
import { verifyAcf } from "./verify-acf.mjs";
import { verifyLive } from "./verify-live.mjs";

const a = args();
if (!a._[0]) die("cách dùng: node verify.mjs <theme> [--out <verify.json>] [--cms <url> --site <url>] [--scope port] [--block <id>]");
if (Object.keys(a).some((key) => !["_", "out", "cms", "site", "scope", "cms-test", "block"].includes(key))) die("tham số không hợp lệ. Ngưỡng verify được cố định trong script.");
if (a.scope !== undefined && a.scope !== "port") die("--scope chỉ nhận port");
const root = path.resolve(a._[0]), port = path.join(root, "port");
if (!fs.statSync(root, { throwIfNoEntry: false })?.isDirectory()) die("thư mục theme không tồn tại");
// --block <id>: chỉ chấm một khối (file, nối, dấu, ACF, nguồn dữ liệu, adapter, lint trong file của khối) để làm–kiểm–sửa từng khối.
const only = typeof a.block === "string" ? a.block : null;
if (a.block !== undefined && !/^[\w-]+$/.test(only ?? "")) die("--block cần ID khối trong manifest");
const report = path.resolve(typeof a.out === "string" ? a.out : only ? path.join(port, "checks", `${only}.json`) : path.join(port, "verify.json"));
const checks = [], warnings = [];
const add = (id, status, detail) => checks.push({ id, status, detail: list(detail).length ? detail : typeof detail === "string" ? [detail] : [] });
const result = (id, errors, passDetail) => add(id, errors.length ? "loi" : "dat", errors.length ? errors : passDetail);
const data = (file) => {
  const errors = [];
  const value = load(path.join(root, file), errors);
  return { value, errors };
};

const { value: manifest, errors: manifestLoad } = data("port/manifest.json");
const manifestErrors = manifestLoad.length ? manifestLoad : checkManifest(manifest);
result("manifest", manifestErrors);
const pages = manifestErrors.length ? [] : manifest.pages;
const { value: decisions, errors: decisionLoad } = data("port/decisions.json");
if (pages.length && decisions && !checkDecisions(manifest, decisions).length) applyDecisions(manifest, decisions);
const blocks = pages.length ? manifestBlocks(manifest) : [];
const target = only ? blocks.find((block) => block.id === only) : null;
if (only && !target && !manifestErrors.length) die(`không có khối ${only} trong manifest (xem port/BRIEF.md)`);
const targetPage = target && pages.find((page) => page.blocks.includes(target));
const targetEntry = target?.entry ?? targetPage?.template;
const activeBlocks = target ? [target] : blocks;
const locationsToCheck = new Set(activeBlocks.flatMap(menuBindings));
const featuresToCheck = new Set([target?.feature, ...(target && acfKey(target) ? ["custom-fields"] : [])]);
if (decisionLoad.length) result("quyet-dinh", decisionLoad);
else if (!pages.length) {
  const problems = checkDecisions({ features: [] }, decisions);
  if (problems.length) result("quyet-dinh", problems);
  else add("quyet-dinh", "chua-kiem", "Thiếu manifest hợp lệ để đối chiếu tính năng");
} else if (target) {
  result("quyet-dinh", checkDecisions({
    ...manifest, features: manifest.features.filter((feature) => featuresToCheck.has(feature.id))
  }, decisions));
} else result("quyet-dinh", checkDecisions(manifest, decisions));
result("features", assertFile(root, "port/FEATURES.md") ? [] : ["thiếu port/FEATURES.md"]);

const theme = data("theme.json");
const files = sourceFiles(root);
const pkg = data("package.json").value;
const entries = ["layout.tsx", ...[...files.keys()].filter((f) => /^templates\/[^/]+\.tsx$/.test(f))];
const graph = renderGraph(files, entries);
const live = new Set(graph.keys());
result("theme", [...theme.errors, ...(target ? [targetEntry] : ["layout.tsx", "templates/index.tsx"]).filter((file) => !assertFile(root, file)).map((file) => `thiếu ${file}`)]);
const foundLocations = new Set([...graph.values()].flatMap(menuLocations));
const declared = Object.keys(theme.value?.menuLocations ?? {});
const goodMenu = new Set(declared.filter((location) => foundLocations.has(location)));
const menuErrors = declared.filter((location) => (!target || locationsToCheck.has(location)) && !goodMenu.has(location)).map((location) => `${location}: thiếu render các mục từ getMenu()/Menu đi tới được từ layout.tsx hoặc template`);
for (const location of locationsToCheck) {
  if (!declared.includes(location)) menuErrors.push(`${location}: chưa khai trong theme.json › menuLocations`);
}
if (theme.value || target && locationsToCheck.size === 0) result("menu-cms", menuErrors);
else add("menu-cms", "chua-kiem", "Thiếu theme.json hợp lệ");

const hostnames = [...new Set([...list(manifest?.source?.hosts), ...(manifest?.source?.directory ? [] : [urlOf(manifest?.source?.url)?.hostname])].filter((host) => typeof host === "string" && host.length > 0))];
const lintFiles = target ? new Map([...files].filter(([file]) => file === target.target || file === targetEntry)) : files;
const lint = lintSources(lintFiles, live, hostnames);
for (const id of ["menu-go-cung", "url-loopback", "url-long", "url-httrack", "url-wordpress", "url-host-nguon", "dau-vet-wordpress", "id-go-cung", "duong-dan-ban-hang", "localstorage-ban-hang"]) {
  if (id === "url-host-nguon" && !hostnames.length && !manifest?.source?.directory) add(id, "chua-kiem", "Thiếu host nguồn");
  else result(id, lint.get(id) ?? []);
}
const handmade = lint.get("carousel-tu-che") ?? [];
if (!pages.length && handmade.length) warnings.push({ id: "carousel-tu-che", detail: handmade });
const behaviorErrors = [];
if (!pages.length) add("hanh-vi-kit", "chua-kiem", "Thiếu manifest hợp lệ để đối chiếu carousel với thư viện nguồn");
else behaviorErrors.push(...handmade);

const requiresAcf = target ? Boolean(acfKey(target)) : Boolean(theme.value?.requires?.plugins?.["ecomcx-custom-fields"]) || blocks.some(acfKey);
const acf = target && !requiresAcf ? { errors: [], warnings: [], fields: new Map() } :
  verifyAcf(root, files, requiresAcf, target ? { key: acfKey(target), page: target.acf?.page } : null);
result("acf-schema", acf.errors);
if (acf.warnings.length) warnings.push({ id: "acf-khong-dung", detail: acf.warnings });

const pageErrors = [], blockErrors = [], acfErrors = [], dataErrors = [];
const validEntries = new Map(entries.map((file) => [file, renderGraph(files, [file])]));
const featureById = new Map(list(manifest?.features).map((f) => [f?.id, f]));
const installed = theme.value?.requires?.plugins ?? {};
const suggested = theme.value?.suggests?.plugins ?? {};
for (const feature of featureById.values()) {
  if (target && !featuresToCheck.has(feature?.id)) continue;
  const choice = decisions?.features?.[feature?.id];
  if (choice?.action === "install" && !installed[choice.plugin] && !suggested[choice.plugin]) dataErrors.push(`${feature.id}: theme.json thiếu plugin đã chọn ${choice.plugin}`);
  if (choice?.action === "new-plugin" && (!choice.plugin || !installed[choice.plugin] && !suggested[choice.plugin])) dataErrors.push(`${feature.id}: chờ triển khai plugin mới đã chọn`);
}
for (const page of target ? (targetPage ? [targetPage] : []) : pages) if (!assertFile(root, page.template)) pageErrors.push(`${page.id}: thiếu ${page.template}`);
for (const page of [...pages, { id: "layout", blocks: pages.length ? list(manifest.layout) : [] }]) {
  for (const b of page.blocks) {
    if (target && target !== b) continue;
    const unit = files.get(b.target);
    const choice = decisions?.features?.[b.feature];
    if (choice?.action === "drop") {
      if (unit && validEntries.get(b.entry ?? page.template)?.has(b.target)) blockErrors.push(`${page.id}/${b.id}: khối đã chọn bỏ còn render`);
      continue;
    }
    if (!b.behaviors.every((item) => adapters[item.library])) {
      for (const item of b.behaviors.filter((entry) => !adapters[entry.library])) behaviorErrors.push(`${b.id}: ${item.library} unsupported, dừng và báo người dùng`);
    }
    if (!assertFile(root, b.target) || !unit) { blockErrors.push(`${page.id}/${b.id}: thiếu ${b.target}`); continue; }
    const entry = b.entry ?? page.template;
    const component = validEntries.get(entry)?.get(b.target);
    if (![page.template, "layout.tsx"].includes(entry) || !component) blockErrors.push(`${b.id}: ${b.target} chưa được nối từ ${entry}`);
    if (!hasMarker(component, b.id)) blockErrors.push(`${b.id}: thiếu data-port-block trên markup có nội dung render trong ${b.target}`);
    for (const item of b.behaviors) {
      if (adapters[item.library] && !hasRealAdapter(root, files, unit, adapters[item.library], pkg)) {
        const adapter = adapters[item.library];
        const source = adapter.kit ?? `${adapter.package}@${adapter.version}`;
        behaviorErrors.push(`${b.id}: thiếu ${adapter.component} từ ${source} trong ${b.target}`);
      }
    }
    const scan = scanBlock(files, unit, b);
    const key = acfKey(b);
    if (key) {
      const definitions = acf.fields.get(key) ?? [];
      if (!definitions.some(({ group, field }) => group.active !== false && (!b.acf?.type || b.acf.type === field.type) &&
          (!b.acf?.page || b.acf.page === group.rules?.optionsPage))) acfErrors.push(`${b.id}: acf.json thiếu trường đang bật ${key}, đúng kiểu và trang cài đặt`);
      if (!scan.dynamic) acfErrors.push(`${b.id}: ${b.target} chưa đọc ${key}`);
      if (scan.hard.length) acfErrors.push(`${b.id}: chữ/ảnh gõ cứng · ${scan.hard.slice(0, 5).join(" | ")}`);
      for (const field of list(b.acf?.fields)) {
        if (!definitions.some(({ field: parent }) => list(parent.sub_fields).some((definition) => definition.key === field.key &&
            definition.type === field.type && Object.hasOwn(definition, "defaultValue")) && Object.hasOwn(parent.defaultValue ?? {}, field.key))) {
          acfErrors.push(`${b.id}: ${field.key} thiếu đúng type và defaultValue trong acf.json`);
        }
      }
    }
    const locations = new Set(scan.scoped.flatMap(menuLocations));
    for (const location of menuBindings(b)) if (!locations.has(location)) dataErrors.push(`${b.id}: thiếu menu CMS ${location} trong khối`);
    if (b.data === "posts" && !scan.scoped.some(({ text }) => /\b(?:data\.posts|getPosts|getPost|queryPosts|getTerms|getWidgets|WidgetArea|SearchForm)\b/.test(text))) dataErrors.push(`${b.id}: thiếu kết nối bài viết CMS`);
    // Bỏ comment trước khi tìm từ khoá kết nối CMS: comment chứa "getTerms" không phải kết nối.
    const code = scan.scoped.map(({ text }) => text.replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/[^\n]*/g, "$1"));
    const hardData = list(b.dataSample).filter((sample) => code.some((text) => text.includes(sample)));
    if (hardData.length) dataErrors.push(`${b.id}: chữ sinh từ dữ liệu bị gõ cứng · ${hardData.slice(0, 3).join(" | ")}`);
    if (b.data.startsWith("terms:")) {
      const taxonomy = b.data.slice(6);
      if (!code.some((text) => /\b(?:getTerms|queryTerms|TermLinks)\b/.test(text) && text.includes(taxonomy))) dataErrors.push(`${b.id}: thiếu getTerms/queryTerms cho taxonomy ${taxonomy}`);
    }
    if (b.data === "data" && !code.some((text) => /\b(?:data(?:\?\.|\.)|props\.data|Pagination|getPosts|queryPosts|getTerms|getPaths|getUrls)/.test(text))) {
      dataErrors.push(`${b.id}: khối ${b.kind} phải lấy từ dữ liệu trang (data, Pagination, plugin), không gõ cứng`);
    }
    if (b.data.startsWith("plugin:")) {
      const [, slug, integration] = /^plugin:([^:]+):(.*)$/s.exec(b.data);
      if (!choice || choice.action === "theme-only" || choice.plugin !== slug || !usesPlugin(scan.scoped, slug, integration)) {
        dataErrors.push(`${b.id}: chưa nối plugin đã chọn hoặc manifest chưa được cập nhật theo quyết định theme-only`);
      }
    }
  }
}
if (pages.length) {
  result("do-phu-trang", pageErrors);
  result("do-phu-khoi", blockErrors);
  result("acf-khoi", acfErrors);
  result("nguon-du-lieu-khoi", dataErrors);
  result("hanh-vi-kit", behaviorErrors);
  const home = pages.find((p) => p.route === "/");
  if (!only && decisions?.homepage === "editable" && home) {
    const components = validEntries.get(home.template) ?? new Map();
    const editable = [...components.values()].some(({ nodes }) => nodes.some((node) => /^(?:<EditableRegion\b[^>]*name=["'](?:home|front-page)|<PostContent\b)/.test(node.getText())));
    result("trang-chu", editable ? [] : ["Chọn trang chủ editable nhưng template chưa render PostContent hoặc EditableRegion của trang chủ"]);
  }
} else {
  for (const id of ["do-phu-trang", "do-phu-khoi", "acf-khoi", "nguon-du-lieu-khoi"]) add(id, "chua-kiem", "Thiếu manifest hợp lệ");
}

if (a.scope !== "port" && !only) {
  const cms = urlOf(a.cms), site = urlOf(a.site);
  if (cms && site && pages.length) await verifyLive({ cms, site, port, manifest, decisions, acf, add, root, mutate: a["cms-test"] === true, output: path.dirname(report) });
  else for (const id of ["plugin-cms", "menu-dong", "acf-dong", "hinh-anh", "khoi-render", "chuyen-dong"])
    add(id, "chua-kiem", cms && site ? "Thiếu manifest hợp lệ" : "Cần cả --cms và --site để chạy phép đo");
}

if (only) warnings.length = 0;
const totals = Object.fromEntries(["dat", "loi", "chua-kiem"].map((s) => [s, checks.filter((c) => c.status === s).length]));
const status = totals.loi ? "loi" : totals["chua-kiem"] ? "chua-kiem" : "dat";
const exitCode = status === "dat" ? 0 : status === "loi" ? 1 : 2;
writeJson(report, { version: 3, theme: root, scope: a.scope ?? "verify", status, exitCode, totals, checks, warnings });
for (const check of checks.filter((item) => item.status !== "dat")) {
  console.log(`${check.status === "loi" ? "LỖI" : "CHƯA KIỂM"} ${check.id}`);
  for (const detail of check.detail.slice(0, 3)) console.log(`  ${detail}`);
  if (check.detail.length > 3) console.log(`  … còn ${check.detail.length - 3} mục trong JSON`);
}
for (const warning of warnings) {
  console.log(`CẢNH BÁO ${warning.id} · ${warning.detail.length} mục · ${warning.detail.slice(0, 2).join(" | ")}`);
}
process.exitCode = exitCode;
console.log(`Báo cáo ${report}`);
console.log(`${status === "dat" ? "ĐẠT" : "CHƯA ĐẠT"} ${only ? "block " + only : a.scope ?? "verify"} · ${totals.dat} đạt · ${totals.loi} lỗi · ${totals["chua-kiem"]} chưa kiểm · ${warnings.length} cảnh báo · mã thoát ${process.exitCode}`);
