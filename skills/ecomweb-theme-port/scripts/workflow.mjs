import path from "node:path";
import fs from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readJson } from "./lib.mjs";

export const scripts = path.dirname(fileURLToPath(import.meta.url));
export const adapters = readJson(path.join(scripts, "adapters.json"));
export const portable = (value) => typeof value === "string" && !!value &&
  !value.includes("\\") && !path.isAbsolute(value) && !value.split("/").some((part) => ["", ".", ".."].includes(part));
export const list = (v) => Array.isArray(v) ? v : [];
export const acfKey = (block) => block.acf?.key ?? (block.data?.startsWith("acf:") ? block.data.slice(4) : null);
export const menuBindings = (block) => [...new Set([
  ...(block.data?.startsWith("menu:") ? [block.data.slice(5)] : []),
  ...list(block.menus).map((menu) => menu.data.slice(5))
])];
export const manifestBlocks = (manifest) => [...list(manifest.layout), ...list(manifest.pages).flatMap((page) => list(page?.blocks))];
export const quote = (v) => "'" + String(v).replaceAll("'", "'\\''") + "'";

export function urlOf(value) {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url : null;
  } catch { return null; }
}

export async function run(script, ...args) {
  return await new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(scripts, script), ...args], { stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => { output = (output + data).slice(-12000); });
    const timer = setTimeout(() => child.kill("SIGKILL"), 240000);
    child.on("error", (e) => { clearTimeout(timer); resolve({ code: 2, output: e.message }); });
    child.on("close", (code) => { clearTimeout(timer); resolve({ code: code ?? 2, output }); });
  });
}

export function load(file, errors) {
  try { return readJson(file); }
  catch (e) {
    errors.push(e.code === "ENOENT" ? `thiếu ${path.basename(file)}` : `${path.basename(file)}: ${e.message}`);
    return null;
  }
}

export function checkDecisions(manifest, decisions) {
  if (!decisions) return ["thiếu port/decisions.json"];
  const errors = [];
  if (!["locked", "editable"].includes(decisions.homepage)) errors.push("homepage phải là locked hoặc editable");
  if (!Number.isFinite(Date.parse(decisions.confirmedAt)) || typeof decisions.confirmedAt !== "string") errors.push("thiếu confirmedAt của câu trả lời");
  // Mỗi trang có biến thể phải có lựa chọn của người dùng (khoá = ID trang): URL trang đang port (giữ) hoặc URL biến thể (chạy lại inspect với --variant).
  for (const page of list(manifest?.pages)) {
    const options = list(manifest?.variants).filter((variant) => variant.of === page.id);
    const stored = decisions.variants?.[page.id];
    // Đã chọn biến thể nhưng lượt inspect mới không chụp nó (bị giới hạn, lỗi): không được bỏ qua lặng lẽ.
    if (!options.length && typeof stored === "string" && stored !== page.url) { errors.push(`trang ${page.id}: biến thể đã chọn ${stored} chưa được chụp`); continue; }
    if (!options.length) continue;
    const chosen = decisions.variants?.[page.id];
    if (typeof chosen !== "string") errors.push(`chưa chọn biến thể cho trang ${page.id}: ${[page.url, ...options.map((v) => v.url)].join(" | ")}`);
    else if (options.some((variant) => variant.url === chosen)) errors.push(`trang ${page.id}: đã chọn ${chosen}, chạy lại inspect với --refresh --variant ${chosen}`);
    else if (chosen !== page.url) errors.push(`trang ${page.id}: biến thể ${chosen} không có trong manifest`);
  }
  // Lựa chọn biến thể cho trang không còn trong manifest (bị giới hạn/đổi ID ở lượt inspect mới) không được bỏ qua.
  const pageIdSet = new Set(list(manifest?.pages).map((page) => page?.id));
  for (const id of Object.keys(decisions.variants ?? {})) if (!pageIdSet.has(id)) errors.push(`decisions.variants có trang ${id} không còn trong manifest: chạy lại inspect (tăng --max-pages) hoặc xoá lựa chọn đó`);
  // Phạm vi (URL bị giới hạn, gom làm mẫu, bỏ vì trùng route) phải được người dùng xác nhận.
  const scopeCount = ["limited", "samples", "skipped"].reduce((sum, key) => sum + list(manifest?.[key]).length, 0);
  if (scopeCount && decisions.scopeReviewed !== true) errors.push(`chưa xác nhận phạm vi: ${scopeCount} URL bị giới hạn/gom/bỏ (ghi "scopeReviewed": true sau khi người dùng đồng ý)`);
  for (const feature of list(manifest?.features)) {
    const choice = Object.hasOwn(decisions.features ?? {}, feature.id) ? decisions.features[feature.id] : null;
    if (!choice || !["install", "theme-only", "drop", "new-plugin"].includes(choice.action) ||
        typeof choice.at !== "string" || !Number.isFinite(Date.parse(choice.at))) {
      errors.push(`chưa có quyết định hợp lệ cho ${feature.id}`);
    } else if (choice.action === "install" && (typeof choice.plugin !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(choice.plugin))) {
      errors.push(`${feature.id}: install cần slug plugin`);
    } else if (choice.action === "install" && choice.plugin === feature.plugin && ["khong-co", "chua-co"].includes(feature.status)) {
      errors.push(`${feature.id}: plugin đề xuất chưa có chức năng này`);
    } else if (feature.id === "custom-fields" && manifestBlocks(manifest).some(acfKey) &&
        (choice.action !== "install" || choice.plugin !== "ecomcx-custom-fields")) {
      errors.push("các khối ACF cần ecomcx-custom-fields. Nếu người dùng từ chối, sửa lại phạm vi trước khi port");
    }
  }
  return errors;
}

