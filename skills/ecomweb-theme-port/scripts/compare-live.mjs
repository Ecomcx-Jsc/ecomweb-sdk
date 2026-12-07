// So bản gốc ↔ theme theo pixel ở nhiều độ rộng, ĐÃ ĐỒNG BỘ slider hai bên.
//
// Vì sao cần đồng bộ: bản gốc (owl/slick) tự chạy slide trong lúc trang tải, nên ảnh chụp
// hai bên rơi vào hai slide khác nhau → vùng hero báo 90–98% khác và mọi con số phía sau vô nghĩa.
//
// Dùng: node compare-live.mjs --orig <url-gốc> --clone <url-theme> [--widths 1920,1440,390]
//                          [--out port/compare-live] [--skip-top 1000] [--no-sync]
import fs from "node:fs";
import path from "node:path";
import { browser } from "./lib.mjs";

function arg(name, def = null) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return def;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : true;
}

const ORIG = arg("orig");
const CLONE = arg("clone");
if (!ORIG || !CLONE) {
  console.error("cách dùng: node compare-live.mjs --orig <url-gốc> --clone <url-theme> [--widths 1920,1440,390] [--out dir] [--skip-top 1000] [--no-sync]");
  process.exit(2);
}
const WIDTHS = String(arg("widths", "1920,1440,390")).split(",").map(Number).filter(Boolean);
const OUT = String(arg("out", "port/compare-live"));
const SKIP_TOP = Number(arg("skip-top", 0)) || 0;
const SYNC = !arg("no-sync", false);
fs.mkdirSync(OUT, { recursive: true });

const DOTS = [".ecx-dots .owl-dot", "[class*='dots'] .owl-dot", "[class*='dots'] button", ".owl-dot"];
const SLIDE_TITLE = ".c-ip-slider__title-inner, .c-ip-slider__title, [class*='slider'] h1, [class*='slider'] h2";

const b = await browser();

async function capture(url, file, width, { freeze = false, wantSlide = null } = {}) {
  const page = await b.newPage({ viewport: { width, height: 1080 } });
  await page.goto(url, { waitUntil: "load", timeout: 45000 }).catch(() => {});
  await page.addStyleTag({ content: "*,*::before,*::after{animation-duration:0s!important;transition:none!important;caret-color:transparent!important}" });

  if (freeze) {
    await page.waitForFunction(() => !!(window.jQuery && window.jQuery(".js-slider-carousel").data("owl.carousel")), { timeout: 25000 }).catch(() => {});
    await page.evaluate(() => {
      const jq = window.jQuery;
      if (!jq) return;
      const $s = jq(".js-slider-carousel").first();
      try { $s.trigger("stop.owl.autoplay"); } catch {}
      try { $s.data("owl.carousel")?.to(0, 0); } catch {}
    }).catch(() => {});
    await page.waitForTimeout(700);
  }

  if (wantSlide) {
    await page.waitForFunction((sels) => sels.some((s) => document.querySelectorAll(s).length > 0), { timeout: 15000 }, DOTS).catch(() => {});
    await page.evaluate(({ title, sels, titleSel }) => {
      const norm = (s) => (s || "").replace(/\s+/g, " ").trim().toLowerCase();
      const slides = [...document.querySelectorAll("[class*='slider__item'], .ecx-slide, .owl-item")];
      const idx = slides.findIndex((s) => norm(s.querySelector(titleSel)?.textContent) === norm(title));
      if (idx < 0) return;
      for (const sel of sels) {
        const dots = [...document.querySelectorAll(sel)];
        if (dots.length > idx) { dots[idx].click(); return; }
      }
    }, { title: wantSlide, sels: DOTS, titleSel: SLIDE_TITLE }).catch(() => {});
    await page.waitForTimeout(900);
  }

  await page.evaluate(async () => {
    const step = Math.round(window.innerHeight * 0.7);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 100));
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 300));
  });

  // Ảnh hero phải vẽ xong, nếu không bên chậm hơn ra khung trống.
  await page.waitForFunction(() => {
    const im = document.querySelector(".c-ip-slider__item img, [class*='slider'] img");
    return !im || (im.complete && im.naturalWidth > 0);
  }, { timeout: 20000 }).catch(() => {});

  // decode() không bao giờ resolve với ảnh lỗi → luôn bọc timeout.
  await page.evaluate(async () => {
    const cap = (p, ms) => Promise.race([p.catch(() => {}), new Promise((r) => setTimeout(r, ms))]);
    await cap(document.fonts?.ready ?? Promise.resolve(), 4000);
    await cap(Promise.all([...document.images].map((im) => (im.decode ? im.decode() : Promise.resolve()))), 6000);
    await new Promise((r) => setTimeout(r, 300));
  }).catch(() => {});

  const shown = await page.evaluate((sel) => {
    const active = document.querySelector(".owl-item.active" + " " + sel);
    const any = document.querySelector(sel);
    return ((active || any)?.textContent || "").replace(/\s+/g, " ").trim();
  }, SLIDE_TITLE).catch(() => "");

  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.screenshot({ path: file, fullPage: true });
  await page.close();
  return { height, shown };
}

async function diffPct(fileA, fileB, skipTop = 0) {
  const page = await b.newPage();
  const toData = (f) => `data:image/png;base64,${fs.readFileSync(f).toString("base64")}`;
  const res = await page.evaluate(async ([ua, ub, skip]) => {
    const load = (u) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
    const [ia, ib] = await Promise.all([load(ua), load(ub)]);
    const W = Math.min(ia.width, ib.width);
    const H = Math.min(ia.height, ib.height, 30000);
    const grab = (img) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.drawImage(img, 0, 0); return g.getImageData(0, 0, W, H).data; };
    const A = grab(ia), B = grab(ib);
    let diff = 0;
    const bands = new Array(Math.ceil(H / 200)).fill(0);
    for (let y = skip; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 40) { diff++; bands[Math.floor(y / 200)]++; }
      }
    }
    const worst = bands.map((n, i) => ({ y: i * 200, pct: (n / (W * 200)) * 100 })).sort((p, q) => q.pct - p.pct).slice(0, 5);
    return { pct: (diff / (W * Math.max(1, H - skip))) * 100, ha: ia.height, hb: ib.height, worst };
  }, [toData(fileA), toData(fileB), Math.max(0, Math.round(skipTop))]);
  await page.close();
  return res;
}

for (const w of WIDTHS) {
  const fa = path.join(OUT, `orig-${w}.png`);
  const fb = path.join(OUT, `clone-${w}.png`);
  const o = await capture(ORIG, fa, w, { freeze: SYNC });
  const cloneUrl = SYNC ? `${CLONE}${CLONE.includes("?") ? "&" : "?"}ecx-motion=off` : CLONE;
  const c = await capture(cloneUrl, fb, w, { wantSlide: SYNC ? o.shown : null });
  const r = await diffPct(fa, fb, SKIP_TOP);
  console.log(`\n${w}px: ${r.pct.toFixed(2)}% khác  (cao gốc ${o.height} / theme ${c.height})`);
  console.log(`  slide gốc="${o.shown}"`);
  console.log("  vùng lệch nặng nhất:", r.worst.map((x) => `y=${x.y} ${x.pct.toFixed(0)}%`).join("  "));
  console.log(`  ảnh: ${fa} | ${fb}`);
}
await b.close();
