#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { args, die, mkdir, readJson, WIDTHS, writeJson } from "./lib.mjs";
import { adapters, checkManifest, run, scripts, urlOf } from "./workflow.mjs";
import { serve } from "./serve.mjs";
import { canonical, captureAssets, digest, enrichBehaviors, mirrorUrls, sitePath, slug } from "./inspect-source.mjs";

const allowedFile = /\.(?:html?|php|aspx?)$/i;
const repeatable = /^(?:single-|taxonomy-|category$|tag$|author$|404$)/;
const classifier = (pathname, meta, home, id) => {
  const parts = pathname.split("/").filter(Boolean);
  const classes = meta.body?.class ?? "";
  if (home) return ["/", "front-page"];
  if (/\bsingle-product\b/.test(classes) || /^(product|products)$/.test(parts[0]) && parts.length > 1) return [pathname, "single-product"];
  if (/post-type-archive-product/.test(classes) || /^(shop|products|collections)$/.test(parts.join("/"))) return [pathname, "archive-product"];
  if (/\bsingle-post\b/.test(classes)) return [pathname, "single-post"];
  // Mọi taxonomy, kể cả thuộc tính WooCommerce (tax-pa_brands, tax-pa_capacity): một template cho cả loại.
  if (/\btax-[\w-]+/.test(classes)) return [pathname, `taxonomy-${classes.match(/\btax-([\w-]+)/)[1]}`];
  if (/\bcategory\b/.test(classes)) return [pathname, "category"];
  if (/\btag\b/.test(classes)) return [pathname, "tag"];
  if (/\berror404\b/.test(classes)) return [pathname, "404"];
  if (pathname === "/blog/") return [pathname, "home"];
  if (/\bsearch(?:-results)?\b/.test(classes)) return [pathname, "search"];
  return [pathname, `page-${(parts.at(-1) ?? id).replace(/[^a-z0-9_-]/gi, "-")}`];
};

const featureMap = readJson(path.join(scripts, "feature-map.json"));
const blockLabels = {
  about: "Giới thiệu", banner: "Banner", benefits: "Quyền lợi", categories: "Danh mục",
  content: "Nội dung", footer: "Chân trang", form: "Biểu mẫu", gallery: "Bộ ảnh", header: "Đầu trang",
  hero: "Banner chính", instagram: "Instagram", newsletter: "Đăng ký nhận tin", posts: "Bài viết",
  products: "Sản phẩm", "running-line": "Dải chữ chạy", testimonials: "Cảm nhận khách hàng"
};
// Khối lấy nội dung từ dữ liệu của trang (tiêu đề, breadcrumb, phân trang, đếm kết quả, sắp xếp).
const dataKinds = new Set(["breadcrumb", "pagination", "toolbar", "page-header", "search", "filter"]);
// Widget/khối danh sách phân loại → getTerms({ taxonomy }). Thứ tự: loại sản phẩm trước loại bài viết.
export const taxonomyOf = (hints) =>
  /product[_-]?categor|product_cat\b/i.test(hints) ? "product_cat"
  : /product[_-]?tag/i.test(hints) ? "product_tag"
  : /product[_-]?brand|\bbrands?\b/i.test(hints) ? "product_brand"
  : /widget_categories|\bcat-item\b/i.test(hints) ? "category"
  : /tagcloud|tag_cloud|widget_tag/i.test(hints) ? "post_tag" : null;