export function checkManifest(manifest) {
  if (manifest?.version !== 3 || !manifest.source || !urlOf(manifest.source.url) ||
      !Array.isArray(manifest.features) || !list(manifest.pages).length) return ["manifest phải có version 3, nguồn, tính năng và trang"];
  const errors = [];
  const ids = new Set(), routes = new Set(), pageIds = new Set(), featureIds = new Set();
  if (!Array.isArray(manifest.pending) || manifest.pending.length) errors.push("crawl còn URL chưa xử lý hoặc chưa ghi phạm vi crawl");
  for (const f of manifest.features) {
    if (!f?.id || featureIds.has(f.id)) errors.push(`tính năng thiếu hoặc trùng ID: ${f?.id}`);
    featureIds.add(f?.id);
  }
  const urls = new Set();
  const inspectBlocks = (blocks, owner) => {
    for (const b of list(blocks)) {
      if (!b?.id || !/^[\w-]+$/.test(b.id) || ids.has(b.id) || !b.kind || !b.selector || !portable(b.target) ||
          !/\.tsx$/.test(b.target) || !/^(acf:[a-z0-9_]+|menu:[\w-]+|plugin:[\w-]+:.+|terms:[a-z0-9_]+|posts|data|static)$/.test(b.data) ||
          !Array.isArray(b.behaviors) || b.behaviors.some((item) => !item?.library) ||
          (b.feature && !featureIds.has(b.feature)) ||
          (b.sourcePluginData !== undefined && !/^plugin:[\w-]+:.+$/.test(b.sourcePluginData)) ||
          (b.acf?.key && !/^[a-z0-9_]+$/.test(b.acf.key)) ||
          (b.acf?.key && b.data.startsWith("acf:") && b.acf.key !== b.data.slice(4)) ||
          (b.menus !== undefined && (!Array.isArray(b.menus) || b.menus.some((menu) =>
            !/^menu:[\w-]+$/.test(menu?.data) || !menu.selector || !Array.isArray(menu.items))))) {
        errors.push(`${owner}: khối không hợp lệ hoặc trùng ID: ${b?.id}`);
      }
      ids.add(b?.id);
    }
  };
  if (manifest.layout !== undefined) {
    const kinds = new Set();
    if (!Array.isArray(manifest.layout)) errors.push("layout phải là danh sách khối dùng chung");
    for (const block of list(manifest.layout)) {
      if (!["header", "footer"].includes(block?.kind) || kinds.has(block.kind) || block.entry !== "layout.tsx" ||
          !list(manifest.pages).some((page) => page?.snapshot === block.snapshot)) errors.push(`khối layout không hợp lệ: ${block?.id}`);
      kinds.add(block?.kind);
    }
    inspectBlocks(manifest.layout, "layout");
  }
  for (const page of manifest.pages) {
    if (!page || !portable(page.id) || page.id.includes("/") || pageIds.has(page.id) || !urlOf(page.url) || urls.has(page.url) ||
        !portable(page.template) || !/^templates\/[^/]+\.tsx$/.test(page.template) ||
        !portable(page.snapshot) || !page.snapshot.startsWith("orig/") ||
        !/^\/(?!\/)[^#\\\s]*$/.test(page.route ?? "") || routes.has(page.route)) {
      errors.push(`trang không hợp lệ hoặc trùng: ${page?.id}`);
    }
    if (!page) continue;
    pageIds.add(page.id);
    routes.add(page.route);
    urls.add(page.url);
    if (!Array.isArray(page.blocks) || !page.blocks.length && !list(manifest.layout).length) errors.push(`${page.id}: thiếu khối`);
    inspectBlocks(page.blocks, page.id);
  }
  if (manifest.variants !== undefined && !Array.isArray(manifest.variants)) errors.push("variants phải là danh sách");
  for (const variant of list(manifest.variants)) {
    if (!urlOf(variant?.url) || !list(manifest.pages).some((page) => page?.id === variant.of && page.template === variant.template &&
        String(variant.route ?? "").split("?")[0] === page.route)) {
      errors.push(`biến thể không gắn với trang đã port: ${variant?.url}`);
    }
  }
  if (!featureIds.has("custom-fields") && manifestBlocks(manifest).some((block) => block && acfKey(block))) {
    errors.push("manifest có khối ACF nhưng chưa khai tính năng custom-fields");
  }
  return errors;
}

export function assertFile(root, relative) {
  if (!portable(relative)) return false;
  try {
    const file = fs.realpathSync(path.join(root, relative));
    return file.startsWith(fs.realpathSync(root) + path.sep) && fs.statSync(file).isFile();
  } catch { return false; }
}

// Giữ nguồn inspect để chạy Confirm lại với lựa chọn khác mà không mang theo shortcode của plugin cũ.
export function applyDecisions(manifest, decisions) {
  for (const block of manifestBlocks(manifest)) {
    const choice = decisions?.features?.[block.feature];
    const source = block.sourcePluginData ?? block.data;
    if (!choice || !source.startsWith("plugin:")) continue;
    const [, slug] = /^plugin:([^:]+):/.exec(source);
    block.data = source;
    if (choice.action === "theme-only") {
      block.data = block.kind === "products" ? "posts" :
        ["filter", "product-detail"].includes(block.kind) ? "data" :
        block.acf?.key ? `acf:${block.acf.key}` : "static";
    } else if (["install", "new-plugin"].includes(choice.action) && choice.plugin && choice.plugin !== slug) {
      block.data = `plugin:${choice.plugin}:API của plugin đã chọn`;
    }
    if (block.data !== source) block.sourcePluginData = source;
  }
  return manifest;
}
