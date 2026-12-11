import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { renderContent, type RenderContext } from "../src/rich";

// Hàng bảng có khoảng cách trong: <tr> không nhận padding → website sinh CSS đẩy padding xuống các ô (giống khung soạn)
const site = { name: "Test", url: "https://example.com", locale: "vi" } as never;
const cell = (t: string) => ({ type: "tableCell", attrs: {}, content: [{ type: "paragraph", attrs: {}, content: [{ type: "text", text: t }] }] });

test("hàng bảng: padding của hàng thành padding của các ô", async () => {
  const ctx: RenderContext = { site, resolve: { shortcode: async () => null, block: async () => null }, styles: new Map() };
  const doc = { type: "doc", content: [{ type: "table", attrs: {}, content: [{ type: "tableRow", attrs: { style: { padding: "23px" } }, content: [cell("A"), cell("B")] }] }] };
  const html = renderToStaticMarkup(<>{await renderContent(doc, ctx)}</>);
  const css = [...ctx.styles!.values()].join("");
  const cls = html.match(/<tr[^>]*class="[^"]*(ecx-s-[a-z0-9]+)/)?.[1];
  assert.ok(cls, html);
  assert.ok(css.includes(`.${cls}>:is(td,th){padding-top:23px;padding-bottom:23px}`), css);
  assert.ok(css.includes(`.${cls}>:is(td,th):where(:first-child){padding-left:23px}`), css);
});