async function enrich(page, id, raw, featured, context, layout) {
  const name = id.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join("");
  const target = `components/port/Khoi${name}.tsx`;
  const hints = raw.hints ?? "";
  let feature;
  if (raw.kind === "form" && !/search/i.test(hints)) {
    // Form đăng ký nhận tin thường dựng bằng plugin form (CF7…): ưu tiên tính năng newsletter để Confirm hỏi đúng câu.
    feature = (raw.role === "newsletter" || /subscribe|newsletter|mc4wp|mailchimp/i.test(hints)
      ? featured.find((item) => item.id === "newsletter") : undefined) ??
      featured.find((item) => item.detect?.some((pattern) => new RegExp(pattern, "i").test(hints))) ??
      featured.find((item) => item.id === "contact-form");
  }
  if (["products", "filter", "product-detail"].includes(raw.kind)) feature = featured.find((item) => item.id === "shop");
  if (raw.kind === "reviews") feature = featured.find((item) => item.id === "reviews");
  const taxonomy = ["widget", "menu"].includes(raw.kind) ? taxonomyOf(hints) : null;
  const key = context.themeKey + "_" + slug(id, "_");
  const counts = new Map();
  // Template lặp (danh mục, sản phẩm, bài…): tiêu đề trong nội dung là của một mục cụ thể → lấy từ term/post, không làm mặc định ACF.
  const itemTemplate = !layout && repeatable.test(path.basename(page.template, ".tsx"));
  // Widget/danh sách phân loại: tên và số đếm là dữ liệu term (getTerms), không là ACF.
  const ownFields = taxonomy ? [] : raw.fields.filter((field) => !(itemTemplate && field.role === "title" && ["content", "page-header"].includes(raw.kind)));
  const fields = (await Promise.all(ownFields.map(async ({ role, label, type, value }) => {
    const count = (counts.get(role) ?? 0) + 1;
    counts.set(role, count);
    const field = { key: `${key}_${role}${count > 1 ? "_" + count : ""}`, label: count > 1 ? `${label} ${count}` : label, type };
    if (type === "text") return { ...field, defaultValue: value };
    const input = URL.canParse(value, page.meta.url) ? new URL(value, page.meta.url) : null;
    const image = input && await context.assets.image(input.href, page.directory, page.snapshot);
    if (!image) context.missingMedia.add(value.startsWith("data:") ? `${id}: ảnh nhúng` : `${id}: ${input?.pathname ?? value}`);
    return image ? { ...field, defaultValue: null, ...image } : null;
  }))).filter(Boolean);
  const menuCounts = new Map();
  const menus = raw.menus.map((menu) => {
    const count = (menuCounts.get(menu.data) ?? 0) + 1;
    menuCounts.set(menu.data, count);
    const mapItems = (items) => items.map(({ title, url, children }) => {
      if (urlOf(url)) {
        const original = canonical(context.original(url, true));
        url = context.sameSite(url, original) ? sitePath(original, page.source) + new URL(original).search + new URL(url).hash : original + new URL(url).hash;
      }
      return { title, url, children: mapItems(children) };
    });
    return { ...menu, data: count === 1 ? menu.data : `${menu.data}-${count}`, items: mapItems(menu.items) };
  });
  // Danh sách phân loại (thương hiệu, danh mục) dựng từ getTerms: không khai thêm menu CMS cho cùng cây link.
  if (taxonomy) menus.length = 0;
  // Một PDP chỉ có một khung mua: khối product-detail thứ hai trở đi (gallery/tab tách section) lấy dữ liệu sản phẩm, không gắn [product-box] lần nữa.
  const firstDetail = raw.kind === "product-detail" && raw.purchase && !context.productBox?.has(page.id);
  if (firstDetail) (context.productBox ??= new Set()).add(page.id);
  const integration = raw.kind === "filter" ? null : raw.kind === "product-detail" ? (firstDetail ? "[product-box]" : null)
    : raw.kind === "form" && feature?.id === "shop" ? (/checkout/i.test(page.route + hints) ? "[checkout]" : "[cart]") : feature?.integration;
  // Page header có ảnh nền/slogan riêng: phần đó là ACF, tiêu đề vẫn lấy từ data (brief ghi rõ).
  const data = (dataKinds.has(raw.kind) || raw.kind === "product-detail" && !firstDetail) && !fields.length ? "data"
    : taxonomy ? `terms:${taxonomy}`
    : menus.length && (layout || raw.kind === "menu") ? (menus.find((menu) => menu.data === "menu:primary") ?? menus[0]).data
    : feature?.plugin && integration && !["chua-co", "khong-co"].includes(feature.status) ? `plugin:${feature.plugin}:${integration}`
    : ["posts", "products"].includes(raw.kind) ? "posts" : fields.length ? `acf:${key}` : "static";
  const related = (motionKey) => raw.classes.some((cls) => motionKey.split(/[. +]/).includes(cls));
  const sourceMotion = {
    cycles: Object.fromEntries(Object.entries(page.motion.cycles).filter(([key]) => related(key))),
    animations: page.motion.animations.filter((event) => related(event.key)),
    scroll: Object.fromEntries(Object.entries(page.motion.scroll).filter(([key]) => related(key)))
  };
  const behaviors = await enrichBehaviors(raw.behaviors, page.meta, context.original, context.assets.read, page.versions, context.local);
  return {
    id, name: "Khoi" + name, selector: raw.selector, kind: raw.kind, target, captureWidth: raw.captureWidth, observedWidths: raw.observedWidths,
    entry: layout ? "layout.tsx" : page.template, snapshot: layout ? page.snapshot : undefined, data,
    menus: menus.length ? menus : undefined, filters: raw.filters.length ? raw.filters : undefined, feature: feature?.id,
    acf: fields.length ? { key, label: blockLabels[raw.role] ?? blockLabels[raw.kind] ?? "Nội dung", page: layout ? "layout" : page.id, type: "group", fields } : undefined,
    originalText: fields.filter((f) => f.type === "text").map((f) => f.defaultValue),
    dataSample: raw.dataSample?.length ? raw.dataSample : undefined,
    originalImages: fields.filter((f) => f.type === "media").map((f) => f.originalPath ?? f.originalUrl),
    behaviors: behaviors.map((item) => ({ ...item, adapter: adapters[item.library]?.component ?? "unsupported" })), sourceMotion
  };
}

