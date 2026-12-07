// Sinh port/tasks/<id>.md: mỗi khối một việc nhỏ, đủ để một model yếu làm – kiểm – sửa mà không cần đọc lại cả skill.
// Mỗi task: lệnh tạo JSX → nơi nối → snippet đúng API SDK cho nguồn dữ liệu của khối → patch acf.json → lệnh kiểm riêng khối.
import path from "node:path";
import { acfKey, adapters, quote, scripts } from "./workflow.mjs";

const pascal = (value) => value.replace(/(^|[^a-zA-Z0-9]+)([a-zA-Z0-9])/g, (_, __, c) => c.toUpperCase());
const fence = (lang, body) => ["~~~" + lang, body, "~~~"].join("\n");
const SDK = "@ecomcx/ecomweb-theme-sdk";

/** acf.json tối thiểu cho khối: options page + group có sub_fields và defaultValue (schema ecomcx-custom-fields). */
export function acfPatch(block, pageTitle) {
  const key = acfKey(block);
  if (!key || block.acf?.type !== "group") return null;
  const fields = block.acf.fields ?? [];
  return {
    optionsPages: [{ slug: block.acf.page, title: pageTitle }],
    groups: [{
      id: key, title: block.acf.label ?? key, rules: { optionsPage: block.acf.page },
      fields: [{
        key, label: block.acf.label ?? key, type: "group",
        sub_fields: fields.map(({ key: k, label, type, defaultValue }) => ({ key: k, label, type, defaultValue: defaultValue ?? null })),
        defaultValue: Object.fromEntries(fields.map((f) => [f.key, f.defaultValue ?? null]))
      }]
    }]
  };
}

