#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { mkdir, readJson, writeJson } from "./lib.mjs";
import { applyDecisions, checkDecisions, run, scripts } from "./workflow.mjs";
import { build } from "esbuild";
import { assetReader } from "./source-assets.mjs";
import { renderGraph, sourceFiles, usesPlugin } from "./verify-source.mjs";
import { mutationChecks } from "./verify-live.mjs";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "theme-port-verify-"));
const theme = path.join(root, "theme"), port = path.join(theme, "port");
const fixture = path.join(scripts, "fixtures", "verify");
const save = (file, value) => fs.writeFileSync(path.join(theme, file), value);
const test = async (...args) => {
  const result = await run("verify.mjs", theme, ...args);
  return { ...result, json: readJson(path.join(port, "verify.json")) };
};
const named = (report, id) => report.json.checks.find((c) => c.id === id);
const timestamp = "2026-11-20T08:00:00.000Z";
const choice = (plugin) => ({ action: "install", plugin, at: timestamp });

try {
  fs.cpSync(fixture, theme, { recursive: true });
  const report = await test();
  assert.equal(report.code, 1, report.output);
  assert.equal(report.json.status, "loi");
  assert.equal(report.json.exitCode, 1);
  assert.match(report.output.trim().split("\n").at(-1), /mã thoát 1$/);
  for (const id of ["quyet-dinh", "features", "menu-cms", "menu-go-cung", "url-loopback", "url-long", "url-httrack", "url-host-nguon",
    "acf-schema", "acf-khoi", "dau-vet-wordpress", "id-go-cung", "duong-dan-ban-hang", "do-phu-trang", "do-phu-khoi", "hanh-vi-kit"]) {
    assert.equal(named(report, id)?.status, "loi", id + "\n" + report.output);
  }
  assert.match(named(report, "acf-schema").detail.join(" "), /defaultValue/);
  assert.match(named(report, "acf-khoi").detail.join(" "), /chữ\/ảnh gõ cứng/);
  // Breadcrumb gõ cứng chữ mẫu và chỉ có từ khoá trong comment → lỗi nguồn dữ liệu.
  assert.match(named(report, "nguon-du-lieu-khoi").detail.join(" "), /home-breadcrumb: chữ sinh từ dữ liệu bị gõ cứng/);
  assert.match(named(report, "nguon-du-lieu-khoi").detail.join(" "), /home-breadcrumb: khối breadcrumb phải lấy từ dữ liệu trang/);
  // --block: chỉ chấm một khối, ghi port/checks/<id>.json; ID lạ bị từ chối.
  const one = await run("verify.mjs", theme, "--block", "home-breadcrumb", "--scope", "port");
  assert.equal(one.code, 1, one.output);
  const blockReport = readJson(path.join(port, "checks", "home-breadcrumb.json"));
  assert.ok(blockReport.checks.find((c) => c.id === "nguon-du-lieu-khoi").detail.every((line) => line.includes("home-breadcrumb")));
  assert.ok(!blockReport.checks.some((c) => c.detail.some((line) => /home-hero:/.test(line))), "báo cáo khối lẫn lỗi khối khác");
  assert.match(one.output, /CHƯA ĐẠT block home-breadcrumb/);
  assert.notEqual((await run("verify.mjs", theme, "--block", "khong-co", "--scope", "port")).code, 0);
  assert.equal(named(report, "hinh-anh").status, "chua-kiem");
  assert.equal((await run("confirm.mjs", theme)).code, 2);
  const decisions = { homepage: "locked", confirmedAt: timestamp, features: { "custom-fields": choice("ecomcx-custom-fields") } };
  writeJson(path.join(port, "decisions.json"), decisions);
  const partial = await test("--scope", "port");
  assert.match(named(partial, "quyet-dinh").detail.join(" "), /contact-form/);
  assert.equal((await run("confirm.mjs", theme)).code, 2);
  decisions.features["contact-form"] = { action: "drop", at: timestamp };
  writeJson(path.join(port, "decisions.json"), decisions);
  assert.equal((await run("confirm.mjs", theme)).code, 0);

  const manifest = readJson(path.join(port, "manifest.json"));
  manifest.pages = [manifest.pages[0]];
  manifest.pages[0].blocks = [manifest.pages[0].blocks[0]];
  fs.cpSync(path.resolve(scripts, "../kit"), path.join(theme, "kit"), { recursive: true });
  for (const file of ["Carousel.tsx", "CountUp.tsx", "Reveal.tsx", "RunningLine.tsx", "ScrollClass.tsx", "Toggle.tsx"]) fs.unlinkSync(path.join(theme, "kit", file));
  writeJson(path.join(port, "manifest.json"), manifest);
  writeJson(path.join(theme, "package.json"), { dependencies: { swiper: "11.2.10" } });
  writeJson(path.join(theme, "acf.json"), { groups: [{ id: "hero", fields: [{ key: "hero", label: "Tiêu đề", type: "text", defaultValue: "Tiêu đề mẫu" }] }] });
  save("layout.tsx", `import { HeaderCms } from "./components/HeaderCms"; export default function Layout({ children }) { return <><HeaderCms />{children}</>; }`);
  save("components/Hero.tsx", `import SwiperAdapter from "../kit/SwiperAdapter";
    export default function Hero({ site }) { return <><section data-port-block="home-hero"><h1>{site.extra.acf.hero}</h1></section><SwiperAdapter selector=".swiper" /></>; }`);
  save("styles.css", "");
  fs.unlinkSync(path.join(theme, "components/HeaderGoc.tsx"));
  save("port/FEATURES.md", "# Tính năng\n");
  const clean = await test("--scope", "port");
  assert.equal(clean.code, 0, clean.output);
  assert.match(clean.output.trim().split("\n").at(-1), /mã thoát 0$/);
  const homeTemplate = fs.readFileSync(path.join(theme, manifest.pages[0].template), "utf8");
  const heroSource = fs.readFileSync(path.join(theme, "components/Hero.tsx"), "utf8");
  const checkHero = () => run("verify.mjs", theme, "--scope", "port", "--block", "home-hero");
  const entry = manifest.pages[0].template;
  save(entry, `import Hero from "../components/Hero"; export default function Home() { return false && <Hero />; }`);
  assert.match((await checkHero()).output, /chưa được nối/);
  save(entry, homeTemplate);
  save("components/Hero.tsx", 'export default function Hero() { return <div data-port-block="home-hero" />; }');
  assert.match((await checkHero()).output, /thiếu data-port-block trên markup có nội dung render/);
  save("components/Hero.tsx", heroSource);
  fs.mkdirSync(path.join(theme, "components"), { recursive: true });
  save("components/Other.tsx", 'export default function Other() { return <img src="/wp-content/home-hero:x.php" />; }');
  assert.equal((await checkHero()).code, 0, "lint từ khối khác lọt vào");
  fs.unlinkSync(path.join(theme, "components/Other.tsx"));
  const themeJson = readJson(path.join(theme, "theme.json"));
  const originalThemeJson = structuredClone(themeJson);
  delete themeJson.requires?.plugins?.["ecomcx-custom-fields"];
  delete themeJson.suggests?.plugins?.["ecomcx-custom-fields"];
  writeJson(path.join(theme, "theme.json"), themeJson);
  assert.match((await checkHero()).output, /thiếu plugin đã chọn ecomcx-custom-fields/);
  writeJson(path.join(theme, "theme.json"), originalThemeJson);
  const productFile = "components/Product.tsx";
  const rendersProductBox = (body) => {
    save(productFile, body);
    return usesPlugin([...renderGraph(sourceFiles(theme), [productFile]).values()], "ecomcx-ecommerce", "[product-box]");
  };
  assert.equal(rendersProductBox('export default function Product() { return <div>{String("[product-box]")}</div>; }'), false);
  assert.equal(rendersProductBox('export default function Product({data}) { return <div>{data.post.extra.commerce}</div>; }'), false);
  assert.equal(rendersProductBox('export default function Product() { findShortcode("product-box"); return <div />; }'), false);
  assert.equal(rendersProductBox(`import { PostContent } from "@ecomcx/ecomweb-theme-sdk";
    export default function Product() { return <PostContent content={{ version: 1, blocks: [{ type: "html", data: { html: "[product-box]" } }] }} />; }`), true);
  fs.unlinkSync(path.join(theme, productFile));
  const unmeasured = await test();
  assert.equal(unmeasured.code, 2, unmeasured.output);
  assert.equal(unmeasured.json.status, "chua-kiem");
  assert.match(unmeasured.output.trim().split("\n").at(-1), /mã thoát 2$/);
  const bad = await run("verify.mjs", theme, "--max-diff", "99");
  assert.equal(bad.code, 2);

  fs.copyFileSync(path.resolve(scripts, "../kit/Carousel.tsx"), path.join(theme, "kit", "Carousel.tsx"));
  const owl = { library: "owl", adapter: "OwlCarousel" };
  const slick = { library: "slick", adapter: "SlickCarousel" };
  manifest.pages[0].blocks[0].behaviors = [owl, slick];
  writeJson(path.join(port, "manifest.json"), manifest);
  const carouselHero = (component) => `import { OwlCarousel as Owl, SlickCarousel } from "../kit/Carousel";
    export default function Hero({ site }) { return <section data-port-block="home-hero">
      <Owl><h1>{site.extra.acf.hero}</h1></Owl><${component}><div /></${component}>
    </section>; }`;
  save("components/Hero.tsx", carouselHero("SlickCarousel"));
  assert.equal((await test("--scope", "port")).code, 0);
  save("components/Hero.tsx", carouselHero("Owl"));
  const wrongCarousel = await test("--scope", "port");
  assert.equal(wrongCarousel.code, 1);
  assert.match(named(wrongCarousel, "hanh-vi-kit").detail.join(" "), /thiếu SlickCarousel từ Carousel\.tsx/);

  manifest.pages[0].blocks[0].behaviors = [{ library: "flickity", adapter: "unsupported" }];
  writeJson(path.join(port, "manifest.json"), manifest);
  const unsupported = await test("--scope", "port");
  assert.match(named(unsupported, "hanh-vi-kit").detail.join(" "), /flickity unsupported/);

  const { outputFiles } = await build({
    entryPoints: [path.resolve(scripts, "../kit/swiper-runtime.mjs")],
    bundle: true, write: false, format: "esm",
    plugins: [{
      name: "swiper-fixture",
      setup(plugin) {
        plugin.onResolve({ filter: /^swiper\/bundle$/ }, () => ({ path: "swiper", namespace: "fixture" }));
        plugin.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
          contents: `export default class Swiper {
            constructor(element, options) {
              this.params = options;
              this.log = element.log;
              this.log.push(["mount", options]);
              this.autoplay = { stop: () => this.log.push(["stop"]) };
            }
            slideToLoop(...args) { this.log.push(["loop", ...args]); }
            slideTo(...args) { this.log.push(["slide", ...args]); }
            destroy(...args) { this.log.push(["destroy", ...args]); }
          }`
        }));
      }
    }]
  });
  const { mountSwiper } = await import("data:text/javascript;base64," + Buffer.from(outputFiles[0].text).toString("base64"));
  const window = new EventTarget();
  const log = [];
  const options = { loop: true, speed: 400 };
  const cleanup = mountSwiper({ ownerDocument: { defaultView: window }, log }, options);
  window.dispatchEvent(new Event("ecx:freeze"));
  cleanup();
  window.dispatchEvent(new Event("ecx:freeze"));
  assert.deepEqual(log, [["mount", options], ["stop"], ["loop", 0, 0, false], ["destroy", true, true]]);

  const source = path.join(root, "nguon");
  mkdir(source);
  fs.writeFileSync(path.join(source, "ảnh.svg"), "ảnh cục bộ");
  manifest.source = { url: "http://127.0.0.1:10000/", directory: source };
  writeJson(path.join(port, "manifest.json"), manifest);
  const readAsset = assetReader(theme);
  assert.equal(String(await readAsset(new URL("ảnh.svg", manifest.source.url))), "ảnh cục bộ");

  const previousFetch = globalThis.fetch;
  const previousToken = process.env.CMS_TOKEN;
  const previousLocale = process.env.CMS_TEST_LOCALE;
  process.env.CMS_TOKEN = "token-fixture";
  process.env.CMS_TEST_LOCALE = "vi";
  let menu = { id: 1, name: "Menu", items: [{ title: "Trang chủ", url: "/" }] };
  let values = { hero: "Chữ gốc", footer: "Dữ liệu giữ nguyên" };
  const before = structuredClone({ menu, values });
  const changes = [];
  const cms = new URL("http://localhost:5120");
  const site = new URL("http://localhost:3120");
  globalThis.fetch = async (input, init) => {
    assert.ok(input instanceof URL);
    if (input.origin === site.origin) return new Response(`<nav>${menu.items[0].title}</nav><h1>${values.hero}</h1>`);
    if (input.pathname === "/api/public/menus/primary") return Response.json(menu);
    assert.equal(init.headers.authorization, "Bearer token-fixture");
    if (input.pathname === "/api/admin/menus/1") {
      if (init.method === "PUT") { menu = JSON.parse(init.body); changes.push("menu"); }
      return Response.json(menu);
    }
    assert.equal(input.pathname, "/api/admin/plugins/ecomcx-custom-fields/options/home");
    if (init.method === "PUT") { values = JSON.parse(init.body); changes.push("acf"); }
    return Response.json({ values: { vi: values } });
  };
  try {
    const measurements = [];
    await mutationChecks({
      cms, site, manifest, root: theme, add: (...args) => measurements.push(args),
      acf: { fields: new Map([["hero", [{ field: { type: "text" }, group: { rules: { optionsPage: "home" } }, depth: 0 }]]]) }
    });
    assert.deepEqual(measurements.map(([id, status]) => [id, status]), [["menu-dong", "dat"], ["acf-dong", "dat"]]);
    assert.deepEqual(changes, ["menu", "menu", "acf", "acf"]);
    assert.deepEqual({ menu, values }, before);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.CMS_TOKEN;
    else process.env.CMS_TOKEN = previousToken;
    if (previousLocale === undefined) delete process.env.CMS_TEST_LOCALE;
    else process.env.CMS_TEST_LOCALE = previousLocale;
  }
  // Biến thể: thiếu lựa chọn → lỗi; chọn biến thể khác → bắt chạy lại inspect; giữ trang đang port → đạt.
  const variantManifest = { features: [], pages: [{ id: "shop", url: "https://x.test/shop/", route: "/shop/", template: "templates/archive-product.tsx" }],
    variants: [{ url: "https://x.test/shop/?set=5", route: "/shop/?set=5", of: "shop", template: "templates/archive-product.tsx" }] };
  const base = { homepage: "locked", confirmedAt: "2026-12-02T00:00:00Z", features: {} };
  assert.match(checkDecisions(variantManifest, base).join("\n"), /chưa chọn biến thể/);
  assert.match(checkDecisions(variantManifest, { ...base, variants: { shop: "https://x.test/shop/?set=5" } }).join("\n"), /--variant/);
  assert.deepEqual(checkDecisions(variantManifest, { ...base, variants: { shop: "https://x.test/shop/" } }), []);
  const contact = { feature: "contact-form", data: 'plugin:ecx-contact-form:[contact-form id="…"]' };
  const pluginManifest = { layout: [contact] };
  const original = contact.data;
  applyDecisions(pluginManifest, { features: { "contact-form": { action: "theme-only" } } });
  assert.equal(contact.data, "static");
  applyDecisions(pluginManifest, { features: { "contact-form": choice("form-new") } });
  assert.equal(contact.data, "plugin:form-new:API của plugin đã chọn");
  applyDecisions(pluginManifest, { features: { "contact-form": choice("ecx-contact-form") } });
  assert.equal(contact.data, original);
  console.log("verify-test: ĐẠT");
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
