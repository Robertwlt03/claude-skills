// Compares the asset folders of a game with its license list and blocks a release on any gap: a
// file without a row, a row nobody approved, a file changed after the approval or approved under an
// older style, a license that forbids selling, an unknown license without proof in its row that it
// allows selling, a country the license leaves out, an open AI question. Follows each file back to
// the files it was made from. Writes the credits and a draft of the store's AI notice from the same
// list. No legal advice.
//
// Start:  node license-check.mjs <licenses.csv> --files <folder> [--files <folder>]
//           [--style <style.json>] [--sold-in "world -KR"] [--root <project>] [--seal]
//           [--credits <file>] [--ai-notice <file>] [--force] [--out <folder>]
// Needs:  Node 22 or later, no packages, no network. Columns stand in references/licenses.md.
//         --style    compares the style version of each approval with the one of today
//         --sold-in  countries where the game is sold; otherwise the first line of sold-in.txt
//                    beside the list
//         --seal     ties each approval to its file: fills the empty sha256 and style_version of
//                    rows whose ok is yes. It never changes a filled cell and never writes an ok
// Writes: check-result.json and check.log into --out (default: checks/licenses); the two texts only
//         where you name a file, and only when nothing blocks; the list only with --seal.
//         Exit 0 free, 1 blocked, 2 not run or incomplete.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { NEWER, csvText, parseCsv, readCsv, rowsFrom } from "./csv.mjs";
import { hashOf } from "./hash.mjs";
import { isBan, licenseOf, proofOf, reasonOf } from "./licenses.mjs";
import { clearResult, filesBelow, matches, parseArguments, readText, report, sameName, startIf,
  verdictOf, writeNew } from "./shared.mjs";
import { loadStyle } from "./style.mjs";

export { readCsv };

// Files an engine writes beside the assets, and plain notes. Everything else needs a row.
const NO_ASSET = /\.(import|meta|uid|md|txt|csv|json|manifest)$/i;
const OTHER = /^(code|text|marketing):/; // rows about things that are not files in a folder

const IN_STYLE = /\.(png|jpe?g|webp|gif|svg|tga|wav|ogg|mp3|flac|opus|m4a)$/i;

const isDate = (text) => /^\d{4}-\d\d-\d\d$/.test(text)
  && new Date(`${text}T00:00:00Z`).toJSON()?.startsWith(text);

const isOwn = ({ source }) => /^own\b/i.test(source);

const PROOF = 'ok needs yes: link or file, then "the sentence that allows selling"';
const noFile = () => null;
/** A license nobody knows by name; "own work" of somebody else says nothing either. */
const isOpen = (row) => !licenseOf(row.license)
  || (licenseOf(row.license).example === "own work" && !isOwn(row));

/**
 * A license passes by its name, with proof in its own row, or, where it only has conditions, with
 * a reason in `ok`, the cell of the file that ships. A ban never passes. Gives the flaw, or null.
 */
function licenseFlaw(row, read, ok = row.ok) {
  const { license } = row;
  if (!license) return "license is empty";
  if (isBan(license)) return `license "${license}" does not clearly allow selling`;
  if (isOpen(row)) {
    const { flaw } = proofOf(row.ok, read);
    const why = licenseOf(license) ? `holds only for your own, but source is "${row.source}"`
      : "is not on the list of known ones";
    return flaw ? `license "${license}" ${why}: ${flaw}; ${PROOF}` : null;
  }
  return licenseOf(license).reason && !reasonOf(ok)
    ? `license "${license}" has conditions on changes: ok needs a reason, "yes: ..."` : null;
}

/** The release report names what a person decided, word for word, and what licenses ask for. */
function licenseNotes(used, read) {
  const given = used.filter(({ ok }) => reasonOf(ok)).map((row) => {
    const open = isOpen(row);
    const { note } = open ? proofOf(row.ok, read) : {};
    return `${row.file}: license "${row.license}"${open ? " is unknown to the script" : ""}, `
      + `the row says: ${reasonOf(row.ok)}${note ? `; ${note}` : ""}`;
  });
  const named = Map.groupBy(used.filter(({ license }) => licenseOf(license)),
    ({ license }) => licenseOf(license));
  named.delete(licenseOf("own work"));
  return [...given, ...[...named].map(([{ example, asks }, list]) => {
    const names = [...new Set(list.map(({ license }) => license))].join(", ");
    return `${names || example} (${list.length} row${list.length > 1 ? "s" : ""}) asks: ${asks}`;
  })];
}

