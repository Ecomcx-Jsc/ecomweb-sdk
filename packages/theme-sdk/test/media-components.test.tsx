import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { Carousel, Embed, Icon } from "../src/media-components";

test("Icon: tên có trong bảng → <svg>; tên lạ → không ra gì", () => {
  assert.match(renderToStaticMarkup(<Icon name="check" size={20} className="i" />), /^<svg[^>]*width="20"[^>]*class="i"|^<svg[^>]*class="i"[^>]*width="20"/);
  assert.equal(renderToStaticMarkup(<Icon name="khong-co-icon-nay" />), "");
});

test("Embed: link YouTube → khung giữ tỉ lệ + iframe lười tải; link lạ → null", () => {
  const html = renderToStaticMarkup(<Embed url="https://www.youtube.com/watch?v=dQw4w9WgXcQ" className="video" />);
  assert.match(html, /class="video"/);
  assert.match(html, /aspect-ratio/);
  assert.match(html, /<iframe src="https:\/\/www\.youtube[^"]*dQw4w9WgXcQ[^"]*"[^>]*loading="lazy"/);
  assert.equal(renderToStaticMarkup(<Embed url="https://example.com/abc" />), "");
  assert.equal(renderToStaticMarkup(<Embed url={undefined} />), "");
});

test("Carousel: mỗi con một slide; không có con → không ra gì", () => {
  const html = renderToStaticMarkup(<Carousel perView={2} label="Tin"><div>a</div><div>b</div><div>c</div></Carousel>);
  for (const t of ["a", "b", "c"]) assert.ok(html.includes(`<div>${t}</div>`));
  assert.match(html, /ecx-carousel/);
  assert.equal(renderToStaticMarkup(<Carousel>{null}</Carousel>), "");
});
