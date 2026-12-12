# Plugin admin: sửa là thấy (`dev --hmr`)

## Dùng (chỉ cần npm sdk + Docker, không cần mã nguồn core)
1. Trong thư mục plugin (tạo bằng `create-ecomweb plugin "Tên" --admin`): `npx create-ecomweb env up` — CMS thử chạy bằng image dựng sẵn (cần CMS mới có cờ môi trường thử; CMS cũ dùng đường vite bên dưới).
2. Cùng thư mục: `npx create-ecomweb dev --hmr [--port 5294]`. Lệnh đọc `.cms-env` (credentials.json / .env) để biết cổng của môi trường và in một link, ví dụ `http://localhost:8080/admin/?devPlugin=my-plugin@5294`.
3. Mở link (đã đăng nhập admin của môi trường thử). Admin hỏi "Nạp plugin … từ máy của bạn để sửa là thấy?" → bấm **Nạp**. Lựa chọn lưu trong trình duyệt (localStorage `ecomweb.devPlugins`), tham số bị bỏ khỏi URL.
4. Từ đó admin nạp bundle plugin từ dev server; sửa `admin/src/*` là trang tự tải lại. Banner góc dưới trái "Đang nạp <slug> từ máy của bạn · Tắt" — bấm **Tắt** để quay lại bản đã cài.

Không có `.cms-env`: lệnh in dòng JavaScript để dán vào Console của admin chạy bằng vite (`cd core/admin && CMS_API_URL=http://localhost:5100 npm run dev -- --port 5293`) — đường cũ cho người làm trên mã nguồn core.

Plugin chưa cài trên CMS vẫn được nạp (trang admin của nó chạy; backend/API của plugin thì vẫn cần `deploy`).

## Vì sao là cờ `--hmr` của `dev`
`dev` đã là lệnh "vòng lặp sửa plugin" (đóng gói + cài lại khi đổi file); `--hmr` là chế độ nhanh của chính vòng lặp đó, nên không thêm lệnh mới. Dùng esbuild (đã có sẵn trong CLI, cùng cấu hình `pack` → bundle giống bản đóng gói, React/UI dùng chung với admin qua `__CMS_ADMIN__`) thay vì kéo thêm vite vào plugin. Tải lại cả trang thay vì HMR từng module: plugin đăng ký trang/khối qua `registerXxx` lúc nạp, đăng ký lại giữa chừng dễ lệch trạng thái.

## An toàn
- Dev server chỉ nghe `127.0.0.1`, CORS mở (bundle không có bí mật; cần để admin khác cổng import được).
- Bật theo MÁY CHỦ, không theo bản build: API đọc `Cms:DevEnvironment` (biến `Cms__DevEnvironment=true`), CHỈ `deploy/compose/dev.yml` (môi trường `env up`) đặt. `gen-compose.py --check` và test `Dev_environment_flag_is_only_in_the_env_up_compose` bảo đảm cờ KHÔNG có trong prod / coolify / panel / 1panel / baremetal. Giá trị lạ = tắt.
- Cờ bật → bootstrap trả `devEnvironment: true` và CSP admin thêm `http://localhost:* http://127.0.0.1:*` vào `script-src` + `connect-src` (SSE); cờ tắt → CSP y nguyên (`script-src 'self'`). Không mở `style-src`/`default-src`.
- Admin (`admin/src/host/dev-plugins.ts`) chỉ nạp khi vite dev HOẶC `bootstrap.devEnvironment`. Link `?devPlugin=` chỉ được xử lý khi cờ bật, luôn hỏi xác nhận bằng Dialog trước khi lưu (không có xác nhận thì không ghi gì) — trang lạ không tự bật được.
- Chỉ nhận địa chỉ `localhost`, `127.0.0.1`, `[::1]`; slug đúng dạng `[a-z0-9-]`, cổng 1–65535; mục sai bị bỏ.

## Số đo (máy dev, CMS thử chạy `dotnet` trực tiếp, plugin mẫu `--admin` có backend C#)
| | Sửa file → thấy trong admin |
|---|---|
| Trước: `dev` / `deploy --activate` (đóng gói, tải lên, CMS biên dịch + khởi động lại, rồi F5) | ~25 s (25,2 / 25,3 / 26,2 s; chưa tính F5). Đóng gói riêng chỉ ~0,1 s — phần tốn là cài + khởi động lại CMS |
| Sau: `dev --hmr` | build 13–20 ms; sửa file → sự kiện reload tới trình duyệt ~160 ms, rồi tải lại trang |

Chưa đo bằng trình duyệt thật (công cụ trình duyệt bị chặn quyền ở phiên này): đã kiểm dev server (bundle, CORS, SSE), vite phục vụ `dev-plugins.ts`, và logic nạp/lọc bằng test.

## File đổi
- sdk: `lib/admin-dev.mjs` (mới; `envSiteUrl` + `devLink` cho phần 2), `lib/pack.mjs` (tách `adminBuildOptions` dùng chung), `bin/ecomweb.mjs` (`dev --hmr`), `test/admin-dev.test.ts`, tài liệu này.
- core: `admin/src/host/dev-plugins.ts`, `admin/src/host/loader.ts`, `admin/src/components/DevPluginBanner.tsx`, `admin/src/App.tsx`, locales vi/en, `backend/.../Security.cs` (CSP + cờ), `AdminEndpoints.cs` (bootstrap), `deploy/compose/dev.yml` (+ file sinh `deploy/dev/docker-compose.yml`), `scripts/release/gen-compose.py`, test admin + backend.
