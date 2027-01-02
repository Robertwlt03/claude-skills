// Checks the overview page: everything is on it, file names cannot break it, loudness is matched.
//
// Start:  node --test overview.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import { LABELS, pageOf } from "./overview.mjs";
import { draw, put, sine, wavOf } from "./test-files.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = mkdtempSync(join(tmpdir(), "\u00fcbersicht "));
after(() => rmSync(ROOT, { recursive: true, force: true }));

const dot = draw(8, 8, (x, y) => (x > 1 && y > 1 ? "#ffcc00" : null));
put(ROOT, "art/hero \u00e4#1.png", dot);
put(ROOT, "art/new.png", dot);
put(ROOT, "art/loud.wav", wavOf({ seconds: 0.5, wave: sine(440, 0.4) }));
put(ROOT, "art/quiet.wav", wavOf({ seconds: 0.5, wave: sine(440, 0.1) }));
put(ROOT, "style.json", { folder: "art", approved: ["hero \u00e4#1.png"],
  pictures: [{ match: "*.png" }],
  sounds: [{ match: "*.wav", question: "Which hit is heavier?" }] });
const run = (...more) => spawnSync(process.execPath, [join(HERE, "overview.mjs"), "style.json",
  "--out", "out/page.html", ...more], { cwd: ROOT, encoding: "utf8" });

test("shows every file, the approved one first, and asks only about the new ones", () => {
  const { status, stdout, stderr } = run();
  assert.equal(status, 0, stderr);
  assert.match(stdout, /3 file\(s\) to judge, 1 approved/);
  const page = readFileSync(join(ROOT, "out/page.html"), "utf8");
  const sources = [...page.matchAll(/ src="([^"]+)"/g)].map(([, source]) => source);
  for (const source of sources) {
    assert.ok(existsSync(join(ROOT, "out", decodeURIComponent(source))), source);
  }
  assert.equal(new Set(sources).size, 4);
  assert.ok(page.indexOf("(approved)") < page.indexOf("(new)"));
  assert.equal(page.match(/data-file=/g).length, 3);
  const hash = createHash("sha256").update(readFileSync(join(ROOT, "art/new.png"))).digest("hex");
  assert.ok(page.includes(`data-file="new.png" data-hash="${hash.slice(0, 12)}"`));
  assert.match(page, /Which hit is heavier\?/);
  const volumes = [...page.matchAll(/data-volume="([\d.]+)"/g)].map(([, v]) => Number(v));
  assert.ok(Math.abs(volumes[0] - 0.25) < 0.01 && volumes[1] === 1, volumes.join());
  const [, script] = /<script>([\s\S]*?)<\/script>/.exec(page);
  assert.doesNotThrow(() => new vm.Script(script));
  assert.equal(run().status, 2, "an old page is not replaced");
  assert.equal(run("--force", "--only", "new.png").status, 0);
});

test("a file name cannot add code to the page", () => {
  const page = pageOf([{ file: '"><script>alert(1)</script>.png', kind: "pictures", wrong: ["<b>"],
    values: { size: "8x8" } }], LABELS, (file) => file);
  assert.equal(page.match(/<script>/g).length, 1);
  assert.ok(!page.includes("<b>"));
});

test("the page's words can be replaced", () => {
  put(ROOT, "labels.json", { lang: "de", keep: "behalten" });
  assert.equal(run("--force", "--labels", "labels.json").status, 0);
  const page = readFileSync(join(ROOT, "out/page.html"), "utf8");
  assert.match(page, /<html lang="de">[\s\S]*>behalten</);
});
