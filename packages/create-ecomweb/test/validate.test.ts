import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { narrowCmsUpperBound } from "../lib/validate.mjs";

// requires.cms: core chỉ chặn cài khi core quá cũ / khác major; giới hạn trên hẹp trong cùng major làm core cũ (< 1.20) từ chối cài
// gói vẫn tương thích → CLI nhắc tác giả để mở tới major kế tiếp.
test("cảnh báo giới hạn trên hẹp hơn hết major", () => {
  for (const r of [">=1.6.0 <1.9.1", ">=1.6.0 <=1.9.0", "~1.6.0"]) assert.match(narrowCmsUpperBound(r), />=1\.6\.0 <2\.0\.0/, r);
});

test("không cảnh báo khoảng mở tới major kế tiếp", () => {
  for (const r of [">=1.6.0 <2.0.0", "^1.6.0", ">=1.8.0", "*"]) assert.equal(narrowCmsUpperBound(r), null, r);
});

test("SEO: template khối không có H1, hoặc nhiều H1 (header có tên website là H1) → cảnh báo; khung mới tạo đạt chuẩn", async () => {
  const { seoStructure } = await import("../lib/validate.mjs");
  const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "seo-"));
  mkdirSync(join(dir, "templates")); mkdirSync(join(dir, "parts"));
  const doc = (...content: unknown[]) => JSON.stringify({ version: 1, blocks: [{ type: "richtext", data: { type: "doc", content } }] });
  writeFileSync(join(dir, "parts", "header.json"), doc({ type: "siteTitle", attrs: { level: 1 } }));
  writeFileSync(join(dir, "templates", "single.json"), doc({ type: "templatePart", attrs: { slug: "header" } }, { type: "postTitle" }));
  writeFileSync(join(dir, "templates", "index.json"), doc({ type: "query", content: [{ type: "postTemplate", content: [{ type: "postTitle", attrs: { level: 1 } }] }] }));
  writeFileSync(join(dir, "templates", "page.json"), doc({ type: "postTitle" }, { type: "postContent" }));
  const w = seoStructure(dir);
  assert.ok(w.some((x: string) => x.includes("single.json có 2 thẻ H1")));
  assert.ok(w.some((x: string) => x.includes("index.json không có thẻ H1")), "tiêu đề trong vòng lặp bài không tính là H1 của trang");
  assert.ok(!w.some((x: string) => x.includes("page.json")));
});

test("theme.json › blocks: tên phải bắt đầu bằng slug của theme, không trùng, content hợp lệ", async () => {
  const { validate } = await import("../lib/validate.mjs");
  const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const make = (blocks: unknown) => {
    const dir = mkdtempSync(join(tmpdir(), "tb-"));
    mkdirSync(join(dir, "templates"));
    writeFileSync(join(dir, "templates", "index.tsx"), "export default () => null;");
    writeFileSync(join(dir, "theme.json"), JSON.stringify({ name: "T", slug: "demo", version: "1.0.0", requires: { cms: ">=1.0.0" }, editing: "blocks", blocks }));
    return validate(dir).errors as string[];
  };
  assert.ok(!make([{ name: "demo/mega-menu", title: "Mega", content: "none" }]).some((e) => e.startsWith("blocks")));
  assert.ok(make([{ name: "other/mega", title: "x" }]).some((e) => e.includes('phải có dạng "demo/ten-khoi"')));
  assert.ok(make([{ name: "demo/a" }, { name: "demo/a" }]).some((e) => e.includes("trùng tên")));
  assert.ok(make([{ name: "demo/a", content: "html" }]).some((e) => e.includes("không hợp lệ")));
  assert.ok(make("x").some((e) => e.includes("phải là mảng")));
});

test("settings[].preset chỉ cho ô color, tên màu hợp lệ", async () => {
  const { validate } = await import("../lib/validate.mjs");
  const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const make = (settings: unknown) => {
    const dir = mkdtempSync(join(tmpdir(), "ps-"));
    mkdirSync(join(dir, "templates"));
    writeFileSync(join(dir, "templates", "index.tsx"), "export default () => null;");
    writeFileSync(join(dir, "theme.json"), JSON.stringify({ name: "T", slug: "demo", version: "1.0.0", requires: { cms: ">=1.0.0" }, settings }));
    return validate(dir).errors as string[];
  };
  assert.ok(!make([{ key: "brand", type: "color", label: "Màu", preset: "primary" }]).some((e) => e.includes("preset")));
  assert.ok(make([{ key: "brand", type: "text", label: "Màu", preset: "primary" }]).some((e) => e.includes("preset")));
  assert.ok(make([{ key: "brand", type: "color", label: "Màu", preset: "Primary Colour" }]).some((e) => e.includes("preset")));
});

