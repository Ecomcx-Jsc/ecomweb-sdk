import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { test } from "node:test";
// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { verifyItem } from "../lib/store-cms.mjs";

// Bản phát hành Store ký giống Cms.Packaging.PackageSignature: ECDSA P-256, chữ ký IEEE P1363 trên chuỗi chuẩn
const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const pem = publicKey.export({ type: "spki", format: "pem" }).toString();
function item(version: string, payload: object) {
  const body = JSON.stringify(payload);
  const canonical = `cms-package-v1|core|ecomweb|${version}|${createHash("sha256").update(body).digest("hex")}`;
  return { version, payload: body, signature: sign("sha256", Buffer.from(canonical), { key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64") };
}
const payload = { kind: "core", version: "1.25.0", packages: { built: { url: "/api/core/releases/1.25.0/built", sha256: "a".repeat(64) } } };

test("nhận bản phát hành ký đúng khoá", () => {
  assert.equal(verifyItem(pem, item("1.25.0", payload))?.version, "1.25.0");
});

test("từ chối nội dung bị sửa, chữ ký của khoá khác, phiên bản không khớp", () => {
  const ok = item("1.25.0", payload);
  assert.equal(verifyItem(pem, { ...ok, payload: ok.payload.replace("a".repeat(64), "b".repeat(64)) }), null);
  const other = generateKeyPairSync("ec", { namedCurve: "P-256" }).publicKey.export({ type: "spki", format: "pem" }).toString();
  assert.equal(verifyItem(other, ok), null);
  assert.equal(verifyItem(pem, item("1.26.0", payload)), null);
});

// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { currentKeys } from "../lib/store-cms.mjs";

test("khoá phát hành: chữ ký của Store không đủ; khoá chính mới do khoá dự phòng ký thì nhận", () => {
  const pair = () => generateKeyPairSync("ec", { namedCurve: "P-256" });
  const b64 = (k: ReturnType<typeof pair>) => k.publicKey.export({ type: "spki", format: "der" }).toString("base64");
  const by = (k: ReturnType<typeof pair>, kind: string, slug: string, version: string, text: string) =>
    sign("sha256", Buffer.from(`cms-package-v1|${kind}|${slug}|${version}|${createHash("sha256").update(text).digest("hex")}`), { key: k.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64");
  const [primary, backup, fresh, thief] = [pair(), pair(), pair(), pair()], keys = { primary: b64(primary), backup: b64(backup) };
  const it = item("1.25.0", payload), withSig = (k: ReturnType<typeof pair>) => ({ ...it, releaseSignature: by(k, "core", "ecomweb", "1.25.0", it.payload) });
  assert.equal(verifyItem(pem, it, keys), null);
  assert.equal(verifyItem(pem, withSig(thief), keys), null);
  assert.ok(verifyItem(pem, withSig(primary), keys));
  const said = (signer: ReturnType<typeof pair>) => ({ serial: 1, key: b64(fresh), signature: by(signer, "release-key", "primary", "1", b64(fresh)) });
  assert.deepEqual(currentKeys(keys, said(thief)), keys);
  const moved = currentKeys(keys, said(backup));
  assert.ok(verifyItem(pem, withSig(fresh), moved));
  assert.equal(verifyItem(pem, withSig(primary), moved), null);
});

// @ts-expect-error — mã nguồn CLI là .mjs không có .d.ts
import { recentReleases } from "../lib/store-cms.mjs";

test("recentReleases: 5 bản ổn định mới nhất có gói build, bỏ bản yanked / thử nghiệm / chữ ký sai; có ngày + nhãn bảo mật", async () => {
  const built = { url: "/b", sha256: "a".repeat(64) };
  const mk = (v: string, extra: object = {}, packages: object = { built }) => ({ ...item(v, { kind: "core", version: v, packages, publishedAt: "2026-12-01T00:00:00Z", ...extra }), ...(extra as { yanked?: boolean }).yanked ? { yanked: true } : {} });
  const items = [mk("1.9.0"), mk("1.10.0", { severity: "security" }), mk("1.11.0", { yanked: true }), mk("1.12.0-beta.1"), mk("1.8.0", {}, {}), mk("1.7.0"), mk("1.6.0"), mk("1.5.0"), mk("1.4.0"),
    { ...mk("1.13.0"), signature: "AAAA" }];
  const real = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify(items))) as typeof fetch;
  try {
    const list = await recentReleases({ storeUrl: "https://s.example", publicKey: pem });
    assert.deepEqual(list.map((r: { version: string }) => r.version), ["1.10.0", "1.9.0", "1.7.0", "1.6.0", "1.5.0"]);
    assert.equal(list[0].security, true);
    assert.equal(list[1].security, false);
    assert.equal(list[0].publishedAt, "2026-12-01T00:00:00Z");
    globalThis.fetch = (async () => new Response("x", { status: 503 })) as typeof fetch;
    await assert.rejects(recentReleases({ storeUrl: "https://s.example", publicKey: pem }), /HTTP 503/);
  } finally { globalThis.fetch = real; }
});
