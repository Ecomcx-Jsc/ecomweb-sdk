// Giả lập plugin ví dụ: kho dữ liệu trong bộ nhớ + Apply/Revert cho kind "notes/title". Plugin thật thay bằng harness của mình.
const PERMS = { "notes.view": ["viewer", "editor"], "notes.edit": ["editor"] };

export const harness = {
  // Việc riêng của plugin khai bằng code C# (IAiAction); harness liệt kê lại để kiểm quyền + vòng áp/hoàn tác
  actions: [
    { id: "notes.list", risk: "read", permission: "notes.view" },
    { id: "notes.retitle", risk: "write", permission: "notes.edit", kind: "notes/title" },
  ],
  can: (user, perm) => (PERMS[perm] ?? []).some((r) => user.roles?.includes(r)),
  seed: () => ({ notes: { 1: { title: "Họp thứ hai", body: "…" }, 2: { title: "Mua hàng", body: "…" } } }),
  propose: (id, store) => id === "notes.retitle"
    ? Object.entries(store.notes).map(([n, v]) => ({ kind: "notes/title", target: n, before: v.title, after: `${v.title} (đã sửa)` }))
    : [],
  apply: (it, store) => { store.notes[it.target].title = it.after; },
  revert: (it, store) => { store.notes[it.target].title = it.before; },
};
