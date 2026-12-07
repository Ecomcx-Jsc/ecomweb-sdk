// Bản chụp giả lập bằng DOM HTML. Chạy inspect thật từ bước phân tích DOM đến manifest và brief.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";
import { inspect } from "./inspect.mjs";
import { inspectDom } from "./inspect-dom.mjs";
import { writeJson } from "./lib.mjs";
import { checkManifest, run } from "./workflow.mjs";

export function inspectHtml(html, url, setup = () => {}) {
  const { window } = new JSDOM(html, { url, runScripts: "outside-only", virtualConsole: new VirtualConsole() });
  window.CSS = { escape: (value) => [...value].map((char) => "\\" + char.codePointAt(0).toString(16) + " ").join("") };
  try {
    setup(window);
    return window.eval(`(${inspectDom.toString()})()`);
  } finally { window.close(); }
}

async function test() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "theme-port-inspect-"));
  const folder = "fixture.example/demo", mirror = path.join(temp, folder), theme = path.join(temp, "luchiana");
  const route = "https://fixture.example/demo/";
  const frame = (body) => `<!doctype html><html><head><link rel="stylesheet" href="/wp-content/themes/luchiana/style.css">
    <script src="/min1234.js"></script></head><body class="woocommerce">
    <header id="masthead"><a href="/">Trang chủ</a><img class="c-header__logo" src="/logo.svg" alt="Logo">
      <div class="c-header__menu another-class"><ul><li><a href="/index.html">Home</a></li>
        <li><a href="/shop/index.html">Shop</a><ul><li><a href="/shop/indexabcd.html">Category</a></li></ul></li></ul></div>
      <nav class="top-bar"><a href="/shop/">Tiện ích</a></nav>
      <nav class="c-mobile-menu"><a href="/shop/">Menu điện thoại</a></nav>
    </header><main>${body}</main>
    <footer><div class="c-footer__menu extra"><a href="/guidexyz.html">About us</a><a href="/shop/index.html">Cửa hàng</a></div>
    <ul><li><a href="/guidexyz.html">FAQ</a></li><li><a href="/shop/">New Items</a></li></ul>
    <a href="tel:+123">+123</a><address>Địa chỉ cửa hàng</address><p>© Luchiana</p></footer></body></html>`;
  const products = `<ul class="products">${Array.from({ length: 8 }, (_, i) =>
    `<li class="product type-product"><span class="woocommerce-loop-product__title">Sản phẩm ${i}</span><span class="star-rating">5 sao</span></li>`).join("")}</ul>`;
  const filter = '<aside class="product-filter"><ul><li><a href="/shop/indexabcd.html">Color</a></li><li>Brand</li></ul></aside>';
  const image = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';
  const home = frame(`<div class="elementor"><section class="hero"><h1>New Collection</h1><img src="/cover.svg">
    <div class="owl-carousel" data-owl-options='{"items":1,"autoplayTimeout":4200}'><div>Slide</div></div></section>
    <section id="featured"><h2>Sản phẩm nổi bật</h2>${products}${filter}</section>
    <section><h2>Banner</h2><div data-slick='{"slidesToShow":3}'><div>Slide</div></div></section></div>`);
  const shop = frame(`<header class="c-page-header"><h1 class="c-page-header__title">Shop</h1>
    <nav class="c-breadcrumbs"><ol><li><a href="/index.html">Home</a></li><li><a href="/shop/index.html">Shop</a></li></ol></nav></header>
    <div class="c-catalog-ordering"><p class="woocommerce-result-count">Showing 1–12 of 21 results</p>
      <form class="woocommerce-ordering"><select name="orderby"><option>Default sorting</option></select></form></div>
    <section><h1>Cửa hàng</h1>${products}</section>${filter}
    <aside id="ip_product_categories-2" class="widget woocommerce widget_product_categories"><h3>Categories</h3>
      <ul><li><a href="/shop/indexabcd.html">Fragrance</a></li><li><a href="/shop/indexabcd.html">Makeup</a></li></ul></aside>
    <nav class="woocommerce-pagination"><ul class="page-numbers"><li><a href="/shop/index.html">1</a></li><li><a href="/shop/index.html">2</a></li></ul></nav>
    <section class="c-subscribe"><form class="fi-bd21-subscribe wpcf7-form"><input type="email"><button>Subscribe</button></form></section>`);
  const files = {
    "index.html": [route, "text/html", home],
    "shop/index.html": [route + "shop/", "text/html", shop],
    "shop/indexabcd.html": [route + "shop/?filter_color=red", "text/html", shop],
    "guidexyz.html": [route + "guide/", "text/html", frame("<section><h1>Giới thiệu</h1></section>")],
    "cover.svg": [route + "cover.svg", "image/svg+xml", image],
    "logo.svg": [route + "logo.svg", "image/svg+xml", image],
    "min1234.js": [route + "bundle.js?ver=6.0", "text/javascript", "/*! Owl Carousel v2.3.4 */\n/*! Slick Carousel v1.8.1 */"]
  };
  try {
    const log = ["HTTrack"];
    for (const [file, [url, type, content]] of Object.entries(files)) {
      const target = path.join(mirror, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
      log.push(["", "", "", 200, "", type, "", url, "/previous/location/" + folder + "/" + file].join("\t"));
    }
    fs.mkdirSync(path.join(temp, "hts-cache"));
    fs.writeFileSync(path.join(temp, "hts-cache", "new.txt"), log.join("\n"));
    const execute = async (script, ...args) => {
      if (process.argv.includes("--chromium")) return run(script, ...args);
      if (script === "motion.mjs") {
        writeJson(args[2], { cycles: {}, animations: [], scroll: {} });
        return { code: 0 };
      }
      if (script !== "snapshot.mjs") return run(script, ...args);
      const [url, dir] = args;
      const response = await fetch(url);
      assert.ok(response.ok, url);
      const html = await response.text();
      const inventory = inspectHtml(html, response.url);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "dom-1920.html"), html);
      writeJson(path.join(dir, "meta.json"), {
        url: response.url, inventory, links: inventory.links, body: { class: "woocommerce" },
        sheets: [{ href: new URL("/wp-content/themes/luchiana/style.css", url).href }],
        scripts: [new URL("/min1234.js", url).href]
      });
      return { code: 0 };
    };
    const manifest = await inspect({ _: [mirror], theme, "max-pages": "3", offline: true }, execute);
    assert.deepEqual(checkManifest(manifest), []);
    assert.deepEqual(manifest.pending, []);
    assert.deepEqual(manifest.limited, []);
    assert.equal(manifest.source.url, route);
    assert.deepEqual(manifest.pages.map(({ id, route, url }) => [id, route, url]), [
      ["home", "/", route], ["shop", "/shop/", route + "shop/"], ["guide", "/guide/", route + "guide/"]
    ]);
    // ?filter_color=red là biến thể của /shop/: không port riêng, chờ người dùng chọn ở Confirm.
    assert.deepEqual(manifest.variants.map(({ url, of, template }) => [url, of, template]),
      [[route + "shop/?filter_color=red", "shop", "templates/archive-product.tsx"]]);
    const shopBlocks = manifest.pages[1].blocks;
    const byKind = (kind) => shopBlocks.filter((b) => b.kind === kind);
    assert.equal(byKind("page-header").length, 1);
    assert.equal(byKind("page-header")[0].data, "data");
    assert.equal(byKind("toolbar")[0].data, "data");
    assert.equal(byKind("pagination")[0].data, "data");
    assert.ok(!shopBlocks.some((b) => b.data.startsWith("menu:")), "breadcrumb/phân trang không phải menu location");
    assert.doesNotMatch(JSON.stringify(shopBlocks.map((b) => b.acf ?? null)), /Showing 1|Default sorting|"Shop"/);
    assert.deepEqual(byKind("widget").map((b) => b.data), ["terms:product_cat"]);
    const subscribe = byKind("form").find((b) => b.feature !== "shop");
    assert.equal(subscribe?.feature, "newsletter");
    for (const page of manifest.pages) for (const b of page.blocks) assert.doesNotMatch(b.acf?.key ?? "", /[a-f0-9]{8}/);
    // Chọn biến thể: inspect lại với --variant thì biến thể thay trang gốc, giữ ID "shop".
    const again = await inspect({ _: [mirror], theme, "max-pages": "3", offline: true, refresh: true,
      variant: route + "shop/?filter_color=red" }, execute);
    assert.deepEqual(checkManifest(again), []);
    const chosen = again.pages.find((page) => page.id === "shop");
    assert.equal(chosen.url, route + "shop/?filter_color=red");
    assert.equal(chosen.route, "/shop/");
    assert.deepEqual(again.variants.map(({ url, of }) => [url, of]), [[route + "shop/", "shop"]]);
    for (const page of manifest.pages) {
      assert.match(page.id, /^[a-z0-9-]+$/);
      assert.equal(page.blocks.filter((b) => b.entry === "layout.tsx").length, 0);
      assert.ok(page.layoutSelectors.header && page.layoutSelectors.footer);
    }
    assert.deepEqual(manifest.layout.map((b) => b.kind), ["header", "footer"]);
    const [header, footer] = manifest.layout;
    assert.equal(header.data, "menu:primary");
    assert.deepEqual(header.menus.map((menu) => menu.data), ["menu:primary", "menu:topbar", "menu:mobile"]);
    assert.deepEqual(header.menus[0].items[1].children, [{ title: "Category", url: "/shop/?filter_color=red", children: [] }]);
    assert.equal(footer.data, "menu:footer");
    assert.deepEqual(footer.menus.map((menu) => menu.data), ["menu:footer", "menu:footer-2"]);
    assert.ok(footer.acf.fields.some((field) => field.key === "luchiana_footer_phone" && field.label === "Số điện thoại"));
    assert.doesNotMatch(JSON.stringify(footer.acf), /About us|FAQ|New Items/);
    const [hero, featured, banner] = manifest.pages[0].blocks;
    assert.equal(manifest.pages[0].blocks.length, 3);
    assert.equal(hero.acf.fields[0].key, "luchiana_hero_title");
    assert.equal(hero.behaviors[0].adapter, "OwlCarousel");
    assert.equal(hero.behaviors[0].version, "2.3.4");
    assert.equal(hero.behaviors[0].options.autoplayTimeout, 4200);
    assert.equal(banner.behaviors[0].adapter, "SlickCarousel");
    assert.equal(banner.behaviors[0].version, "1.8.1");
    assert.match(featured.data, /^plugin:ecomcx-ecommerce:/);
    assert.equal(featured.filters.length, 1);
    assert.doesNotMatch(JSON.stringify(featured.acf), /5 sao|Brand|Color|Sản phẩm 0/);
    const saved = hero.acf.fields.find((field) => field.type === "media").originalPath;
    assert.match(saved, /^orig\/home\/media\/.*\.svg$/);
    assert.equal(fs.readFileSync(path.join(theme, "port", saved), "utf8"), image);
    // BRIEF là mục lục ngắn; mỗi khối có task riêng với snippet đúng API và lệnh kiểm riêng khối.
    const brief = fs.readFileSync(path.join(theme, "port", "BRIEF.md"), "utf8");
    assert.ok(brief.split("\n").length < 80, "BRIEF quá dài cho model yếu");
    assert.match(brief, /tasks\/hero\.md/);
    const task = (id) => fs.readFileSync(path.join(theme, "port", "tasks", `${id}.md`), "utf8");
    assert.match(task("hero"), /<OwlCarousel>/);
    assert.match(task("hero"), /port\/orig\/home\/media\//);
    assert.match(task("hero"), /site\.extra\?\.acf/);
    assert.match(task("hero"), /"optionsPage": "home"/);
    assert.match(task("hero"), /--block' 'hero'/);
    assert.match(task("header"), /export default async function KhoiHeader/);
    assert.match(task("header"), /await getMenu\("primary", site\.locale\)/);
    assert.doesNotMatch(fs.readdirSync(path.join(theme, "port", "tasks")).map((file) => task(file.replace(/\.md$/, ""))).join("\n") + brief, /127\.0\.0\.1/);
    // JSON ACF trong task hợp lệ với schema của plugin.
    const patch = JSON.parse(/~~~json\n([\s\S]*?)\n~~~/.exec(task("hero"))[1]);
    assert.equal(patch.groups[0].fields[0].type, "group");
    assert.ok(patch.groups[0].fields[0].sub_fields.every((f) => Object.hasOwn(f, "defaultValue")));
    console.log("inspect-test: ĐẠT");
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
}

// Các ca biên của crawl và phân loại khối (review vòng 3): permalink ở gốc, tìm kiếm, PDP, page header có ảnh nền, sidebar.
async function testEdges() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "theme-port-edges-"));
  const folder = "edge.example", mirror = path.join(temp, folder), theme = path.join(temp, "edge");
  const route = "https://edge.example/";
  const page = (bodyClass, body) => `<!doctype html><html><head></head><body class="${bodyClass}">
    <header id="masthead"><nav class="c-header__menu"><ul><li><a href="/index.html">Home</a></li><li><a href="/bai-viet/index.html">Blog</a></li></ul></nav></header>
    <main>${body}</main><footer><p>© Edge</p></footer></body></html>`;
  const home = page("home page page-id-42", `<section><h2>Chào</h2><a href="/bai-viet/index.html">Bài</a><a href="/cart/index.html">Giỏ</a>
    <a href="/indexs.html">Tìm</a><a href="/indexset5.html">Đổi bố cục</a><a href="/about/index.html">Giới thiệu</a><a href="/shop/sp-1/index.html">SP</a></section>`);
  const files = {
    "index.html": [route, home],
    "indexset5.html": [route + "?set=5", home.replace("Chào", "Bố cục 5")],
    "bai-viet/index.html": [route + "bai-viet/", page("single single-post", `<article class="post"><h1 class="entry-title">Bài viết</h1></article>`)],
    "cart/index.html": [route + "cart/", page("page woocommerce-cart", `<section><h1>Giỏ hàng</h1><form class="woocommerce-cart-form"></form></section>`)],
    "indexs.html": [route + "?s=kem", page("search search-results", `<section><h1>Kết quả</h1></section>`)],
    "about/index.html": [route + "about/", page("page", `<section class="elementor-section"><header class="c-page-header c-page-header--custom-bg" style="background-image:url(/bg.svg)">
      <h1 class="c-page-header__title">About us</h1><p class="c-page-header__slogan">Đẹp tự nhiên</p></header></section>
      <nav aria-label="Đường dẫn"><ol class="breadcrumb"><li>Trang chủ</li><li>About us</li></ol></nav>
      <aside id="sidebar"><div class="widget widget_search"><form class="search-form"><input name="s"></form></div>
      <div class="widget widget_categories"><ul><li class="cat-item"><a href="/bai-viet/index.html">Tin</a></li></ul></div></aside>`)],
    "shop/sp-1/index.html": [route + "shop/sp-1/", page("single-product woocommerce", `<div id="product-1">
      <div class="woocommerce-product-gallery"><img src="/bg.svg"></div><div id="purchase-summary" class="summary entry-summary"><h1 class="product_title">Son 1</h1></div>
      <section class="related products"><ul class="products"><li class="product type-product"><a href="/shop/sp-2/index.html">Son 2</a></li></ul></section></div>`)],
    "shop/sp-2/index.html": [route + "shop/sp-2/", page("single-product woocommerce", `<div class="product type-product"><div class="summary entry-summary"><h1>Son 2</h1></div></div>`)],
    "bg.svg": [route + "bg.svg", '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>']
  };
  try {
    const log = ["HTTrack"];
    for (const [file, [url, content]] of Object.entries(files)) {
      const target = path.join(mirror, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content);
      log.push(["", "", "", 200, "", file.endsWith(".svg") ? "image/svg+xml" : "text/html", "", url, "/x/" + folder + "/" + file].join("\t"));
    }
    fs.mkdirSync(path.join(temp, "hts-cache"));
    fs.writeFileSync(path.join(temp, "hts-cache", "new.txt"), log.join("\n"));
    const execute = async (script, ...args) => {
      if (script === "motion.mjs") { writeJson(args[2], { cycles: {}, animations: [], scroll: {} }); return { code: 0 }; }
      if (script !== "snapshot.mjs") return run(script, ...args);
      const [url, dir] = args;
      const response = await fetch(url);
      const html = await response.text();
      const inventory = inspectHtml(html, response.url);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "dom-1920.html"), html);
      writeJson(path.join(dir, "meta.json"), { url: response.url, inventory, links: inventory.links,
        body: { class: /<body class="([^"]*)"/.exec(html)[1] }, sheets: [], scripts: [] });
      return { code: 0 };
    };
    const manifest = await inspect({ _: [mirror], theme, "max-pages": "10", offline: true }, execute);
    assert.deepEqual(checkManifest(manifest), []);
    const byRoute = Object.fromEntries(manifest.pages.map((p) => [p.route, p]));
    // Permalink /%postname%/ ở gốc: /cart/ và /about/ không bị gom làm mẫu của bài viết.
    assert.ok(byRoute["/cart/"], "thiếu /cart/");
    assert.ok(byRoute["/about/"], "thiếu /about/");
    assert.equal(byRoute["/bai-viet/"].template, "templates/single-post.tsx");
    // ?s= là trang tìm kiếm, không phải biến thể trang chủ.
    assert.ok(!manifest.variants.some((v) => /[?&]s=/.test(v.url)), "?s= bị coi là biến thể");
    assert.equal(byRoute["/?s=kem"]?.template, "templates/search.tsx", "trang tìm kiếm bị bỏ");
    // PDP: một khối product-detail nối [product-box]; sản phẩm thứ hai là mẫu.
    const pdp = manifest.pages.find((p) => p.template === "templates/single-product.tsx");
    assert.equal(pdp.id, "single-product");
    const detail = pdp.blocks.filter((b) => b.kind === "product-detail");
    assert.equal(detail.filter((b) => b.data === "plugin:ecomcx-ecommerce:[product-box]").length, 1);
    assert.match(detail.find((b) => b.data === "plugin:ecomcx-ecommerce:[product-box]").selector, /div:nth-of-type\(2\)$/);
    assert.ok(detail.some((b) => b.data === "data"));
    assert.deepEqual(manifest.samples.map((v) => v.url), [route + "shop/sp-2/"]);
    // Page header có ảnh nền: ảnh nền + slogan vào ACF, tiêu đề "About us" thì không.
    const about = byRoute["/about/"].blocks;
    const header = about.find((b) => b.acf?.fields.some((f) => f.role === "background" || f.key.includes("background")));
    assert.ok(header, "page header mất ảnh nền");
    assert.doesNotMatch(JSON.stringify(header.acf), /About us/);
    assert.match(JSON.stringify(header.acf), /Đẹp tự nhiên/);
    // Sidebar hai widget: tách thành hai khối; widget danh mục bài viết → terms:category.
    assert.ok(about.some((b) => b.data === "terms:category"), "widget danh mục chưa là terms:category");
    const search = about.find((b) => b.kind === "search");
    assert.equal(search?.data, "data");
    const searchTask = fs.readFileSync(path.join(theme, "port", "tasks", search.id + ".md"), "utf8");
    assert.match(searchTask, /name="s"/);
    assert.doesNotMatch(searchTask, /getPosts/);
    assert.ok(about.some((b) => b.kind === "breadcrumb" && b.data === "data"));
    assert.ok(manifest.variants.some((v) => v.url === route + "?set=5" && v.of === "home"));
    const selected = await inspect({ _: [mirror], theme, "max-pages": "10", offline: true, refresh: true,
      variant: route + "?set=5" }, execute);
    assert.equal(selected.pages.find((entry) => entry.id === "home")?.url, route + "?set=5");
    assert.equal(selected.pages.filter((entry) => entry.route === "/").length, 1);
    // Dò tính năng quét đủ mọi trang đã port (ID trang khác tên thư mục chụp).
    const scanned = readJsonFile(path.join(theme, "port", "FEATURES.json")).pages;
    assert.equal(scanned.length, manifest.pages.length);
    console.log("inspect-test (ca biên): ĐẠT");
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
}
const readJsonFile = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) { await test(); await testEdges(); }
