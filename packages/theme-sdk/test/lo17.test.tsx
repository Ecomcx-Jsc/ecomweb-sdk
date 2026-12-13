import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import type { Site } from "../src/types";
import { renderContent, type RenderContext } from "../src/rich";
import { CommentList } from "../src/client";

const site = { title: "T", tagline: "", url: "http://x", locale: "vi", timezone: "UTC", dateFormat: "dd/MM/yyyy", timeFormat: "", postsPerPage: 10, menus: {}, themeSettings: {} } as unknown as Site;
const Plug = ({ data }: { data: Record<string, unknown> }) => <section className="plug">{String(data.title ?? "")}</section>;
const ctx = (): RenderContext => ({ site, resolve: { shortcode: async () => null, block: async (t: string) => (t === "acme/plug" ? (Plug as never) : null) } });
const html = async (blocks: unknown[]) => renderToStaticMarkup(<>{await renderContent({ blocks }, ctx())}</>);

test("khối plugin: data.className / blockStyle lên phần tử ngoài cùng", async () => {
  const out = await html([{ type: "acme/plug", data: { title: "x", className: "mx-fade-up mx-v6", blockStyle: "card" } }]);
  assert.equal(out, '<div class="ecx-is-card mx-fade-up mx-v6"><section class="plug">x</section></div>');
});

test("khối plugin: không có className → không bọc thêm; blockStyle xấu bị bỏ", async () => {
  assert.equal(await html([{ type: "acme/plug", data: { title: "x" } }]), '<section class="plug">x</section>');
  const bad = await html([{ type: "acme/plug", data: { title: "x", blockStyle: 'a"b' } }]);
  assert.ok(!bad.includes("ecx-is-"), bad);
});

test("bình luận: không avatarUrl → avatar chữ cái đầu, không <img>, không dịch vụ ngoài", () => {
  const c = (extra: object) => ({ id: 1, postId: 5, parentId: null, authorName: "đức", content: "Hi", createdAt: "2026-11-05T00:00:00Z", status: "approved", replies: [], avatarUrl: null, ...extra });
  const out = renderToStaticMarkup(<CommentList comments={[c({}) as never]} site={site as never} avatarSize={48} />);
  assert.match(out, /avatar-initial[^>]*>Đ<\/span>/);
  assert.match(out, /width:48px;height:48px;border-radius:50%/);
  assert.ok(!out.includes("<img") && !out.includes("gravatar"), out);
  assert.match(renderToStaticMarkup(<CommentList comments={[c({ authorName: "  " }) as never]} site={site as never} />), />\?<\/span>/);
  assert.match(renderToStaticMarkup(<CommentList comments={[c({ avatarUrl: "/a.png" }) as never]} site={site as never} />), /<img[^>]*src="\/a.png"/);
});
