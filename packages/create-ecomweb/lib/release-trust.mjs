// Which keys may sign Ecomweb releases, and is this signature one of theirs. Same rules as Cms.Packaging.ReleaseTrust (read the notes
// there) and check-package.sh. The SDK (create-ecomweb/lib) keeps a copy; scripts/release/ecomweb-sign.mjs uses this file.
import { createHash, createPublicKey, verify } from "node:crypto";

export const sha256 = (data) => createHash("sha256").update(data).digest("hex");
export const keyId = (key) => sha256(key).slice(0, 16);
const spki = (key) => createPublicKey({ key: Buffer.from(key, "base64"), format: "der", type: "spki" });

/** release-keys.txt → the trust every site starts from; null = release keys are not in use. */
export function pinned(text) {
  const line = (name) => text.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1].trim();
  const primary = line("primary"), backup = line("backup");
  if (!primary || !backup) return null;
  return { serial: 0, head: sha256(`primary=${primary}\nbackup=${backup}\n`), origins: [], keys: [primary, backup].map((key) => ({ scope: "all", rp: "", key })) };
}

export function parseList(text) {
  const lines = typeof text === "string" ? text.split("\n") : [];
  if (lines.length < 5 || text.length > 64 * 1024 || text.includes("\r") || lines.at(-1) !== "" || lines[0] !== "ecomweb-keys-v1" || !/^serial=[1-9]\d{0,8}$/.test(lines[1]) || !lines[2].startsWith("prev=")) return null;
  const origins = [], keys = [];
  for (const line of lines.slice(3, -1)) {
    if (/^origin=(https:\/\/|http:\/\/localhost)/.test(line)) {
      if (keys.length || /["\\ ]/.test(line)) return null;
      origins.push(line.slice(7)); continue;
    }
    const m = /^key=(all|addons) ([^ ]+) ([^ ]+)$/.exec(line);
    if (!m) return null;
    keys.push({ scope: m[1], rp: m[2] === "file" ? "" : m[2], key: m[3] });
  }
  if (!keys.length || keys.length > 50 || !keys.some((k) => k.scope === "all") || new Set(keys.map((k) => k.key)).size !== keys.length) return null;
  return { serial: Number(lines[1].slice(7)), prev: lines[2].slice(5), head: sha256(text), origins, keys };
}

/** The next list, to be signed by an "all" key of this trust. */
export const composeList = (trust, origins, keys) => `ecomweb-keys-v1\nserial=${trust.serial + 1}\nprev=${trust.head}\n${origins.map((o) => `origin=${o}\n`).join("")}${keys.map((k) => `key=${k.scope} ${k.rp || "file"} ${k.key}\n`).join("")}`;

/** Walks the signed lists one by one and stops at the last good one. */
export function follow(trust, lists) {
  for (const l of Array.isArray(lists) ? lists : []) {
    const next = parseList(l?.text);
    if (!next || next.serial !== trust.serial + 1 || next.prev !== trust.head || !trusted(trust, "release-keys", "list", String(next.serial), next.head, l.signature)) break;
    trust = next;
  }
  return trust;
}

const leafOf = (kind, slug, version, sha) => sha256(`ecomweb-item-v1\n${kind}\n${slug}\n${version}\n${sha}`);
export const challengeOf = (root) => Buffer.from(`ecomweb-release-v1|${root}`).toString("base64url");
function rootOf(leaf, proof) {
  if (!/^([LR][0-9a-f]{64}){0,20}$/.test(proof)) return null;
  for (let i = 0; i < proof.length; i += 65) leaf = sha256(proof[i] === "L" ? `${proof.slice(i + 1, i + 65)}|${leaf}` : `${leaf}|${proof.slice(i + 1, i + 65)}`);
  return leaf;
}

/** The trusted key that signed this, or null. */
export function trusted(trust, kind, slug, version, sha, signature) {
  if (typeof signature !== "string" || !signature || [kind, slug, version, sha].some((f) => typeof f !== "string" || !f || /[\n|]/.test(f))) return null;
  const may = (k) => k.scope === "all" || !["core", "release-keys"].includes(kind);
  try {
    if (!signature.startsWith("pk1.")) {
      const text = Buffer.from(`cms-package-v1|${kind}|${slug}|${version}|${sha}`), sig = Buffer.from(signature, "base64");
      return trust.keys.find((k) => !k.rp && may(k) && verify("sha256", text, { key: spki(k.key), dsaEncoding: "ieee-p1363" }, sig)) ?? null;
    }
    const p = signature.split("."), key = trust.keys.find((k) => k.rp && keyId(k.key) === p[1]);
    if (p.length !== 6 || !key || !may(key)) return null;
    const [auth, client, sig] = p.slice(2, 5).map((v) => Buffer.from(v, "base64url")), root = rootOf(leafOf(kind, slug, version, sha), p[5]);
    if (!root || auth.length < 37 || (auth[32] & 5) !== 5 || auth.subarray(0, 32).toString("hex") !== sha256(key.rp)) return null;
    const start = `{"type":"webauthn.get","challenge":"${challengeOf(root)}","origin":"`;
    if (!trust.origins.some((o) => client.toString("utf8").startsWith(`${start}${o}"`))) return null;
    const k = spki(key.key), d = k.asymmetricKeyDetails;
    if (!(k.asymmetricKeyType === "ec" && d.namedCurve === "prime256v1") && !(k.asymmetricKeyType === "rsa" && d.modulusLength >= 2048)) return null;
    return verify("sha256", Buffer.concat([auth, createHash("sha256").update(client).digest()]), k, sig) ? key : null;
  } catch { return null; }
}
