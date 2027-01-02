// Checks descriptions of effects before anybody builds them: cost, timing, flashes, cleaning up,
// the version for weak devices, and the pictures they use.
//
// Start:  node effect-check.mjs <effect.json>... [--textures <folder>] [--json <file>] [--force]
//         An effect may carry "allow": {"particles": "why"} for the limits that are starting
//         values. Flashes, red, rate and lifetime cannot be allowed away.
// Needs:  Node 22.2 or newer and the files beside it, no packages. Starts nothing.
// Writes: only the report, when --json names one.
// Output: line 1 "PASS | FAIL | NOT RUN  effect-check  <passed>/<total>", at most 18 findings, one
//         line of numbers per effect, last line the log. Exit 0 pass, 1 fail, 2 not run.
//
// A pass says that the plan keeps to its limits. Whether it looks good, runs well on a phone or is
// safe for a person with epilepsy, no script can say.

import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { judge, measure, readEffect } from "./effect-rules.mjs";
import { fromPng } from "./png.mjs";
import { SHAPES } from "./shapes.mjs";
import { sheetProblems } from "./sheet.mjs";
import { isMain, start } from "./start.mjs";

const TOOL = "effect-check";
const LINES = 18;

function textureResult({ texture, grid }, folder) {
  const path = join(folder, `${texture}.png`);
  const check = `texture ${texture}`;
  if (!existsSync(path)) return { check, problems: [`${path} is not there`] };
  try {
    const picture = fromPng(readFileSync(path));
    return { check, problems: sheetProblems(picture, grid ?? SHAPES[texture]?.grid ?? 1) };
  } catch (error) {
    return { check, problems: [error.message] };
  }
}

function checkOne(path, folder) {
  const effect = readEffect(path);
  const measured = measure(effect);
  const unique = [...new Map(effect.layers.map((layer) => [layer.texture, layer])).values()];
  const results = [...judge(effect, measured),
    ...(folder ? unique.map((layer) => textureResult(layer, folder)) : [])];
  const where = basename(path);
  const { end, particles, overdraw, lowOverdraw } = measured;
  return {
    total: results.length,
    failures: results.flatMap(({ check, problems }) =>
      problems.map((message) => ({ where, check, message }))),
    failed: results.filter(({ problems }) => problems.length > 0).length,
    notes: [`${where}: ${effect.layers.length} layers, ${particles} particles, overdraw `
      + `${overdraw.toFixed(2)} screens (small version ${lowOverdraw.toFixed(2)}), gone after `
      + `${end.toFixed(2)} s`,
    ...results.filter(({ waived }) => waived).map(({ waived }) => `${where}: allowed, ${waived}`)],
  };
}

// An old report must not stand in for a run that broke; a file that is no report stays.
function clearReport(path, force) {
  if (!path || !existsSync(path)) return;
  let isOwn = false;
  try {
    isOwn = JSON.parse(readFileSync(path, "utf8")).tool === TOOL;
  } catch { /* no report */ }
  if (!isOwn && !force) throw new Error(`${path} is no report of ${TOOL}; add --force`);
  rmSync(path);
}

function main(args) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    textures: { type: "string" }, json: { type: "string" },
    force: { type: "boolean", default: false } } });
  if (positionals.length === 0) throw new Error("name at least one effect.json");
  clearReport(values.json, values.force);
  const runs = positionals.map((path) => checkOne(path, values.textures));
  const total = runs.reduce((sum, run) => sum + run.total, 0);
  const passed = total - runs.reduce((sum, run) => sum + run.failed, 0);
  const failures = runs.flatMap((run) => run.failures);
  const notes = runs.flatMap((run) => run.notes);
  if (!values.textures) notes.push("the pictures were not checked; --textures <folder> does it");
  const verdict = failures.length > 0 ? "FAIL" : "PASS";
  const lines = failures.map(({ where, check, message }) => `${where}: ${check}: ${message}`);
  if (lines.length > LINES) {
    lines.splice(LINES - 1, Infinity, `... and ${failures.length - LINES + 1} more, see --json`);
  }
  if (values.json) {
    const report = { tool: TOOL, engine: null, engineVersion: null, verdict, passed, total,
      minimum: 1, failures, notRun: [], notes, log: null };
    writeFileSync(values.json, `${JSON.stringify(report, null, 2)}\n`);
  }
  const log = values.json ? resolve(values.json) : "none, --json <file> writes one";
  console.log([`${verdict}  ${TOOL}  ${passed}/${total}`, ...lines, ...notes, `log: ${log}`]
    .join("\n"));
  return failures.length > 0 ? 1 : 0;
}

if (isMain(import.meta.url)) start(TOOL, main);
