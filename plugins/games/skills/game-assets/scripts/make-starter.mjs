// Makes a first set of pictures and sounds that fits a style sheet: icons, two figures, a ground
// tile, 16 joining tiles, a background or a texture, effect shapes, short sounds, a wind bed and a
// music loop. Everything is drawn and calculated by this script; no picture or sound model is used.
// Good for a prototype and as a yardstick for later files, not for the look of a finished game.
//
// Start:  node make-starter.mjs <style.json> [--seed 1] [--only <name> ...] [--dry]
//           [--recipes <recipes.json>] [--list <licenses.csv>] [--force] [--out <folder>]
// Needs:  Node 22 or later, no packages, no network. Recipes: references/first-set.md.
//         --only     makes only these names, such as coin, hit or grass; --dry only lists the files
//         --recipes  adds own pixel maps and sounds to the set
//         --list     adds a license row for every new file; "ok" stays empty for the person
// Writes: the files into the folder of the style sheet. Never over an existing file without
//         --force, never over an approved one. Then it measures them: check-result.json and
//         check.log go into --out (default: checks/starter).
//         Exit 0 made and within the style, 1 a file breaks the style, 2 a part was not made.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import { COLUMNS, NEWER, csvText, parseCsv } from "./csv.mjs";
import { earthTexture, effect, effectNames, grassTile, hills, joiningTiles, paintedTexture,
  paletteTexture, stoneTile } from "./grounds.mjs";
import { NUMBERS, padded } from "./joins.mjs";
import { MAPS, drawMap, paletteOf, rowsOf } from "./pixel-maps.mjs";
import { clearResult, matches, parseArguments, readText, report, sameName, startIf }
  from "./shared.mjs";
import { SHAPES, drawShape } from "./shapes.mjs";
import { inspect, loadStyle } from "./style.mjs";
import { RECIPES, VERSIONS, effectSound, finish, musicLoop, windBed } from "./synth.mjs";
import { encodePng } from "./write.mjs";

const SET = "set"; // the name of the joining tiles before their number
const upTo = (value, step) => Math.ceil(value / step) * step;
const sizeOf = (group, ...wanted) => group.sizes?.[0]
  ?? [wanted[0], wanted.at(-1)].map((side) => upTo(side, group.multipleOf ?? 1));

// Each maker gets a group of the style and gives [name, function that draws], one per file.
function things(group, { colorOf, recipes, missing }) {
  const outline = group.outline ?? { width: 0, color: "#16130f" };
  const maps = Object.entries(recipes.pictures ?? {});
  if (!group.pixelSize) {
    for (const [name] of maps) missing.push(`${name}: pixel maps need a group with "pixelSize"`);
  }
  const own = (name, map) => [name, () => {
    const rows = rowsOf(map, name);
    const wide = Math.max(rows.length, rows[0].length) + 2 * outline.width;
    return drawMap(rows, sizeOf(group, Math.max(16, wide)), colorOf,
      { line: outline.width, lineColor: outline.color });
  }];
  const extra = group.pixelSize ? maps.map(([name, map]) => own(name, map)) : [];
  const size = sizeOf(group, group.pixelSize ? 16 : 128);
  if (group.pixelSize && Math.min(...size) < 24) {
    return [...Object.entries(MAPS).map(([name, map]) => own(name, map)), ...extra];
  }
  if (group.pixelSize) missing.push("hero, slime: drawn only for cells of 16 to 23 pixels");
  return [...Object.entries(SHAPES).map(([name, parts]) => [name, () => drawShape(parts, size,
    (role) => colorOf(role === "k" ? outline.color : role), { line: outline.width,
      soft: group.alpha !== "hard", mix: group.colors !== "exact" })]), ...extra];
}
function tiles(group, { colorOf, seed }) {
  const [size] = sizeOf(group, 16);
  return [["grass", () => grassTile(size, colorOf, seed)],
    ["stone", () => stoneTile(size, colorOf, seed)]];
}
function joining(group, { colorOf, seed }) {
  const [size] = sizeOf(group, 16);
  let made = null;
  return NUMBERS[group.joins].map((number, n) => [`${SET}_${padded(number, group.joins)}`, () => {
    made ??= joiningTiles(group.joins, size, colorOf, seed);
    return made[n];
  }]);
}
function texture(group, { colorOf, seed }) {
  const [size] = sizeOf(group, 512);
  return /basecolor|albedo/i.test(group.match)
    ? [["earth", () => earthTexture(size, colorOf, seed)]]
    : [["grass", () => paintedTexture(size, colorOf, seed)]];
}
const effects = (group, { colorOf }) => effectNames.map((name) =>
  [name, () => effect(name, sizeOf(group, 128)[0], colorOf)]);
