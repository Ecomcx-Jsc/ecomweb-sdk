#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { args, die, readJson, WIDTHS } from "./lib.mjs";
import { applyDecisions, checkDecisions, checkManifest, quote, scripts } from "./workflow.mjs";
import { renderTask } from "./tasks.mjs";

const a = args();
if (!a._[0]) die("cách dùng: node brief.mjs <theme>");
const theme = path.resolve(a._[0]), port = path.join(theme, "port");
const manifest = readJson(path.join(port, "manifest.json"));
const errors = checkManifest(manifest);
if (errors.length) die(errors.join("\n"));
const decisionsFile = path.join(port, "decisions.json");
const decisions = fs.existsSync(decisionsFile) ? readJson(decisionsFile) : null;
const confirmed = decisions && !checkDecisions(manifest, decisions).length;
if (confirmed) {
  applyDecisions(manifest, decisions);
  const effectiveErrors = checkManifest(manifest);
  if (effectiveErrors.length) die(effectiveErrors.join("\n"));
}
const lines = [
  "# Brief chuyển theme", "",
  "Rà template, section, nguồn dữ liệu, vị trí menu, ảnh và bộ lọc trước khi port. Sửa tên nhóm, khoá và nhãn ACF khi vai trò gợi ý chưa hợp với nội dung. Cập nhật manifest rồi sinh lại brief.",
  "Header và footer dùng chung từ layout.tsx. Giữ thẻ, class và cấu trúc menu nhiều cấp của nguồn.",
  "Dùng FEATURES.md để hỏi người dùng. Áp dụng quyết định install, theme-only, drop hoặc new-plugin trước khi làm phần phụ thuộc.",
  ""
];
if (manifest.limited?.length) lines.push(`Phạm vi --max-pages bỏ qua ${manifest.limited.length} URL. Danh sách nằm trong manifest.limited.`, "");
if (manifest.missingMedia?.length) lines.push(`Nguồn thiếu ${manifest.missingMedia.length} ảnh. Xem manifest.missingMedia và bổ sung trước khi port.`, "");
// BRIEF.md là mục lục ngắn; chi tiết từng khối nằm trong port/tasks/<id>.md để model làm và kiểm từng khối.
const tasksDir = path.join(port, "tasks");
fs.rmSync(tasksDir, { recursive: true, force: true });
fs.mkdirSync(tasksDir, { recursive: true });
lines.push("Làm lần lượt từng task dưới đây. Mỗi task: đọc file task → làm → chạy lệnh kiểm trong task → sửa tới khi in ĐẠT → sang task kế.",
  "Bắt đầu bằng layout (header, footer), rồi trang chủ, rồi các trang khác.", "");
if (!confirmed) lines.push("Hoàn tất bước Confirm và chạy lại brief.mjs trước khi thực hiện task.", "");
for (const page of [{ blocks: manifest.layout }, ...(manifest.pages ?? [])]) {
  if (!page.blocks?.length) continue;
  lines.push(page.route ? `## ${page.route} · \`${page.template}\`` : "## Layout dùng chung · `layout.tsx`", "",
    "| Task | Loại | Dữ liệu | File |", "|---|---|---|---|");
  for (const b of page.blocks) {
    fs.writeFileSync(path.join(tasksDir, `${b.id}.md`), renderTask({ theme, port, page, block: b, decisions: confirmed ? decisions : null }));
    lines.push(`| [${b.id}](tasks/${b.id}.md) | ${b.kind} | \`${b.data.length > 40 ? b.data.slice(0, 40) + "…" : b.data}\` | \`${b.target}\` |`);
  }
  lines.push("");
}
lines.push(`Kiểm toàn theme khi mọi task ĐẠT: \`node ${quote(path.join(scripts, "verify.mjs"))} ${quote(theme)} --scope port\`. Ảnh và chuyển động được chấm cả trang ở bước verify (${WIDTHS.join(", ")} px).`, "");
fs.writeFileSync(path.join(port, "BRIEF.md"), lines.join("\n"));
console.log("ĐẠT brief");
