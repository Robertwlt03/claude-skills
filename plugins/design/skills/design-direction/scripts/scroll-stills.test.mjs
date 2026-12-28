// Start:  node --test scroll-stills.test.mjs
// Needs:  Google Chrome for the second test, as the script itself does

import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { parse, scrollStills } from "./scroll-stills.mjs";

test("reads its options and refuses impossible ones", () => {
  const options = parse(["page.html", "out", "--size", "390x844", "--calm",
    "--block", "a.example"]);
  assert.deepEqual([options.width, options.height, options.calm, options.block],
    [390, 844, true, ["a.example"]]);
  assert.throws(() => parse(["page.html"]), /usage/);
  assert.throws(() => parse(["page.html", "out", "--steps", "1"]), /2 or more/);
});

for (const size of ["1440x900", "390x844"]) test(`reports what is broken at ${size}`, async () => {
  const folder = mkdtempSync(join(tmpdir(), "stills-"));
  try {
    const page = join(folder, "page.html");
    writeFileSync(page, "<!doctype html><body style='margin:0'><img src='missing.png'>"
      + "<div style='width:3000px;height:3000px'></div><script>nope()</script>");
    const out = join(folder, "out");
    const problems = await scrollStills(parse([page, out, "--size", size, "--steps", "3",
      "--wait", "50"]));
    assert.deepEqual(readdirSync(out).sort(), ["01.png", "02.png", "03.png", "sheet.png"]);
    for (const sign of [/nope is not defined/, /missing\.png/, /px wider/]) {
      assert.ok(problems.some((problem) => sign.test(problem)), `${sign} in ${problems}`);
    }
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
