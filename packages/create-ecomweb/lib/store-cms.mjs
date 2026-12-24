// CMS from the Store when the prebuilt image cannot be pulled (not published yet, removed, renamed, registry down):
// the built package of the latest stable release, checked like the CMS updater does (Store signature with the pinned key,
// then the SHA-256 in the signed content), extracted into .cms-env/ and turned into the image with its own Dockerfile
// (only copies files, about a minute). Same format as core updater/signed-release.mjs (ECDSA P-256 / SHA-256, IEEE P1363).
import { createHash, createPublicKey, verify } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { run } from "./util.mjs";

export const OFFICIAL_STORE = "https://store.ecomcx.com";
const OFFICIAL_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEx5o4MLQrj0bDr6hpsRqzk+rqVSrk
UY1kmTNSLXVCHP60ZQIU1MwLbtdldWAQTDfJIMRWNMlZoMp11Cg4zegs9g==
-----END PUBLIC KEY-----`;

/** Release keys (release-keys.txt, same file as the CMS updater/): the official Store's CMS must be signed by them. null = not in use. */
export function releaseKeys(text) {
  const line = (name) => text.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1].trim();
  return line("primary") && line("backup") ? { primary: line("primary"), backup: line("backup") } : null;
}
const OFFICIAL_RELEASE_KEYS = releaseKeys(fs.readFileSync(new URL("./release-keys.txt", import.meta.url), "utf8"));

const sha256 = (data) => createHash("sha256").update(data).digest("hex");

const pem = (base64) => `-----BEGIN PUBLIC KEY-----\n${base64}\n-----END PUBLIC KEY-----`;
function signed(publicKeyPem, kind, slug, version, sha, signature) {
  try { return verify("sha256", Buffer.from(`cms-package-v1|${kind}|${slug}|${version}|${sha}`, "utf8"), { key: createPublicKey(publicKeyPem), dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64")); }
  catch { return false; }
}
/** The owner replaced the primary key: the new one counts when the backup key signed it. */
export function currentKeys(keys, said) {
  if (!Number.isInteger(said?.serial) || said.serial < 1 || typeof said.key !== "string" || typeof said.signature !== "string") return keys;
  return signed(pem(keys.backup), "release-key", "primary", String(said.serial), sha256(Buffer.from(said.key, "utf8")), said.signature) ? { ...keys, primary: said.key } : keys;
}

/** Signed content of one item of GET <Store>/api/core/releases, or null when the signature / content is wrong. */
export function verifyItem(publicKeyPem, item, keys = null) {
  const { version, payload } = item ?? {};
  const signature = keys ? item?.releaseSignature : item?.signature;
  if (typeof version !== "string" || typeof payload !== "string" || typeof signature !== "string") return null;
  const sha = sha256(Buffer.from(payload, "utf8"));
  if (!(keys ? [keys.primary, keys.backup].map(pem) : [publicKeyPem]).some((k) => signed(k, "core", "ecomweb", version, sha, signature))) return null;
  const p = JSON.parse(payload);
  return p?.kind === "core" && p?.version === version ? p : null;
}

const core = (v) => v.split("-")[0].split(".").map(Number);
const newer = (a, b) => { const x = core(a), y = core(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

/** Stable, not yanked releases with a built package, signature checked against the Store key - newest first. */
async function loadReleases({ storeUrl, publicKey }) {
  const store = (storeUrl || OFFICIAL_STORE).replace(/\/$/, "");
  const key = publicKey || (store === OFFICIAL_STORE ? OFFICIAL_PUBLIC_KEY : "");
  if (!key) throw new Error(`Store ${store}: cần khoá công khai của Store (STORE_PUBLIC_KEY, lấy ở ${store}/api/public-key) để kiểm chữ ký`);
  let keys = key.replace(/\s/g, "") === OFFICIAL_PUBLIC_KEY.replace(/\s/g, "") ? OFFICIAL_RELEASE_KEYS : null;
  if (keys) keys = currentKeys(keys, await fetch(`${store}/api/release-key`, { signal: AbortSignal.timeout(30_000) }).then((x) => (x.ok ? x.json() : null)).catch(() => null));
  const r = await fetch(`${store}/api/core/releases`, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`Store ${store}: HTTP ${r.status}`);
  const releases = (await r.json()).filter((x) => !x.yanked && typeof x.version === "string" && !x.version.includes("-"))
    .map((x) => verifyItem(key, x, keys)).filter((x) => x?.packages?.built)
    .sort((a, b) => newer(b.version, a.version));
  return { releases, store };
}

/** The 5 (or `n`) newest installable releases for the install question: { version, publishedAt, security }. */
export async function recentReleases(opts, n = 5) {
  const { releases } = await loadReleases(opts);
  return releases.slice(0, n).map((r) => ({ version: r.version, publishedAt: r.publishedAt ?? null, security: r.severity === "security" }));
}

/** Latest stable release (or `version` when the Store still has it) with a built package. */
async function pickRelease({ storeUrl, publicKey, version }) {
  const { releases, store } = await loadReleases({ storeUrl, publicKey });
  const release = releases.find((x) => x.version === version) ?? releases[0];
  if (!release) throw new Error(`Store ${store} chưa có bản phát hành ổn định có gói đã build (hoặc chữ ký không khớp khoá)`);
  const built = release.packages.built;
  if (!built.url?.startsWith("/") || !/^[a-f0-9]{64}$/.test(built.sha256 ?? "")) throw new Error(`Bản ${release.version}: thông tin gói không hợp lệ`);
  return { release, built, store };
}

/** Download the built package, check its SHA-256 (signed by the Store) and extract it into `root`. */
async function downloadBuilt({ release, built, store }, root, log) {
  log(`• Tải CMS ${release.version} từ Store (${(built.size / 1048576).toFixed(0)} MB)…`);
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(root, { recursive: true });
  const res = await fetch(store + built.url, { signal: AbortSignal.timeout(30 * 60_000) });
  if (!res.ok) throw new Error(`Tải gói: HTTP ${res.status}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  const got = sha256(bytes);
  if (got !== built.sha256) throw new Error(`SHA-256 của gói không khớp bản Store đã ký (${got}) — không dùng`);
  const file = path.join(root, built.file ?? "package.tar.gz");
  fs.writeFileSync(file, bytes);
  await run("tar", ["-xzf", file, "-C", root], { quiet: true });
  fs.rmSync(file);
}

