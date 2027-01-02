// Checks how check-palette.mjs starts: directly, through a link, imported, and in a page.
//
// Start:  node --test scripts/check-palette.test.mjs
// Needs:  Node 18 or later.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const script = new URL("check-palette.mjs", import.meta.url);
const dir = mkdtempSync(join(tmpdir(), "palette-test-"));
after(() => rmSync(dir, { recursive: true, force: true }));

function run(...args) {
  const { status, stdout, stderr } = spawnSync(process.execPath, args, { encoding: "utf8" });
  return { status, stdout, stderr };
}

const noLinks = process.platform === "win32" && "links to files need a special right on Windows";
test("started through a link, whatever its name, it does the same as started directly",
  { skip: noLinks }, () => {
    const link = join(dir, "colors.mjs");
    symlinkSync(fileURLToPath(script), link);
    const direct = run(fileURLToPath(script), "#1f6feb,#1f6feb");
    assert.equal(direct.status, 1);
    assert.match(direct.stdout, /Failed/);
    assert.deepEqual(run(link, "#1f6feb,#1f6feb"), direct);
  });

test("imported by a script whose name ends its own, it stays quiet", () => {
  const importer = join(dir, "palette.mjs");
  writeFileSync(importer, `import ${JSON.stringify(script.href)};\nconsole.log("importer ran");\n`);
  assert.deepEqual(run(importer), { status: 0, stdout: "importer ran\n", stderr: "" });
});

test("in a page, where there is no process, it reads the palette from the body", () => {
  const page = join(dir, "page.mjs");
  writeFileSync(page, `
globalThis.document = { body: { dataset: { palette: "#1f6feb,#1f6feb" } } };
delete globalThis.process;
await import(${JSON.stringify(script.href)});
`);
  const { status, stderr } = run(page);
  assert.equal(status, 0);
  assert.match(stderr, /check-palette: a check failed/);
});