/** Everything that keeps one row from being used in a release. */
export function flawsOf(row, read = noFile) {
  const today = new Date().toLocaleDateString("sv"); // local, such as 2026-12-31
  const flaws = [];
  const need = (condition, message) => condition || flaws.push(message);
  need(row.width === row.wanted, `has ${row.width} cells, not ${row.wanted}: quote commas`);
  need(row.source, "source is empty");
  need(row.author, "author is empty");
  const flaw = licenseFlaw(row, read);
  need(!flaw, flaw);
  need(isOwn(row) || /^https?:\/\/|^contract:/i.test(row.url),
    "url is empty: link, or contract: <name>");
  need(/^(yes|no)$/i.test(row.ai_used), "ai_used is neither yes nor no");
  need(!/^yes$/i.test(row.ai_used) || row.ai_tool, "ai_used is yes but ai_tool is empty");
  need(isDate(row.checked_on) && row.checked_on <= today,
    "checked_on is no past date like 2026-12-31");
  need(/^yes\b/i.test(row.ok), "not approved: ok is not yes");
  need(!row.file.includes("*") || !/^yes$/i.test(row.ai_used), "AI files need one row each");
  return flaws;
}

const nameOf = (row) => sameName(row.file.replaceAll("\\", "/"));
const sourcesOf = (row) => (row.made_from ?? "").split("|").map((part) =>
  sameName(part.trim().replaceAll("\\", "/"))).filter(Boolean);
/** The row that speaks for a file: its own one first, then the one of its pack. */
const rowFor = (rows, file) => rows.find((row) => nameOf(row) === sameName(file))
  ?? rows.find((row) => row.file.includes("*") && matches(row.file, file));

/** Every row a file goes back to, nearest first, and the sources that have no row. */
export function originsOf(row, rows) {
  const [found, lost] = [[], []];
  const queue = sourcesOf(row);
  while (queue.length) {
    const file = queue.shift();
    const next = rowFor(rows, file);
    if (!next) lost.push(file);
    else if (next !== row && !found.includes(next)) {
      found.push(next);
      queue.push(...sourcesOf(next));
    } else if (next === row) lost.push(`${file}, which leads back to itself`);
  }
  return { found, lost };
}

const EU = ("AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK")
  .split(" ");
const GROUPS = { EU, EEA: [...EU, "IS", "LI", "NO"] };
const regionNames = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
/** Two-letter country codes from text such as "EU, GB KR". Anything else is an error. */
export function countriesOf(text) {
  const words = text.toUpperCase().split(/[\s,;|]+/).filter(Boolean);
  const strange = words.find((word) => !GROUPS[word]
    && !(/^[A-Z]{2}$/.test(word) && word !== "UK" && regionNames.of(word)));
  if (strange) throw new Error(`"${strange}" is no country code such as DE, GB or KR, nor EU, EEA`);
  return new Set(words.flatMap((word) => GROUPS[word] ?? [word]));
}

/** Where the game is sold: "world", "world -EU -KR" or "DE AT CH". Gives a test for one country. */
export function marketOf(text) {
  const words = text.trim().split(/[\s,;]+/).filter(Boolean);
  const minus = words.filter((word) => word.startsWith("-")).map((word) => word.slice(1));
  const plus = words.filter((word) => !word.startsWith("-"));
  const world = plus.some((word) => word.toLowerCase() === "world");
  if (!plus.length || (world && plus.length > 1)) {
    throw new Error('sold-in needs "world", "world -KR" or country codes such as "DE AT CH"');
  }
  const [only, never] = [world ? null : countriesOf(plus.join(" ")), countriesOf(minus.join(" "))];
  return (country) => (world || only.has(country)) && !never.has(country);
}