export async function inspect(a, execute = run) {
  const [input] = a._;
  if (!input || typeof a.theme !== "string") throw new Error("cách dùng: node inspect.mjs <URL|thư-mục> --theme <theme> [--max-pages 25] [--exclude '^/mau/'] [--variant <URL gốc>] [--offline]");
  const theme = path.resolve(a.theme);
  const out = path.join(theme, "port");
  const max = Number(a["max-pages"] ?? 25);
  if (!Number.isSafeInteger(max) || max < 1) throw new Error("--max-pages phải là số nguyên dương");
  const exclude = typeof a.exclude === "string" ? new RegExp(a.exclude) : null;
  let server;
  try {
    const local = !urlOf(input);
    if (local) {
      if (!fs.statSync(input, { throwIfNoEntry: false })?.isDirectory()) throw new Error("nguồn phải là URL HTTP(S) hoặc thư mục có HTML đã build");
      const directory = path.resolve(input);
      const exports = ["out", "dist", "build"].map((folder) => path.join(directory, folder));
      const staticRoot = [...exports, directory].find((folder) => fs.statSync(path.join(folder, "index.html"), { throwIfNoEntry: false })?.isFile());
      if (!staticRoot) throw new Error("thư mục cần index.html hoặc bản xuất out/, dist/, build/. Có thể đưa URL preview đang chạy.");
      server = { ...await serve(staticRoot), directory: staticRoot };
    }
    const captureUrl = new URL(server?.url ?? input).href;
    const { original, capture } = server ? mirrorUrls(server.directory, captureUrl) : { original: (url) => url, capture: (url) => url };
    let source = canonical(original(captureUrl, true));
    const assets = captureAssets({ directory: server?.directory, captureUrl: server?.url, original, offline: a.offline });
    const sameSite = (url, mapped) => new URL(url).origin === new URL(captureUrl).origin || new URL(mapped).origin === new URL(source).origin;
    const oldFile = path.join(out, "manifest.json");
    const previous = fs.existsSync(oldFile) ? readJson(oldFile) : null;
    if (previous && !a.refresh) throw new Error("đã có manifest. Dùng brief.mjs để sinh lại brief sau khi rà hoặc --refresh để chụp lại từ đầu");
    // Xóa dấu đạt của lượt cũ trước khi chụp lại, để lần chụp dở dang không thể qua confirm.
    mkdir(out);
    if (previous) {
      fs.copyFileSync(oldFile, path.join(out, "manifest.previous.json"));
      fs.unlinkSync(oldFile);
    }
    const snapshots = path.join(out, "orig");
    mkdir(snapshots);
    const queued = new Map(), deferred = new Map(), seen = new Set(), routes = new Set(), pageIds = new Set(), dirs = new Set();
    const excluded = new Set(), pending = [], limited = [], pages = [], ignored = new Set(), variants = [], samples = [], skipped = [];
    let captures = 0;
    const keyOf = (url) => {
      const key = new URL(url);
      key.pathname = key.pathname.replace(/\/+$/, "") || "/";
      return key.href;
    };
    const preferred = new Set(String(a.variant ?? "").split(",").map((value) => value.trim()).filter(urlOf)
      .map((value) => keyOf(canonical(value))));
    const enqueue = (url, first = false) => {
      const mapped = canonical(original(url, true));
      const key = keyOf(mapped);
      if (queued.has(key) || deferred.has(key) || seen.has(key)) return;
      // URL có query (biến thể hiển thị, bộ lọc) luôn xếp sau mọi trang không query; trừ trang đầu và biến thể đã chọn.
      (new URL(mapped).search && !first && !preferred.has(key) ? deferred : queued).set(key, { mapped, url });
    };
    enqueue(captureUrl, true);
    // Biến thể người dùng đã chọn được chụp ngay sau trang đầu, kể cả khi không có link nào trỏ tới.
    for (const value of String(a.variant ?? "").split(",").map((item) => item.trim()).filter(urlOf)) enqueue(capture(value), true);
    let origin = new URL(captureUrl).origin;
    const parentOf = (route) => route.replace(/[^/]+\/$/, "");
    // Trang cốt lõi của shop/site được chụp trước để không bị giới hạn số trang cắt mất.
    const core = /\/(?:cart|basket|checkout|my-account|account|wishlist|compare|contact|lien-he|gio-hang|thanh-toan|tai-khoan|blog|faq|about|search|shop|products?|product-category|collections?)\/?$/i;
    // Không bao giờ đoán là mẫu/biến thể trước khi chụp: các trang này luôn có template riêng.
    const distinct = /\/(?:cart|basket|checkout|my-account|account|wishlist|compare|contact|lien-he|gio-hang|thanh-toan|tai-khoan)\/?$/i;
    const takeNext = () => {
      const from = queued.size ? queued : deferred;
      // Trang đầu (trang chủ) luôn chụp trước: mọi phân loại sau dựa vào nó.
      // Sau trang chủ: biến thể người dùng đã chọn trước, rồi tới trang cốt lõi.
      const entry = (pages.length || pending.length ? [...from].find(([key]) => preferred.has(key)) ??
        [...from].find(([, value]) => core.test(new URL(value.mapped).pathname)) : null) ?? from.entries().next().value;
      from.delete(entry[0]);
      return entry;
    };
    while (queued.size || deferred.size) {
      const [key, { mapped: mappedUrl, url }] = takeNext();
      if (seen.has(key)) continue;
      // Đoán trước khi chụp (không tốn lượt) chỉ khi tín hiệu đủ mạnh. Danh sách nằm trong manifest để model rà lại.
      if (pages.length && !preferred.has(key) && !distinct.test(new URL(mappedUrl).pathname)) {
        const target = new URL(mappedUrl);
        const route = sitePath(mappedUrl, source);
        const keys = [...target.searchParams.keys()];
        const base = pages.find((p) => p.route === route);
        // Query đổi template (tìm kiếm, ?p=, ?page_id=, ?post_type=) không phải biến thể.
        if (base && keys.length && !keys.some((name) => /^(?:s|p|page_id|post_type|product_cat|cat|tag|author|m)$/i.test(name))) {
          seen.add(key);
          variants.push({ url: mappedUrl, route: route + target.search, template: base.template, of: base.id, snapshot: null });
          continue;
        }
        // Mẫu cùng template lặp: cùng thư mục cha (khác gốc "/" — permalink /%postname%/ không đủ tín hiệu), cùng độ sâu, không query.
        const twin = !keys.length && parentOf(route) !== "/" && pages.find((p) => repeatable.test(path.basename(p.template, ".tsx")) &&
          p.route !== route && parentOf(p.route) === parentOf(route) && p.route.split("/").length === route.split("/").length);
        if (twin) {
          seen.add(key);
          samples.push({ url: mappedUrl, template: twin.template, of: twin.id, snapshot: null });
          continue;
        }
      }
      // Giới hạn số trang port và tổng số lần chụp thật (chụp cả biến thể/mẫu phát hiện sau khi chụp).
      if (!preferred.has(key) && (pages.length >= max || captures >= max * 3)) { limited.push(mappedUrl); continue; }
      const candidateRoute = pages.length ? sitePath(mappedUrl, source) : "/";
      let readable = candidateRoute;
      try { readable = decodeURIComponent(candidateRoute); } catch { /* Giữ đường dẫn nếu mã hóa không hợp lệ. */ }
      const stem = slug(readable).slice(0, 51).replace(/-$/, "") || "home";
      // Tên thư mục chụp duy nhất, độc lập với ID trang (ID có thể đổi theo template).
      const dirName = dirs.has(stem) ? `${stem}-${digest(mappedUrl)}` : stem;
      dirs.add(dirName);
      const snapshot = `orig/${dirName}`;
      const dir = path.join(out, snapshot);
      console.log(`Đang chụp ${mappedUrl}`);
      captures++;
      const shot = await execute("snapshot.mjs", url, dir, "--inspect");
      if (shot.code) { pending.push({ url: mappedUrl, reason: shot.output.trim().slice(-600) }); continue; }
      const meta = readJson(path.join(dir, "meta.json"));
      const final = meta.inventory.finalUrl;
      if (!pages.length) {
        origin = new URL(final).origin;
        if (!local) source = canonical(final);
      }
      if (new URL(final).origin !== origin) { pending.push({ url: mappedUrl, reason: `chuyển sang host khác: ${final}` }); continue; }
      const finalUrl = canonical(original(final, true));
      if (seen.has(keyOf(finalUrl))) continue;
      seen.add(keyOf(finalUrl));
      seen.add(key);
      const path0 = sitePath(finalUrl, source);
      // Biến thể của trang chủ (/?set=21) vẫn là front-page; nhưng /?s=… hay /?p=… là trang khác (body class quyết định).
      const bodyClasses = meta.body?.class ?? "";
      const query = new URL(finalUrl).searchParams;
      const otherTemplate = ["s", "p", "page_id"].some((name) => query.has(name)) ||
        !/(?:^|\s)(?:home|front-page)(?:\s|$)/.test(bodyClasses) &&
        /\b(?:search|single|archive|error404|page-id-|post-type-archive)/.test(bodyClasses);
      const [pathRoute, template] = classifier(path0, meta, !pages.length || path0 === "/" && !otherTemplate, dirName);
      const search = new URL(finalUrl).search;
      // Tìm kiếm (/?s=kem) và trang ở gốc theo query (permalink mặc định /?p=12, /?page_id=23) giữ query trong route:
      // core phục vụ đúng các URL này, và chúng không trùng trang chủ.
      const route = template === "search" || path0 === "/" && otherTemplate && search ? pathRoute + search : pathRoute;
      // Cùng đường dẫn, khác query (?set=5, ?filter_color=…) là biến thể bố cục/lọc của cùng template:
      // không port riêng, ghi vào variants để Confirm hỏi người dùng chọn một biến thể.
      const sibling = pages.find((p) => p.template === `templates/${template}.tsx` && p.route === route);
      // Template lặp cho nhiều mục (chi tiết sản phẩm/bài, danh mục, thẻ…) chỉ port MỘT trang mẫu; các trang cùng template là mẫu dữ liệu khác.
      const sample = !sibling && repeatable.test(template) && pages.find((p) => p.template === `templates/${template}.tsx`);
      if (sample && !preferred.has(key)) {
        samples.push({ url: finalUrl, template: sample.template, of: sample.id, snapshot });
        continue;
      }
      if (sibling && !preferred.has(key) && !preferred.has(keyOf(finalUrl))) {
        variants.push({ url: finalUrl, route: route + search, template: sibling.template, of: sibling.id, snapshot });
        continue;
      }
      if (!sibling && routes.has(route)) { skipped.push({ url: finalUrl, reason: `trùng route ${route} với trang đã port (template ${template})` }); continue; }
      console.log(`Đang đo chuyển động ${finalUrl}`);
      const records = await Promise.all([1440, 390].map((width) => execute("motion.mjs", "record", final, path.join(dir, `motion-${width}.json`), "--width", String(width))));
      if (records.some((record) => record.code)) { pending.push({ url: mappedUrl, reason: records.find((record) => record.code).output.trim().slice(-600) }); continue; }
      // Người dùng đã chọn biến thể này: chỉ thay trang gốc sau khi chụp và đo xong; trang gốc thành biến thể.
      const at = sibling ? pages.indexOf(sibling) : pages.length;
      if (sibling) {
        pages.splice(at, 1);
        variants.push({ url: sibling.url, route: sibling.route + new URL(sibling.url).search, template: sibling.template, of: sibling.id, snapshot: sibling.snapshot });
      }
      routes.add(route);
      // Biến thể được chọn giữ ID của trang gốc; trang mẫu của template lặp lấy ID theo template (single-product)
      // để khoá ACF không chứa slug của một mục cụ thể.
      const pageId = sibling?.id ?? (repeatable.test(template) && !pageIds.has(template) ? template
        : pageIds.has(dirName) ? `${dirName}-${digest(finalUrl)}` : dirName);
      pageIds.add(pageId);
      pages.splice(at, 0, { id: pageId, url: finalUrl, route, source, template: `templates/${template}.tsx`, snapshot, directory: dir, meta, versions: new Map(),
        motion: readJson(path.join(dir, "motion-1440.json")) });
      for (const link of meta.links) {
        if (!urlOf(link) || new URL(link).origin !== origin) continue;
        const u = new URL(canonical(original(link, true)));
        if (/^(?:.*\/)?(?:logout|log-out|wp-admin|wp-login\.php)(?:\/|$)/i.test(u.pathname) ||
            [...u.searchParams.keys()].some((key) => /^(?:add-to-cart|remove_item|_wpnonce|logout|action)$/i.test(key))) {
          ignored.add(u.href); continue;
        }
        const ext = path.extname(u.pathname);
        if (ext && !allowedFile.test(ext)) continue;
        if (exclude?.test(sitePath(u, source) + u.search)) { excluded.add(u.href); continue; }
        enqueue(link);
      }
    }
    if (!pages.length) throw new Error(`không chụp được trang nào\n${JSON.stringify(pending, null, 2)}`);
    // Chỉ phân tích snapshot của lượt này, kể cả khi --refresh dùng cùng thư mục.
    const featuresFile = path.join(out, "FEATURES.md");
    const detected = await execute("features.mjs", snapshots, "--out", featuresFile, "--pages", pages.map((page) => path.basename(page.snapshot)).join(","),
      ...(a.offline ? ["--offline"] : []), ...(typeof a.cms === "string" ? ["--cms", a.cms] : []));
    if (detected.code) throw new Error(detected.output);
    const features = readJson(path.join(out, "FEATURES.json")).found;
    const enrichedFeatures = features.map((item) => ({ ...item, integration:
      [...featureMap.features, ...featureMap.always].find((entry) => entry.id === item.id)?.integration ?? null }));
    const allFeatures = enrichedFeatures.map((feature) => ({ ...feature, detect: featureMap.features.find((entry) => entry.id === feature.id)?.detect }));
    const sourceHosts = new Set(local && source === captureUrl ? [] : [new URL(source).hostname]);
    if (!local) sourceHosts.add(new URL(origin).hostname);
    if (typeof a["source-host"] === "string") for (const value of a["source-host"].split(",")) sourceHosts.add(value.trim());
    const stylesheetTheme = pages[0].meta.sheets.map((sheet) => /\/wp-content\/themes\/([^/]+)\//i.exec(sheet.href ?? "")?.[1]).find(Boolean);
    const themeKey = slug(stylesheetTheme ?? path.basename(theme), "_") || "theme";
    const missingMedia = new Set();
    const context = { themeKey, missingMedia, assets, original, sameSite, local };
    const layout = [];
    const blockIds = new Set(["header", "footer"]);
    const pageRecords = [];
    for (const page of pages) {
      const blocks = [], layoutSelectors = {};
      for (const raw of page.meta.inventory.blocks) {
        if (["header", "footer"].includes(raw.kind)) {
          layoutSelectors[raw.kind] = raw.selector;
          if (!layout.some((block) => block.kind === raw.kind)) layout.push(await enrich(page, raw.kind, raw, allFeatures, context, true));
          continue;
        }
        const role = slug(raw.role) || "content";
        const stem = page.id === "home" ? role : `${page.id}-${role}`;
        let id = stem, index = 1;
        while (blockIds.has(id)) id = `${stem}-${++index}`;
        blockIds.add(id);
        blocks.push(await enrich(page, id, raw, allFeatures, context, false));
      }
      pageRecords.push({ id: page.id, url: page.url, route: page.route, template: page.template, snapshot: page.snapshot, layoutSelectors, blocks });
    }
    const manifest = {
      version: 3, source: { url: source, captureUrl: server?.url, directory: server?.directory, hosts: [...sourceHosts] },
      capturedAt: new Date().toISOString(), widths: WIDTHS, pending, limited, excluded: [...excluded], ignored: [...ignored],
      missingMedia: [...missingMedia], features: enrichedFeatures, variants, samples, skipped, layout, pages: pageRecords
    };
    writeJson(oldFile, manifest);
    const brief = await execute("brief.mjs", theme);
    const errors = checkManifest(manifest);
    if (brief.code && !errors.length) errors.push(brief.output);
    if (errors.length) throw new Error(errors.join("\n"));
    console.log(`ĐẠT inspect · ${pages.length} trang, ${enrichedFeatures.length} tính năng. Đọc ${featuresFile} và port/BRIEF.md.`);
    return manifest;
  } finally {
    server?.close();
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try { await inspect(args()); } catch (error) { die(error.message); }
}
