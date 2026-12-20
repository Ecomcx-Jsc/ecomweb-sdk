// Bộ kiểm chuẩn AI (khung) — plan 64, Quy trình mục 2. Chạy với mọi plugin có `harness` (giả lập, không cần AI thật / core).
// Mỗi hàm trả mảng lỗi (rỗng = đạt). Xem README.md: phần nào đã chạy được, phần nào chờ phần A (middleware thật).
import { aiRules } from "../create-ecomweb/lib/validate-ai.mjs";

const sameBytes = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** 1. Role phủ đủ: mọi chuỗi hiện ra / trường ai.data đều khai role, không luật AI nào đỏ. */
export function checkRoleCoverage(manifest) {
  return aiRules(manifest, "plugin").errors;
}

/**
 * 2. Không quyền → không thấy việc. Việc riêng khai bằng code (IAiAction) nên harness tự liệt kê `actions`:
 * [{ id, risk: "read"|"write"|"money", permission, kind? }]. `can(user, permission)` do harness cho; việc không khai quyền = ai cũng thấy → lỗi.
 */
export function checkHiddenWithoutPermission(harness) {
  const errors = [];
  const nobody = { id: "nobody", permissions: [] };
  for (const a of harness.actions ?? []) {
    if (!a.permission) { errors.push(`${a.id}: chưa khai "permission" — việc phải gắn quyền của plan 61`); continue; }
    if (harness.can(nobody, a.permission)) errors.push(`${a.id}: người không có quyền vẫn thấy việc`);
  }
  return errors;
}

/**
 * 3. Việc write: áp → hoàn tác → dữ liệu về y như cũ (so từng byte của JSON).
 * harness: { actions, seed(): store, propose(actionId, store): [{kind,target,before,after}], apply(item, store), revert(item, store) }
 */
export function checkWriteRoundTrip(harness) {
  const errors = [];
  for (const a of (harness.actions ?? []).filter((x) => x.risk === "write")) {
    const store = harness.seed();
    const original = structuredClone(store);
    const items = harness.propose(a.id, store);
    if (!sameBytes(store, original)) { errors.push(`${a.id}: việc ghi đã ghi thẳng khi đề xuất (phải chờ duyệt)`); continue; }
    if (!items.length) { errors.push(`${a.id}: dữ liệu mẫu không sinh ra thay đổi nào để thử`); continue; }
    for (const it of items) {
      if (it.kind !== a.kind) errors.push(`${a.id}: mục có kind "${it.kind}" khác khai báo "${a.kind}"`);
      if (!("before" in it) || !("after" in it)) errors.push(`${a.id}: mục thiếu before / after`);
    }
    for (const it of items) harness.apply(it, store);
    if (sameBytes(store, original)) errors.push(`${a.id}: áp xong mà dữ liệu không đổi`);
    for (const it of [...items].reverse()) harness.revert(it, store);
    if (!sameBytes(store, original)) errors.push(`${a.id}: hoàn tác xong dữ liệu KHÁC trạng thái cũ`);
  }
  return errors;
}

/** Chạy cả bộ; trả { name, errors }[]. */
export function runKit(manifest, harness) {
  return [
    { name: "role phủ đủ", errors: checkRoleCoverage(manifest) },
    { name: "không quyền thì không thấy việc", errors: checkHiddenWithoutPermission(harness) },
    { name: "write: áp → hoàn tác về y cũ", errors: checkWriteRoundTrip(harness) },
  ];
}