function dataSetup(block, page, layout) {
  const imports = new Set();
  const props = new Set();
  const setup = [];
  const markup = [];
  const menus = block.menus?.length ? block.menus : block.data.startsWith("menu:") ?
    [{ data: block.data, selector: block.selector }] : [];
  for (const menu of menus) {
    const location = menu.data.slice(5);
    const variable = `menu${pascal(location)}`;
    imports.add("getMenu");
    imports.add("Link");
    props.add("site");
    setup.push(`  const ${variable} = await getMenu(${JSON.stringify(location)}, site.locale);`);
    markup.push(`  // Menu ${location} tại ${menu.selector}: lặp ${variable}?.items ?? [] theo đúng thẻ/class gốc.`,
      "  // Dùng item.children cho menu con; khai menuLocations trong theme.json và gán menu trong CMS.");
  }
  const key = acfKey(block);
  const fields = block.acf?.fields ?? [];
  if (key) {
    props.add("site");
    setup.push(`  const values = (site.extra?.acf as Record<string, unknown> | undefined)?.[${JSON.stringify(key)}] as {`,
      ...fields.map((field) => `    ${field.key}?: ${field.type === "media" ? "{ url: string } | null" : "string"};`), "  } | undefined;");
    for (const field of fields) {
      const value = `values?.${field.key}`;
      if (field.type === "media") {
        const binding = field.label === "Ảnh nền" || /_background(?:_\d+)?$/.test(field.key) ?
          `style.backgroundImage = \`url(\${${value}?.url ?? fallbackUrl})\`` : `src={${value}?.url ?? fallbackUrl}`;
        markup.push(`  // ${field.originalPath ?? field.originalUrl ?? field.label}: ${binding}.`);
      } else markup.push(`  // ${JSON.stringify(field.defaultValue)} → {${value}}.`);
    }
  }
  if (block.data.startsWith("terms:")) {
    imports.add("getTerms");
    imports.add("Link");
    setup.push(`  const terms = await getTerms({ taxonomy: ${JSON.stringify(block.data.slice(6))}, hideEmpty: false });`);
    markup.push("  // Lặp terms theo markup gốc, dùng term.id, term.link, term.name và term.count.");
  }
  if (block.data === "posts" || block.data.startsWith("plugin:") && block.kind === "products") {
    imports.add("Link");
    if (/^templates\/(?:archive|category|tag|taxonomy|author|search|home)/.test(page.template ?? "")) {
      props.add("data");
      setup.push("  const posts = data.posts ?? [];");
    } else {
      imports.add("getPosts");
      setup.push(`  const { items: posts } = await getPosts({ type: ${JSON.stringify(block.kind === "products" ? "product" : "post")}, perPage: 8 });`);
    }
    markup.push("  // Lặp posts theo đúng thẻ gốc, dùng post.id, post.title, post.link và post.featuredMedia.");
  }
  if (["search", "filter"].includes(block.kind) || block.data === "data") {
    props.add("data");
    const guidance = {
      breadcrumb: '  // Giữ breadcrumb gốc; dùng t("breadcrumbs.home"), data.term?.name và data.post?.title ?? data.title.',
      pagination: "  // Dùng <Pagination data={data} /> hoặc lặp số trang với pageLinkWithQuery(data.basePath, n, query).",
      search: '  // Giữ form GET action="/" với input name="s" và defaultValue={data?.search ?? ""}.',
      filter: "  // Giữ form GET action={data.basePath}; đọc data.query, giữ các điều kiện khác và bỏ page khi lọc lại. Dùng fq_price_min, fq_price_max, fq_stock, fq_sale hoặc fq_sort theo điều khiển thực tế.",
      toolbar: "  // Số kết quả lấy từ data.total; ô sắp xếp dùng tham số fq_sort.",
      "page-header": "  // Tiêu đề lấy từ data.term?.name ?? data.post?.title ?? data.title.",
      "product-detail": "  // Dùng data.post cho thư viện ảnh, mô tả và tab tương ứng."
    };
    if (block.kind === "breadcrumb") {
      imports.add("getT");
      imports.add("Link");
      setup.push("  const t = await getT();");
    }
    if (block.kind === "pagination") {
      imports.add("Pagination");
      imports.add("pageLinkWithQuery");
      setup.push('  const query = data.kind === "search" && data.search ? { ...data.query, s: data.search } : data.query;');
    }
    markup.push(guidance[block.kind] ?? "  // Đọc nội dung từ data theo vai trò khối.");
  }
  if (block.data.startsWith("plugin:")) {
    const [, slug, integration] = /^plugin:([^:]+):(.*)$/s.exec(block.data);
    const shortcode = integration.match(/\[[^\]]+\]/)?.[0];
    if (shortcode) {
      imports.add("PostContent");
      props.add("data");
      let html = JSON.stringify(shortcode);
      if (shortcode.startsWith("[contact-form")) {
        props.add("settings");
        const formSetting = `${block.id.replaceAll("-", "_")}_form_id`;
        setup.push(`  const configuredFormId = settings[${JSON.stringify(formSetting)}];`,
          '  const formId = typeof configuredFormId === "number" && Number.isSafeInteger(configuredFormId) && configuredFormId > 0 ? configuredFormId : null;');
        markup.push(`  // Tạo form trong CMS, thêm thiết lập số ${formSetting} và lưu ID form mới vào thiết lập đó.`);
        html = '`[contact-form id="${formId}"]`';
      }
      const element = `<PostContent post={data?.post ?? null} content={{ version: 1, blocks: [{ type: "html", data: { html: ${html} } }] }} />`;
      markup.push(`  // Ở đúng vị trí tích hợp trong markup gốc: ${shortcode.startsWith("[contact-form") ? `{formId !== null && ${element}}` : element}`);
    } else {
      imports.add("getPlugin");
      props.add("site");
      setup.push(`  const plugin = await getPlugin(${JSON.stringify(slug)}, site);`);
      markup.push("  // Tra kiểu công khai và tích hợp của plugin đã chọn, nối kết quả vào markup gốc và xử lý trường hợp plugin chưa bật.");
    }
  }
  if (!setup.length && !markup.length) return "";
  const propList = [...props];
  const type = layout ? "LayoutProps" : "TemplateProps";
  if (propList.length) imports.add(`type ${type}`);
  return [
    `Trong \`${layout ? "layout.tsx" : page.template}\`, render \`<${block.name}${propList.map((prop) => ` ${prop}={${prop}}`).join("")} />\`.`,
    "",
    fence("tsx", `${imports.size ? `import { ${[...imports].join(", ")} } from "${SDK}";\n\n` : ""}export default async function ${block.name}(${propList.length ? `{ ${propList.join(", ")} }: Pick<${type}, ${propList.map((prop) => JSON.stringify(prop)).join(" | ")}>` : ""}) {\n${[...setup, ...markup, "  // Dán return JSX đã chuyển từ html2jsx tại đây.", "  return null;"].join("\n")}\n}`),
    "",
    "Giữ component này ở phía server. Dùng component client riêng cho phần tương tác."
  ].join("\n");
}