/** The countries a row leaves out, or the reason why its cell says nothing. */
function leftOut(row) {
  const cell = (row.no_sale_in ?? "").trim();
  if (/^none$/i.test(cell)) return { countries: [] };
  if (!cell) {
    const open = !isOwn(row) || /^yes$/i.test(row.ai_used);
    return { countries: [], flaw: open && 'no_sale_in is empty: countries the license leaves out, '
      + 'or "none"' };
  }
  try {
    return { countries: [...countriesOf(cell)] };
  } catch (error) {
    return { countries: [], flaw: `no_sale_in: ${error.message}` };
  }
}

/** What the sources of a file and its regions forbid. `market` is null when nobody named it. */
export function originFlaws(row, rows, market, read = noFile) {
  const { found, lost } = originsOf(row, rows);
  const flaws = lost.map((file) => `made from ${file}: no row in the list`);
  for (const source of found) {
    const from = `made from ${source.file} (line ${source.line})`;
    const flaw = licenseFlaw(source, read, row.ok);
    if (flaw) flaws.push(`${from}: ${flaw}`);
    if (/^yes$/i.test(source.ai_used) && !/^yes$/i.test(row.ai_used)) {
      flaws.push(`${from}, which is AI-made, but ai_used is not yes`);
    }
  }
  for (const one of [row, ...found]) {
    const { countries, flaw } = leftOut(one);
    const from = one === row ? "" : `made from ${one.file} (line ${one.line}): `;
    if (flaw) flaws.push(from + flaw);
    const blocked = market ? countries.filter(market) : [];
    if (blocked.length) {
      flaws.push(`${from}may not be sold in ${blocked.join(" ")}, where the game is sold`);
    }
  }
  return flaws;
}

/** One fingerprint for a file, or for all files of a pack with their names. */
function printOf(row, files, hash) {
  if (!row.file.includes("*")) return hash(files[0]);
  return hashOf(files.toSorted().map((file) => `${file} ${hash(file)}`).join("\n"));
}

/** An approval holds for the exact file the person saw, and for the style of that day. */
export function approvalFlaws(row, files, { hash, styleVersion }) {
  if (!/^yes\b/i.test(row.ok)) return [];
  const flaws = [];
  const sealed = (row.sha256 ?? "").toLowerCase();
  if (!/^[0-9a-f]{12,64}$/.test(sealed)) {
    flaws.push("approved without a fingerprint: sha256 is empty or too short, see --seal");
  } else if (!printOf(row, files, hash).startsWith(sealed)) {
    flaws.push("changed after the approval: the person looks again, then ok and sha256 are new");
  }
  if (styleVersion === null || !files.some((file) => IN_STYLE.test(file))) return flaws;
  if (!row.style_version) flaws.push("approved without a style version, see --seal");
  else if (row.style_version !== styleVersion) {
    flaws.push(`outdated: approved under style ${row.style_version}, the style is ${styleVersion}`);
  }
  return flaws;
}

/** Parts that stay unchecked, each with the way to check it. */
function unchecked(rows, { hash, styleVersion, market }) {
  const open = [];
  const missing = NEWER.filter((name) => rows.length && !(name in rows[0]));
  if (missing.length) {
    open.push(`the list is older and lacks ${missing.join(", ")}: add the columns, or use --seal`);
  }
  if (hash && styleVersion === null) {
    open.push("style version not compared: name the style sheet with --style");
  }
  if (!market && rows.some((row) => leftOut(row).countries.length)) {
    open.push("a license leaves countries out, but nobody wrote where the game is sold: "
      + "see --sold-in");
  }
  return open;
}

/**
 * `hash` gives the fingerprint of a file, `styleVersion` the style of today, `market` tells where
 * the game is sold. What is not given is named as unchecked, except the hash in a bare comparison.
 */