/**
 * Built package of a Store release (latest stable, or `version`), signature + SHA-256 checked, extracted under `root`.
 * Returns { version, dir } — dir is the package folder (ecomweb-<version>/, has scripts/ and deploy/). Used by `install`.
 */
export async function builtFromStore(root, { storeUrl, publicKey, version, log }) {
  const pick = await pickRelease({ storeUrl, publicKey, version });
  if (version && pick.release.version !== version) throw new Error(`Store không có bản ${version} (bản mới nhất: ${pick.release.version})`);
  const dir = path.join(root, `ecomweb-${pick.release.version}`);
  if (!fs.existsSync(path.join(dir, "VERSION"))) await downloadBuilt(pick, root, log);
  if (!fs.existsSync(path.join(dir, "scripts", "install.sh"))) throw new Error(`Gói ${pick.release.version} không có scripts/install.sh`);
  return { version: pick.release.version, dir };
}

/**
 * Website source (app/frontend, no node_modules) of the Store release closest to `version` (same release when the Store has it),
 * extracted under `cacheDir/<release>`. Returns { version, frontendDir }. Used by `dev --data` (Node only, no Docker).
 */
export async function websiteFromStore(cacheDir, { storeUrl, publicKey, version, log }) {
  const pick = await pickRelease({ storeUrl, publicKey, version });
  const root = path.join(cacheDir, pick.release.version);
  const frontendDir = path.join(root, `ecomweb-${pick.release.version}`, "app", "frontend");
  if (!fs.existsSync(path.join(frontendDir, "package.json"))) await downloadBuilt(pick, root, log);
  if (!fs.existsSync(path.join(frontendDir, "package.json"))) throw new Error(`Gói ${pick.release.version} không có app/frontend`);
  return { version: pick.release.version, frontendDir };
}

/**
 * Latest stable release with a built package -> image built here. Returns { version, apiImage, builderImage, src }
 * (src = the extracted package, undefined when the image was already built before - env up then reads the dev compose from the image)
 * (one image since CMS 1.25; two for older packages, built from their own two Dockerfiles).
 */
export async function cmsFromStore(envDir, { storeUrl, publicKey, log }) {
  const pick = await pickRelease({ storeUrl, publicKey });
  const { release } = pick;
  const root = path.join(envDir, "cms", release.version);
  const src = path.join(root, `ecomweb-${release.version}`);
  const one = `ecomweb:${release.version}`;
  const local = async (img) => run("docker", ["image", "inspect", img], { quiet: true }).then(() => true, () => false);
  if (await local(one)) return { version: release.version, apiImage: one, builderImage: one };

  if (!fs.existsSync(path.join(src, "VERSION"))) await downloadBuilt(pick, root, log);
  log(`• Dựng image CMS ${release.version} từ gói (chỉ chép file, khoảng một phút)…`);
  const build = (dockerfile, tag) => run("docker", ["build", "-q", "--build-arg", "TREE=package", "-f", path.join(src, dockerfile), "-t", tag, src], { quiet: true });
  if (fs.existsSync(path.join(src, "deploy", "Dockerfile"))) {
    await build("deploy/Dockerfile", one);
    return { version: release.version, apiImage: one, builderImage: one, src };
  }
  // CMS 1.24 and older: one image per role
  await build("deploy/docker/api.Dockerfile", `cms-api:${release.version}`);
  await build("deploy/docker/builder.Dockerfile", `cms-builder:${release.version}`);
  return { version: release.version, apiImage: `cms-api:${release.version}`, builderImage: `cms-builder:${release.version}`, src };
}
