import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { mkdir, readJson, WIDTHS, writeJson } from "./lib.mjs";
import { acfKey, list, menuBindings, run } from "./workflow.mjs";

const textInHtml = (html, marker) => html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->|<[^>]*>/gi, "").includes(marker);
const isLoopback = (url) => ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
const MOTION_WIDTHS = [1440, 390];

async function request(url, init) {
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(12000), ...init });
  if (!res.ok) {
    const error = new Error(`HTTP ${res.status} · ${new URL(url).pathname}`);
    error.status = res.status;
    throw error;
  }
  return res;
}

async function probe({ url, marker, read, body, put, confirm }) {
  const initial = await read();
  if (textInHtml(await (await request(url)).text(), marker)) throw new Error("giá trị đánh dấu đã có trước phép thử");
  let state = "loi", detail = "HTML chưa hiện giá trị mới";
  let restore = true, written = false;
  try {
    await put(body(initial, marker));
    written = true;
    for (let i = 0; i < 10; i++) {
      if (textInHtml(await (await request(url, { cache: "no-store" })).text(), marker)) {
        state = "dat";
        detail = "HTML render có giá trị mới";
        break;
      }
      await delay(1200);
    }
  } catch (e) {
    restore = written || ![400, 401, 403, 404, 405, 409, 422].includes(e.status);
    state = "chua-kiem";
    detail = e.message;
  } finally {
    if (restore) try {
      await put(body(initial));
      if (!confirm(await read(), initial)) throw new Error("giá trị đọc lại khác bản sao");
    } catch (e) {
      state = "loi";
      detail = `Không xác nhận được khôi phục dữ liệu CMS · ${e.message}`;
    }
  }
  return [state, detail];
}

export async function mutationChecks({ cms, site, manifest, acf, add, root, mutate }) {
  const unknown = (reason) => {
    for (const id of ["menu-dong", "acf-dong"]) add(id, "chua-kiem", reason);
  };
  if (!mutate && !isLoopback(cms)) return unknown("Với CMS thử từ xa, thêm --cms-test để chạy sửa và khôi phục dữ liệu");
  const token = process.env.CMS_TOKEN;
  if (!token) return unknown("Cần CMS_TOKEN có quyền quản trị cho CMS thử");
  const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
  const api = (route) => new URL(route, cms);
  const get = async (route) => (await request(api(route), { headers })).json();
  const put = (route, body) => request(api(route), { method: "PUT", headers, body: JSON.stringify(body) });
  const theme = readJson(path.join(root, "theme.json"));
  const page = manifest.pages.find((p) => p.route === "/") ?? manifest.pages[0];
  const locale = process.env.CMS_TEST_LOCALE;
  const suffix = locale ? `?locale=${encodeURIComponent(locale)}` : "";
  const owners = [{ ...page, blocks: list(manifest.layout) }, ...manifest.pages];
  const selected = owners.flatMap((p) => p.blocks.flatMap((block) => menuBindings(block).map((location) => [p, location])))[0];
  const [menuPage, location] = selected ?? [page, Object.keys(theme.menuLocations ?? {})[0]];
  if (!location) add("menu-dong", "chua-kiem", "Không có vị trí menu được khai báo để thử");
  else try {
    const menu = await (await request(api(`/api/public/menus/${encodeURIComponent(location)}${suffix}`))).json();
    if (!Number.isSafeInteger(menu?.id)) throw new Error("Chưa có menu gắn vào vị trí, hoặc API công khai không trả ID");
    const route = `/api/admin/menus/${menu.id}`;
    const pick = (data) => data?.menu ?? data;
    const initial = pick(await get(route));
    if (typeof initial?.name !== "string" || !initial.items?.length || typeof initial.items[0].title !== "string") {
      throw new Error("API quản trị menu không trả cấu trúc name/items/title để có thể khôi phục");
    }
    const read = async () => pick(await get(route));
    const body = (source, marker) => {
      const next = structuredClone(source);
      if (marker) next.items[0].title = marker;
      return next;
    };
    const result = await probe({
      url: new URL(menuPage.route, site), marker: "Verify menu " + randomUUID(), read, put: (payload) => put(route, payload), body,
      confirm: (current, previous) => JSON.stringify(current.items) === JSON.stringify(previous.items)
    });
    add("menu-dong", ...result);
  } catch (e) { add("menu-dong", "chua-kiem", e.message); }

  if (!locale) return add("acf-dong", "chua-kiem", "Cần CMS_TEST_LOCALE với dữ liệu options ACF đã lưu trên CMS thử");
  const candidates = owners.flatMap((p) => p.blocks.filter(acfKey).flatMap((b) => {
    const key = acfKey(b);
    return (acf.fields.get(key) ?? []).filter(({ group, depth }) => group.active !== false && depth === 0 && group.rules?.optionsPage)
      .flatMap(({ group, field }) => {
        const sub = field.type === "group" ? field.sub_fields?.find((item) => ["text", "textarea"].includes(item.type)) : null;
        return sub || ["text", "textarea"].includes(field.type) ? [{ page: p, key, sub: sub?.key, slug: group.rules.optionsPage }] : [];
      });
  }));
  const errors = [];
  for (const item of candidates) {
    const route = `/api/admin/plugins/ecomcx-custom-fields/options/${encodeURIComponent(item.slug)}`;
    const read = async () => (await get(route)).values?.[locale];
    try {
      const original = await read();
      if (!original || typeof original !== "object" || (item.sub ? typeof original[item.key]?.[item.sub] : typeof original[item.key]) !== "string") {
        throw new Error(`${item.key}: chưa có giá trị text đã lưu cho locale ${locale}`);
      }
      const result = await probe({
        url: new URL(item.page.route, site), marker: "Verify ACF " + randomUUID(), read,
        put: (payload) => put(route + suffix, payload),
        body: (initial, marker) => {
          const next = structuredClone(initial);
          if (marker && item.sub) next[item.key][item.sub] = marker;
          else if (marker) next[item.key] = marker;
          return next;
        },
        confirm: (current, previous) => JSON.stringify(current) === JSON.stringify(previous)
      });
      return add("acf-dong", ...result);
    } catch (e) { errors.push(e.message); }
  }
  add("acf-dong", "chua-kiem", errors.length ? errors : "Không có trường text/textarea ở options page trong các khối ACF");
}

