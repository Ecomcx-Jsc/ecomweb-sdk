#!/usr/bin/env node
// Bước Confirm: kiểm port/decisions.json. Khi còn thiếu, in sẵn bảng câu hỏi để agent gửi NGUYÊN VĂN cho người dùng.
import path from "node:path";
import { args, die, writeJson } from "./lib.mjs";
import { applyDecisions, checkDecisions, checkManifest, list, load } from "./workflow.mjs";

const a = args();
if (!a._[0]) die("cách dùng: node confirm.mjs <theme>");
const port = path.resolve(a._[0], "port");
const errors = [];
const manifest = load(path.join(port, "manifest.json"), errors);
// Thiếu decisions.json không phải lỗi đọc file: checkDecisions sẽ báo và bảng câu hỏi được in ra.
const decisionErrors = [];
const decisions = load(path.join(port, "decisions.json"), decisionErrors);
if (decisionErrors.some((line) => !line.startsWith("thiếu "))) errors.push(...decisionErrors);
const issues = checkManifest(manifest);
errors.push(...issues);
if (!issues.length) errors.push(...checkDecisions(manifest, decisions));
if (!errors.length) {
  // Áp lựa chọn vào manifest để task và verify cùng một nguồn; giữ bản trước để đối chiếu.
  const effective = applyDecisions(structuredClone(manifest), decisions);
  const effectiveErrors = checkManifest(effective);
  if (effectiveErrors.length) die(effectiveErrors.join("\n"));
  if (JSON.stringify(effective) !== JSON.stringify(manifest)) {
    writeJson(path.join(port, "manifest.before-confirm.json"), manifest);
    writeJson(path.join(port, "manifest.json"), effective);
  }
  console.log("ĐẠT confirm. Đã áp lựa chọn vào manifest. Chạy lại brief.mjs để sinh task theo lựa chọn.");
  process.exit(0);
}

if (manifest && !issues.length) {
  const q = ["CÂU HỎI GỬI NGƯỜI DÙNG (gửi nguyên văn, chờ trả lời, rồi ghi port/decisions.json theo references/plugins.md):", ""];
  q.push("1. Trang chủ: `locked` (giữ bố cục, sửa chữ/ảnh qua ACF) hay `editable` (sửa bố cục bằng khối CMS)?", "");
  q.push("2. Với mỗi tính năng, chọn một: install <plugin> | theme-only | drop | new-plugin");
  const statusText = { du: "plugin đáp ứng đủ", "mot-phan": "plugin đáp ứng một phần", "chua-co": "plugin chưa có chức năng này", "khong-co": "chưa có plugin" };
  for (const f of list(manifest.features)) {
    const status = statusText[f.status] ?? f.status ?? "";
    q.push(`   - ${f.id} · ${f.label ?? ""} → đề xuất: ${f.plugin ? `install ${f.plugin}` : "theme-only"}${status ? ` (${status})` : ""}${f.note ? ` — ${f.note}` : ""}`);
  }
  q.push("");
  const withVariants = list(manifest.pages).filter((p) => list(manifest.variants).some((v) => v.of === p.id));
  if (withVariants.length) {
    q.push("3. Trang có nhiều biến thể bố cục — chọn MỘT URL cho mỗi trang (khoá trong decisions.variants là ID trang):");
    for (const p of withVariants) {
      const options = [p.url, ...list(manifest.variants).filter((v) => v.of === p.id).map((v) => v.url)];
      q.push(`   - ${p.id}: ${options.slice(0, 12).join(" | ")}${options.length > 12 ? ` | … (${options.length - 12} URL nữa trong manifest.variants)` : ""}`);
    }
    q.push("");
  }
  const scope = [["limited", "bị giới hạn số trang (tăng --max-pages hoặc xác nhận bỏ)"], ["samples", "được coi là mẫu cùng template (không port riêng)"],
    ["skipped", "bị bỏ vì trùng route"]].filter(([key]) => list(manifest[key]).length);
  if (scope.length) {
    q.push("4. Xác nhận phạm vi (đồng ý thì ghi \"scopeReviewed\": true):");
    for (const [key, label] of scope) {
      const urls = list(manifest[key]).map((item) => typeof item === "string" ? item : item.url);
      q.push(`   - ${urls.length} URL ${label}: ${urls.slice(0, 6).join(", ")}${urls.length > 6 ? ", …" : ""}`);
    }
    q.push("");
  }
  console.log(q.join("\n"));
}
die(errors.join("\n"));
