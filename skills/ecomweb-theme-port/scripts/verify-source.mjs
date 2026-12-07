import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { acfKey, assertFile } from "./workflow.mjs";

export function sourceFiles(root) {
  const files = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      if (entry.name.startsWith(".") || ["node_modules", "dist", "build", "port", "coverage"].includes(entry.name)) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      if (entry.isFile() && /\.(?:[cm]?[jt]sx?|css|scss|sass|less|html|svg|json)$/i.test(file) &&
          !/\.report\.json$|\.d\.[cm]?ts$|(?:^|\/)(?:package-lock|tsconfig).*\.json$/.test(file)) {
        const text = fs.readFileSync(path.join(root, file), "utf8");
        const script = /\.[cm]?[jt]sx?$/.test(file);
        const ast = script ? ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true) : null;
        const nodes = [];
        if (ast) {
          const visit = (n) => { nodes.push(n); ts.forEachChild(n, visit); };
          visit(ast);
        }
        files.set(file, { file, text, ast, nodes });
      }
    }
  };
  walk("");
  return files;
}
export const literal = (node) => node && (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node) || ts.isJsxText(node)) ? node.text : null;
export const property = (node, name) => node.attributes?.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name)?.initializer;
export const attribute = (node, name) => {
  const value = property(node, name);
  return literal(value && ts.isJsxExpression(value) ? value.expression : value);
};
const tag = (n) => ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n) ? n.tagName.getText() : null;
const identifier = (n) => ts.isIdentifier(n) ? n.text : ts.isPropertyAccessExpression(n) ? n.name.text : "";
const contains = (ancestor, node) => ancestor && node.pos >= ancestor.pos && node.end <= ancestor.end;
const nearest = (node, test) => {
  for (let n = node.parent; n; n = n.parent) if (test(n)) return n;
  return null;
};
const jsxValue = (n) => ts.isJsxExpression(n) || ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n);
const bindUses = (unit, symbol, origin) => unit.nodes.some((n) => ts.isIdentifier(n) && n.text === symbol &&
  n !== origin && !nearest(n, ts.isImportDeclaration) &&
  (nearest(n, jsxValue) || nearest(n, ts.isReturnStatement)));
function moduleSpec(n) {
  if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && !n.isTypeOnly && !n.importClause?.isTypeOnly) return literal(n.moduleSpecifier);
  if (ts.isCallExpression(n) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || n.expression.getText() === "require")) return literal(n.arguments[0]);
  return null;
}
function importNames(n) {
  const clause = n.importClause;
  if (!clause) return [];
  const bindings = clause.namedBindings;
  return [
    ...(clause.name ? [["default", clause.name.text, clause.name]] : []),
    ...(bindings && ts.isNamedImports(bindings) ? bindings.elements.filter((e) => !e.isTypeOnly).map((e) => [e.propertyName?.text ?? e.name.text, e.name.text, e.name]) : []),
    ...(bindings && ts.isNamespaceImport(bindings) ? [["*", bindings.name.text, bindings.name]] : [])
  ];
}
function resolveImport(files, file, spec) {
  if (!spec || !/^(\.|@\/)/.test(spec)) return null;
  const base = path.normalize(spec.startsWith("@/") ? spec.slice(2) : path.join(path.dirname(file), spec));
  return [base, base.replace(/\.[cm]?js$/, ""), path.join(base, "index")].flatMap((p) =>
    [p, ...[".tsx", ".ts", ".jsx", ".js", ".mjs", ".mts", ".css"].map((ext) => p + ext)]).find((p) => files.has(p));
}

function declarations(unit) {
  const locals = new Map(), exported = new Map();
  const remember = (name, node, statement) => {
    if (name) locals.set(name, node);
    if (statement.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)) {
      const key = statement.modifiers.some((mod) => mod.kind === ts.SyntaxKind.DefaultKeyword) ? "default" : name;
      if (key) exported.set(key, node);
    }
  };
  for (const statement of unit.ast?.statements ?? []) {
    if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) remember(statement.name?.text, statement, statement);
    if (ts.isVariableStatement(statement)) {
      for (const node of statement.declarationList.declarations) if (ts.isIdentifier(node.name)) remember(node.name.text, node, statement);
    }
    if (ts.isExportAssignment(statement)) exported.set("default", statement.expression);
  }
  return { locals, exported };
}

function constantBoolean(node) {
  if (ts.isParenthesizedExpression(node)) return constantBoolean(node.expression);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword || node.kind === ts.SyntaxKind.NullKeyword) return false;
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    const operand = constantBoolean(node.operand);
    return operand === undefined ? undefined : !operand;
  }
}

