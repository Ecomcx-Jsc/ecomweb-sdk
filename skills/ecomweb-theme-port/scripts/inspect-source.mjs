import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { readHttrackMap } from "./httrack-map.mjs";
import { urlOf } from "./workflow.mjs";

export function canonical(input) {
  const url = new URL(input);
  url.hash = "";
  url.pathname = url.pathname.replace(/\/index\.html?$/i, "/");
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  return url.href;
}

export const slug = (value, separator = "-") => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase()
  .replace(/[^a-z0-9]+/g, separator).replace(/^[-_]+|[-_]+$/g, "");
export const digest = (value) => createHash("sha256").update(value).digest("hex").slice(0, 8);

export function mirrorUrls(directory, captureUrl) {
  let root = directory;
  while (!fs.existsSync(path.join(root, "hts-cache", "new.txt"))) {
    if (root === path.dirname(root)) return { original: (url) => url, capture: (url) => url };
    root = path.dirname(root);
  }
  const map = readHttrackMap(root);
  const local = new URL(captureUrl);
  const fileOf = (url) => {
    let pathname = url.pathname;
    try { pathname = decodeURIComponent(pathname); } catch { /* Giữ URL mã hóa lỗi để báo thiếu file. */ }
    return path.relative(root, path.join(directory, pathname.endsWith("/") ? pathname + "index.html" : pathname));
  };
  return { original(input, page = false) {
    const url = new URL(input);
    if (url.origin !== local.origin) return url.href;
    let file = fileOf(url);
    let mapped = urlOf(map.files[file]);
    if (!mapped && page && !path.extname(file)) {
      file = path.join(file, "index.html");
      mapped = urlOf(map.files[file]);
    }
    if (!mapped) return url.href;
    for (const [key, value] of url.searchParams) if (!mapped.searchParams.has(key)) mapped.searchParams.append(key, value);
    return mapped.href;
  },
  // Ngược lại: URL gốc (người dùng đưa, ví dụ --variant) → URL của server mirror để chụp.
  capture(input) {
    const want = new URL(input);
    // So query không phụ thuộc thứ tự tham số (manifest có thể đã sắp lại).
    const norm = (url) => { const q = new URLSearchParams(url.search); q.sort(); return url.origin + url.pathname.replace(/\/+$/, "") + "?" + q; };
    for (const [file, value] of Object.entries(map.files)) {
      const mapped = urlOf(value);
      if (!mapped || norm(mapped) !== norm(want)) continue;
      const relative = path.relative(directory, path.join(root, file)).split(path.sep).join("/");
      if (!relative.startsWith("..")) return new URL(relative, local).href;
    }
    return want.href;
  } };
}

export function sitePath(input, source) {
  const url = new URL(input);
  const base = new URL(source);
  const prefix = base.pathname.endsWith("/") ? base.pathname : path.posix.dirname(base.pathname) + "/";
  const pathname = url.origin === base.origin && prefix !== "//" && url.pathname.startsWith(prefix)
    ? "/" + url.pathname.slice(prefix.length) : url.pathname;
  const clean = pathname.replace(/\/index\.html?$/i, "/").replace(/\.(?:html?|php|aspx?)$/i, "").replace(/\/+$/, "");
  return clean ? clean + "/" : "/";
}