export function compare(rows, files, { exists = () => true, hash = null, styleVersion = null,
  market = null, read = noFile } = {}) {
  const [failures, notes, flawed] = [[], [], new Set()];
  const seen = new Map();
  const present = new Set(files.map(sameName)); // Windows cannot open a name spelled another way
  const owned = Map.groupBy(files, (file) => rowFor(rows, file));
  const sources = new Set(rows.flatMap(sourcesOf));
  const used = [];
  for (const row of rows) {
    const name = nameOf(row);
    const block = (message) => {
      failures.push({ file: row.file || "licenses.csv", line: row.line, message });
      flawed.add(row);
    };
    if (!OTHER.test(name) && !name.includes("*") && !present.has(name) && !exists(name)) {
      if (!sources.has(name)) {
        notes.push(`line ${row.line}: ${row.file} no longer exists, `
          + "the credits would still name it");
      } else used.push(row);
      continue;
    }
    used.push(row);
    flawsOf(row, read).forEach(block);
    if ("no_sale_in" in row) originFlaws(row, rows, market, read).forEach(block);
    const own = owned.get(row) ?? [];
    if (hash && "sha256" in row && own.length) {
      approvalFlaws(row, own, { hash, styleVersion }).forEach(block);
    }
    if (seen.has(name)) block(`stands twice, also in line ${seen.get(name)}`);
    seen.set(name, row.line);
    if (!/^(yes|no)$/i.test(row.ai_input_allowed)) {
      notes.push(`line ${row.line}: ai_input_allowed is open, so treat ${row.file} as no`);
    }
  }
  for (const file of owned.get(undefined) ?? []) {
    failures.push({ file, message: "has no row in the license list" });
  }
  const passed = files.filter((file) => {
    const row = rowFor(rows, file);
    return row && !flawed.has(row);
  }).length;
  for (const part of ["code", "text", "marketing"]) {
    if (!rows.some(({ file }) => file.startsWith(`${part}:`))) {
      notes.push(`no row "${part}:", so the AI notice says nothing about it`);
    }
  }
  return { passed, total: files.length, failures, notes: [...licenseNotes(used, read), ...notes],
    notRun: unchecked(rows, { hash, styleVersion, market }) };
}

/** Fills the empty fingerprints of approved rows and adds missing columns. Nothing else changes. */
export function seal(text, files, { hash, styleVersion }) {
  const table = parseCsv(text);
  const added = NEWER.filter((name) => !table.names.includes(name));
  table.names.push(...added);
  const done = [];
  for (const row of table.rows) {
    // A row with too few or too many cells stays as it is: the check names it.
    if (row.cells.length !== table.names.length - added.length) continue;
    row.cells.push(...added.map(() => ""));
  }
  const rows = rowsFrom(table);
  rows.forEach((row, i) => {
    const own = files.filter((file) => rowFor(rows, file) === row);
    if (!/^yes\b/i.test(row.ok) || !own.length || row.width !== row.wanted) return;
    const fill = (name, value) => {
      if (row[name] || value === null) return false;
      table.rows[i].cells[table.names.indexOf(name)] = value;
      return true;
    };
    // The style version belongs to the same look at the file as the fingerprint.
    const print = printOf(row, own, hash);
    const fresh = fill("sha256", print);
    if (!fresh && !print.startsWith(row.sha256.toLowerCase())) return;
    const dated = own.some((file) => IN_STYLE.test(file)) && fill("style_version", styleVersion);
    if (fresh || dated) done.push(row.file);
  });
  return { text: csvText(table), done, added };
}

export function creditsOf(rows) {
  const groups = Map.groupBy(rows.filter(({ source, file }) => !/^own\b/i.test(source)
    && !OTHER.test(file)), ({ author, source, license, url }) =>
    `${source} by ${author}\n  License: ${license}${/^http/i.test(url) ? `\n  ${url}` : ""}`);
  return `${[...groups].map(([head, list]) => {
    const changed = [...new Set(list.map(({ changes }) => changes).filter(Boolean))];
    return `${head}${changed.length ? `\n  Changes: ${changed.join("; ")}` : ""}`;
  }).join("\n\n")}\n`;
}

