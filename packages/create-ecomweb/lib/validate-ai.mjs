/**
 * Luật "AI" của validate (plan 64, Quy trình mục 1). Đỏ = không đóng gói được.
 *
 * Khai báo trong plugin.json:
 *   "aiContract": 1,
 *   "ai": {
 *     "summary": "...",                                   // (đã có)
 *     "data":    [{ "name": "faq", "perLocale": true, "read": "perm", "write": "perm",
 *                   "fields": [{ "key": "question", "type": "text", "role": "text" }] }],
 *     "actions": [{ "id": "<slug>.<việc>", "description": "...", "risk": "read|write|money", "audience": "staff",
 *                   "permission": "...", "input": { JSON schema }, "output": { JSON schema },
 *                   "kind": "<slug>/<loại>", "apply": true, "revert": true }]   // write: bắt buộc kind + apply + revert
 *   }
 * Thuộc tính khối (blocks[].attributes) và trường (collections.*.fields, ai.data[].fields) khai { type, role }.
 * Plugin chưa khai aiContract / ai.data / ai.actions: chỉ cảnh báo "chưa dùng được với AI" (aiContract chưa bắt buộc).
 */
export const AI_ROLES = ["text", "label", "url", "media", "code", "config", "secret"];
export const AI_RISKS = ["read", "write", "money"];
// Kiểu vốn là số / chọn từ danh sách: không phải chuỗi nội dung → không cần role
const NON_TEXT = new Set(["number", "integer", "boolean", "checkbox", "date", "datetime", "time", "select", "enum", "color"]);
// Tham số tự xưng danh tính: danh tính chỉ do core lấy từ phiên, AI không được truyền
const IDENTITY_PARAM = /^(user|actor|caller|requester|identity|account|member|session)(_?id|_?name|_?email)?$|^(uid|run_?as|as_?user|impersonat\w*|roles?|permissions?|capabilit\w*)$/i;
const SECRET_NAME = /^(password|passwd|secret|api_?key|private_?key|access_?token|refresh_?token|client_?secret)$/i;

const isText = (f) => !NON_TEXT.has(f?.type ?? "text");

function checkRole(where, f, errors) {
  if (f.role != null && !AI_ROLES.includes(f.role)) errors.push(`${where}: role "${f.role}" không hợp lệ (${AI_ROLES.join(", ")})`);
}

/** Duyệt schema (properties / items / lồng nhau) → [{ path, name, node }]. */
function walkSchema(node, path = "", out = []) {
  if (!node || typeof node !== "object") return out;
  for (const [name, child] of Object.entries(node.properties ?? {})) {
    out.push({ path: `${path}${name}`, name, node: child });
    walkSchema(child, `${path}${name}.`, out);
  }
  if (node.items) walkSchema(node.items, `${path.replace(/\.$/, "")}[].`, out);
  return out;
}

