// `create-ecomweb dev --hmr` — dev server cho phần admin của plugin: sửa admin/src là trang plugin trong admin tự tải lại (vài trăm ms),
// không đóng gói + cài lại. Chỉ lắng nghe 127.0.0.1; admin chỉ nạp khi chạy `vite` (admin dev) và người dùng tự bật (xem PLUGIN-HMR.md).
import http from "node:http";
import path from "node:path";
import { adminBuildOptions } from "./pack.mjs";
import fs from "node:fs";
import { c, readJson } from "./util.mjs";

export const DEFAULT_HMR_PORT = 5294;

/** Câu lệnh dán vào Console của admin dev (http://localhost:5293) để admin nạp plugin từ dev server này. */
export function enableSnippet(slug, port) {
  return `localStorage.setItem("ecomweb.devPlugins", JSON.stringify({ ...JSON.parse(localStorage.getItem("ecomweb.devPlugins") || "{}"), "${slug}": "http://localhost:${port}" })); location.reload()`;
}

/** Địa chỉ website của `env up` gần nhất (.cms-env/credentials.json, hoặc HTTP_PORT trong .cms-env/.env), hoặc null. */
export function envSiteUrl(start = process.cwd()) {
  for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
    const cred = readJson(path.join(dir, ".cms-env", "credentials.json"));
    if (cred?.url) return String(cred.url).replace(/\/+$/, "");
    if (cred?.port) return `http://localhost:${cred.port}`;
    try {
      const port = /^HTTP_PORT=(\d+)\s*$/m.exec(fs.readFileSync(path.join(dir, ".cms-env", ".env"), "utf8"))?.[1];
      if (port) return `http://localhost:${port}`;
    } catch { /* chưa có .env */ }
    if (path.dirname(dir) === dir) return null;
  }
}

/** Link mở admin của môi trường thử: admin hỏi xác nhận rồi nạp plugin từ dev server này (không cần dán Console). */
export function devLink(siteUrl, slug, port) {
  return `${siteUrl}/admin/?devPlugin=${slug}@${port}`;
}

/** Dev server: GET /index.js (bundle mới nhất), GET /events (SSE: "reload" sau mỗi lần build xong). Trả { port, close }. */
export async function adminDevServer(dir, { port = DEFAULT_HMR_PORT, log = console.log } = {}) {
  const manifest = readJson(path.join(dir, "plugin.json"));
  if (!manifest?.slug || !manifest.admin) throw new Error("Không thấy phần admin trong plugin.json — tạo plugin bằng: create-ecomweb plugin \"Tên\" --admin");
  const options = adminBuildOptions(dir);
  if (!options) throw new Error("Không thấy admin/src/index.tsx (hoặc .ts/.jsx/.js)");
  const esbuild = await import("esbuild");
  const clients = new Set();
  let code = null, t0 = 0, first = true;
  const ctx = await esbuild.context({
    ...options, outfile: "index.js", write: false, minify: false, sourcemap: "inline",
    plugins: [...options.plugins, {
      name: "dev-notify",
      setup(b) {
        b.onStart(() => { t0 = Date.now(); });
        b.onEnd((r) => {
          if (r.errors.length) { log(c.red(`✗ Lỗi build admin (${r.errors.length}) — bản cũ vẫn chạy`)); return; }
          code = r.outputFiles[0].text;
          log(c.green(`✓ admin build xong ${Date.now() - t0} ms`) + (first ? "" : c.dim(" — tải lại trang admin")));
          if (!first) for (const res of clients) res.write("event: reload\ndata: 1\n\n");
          first = false;
        });
      },
    }],
  });
  await ctx.watch();
  const server = http.createServer((req, res) => {
    // CORS mở: bundle chỉ lộ ra 127.0.0.1, và admin dev (origin khác cổng) cần import / EventSource
    const cors = { "access-control-allow-origin": "*", "cache-control": "no-store" };
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/index.js" && code) { res.writeHead(200, { ...cors, "content-type": "text/javascript; charset=utf-8" }); res.end(code); return; }
    if (url.pathname === "/events") {
      res.writeHead(200, { ...cors, "content-type": "text/event-stream", connection: "keep-alive" });
      res.write(": ok\n\n");
      clients.add(res);
      req.on("close", () => clients.delete(res));
      return;
    }
    res.writeHead(404, cors); res.end();
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", resolve); });
  return { slug: manifest.slug, port, close: async () => { await ctx.dispose(); for (const r of clients) r.end(); server.close(); } };
}