const KINDS = [["Pictures", /\.(png|jpe?g|webp|gif|svg|tga|psd|exr)$/i],
  ["Sound and music", /\.(wav|ogg|mp3|flac|opus|m4a)$/i],
  ["3D models", /\.(glb|gltf|fbx|obj|blend)$/i],
  ["Code", /^code:/], ["Text", /^text:/], ["Marketing", /^marketing:/], ["Other", /./]];

export function noticeOf(rows) {
  const made = Map.groupBy(rows.filter(({ ai_used: used }) => /^yes$/i.test(used)), ({ file }) =>
    KINDS.find(([, pattern]) => pattern.test(file))[0]);
  const lines = [...made].map(([kind, list]) => `- ${kind} (${list.length}): `
    + `${[...new Set(list.map(({ ai_tool: tool }) => tool))].join(", ")}. Edited by hand: `
    + `${list.filter(({ changes }) => changes).length} of ${list.length}.`);
  return [`Draft of the AI notice, from the license list. Read it before you use it.`,
    lines.length ? "Made with the help of generative AI:" : "The list names no AI-made content.",
    ...lines, ""].join("\n");
}

/** The line that says where the game is sold: from the flag, or from sold-in.txt at the list. */
function marketFrom(flag, list) {
  const file = join(dirname(list), "sold-in.txt");
  const text = flag ?? (existsSync(file) ? readText(file).split("\n")[0] : "");
  return text.trim() ? marketOf(text) : null;
}

/** The text of a license file: null when it is missing, "" when it is no plain text. */
function licenseText(file) {
  if (!existsSync(file)) return null;
  return /\.(txt|md|html?)$/i.test(file) ? readText(file) : "";
}

function styleVersionOf(file) {
  if (!file) return null;
  const { version } = loadStyle(file);
  if (version === undefined || version === "") throw new Error(`${file} has no "version"`);
  return String(version);
}

function main(args) {
  const { values, flags } = parseArguments(args, { withValue: ["files", "root", "credits",
    "ai-notice", "out", "style", "sold-in"], plain: ["force", "seal"] });
  if (values.length !== 1 || !flags.files) {
    throw new Error("usage: node license-check.mjs <licenses.csv> --files <folder>"
      + ' [--style <style.json>] [--sold-in "world -KR"] [--root <project>] [--seal]'
      + " [--credits <file>] [--ai-notice <file>] [--force] [--out <folder>]");
  }
  const out = flags.out?.[0] ?? "checks/licenses";
  clearResult(out);
  const [list] = values;
  const root = flags.root?.[0] ?? ".";
  const found = [...new Set(flags.files.flatMap((folder) => filesBelow(folder).map((file) =>
    relative(root, join(folder, file)).replaceAll("\\", "/"))))];
  const files = found.filter((file) => !NO_ASSET.test(file));
  const context = { hash: (file) => hashOf(readFileSync(join(root, file))),
    styleVersion: styleVersionOf(flags.style?.[0]), market: marketFrom(flags["sold-in"]?.[0], list),
    exists: (name) => existsSync(join(root, name)),
    read: (name) => licenseText(join(root, name)) };
  const sealed = flags.seal ? seal(readText(list), files, context) : null;
  if (sealed?.done.length || sealed?.added.length) writeFileSync(list, sealed.text);
  const rows = readCsv(readText(list));
  const result = compare(rows, files, context);
  const left = found.filter((file) => NO_ASSET.test(file));
  if (left.length) {
    result.notes.push(`${left.length} data or text file(s) taken for no asset, such as ${left[0]}`);
  }
  if (sealed) {
    result.notes.unshift(`sealed ${sealed.done.length} approved row(s)${sealed.done.length
      ? `: ${sealed.done.join(", ")}` : ""}`);
  }
  const code = report({ what: "license list", tool: "license-check", ...result }, out);
  const texts = [["credits", creditsOf], ["ai-notice", noticeOf]].filter(([name]) => flags[name]);
  if (texts.length && verdictOf(result) !== "PASS") {
    console.log("credits and AI notice not written: the list is not complete");
    return code;
  }
  for (const [name, make] of texts) writeNew(flags[name][0], make(rows), flags.force);
  return code;
}

startIf(import.meta.url, "license list", main);
