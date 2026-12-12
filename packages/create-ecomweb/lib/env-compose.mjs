// File compose của `env up`. Ưu tiên file DÙNG CHUNG của core (deploy/dev/docker-compose.yml, sinh từ deploy/compose/dev.yml —
// cùng nguồn với docker-compose.prod.yml); CMS cũ không có file đó thì dùng bản tự sinh (legacyCompose, bên dưới).
//   Bản CMS có file chung: các bản phát hành SAU 1.52.0 (1.52.0 trở về trước không có → đường cũ).
// File chung nhận biến qua .env cạnh nó (CMS_IMAGE, HTTP_PORT, SITE_URL, BUILDER_DEV_SERVER, COMPOSE_PROJECT_NAME); phần riêng của
// máy này (mount --dev / --mount, build từ mã nguồn) nằm ở file phủ thứ hai do SDK sinh — không sửa file chung.
import fs from "node:fs";
import path from "node:path";
import { run } from "./util.mjs";

export const SHARED_COMPOSE = "deploy/dev/docker-compose.yml";
/** File phủ do SDK sinh (chỉ mount + build); tên cố định để down / logs / status dùng lại. */
export const OVERLAY = "docker-compose.sdk.yml";

/** Đối số `-f …` của docker compose cho thư mục môi trường (thêm file phủ khi có). */
export function composeFiles(dir) {
  const files = [path.join(dir, "docker-compose.yml")];
  if (fs.existsSync(path.join(dir, OVERLAY))) files.push(path.join(dir, OVERLAY));
  return files.flatMap((f) => ["-f", f]);
}

const usable = (text) => (typeof text === "string" && text.includes("${CMS_IMAGE") ? text : null);
const read = (file) => { try { return usable(fs.readFileSync(file, "utf8")); } catch { return null; } };

/**
 * File compose chung của core cho môi trường này, hoặc null (CMS cũ → dùng legacyCompose). Thứ tự:
 *   mã nguồn --build DIR  →  gói Store đã tải (storeDir)  →  image CMS (docker run … cat)  →  repo CMS đang đứng (repoDir).
 * `cat` đọc file trong image; lỗi (image cũ, không chạy được) → thử nguồn kế tiếp.
 */
export async function sharedCompose({ buildDir, storeDir, image, repoDir, cat = catFromImage }) {
  if (buildDir) return read(path.join(buildDir, SHARED_COMPOSE));
  if (storeDir) { const t = read(path.join(storeDir, SHARED_COMPOSE)); if (t) return t; }
  if (image) { const t = usable(await cat(image).catch(() => null)); if (t) return t; }
  return repoDir ? read(path.join(repoDir, SHARED_COMPOSE)) : null;
}

/** Image CMS: /app/deploy/… (cùng cây file với gói đã build). Không chạy dịch vụ nào — chỉ `cat`. */
const catFromImage = (image) => run("docker", ["run", "--rm", "--pull", "never", "--entrypoint", "cat", image, `/app/${SHARED_COMPOSE}`], { quiet: true });

/** .env cạnh file chung: biến của dev.yml. Giá trị dạng chuỗi một dòng, không có dấu nháy (cổng, URL, tên image, tên dự án). */
export function sharedEnv({ project, image, port, url, dev }) {
  return `# Sinh bởi create-ecomweb env up — biến của ${SHARED_COMPOSE} (core)\nCOMPOSE_PROJECT_NAME=${project}\nCMS_IMAGE=${image}\nHTTP_PORT=${port}\nSITE_URL=${url}\nBUILDER_MODE=${dev ? "dev" : "prod"}\nBUILDER_DEV_SERVER=${dev ? 1 : 0}\n`;
}