const loopback = (url) => ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
export function captureAssets({ directory, captureUrl, original, offline }) {
  const cache = new Map();
  const root = directory && fs.realpathSync(directory);
  const origin = captureUrl && new URL(captureUrl).origin;
  const load = async (input) => {
    const url = urlOf(input);
    if (!url) return null;
    try {
      if (root && url.origin === origin) {
        const file = fs.realpathSync(path.join(root, decodeURIComponent(url.pathname)));
        return file.startsWith(root + path.sep) && fs.statSync(file).isFile() ? fs.readFileSync(file) : null;
      }
      if (!offline) {
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (response.ok) return Buffer.from(await response.arrayBuffer());
      }
    } catch { /* Tài nguyên thiếu trong mirror hoặc nguồn không đáp ứng. */ }
    return null;
  };
  const read = (url) => {
    if (!cache.has(url)) cache.set(url, load(url));
    return cache.get(url);
  };
  return {
    read,
    async image(input, snapshotDir, snapshot) {
      const inline = /^data:image\/(svg\+xml|png|jpe?g|gif|webp|avif|x-icon)(;base64)?,(.*)$/is.exec(input);
      const resolved = inline ? null : urlOf(original(input));
      let bytes, ext;
      if (inline) {
        try { bytes = inline[2] ? Buffer.from(inline[3], "base64") : Buffer.from(decodeURIComponent(inline[3])); } catch { return null; }
        const format = inline[1].toLowerCase();
        ext = "." + (format === "svg+xml" ? "svg" : format === "x-icon" ? "ico" : format);
      } else {
        bytes = await read(input);
        ext = path.extname(new URL(input).pathname).toLowerCase();
      }
      if (!bytes?.length) return resolved && !loopback(resolved) ? { originalUrl: resolved.href } : null;
      const name = digest(origin && input.startsWith(origin) ? input.slice(origin.length) : input) + (/^\.[a-z0-9]{1,8}$/.test(ext) ? ext : "");
      fs.mkdirSync(path.join(snapshotDir, "media"), { recursive: true });
      fs.writeFileSync(path.join(snapshotDir, "media", name), bytes);
      return { originalPath: snapshot + "/media/" + name };
    }
  };
}

const libraryName = { owl: "owl[. -]?carousel", slick: "slick(?:[. -]?carousel)?", swiper: "swiper" };
export async function enrichBehaviors(raw, meta, original, read, cache, local) {
  return await Promise.all(raw.map(async (item) => {
    if (!cache.has(item.library)) cache.set(item.library, (async () => {
      const label = libraryName[item.library] ?? item.library;
      const named = new RegExp(label, "i");
      const versionPattern = new RegExp("\\b" + label + "(?:\\.min)?[\\s/@:_-]*v?(\\d+\\.\\d+(?:\\.\\d+)?)", "i");
      const scripts = (meta.scripts ?? []).filter(urlOf);
      const styles = (meta.sheets ?? []).map((sheet) => sheet.href).filter(urlOf);
      // Bản WP gộp JS/CSS thường bỏ banner. Stylesheet gốc của theme trong mirror có thể còn banner.
      if (local) for (const url of [...styles]) {
        const themeStyle = url.match(/^(https?:.*?\/wp-content\/themes\/[^/]+\/)/i)?.[1];
        if (themeStyle) styles.push(themeStyle + "style.css");
      }
      const namedScripts = scripts.filter((url) => named.test(new URL(original(url)).pathname));
      let asset = namedScripts.length ? original(namedScripts[0]) : null;
      for (const url of namedScripts) {
        const source = original(url);
        const version = new URL(source).pathname.match(versionPattern)?.[1];
        if (version) return { version, asset: source, versionSource: source };
      }
      for (const url of new Set([...namedScripts, ...scripts, ...styles])) {
        const text = (await read(url))?.toString("utf8");
        if (!text) continue;
        if (!asset && scripts.includes(url) && named.test(text)) asset = original(url);
        const version = text.match(versionPattern)?.[1];
        if (version) return { version, asset, versionSource: original(url) };
      }
      for (const url of namedScripts) {
        const source = original(url);
        const version = source.match(/[?&](?:ver|version)=v?(\d+\.\d+(?:\.\d+)?)(?=&|$)/i)?.[1];
        if (version) return { version, asset: source, versionSource: source };
      }
      return { asset };
    })());
    const detected = await cache.get(item.library);
    const publicUrl = (input) => {
      const url = urlOf(input);
      return url && !loopback(url) ? url.href : null;
    };
    return { ...item, version: item.version ?? detected.version ?? null, asset: publicUrl(detected.asset),
      versionSource: publicUrl(detected.versionSource) ??
        (local && detected.versionSource ? "mirror:" + new URL(detected.versionSource).pathname : null) };
  }));
}
