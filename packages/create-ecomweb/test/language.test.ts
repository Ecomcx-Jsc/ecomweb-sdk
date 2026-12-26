import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import AdmZip from "adm-zip";
import { language } from "../lib/language.mjs";
import { pack } from "../lib/pack.mjs";
import { validate } from "../lib/validate.mjs";

test("a language pack is created, keeps its translations when refreshed, and is packed with its texts", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ecx-lang-"));
  try {
    const { root, file, total, done } = language("ja", tmp);
    assert.ok(total > 5000 && done === 0);
    const read = () => JSON.parse(fs.readFileSync(file, "utf8"));
    const texts = read();
    for (const part of ["admin", "server", "editor"]) assert.ok(Object.keys(texts[part]).length > 0, part);
    texts.admin["common.save"] = "保存";
    texts.admin["gone.from.cms"] = "x";
    delete texts.admin["common.delete"];
    fs.writeFileSync(file, JSON.stringify(texts));
    assert.equal(language("ja", root).done, 1);
    assert.equal(read().admin["common.save"], "保存");
    assert.ok(read().admin["common.delete"]);
    assert.equal(read().admin["gone.from.cms"], undefined);
    assert.deepEqual(validate(root).errors, []);
    const { zipPath } = await pack(root, { out: path.join(tmp, "out") });
    const zip = new AdmZip(zipPath);
    assert.ok(zip.getEntries().some((e) => e.entryName.endsWith("core-locales/ja.json")));
    fs.rmSync(file);
    assert.ok(validate(root).errors.some((e: string) => e.includes("core-locales/ja.json")));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test("built-in and malformed languages are refused", () => {
  for (const code of ["vi", "en", "", "../x", "JA"]) assert.throws(() => language(code, os.tmpdir()));
});