test("quyền \"ai\" trong plugin.json hợp lệ; quyền lạ vẫn bị báo", async () => {
  const { validate } = await import("../lib/validate.mjs");
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const check = (permissions: string[]) => {
    const dir = mkdtempSync(join(tmpdir(), "perm-"));
    writeFileSync(join(dir, "plugin.json"), JSON.stringify({ name: "Demo", slug: "demo", version: "1.0.0", permissions }));
    return validate(dir).errors.filter((e: string) => e.startsWith("Quyền không hợp lệ"));
  };
  assert.deepEqual(check(["ai", "network"]), []);
  assert.equal(check(["ai", "hack"]).length, 1);
});

test('plugin.json › "ai": thiếu → nhắc (Store bắt buộc), sai kiểu → lỗi, đủ → không nhắc', async () => {
  const { validate } = await import("../lib/validate.mjs");
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const run = (ai: unknown) => {
    const dir = mkdtempSync(join(tmpdir(), "ai-"));
    writeFileSync(join(dir, "plugin.json"), JSON.stringify({ name: "P", slug: "p-ai", version: "1.0.0", requires: { cms: ">=1.7.0 <2.0.0" }, settings: { g: { title: "G", fields: [{ key: "a", type: "text", label: "A" }] } }, ...(ai === undefined ? {} : { ai }) }));
    return validate(dir);
  };
  assert.ok(run(undefined).warnings.some((w: string) => w.includes('Thiếu mục "ai"')));
  assert.ok(run(5).errors.some((e: string) => e.includes('"ai" phải là object')));
  assert.ok(run({ summary: "x", keywords: "shop" }).errors.some((e: string) => e.includes("ai.keywords")));
  const ok = run({ summary: "Cửa hàng: sản phẩm, giỏ hàng, thanh toán", useWhen: ["web bán hàng"], provides: "block productGrid" });
  assert.ok(!ok.warnings.some((w: string) => w.includes("ai") && !w.includes("chức năng có khai quyền")), ok.warnings.join("\n"));
});

test("token v1: theme thiếu token bắt buộc / CSS có mã màu cố định → cảnh báo (không chặn)", async () => {
  const { themeTokens, hardcodedColors } = await import("../lib/validate.mjs");
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "tok-"));
  writeFileSync(join(dir, "styles.css"), ":root{--x:#fff;--ecx-color-border:#ddd}\na{color:var(--ecx-color-link,#2563eb)}\n.b{color:#123456}");
  const w = themeTokens(dir, { styles: { colors: { primary: "#000", accent: "#111", text: "#222", background: "#fff", surface: "#eee", muted: "#666" }, fonts: { body: "x" } } });
  assert.equal(w.length, 1);
  assert.match(w[0], /fonts\.heading/);
  assert.doesNotMatch(w[0], /colors\.border/, "biến CSS --ecx-color-border tính là đã điền");
  const h = hardcodedColors(dir);
  assert.match(h[0], /styles\.css \(1\)/, "chỉ #123456: :root và fallback var() không tính");
});

test("token v1: theme con thừa hưởng token của theme cha nằm cạnh; cha là theme lõi (không có ở đây) → không cảnh báo", async () => {
  const { themeTokens } = await import("../lib/validate.mjs");
  const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const root = mkdtempSync(join(tmpdir(), "tok-parent-"));
  mkdirSync(join(root, "base")); mkdirSync(join(root, "child"));
  writeFileSync(join(root, "base", "theme.json"), JSON.stringify({ slug: "base", styles: { colors: { primary: "#000", accent: "#111", text: "#222", background: "#fff", surface: "#eee", muted: "#666" }, fonts: { body: "x" } } }));
  writeFileSync(join(root, "base", "styles.css"), ":root{--ecx-color-border:#ddd;--ecx-font-family-heading:serif}");
  assert.deepEqual(themeTokens(join(root, "child"), { parent: "base", styles: {} }), []);
  assert.deepEqual(themeTokens(join(root, "child"), { parent: "default" }), [], "cha là theme lõi của CMS");
  assert.equal(themeTokens(join(root, "child"), { styles: {} }).length, 1, "không có cha → vẫn cảnh báo");
});

test("file \"use client\" import giá trị từ entry chính của theme SDK → cảnh báo; import type hoặc từ /client → không", async () => {
  const { clientImportsServerEntry } = await import("../lib/validate.mjs");
  const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "client-entry-"));
  mkdirSync(join(dir, "components"));
  writeFileSync(join(dir, "components", "Bad.tsx"), '"use client";\nimport type { Site } from "@ecomcx/ecomweb-theme-sdk";\nimport { Link, type MenuItem } from "@ecomcx/ecomweb-theme-sdk";\n');
  writeFileSync(join(dir, "components", "Ok.tsx"), '"use client";\nimport type { Site } from "@ecomcx/ecomweb-theme-sdk";\nimport { Link } from "@ecomcx/ecomweb-theme-sdk/client";\n');
  writeFileSync(join(dir, "components", "Server.tsx"), 'import { Link, getPosts } from "@ecomcx/ecomweb-theme-sdk";\n');
  const w: string[] = clientImportsServerEntry(dir);
  assert.equal(w.length, 1, w.join("\n"));
  assert.match(w[0]!, /^components\/Bad\.tsx:3: .*import Link từ/);
});

