import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.env.SDK_ROOT!;
const contractPath = join(root, "../../../core/ecomweb/.worktrees/ai64/backend/src/Cms.Plugin.Sdk/Ai/AiContract.cs");
const doc = readFileSync(join(root, "packages/create-ecomweb/AI-PLUGIN.md"), "utf8");
const blocks = (lang: string) => [...doc.matchAll(new RegExp("```" + lang + "\\n([\\s\\S]*?)```", "g"))].map((m) => m[1]);

test("khoá / tên kiểu trong AI-PLUGIN.md có trong AiContract.cs hoặc validate-ai.mjs", { skip: !existsSync(contractPath) && "không có core worktree ai64 — bỏ qua" }, () => {
  const src = readFileSync(contractPath, "utf8") + readFileSync(join(root, "packages/create-ecomweb/lib/validate-ai.mjs"), "utf8");
  const has = (w: string) => src.includes(w);
  const missing: string[] = [];
  // json: khoá của khối ai / ai.data / role
  const walk = (o: any, keys: string[]) => {
    for (const k of keys) if (o && k in o && !has(k)) missing.push(k);
  };
  for (const b of blocks("json")) {
    const j = JSON.parse(b);
    if (j.ai) {
      walk(j.ai, ["aiContract", "summary", "data"]);
      for (const t of Object.values<any>(j.ai.data ?? {})) {
        walk(t, ["label", "perLocale", "read", "write", "fields"]);
        const roles = (f: any) => { for (const v of Object.values<any>(f ?? {})) { const r = typeof v === "string" ? v : v.role; if (r && !has(`"${r}"`)) missing.push(r); if (typeof v === "object") roles(v.fields); } };
        roles(t.fields);
      }
    }
    for (const bl of j.blocks ?? []) for (const a of Object.values<any>(bl.attributes ?? {})) { walk(a, ["type", "role", "visible"]); }
    for (const c of Object.values<any>(j.collections ?? {})) for (const f of c.fields) walk(f, ["key", "type", "public", "role"]);
  }
  // C#: kiểu Ai*/IAi*, thành viên enum và hàm của giao diện
  for (const b of blocks("csharp")) {
    for (const m of b.matchAll(/\b(I?Ai[A-Z]\w*)\b/g)) if (!has(m[1])) missing.push(m[1]);
    for (const m of b.matchAll(/\bAi(?:Risk|Role|Audience)\.(\w+)/g)) if (!has(m[1])) missing.push(m[1]);
    for (const m of b.matchAll(/\b(ApplyAsync|RevertAsync|ReadAsync|RunAsync|Validate|Permits|Capabilities|InputSchema|OutputSchema|Description|Permanent)\b/g)) if (!has(m[1])) missing.push(m[1]);
    for (const m of b.matchAll(/new AiChangeItem\(/g)) assert.ok(has("record AiChangeItem(string Kind, string Target, JsonNode? Before, JsonNode? After"), m[0]);
    for (const m of b.matchAll(/new AiActionResult\((\w+):/g)) if (!has(`${m[1][0].toUpperCase()}${m[1].slice(1)}`)) missing.push(m[1]);
  }
  assert.deepEqual(missing, []);
  assert.ok(blocks("csharp").length >= 2 && blocks("json").length >= 2);
});