export function renderTask({ theme, port, page, block: b, decisions }) {
  const snapshot = b.snapshot ?? page.snapshot;
  const entry = b.entry ?? page.template;
  const jsx = ["node", path.join(scripts, "html2jsx.mjs"), path.join(port, snapshot, `dom-${b.captureWidth ?? 1920}.html`),
    "--select", b.selector, "--out", path.join(theme, b.target), "--name", b.name, "--media", path.join(theme, "assets", "media")].map(quote).join(" ");
  const check = ["node", path.join(scripts, "verify.mjs"), theme, "--block", b.id, "--scope", "port"].map(quote).join(" ");
  const choice = decisions?.features?.[b.feature];
  const out = [`# Task ${b.id} · ${b.kind}`, "",
    `Trang \`${page.route ?? "layout"}\` · template \`${entry}\` · nguồn dữ liệu \`${b.data}\`${b.feature ? ` · tính năng \`${b.feature}\`${choice ? ` (người dùng chọn: ${choice.action}${choice.plugin ? " " + choice.plugin : ""})` : ""}` : ""}`, "",
    "Làm đúng thứ tự. Không sửa thẻ/class do html2jsx sinh, chỉ thay nội dung bằng dữ liệu CMS.", ""];
  if (choice?.action === "drop") {
    out.push("## Người dùng đã chọn BỎ tính năng này", "", `Không tạo ${b.target}. Nếu đã có, xoá và bỏ import khỏi \`${entry}\`.`, "", "## Kiểm", "", fence("sh", check), "");
    return out.join("\n");
  }
  out.push("## 1. Tạo markup", "", fence("sh", jsx), "",
    `## 2. Nối vào trang`, "", `Import \`${b.target}\` trong \`${entry}\` và render nó${entry === "layout.tsx" ? " (header/footer dùng chung)" : ""}. Truyền \`site\`/\`data\` từ props của ${entry === "layout.tsx" ? "LayoutProps" : "TemplateProps"}. Phần tử ngoài cùng của khối phải có \`data-port-block="${b.id}"\`.`, "",
    "## 3. Thay nội dung bằng dữ liệu CMS", "");
  const setup = dataSetup(b, page, entry === "layout.tsx");
  if (setup) out.push(setup, "");
  if (b.dataSample?.length) out.push(`Chữ sinh từ dữ liệu, KHÔNG gõ cứng, KHÔNG đưa vào ACF: ${b.dataSample.map((t) => JSON.stringify(t)).join(", ")}.`, "");
  const key = acfKey(b);
  if (key && b.acf?.type === "group") {
    out.push(`### Trường ACF \`${key}\` (đọc ở \`site.extra.acf\`)`, "", 
      "Gộp vào `acf.json` (thêm vào mảng có sẵn, không ghi đè nhóm khác; mỗi optionsPage chỉ khai một lần):", "",
      fence("json", JSON.stringify(acfPatch(b, page.route ? `Trang ${page.route}` : "Đầu trang & chân trang"), null, 2)), "");
    const images = (b.acf.fields ?? []).filter((f) => f.type === "media");
    if (images.length) out.push("Chép ảnh vào assets/media và dùng URL ảnh đã import làm fallbackUrl. Tải ảnh lên CMS và gán theo từng trường:",
      ...images.map((field) => `- \`${field.key}\` ← \`${field.originalPath ? "port/" + field.originalPath : field.originalUrl}\``), "");
  }
  for (const motion of b.behaviors) {
    const adapter = adapters[motion.library];
    out.push(`## 4. Hành vi ${motion.library} ${motion.version ?? ""}`.trim(), "");
    if (!adapter) { out.push("DỪNG: thư viện chưa có adapter. Báo người dùng, không tự viết slider.", ""); continue; }
    const kit = adapter.kit ? [adapter.kit] : ["SwiperAdapter.tsx", "swiper-runtime.mjs", "swiper-runtime.d.mts", "behavior-runtime.mjs"];
    const directory = path.join(theme, "components", "kit");
    const commands = [
      ["mkdir", "-p", directory],
      ["cp", ...kit.map((file) => path.resolve(scripts, "../kit", file)), directory]
    ];
    if (adapter.package) commands.unshift(["npm", "--prefix", theme, "install", "--save-exact", `${adapter.package}@${adapter.version}`]);
    out.push(fence("sh", commands.map((command) => command.map(quote).join(" ")).join("\n")), "");
    const kitImport = path.posix.relative(path.posix.dirname(b.target), "components/kit");
    const selector = motion.selector ?? b.selector;
    if (motion.library === "swiper") {
      const id = `${b.id}-swiper-${b.behaviors.indexOf(motion) + 1}`;
      out.push(`Giữ cây DOM gốc tại \`${selector}\` (gồm wrapper, slide và nút điều khiển), gán \`data-port-slider="${id}"\` vào node đó và render adapter bên cạnh.`,
        "", `Import \`import SwiperAdapter from "${kitImport}/SwiperAdapter"\`.`, "",
        fence("tsx", `<SwiperAdapter selector={${JSON.stringify(`[data-port-slider="${id}"]`)}} options={${JSON.stringify(motion.options ?? {}, null, 2)}} />`), "");
    } else {
      const options = motion.options ?? {};
      const owl = motion.library === "owl";
      const renamed = owl ? { smartSpeed: "speed", mouseDrag: "drag" } :
        { slidesToShow: "items", slidesToScroll: "slideBy", infinite: "loop", arrows: "nav", autoplaySpeed: "autoplayTimeout", centerMode: "center", draggable: "drag", initialSlide: "startPosition", variableWidth: "autoWidth" };
      const shared = new Set("items margin loop nav dots autoplay autoplayTimeout autoplayHoverPause speed slideBy autoWidth animateIn animateOut fade center drag startPosition dotsData navText".split(" "));
      const convert = (values) => Object.fromEntries(Object.entries(values ?? {}).map(([key, value]) => [renamed[key] ?? key, value]).filter(([key]) => shared.has(key)));
      const props = convert(options);
      if (owl && options.responsive && !Array.isArray(options.responsive)) {
        props.responsive = Object.fromEntries(Object.entries(options.responsive).filter(([width]) => /^\d+$/.test(width)).map(([width, values]) => [width, convert(values)]));
      }
      const opening = Object.entries(props).map(([key, value]) => ` ${key}={${JSON.stringify(value)}}`).join("");
      out.push(`Thay chính node slider \`${selector}\` bằng \`<${adapter.component}>\`. Giữ thẻ gốc qua as, class gốc qua className, mỗi con trực tiếp là một slide.`, "",
        `Import \`import { ${adapter.component} } from "${kitImport}/Carousel"\`.`, "",
        fence("tsx", `<${adapter.component}${opening}>\n  {/* Dán các slide gốc đã chuyển vào đây */}\n</${adapter.component}>`), "");
      if (selector === b.selector) out.push(`Đặt \`attrs={{ "data-port-block": "${b.id}" }}\` trên adapter.`, "");
      if (!owl && Array.isArray(options.responsive)) out.push("Đổi breakpoint Slick theo chiều rộng tối đa sang bảng min-width của kit, giữ thứ tự và đối chiếu ở hai phía từng breakpoint.", "",
        fence("json", JSON.stringify(options.responsive, null, 2)), "");
    }
  }
  out.push("## Kiểm (chạy sau mỗi lần sửa, chỉ xong khi in ĐẠT)", "", fence("sh", check), "");
  return out.join("\n");
}
