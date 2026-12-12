# Plugin admin: sửa là thấy (`dev --hmr`)

## Dùng
1. Chạy admin của core ở chế độ dev, trỏ vào CMS thử: `cd core/admin && CMS_API_URL=http://localhost:5100 npm run dev -- --port 5293`.
2. Trong thư mục plugin (tạo bằng `create-ecomweb plugin "Tên" --admin`): `npx create-ecomweb dev --hmr [--port 5294]`.
3. Lệnh in một dòng JavaScript — dán vào Console của admin dev (`http://localhost:5293`) rồi Enter. Từ đó admin nạp bundle plugin từ dev server; sửa `admin/src/*` là trang tự tải lại.
4. Tắt: `localStorage.removeItem("ecomweb.devPlugins")`.

Plugin chưa cài trên CMS vẫn được nạp (trang admin của nó chạy; backend/API của plugin thì vẫn cần `deploy`).

## Vì sao là cờ `--hmr` của `dev`
`dev` đã là lệnh "vòng lặp sửa plugin" (đóng gói + cài lại khi đổi file); `--hmr` là chế độ nhanh của chính vòng lặp đó, nên không thêm lệnh mới. Dùng esbuild (đã có sẵn trong CLI, cùng cấu hình `pack` → bundle giống bản đóng gói, React/UI dùng chung với admin qua `__CMS_ADMIN__`) thay vì kéo thêm vite vào plugin. Tải lại cả trang thay vì HMR từng module: plugin đăng ký trang/khối qua `registerXxx` lúc nạp, đăng ký lại giữa chừng dễ lệch trạng thái.

## An toàn
- Dev server chỉ nghe `127.0.0.1`, CORS mở (bundle không có bí mật; cần để admin khác cổng import được).
- Phía admin (`core/admin/src/host/dev-plugins.ts`): chỉ chạy khi `import.meta.env.DEV` (admin chạy bằng `vite`). Bản build chạy trên website thật không chứa đoạn này (đã kiểm: `vite build` không có chuỗi `ecomweb.devPlugins` trong JS). Không có cờ nào bật nó ở production.
- Chỉ nhận địa chỉ `localhost`, `127.0.0.1`, `[::1]`; slug đúng dạng `[a-z0-9-]`; mục sai bị bỏ.
- CSP của admin thật (`script-src 'self'`) không đổi; admin dev (vite) không đi qua CSP đó.

## Số đo (máy dev, CMS thử chạy `dotnet` trực tiếp, plugin mẫu `--admin` có backend C#)
| | Sửa file → thấy trong admin |
|---|---|
| Trước: `dev` / `deploy --activate` (đóng gói, tải lên, CMS biên dịch + khởi động lại, rồi F5) | ~25 s (25,2 / 25,3 / 26,2 s; chưa tính F5). Đóng gói riêng chỉ ~0,1 s — phần tốn là cài + khởi động lại CMS |
| Sau: `dev --hmr` | build 13–20 ms; sửa file → sự kiện reload tới trình duyệt ~160 ms, rồi tải lại trang |

Chưa đo bằng trình duyệt thật (công cụ trình duyệt bị chặn quyền ở phiên này): đã kiểm dev server (bundle, CORS, SSE), vite phục vụ `dev-plugins.ts`, và logic nạp/lọc bằng test.

## File đổi
- sdk: `lib/admin-dev.mjs` (mới), `lib/pack.mjs` (tách `adminBuildOptions` dùng chung), `bin/ecomweb.mjs` (`dev --hmr`), `test/admin-dev.test.ts`, tài liệu này.
- core: `admin/src/host/dev-plugins.ts` (mới), `admin/src/host/loader.ts` (một dòng gọi), `admin/tests/dev-plugins.test.ts`.