function visitReachableChildren(node, visit) {
  if (ts.isConditionalExpression(node) || ts.isIfStatement(node)) {
    const condition = ts.isIfStatement(node) ? node.expression : node.condition;
    const value = constantBoolean(condition);
    if (value !== undefined) {
      const branch = ts.isIfStatement(node) ?
        (value ? node.thenStatement : node.elseStatement) : (value ? node.whenTrue : node.whenFalse);
      if (branch) visit(branch);
      return;
    }
  }
  if (ts.isBinaryExpression(node)) {
    const left = constantBoolean(node.left);
    if (left === false && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
        left === true && node.operatorToken.kind === ts.SyntaxKind.BarBarToken) {
      visit(node.left);
      return;
    }
  }
  if (ts.isBlock(node)) {
    for (const statement of node.statements) {
      visit(statement);
      if (ts.isReturnStatement(statement) || ts.isThrowStatement(statement)) break;
    }
    return;
  }
  ts.forEachChild(node, visit);
}

function renderRoot(node) {
  let expression = ts.isJsxOpeningElement(node) ? node.parent : node;
  while (expression.parent) {
    const parent = expression.parent;
    if (ts.isReturnStatement(parent) || ts.isArrowFunction(parent) && parent.body === expression ||
        ts.isExportAssignment(parent)) return true;
    if (jsxValue(parent) || ts.isParenthesizedExpression(parent) || ts.isConditionalExpression(parent) ||
        ts.isBinaryExpression(parent) || ts.isArrayLiteralExpression(parent)) {
      expression = parent;
      continue;
    }
    return false;
  }
  return false;
}

