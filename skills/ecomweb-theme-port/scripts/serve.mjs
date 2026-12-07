#!/usr/bin/env node
// Phục vụ một thư mục tĩnh (bản HTTrack, bản HTML tải về) qua http để chụp bằng snapshot.mjs.
// Không mở bằng file:// vì font, CORS và AJAX sẽ hỏng và ảnh chụp lệch giả.
//
//   node serve.mjs <thư-mục> [--port 8899]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { args, die } from "./lib.mjs";

const TYPES = { html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8", css: "text/css", js: "text/javascript", mjs: "text/javascript",
  json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
  avif: "image/avif", ico: "image/x-icon", woff: "font/woff", woff2: "font/woff2", ttf: "font/ttf", otf: "font/otf", eot: "application/vnd.ms-fontobject",
  mp4: "video/mp4", webm: "video/webm", txt: "text/plain; charset=utf-8", xml: "application/xml" };

export async function serve(root, port = 0) {
  root = fs.realpathSync(root);
  const server = http.createServer((req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
      let file = fs.realpathSync(path.join(root, pathname));
      if (file !== root && !file.startsWith(root + path.sep)) return res.writeHead(403).end();
      if (fs.statSync(file).isDirectory()) {
        const url = new URL(req.url, "http://x");
        if (!url.pathname.endsWith("/")) return res.writeHead(301, { location: url.pathname + "/" + url.search }).end();
        file = fs.realpathSync(path.join(file, "index.html"));
      }
      if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
      res.writeHead(200, { "content-type": TYPES[path.extname(file).slice(1).toLowerCase()] ?? "application/octet-stream" });
      fs.createReadStream(file).on("error", () => res.destroy()).pipe(res);
    } catch { res.writeHead(404).end("404"); }
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const a = args();
  const root = path.resolve(a._[0] ?? die("cách dùng: node serve.mjs <thư-mục> [--port 8899]"));
  const { url } = await serve(root, Number(a.port) || 8899);
  console.log(`đang phục vụ ${root} tại ${url} (Ctrl+C để dừng)`);
}
