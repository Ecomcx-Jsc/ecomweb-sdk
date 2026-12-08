import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { FieldBgImg, FieldImg, mediaId, resolveMedia, resolveMediaList } from "../src/field-image";
import { Img } from "../src/image";

const sz = (w: number) => ({ url: `/u/a-${w}.jpg`, width: w, height: Math.round(w * 0.5625) });
const M = (id: number) => ({ id, url: `/u/${id}.jpg`, fileName: "a", mimeType: "image/jpeg", size: 1, width: 3000, height: 1688, alt: "", caption: "", sizes: { medium: sz(300), large: sz(1024) } });
const calls: URL[] = [];
globalThis.fetch = (async (input: RequestInfo | URL) => {
  const u = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  calls.push(u);
  const ids = (u.searchParams.get("include") ?? "").split(",").filter(Boolean).map(Number);
  return new Response(JSON.stringify({ items: ids.filter((i) => i !== 404).map(M), total: ids.length, page: 1, totalPages: 1 }), { headers: { "content-type": "application/json" } });
}) as typeof fetch;

test("mediaId: số, chuỗi số, {id}; URL hoặc rác → null", () => {
  assert.equal(mediaId(7), 7);
  assert.equal(mediaId("7"), 7);
  assert.equal(mediaId({ id: 7, url: "/x" }), 7);
  assert.equal(mediaId({ id: "7" }), 7);
  for (const v of ["/u/a.jpg", "https://x/y.jpg", 0, -1, 1.5, null, undefined, {}, { url: "/x" }, "7; drop"]) assert.equal(mediaId(v), null);
});

test("resolveMedia: tra theo id; Media sẵn có không gọi API; không có id → null", async () => {
  calls.length = 0;
  assert.equal((await resolveMedia({ id: 9, url: "/u/9.jpg" }))?.id, 9);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]!.searchParams.get("include"), "9");
  assert.equal((await resolveMedia(M(5)))?.id, 5);
  assert.equal(calls.length, 1);
  assert.equal(await resolveMedia("/u/a.jpg"), null);
  assert.equal(calls.length, 1);
});

test("resolveMediaList: một lần gọi, đúng thứ tự, trùng id gộp, id không còn → null", async () => {
  calls.length = 0;
  const r = await resolveMediaList([3, { id: 1 }, 3, "/ngoai.jpg", 404]);
  assert.deepEqual(r.map((m) => m?.id ?? null), [3, 1, 3, null, null]);
  assert.equal(calls.length, 1);
});

test("FieldImg: giá trị {id,url} → <picture>/srcset đủ cỡ; chỉ URL → <img> thường; rỗng → không có gì", async () => {
  const withId = renderToStaticMarkup(await FieldImg({ value: { id: 2, url: "/u/2.jpg" }, size: "large", alt: "x" }));
  assert.match(withId, /srcSet="\/u\/a-300\.jpg 300w, \/u\/a-1024\.jpg 1024w"/);
  const urlOnly = renderToStaticMarkup(await FieldImg({ value: "https://cdn/x.jpg", alt: "y" }));
  assert.match(urlOnly, /^<img src="https:\/\/cdn\/x\.jpg"/);
  assert.equal(renderToStaticMarkup((await FieldImg({ value: undefined })) ?? <></>), "");
});

test("FieldBgImg: có id → mốc theo cỡ thật; chỉ URL → một background-image", async () => {
  const a = renderToStaticMarkup(await FieldBgImg({ value: 4, className: "hero" }));
  assert.match(a, /<style>\.cms-bg-4-large\{background-image:url\("\/u\/a-300\.jpg"\)\}/);
  const b = renderToStaticMarkup(await FieldBgImg({ value: "/u/x y.jpg" }));
  assert.match(b, /background-image:url\(&quot;\/u\/x%20y\.jpg&quot;\)|background-image:url\("\/u\/x%20y\.jpg"\)/);
});

test("Img priority: kèm preload ảnh (link rel=preload as=image, imagesrcset)", () => {
  const html = renderToStaticMarkup(<html><head /><body><Img media={M(1)} size="large" priority sizes="100vw" /></body></html>);
  assert.match(html, /<link rel="preload" as="image"[^>]*imageSrcSet="\/u\/a-300\.jpg 300w, \/u\/a-1024\.jpg 1024w"/);
  assert.doesNotMatch(renderToStaticMarkup(<html><head /><body><Img media={M(1)} size="large" /></body></html>), /rel="preload"/);
});
