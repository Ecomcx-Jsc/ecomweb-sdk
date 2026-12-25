/**
 * Luật "AI" của validate (plan 64). Đỏ = không đóng gói được. Hình dạng theo hợp đồng core (AiContract.cs):
 *   "ai": { "aiContract": 1, "summary": "...",
 *           "data": { "<tên>": { "label": "...", "perLocale": true, "read": "perm", "write": "perm",
 *                                "fields": { "<trường>": "<role>" | { "role": "<role>", "fields": { ... } } } } } }
 * Việc riêng của plugin khai bằng code C# (IAiAction + IAiChangeKind đăng ký DI), KHÔNG liệt kê trong plugin.json —
 * kiểm ở bộ kiểm chuẩn khi chạy. Thuộc tính khối (blocks[].attributes) và cột (collections.*.fields) khai { type, role }.
 * Plugin chưa khai ai / ai.aiContract: AI vẫn dùng được các chức năng có khai quyền; chỉ nhắc cách khai thêm loại dữ liệu riêng.
 */
export const AI_ROLES = ["text", "label", "url", "media", "code", "config", "secret"];
// Kiểu vốn là số / chọn từ danh sách: không phải chuỗi nội dung → không cần role
const NON_TEXT = new Set(["number", "integer", "boolean", "checkbox", "date", "datetime", "time", "select", "enum", "color"]);
const SECRET_NAME = /^(password|passwd|secret|api_?key|private_?key|access_?token|refresh_?token|client_?secret|token|pin|otp)$/i;

const isText = (f) => !NON_TEXT.has(f?.type ?? "text");

function checkRole(where, f, errors) {
  if (f.role != null && !AI_ROLES.includes(f.role)) errors.push(`${where}: role "${f.role}" không hợp lệ (${AI_ROLES.join(", ")})`);
}

/** Trường ai.data: "role" (chuỗi) hoặc { role, fields } → [{ path, role, hasChildren }] (duyệt cả trường lồng). */
function walkFields(fields, path = "", out = []) {
  for (const [name, f] of Object.entries(fields ?? {})) {
    const obj = f && typeof f === "object" && !Array.isArray(f);
    const role = typeof f === "string" ? f : obj ? f.role : undefined;
    out.push({ path: `${path}${name}`, name, role, raw: f, hasChildren: obj && f.fields != null });
    if (obj) walkFields(f.fields, `${path}${name}.`, out);
  }
  return out;
}

/** @returns {{ errors: string[], warnings: string[] }} */
export function aiRules(manifest, kind = "plugin") {
  const errors = [];
  const warnings = [];
  const ai = manifest.ai && typeof manifest.ai === "object" && !Array.isArray(manifest.ai) ? manifest.ai : {};
  const data = ai.data;
  const optedIn = ai.aiContract != null || data != null;

  if (ai.aiContract != null && ai.aiContract !== 1) errors.push(`ai.aiContract "${ai.aiContract}" chưa được hỗ trợ (hiện chỉ có 1)`);
  if (manifest.aiContract != null) errors.push('"aiContract" phải nằm trong "ai" (ai.aiContract), không để ở gốc plugin.json');
  if (ai.actions != null) errors.push('"ai.actions" không còn trong plugin.json — việc riêng khai bằng code C# (IAiAction + IAiChangeKind đăng ký DI)');
  if (!optedIn) {
    if (kind === "plugin") warnings.push('AI chỉ thấy chức năng có khai quyền (RequireCapability, RequireAnyCapability); muốn AI đọc, dịch theo từng loại dữ liệu riêng thì khai thêm "ai.aiContract" / "ai.data"');
    return { errors, warnings };
  }
  if (data != null && (typeof data !== "object" || Array.isArray(data))) errors.push("ai.data phải là object theo tên loại dữ liệu");

  if (ai.bindings != null && (typeof ai.bindings !== "object" || Array.isArray(ai.bindings) || Object.values(ai.bindings).some((v) => typeof v !== "string" || !v)))
    errors.push('ai.bindings phải là object { "<tên nguồn>": "<quyền>" }');

  // Thuộc tính khối: chuỗi hiện cho người xem phải có role (visible:false = chỉ dùng nội bộ, không cần)
  for (const b of manifest.blocks ?? []) {
    for (const [key, a] of Object.entries(b?.attributes ?? {})) {
      const where = `blocks.${b.name}.${key}`;
      checkRole(where, a ?? {}, errors);
      if (isText(a) && a?.role == null && a?.visible !== false)
        errors.push(`${where}: chuỗi hiện cho người xem nhưng chưa khai role (text, label, url, media, code, config, secret) — AI không biết có nên dịch / giữ nguyên`);
      if (a?.role != null && a.role !== "secret" && SECRET_NAME.test(key)) errors.push(`${where}: tên giống bí mật nhưng role "${a.role}" — phải là "secret"`);
    }
  }
  // Cột dữ liệu plugin: chỉ cần role khi cột hiện ra website (public: true)
  for (const [name, c] of Object.entries(manifest.collections ?? {}))
    for (const f of c?.fields ?? []) {
      const where = `collections.${name}.${f.key}`;
      checkRole(where, f, errors);
      if (f.public === true && isText(f) && f.role == null) errors.push(`${where}: cột hiện cho người xem (public) nhưng chưa khai role`);
      if (f.role != null && f.role !== "secret" && SECRET_NAME.test(f.key ?? "")) errors.push(`${where}: tên giống bí mật nhưng role "${f.role}" — phải là "secret"`);
    }

  for (const [name, d] of Object.entries(data && typeof data === "object" && !Array.isArray(data) ? data : {})) {
    if (!/^[a-z0-9][a-z0-9_-]{0,59}$/.test(name)) errors.push(`ai.data: tên loại "${name}" không hợp lệ (a-z, 0-9, _ -, tối đa 60 ký tự)`);
    if (d?.audience === "visitor") errors.push(`ai.data.${name}: audience "visitor" chưa được hỗ trợ (chỉ nhân viên) — sẽ mở khi có chatbot khách`);
    if (d?.fields != null && (typeof d.fields !== "object" || Array.isArray(d.fields))) { errors.push(`ai.data.${name}.fields phải là object { "<trường>": "<role>" }`); continue; }
    for (const f of walkFields(d?.fields)) {
      const where = `ai.data.${name}.${f.path}`;
      if (f.role != null && !AI_ROLES.includes(f.role)) errors.push(`${where}: role "${f.role}" không hợp lệ (${AI_ROLES.join(", ")})`);
      else if (f.role == null && !f.hasChildren) errors.push(`${where}: chưa khai role (${AI_ROLES.join(", ")}) — AI không biết có nên dịch / giữ nguyên`);
      if (f.role != null && f.role !== "secret" && SECRET_NAME.test(f.name)) errors.push(`${where}: tên giống bí mật nhưng role "${f.role}" — phải là "secret"`);
      if (f.raw && typeof f.raw === "object" && f.raw.audience === "visitor") errors.push(`${where}: audience "visitor" chưa được hỗ trợ`);
    }
  }
  return { errors, warnings };
}
