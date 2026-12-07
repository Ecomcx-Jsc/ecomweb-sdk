import fs from "node:fs";
import path from "node:path";
import { readJson } from "./lib.mjs";

// Snapshot thư mục dùng cổng tạm. Đọc tài nguyên từ cùng thư mục thay vì gọi lại cổng đã đóng.
export function assetReader(theme) {
  const file = path.join(theme, "port", "manifest.json");
  let source;
  try { source = readJson(file).source; } catch (error) { if (error.code !== "ENOENT") throw error; }
  const directory = source?.directory ? fs.realpathSync(source.directory) : null;
  const origin = directory ? new URL(source.captureUrl ?? source.url).origin : null;
  return async (input) => {
    try {
      const url = new URL(input);
      if (directory && url.origin === origin) {
        const asset = fs.realpathSync(path.join(directory, decodeURIComponent(url.pathname)));
        return asset.startsWith(directory + path.sep) && fs.statSync(asset).isFile() ? fs.readFileSync(asset) : null;
      }
      if (!["https:", "http:"].includes(url.protocol)) return null;
      const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 ecomweb-theme-port" }, signal: AbortSignal.timeout(14000) });
      return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
    } catch { return null; }
  };
}
