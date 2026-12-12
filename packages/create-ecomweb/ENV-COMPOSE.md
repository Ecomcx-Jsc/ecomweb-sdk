# `env up` dùng file compose chung của core (kế hoạch 45)

Trước: `lib/env.mjs` tự sinh một docker-compose riêng (Postgres, Redis, API, Builder, Caddy) — lệch dần với `docker-compose.prod.yml` của core.
Nay: core có nguồn chung `deploy/compose/dev.yml` (+ `base.yml` + `selfhost.yml`) → sinh `deploy/dev/docker-compose.yml`; `env up` dùng file đó.

## Lấy file ở đâu (thứ tự, `lib/env-compose.mjs` › `sharedCompose`)
1. `--build DIR`: `DIR/deploy/dev/docker-compose.yml`.
2. Gói đã build tải từ Store (khi không kéo được image): `<gói>/deploy/dev/docker-compose.yml`.
3. Image CMS: `docker run --rm --pull never --entrypoint cat <image> /app/deploy/dev/docker-compose.yml` (image đã được kéo trước đó).
4. Đang đứng trong repo CMS: `<repo>/deploy/dev/docker-compose.yml`.
File phải chứa biến `${CMS_IMAGE` (dấu hiệu bản dev), nếu không coi như không có.

**Bản CMS cũ không có file đó → đường cũ** (`legacyCompose`, kèm `Caddyfile` + `init-secrets.sh` trong `lib/env/`), in một dòng báo. Core đang là 1.52.0 và chưa có file này:
bản phát hành SAU 1.52.0 là bản đầu tiên dùng file chung. Image hai vai trò (CMS 1.24 trở về trước) luôn dùng đường cũ.

## Thư mục `.cms-env/`
- Chung: `docker-compose.yml` = bản sao nguyên văn file của core; `.env` (COMPOSE_PROJECT_NAME, CMS_IMAGE, HTTP_PORT, SITE_URL, BUILDER_DEV_SERVER); `credentials.json` (không đổi).
- `docker-compose.sdk.yml`: file phủ thứ hai, chỉ khi cần — mount `--dev` / `--mount` vào dịch vụ `builder` (chỉ đọc), và `build:` cho `api` khi `--build`. File chung không bị sửa.
- Mọi lệnh (`up/down/logs/status`) ghép `-f docker-compose.yml [-f docker-compose.sdk.yml]` (`composeFiles`). Lệnh `env` và tuỳ chọn giữ nguyên.

## Khác biệt người dùng thấy
- Cổng website nghe ở `127.0.0.1` (trước: mọi địa chỉ) — URL vẫn `http://localhost:<cổng>`; đổi bằng `HTTP_BIND` trong `.cms-env/.env`.
- Có thêm `redis-cache` và Redis có mật khẩu, khoá sinh bởi dịch vụ `init` (giống bản tự cài). Không còn updater, không HTTPS.
- Kéo image bằng `docker pull` trực tiếp (không qua compose, vì file compose cần image có sẵn để đọc).

## Hai repo, hai commit
- core `feat/env-overlay`: `deploy/compose/dev.yml` (mới), `deploy/dev/docker-compose.yml` (sinh), `scripts/release/gen-compose.py` (thêm mục tiêu), `scripts/release/pack-core.sh` (kiểm file có trong gói), `deploy/compose/README.md`. `deploy/` đã đi vào gói đã build (`cp -r deploy`) và image (`COPY deploy /tree/deploy` → `/app/deploy`) nên không cần đổi Dockerfile.
- sdk `feat/env-overlay`: `lib/env-compose.mjs` (mới), `lib/env.mjs`, `lib/store-cms.mjs` (trả thêm `src`), `test/env-compose.test.ts` (mới), tài liệu này.
- Thứ tự gộp: core trước (phát hành), sdk sau; sdk gộp trước cũng an toàn vì CMS chưa có file → đường cũ.

## Kiểm
- Core: `gen-compose.py --check` đạt, `docker compose -f deploy/dev/docker-compose.yml config -q` đạt, DeployStatic 442/442.
- sdk: `node scripts/test.mjs` đạt; test mới giả lập "có file chung" / "CMS cũ" bằng thư mục tạm và hàm `cat` giả (không gọi Docker).
- Ghép thử file core + file phủ bằng `docker compose config` (chỉ đọc cấu hình): tên dự án, cổng, mount, build context đúng.
- CHƯA chạy `env up` thật (Docker máy này ít RAM — Claude 2 thử): cần xem `init` → postgres/redis chạy, website lên, `--dev` mount, đường Store, đường `--build`.
