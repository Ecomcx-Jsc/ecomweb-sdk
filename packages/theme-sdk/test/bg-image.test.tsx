import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { BgImg, bgImageCss } from "../src/image";
import type { Media } from "../src/types";

const sz = (w: number, h = Math.round(w * 0.5625)) => ({ url: `/u/a-${w}.jpg`, width: w, height: h });
const media = (extra: Record<string, ReturnType<typeof sz>> = {}): Media => ({
  id: 7, url: "/u/a.jpg", fileName: "a.jpg", mimeType: "image/jpeg", size: 1, width: 3000, height: 1688, alt: "", caption: "",
  sizes: { medium: sz(300), medium_large: sz(768), large: sz(1024), ...extra },
});

test("bgImageCss: mốc theo cỡ có thật, thêm một cỡ thì tự có thêm mốc", () => {
  const a = bgImageCss(media(), ".x", "2048x2048");
  assert.match(a, /^\.x\{background-image:url\("\/u\/a-300\.jpg"\)\}/);
  assert.match(a, /@media \(min-width:301px\)\{\.x\{background-image:url\("\/u\/a-768\.jpg"\)\}\}/);
  const b = bgImageCss(media({ "1536x1536": sz(1536) }), ".x", "1536x1536");
  assert.ok(b.includes("/u/a-1536.jpg") && !a.includes("/u/a-1536.jpg"));
});

test("bgImageCss: không có cỡ nào (SVG / ảnh nhỏ) vẫn có một ảnh nền; không có media → rỗng", () => {
  const m = { ...media(), sizes: {} };
  assert.equal(bgImageCss(m, ".x"), '.x{background-image:url("/u/a.jpg")}');
  assert.equal(bgImageCss(null, ".x"), "");
});

test("BgImg: điểm lấy nét của ảnh → background-position; không chọn thì không đặt gì; style truyền vào thắng", () => {
  assert.match(renderToStaticMarkup(<BgImg media={{ ...media(), focalX: 0.25, focalY: 0.8 }} />), /style="background-position:25% 80%"/);
  assert.doesNotMatch(renderToStaticMarkup(<BgImg media={media()} />), /style=/);
  assert.match(renderToStaticMarkup(<BgImg media={{ ...media(), focalX: 0.25, focalY: 0.8 }} style={{ backgroundPosition: "top" }} />), /style="background-position:top"/);
});

test("BgImg: class theo ảnh + <style> kèm theo", () => {
  const html = renderToStaticMarkup(<BgImg media={media()} className="hero">hi</BgImg>);
  assert.match(html, /class="cms-bg-7-large hero"/);
  assert.match(html, /<style>\.cms-bg-7-large\{background-image/);
  assert.equal(renderToStaticMarkup(<BgImg>x</BgImg>), "<div>x</div>"); // không tự đặt cover / center: CSS do theme quyết định
});