async function comparePage(page, site, port, output, decisions, add) {
  const base = path.join(output, "verify-live", page.id);
  const orig = path.join(port, page.snapshot);
  const candidate = path.join(base, "site");
  mkdir(base);
  const target = new URL(page.route, site).href;
  const rows = (category, status, detail) => add(`${category}/${page.id}`, status, detail);
  const blocks = page.blocks.filter((b) => decisions?.features?.[b.feature]?.action !== "drop");
  const marks = path.join(base, "blocks.json");
  // ID đã được giới hạn trong checkManifest; dùng danh sách token để một khung chung phục vụ nhiều trang.
  writeJson(marks, Object.fromEntries(page.blocks.map((b) => [b.id, `[data-port-block~="${b.id}"]`])));
  console.log(`Đang verify ${page.route}`);
  const shot = await run("snapshot.mjs", target, candidate, "--track", marks);
  if (shot.code) {
    const reason = shot.output.trim().slice(-700) || "Không chụp được trang đích";
    rows("hinh-anh", /HTTP (?:[45]\d\d)/.test(reason) ? "loi" : "chua-kiem", reason);
    rows("khoi-render", "chua-kiem", reason);
  } else {
    try {
      const original = readJson(path.join(orig, "meta.json"));
      const actual = readJson(path.join(candidate, "meta.json"));
      const absent = [], unknown = [];
      for (const w of WIDTHS) {
        if (!original.widths[w] || !actual.widths[w]) { unknown.push(`${w}px: thiếu snapshot`); continue; }
        for (const b of blocks) {
          const from = original.widths[w].tracked?.[b.selector];
          const to = actual.widths[w].tracked?.[b.id];
          const sourceMissingAtWidth = !from && original.inventories?.[w] &&
            Object.values(original.inventories).some((inventory) => inventory.blocks.some((block) => block.selector === b.selector));
          if ((!from && !sourceMissingAtWidth) || !to) unknown.push(`${w}px ${b.id}: thiếu phép đo selector`);
          else if (from?.count && (to.count !== 1 || from.visible && !to.visible)) absent.push(`${w}px ${b.id}: thiếu, trùng hoặc bị ẩn`);
        }
        for (const b of page.blocks.filter((b) => !blocks.includes(b))) {
          if (actual.widths[w].tracked?.[b.id]?.count) absent.push(`${w}px ${b.id}: khối người dùng chọn bỏ vẫn hiện`);
        }
      }
      rows("khoi-render", absent.length ? "loi" : unknown.length ? "chua-kiem" : "dat", [...absent, ...unknown]);
      const diff = path.join(base, "compare");
      fs.rmSync(path.join(diff, "report.json"), { force: true });
      const comparison = await run("compare.mjs", orig, candidate, "--out", diff);
      const details = readJson(path.join(diff, "report.json"));
      const missingSource = original.failed.filter((entry) => !/google-analytics|googletagmanager|facebook|doubleclick|hotjar/.test(entry.url));
      if (missingSource.length || original.console.length || original.lazyImagesLeft) {
        rows("hinh-anh", comparison.code ? "loi" : "chua-kiem", [...details.problems,
          `Nguồn có ${missingSource.length} request lỗi, ${original.console.length} lỗi console, ${original.lazyImagesLeft} ảnh lazyload chưa ổn định. Khôi phục nguồn rồi chụp lại.`]);
      } else rows("hinh-anh", comparison.code === 0 && details.pass ? "dat" : "loi", details.problems);
    } catch (e) {
      rows("hinh-anh", "chua-kiem", `Không đọc được kết quả so ảnh · ${e.message}`);
      if (!fs.existsSync(path.join(orig, "meta.json"))) rows("khoi-render", "chua-kiem", "Thiếu snapshot nguồn");
    }
  }
  for (const w of MOTION_WIDTHS) {
    const file = path.join(orig, `motion-${w}.json`);
    const recording = path.join(base, `motion-${w}.json`);
    const report = path.join(base, `motion-${w}.md`);
    const id = `chuyen-dong-${w}`;
    if (!fs.existsSync(file)) { rows(id, "chua-kiem", "Thiếu bản ghi chuyển động nguồn"); continue; }
    const record = await run("motion.mjs", "record", target, recording, "--width", String(w));
    if (record.code) { rows(id, "chua-kiem", record.output.trim().slice(-600)); continue; }
    fs.rmSync(report, { force: true });
    const compared = await run("motion.mjs", "compare", file, recording, "--out", report);
    rows(id, compared.code === 0 ? "dat" : fs.existsSync(report) ? "loi" : "chua-kiem",
      fs.existsSync(report) ? report : compared.output.trim().slice(-600));
  }
}

export async function verifyLive(config) {
  const { cms, site, manifest, decisions, add, port, output } = config;
  const chosen = [...new Set(Object.values(decisions?.features ?? {}).filter((choice) => choice?.action === "install" || choice?.action === "new-plugin").map((choice) => choice.plugin))].filter(Boolean);
  try {
    const active = (await (await request(new URL("/api/public/site", cms))).json()).activePlugins;
    if (!Array.isArray(active)) throw new Error("Public API không trả activePlugins");
    const missing = chosen.filter((slug) => !active.includes(slug));
    add("plugin-cms", missing.length ? "loi" : "dat", missing.map((slug) => `${slug} chưa bật`));
  } catch (e) { add("plugin-cms", "chua-kiem", e.message); }
  await mutationChecks(config);
  for (const page of manifest.pages) {
    const layoutBlocks = list(manifest.layout).filter((b) => page.layoutSelectors?.[b.kind])
      .map((b) => ({ ...b, selector: page.layoutSelectors[b.kind] }));
    await comparePage({ ...page, blocks: [...layoutBlocks, ...page.blocks] }, site, port, output, decisions, add);
  }
}
