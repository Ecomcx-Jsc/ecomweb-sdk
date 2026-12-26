// Gói ngôn ngữ cho trang quản trị: plugin chỉ gồm plugin.json + core-locales/<mã>.json (CMS ≥ 1.60).
import fs from "node:fs";
import path from "node:path";

const TEMPLATE = new URL("./admin-language.en.json", import.meta.url);
export const isAdminLanguage = (code) => /^[a-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$/.test(code ?? "") && code !== "vi" && code !== "en";

/** Giữ câu đã dịch, thêm câu mới (tạm bằng tiếng Anh), bỏ câu CMS không còn dùng. */
function merge(source, mine, count) {
  const out = {};
  for (const [key, text] of Object.entries(source)) {
    if (text && typeof text === "object") { out[key] = merge(text, mine?.[key] && typeof mine[key] === "object" ? mine[key] : {}, count); continue; }
    if (typeof text !== "string") continue;
    count.total++;
    out[key] = typeof mine?.[key] === "string" && mine[key] ? mine[key] : text;
    if (out[key] !== text) count.done++;
  }
  return out;
}

/** Tạo gói mới, hoặc cập nhật danh sách câu của gói đang có (`dir` chứa plugin.json). */
export function language(code, dir) {
  if (!isAdminLanguage(code)) throw new Error(`Mã ngôn ngữ "${code ?? ""}" không dùng được. Ví dụ: ja, ko, zh-Hant. Tiếng Việt và tiếng Anh đã có sẵn trong CMS.`);
  const manifestFile = path.join(dir, "plugin.json");
  const existing = fs.existsSync(manifestFile);
  const root = existing ? dir : path.join(dir, `lang-${code.toLowerCase()}`);
  if (!existing && fs.existsSync(root)) throw new Error(`Thư mục ${root} đã có. Vào thư mục đó rồi chạy lại để cập nhật.`);
  const file = path.join(root, "core-locales", `${code}.json`);
  const mine = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
  const count = { total: 0, done: 0 };
  const texts = merge(JSON.parse(fs.readFileSync(TEMPLATE, "utf8")), mine, count);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(texts, null, 1) + "\n");
  const name = new Intl.DisplayNames([code], { type: "language" }).of(code);
  const manifest = existing ? JSON.parse(fs.readFileSync(manifestFile, "utf8"))
    : { name, slug: `lang-${code.toLowerCase()}`, version: "1.0.0", description: `${name}: admin language pack`, requires: { cms: ">=1.60.0" },
        ai: { summary: `Adds ${new Intl.DisplayNames(["en"], { type: "language" }).of(code)} to the admin interface.`, useWhen: ["Someone wants to use the admin in this language."], avoidWhen: ["Translating the website's own content."], provides: "admin language" } };
  manifest.adminLanguages = [...new Set([...(manifest.adminLanguages ?? []), code])];
  fs.writeFileSync(path.join(root, "plugin.json"), JSON.stringify(manifest, null, 2) + "\n");
  return { root, file, ...count };
}
