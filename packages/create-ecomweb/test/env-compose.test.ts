import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { composeFiles, legacyCompose, OVERLAY, sharedCompose, sharedEnv, sharedOverlay } from "../lib/env-compose.mjs";

const SHARED = "services:\n  api:\n    image: ${CMS_IMAGE:-x}\n"; // file chung của core: có biến CMS_IMAGE
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "env-compose-"));
function withShared(dir: string, text = SHARED) {
  fs.mkdirSync(path.join(dir, "deploy", "dev"), { recursive: true });
  fs.writeFileSync(path.join(dir, "deploy", "dev", "docker-compose.yml"), text);
  return dir;
}
const noDocker = async () => { throw new Error("không được gọi Docker trong test"); };

test("có file chung: lấy từ mã nguồn --build, gói Store đã tải, rồi image, rồi repo CMS", async () => {
  const src = withShared(tmp()), store = withShared(tmp());
  assert.equal(await sharedCompose({ buildDir: src, cat: noDocker }), SHARED);
  assert.equal(await sharedCompose({ storeDir: store, image: "img", cat: noDocker }), SHARED);
  let asked = "";
  assert.equal(await sharedCompose({ image: "ghcr.io/x/ecomweb:9", cat: async (i: string) => { asked = i; return SHARED; } }), SHARED);
  assert.equal(asked, "ghcr.io/x/ecomweb:9");
  assert.equal(await sharedCompose({ image: "img", repoDir: src, cat: async () => { throw new Error("no such file"); } }), SHARED);
});

test("CMS cũ không có file chung (mã nguồn, gói, image, repo) → null để dùng đường cũ", async () => {
  const empty = tmp();
  assert.equal(await sharedCompose({ buildDir: empty, cat: noDocker }), null);
  assert.equal(await sharedCompose({ storeDir: empty, cat: noDocker }), null);
  assert.equal(await sharedCompose({ image: "old", repoDir: empty, cat: async () => { throw new Error("cat: No such file"); } }), null);
  // file có nhưng không phải bản dev (thiếu biến CMS_IMAGE) cũng không dùng
  assert.equal(await sharedCompose({ buildDir: withShared(tmp(), "services: {}\n"), cat: noDocker }), null);
  assert.equal(await sharedCompose({ image: "old", cat: async () => "services: {}\n" }), null);
});

test("gói Store cũ (không có file chung) không che nguồn kế tiếp là image", async () => {
  const oldStore = tmp();
  assert.equal(await sharedCompose({ storeDir: oldStore, image: "img", cat: async () => SHARED }), SHARED);
});

test(".env cho file chung: dự án, image, cổng, URL, dev", () => {
  const env = sharedEnv({ project: "cms-dev-ab12cd", image: "ecomweb:1.53.0", port: 8090, url: "http://localhost:8090", dev: true });
  assert.match(env, /^COMPOSE_PROJECT_NAME=cms-dev-ab12cd$/m);
  assert.match(env, /^CMS_IMAGE=ecomweb:1\.53\.0$/m);
  assert.match(env, /^HTTP_PORT=8090$/m);
  assert.match(env, /^SITE_URL=http:\/\/localhost:8090$/m);
  assert.match(env, /^BUILDER_DEV_SERVER=1$/m);
  assert.match(env, /^BUILDER_MODE=dev$/m);  // theme/plugin gắn vào → builder chế độ dev
  assert.match(sharedEnv({ project: "p", image: "i", port: 1, url: "u", dev: false }), /^BUILDER_DEV_SERVER=0$/m);
  // không --dev: build thật (image mặc định prod); dev ghi vào /app/frontend chỉ đọc → website không build được
  assert.match(sharedEnv({ project: "p", image: "i", port: 1, url: "u", dev: false }), /^BUILDER_MODE=prod$/m);
});

test("file phủ: chỉ có mount (builder) hoặc build (api); không có gì thì không sinh", () => {
  assert.equal(sharedOverlay({ mounts: [] }), null);
  const m = sharedOverlay({ mounts: [{ dir: "/w/my theme", target: "/app/frontend/themes/t" }, { dir: "/w/p", target: "/dev-plugins/p" }] });
  assert.match(m, /builder:\n {4}volumes:\n {6}- "\/w\/my theme:\/app\/frontend\/themes\/t:ro"\n {6}- "\/w\/p:\/dev-plugins\/p:ro"/);
  assert.doesNotMatch(m, /build:/);
  const b = sharedOverlay({ mounts: [], buildDir: "/src/cms" });
  assert.match(b, /api:\n {4}build: \{ context: "\/src\/cms", dockerfile: deploy\/Dockerfile \}/);
  assert.doesNotMatch(b, /volumes/);
});

test("composeFiles thêm file phủ khi có; đường cũ vẫn sinh compose có image api + builder", () => {
  const dir = tmp();
  assert.deepEqual(composeFiles(dir), ["-f", path.join(dir, "docker-compose.yml")]);
  fs.writeFileSync(path.join(dir, OVERLAY), "services: {}\n");
  assert.deepEqual(composeFiles(dir), ["-f", path.join(dir, "docker-compose.yml"), "-f", path.join(dir, OVERLAY)]);
  const old = legacyCompose({ project: "p", port: 8080, url: "http://localhost:8080", apiImage: "a:1", builderImage: "b:1", dev: true, mounts: [] });
  assert.match(old, /image: a:1/);
  assert.match(old, /image: b:1/);
  assert.match(old, /BUILDER_DEV_SERVER/);
});