test("frontend plugin khai báo kiểu toàn cục (declare global) → cảnh báo; ép kiểu cục bộ / comment → không", async () => {
  const { globalAugmentations } = await import("../lib/validate.mjs");
  const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "aug-"));
  mkdirSync(join(dir, "frontend"));
  writeFileSync(join(dir, "frontend", "ok.tsx"), "// không declare global ở đây\nconst t = () => (window as unknown as { turnstile?: unknown }).turnstile;\n");
  assert.deepEqual(globalAugmentations(dir, "frontend/index.tsx"), []);
  writeFileSync(join(dir, "frontend", "bad.tsx"), "type T = {};\ndeclare global { interface Window { turnstile?: T } }\n");
  const w = globalAugmentations(dir, "frontend/index.tsx");
  assert.equal(w.length, 1);
  assert.match(w[0], /bad\.tsx:2/);
});

test("quyền network:* và auth:signin hợp lệ; network:* có cảnh báo nhẹ", async () => {
  const { validate } = await import("../lib/validate.mjs");
  const { mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const mk = (permissions: string[]) => {
    const dir = mkdtempSync(join(tmpdir(), "perm-"));
    mkdirSync(join(dir, "backend"));
    writeFileSync(join(dir, "backend", "A.cs"), "class A {}");
    writeFileSync(join(dir, "plugin.json"), JSON.stringify({ name: "X", slug: "perm-x", version: "1.0.0", requires: { cms: ">=1.52.0" }, backend: { sources: ["backend/A.cs"], assembly: "backend/A.dll" }, permissions }));
    return validate(dir);
  };
  const ok = mk(["network:*", "auth:signin"]);
  assert.ok(!ok.errors.some((e: string) => e.includes("Quyền không hợp lệ")), ok.errors.join("|"));
  assert.ok(ok.warnings.some((w: string) => w.includes("network:*") && w.includes("network:<domain>")));
  assert.ok(!mk(["auth:signin"]).warnings.some((w: string) => w.includes("network:*")));
  const bad = mk(["auth:bogus"]);
  assert.ok(bad.errors.some((e: string) => e.includes("network:*") && e.includes("auth:signin")));
});

test("AddSingleton cho lớp nhận IPluginSettings/IPluginDb/DbContext → cảnh báo; AddScoped hoặc lớp khác thì không", async () => {
  const { singletonScopedDeps } = await import("../lib/validate.mjs");
  const { mkdtempSync, writeFileSync, mkdirSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "sing-"));
  mkdirSync(join(dir, "backend"));
  writeFileSync(join(dir, "backend", "P.cs"), `
public class A { public A(IPluginSettings s) {} }
public class B { public B(IPluginDb db, int x) {} }
public class C { public C(MyDbContext db) {} }
public class D { public D(ILogger l) {} }
public class E { public E(IPluginDb db) {} }
public class Reg { void R(IServiceCollection s) {
  s.AddSingleton<IA, A>(); s.AddSingleton<B>(); s.AddSingleton<C>(); s.AddSingleton<D>(); s.AddScoped<E>();
  // s.AddSingleton<E>();
} }`);
  const w: string[] = singletonScopedDeps(dir, null);
  assert.equal(w.length, 3, w.join("\n"));
  assert.ok(w.every((x) => x.includes("AddScoped")));
  assert.ok(!w.some((x) => x.includes("<D>") || x.includes("<E>")));
});

test("pack: loại DLL core đã có, giữ DLL riêng của plugin", async () => {
  // @ts-expect-error — .mjs không có .d.ts
  const { isCoreProvided } = await import("../lib/pack.mjs");
  for (const f of ["Cms.Plugin.Sdk.dll", "Cms.Core.dll", "Microsoft.EntityFrameworkCore.dll", "Microsoft.EntityFrameworkCore.Relational.dll", "Npgsql.dll", "Npgsql.EntityFrameworkCore.PostgreSQL.dll", "Microsoft.EntityFrameworkCore.xml"])
    assert.ok(isCoreProvided(f), f);
  for (const f of ["MyPlugin.dll", "Markdig.dll", "CsvHelper.dll", "MyPlugin.deps.json", "Microsoft.Azure.Foo.dll", "System.Linq.Dynamic.Core.dll", "Microsoft.Extensions.Http.Resilience.dll", "CmsPlugin.Helper.dll"])
    assert.ok(!isCoreProvided(f), f);
});