/** File phủ: theme/plugin gắn vào Builder (chỉ đọc) và, khi build từ mã nguồn, build context cho image. null khi không có gì để phủ. */
export function sharedOverlay({ mounts = [], buildDir }) {
  if (!mounts.length && !buildDir) return null;
  const lines = ["# Sinh bởi create-ecomweb env up — phần riêng của máy này (mount --dev / --mount, build từ mã nguồn). File chung: docker-compose.yml.", "services:"];
  if (buildDir) lines.push("  api:", `    build: { context: ${JSON.stringify(buildDir)}, dockerfile: deploy/Dockerfile }`);
  if (mounts.length) lines.push("  builder:", "    volumes:", ...mounts.map((m) => `      - ${JSON.stringify(`${m.dir}:${m.target}:ro`)}`));
  return lines.join("\n") + "\n";
}

// ---- Đường cũ: CMS chưa có file chung (bản 1.52.0 trở về trước). Xoá khi không còn hỗ trợ các bản đó. ----
export const legacyCompose = (o) => `
# Sinh bởi create-ecomweb env — môi trường thử cho theme/plugin. Không dùng cho website thật.
name: ${o.project}
services:
  init:
    image: alpine:3.20
    command: ["/bin/sh", "/init-secrets.sh"]
    volumes: [secrets:/secrets, ./init-secrets.sh:/init-secrets.sh:ro]
    restart: "no"
  postgres:
    image: postgres:17-alpine
    restart: unless-stopped
    depends_on: { init: { condition: service_completed_successfully } }
    environment: { POSTGRES_USER: cms, POSTGRES_DB: cms, POSTGRES_PASSWORD_FILE: /secrets/db_password }
    volumes: [pgdata:/var/lib/postgresql/data, secrets:/secrets:ro]
    healthcheck: { test: ["CMD-SHELL", "pg_isready -U cms"], interval: 3s, retries: 40 }
  redis:
    image: redis:7-alpine
    restart: unless-stopped
    healthcheck: { test: ["CMD", "redis-cli", "ping"], interval: 3s, retries: 20 }
  api:
${o.buildDir ? `    build: { context: ${JSON.stringify(o.buildDir)}, dockerfile: deploy/Dockerfile }\n    image: cms-env:local` : `    image: ${o.apiImage}`}
    restart: unless-stopped
    depends_on: { postgres: { condition: service_healthy }, redis: { condition: service_healthy } }
    environment:
      ECOMWEB_ROLE: api
      CMS_SECRETS_DIR: /secrets
      ConnectionStrings__Redis: redis:6379
      Storage__PublicMediaUrl: ${o.url}/uploads
      Frontend__PublicUrl: ${o.url}
      Frontend__RevalidateUrl: http://builder:3000/api/revalidate
      Extensions__BuilderUrl: http://builder:4100
      Extensions__CallbackBaseUrl: http://api:8080
      Setup__AdminUrl: ${o.url}/admin
      Security__TrustedProxyHosts__0: caddy
      Cors__Origins__0: ${o.url}
      Security__FrameAncestors__0: ${o.url}
    volumes: [storage:/data, secrets:/secrets:ro]
  builder:
${o.buildDir ? `    build: { context: ${JSON.stringify(o.buildDir)}, dockerfile: deploy/Dockerfile }\n    image: cms-env:local` : `    image: ${o.builderImage}`}
    restart: unless-stopped
    depends_on: [api]
    environment: { ECOMWEB_ROLE: builder, CMS_SECRETS_DIR: /secrets, CMS_API_URL: http://api:8080, ADMIN_ORIGINS: ${o.url}, WEB_WORKERS: "1", TRUSTED_PROXY_HOSTS: caddy${o.dev ? ", BUILDER_MODE: dev, BUILDER_DEV_SERVER: \"1\"" : ""} }
    volumes: [storage:/data, secrets:/secrets:ro${(o.mounts ?? []).map((m) => `, ${JSON.stringify(`${m.dir}:${m.target}:ro`)}`).join("")}]
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    depends_on: [api, builder]
    environment: { SITE_ADDRESS: ":80" }
    ports: ["${o.port}:80"]
    volumes: [./Caddyfile:/etc/caddy/Caddyfile:ro]
volumes: { pgdata: {}, storage: {}, secrets: {} }
`;

