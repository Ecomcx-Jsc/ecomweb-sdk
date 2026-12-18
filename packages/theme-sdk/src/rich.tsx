import { Fragment, cloneElement, createElement, isValidElement, type ComponentType, type CSSProperties, type ReactElement, type ReactNode } from "react";
import { ICON_LIBRARY } from "@ecomcx/ecomweb-content/icon-library";
import { iconSvg } from "./icon-svg";
import { sizedImage, lottieConfig, BINDING_URL_ATTRS, CORE_BINDABLE, registerIconLibrary, tableClass, blockBgVideo, typedConfig, coverVideo, scheduleVisible, normalizeStyle, imageFx, countdownRules, testimonialsConfig, testimonialsVars, popupClass, popupConfig, popupPlayStyle, popupVars, carouselConfig, DYNAMIC_NODES, TEXT_SIZES, countdownTarget, nodeText, buttonIcon, widgetMarkup, tabsClass, formSizeClass, type WidgetEl, widthClass, blockCitation, blockShell, buttonWrapShell, coverParts, linkRel, colorCss, embedCustom, embedInfo, motionClasses, normalizeContent, safeUrl, spacingValue, styleClass, styleCss, tableRowCss, controlsCss, CORE_CONTROLS, type BlockControls, type BlockStyle, type Block, type BlockDefinition, type ContentDoc, type RichNode } from "@ecomcx/ecomweb-content";
import type { BlockProps, Post, ResolveResult, ShortcodeProps, Site, BlockAsset } from "./types";
import { cx } from "./utils";
import { SOCIAL_ICONS } from "./social-icons";
import { GalleryThumbsClient, AudienceGate, TypedText, BgVideo, PopupClient, LottieClient, CarouselClient, CountdownClient, FormBlockClient, LightboxClient, Link, TabsClient, TocSpy } from "./client";
import { CounterClient } from "./counter-client";
import { AssetScript } from "./browser";
import { getT } from "./i18n";
import { Slot } from "./components";
import { getSlotItems } from "./runtime";

/**
 * Vẽ nội dung (định dạng của CMS — @ecomcx/ecomweb-content) thành React, không phụ thuộc trình soạn.
 * Hàm thuần: shortcode/khối của plugin tra qua `resolve`, bọc lỗi qua `boundary` → test được không cần Next/runtime.
 */
export interface RenderContext {
  site: Site;
  post?: Post | null;
  resolve: {
    shortcode(name: string): Promise<ComponentType<ShortcodeProps> | null>;
    /** Khối của plugin: khối cấp cao nhất và nút trong nội dung soạn thảo dùng chung một renderer (definePlugin → blocks). */
    block(type: string): Promise<ComponentType<BlockProps> | null>;
  };
  /** Filter "block.render": plugin bọc / thay phần tử đã vẽ của MỌI khối (kể cả khối lõi). Chỉ có khi có plugin đăng ký filter này. */
  filterBlock?(node: Node, el: ReactNode): Promise<ReactNode>;
  /** Bọc component của plugin (lỗi chỉ ẩn phần đó). Mặc định: không bọc. */
  boundary?(name: string, key: string, el: ReactNode): ReactNode;
  /** Khối của plugin (defineBlock) — chuẩn hoá thuộc tính + nâng phiên bản khối lưu bằng bản cũ. */
  blocks?: readonly BlockDefinition[];
  /** Chữ giao diện (vd "Tải tệp", "Mục lục"). */
  labels?: { download?: string; toc?: string };
  /** Ngữ cảnh template: trang đang xem (khối động postTitle, postContent, query… đọc từ đây). Không có = đang vẽ nội dung bài. */
  data?: ResolveResult;
  /** Vẽ khối động (@ecomcx/ecomweb-content DYNAMIC_NODES). Không có → khối động bị bỏ qua. */
  dynamic?(node: RenderNode, key: string, ctx: RenderContext, children: (ctx: RenderContext, nodes?: RenderNode[]) => Promise<ReactNode[]>): Promise<ReactNode>;
  /** Tên nhóm của khối accordion đang vẽ: các `details` con dùng chung `name` để mở một mục thì mục khác đóng. */
  accordion?: string;
  /** 1.26: thẻ bọc tiêu đề mục accordion (div | h2–h6). */
  accTag?: string;
  /** Bài của vòng lặp `query` gần nhất (+ dữ liệu phân trang khi dùng danh sách của trang). */
  query?: { posts: Post[]; data?: ResolveResult; pageParam?: string };
  /** Nội dung template part theo slug (khối templatePart). */
  parts?(slug: string): Promise<ContentDoc | null>;
  partDepth?: number;
  /** Nội dung mẫu đồng bộ theo id (khối syncedPattern). */
  pattern?(ref: number): Promise<ContentDoc | null>;
  /** Plugin thay vùng (definePlugin → regions): nhận bản template part đã vẽ, trả bản thay thế. Không có = giữ nguyên. */
  region?(name: string, fallback: ReactNode): Promise<ReactNode>;
  /** Ô điều khiển khai CSS của plugin (definePlugin → blockControls): class `ecx-c-…` + CSS gom chung với kiểu dáng khối. */
  controls?: readonly BlockControls[];
  /** Khối plugin nhận ở trình duyệt (definePlugin → readyBlocks, onBlockReady): loại khối / "*" → thuộc tính đưa vào data-ecx-attrs. */
  ready?: Readonly<Record<string, readonly string[]>>;
  /** Script / stylesheet nạp theo nhu cầu (definePlugin → assets): chỉ in khi nội dung có khối / class tương ứng. */
  assets?: readonly BlockAsset[];
  /** (nội bộ) loại khối + class đã vẽ trong lần renderContent ngoài cùng — chọn asset. */
  used?: { types: Set<string>; classes: Set<string> };
  /** CSS kiểu dáng khối (attrs.style) gom theo class — renderContent ngoài cùng tạo và xuất thành một thẻ <style>. */
  styles?: Map<string, string>;
  /** Đang vẽ bên trong nhóm nút (`buttons`): nút không bọc thêm đoạn văn. */
  inButtons?: boolean;
  /** Đang vẽ bên trong một liên kết (tiêu đề có link cả khối): link trong chữ chỉ giữ chữ — không lồng <a> trong <a>. */
  inLink?: boolean;
  /** Lấy giá trị của nguồn gắn dữ liệu (attrs.bindings). Không có → bỏ qua bindings (giữ nội dung gõ tay). */
  binding?(source: string, args: Record<string, string | number | boolean>, ctx: RenderContext): Promise<unknown>;
  /** Tiêu đề của bài (khối mục lục) — renderContent ngoài cùng tính. */
  headings?: Array<{ level: number; id: string; text: string }>;
  /** Chú thích của mark `footnote` trong nội dung đang vẽ (đánh số theo thứ tự xuất hiện). shortcut: chỉ gom trong một lần renderContent, mẫu đồng bộ lồng vào không có số. */
  footnotes?: { notes: Array<{ note: string; mark: object }>; prefix: string };
  /**
   * Đang xem bản nháp (Trình dựng / xem trực tiếp): gắn data-ecx-doc + data-ecx-path cho từng khối để khung soạn ở admin
   * biết người dùng bấm vào khối nào. `source` = tài liệu đang vẽ ("template:single", "part:header", "post:12", "pattern:3").
   */
  markBlocks?: boolean;
  source?: string;
  /** Khoá của khối richtext đang vẽ — đường dẫn khối = phần khoá sau nó (do renderBlock đặt). */
  pathRoot?: string;
  /** Mã của khối form đang vẽ (ô formField bên trong dùng làm tiền tố id). */
  form?: string;
}

// Renderer đọc thuộc tính một cách khoan dung (đã chuẩn hoá ở normalizeContent) → kiểu nới cho gọn
type Node = Omit<RichNode, "attrs" | "content" | "marks"> & { attrs?: Record<string, any>; content?: Node[]; marks?: Array<{ type: string; attrs?: Record<string, any> }> };
export type RenderNode = Node;
const DYNAMIC = new Set<string>(DYNAMIC_NODES);

