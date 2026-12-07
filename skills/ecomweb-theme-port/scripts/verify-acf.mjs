import path from "node:path";
import ts from "typescript";
import { list, load } from "./workflow.mjs";

// ecomcx-custom-fields 1.18.0: backend/ThemeSync.cs, Fields.cs, FieldSchema.cs và OptionsPages.cs.
const TYPES = new Set("text textarea number url email select checkbox color media gallery file link wysiwyg date true_false radio relationship repeater group tab date_time time button_group range taxonomy user oembed message separator flexible_content layout clone post_object page_link map icon_picker accordion".split(" "));
const PRESENTATION = new Set(["tab", "message", "separator", "accordion"]);
const FORMATS = new Set(["value", "label", "both", "url", "id", "object"]);
const RULES = new Set("postType pageTemplate slug optionsPage object term user".split(" "));
const nested = new Set(["repeater", "group", "flexible_content", "layout"]);

export function verifyAcf(root, files, required, scope = null) {
  const errors = [], warnings = [], fields = new Map(), groups = new Map();
  if (!required && !files.has("acf.json")) return { errors, warnings, fields, groups };
  const schema = load(path.join(root, "acf.json"), errors);
  if (!schema) return { errors, warnings, fields, groups };
  const options = new Set(), seenOptions = new Set();
  for (const option of list(schema.optionsPages)) {
    if (!option || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(option.slug ?? "") || typeof option.title !== "string" || !option.title.trim() ||
        option.position !== undefined && !Number.isInteger(option.position) || seenOptions.has(option.slug)) {
      if (!scope || option?.slug === scope.page) errors.push(`optionsPages không hợp lệ: ${option?.slug}`);
    } else options.add(option.slug);
    seenOptions.add(option?.slug);
  }
  if (schema.optionsPages !== undefined && !Array.isArray(schema.optionsPages)) errors.push("optionsPages phải là mảng");
  const visited = new Map();
  const walk = (items, context, group, depth = 0, parentType) => {
    if (!Array.isArray(items) || depth > 4) { errors.push(`${context}: fields/sub_fields phải là mảng, lồng tối đa 4 cấp`); return; }
    const keys = new Set();
    for (const field of items) {
      if (!field || !/^[a-z0-9_]+$/.test(field.key ?? "") || !TYPES.has(field.type) || keys.has(field.key) ||
          !["message", "separator"].includes(field.type) && (typeof field.label !== "string" || !field.label.trim())) {
        errors.push(`${context}: key, label hoặc type không hợp lệ/trùng: ${field?.key} (${field?.type})`); continue;
      }
      const key = field.key;
      keys.add(key);
      if (field.type === "tab" && depth > 0) errors.push(`${key}: tab chỉ dùng ở cấp đầu`);
      if (parentType === "layout" && ["layout", "disabled"].includes(key)) errors.push(`${key}: khoá dành riêng của layout`);
      if (Object.hasOwn(field, "subFields")) errors.push(`${key}: dùng sub_fields thay cho subFields`);
      if (Object.hasOwn(field, "default") || Object.hasOwn(field, "default_value")) errors.push(`${key}: dùng defaultValue thay cho default/default_value`);
      if (field.returnFormat && !FORMATS.has(field.returnFormat)) errors.push(`${key}: returnFormat không hợp lệ`);
      if (!PRESENTATION.has(field.type) && field.type !== "layout") {
        if (!depth) {
          const scope = group.rules?.optionsPage ?? JSON.stringify(group.rules ?? {});
          if (group.active !== false && visited.get(scope)?.has(key)) errors.push(`${key}: trùng trường trong cùng phạm vi ${scope}`);
          if (group.active !== false) {
            if (!visited.has(scope)) visited.set(scope, new Set());
            visited.get(scope).add(key);
          }
        }
        if (!fields.has(key)) fields.set(key, []);
        fields.get(key).push({ field, group, depth });
      }
      if (field.type === "layout" && parentType !== "flexible_content" || parentType === "flexible_content" && field.type !== "layout") errors.push(`${key}: layout chỉ nằm trong flexible_content`);
      if (field.sub_fields != null && !nested.has(field.type)) errors.push(`${key}: type ${field.type} không hỗ trợ sub_fields`);
      if (field.type === "group" && !list(field.sub_fields).length ||
          field.type === "flexible_content" && (!list(field.sub_fields).length || field.sub_fields.length > 20)) errors.push(`${key}: thiếu trường con hoặc quá số layout cho phép`);
      if (nested.has(field.type) && !(field.type === "repeater" && field.sub_fields == null)) walk(field.sub_fields, `${context}.${key}`, group, depth + 1, field.type);
      const value = field.defaultValue;
      if (value != null && (["number", "range"].includes(field.type) && typeof value !== "number" ||
          field.type === "true_false" && typeof value !== "boolean" ||
          field.type === "group" && (typeof value !== "object" || Array.isArray(value)) ||
          ["gallery", "repeater", "flexible_content"].includes(field.type) && !Array.isArray(value))) errors.push(`${key}: defaultValue sai kiểu ${field.type}`);
    }
  };
  const definitions = Array.isArray(schema) ? schema : schema.groups;
  if (!Array.isArray(definitions)) errors.push("acf.json phải có mảng groups");
  for (const group of list(definitions)) {
    if (scope && group?.id !== scope.key && !list(group?.fields).some((field) => field?.key === scope.key)) continue;
    if (!group || !/^[a-z0-9_]+$/.test(group.id ?? "") || groups.has(group.id) ||
        group.title !== undefined && (typeof group.title !== "string" || !group.title.trim()) ||
        (group.active !== undefined && typeof group.active !== "boolean")) {
      errors.push(`nhóm không hợp lệ hoặc trùng: ${group?.id}`); continue;
    }
    groups.set(group.id, group);
    if (group.rules != null && (typeof group.rules !== "object" || Array.isArray(group.rules) ||
        Object.entries(group.rules).some(([name, value]) => !RULES.has(name) || value != null && typeof value !== "string") ||
        ["optionsPage", "object", "term", "user"].filter((name) => Object.hasOwn(group.rules, name)).length > 1)) errors.push(`${group.id}: rules không hợp lệ`);
    if (group.rules && Object.hasOwn(group.rules, "optionsPage") && !options.has(group.rules.optionsPage)) errors.push(`${group.id}: options page chưa khai báo: ${group.rules.optionsPage}`);
    walk(group.fields, group.id, group);
  }
  const code = [...files.values()].flatMap((unit) => unit.nodes.filter((node) => ts.isIdentifier(node) || ts.isStringLiteralLike(node)).map((node) => node.text)).join("\n");
  for (const key of fields.keys()) if (!new RegExp(`(^|[^\\w])${key}(?!\\w)`).test(code)) warnings.push(key);
  return { errors, warnings, fields, groups };
}
