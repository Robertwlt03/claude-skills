// Checks deck-check.mjs on the template and on a deck with the usual mistakes.
//
// Start:  node --test scripts/deck-check.test.mjs
// Needs:  Node 18 or later.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { check } from "./deck-check.mjs";

const template = readFileSync(new URL("../references/deck-template.html", import.meta.url), "utf8");
const slide = (inner) => `<section class="slide">${inner}</section>`;

test("the template passes and lists its titles and placeholder", () => {
  const { slides, problems } = check(template, { minutes: 5 });
  assert.deepEqual(problems, []);
  assert.equal(slides.length, 3);
  assert.equal(slides[1].title, "Tickets fell 38 % after the help center went live");
  assert.deepEqual(slides[2].missing, ["[missing: launch forecast]"]);
});

test("topics, bullet walls, missing notes, alt text and language are found", () => {
  const bullets = `<ul>${"<li>one more point to read</li>".repeat(8)}</ul>`;
  const html = `<html>${slide(`<h2>Results</h2>${bullets}<img src="a.png">`)}</html>`;
  const { problems } = check(html);
  assert.equal(problems.length, 5);
  assert.match(problems.join("\n"), /no lang[\s\S]*topic[\s\S]*40 words[\s\S]*notes[\s\S]*alt/);
});

test("a deck longer than four fifths of the slot fails", () => {
  const notes = `<aside class="notes">${"word ".repeat(260)}</aside>`;
  const title = "<h2>Tickets fell by a third this year</h2>";
  const html = `<html lang="de">${slide(title + notes)}</html>`;
  assert.equal(check(html, { minutes: 3 }).problems.length, 0);
  assert.match(check(html, { minutes: 2 }).problems[0], /2\.0 min spoken/);
});

test("started through a link it does the same as started directly", () => {
  const dir = mkdtempSync(join(tmpdir(), "link-test-"));
  try {
    const here = fileURLToPath(new URL(".", import.meta.url));
    symlinkSync(here, join(dir, "linked"), "junction");
    const run = (folder) => {
      const script = join(folder, "deck-check.mjs");
      const { status, stderr } = spawnSync(process.execPath, [script], { encoding: "utf8" });
      return { status, stderr };
    };
    const direct = run(here);
    assert.equal(direct.status, 2);
    assert.deepEqual(run(join(dir, "linked")), direct);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