const SHORTCODE = /^\s*\[([a-z0-9_-]+)((?:\s+[a-z0-9_-]+=(?:"[^"]*"|'[^']*'|[^\s\]]+))*)\s*\]\s*$/i;
const SHORTCODE_INLINE = /\[([a-z0-9_-]+)((?:\s+[a-z0-9_-]+=(?:"[^"]*"|'[^']*'|[^\s\]]+))*)\s*\]/gi;

function parseAttrs(raw: string) {
  const attrs: Record<string, string> = {};
  for (const m of raw.matchAll(/([a-z0-9_-]+)=(?:"([^"]*)"|'([^']*)'|([^\s\]]+))/gi)) attrs[m[1]] = m[2] ?? m[3] ?? m[4] ?? "";
  return attrs;
}

const SOCIAL: Record<string, string> = {
  facebook: "Facebook", x: "X", twitter: "X", instagram: "Instagram", youtube: "YouTube", tiktok: "TikTok", linkedin: "LinkedIn", zalo: "Zalo",
  github: "GitHub", threads: "Threads", pinterest: "Pinterest", telegram: "Telegram", messenger: "Messenger", email: "Email", website: "Website",
};

/** id của tiêu đề (neo cho mục lục): thuộc tính id, không thì chữ không dấu nối bằng gạch ngang. */
function headingId(node: Node): string {
  return node.attrs?.anchor ?? node.attrs?.id ?? plainText(node).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function collectHeadings(blocks: Block[]): Array<{ level: number; id: string; text: string }> {
  const out: Array<{ level: number; id: string; text: string }> = [];
  const walk = (n: Node) => {
    if (n.type === "heading") out.push({ level: Math.min(6, Math.max(1, Number(n.attrs?.level) || 2)), id: headingId(n), text: (typeof n.attrs?.tocTitle === "string" && n.attrs.tocTitle.trim()) || plainText(n) });
    else for (const c of n.content ?? []) walk(c);
  };
  for (const b of blocks) if (b.type === "richtext" && b.data) walk(b.data as Node);
  return out;
}

function collectFootnotes(blocks: Block[]): Array<{ note: string; mark: object }> {
  const out: Array<{ note: string; mark: object }> = [];
  const walk = (n: Node) => {
    for (const m of n.marks ?? []) if (m.type === "footnote" && typeof m.attrs?.note === "string" && m.attrs.note) out.push({ note: m.attrs.note, mark: m });
    for (const c of n.content ?? []) walk(c);
  };
  for (const b of blocks) if (b.type === "richtext" && b.data) walk(b.data as Node);
  return out;
}

function plainText(node: Node): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(plainText).join("");
}

/** Màu do người viết chọn (nhóm, chữ): chỉ nhận dạng màu CSS, không nhận chuỗi tuỳ ý (url(), dấu ;…). */
const COLOR = /^(#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([\d\s.,%deg/]+\)|[a-z]{3,20}|var\(--[\w-]+\))$/i;
const safeColor = (v: unknown) => (typeof v === "string" && COLOR.test(v.trim()) ? v.trim() : undefined);

const PADDING: Record<string, string> = { none: "0", small: "0.75rem", medium: "1.5rem", large: "3rem" };
const TONES: Record<string, string> = { info: "#1a597b", success: "#16a34a", warning: "#d97706", danger: "#dc2626" };

function alignStyle(attrs?: Record<string, any>): CSSProperties | undefined {
  return attrs?.textAlign && attrs.textAlign !== "left" ? { textAlign: attrs.textAlign } : undefined;
}

/** Vẽ khối theo vỏ markup dùng chung với trình soạn (@ecomcx/ecomweb-content › blockShell): thẻ / class / style cùng một nguồn. */
/** Liên kết phủ cả cột (1.26): nằm trên nội dung — khi có thì thứ khác trong cột không bấm được (như bộ khối lớn). */
function overlayLink(a: Record<string, any>): ReactNode {
  const href = safeUrl(a.href, "");
  return href ? <Link href={href} className="ecx-overlay-link" aria-label={a.linkLabel || undefined} style={{ position: "absolute", inset: 0, zIndex: 1 }} {...(a.linkTarget === "_blank" ? { target: "_blank", rel: "noopener noreferrer" } : {})} /> : null;
}

function shelled(type: string, a: Record<string, any>, key: string, children: ReactNode, extra?: Record<string, unknown>, parent?: { type: string; attrs?: Record<string, any> }): ReactNode {
  const sh = blockShell(type, a, parent)!;
  // Nút / khối có link: Link của SDK (link nội bộ chuyển trang không tải lại; link ngoài, tab mới, file vẫn là <a>)
  const tag = (sh.tag === "a" && typeof extra?.href === "string" ? Link : sh.tag) as string;
  return createElement(tag, { key, className: sh.className, ...extra, style: sh.style, ...sh.attrs }, children);
}


function renderMarks(text: ReactNode, marks: Node["marks"], key: string, ctx?: RenderContext): ReactNode {
  let out = text;
  for (const [i, m] of (marks ?? []).entries()) {
    const k = `${key}-m${i}`;
    switch (m.type) {
      case "bold": out = <strong key={k}>{out}</strong>; break;
      case "italic": out = <em key={k}>{out}</em>; break;
      case "underline": out = <u key={k}>{out}</u>; break;
      case "strike": out = <s key={k}>{out}</s>; break;
      case "code": out = <code key={k}>{out}</code>; break;
      case "footnote": {
        // 2 (v3): khối "Chú thích cuối trang" đã bỏ — dấu [n] giữ lại, nội dung chú thích hiện khi rê chuột
        const f = ctx?.footnotes;
        const n = f ? f.notes.findIndex((x) => x.mark === m) + 1 : 0;
        if (n > 0) out = <Fragment key={k}>{out}<sup className="ecx-footnote-ref" title={typeof m.attrs?.note === "string" ? m.attrs.note : undefined}>[{n}]</sup></Fragment>;
        break;
      }
      case "kbd": out = <kbd key={k}>{out}</kbd>; break;
      case "subscript": out = <sub key={k}>{out}</sub>; break;
      case "superscript": out = <sup key={k}>{out}</sup>; break;
      case "highlight": out = <mark key={k} style={m.attrs?.color ? { background: m.attrs.color } : undefined}>{out}</mark>; break;
      case "textStyle": {
        // Màu, cỡ chữ (tên → cỡ tương đối), kiểu chữ: chỉ nhận giá trị trong danh sách, giá trị lạ bị bỏ
        const size = m.attrs?.size && Object.hasOwn(TEXT_SIZES, m.attrs.size) ? TEXT_SIZES[m.attrs.size as keyof typeof TEXT_SIZES] : undefined;
        const transform = ["uppercase", "lowercase", "capitalize"].includes(m.attrs?.transform) ? m.attrs?.transform : undefined;
        const style = { ...(m.attrs?.color ? { color: m.attrs.color } : {}), ...(size ? { fontSize: size } : {}), ...(transform ? { textTransform: transform } : {}) };
        out = Object.keys(style).length ? <span key={k} style={style}>{out}</span> : out;
        break;
      }
      case "link": {
        const target = m.attrs?.target;
        const href = safeUrl(m.attrs?.href);
        out = ctx?.inLink ? out : href ? <Link key={k} href={href} target={target ?? undefined} rel={linkRel(m.attrs?.rel, target)}>{out}</Link> : <a key={k}>{out}</a>;
        break;
      }
    }
  }
  return out;
}

const SIDES = ["", "Top", "Right", "Bottom", "Left"];
/** Thuộc tính inline của renderer bị kiểu dáng khối thay thế (inline luôn thắng class → phải bỏ). */
function overridden(style: BlockStyle): string[] {
  const keys: string[] = [];
  if (style.padding) keys.push(...SIDES.map((x) => `padding${x}`));
  if (style.margin) keys.push(...SIDES.map((x) => `margin${x}`), "marginLeft", "marginRight");
  if (style.gap) keys.push("gap");
  if (style.width) keys.push("width");
  if (style.maxWidth) keys.push("maxWidth");
  if (style.fontSize) keys.push("fontSize");
  if (style.lineHeight) keys.push("lineHeight");
  if (style.fontWeight) keys.push("fontWeight");
  if (style.textAlign) keys.push("textAlign");
  if (style.color?.text) keys.push("color");
  if (style.color?.background || style.gradient || style.textGradient) keys.push("background", "backgroundColor");
  if (style.border) keys.push(...SIDES.map((x) => `border${x}`));
  if (style.radius) keys.push("borderRadius");
  return keys;
}

/**
 * Gắn kiểu dáng (class `ecx-s-…`), biến thể (`ecx-is-…`), class riêng và neo (id) của khối vào phần tử đã vẽ
 * (không có phần tử bọc ngoài → thêm div). Giá trị đã được normalizeContent kiểm.
 */
function decorate(el: ReactNode, a: Record<string, any>, key: string, ctx: RenderContext, type: string, ctrl?: { cls: string; css: string; self?: BlockStyle } | null, data?: Record<string, string>): ReactNode {
  if (el == null || el === false) return el;
  const style = a.style && typeof a.style === "object" ? (a.style as BlockStyle) : null;
  const cls = style ? styleClass(style) : null;
  if (style && cls && ctx.styles && !ctx.styles.has(cls)) ctx.styles.set(cls, styleCss(style, cls));
  // Hàng bảng: padding của <tr> không có tác dụng → CSS riêng chuyển xuống các ô (khoá riêng: cùng kiểu với khối khác vẫn thêm)
  if (type === "tableRow" && style && cls && ctx.styles && !ctx.styles.has(`${cls}:tr`)) ctx.styles.set(`${cls}:tr`, tableRowCss(style, cls));
  if (ctrl && ctx.styles && !ctx.styles.has(ctrl.cls)) ctx.styles.set(ctrl.cls, ctrl.css);
  const extra = cx(cls, ctrl?.cls, motionClasses(style), widthClass(type, a), a.blockStyle && `ecx-is-${a.blockStyle}`, a.className);
  // Link của SDK in thẳng <a> (nhận className / style / id) → gắn class lên chính thẻ như khung soạn, không bọc thêm <div> (nút trong nhóm nút)
  if (isValidElement(el) && el.type !== Fragment && (typeof el.type === "string" || el.type === Link)) {
    const e = el as ReactElement<{ className?: string; style?: CSSProperties; id?: string }>;
    let inline = e.props.style;
    if (inline && (style || ctrl?.self)) {
      // Phần nhắm chính thẻ khối (vd phần "Nút" = chính <a>) cũng thay inline như attrs.style
      const drop = new Set([...(style ? overridden(style) : []), ...(ctrl?.self ? overridden(ctrl.self) : [])]);
      inline = Object.fromEntries(Object.entries(inline).filter(([k]) => !drop.has(k))) as CSSProperties;
    }
    return cloneElement(e, { className: cx(e.props.className, extra) || undefined, style: inline, id: a.anchor ?? e.props.id, ...data });
  }
  return <div key={key} className={extra || undefined} id={a.anchor} {...data}>{el}</div>;
}

/** Widget lõi: cây markup chung với khung soạn (@ecomcx/ecomweb-content widgetMarkup) → React; số của Counter đếm lên trên trình duyệt. */
function widgetEl(el: WidgetEl | string, key: string | number): ReactNode {
  if (typeof el === "string") return el;
  const kids = (el.children ?? []).map((c, i) => widgetEl(c, i));
  if (el.client === "counter") return <CounterClient key={key} className={el.className} data={el.props ?? {}} text={String(el.children?.[0] ?? "")} />;
  const props = { key, ...el.props, className: el.className, style: el.style as CSSProperties | undefined };
  return el.tag === "a" ? <Link {...props} href={String(el.props?.href ?? "")}>{kids}</Link> : createElement(el.tag, props, ...kids);
}

/** Thuộc tính gắn được của khối lõi (ngoài danh sách bị bỏ qua). */

/**
 * Áp gắn dữ liệu: thay chữ / thuộc tính bằng giá trị của nguồn lúc hiển thị. Giá trị là chữ thường (không HTML), đường dẫn qua safeUrl;
 * nguồn không có / trả về rỗng → giữ nội dung gõ tay. Lỗi của nguồn (plugin) chỉ bỏ qua thuộc tính đó.
 */
async function applyBindings(node: Node, ctx: RenderContext): Promise<Node | null> {
  const bindings = node.attrs?.bindings as Record<string, { source: string; args?: Record<string, string | number | boolean> }> | undefined;
  const allowed = CORE_BINDABLE[node.type];
  if (!bindings || !allowed || !ctx.binding) return node;
  let out: Node = node;
  for (const [attr, b] of Object.entries(bindings)) {
    if (!allowed.includes(attr) || typeof b?.source !== "string") continue;
    let v: unknown;
    try { v = await ctx.binding(b.source, b.args ?? {}, ctx); } catch (e) { console.warn(`[cms] binding ${b.source} lỗi:`, (e as Error).message); continue; }
    if (v === null || v === undefined || v === "") {
      if (typeof b.args?.fallback === "string" && b.args.fallback.trim() && !BINDING_URL_ATTRS.has(attr)) { v = b.args.fallback.trim(); } // "Nếu trống thì hiện…": chữ dự phòng của người soạn
      else if (b.args?.hideIfEmpty === true) return null; // "Ẩn khi rỗng": khối không có giá trị thì không vẽ (vd % giảm khi không giảm giá)
      if (v === "" || v == null) continue;
    }
    const text = String(v);
    if (attr === "content") out = { ...out, content: [{ type: "text", text }] };
    else if (BINDING_URL_ATTRS.has(attr)) { const u = safeUrl(text, ""); if (u) out = { ...out, attrs: { ...out.attrs, [attr]: u } }; }
    else out = { ...out, attrs: { ...out.attrs, [attr]: text } };
  }
  return out;
}

// Thư viện ~1.900 icon: nạp một lần khi module chạy (máy chủ) → mọi khối có icon vẽ được tên trong thư viện
registerIconLibrary(ICON_LIBRARY);

/** Video nền của Section / Row / Column (style.background.video): thẻ <video> tự phát, tắt tiếng, lặp, nằm dưới nội dung. */
const bgVideoNode = (a: Record<string, any> | undefined): ReactNode => { const v = a?.style ? blockBgVideo(a.style) : null; return v ? <BgVideo key="bgv" className="ecx-bg-video" src={v} /> : null; };

async function renderNode(node: Node, key: string, ctx: RenderContext): Promise<ReactNode> {
  // Lịch hiển thị (tab Nâng cao): ngoài khoảng [from, until) thì website không vẽ khối (trình soạn vẫn hiện để sửa)
  if (node.type !== "text" && node.attrs?.style && typeof node.attrs.style === "object" && (node.attrs.style as { schedule?: unknown }).schedule && !scheduleVisible(normalizeStyle(node.attrs.style as never))) return null;
  if (node.attrs?.bindings) { const bound = await applyBindings(node, ctx); if (!bound) return null; node = bound; }
  let el = await renderNodeInner(node, key, ctx);
  if (ctx.filterBlock && node.type !== "text" && node.type !== "doc") el = await ctx.filterBlock(node, el);
  const a = node.attrs;
  if (ctx.used && node.type !== "text") { ctx.used.types.add(node.type); if (typeof a?.className === "string") for (const c of a.className.split(/\s+/)) ctx.used.classes.add(c); }
  // Ô Kiểu dáng của khối lõi (1.24) + của plugin — cùng controlsCss với khung soạn
  const ctrl = node.type !== "text" && a ? controlsCss(ctx.controls?.length ? [...CORE_CONTROLS, ...ctx.controls] : CORE_CONTROLS, node.type, a) : null;
  const pick = ctx.ready && node.type !== "text" ? ctx.ready[node.type] ?? ctx.ready["*"] : undefined;
  // Có liệt kê thuộc tính → chỉ gắn khi khối có ít nhất một giá trị (không phình HTML mọi nhóm / bìa); [] = mọi khối loại đó
  const given = pick?.filter((k) => !emptyAttr(a?.[k]));
  const data = pick && (!pick.length || given!.length) ? { "data-ecx-ready": node.type, "data-ecx-attrs": JSON.stringify(Object.fromEntries(given!.map((k) => [k, a![k]]))) } : undefined;
  const out = (a && (a.style || a.blockStyle || a.className || a.anchor || widthClass(node.type, a))) || ctrl || data ? decorate(el, a ?? {}, key, ctx, node.type, ctrl, data) : el;
  const marked = ctx.markBlocks && ctx.source && ctx.pathRoot != null && key.startsWith(ctx.pathRoot + "-") && !UNMARKED.has(node.type)
    ? markBlock(out, ctx.source, key.slice(ctx.pathRoot.length + 1), key)
    : out;
  // Nhóm người xem (tab Nâng cao): bỏ qua ở trình soạn (markBlocks) để vẫn sửa được
  const aud = node.type !== "text" && !ctx.markBlocks && node.attrs?.style ? normalizeStyle(node.attrs.style as never)?.audience : undefined;
  return aud && marked != null ? <AudienceGate key={key} audience={aud}>{marked}</AudienceGate> : marked;
}

const emptyAttr = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);

/** Nút không chọn riêng được trong khung soạn (hoặc bọc thêm thẻ sẽ sai cấu trúc HTML: li trong ul, ô trong bảng). */
/** Độ rộng cột đã kéo trong trình soạn (attrs.colwidth = [px]). */
const cellWidth = (a: Record<string, any>): CSSProperties | undefined => (Array.isArray(a.colwidth) && Number(a.colwidth[0]) > 0 ? { width: Number(a.colwidth[0]), minWidth: Number(a.colwidth[0]) } : undefined);
const UNMARKED = new Set(["text", "hardBreak", "listItem", "tableRow", "tableCell", "tableHeader"]);

/** Gắn vị trí khối: thẻ HTML thì thêm thuộc tính, component thì bọc thẻ display:contents (không đổi bố cục). */
function markBlock(el: ReactNode, source: string, path: string, key: string): ReactNode {
  if (el == null || el === false) return el;
  const attrs = { "data-ecx-doc": source, "data-ecx-path": path };
  if (isValidElement(el) && typeof el.type === "string") return cloneElement(el as ReactElement<Record<string, unknown>>, attrs);
  return <div key={key} style={{ display: "contents" }} {...attrs}>{el}</div>;
}

async function renderNodeInner(node: Node, key: string, ctx: RenderContext): Promise<ReactNode> {
  const children = async () => Promise.all((node.content ?? []).map((c, i) => renderNode(c, `${key}-${i}`, ctx)));
  const a = node.attrs ?? {};
  switch (node.type) {
    case "doc": return <Fragment key={key}>{await children()}</Fragment>;
    case "text": return renderMarks(node.text ?? "", node.marks, key, ctx);
    case "paragraph": {
      // Đoạn văn chỉ chứa shortcode → render component của plugin.
      const text = plainText(node);
      const sc = SHORTCODE.exec(text);
      if (sc) {
        const Comp = await ctx.resolve.shortcode(sc[1]);
        if (Comp) return wrap(ctx, `Shortcode [${sc[1]}]`, key, <Comp attrs={parseAttrs(sc[2] ?? "")} site={ctx.site} post={ctx.post} />);
        // Shortcode của plugin chưa cài/đã tắt: ẩn với người đọc thay vì hiện mã thô.
        console.warn(`[cms] Shortcode [${sc[1]}] không có plugin nào xử lý — đã ẩn khỏi trang`);
        return null;
      }
      return shelled("paragraph", a, key, await children());
    }
    case "heading": {
      // Chữ gõ ở cuối tiêu đề (heading.typedWords): HTML dựng sẵn có từ đầu tiên, trình duyệt gõ lần lượt các từ
      const typed = typedConfig(a);
      const hHref = safeUrl(a.href, "");
      const kids = hHref ? await Promise.all((node.content ?? []).map((c, i) => renderNode(c, `${key}-${i}`, { ...ctx, inLink: true }))) : await children();
      const inner = typed ? <>{kids} <TypedText words={typed.words} speed={typed.speed} pause={typed.pause} loop={typed.loop} /></> : kids;
      // 1.32: liên kết cả tiêu đề
      const body = hHref ? <Link className="ecx-heading-link" href={hHref} target={a.linkTarget === "_blank" ? "_blank" : undefined} rel={linkRel(a.linkRel, a.linkTarget)}>{inner}</Link> : inner;
      return shelled("heading", a, key, body, { id: headingId(node) || undefined });
    }
    case "bulletList": return <ul key={key}>{await children()}</ul>;
    case "orderedList": return <ol key={key} start={a.start && a.start !== 1 ? a.start : undefined} reversed={a.reversed === true || undefined}>{await children()}</ol>;
    case "listItem": return <li key={key}>{await children()}</li>;
    case "blockquote": return shelled("blockquote", a, key, <>{await children()}{blockCitation(a) && <cite>{blockCitation(a)}</cite>}</>);
    case "codeBlock": return <pre key={key}><code className={a.language ? `language-${a.language}` : undefined}>{plainText(node)}</code></pre>;
    case "hardBreak": return <br key={key} />;
    case "inlineImage": {
      // Ảnh trong dòng chữ: src qua safeUrl; width / height / radius đã được lược đồ chặn dạng lạ; có liên kết thì bọc <a>
      const src = safeUrl(a.src, "");
      if (!src) return null;
      const style: Record<string, string> = {};
      if (typeof a.width === "string") style.width = a.width;
      if (typeof a.height === "string") style.height = a.height;
      if (typeof a.radius === "string") style.borderRadius = a.radius;
      if (typeof a.valign === "string" && a.valign !== "middle") style.verticalAlign = a.valign;
      const img = <img className="ecx-inline-image" src={src} alt={typeof a.alt === "string" ? a.alt : ""} loading="lazy" decoding="async" style={Object.keys(style).length ? (style as CSSProperties) : undefined} />;
      const href = safeUrl(a.href, "");
      return href ? <a key={key} href={href} target={a.target === "_blank" ? "_blank" : undefined} rel={a.target === "_blank" ? "noopener noreferrer" : undefined}>{img}</a> : <span key={key} className="ecx-inline-image-wrap">{img}</span>;
    }

    case "icon": {
      const size = Math.min(128, Math.max(12, Number(a.size) || 24));
      const stroke = Math.min(4, Math.max(0.5, Number(a.stroke) || 2));
      const shape = a.iconStyle === "circle" || a.iconStyle === "square" ? a.iconStyle : undefined;
      const tip = typeof a.tooltip === "string" && a.tooltip.trim() ? a.tooltip.trim().slice(0, 120) : undefined;
      const svg = iconSvg(a.name, { size, stroke, label: a.label ? String(a.label) : undefined });
      if (!svg) return null;
      const href = safeUrl(a.href, "");
      const cls = `ecx-icon-shape${shape ? ` is-${shape}` : ""}`, pad = shape ? ({ "--ecx-icon-pad-auto": `${Math.round(size * 0.4)}px` } as CSSProperties) : undefined;
      return <div key={key} className="ecx-icon-block" style={alignStyle(a)}>{href
        ? <Link href={href} className={cls} style={pad} data-ecx-tip={tip} {...(a.linkTarget === "_blank" ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{svg}</Link>
        : <span className={cls} style={pad} data-ecx-tip={tip}>{svg}</span>}</div>;
    }
    case "image": {
      // Ảnh chèn từ thư viện mang sẵn srcset (JPEG + WebP) và kích thước → responsive, không nhảy layout
      // Bề rộng hiển thị = cỡ người viết kéo trong trình soạn → trình duyệt chọn file vừa đúng
      // Cỡ Nhỏ / Vừa (thumbnail / medium): dùng bản thu nhỏ và hiện đúng cỡ đó — chỉ khi người viết chưa kéo tay bề rộng
      const sz = sizedImage(a);
      const sizes = sz ? `${sz.width}px` : a.width ? `(max-width: ${a.width}px) 100vw, ${a.width}px` : (a.sizes || "(max-width: 1024px) 100vw, 1024px");
      const imgSrc = safeUrl(sz?.src ?? a.src, "");
      if (!imgSrc) return null; // chưa chọn ảnh: không in <img> không có địa chỉ (hiện icon ảnh hỏng)
      const fx = imageFx(a);
      const img = <img src={imgSrc} srcSet={a.srcset || undefined} sizes={a.srcset ? sizes : undefined}
        alt={a.alt ?? ""} title={a.title ?? undefined} width={sz?.width ?? a.width ?? undefined} height={sz?.height ?? a.height ?? undefined} loading="lazy" decoding="async" className={fx.className || undefined} style={fx.style as CSSProperties | undefined} />;
      const bare = a.webpSrcset ? <picture><source type="image/webp" srcSet={a.webpSrcset} sizes={sizes} />{img}</picture> : img;
      // next: ảnh có liên kết (href qua safeUrl; mở tab mới thì noopener)
      const pic = a.lightbox === true && !a.href ? <LightboxClient src={safeUrl(a.src, "")} alt={a.alt ?? ""}>{bare}</LightboxClient> : a.href ? <Link href={safeUrl(a.href)} target={a.linkTarget === "_blank" ? "_blank" : undefined} rel={a.linkTarget === "_blank" ? "noopener noreferrer" : undefined}>{bare}</Link> : bare;
      const cls = blockShell("image", a)!.className;
      return a.caption || a.align ? <figure key={key} className={cls}>{pic}{a.caption && <figcaption>{a.caption}</figcaption>}</figure> : <Fragment key={key}>{pic}</Fragment>;
    }
    case "gallery": {
      const items = ((a.images ?? []) as Array<{ src: string; srcset?: string; webpSrcset?: string; alt?: string; caption?: string; width?: number; height?: number; full?: string; href?: string }>).filter((im) => !!im?.src); // ảnh chưa chọn (không src) không vẽ <img> hỏng
      const cols = Math.min(6, Math.max(1, Number(a.columns) || 3));
      const crop = a.imageCrop !== false && a.layout !== "masonry"; // next: imageCrop=false giữ nguyên tỉ lệ ảnh; masonry luôn giữ tỉ lệ
      // Một ảnh (có srcset / WebP / lightbox) — dùng cho cả lưới lẫn slide
      const galleryItem = (im: (typeof items)[number], i: number) => {
            const el = <img src={safeUrl(im.src, "")} srcSet={im.srcset || undefined} sizes={`(max-width: 768px) 50vw, ${Math.round(100 / cols)}vw`} alt={im.alt ?? ""} width={im.width} height={im.height} loading="lazy" decoding="async" style={crop ? { width: "100%", height: "100%", objectFit: "cover", aspectRatio: "1" } : { width: "100%", height: "auto" }} />;
            const pic = im.webpSrcset ? <picture><source type="image/webp" srcSet={im.webpSrcset} sizes={`(max-width: 768px) 50vw, ${Math.round(100 / cols)}vw`} />{el}</picture> : el;
            return <figure key={i} className="ecx-gallery-item cms-gallery-item" style={{ margin: 0 }}>{a.lightbox === true ? <LightboxClient src={safeUrl(im.full || im.src, "")} alt={im.alt ?? ""}>{pic}</LightboxClient> : im.href && safeUrl(im.href, "") ? <a href={safeUrl(im.href)}>{pic}</a> : im.full && a.linkTo !== "none" ? <a href={safeUrl(im.full)}>{pic}</a> : pic}{im.caption && <figcaption>{im.caption}</figcaption>}</figure>;
      };
      const caption = a.caption && <figcaption className="ecx-gallery-caption cms-gallery-caption" style={{ gridColumn: "1 / -1" }}>{a.caption}</figcaption>;
      // Dạng slider: mỗi ảnh một slide, số ảnh thấy cùng lúc = columns (tối đa 4) — dùng chung CarouselClient với Slider
      if (a.layout === "slider" && items.length > 1) {
        return (
          <figure key={key} className="ecx-gallery cms-gallery is-slider" style={{ margin: 0 }}>
            <CarouselClient count={items.length} config={carouselConfig({ slidesPerView: Math.min(4, cols), arrows: a.arrows, dots: a.dots, autoplay: a.autoplay, interval: a.interval, loop: a.loop, gap: "var(--ecx-gallery-gap, 8px)" })}>
              {items.map((im, i) => <div key={i} className="ecx-carousel-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} / ${items.length}`}>{galleryItem(im, i)}</div>)}
            </CarouselClient>
            {caption}
          </figure>
        );
      }
      // Thumbnail slider: ảnh lớn + dải ảnh nhỏ (không lightbox riêng — ảnh lớn đã là ảnh chính)
      if (a.layout === "thumbs" && items.length > 1) {
        return (
          <figure key={key} className="ecx-gallery cms-gallery is-thumbs" style={{ margin: 0 }}>
            <GalleryThumbsClient mains={items.map((im, i) => galleryItem(im, i))} thumbs={items.map((im, i) => <img key={i} src={safeUrl(im.src, "")} alt="" loading="lazy" decoding="async" />)} />
            {caption}
          </figure>
        );
      }
      return <figure key={key} className={blockShell("gallery", a)!.className} style={blockShell("gallery", a)!.style as CSSProperties}>{items.map((im, i) => galleryItem(im, i))}{caption}</figure>;
    }
    case "video": {
      // Link YouTube / Vimeo… dán vào khối Video → khung nhúng (thẻ <video> không phát được trang web)
      const embed = embedInfo(a.src);
      if (embed) return <figure key={key} className="ecx-video cms-video"><div style={embed.aspect ? { position: "relative", aspectRatio: String(embed.aspect) } : { position: "relative", height: embed.height }}>
        <iframe src={embed.src} title={a.caption || embed.title} loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, borderRadius: 8 }} /></div>{a.caption && <figcaption>{a.caption}</figcaption>}</figure>;
      return <figure key={key} className="ecx-video cms-video"><video src={safeUrl(a.src, "")} poster={a.poster ? safeUrl(a.poster, "") : undefined} controls={a.controls !== false} autoPlay={a.autoplay === true} loop={a.loop === true} muted={a.muted === true || a.autoplay === true} preload={["none", "metadata", "auto"].includes(a.preload) ? a.preload : "metadata"} playsInline={a.playsInline !== false} width={Number(a.width) || undefined} height={Number(a.height) || undefined} style={{ width: "100%", height: "auto" }} />{a.caption && <figcaption>{a.caption}</figcaption>}</figure>;
    }
    case "audio":
      return <figure key={key} className="ecx-audio cms-audio"><audio src={safeUrl(a.src, "")} controls autoPlay={a.autoplay === true} loop={a.loop === true} preload={["none", "metadata", "auto"].includes(a.preload) ? a.preload : "metadata"} style={{ width: "100%" }} />{a.caption && <figcaption>{a.caption}</figcaption>}</figure>;
    case "file": {
      const isPdf = String(a.mime ?? "").includes("pdf") || /\.pdf($|\?)/i.test(String(a.src ?? ""));
      return (
        <div key={key} className="ecx-file cms-file">
          {isPdf && a.embed !== false && <object data={safeUrl(a.src, "")} type="application/pdf" style={{ width: "100%", height: 600 }} aria-label={a.name}><a href={safeUrl(a.src)}>{a.name}</a></object>}
          <a className="ecx-file-link cms-file-link" href={safeUrl(a.src)} download={a.download ? "" : undefined} target="_blank" rel="noopener">{a.name || ctx.labels?.download || "Download"}</a>
        </div>
      );
    }
    case "table": {
      // Hàng đầu toàn ô tiêu đề → <thead>
      const rows = await children();
      if (!rows.length) return null; // bảng không có hàng nào → không vẽ <table> rỗng
      const head = node.content?.[0]?.content?.length && node.content[0].content.every((c) => c.type === "tableHeader");
      // Hàng cuối là chân bảng (attrs.footer) → <tfoot>
      const foot = a.footer === true && rows.length > (head ? 2 : 1);
      const body = rows.slice(head ? 1 : 0, foot ? -1 : undefined);
      return <div key={key} className={tableClass(a)}><table className={a.fixed ? "is-fixed" : undefined}>{typeof a.caption === "string" && a.caption.trim() && <caption>{a.caption}</caption>}{head && <thead>{rows[0]}</thead>}<tbody>{body}</tbody>{foot && <tfoot>{rows.at(-1)}</tfoot>}</table></div>;
    }
    case "tableRow": return <tr key={key} style={Number(a.height) > 0 ? { height: Number(a.height) } : undefined}>{await children()}</tr>;
    case "tableHeader": return <th key={key} colSpan={a.colspan > 1 ? a.colspan : undefined} rowSpan={a.rowspan > 1 ? a.rowspan : undefined} style={cellWidth(a)}>{await children()}</th>;
    case "tableCell": return <td key={key} colSpan={a.colspan > 1 ? a.colspan : undefined} rowSpan={a.rowspan > 1 ? a.rowspan : undefined} style={cellWidth(a)}>{await children()}</td>;
    // Bố cục (@ecomcx/ecomweb-content 1.2). Cấu trúc dùng style trực tiếp → mọi theme hiển thị đúng; class `ecx-*` để theme tạo kiểu thêm (`cms-*` giữ tới 2.0).
    case "columns": {
      const cols = await Promise.all((node.content ?? []).map(async (c, i) => {
        const inner = await Promise.all((c.content ?? []).map((cc, j) => renderNode(cc, `${key}-${i}-${j}`, ctx)));
        return shelled("column", c.attrs ?? {}, `${key}-${i}`, <>{bgVideoNode(c.attrs)}{inner}{overlayLink(c.attrs ?? {})}</>, undefined, { type: "columns", attrs: a });
      }));
      return shelled("columns", a, key, <>{bgVideoNode(a)}{cols}</>);
    }
    case "column": return shelled("column", a, key, <>{bgVideoNode(a)}{await children()}{overlayLink(a)}</>);
    case "group": {
      const g = shelled("group", a, key, <>{bgVideoNode(a)}{await children()}{overlayLink(a)}</>);
      // Xem thêm: cắt khối ở chiều cao thu gọn, nút là <label> của ô tick ẩn (CSS thuần, không cần JS)
      const ch = typeof a.collapseHeight === "string" && /^\d{1,3}(\.\d{1,2})?(rem|em|px|vh)$/.test(a.collapseHeight.trim()) ? a.collapseHeight.trim() : "";
      if (!ch || ctx.markBlocks) return g;
      const id = `sm-${key.replace(/[^a-z0-9]/gi, "")}`;
      return <div key={`${key}-sm`} className={`ecx-sm${a.collapseFade === false ? " is-nofade" : ""}${a.collapseOnce === true ? " is-once" : ""}`} style={{ "--ecx-sm-h": ch } as CSSProperties}>
        <input type="checkbox" id={id} className="ecx-sm-in" aria-label={String(a.moreText || "Xem thêm")} />
        {g}
        <label htmlFor={id} className="ecx-sm-btn"><span className="ecx-sm-more">{String(a.moreText || "Xem thêm")}</span><span className="ecx-sm-less">{String(a.lessText || "Thu gọn")}</span></label>
      </div>;
    }
    case "button": {
      if (!a.text) return null;
      const target = a.target === "_blank" ? "_blank" : undefined;
      // 1.26: icon trái / phải của chữ (svg trang trí)
      const ic = buttonIcon(a);
      // Chỉ icon: chữ đã thành aria-label của nút (blockShell)
      const label = ic ? (a.iconOnly === true ? widgetEl(ic, "i") : a.iconPosition === "right" ? [a.text, widgetEl(ic, "i")] : [widgetEl(ic, "i"), a.text]) : a.text;
      const link = shelled("button", a, ctx.inButtons ? key : "", label, { href: safeUrl(a.href), target, rel: linkRel(a.rel, target), title: typeof a.tooltip === "string" && a.tooltip ? a.tooltip : undefined });
      if (ctx.inButtons) return link;
      return createElement(buttonWrapShell(a).tag, { key, className: buttonWrapShell(a).className, style: buttonWrapShell(a).style }, link);
    }
    // Bộ khối cơ bản (@ecomcx/ecomweb-content 1.9)
    case "spacer":
      return shelled("spacer", a, key, null);
    case "buttons": {
      const items = await Promise.all((node.content ?? []).map((c, i) => renderNode(c, `${key}-${i}`, { ...ctx, inButtons: true })));
      return shelled("buttons", a, key, items);
    }
    case "cover": {
      const { src, fixed, overlay, imgStyle, overlayStyle } = coverParts(a);
      const url = src ? safeUrl(src, "") : "";
      const video = coverVideo(a);
      return shelled("cover", a, key, <>
        {video && <BgVideo className="ecx-cover-video" src={video} poster={url || undefined} style={imgStyle as CSSProperties} />}
        {url && !fixed && !video && <img className="ecx-cover-img" src={url} alt={a.alt ?? ""} loading="lazy" decoding="async" style={imgStyle as CSSProperties} />}
        {overlay && <span className="ecx-cover-overlay" aria-hidden="true" style={overlayStyle as CSSProperties} />}
        <div className="ecx-cover-inner">{await children()}</div>
      </>, undefined);
    }
    case "accordion": {
      const tag = ["h2", "h3", "h4", "h5", "h6"].includes(String(a.titleTag)) ? String(a.titleTag) : undefined;
      const sub = { ...ctx, accordion: a.multiple === true ? undefined : `ecx-acc-${key}`, accTag: tag };
      // Mở sẵn: mục đầu / tất cả (nhóm "mở một mục" chỉ mở được mục đầu); không đụng khi có mục tự đặt `open`
      const raw = node.content ?? [];
      const start = a.startOpen === "all" && a.multiple === true ? "all" : a.startOpen === "first" || a.startOpen === "all" ? "first" : "none";
      const items = start === "none" || raw.some((c) => c.type === "details" && c.attrs?.open === true) ? raw
        : raw.map((c, i) => (c.type === "details" && (start === "all" || i === 0) ? { ...c, attrs: { ...c.attrs, open: true } } : c));
      // FAQ Schema: câu hỏi = tiêu đề mục, trả lời = chữ trong mục (JSON trong <script>: thoát "<" để không đóng thẻ sớm)
      const faq = a.faq === true && items.some((c) => c.type === "details" && c.attrs?.summary) ? JSON.stringify({
        "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: items.filter((c) => c.type === "details" && c.attrs?.summary).map((c) => ({ "@type": "Question", name: String(c.attrs!.summary), acceptedAnswer: { "@type": "Answer", text: (c.content ?? []).map(nodeText).join(" ").trim() } })),
      }).replace(/</g, "\\u003c") : null;
      return (
        <div key={key} className={cx("ecx-accordion", Number(a.columns) === 2 && "is-cols-2", `has-icon-${["plus", "none"].includes(String(a.icon)) ? a.icon : "arrow"}`, a.iconSide === "left" && "is-icon-left")}>
          {await Promise.all(items.map((c, i) => renderNode(c, `${key}-${i}`, sub)))}
          {faq && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: faq }} />}
        </div>
      );
    }
    case "countdown": {
      const rules = countdownRules(a);
      // Evergreen không cần ngày; còn lại cần mốc hợp lệ
      const ms = rules.evergreenMs ? 0 : countdownTarget(a); // evergreen: mốc do client tính theo từng người xem (HTML dựng sẵn hiện đủ thời lượng)
      if (!Number.isFinite(ms)) return null;
      const t = await getT();
      const units = { d: t("countdown.d"), h: t("countdown.h"), m: t("countdown.m"), s: t("countdown.s") }; // theo ngôn ngữ của trang (vi: ngày/giờ/phút/giây)
      return <CountdownClient key={key} target={ms} rules={rules} storageKey={typeof a.anchor === "string" && a.anchor ? a.anchor : `${a.label ?? ""}|${a.evergreenHours ?? 0}|${a.evergreenMinutes ?? 0}`} serverNow={Date.now()} units={units} label={a.label ? String(a.label) : undefined} expiredText={a.expiredText ? String(a.expiredText) : undefined}
        attrs={{ layout: a.layout, divider: a.divider, pad: a.pad, postText: a.postText, showDays: a.showDays, showSeconds: a.showSeconds, daysLabel: a.daysLabel, hoursLabel: a.hoursLabel, minutesLabel: a.minutesLabel, secondsLabel: a.secondsLabel }} />;
    }
    case "form": {
      // Form cơ bản của lõi: ô vẽ sẵn ở máy chủ, phần gửi chạy trên trình duyệt; máy chủ tìm lại định nghĩa form theo (source, formId)
      const formId = typeof a.formId === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(a.formId) ? a.formId : "";
      if (!formId || !ctx.source) return null;
      const t = await getT();
      const inner = await Promise.all((node.content ?? []).map((c, i) => renderNode(c, `${key}-${i}`, { ...ctx, form: formId })));
      return (
        <FormBlockClient key={key} formId={formId} source={ctx.source} className={formSizeClass(a) || undefined} successMessage={a.successMessage ? String(a.successMessage) : undefined}
          fields={(await getSlotItems("form.fields")).length ? <Slot name="form.fields" props={{ form: `core:${ctx.source}/${formId}`, settings: a.ext && typeof a.ext === "object" ? a.ext : {} }} /> : undefined}
          button={{ className: blockShell("button", { variant: "primary" })?.className, style: (({ background: _b, color: _c, ...rest }) => rest)(blockShell("button", { variant: "primary" })?.style as CSSProperties) }}
          labels={{ next: t("form.next"), back: t("form.back"), step: t("form.step"), submit: a.submitText ? String(a.submitText) : t("form.submit"), sending: t("form.sending"), error: t("form.error") }}>
          {inner}
        </FormBlockClient>
      );
    }
    case "formField": {
      const name = typeof a.name === "string" && /^[a-z][a-z0-9_]{0,39}$/.test(a.name) ? a.name : "";
      if (!name || !ctx.form) return null;
      const kind = String(a.kind ?? "text");
      const id = `${ctx.form}-${name}`;
      const label = String(a.label ?? name);
      const required = a.required === true;
      const options = Array.isArray(a.options) ? a.options.filter((o: unknown): o is string => typeof o === "string").slice(0, 30) : [];
      const describedBy = cx(a.help && `${id}-help`, `${id}-error`);
      const star = required ? <span className="ecx-field-required" aria-hidden="true"> *</span> : null;
      const common = { id, name, required, "aria-describedby": describedBy, placeholder: a.placeholder ? String(a.placeholder) : undefined };
      const check = kind === "checkbox" || kind === "consent";
      const types: Record<string, string> = { email: "email", tel: "tel", number: "number", date: "date" };
      const choose = kind === "select" && !a.placeholder ? (await getT())("form.choose") : String(a.placeholder ?? "");
      return (
        <div key={key} className={cx("ecx-field", `is-${kind}`, (a.width === "half" || a.width === "third") && `is-${a.width}`, check && "is-check")} data-field={name}
          data-showif={typeof a.showIf === "string" && /^[a-z][a-z0-9_]{0,39}(!?=[^\n]{0,100})?$/.test(a.showIf.trim()) ? a.showIf.trim() : undefined} data-step={Number.isInteger(a.step) && a.step >= 1 && a.step <= 8 ? a.step : undefined}>
          {check ? <label htmlFor={id}><input type="checkbox" id={id} name={name} value="1" required={required} aria-describedby={describedBy} /> <span>{kind === "consent" ? linkedLabel(label) : label}{star}</span></label>
            : kind === "radio" ? (
              <fieldset aria-describedby={describedBy}>
                <legend>{label}{star}</legend>
                <div className="ecx-field-options">{options.map((o, i) => <label key={i}><input type="radio" name={name} value={o} required={required} /> {o}</label>)}</div>
              </fieldset>)
            : <label htmlFor={id}>{label}{star}</label>}
          {kind === "textarea" ? <textarea rows={5} maxLength={5000} {...common} />
            : kind === "select" ? <select {...common} defaultValue=""><option value="" disabled={required}>{choose}</option>{options.map((o, i) => <option key={i} value={o}>{o}</option>)}</select>
            : check || kind === "radio" ? null
            : <input type={types[kind] ?? "text"} maxLength={kind === "number" || kind === "date" ? undefined : 500} autoComplete={typeof a.autocomplete === "string" && /^[a-z0-9-]{2,20}$/.test(a.autocomplete) ? a.autocomplete : ({ name: "name", email: "email", phone: "tel" } as Record<string, string>)[name] ?? (kind === "email" ? "email" : kind === "tel" ? "tel" : undefined)} {...common} />}
          {a.help ? <span className="ecx-field-help" id={`${id}-help`}>{String(a.help)}</span> : null}
          <span className="ecx-field-error" id={`${id}-error`} aria-live="polite" />
        </div>
      );
    }
    case "iconBox": case "imageBox": case "imageOverlay": case "iconList": case "counter": case "testimonial": case "progressBar": case "map": {
      const tree = widgetMarkup(node.type, a);
      return tree ? widgetEl(tree, key) : null;
    }
    case "tabs": {
      const tabs = (node.content ?? []).filter((c) => c.type === "tab");
      if (!tabs.length) return null;
      const panels = await Promise.all(tabs.map(async (t, i) => <Fragment key={i}>{await Promise.all((t.content ?? []).map((c, j) => renderNode(c, `${key}-${i}-${j}`, ctx)))}</Fragment>));
      return <TabsClient key={key} titles={tabs.map((t, i) => String(t.attrs?.title || `Tab ${i + 1}`))} panels={panels} initial={Math.max(0, (Number(a.initial) || 1) - 1)}
        icons={tabs.map((t, i) => iconSvg(t.attrs?.icon, { size: 18, className: "ecx-tab-icon", key: `i${i}` }) || undefined)} subtitles={tabs.map((t) => (t.attrs?.subtitle ? String(t.attrs.subtitle) : undefined))}
        anchors={tabs.map((t) => (typeof t.attrs?.anchor === "string" && /^[\w-]{1,80}$/.test(t.attrs.anchor) ? t.attrs.anchor : undefined))}
        vertical={a.orientation === "vertical"} mobileAccordion={a.mobileAccordion === true} extraClass={tabsClass(a)} />;
    }
    case "tab":
      return <div key={key} className="ecx-tab">{await children()}</div>;
    case "carousel": {
      const cfg = carouselConfig(a);
      const total = (node.content ?? []).length;
      const kids = await Promise.all((node.content ?? []).map(async (c, i) => <div key={i} className="ecx-carousel-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} / ${total}`}>{await renderNode(c, `${key}-${i}`, ctx)}</div>));
      return <CarouselClient key={key} count={total} config={cfg}>{kids}</CarouselClient>;
    }
    case "shortcode": {
      const name = String(a.name ?? "");
      if (!/^[a-z0-9_-]{1,64}$/i.test(name)) return null;
      const Comp = await ctx.resolve.shortcode(name);
      return Comp ? <Comp key={key} attrs={(a.args && typeof a.args === "object" ? a.args : {}) as Record<string, string>} site={ctx.site} post={ctx.post} /> : null;
    }
    case "testimonials": {
      // Nhiều lời chứng thực: lưới theo số cột từng khổ, hoặc slider (dùng chung bộ máy Slider)
      const c = testimonialsConfig(a);
      const items = node.content ?? [];
      if (!items.length) return null;
      if (c.layout === "carousel") {
        const slides = await Promise.all(items.map(async (it, i) => <div key={i} className="ecx-carousel-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} / ${items.length}`}>{await renderNode(it, `${key}-${i}`, ctx)}</div>));
        return <CarouselClient key={key} count={items.length} config={c.carousel}>{slides}</CarouselClient>;
      }
      return <div key={key} className="ecx-testimonials" style={testimonialsVars(c) as CSSProperties}>{await children()}</div>;
    }
    case "lottie": {
      // Hoạt ảnh Lottie: poster hiện ngay từ máy chủ; thư viện (tuỳ chọn) nạp phía trình duyệt — thiếu thư viện / tệp lỗi thì chỉ hiện poster
      const c = lottieConfig(a);
      const src = c.kind ? safeUrl(c.src, "") : "";
      const poster = safeUrl(c.poster, "");
      if (!src && !poster) return null;
      const style: Record<string, string> = {};
      if (c.height) style.height = `${c.height}px`;
      if (c.maxWidth) style.maxWidth = `${c.maxWidth}px`;
      return <LottieClient key={key} src={src} poster={poster || undefined} label={c.label} loop={c.loop} autoplay={c.autoplay} speed={c.speed} trigger={c.trigger}
        className={cx("ecx-lottie", `is-align-${c.align}`)} style={style as CSSProperties} />;
    }
    case "popup": {
      // Nút mở (kiểu như khối Nút) + hộp thoại; không có chữ nút thì không vẽ gì (không có cách mở)
      const c = popupConfig(a);
      const text = typeof a.triggerText === "string" ? a.triggerText : "";
      if (!text && !c.id && c.auto === "none") return null; // không nút, không ID, không tự mở = không có cách mở
      const plain = c.triggerStyle === "link" || c.triggerStyle === "play";
      const shell = plain ? null : blockShell("button", { variant: c.triggerStyle });
      return <PopupClient key={key} className={popupClass(c)} style={popupVars(c) as CSSProperties} label={typeof a.label === "string" ? a.label : text} closeButton={c.closeButton} closeOnOverlay={c.closeOnOverlay}
        popupId={c.id || undefined} auto={c.auto} autoDelay={c.autoDelay} autoScroll={c.autoScroll} onceDays={c.onceDays} trigger={!text ? null : c.triggerStyle === "play" ? <span className="ecx-visually-hidden">{text}</span> : text} triggerClass={`ecx-popup-trigger ${shell ? shell.className : c.triggerStyle === "play" ? "is-play" : "is-link"}`} triggerStyle={(shell?.style ?? (c.triggerStyle === "play" ? popupPlayStyle(a) : undefined)) as CSSProperties | undefined}>{await children()}</PopupClient>;
    }
    case "details":
      return <details key={key} className="ecx-details" name={ctx.accordion} open={a.open === true || undefined}><summary>{ctx.accTag ? createElement(ctx.accTag, { className: "ecx-details-title" }, a.summary || "…") : a.summary || "…"}</summary>{await children()}</details>;
    case "customHtml":
      // Máy chủ đã lọc HTML khi người soạn thiếu quyền unfiltered_html (ContentSanitizer)
      return a.html ? createElement(blockShell("customHtml", a)!.tag, { key, className: blockShell("customHtml", a)!.className, dangerouslySetInnerHTML: { __html: String(a.html) } }) : null;
    case "socialLinks": {
      const links = (Array.isArray(a.links) ? a.links : []).filter((l: any) => l && typeof l.url === "string" && typeof l.service === "string" && /^[a-z0-9-]{1,30}$/.test(l.service));
      if (!links.length) return null;
      return (
        <ul key={key} className={cx("ecx-social", `is-${a.size ?? "medium"}`, a.align && `is-${a.align}`, a.showLabels && "has-labels")}>
          {links.map((l: { service: string; url: string; label?: string }, i: number) => {
            const name = l.label || SOCIAL[l.service] || l.service;
            return (
              <li key={i}><a className={`ecx-social-${l.service}`} href={safeUrl(l.url)} target="_blank" rel="noopener noreferrer me" aria-label={a.showLabels ? undefined : name} title={name}>
                <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true"><path d={SOCIAL_ICONS[l.service] ?? SOCIAL_ICONS.website} fillRule={SOCIAL_ICONS[l.service] && !["email", "website", "linkedin"].includes(l.service) ? undefined : "evenodd"} /></svg>
                {a.showLabels && <span>{name}</span>}
              </a></li>
            );
          })}
        </ul>
      );
    }
    case "tableOfContents": {
      const min = Math.min(6, Math.max(2, Number(a.minLevel) || 2));
      const max = Math.min(6, Math.max(min, Number(a.maxLevel) || 3));
      const items = (ctx.headings ?? []).filter((h) => h.level >= min && h.level <= max && h.id);
      if (!items.length) return null;
      const title = a.title || ctx.labels?.toc || "Contents";
      const cols = Math.min(3, Math.max(1, Number(a.columns) || 1));
      const List = a.listStyle === "bullets" || a.listStyle === "none" ? "ul" : "ol";
      const list = (
        <List className={cx("ecx-contents-list", a.listStyle === "none" && "is-plain", cols > 1 && `has-cols-${cols}`)}>
          {items.map((h, i) => <li key={i} className={`ecx-contents-l${h.level}`} style={h.level > min ? { marginLeft: `${h.level - min}em` } : undefined}><a href={`#${h.id}`}>{h.text}</a></li>)}
        </List>
      );
      return (
        <nav key={key} className={cx("ecx-contents", a.smoothScroll === true && "is-smooth")} aria-label={title}>
          {a.collapsible === true
            ? <details className="ecx-contents-details" open={a.startCollapsed !== true || undefined}><summary className="ecx-contents-title">{title}</summary>{list}</details>
            : <>{a.showTitle !== false && <p className="ecx-contents-title">{title}</p>}{list}</>}
          {a.highlight === true && <TocSpy />}
        </nav>
      );
    }
    case "embed": {
      // Nhà cung cấp đã biết: địa chỉ khung do embedInfo dựng. Đường dẫn khác: khung tuỳ chọn trong sandbox — trình duyệt chỉ hiện khi
      // quản trị viên đã cho phép nguồn đó (CSP frame-src), nên dữ liệu bài viết không tự mở được trang lạ.
      const info = embedInfo(a.url) ?? embedCustom(a.url);
      if (!info) return a.url ? <p key={key} className="ecx-embed-link cms-embed-link"><a href={safeUrl(a.url)} target="_blank" rel="noopener noreferrer">{a.caption || a.url}</a></p> : null;
      const box: CSSProperties = info.aspect ? { position: "relative", aspectRatio: String(info.aspect) } : { position: "relative", height: info.height };
      return shelled("embed", a, key, <>
        <div style={box}>
          <iframe src={info.src} title={a.caption || info.title} loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"
            sandbox={info.custom ? "allow-scripts allow-same-origin allow-popups allow-forms allow-presentation" : undefined}
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, borderRadius: 8 }} />
        </div>
        {a.caption && <figcaption>{a.caption}</figcaption>}
      </>);
    }
    default: {
      if (DYNAMIC.has(node.type))
        return ctx.dynamic ? ctx.dynamic(node, key, ctx, (c, nodes = node.content ?? []) => Promise.all(nodes.map((n, i) => renderNode(n, `${key}-${i}`, c)))) : null;
      // Nút của plugin trong nội dung soạn thảo (defineBlock) — cùng renderer với khối cấp cao nhất: definePlugin({ blocks })
      const Comp = await ctx.resolve.block(node.type);
      const inner = node.content ? await children() : null;
      if (Comp) {
        const block: Block = { type: node.type, data: a };
        return wrap(ctx, `Block ${node.type}`, key, <Comp block={block} data={a} site={ctx.site} post={ctx.post}>{inner}</Comp>);
      }
      // Plugin đã tắt/chưa cài: vẫn hiện phần chữ bên trong (nếu có), không để lại khung rỗng
      return inner ? <Fragment key={key}>{inner}</Fragment> : null;
    }
  }
}


/** HTML (vd nội dung nhập từ hệ thống cũ): thay shortcode đứng riêng bằng component. */
async function renderHtml(html: string, key: string, ctx: RenderContext): Promise<ReactNode> {
  const parts: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of html.matchAll(SHORTCODE_INLINE)) {
    const Comp = await ctx.resolve.shortcode(m[1]);
    if (!Comp) continue;
    if (m.index! > last) parts.push(<div key={`${key}-h${i++}`} dangerouslySetInnerHTML={{ __html: html.slice(last, m.index) }} />);
    parts.push(wrap(ctx, `Shortcode [${m[1]}]`, `${key}-s${i++}`, <Comp attrs={parseAttrs(m[2] ?? "")} site={ctx.site} post={ctx.post} />));
    last = m.index! + m[0].length;
  }
  if (last < html.length) parts.push(<div key={`${key}-h${i++}`} dangerouslySetInnerHTML={{ __html: html.slice(last) }} />);
  return <Fragment key={key}>{parts}</Fragment>;
}

async function renderBlock(block: Block, key: string, ctx: RenderContext): Promise<ReactNode> {
  switch (block.type) {
    case "richtext": return block.data ? await renderNode(block.data as Node, key, ctx.markBlocks ? { ...ctx, pathRoot: key } : ctx) : null;
    case "html": return await renderHtml(String(block.data?.html ?? ""), key, ctx);
    default: {
      const Comp = await ctx.resolve.block(block.type);
      if (!Comp) return null;
      const out = wrap(ctx, `Block ${block.type}`, key, <Comp block={block} data={block.data} site={ctx.site} post={ctx.post} />);
      // className / blockStyle do panel của plugin ghi vào data → lên phần tử ngoài cùng, cùng hàm decorate với khối lõi (chỉ hai khoá này: phần còn lại của data là của plugin)
      const d = block.data as Record<string, unknown> | undefined;
      const deco: Record<string, string> = {};
      if (typeof d?.className === "string" && d.className.trim()) deco.className = d.className;
      if (typeof d?.blockStyle === "string" && /^[\w-]+$/.test(d.blockStyle)) deco.blockStyle = d.blockStyle;
      if (ctx.used && deco.className) for (const c of deco.className.split(/\s+/)) ctx.used.classes.add(c);
      return Object.keys(deco).length ? decorate(out, deco, key, ctx, block.type) : out;
    }
  }
}

/** Asset của plugin có điều kiện khớp nội dung vừa vẽ: stylesheet (React gộp + đưa lên <head>) và script (nạp một lần, cả khi chuyển trang bằng Link). */
function assetsFor(list: readonly BlockAsset[], used: { types: Set<string>; classes: Set<string> }): Array<ReactElement | null> {
  const hit = (w: BlockAsset["when"]) => !!w.blocks?.some((b) => used.types.has(b)) || (!!w.className && [...used.classes].some((c) => c.startsWith(w.className!)));
  return list.filter((x) => hit(x.when)).map((x, i) => {
    const src = safeUrl(x.src, "");
    if (!src) return null;
    return x.kind === "style" ? <link key={`ecx-asset-${i}`} rel="stylesheet" href={src} precedence="ecx-asset" /> : <AssetScript key={`ecx-asset-${i}`} src={src} />;
  });
}

function wrap(ctx: RenderContext, name: string, key: string, el: ReactNode): ReactNode {
  return ctx.boundary ? ctx.boundary(name, key, el) : <Fragment key={key}>{el}</Fragment>;
}

/**
 * Vẽ nội dung bài viết: chuẩn hoá theo định dạng của CMS (bài lưu bằng bản cũ được nâng cấp, cấu trúc hỏng bị bỏ),
 * rồi vẽ từng khối. Khối/nút của plugin không có renderer (plugin tắt) → bỏ qua, dữ liệu vẫn nguyên trong DB.
 */
export async function renderContent(content: ContentDoc | unknown, ctx: RenderContext, transform?: (blocks: Block[]) => Block[] | Promise<Block[]>): Promise<ReactNode[]> {
  const { doc } = normalizeContent(content, { blocks: ctx.blocks });
  const blocks = transform ? await transform(doc.blocks) : doc.blocks;
  // Lần vẽ ngoài cùng gom CSS kiểu dáng của mọi khối (kể cả phần lồng bên trong) thành một thẻ <style>
  const own = !ctx.styles;
  if (own) {
    const notes = collectFootnotes(blocks);
    ctx = { ...ctx, styles: new Map(), used: ctx.assets?.length ? { types: new Set(), classes: new Set() } : undefined, headings: ctx.headings ?? collectHeadings(blocks), footnotes: ctx.footnotes ?? (notes.length ? { notes, prefix: String(ctx.post?.id ?? "x") } : undefined) };
  }
  const out = await Promise.all(blocks.map((b, i) => renderBlock(b, b.id ?? `b${i}`, ctx)));
  if (own && ctx.styles!.size) out.unshift(<style key="ecx-styles" data-ecx-styles="">{[...ctx.styles!.values()].join("")}</style>);
  if (own && ctx.used) out.push(...assetsFor(ctx.assets!, ctx.used));
  return out;
}

/**
 * Nhãn ô đồng ý có link: "[chữ](đường-dẫn)" → <a> mở tab mới (khách không mất nội dung đang nhập).
 * Chỉ nhận đường dẫn trong website ("/…") hoặc http(s); còn lại giữ chữ, bỏ link.
 */
function linkedLabel(text: string) {
  const out: ReactNode[] = [];
  let last = 0, i = 0;
  for (const m of text.matchAll(/\[([^\]\n]{1,120})\]\(([^)\s]{1,500})\)/g)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    const href = m[2].startsWith("/") && !m[2].startsWith("//") || /^https?:\/\//i.test(m[2]) ? m[2] : null;
    out.push(href ? <a key={i++} href={href} target="_blank" rel="noopener noreferrer">{m[1]}</a> : m[1]);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