/** @returns {{ errors: string[], warnings: string[] }} */
export function aiRules(manifest, kind = "plugin") {
  const errors = [];
  const warnings = [];
  const ai = manifest.ai && typeof manifest.ai === "object" && !Array.isArray(manifest.ai) ? manifest.ai : {};
  const data = ai.data;
  const actions = ai.actions;
  const optedIn = manifest.aiContract != null || data != null || actions != null;

  if (manifest.aiContract != null && manifest.aiContract !== 1) errors.push(`aiContract "${manifest.aiContract}" chưa được hỗ trợ (hiện chỉ có 1)`);
  if (!optedIn) {
    if (kind === "plugin") warnings.push('Chưa dùng được với AI: chưa khai "aiContract", "ai.data" / "ai.actions" — AI sẽ không thấy dữ liệu và việc của plugin này (mặc định cấm)');
    return { errors, warnings };
  }
  if (data != null && !Array.isArray(data)) errors.push("ai.data phải là mảng các loại dữ liệu");
  if (actions != null && !Array.isArray(actions)) errors.push("ai.actions phải là mảng các việc");

  // Thuộc tính khối: chuỗi hiện cho người xem phải có role (visible:false = chỉ dùng nội bộ, không cần)
  for (const b of manifest.blocks ?? []) {
    for (const [key, a] of Object.entries(b?.attributes ?? {})) {
      const where = `blocks.${b.name}.${key}`;
      checkRole(where, a ?? {}, errors);
      if (isText(a) && a?.role == null && a?.visible !== false)
        errors.push(`${where}: chuỗi hiện cho người xem nhưng chưa khai role (text, label, url, media, code, config, secret) — AI không biết có nên dịch / giữ nguyên`);
    }
  }
  // Cột dữ liệu plugin: chỉ cần role khi cột hiện ra website (public: true)
  for (const [name, c] of Object.entries(manifest.collections ?? {}))
    for (const f of c?.fields ?? []) {
      checkRole(`collections.${name}.${f.key}`, f, errors);
      if (f.public === true && isText(f) && f.role == null) errors.push(`collections.${name}.${f.key}: cột hiện cho người xem (public) nhưng chưa khai role`);
    }

  for (const d of Array.isArray(data) ? data : []) {
    if (!/^[a-z][a-z0-9_-]{0,31}$/.test(d?.name ?? "")) errors.push(`ai.data: tên loại "${d?.name}" không hợp lệ (a-z, 0-9, _ -, tối đa 32 ký tự)`);
    for (const f of d?.fields ?? []) {
      const where = `ai.data.${d?.name}.${f.key}`;
      checkRole(where, f, errors);
      if (isText(f) && f.role == null && f.visible !== false) errors.push(`${where}: chuỗi chưa khai role — AI không biết có nên dịch / giữ nguyên`);
    }
  }

  const seen = new Set();
  for (const a of Array.isArray(actions) ? actions : []) {
    const id = a?.id;
    const where = `ai.actions.${id}`;
    if (typeof id !== "string" || !id.startsWith(`${manifest.slug}.`) || !/^[a-z0-9-]+\.[a-z0-9_.-]+$/.test(id)) errors.push(`ai.actions: id "${id}" phải có dạng "${manifest.slug}.<việc>"`);
    else if (seen.has(id)) errors.push(`ai.actions: trùng id "${id}"`);
    else seen.add(id);
    if (!AI_RISKS.includes(a?.risk)) errors.push(`${where}: risk "${a?.risk}" không hợp lệ (${AI_RISKS.join(", ")})`);
    const audience = a?.audience ?? "staff";
    if (audience === "visitor") errors.push(`${where}: audience "visitor" chưa được hỗ trợ (chỉ "staff") — sẽ mở khi có chatbot khách`);
    else if (audience !== "staff") errors.push(`${where}: audience "${audience}" không hợp lệ (staff)`);
    if (a?.risk === "write") {
      if (typeof a.kind !== "string" || !a.kind.startsWith(`${manifest.slug}/`)) errors.push(`${where}: việc ghi (write) cần "kind" dạng "${manifest.slug}/<loại>" để core biết cách áp / hoàn tác`);
      for (const k of ["apply", "revert"])
        if (!a[k]) errors.push(`${where}: việc ghi (write) thiếu "${k}" — mọi thay đổi AI phải áp được và hoàn tác được về y như cũ`);
    }
    for (const p of walkSchema(a?.input))
      if (IDENTITY_PARAM.test(p.name)) errors.push(`${where}: đầu vào có tham số "${p.path}" là danh tính / người dùng — danh tính chỉ do core lấy từ phiên, AI không được truyền`);
    for (const p of walkSchema(a?.output))
      if (p.node?.role === "secret" || (p.node?.role == null && SECRET_NAME.test(p.name)))
        errors.push(`${where}: đầu ra có trường bí mật "${p.path}" — không được trả cho AI, hãy bỏ khỏi schema đầu ra`);
  }
  return { errors, warnings };
}