const background = (group, { colorOf, seed }) =>
  [["hills", () => hills(...sizeOf(group, 320, 180), colorOf, seed)]];
const paletteFile = (group, { palette }) =>
  [["palette", () => paletteTexture(...sizeOf(group, 128), palette)]];

// The words in a group's pattern say what belongs there; the first line that fits wins.
const PICTURES = [[/palette/i, paletteFile], [/background|sky|parallax/i, background],
  [/effect|fx|particle/i, effects], [/sprite|icon|item|prop|figure|character|enem/i, things]];
function pictureMaker(group) {
  if (group.joins) return joining;
  const byName = PICTURES.find(([words]) => words.test(group.match))?.[1];
  if (byName) return byName;
  if (group.tiles) return group.pixelSize ? tiles : texture;
  return null;
}

const levelOf = (group) => ({ maxPeak: group.maxPeak ?? -1, ...(group.loudness
  ? { measure: "integrated", target: group.loudness.target }
  : { measure: "loudest", target: group.loudest?.target ?? -18 }) });
function shortSounds(group, { chip, seed, recipes }) {
  const all = { ...RECIPES[chip ? "chip" : "soft"], ...recipes.sounds };
  return Object.entries(all).flatMap(([name, voices]) => {
    const count = VERSIONS[name] ?? 1;
    return Array.from({ length: count }, (_, n) => [count > 1 ? `${name}_${n + 1}` : name,
      () => finish(effectSound(name, voices, seed * 100 + n), levelOf(group))]);
  });
}
const SOUNDS = [[/music|theme/i, (group, { chip, seed }) =>
  [["loop", () => finish(musicLoop(group.channels ?? 2, chip, seed), levelOf(group))]]],
[/ambien|atmo/i, (group, { seed }) =>
  [["wind", () => finish(windBed(group.channels ?? 1, seed), levelOf(group))]]],
[/sfx|sound|effect|ui/i, shortSounds]];
const soundMaker = (group) => SOUNDS.find(([words]) => words.test(group.match))?.[1];

/** A file name that fits the pattern of a group: the last star takes the name. */
export function placeFor(pattern, name, ending) {
  const parts = pattern.split("/");
  const last = parts.pop();
  const folders = parts.map((part) => (part === "**" ? name : part.replaceAll("*", name)));
  const file = last === "**" || last === "*" ? `${name}.${ending}`
    : last.replace(/\*+/, name).replaceAll("*", "");
  return [...folders, file].join("/");
}

/** Everything the set would hold: files with the function that makes them, and what is missing. */
export function planOf(style, { seed, recipes = {}, only = [] }) {
  const colorOf = paletteOf(style.palette);
  const missing = [];
  const context = { seed, recipes, missing, palette: style.palette, colorOf,
    chip: style.pictures.some(({ pixelSize }) => pixelSize) };
  const files = [];
  for (const [kind, makerOf, ending] of [["pictures", pictureMaker, "png"],
    ["sounds", soundMaker, "wav"]]) {
    for (const group of style[kind]) {
      const maker = makerOf(group);
      if (!maker) missing.push(`${group.match}: no recipe for this kind of file`);
      for (const [name, make] of maker?.(group, context) ?? []) {
        const file = placeFor(group.match, name, ending);
        if (style[kind].find(({ match }) => matches(match, file)) === group) {
          files.push({ file, name, kind, make });
        } else missing.push(`${file}: another group of the style takes this name`);
      }
    }
  }
  const wanted = (name) => !only.length || only.some((word) =>
    name === word || name.replace(/_\d+$/, "") === word);
  const unknown = only.filter((word) => !files.some(({ name }) =>
    name === word || name.replace(/_\d+$/, "") === word));
  return { files: files.filter(({ name }) => wanted(name)), far: colorOf.far,
    missing: only.length ? unknown.map((word) => `${word}: no such thing in the set`) : missing };
}