// Duyệt export được gọi từ entry, rồi đến các khai báo và import mà phần mã sống tham chiếu.
export function renderGraph(files, entries) {
  const seen = new Set(), graph = new Map();
  const queue = entries.map((file) => [file, /^layout\.tsx$|^templates\//.test(file) ? "default" : "*"]);
  for (const [file, name] of queue) {
    const unit = files.get(file), visitKey = file + ":" + name;
    if (!unit || seen.has(visitKey)) continue;
    seen.add(visitKey);
    if (!graph.has(file)) graph.set(file, new Set());
    const nodes = graph.get(file);
    if (!unit.ast) continue;
    const { locals, exported } = declarations(unit);
    const active = new Set(name === "*" ? (exported.size ? exported.values() : locals.values()) : exported.has(name) ? [exported.get(name)] : []);
    for (const n of unit.ast.statements) {
      if (ts.isImportDeclaration(n)) nodes.add(n);
      if (!ts.isExportDeclaration(n) || n.isTypeOnly) continue;
      const dest = resolveImport(files, file, moduleSpec(n));
      if (n.exportClause && ts.isNamedExports(n.exportClause)) {
        for (const e of n.exportClause.elements) {
          if (e.isTypeOnly || name !== "*" && e.name.text !== name) continue;
          const symbol = e.propertyName?.text ?? e.name.text;
          if (dest) queue.push([dest, symbol]);
          else if (locals.has(symbol)) active.add(locals.get(symbol));
        }
      } else if (dest && name !== "default") queue.push([dest, name]);
    }
    const references = new Set(), discardedJsx = new Set();
    for (const statement of active) {
      const visit = (n) => {
        nodes.add(n);
        if (ts.isIdentifier(n) && (!ts.isPropertyAccessExpression(n.parent) || n.parent.expression === n)) {
          references.add(n.text);
          if (locals.has(n.text)) active.add(locals.get(n.text));
        }
        const dest = ts.isCallExpression(n) && resolveImport(files, file, moduleSpec(n));
        if (dest) queue.push([dest, "*"]);
        if ((ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) &&
            ts.isExpressionStatement(n.parent)) discardedJsx.add(n);
        visitReachableChildren(n, (child) => { if (!discardedJsx.has(child)) visit(child); });
      };
      visit(statement);
    }
    for (const n of unit.ast.statements) {
      if (!ts.isImportDeclaration(n)) continue;
      const dest = resolveImport(files, file, moduleSpec(n));
      if (!dest) continue;
      const bindings = importNames(n);
      if (!bindings.length && !n.importClause) queue.push([dest, "*"]);
      for (const [exportedName, local] of bindings) if (references.has(local)) queue.push([dest, exportedName]);
    }
  }
  return new Map([...graph].map(([file, nodes]) => [file, { ...files.get(file), nodes: [...nodes] }]));
}
export const reachable = (files, entries) => new Set(renderGraph(files, entries).keys());

export function menuLocations(unit) {
  const imported = new Map();
  for (const n of unit.nodes) if (ts.isImportDeclaration(n) && literal(n.moduleSpecifier) === "@ecomcx/ecomweb-theme-sdk") {
    for (const [name, local] of importNames(n)) imported.set(local, name);
  }
  const locations = new Set();
  for (const node of unit.nodes) {
    const jsx = tag(node);
    if (jsx && imported.get(jsx) === "Menu") {
      if (!property(node, "menuId")) locations.add(attribute(node, "location"));
    }
    if (!ts.isCallExpression(node) || imported.get(identifier(node.expression)) !== "getMenu") continue;
    const declaration = nearest(node, ts.isVariableDeclaration);
    const fn = nearest(node, ts.isFunctionLike);
    if (declaration && fn && ts.isIdentifier(declaration.name)) {
      const name = declaration.name.text;
      const flowsToRender = (variable, visited = new Set()) => {
        if (visited.has(variable)) return false;
        const next = new Set([...visited, variable]);
        return unit.nodes.some((n) => {
          if (!ts.isIdentifier(n) || n.text !== variable || !contains(fn, n)) return false;
          if (nearest(n, jsxValue) || nearest(n, ts.isReturnStatement) && nearest(n, ts.isCallExpression)?.expression.getText().endsWith(".map")) return true;
          const alias = nearest(n, ts.isVariableDeclaration);
          return alias && ts.isIdentifier(alias.name) && contains(alias.initializer, n) && flowsToRender(alias.name.text, next);
        });
      };
      if (flowsToRender(name)) locations.add(literal(node.arguments[0]));
    }
  }
  return [...locations].filter(Boolean);
}

function findings(unit, pattern, sources = unit.text) {
  const items = [...sources.matchAll(pattern)];
  if (!items.length) return null;
  const examples = [...new Set(items.map((m) => m[0].slice(0, 115)))].slice(0, 3);
  return `${unit.file} · ${items.length} chỗ · ${examples.join(" | ")}`;
}
const loopback = /(?:https?:\/\/|(?<=["'\x60(=\s])(?:\/\/)?)(?:localhost(?:\.localdomain)?|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])(?=[:\/ "'\x60),]|$)|:5120(?=\/|["'\x60)|#]|$)/gi;
const oldLink = /(?:href|src|action|url|to|poster|srcset)\s*[:=]\s*(?:\{\s*)?["'`][^"'\x60\s<>]{0,500}?\.(?:html?|php)(?=[\/?"'#&\x60\s]|$)/gi;
const shopRoute = /(?:href|action|to|redirect|push|cart|checkout|account|wishlist|tracking)\s*(?:[:=]|\()\s*(?:\{\s*)?["'`]\/(?:cart|checkout|my-account|account|wishlist|shop|gio-hang|thanh-toan|tai-khoan|products)(?=\/|["'\x60?#$])/gi;
export function lintSources(files, live, hosts) {
  const results = new Map();
  const add = (code, entry) => { if (entry) { if (!results.has(code)) results.set(code, []); results.get(code).push(entry); } };
  const hostPattern = hosts.length ? new RegExp(`(?:https?:)?//(?:${hosts.map((host) => host.replace(/[.*+?^$${}()|[\]\\]/g, "\\$&")).join("|")})(?=[:/?"'#\\s]|$)`, "gi") : null;
  for (const u of files.values()) {
    const texts = u.ast ? u.nodes.filter((n) => ts.isStringLiteralLike(n) || ts.isTemplateLiteralToken(n)).map((n) => n.text).join("\n")
      : u.text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, "");
    // Dựng lại đoạn mã từ cú pháp để bỏ comment và giữ ngữ cảnh của thuộc tính.
    const code = u.ast ? ts.createPrinter({ removeComments: true }).printFile(u.ast) : texts;
    add("url-loopback", findings(u, loopback, texts));
    add("url-long", findings(u, /https?:\/\/[^\s"'<>]{1,300}?https?:\/\//gi, texts));
    add("url-httrack", findings(u, oldLink, code));
    add("url-wordpress", findings(u, /(?:wp-content\/|[^\s"']+\.php(?=[?"'\s#]|$))/gi, texts));
    if (hostPattern) add("url-host-nguon", findings(u, hostPattern, texts));
    if (!u.ast && !/\.html$/i.test(u.file)) continue;
    add("dau-vet-wordpress", findings(u, /\bwpcf7[\w-]*|admin-ajax|<form\b[^>]*(?:action\s*=\s*(?:\{\s*)?["'][^"'>]*(?:woocommerce|[?&](?:wc-ajax|add-to-cart)=))/gi, code));
    add("id-go-cung", findings(u, /(?:\bdata-(?:product|post|variation)[-_]id|\b(?:productId|postId|variantId|relatedProductIds|productIds|postIds))\s*[:=]\s*(?:\{\s*)?(?:\[\s*)?["']?\d+|\b(?:getPost|getProduct|getProductsByIds|getPostsByIds)\s*\(\s*(?:\[\s*)?["']?\d+|\[\s*(?:product-reviews|buy-button)\s+id=["']?\d+/gi, code));
    add("duong-dan-ban-hang", findings(u, shopRoute, code));
    if (/wishlist|cart|giỏ|yeuthich/i.test(u.file) || /wishlist|\becx.?cart\b|\bcart.?key\b/i.test(code)) {
      add("localstorage-ban-hang", findings(u, /\blocalStorage\s*(?:\?\.)?\s*\.?(?:getItem|setItem|removeItem|\[)\s*\(?/gi, code));
    }
    if (live.has(u.file) || !live.size) {
      const hardLinks = [...code.matchAll(/<li\b[^>]*>\s*<(?:a|Link)\b[^>]*\bhref\s*=\s*(?:\{\s*)?["']/gi)].length;
      if (hardLinks >= 4 && (/header|footer|menu|nav|layout/i.test(u.file) || /<(?:header|footer|nav)\b/i.test(code))) {
        add("menu-go-cung", `${u.file} · ${hardLinks} mục li có href cố định`);
      }
    }
    add("carousel-tu-che", findings(u, /\becx-carousel\b/g, texts));
    if (/(?:^|\/)(?:Carousel|SliderBehavior)\.[jt]sx$/.test(u.file) && /requestAnimationFrame|setInterval|setTimeout|translate[3X]|useState/.test(code) && !isKitCarousel(u) &&
        !/from ["'](?:swiper|slick-carousel|owl\.carousel|@splidejs\/splide|@glidejs\/glide|flickity)/.test(code)) {
      add("carousel-tu-che", u.file);
    }
  }
  return results;
}

export function hasMarker(unit, id) {
  return unit?.nodes.some((node) => {
    if (!tag(node) || !renderRoot(node)) return false;
    const attrs = property(node, "attrs");
    const marker = attrs && ts.isJsxExpression(attrs) && attrs.expression && ts.isObjectLiteralExpression(attrs.expression) ?
      attrs.expression.properties.find((prop) => ts.isPropertyAssignment(prop) && literal(prop.name) === "data-port-block") : null;
    const value = attribute(node, "data-port-block") ?? (marker && literal(marker.initializer));
    if (!value?.split(/\s+/).includes(id)) return false;
    if (ts.isJsxSelfClosingElement(node)) {
      return /^(?:img|picture|video|audio|iframe|input|svg|source)$/.test(tag(node)) || /^[A-Z]/.test(tag(node));
    }
    return node.parent.children.some((child) => ts.isJsxText(child) ? child.text.trim() :
      !ts.isJsxExpression(child) || child.expression && constantBoolean(child.expression) !== false);
  }) ?? false;
}
const kitCarousel = fs.readFileSync(new URL("../kit/Carousel.tsx", import.meta.url), "utf8");
const isKitCarousel = (unit) => unit.text.replaceAll("\r\n", "\n").trimEnd() === kitCarousel.replaceAll("\r\n", "\n").trimEnd();
export function usesAdapter(unit, adapter, files) {
  return unit.nodes.some((n) => {
    if (!ts.isImportDeclaration(n)) return false;
    const spec = literal(n.moduleSpecifier);
    if (spec?.split("/").at(-1)?.replace(/\.[jt]sx?$/, "") !== (adapter.kit?.replace(/\.tsx$/, "") ?? adapter.component)) return false;
    if (adapter.kit) {
      const file = files.get(resolveImport(files, unit.file, spec));
      if (!file || !isKitCarousel(file)) return false;
      return importNames(n).some(([exported, local]) => exported === adapter.component && unit.nodes.some((node) => tag(node) === local));
    }
    return importNames(n).some(([, name, origin]) => bindUses(unit, name, origin));
  });
}
export function hasRealAdapter(root, files, unit, adapter, pkg) {
  if (adapter.kit) return [...renderGraph(files, [unit.file]).values()].some((entry) => usesAdapter(entry, adapter, files));
  if ((pkg?.dependencies?.[adapter.package] ?? pkg?.devDependencies?.[adapter.package]) !== adapter.version || !usesAdapter(unit, adapter)) return false;
  const adapterFile = [...reachable(files, [unit.file])].find((file) => path.basename(file) === adapter.component + ".tsx" && assertFile(root, file));
  return adapterFile && [...reachable(files, [adapterFile])].some((file) => files.get(file).nodes.some((node) => {
    const spec = moduleSpec(node);
    return spec === adapter.package || spec?.startsWith(adapter.package + "/");
  }));
}

export function usesPlugin(scoped, slug, integration) {
  const shortcodes = [...integration.matchAll(/\[([a-z][\w-]+)/g)].map((match) => match[1]);
  const browserApis = [...integration.matchAll(/window\.ecomcx\.([\w]+)/g)].map((match) => match[1]);
  for (const unit of scoped) {
    const { nodes } = unit;
    const postContent = new Set(nodes.filter((node) => ts.isImportDeclaration(node) && literal(node.moduleSpecifier) === "@ecomcx/ecomweb-theme-sdk")
      .flatMap(importNames).filter(([name]) => name === "PostContent").map(([, local]) => local));
    for (const node of nodes) {
      if (shortcodes.length) {
        if (!postContent.has(tag(node)) || !renderRoot(node)) continue;
        const content = property(node, "content");
        if (!content || !ts.isJsxExpression(content)) continue;
        const document = content.expression;
        const html = nodes.filter((part) => ts.isPropertyAssignment(part) &&
          contains(document, part) && (literal(part.name) ?? part.name.getText()) === "html").map((part) => part.initializer);
        if (html.some((value) => {
          const text = literal(value) ?? (ts.isTemplateExpression(value) ? value.head.text : "");
          return shortcodes.some((name) => new RegExp(`\\[${name}(?=[\\s\\]])`).test(text));
        })) return true;
        continue;
      }
      if (ts.isCallExpression(node) && /(?:^|\.)(?:getPlugin|pluginFetch|pluginClient)$/.test(node.expression.getText()) && literal(node.arguments[0]) === slug) return true;
      if (ts.isPropertyAccessExpression(node) && browserApis.includes(node.name.text) &&
          /^(?:window\??\.)?ecomcx$/.test(node.expression.getText())) return true;
    }
  }
  return false;
}

export function scanBlock(files, unit, block) {
  const key = acfKey(block);
  const scoped = [...renderGraph(files, [unit.file]).values()];
  const normalized = (value) => value.replace(/\s+/g, " ").trim();
  const originals = new Set((block.originalText ?? []).map(normalized).filter(Boolean));
  const dynamic = scoped.some((u) => u.nodes.some((n) => {
    if (!key) return false;
    if (ts.isPropertyAccessExpression(n) && n.name.text === key) return true;
    if (ts.isElementAccessExpression(n) && literal(n.argumentExpression) === key) return true;
    if (ts.isBindingElement(n) && (n.propertyName ?? n.name).getText() === key) return true;
    return ts.isCallExpression(n) && /field|options|acf/i.test(n.expression.getText()) && n.arguments.some((arg) => literal(arg) === key);
  }));
  const hard = [];
  // Kiểm ngay file khối. Component con được kiểm bằng khối riêng của manifest.
  for (const n of unit.nodes) {
    const value = literal(n);
    if (key && value && (block.data.startsWith("acf:") && ts.isJsxText(n) && /[\p{L}\p{N}]/u.test(value) || originals.has(normalized(value)))) hard.push(normalized(value).slice(0, 100));
    const image = tag(n) && /^(?:img|image|Img|Image)$/.test(tag(n)) ? property(n, "src") ?? property(n, "media") : null;
    if (key && image && block.data.startsWith("acf:")) {
      const inner = ts.isJsxExpression(image) ? image.expression : image;
      const src = literal(inner);
      const expr = inner?.getText() ?? "";
      if (src || /^(?:M|MEDIA|IMAGES)\b|^["'`]|\.(?:webp|jpe?g|png|avif|gif)["'`]/i.test(expr) ||
          unit.nodes.some((node) => ts.isImportDeclaration(node) && /\.(?:media|webp|jpe?g|png|avif|gif)(?:\.ts)?$/.test(literal(node.moduleSpecifier) ?? "") &&
            importNames(node).some(([, name]) => expr === name || expr.startsWith(name + ".")))) hard.push(src ?? expr);
    }
  }
  return { dynamic, hard: [...new Set(hard)], scoped };
}