/** Stops before the first byte is written when a file is in the way. */
function refuseToReplace(style, files, force) {
  const approved = new Set(style.approved.map(sameName));
  const held = files.filter(({ file }) => approved.has(file)
    && existsSync(join(style.root, file)));
  if (held.length) throw new Error(`${held[0].file} is approved and stays, use --only for others`);
  const there = files.filter(({ file }) => existsSync(join(style.root, file)));
  if (!there.length || force) return;
  throw new Error(`${there.length} file(s) exist already, such as ${there[0].file}: `
    + "use --only for the others or --force to replace them");
}

// The maps and formulas were written with an AI model and are free: see FREE-FILES.md.
const ROW = { source: "first set of the game-assets skill, drawn by make-starter.mjs",
  author: "Robert Walter (Double Sniff)", license: "CC0-1.0",
  url: "https://github.com/Robertwlt03/double-sniff-claude-skills", ai_used: "yes",
  ai_tool: "maps and formulas written with Claude, no picture or sound model",
  ai_input_allowed: "yes", no_sale_in: "none" };
function addRows(list, files, root) {
  const start = { separator: ",", names: [...COLUMNS, ...NEWER], rows: [] };
  const table = existsSync(list) ? parseCsv(readText(list)) : start;
  const column = table.names.indexOf("file");
  const known = new Set(table.rows.map(({ cells }) => sameName(cells[column])));
  const today = new Date().toLocaleDateString("sv");
  const fresh = files.map(({ file }) => relative(".", join(root, file)).replaceAll("\\", "/"))
    .filter((file) => !known.has(file));
  for (const file of fresh) {
    const row = { ...ROW, file, checked_on: today };
    table.rows.push({ cells: table.names.map((name) => row[name] ?? "") });
  }
  mkdirSync(dirname(list), { recursive: true });
  writeFileSync(list, csvText(table));
  return fresh.length;
}

function main(args) {
  const { values, flags } = parseArguments(args, {
    withValue: ["seed", "only", "recipes", "list", "out"], plain: ["force", "dry"] });
  const seed = Number(flags.seed?.[0] ?? 1);
  if (values.length !== 1 || !Number.isInteger(seed) || seed < 0) {
    throw new Error("usage: node make-starter.mjs <style.json> [--seed 1] [--only <name>] [--dry]"
      + " [--recipes <file>] [--list <licenses.csv>] [--force] [--out <folder>]");
  }
  const style = loadStyle(values[0]);
  const recipes = flags.recipes ? JSON.parse(readText(flags.recipes[0])) : {};
  const { files, missing, far } = planOf(style, { seed, recipes, only: flags.only });
  if (flags.dry) {
    console.log([...files.map(({ file }) => file), ...missing.map((part) => `not made: ${part}`)]
      .join("\n"));
    return 0;
  }
  if (!files.length) throw new Error(missing.join("\n") || "the style has no group to fill");
  refuseToReplace(style, files, flags.force);
  const out = flags.out?.[0] ?? "checks/starter";
  clearResult(out);
  const ready = files.map(({ file, kind, make }) =>
    [join(style.root, file), kind === "pictures" ? encodePng(make()) : make()]);
  for (const [file, bytes] of ready) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
  const notes = [...Map.groupBy(files, ({ file }) => dirname(file))].map(([folder, list]) =>
    `made in ${folder}: ${list.map(({ name }) => name).join(", ")}`);
  if (far.size) {
    notes.push(`colors without a near one in the palette: ${[...far].map(([from, to]) =>
      `${from} became ${to}`).join(", ")}`);
  }
  if (flags.list) notes.push(`${addRows(flags.list[0], files, style.root)} license row(s) added`);
  notes.push("drawn by a script, for a prototype; nobody has looked at it or heard it yet");
  const names = new Set(files.map(({ file }) => file));
  const checked = inspect(style, names);
  const failures = checked.failures.filter(({ file }) => names.has(file));
  return report({ what: "first set", tool: "make-starter", total: files.length, failures, notes,
    passed: checked.entries.filter(({ wrong }) => !wrong.length).length, notRun: missing }, out);
}

startIf(import.meta.url, "first set", main);
