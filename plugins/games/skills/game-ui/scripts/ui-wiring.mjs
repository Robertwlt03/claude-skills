#!/usr/bin/env node
// Finds interface parts that nothing is connected to: names the code looks up that no file has,
// labels with a placeholder nobody writes to, and hidden panels nobody opens. It reads files and
// runs nothing, so every result is a lead: look at the line before you change anything.
//
// Start:  node ui-wiring.mjs <project folder> [--out <folder>]
// Needs:  Node 22 or later. Roblox: a project in files (Rojo), with the interface in
//         *.project.json, *.model.json, *.rbxmx or code. Browser: HTML with JavaScript.
//         An interface that only exists in Studio (.rbxl, .rbxm) cannot be read: save the
//         ScreenGui as .rbxmx first. Godot, Unity and Unreal are not covered.
// Writes: nothing, or check-result.json and ui-wiring.log into --out.
// Exit:   0 everything is connected, 1 leads, 2 wrong call, nothing to read, or names made at run
//         time, about which it cannot tell.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join, relative, resolve, sep } from "node:path";
import { clear, exitOf, isStarted, report } from "./result.mjs";

const TOOL = "ui-wiring";
const SKIPPED = new Set(
  "node_modules dist build out coverage Packages ServerPackages DevPackages checks".split(" "),
);
const TEST = /\.(?:test|spec)\.\w+$/;

function filesIn(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.name.startsWith(".") || SKIPPED.has(entry.name)) return [];
    if (entry.isDirectory()) return filesIn(path);
    return entry.isFile() && !TEST.test(entry.name) ? [path] : [];
  });
}

// Reading code ------------------------------------------------------------------------------------

const blank = (text) => text.replace(/[^\n]/g, " ");
const QUOTED = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|` + "`(?:\\\\.|[^`\\\\])*`";
const COMMENTS = {
  luau: String.raw`--\[(=*)\[[^]*?\]\1\]|--[^\n]*`,
  js: String.raw`\/\*[^]*?\*\/|\/\/[^\n]*`,
};
const isQuoted = (text) => /^["'`]/.test(text);

function withoutComments(text, language) {
  const pattern = new RegExp(`${COMMENTS[language]}|${QUOTED}`, "g");
  return text.replace(pattern, (found) => (isQuoted(found) ? found : blank(found)));
}

const withoutStrings = (code) => code.replace(new RegExp(QUOTED, "g"), blank);
// Long patterns are written in pieces, one thing per line.
const inParts = (flags, ...parts) => new RegExp(parts.join(""), flags);
const anyOf = (...lists) => new RegExp(`^(?:${lists.join(" ").replaceAll(" ", "|")})$`);
const lineAt = (text, index) => text.slice(0, index).split("\n").length;
const escaped = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A name as it stands in the code, or the fixed beginning of one that is put together at run time,
// such as "Slot" .. i. In a selector, OPEN stands for the piece that is not known.
const OPEN = "\u0000";
function nameFrom(expression) {
  const template = expression.match(/^`((?:\\.|[^`\\])*)`/);
  if (template) {
    const selector = template[1].replace(/\$?\{[^}]*}/g, OPEN);
    return selector.includes(OPEN)
      ? { prefix: selector.slice(0, selector.indexOf(OPEN)), selector }
      : { name: selector };
  }
  const whole = expression.match(/^(["'])((?:\\.|(?!\1).)*)\1\s*(?:$|[,;)}\]]|--|::)/);
  if (whole) return { name: whole[2] };
  const start = expression.match(/^(["'])((?:(?!\1).)*)\1/)?.[2] ?? "";
  return { prefix: start, selector: start + OPEN };
}

// Roblox ------------------------------------------------------------------------------------------

const GUI_CLASS = anyOf(
  "ScreenGui SurfaceGui BillboardGui Frame ScrollingFrame CanvasGroup ViewportFrame",
  "TextLabel TextButton TextBox ImageLabel ImageButton",
);
const IN_GUI = /(?:^|\/)StarterGui\//i;
const ENGINE_NAMES = ["PlayerGui", "TouchGui", "TouchControlFrame", "JumpButton"];
const PLACEHOLDER = inParts(
  "i",
  String.raw`^(?:[-\s.\u2026\u2013]*|\D{0,2}\d[\d.,:/\s%]*\D{0,2}|`,
  "label|text|textlabel|placeholder|todo|tbd|x+|lorem.*)$",
);

function robloxPart(name, type, properties, place) {
  const text = properties.Text ?? "Label";
  return {
    ...place,
    names: [name],
    shown: name,
    gui: GUI_CLASS.test(type),
    label: type === "TextLabel" && typeof text === "string" && PLACEHOLDER.test(text.trim()),
    hidden: properties.Visible === false || (/Gui$/.test(type) && properties.Enabled === false),
  };
}

const isObject = (value) => value !== null && typeof value === "object";
// A property in a project file is either the value or { Bool: value }.
const plain = (value) => (isObject(value) ? Object.values(value)[0] : value);

const nameIn = (child) => child.name ?? child.Name ?? child.className ?? child.ClassName;

function partsOfJson(name, node, place) {
  if (!isObject(node)) return [];
  const entries = Object.entries(node.$properties ?? node.properties ?? node.Properties ?? {});
  const properties = Object.fromEntries(entries.map(([key, value]) => [key, plain(value)]));
  const type = node.$className ?? node.className ?? node.ClassName ?? "";
  const list = node.children ?? node.Children ?? [];
  const inTree = Object.entries(node).filter(([key]) => !key.startsWith("$"));
  const children = Array.isArray(node.children ?? node.Children)
    ? list.filter(isObject).map((child) => [nameIn(child), child])
    : place.tree ? inTree : [];
  const at = lineAt(place.text, Math.max(0, place.text.indexOf(`"${name}"`)));
  return [
    robloxPart(name, type, properties, { file: place.file, line: at }),
    ...children.flatMap(([key, child]) => partsOfJson(key, child, place)),
  ];
}

function partsOfXml({ text, file }) {
  const pattern = /<Item class="(\w+)"[^>]*>\s*<Properties>([^]*?)<\/Properties>/g;
  return [...text.matchAll(pattern)].map((found) => {
    const value = (type, name) =>
      found[2].match(new RegExp(`<${type} name="${name}">([^<]*)</${type}>`))?.[1];
    const isOff = (name) => (value("bool", name) === "false" ? false : undefined);
    const properties = {
      Text: value("string", "Text"),
      Visible: isOff("Visible"),
      Enabled: isOff("Enabled"),
    };
    const place = { file, line: lineAt(text, found.index) };
    return robloxPart(value("string", "Name") ?? found[1], found[1], properties, place);
  });
}

function readJson({ file, text }) {
  let json = null;
  try {
    json = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {} // named below, as a file that holds something else
  if (isObject(json)) return json;
  throw new Error(`${file} cannot be read: it holds no JSON object`);
}

function partsOfRoblox(file) {
  if (/\.rbx[ml]x$/i.test(file.path)) return partsOfXml(file);
  const isTree = /\.project\.json$/i.test(file.path);
  if (!isTree && !/(?:\.model|\.meta)\.json$/i.test(file.path)) return [];
  const json = readJson(file);
  const own = basename(file.path).replace(/\.(?:model|meta)\.json$/i, "");
  const folder = file.path.split(sep).at(-2);
  const name = isTree ? json.name : own === "init" ? folder : own;
  return partsOfJson(name, isTree ? (json.tree ?? {}) : json, { ...file, tree: isTree });
}

const nameOfFile = (path) =>
  basename(path).replace(/\.(?:client|server|model|meta|project)?\.?\w+$/i, "");

const STATEMENT = inParts(
  "g",
  String.raw`(?:\bfor\s+([^\n]*?)\s+in|\b([\w]+)(?:\s*:\s*[\w.?]+)?\s*=(?!=))\s*`,
  String.raw`([^\n]+(?:\n\s*[:.][^\n]+)*)`,
);

// The variables that hold a part of the interface: what comes out of PlayerGui, and what comes out
// of such a variable. A parameter of a function is not followed.
function interfaceVariables(code, startsInside) {
  const known = new Set(["PlayerGui", "StarterGui", ...(startsInside ? ["script"] : [])]);
  for (const [, looped, name, value] of code.matchAll(STATEMENT)) {
    const words = value.match(/[A-Za-z_]\w*/g) ?? [];
    if (words.some((word) => known.has(word))) {
      for (const one of (looped ?? name).match(/\w+/g) ?? []) known.add(one);
    }
  }
  known.delete("_");
  return known;
}

const ROBLOX_LOOKUP = /[:.](?:WaitForChild|FindFirstChild)\s*\(\s*([^\n]*)/g;

function robloxLookups({ code, file, startsInside }) {
  const known = interfaceVariables(code, startsInside);
  const lookups = [];
  let left = 0;
  for (const found of code.matchAll(ROBLOX_LOOKUP)) {
    const before = code.slice(0, found.index).match(/[^\n]*(?:\n\s*[:.][^\n]*)*(?:\n\s*)?$/)[0];
    const name = nameFrom(found[1]);
    const words = [name.name, ...(before.match(/[A-Za-z_]\w*/g) ?? [])];
    const inInterface = words.some((word) => known.has(word));
    if (inInterface) {
      lookups.push({ ...name, file, line: lineAt(code, found.index) });
    } else left += 1;
  }
  return { lookups, left };
}

const ROBLOX_NAME = /\bName\b["'\]]*\s*=(?!=)\s*([^\n]+)/g;
const robloxMade = ({ code }) =>
  [...code.matchAll(ROBLOX_NAME)].map(([, value]) => nameFrom(value));

// Browser -----------------------------------------------------------------------------------------

const TAG = inParts(
  "gi",
  String.raw`<([a-z][\w-]*)`,
  String.raw`((?:\s+[^\s=>"'/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)`,
  String.raw`\s*\/?>([^<]*)(<\/)?`,
);
const ATTRIBUTE = /([^\s=>"'/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
const HIDING = new Set(["hidden", "is-hidden", "d-none", "invisible"]);
const LINE_TAGS = /^(?:span|p|output|strong|b|em|td|label|h[1-6])$/i;

const isHidden = (tag, has, classes) =>
  (has.hidden !== undefined && has.hidden !== "until-found") ||
  (/^dialog$/i.test(tag) && has.open === undefined) ||
  has.popover !== undefined ||
  /display:\s*none|visibility:\s*hidden/i.test(has.style ?? "") ||
  classes.some((name) => HIDING.has(name));

function pagePart(found, text, file) {
  const [, tag, attributes, content, closes] = found;
  const has = {};
  for (const [, key, a, b, c] of attributes.matchAll(ATTRIBUTE)) has[key] = a ?? b ?? c ?? "";
  const classes = (has.class ?? "").split(/\s+/).filter(Boolean);
  const names = classes.filter((name) => !HIDING.has(name)).map((name) => `.${name}`);
  if (has.id) names.unshift(`#${has.id}`);
  const words = content.trim();
  return {
    file,
    line: lineAt(text, found.index),
    names,
    shown: names[0] ?? `<${tag}>`,
    gui: true,
    label:
      Boolean(closes && has.id) &&
      PLACEHOLDER.test(words) &&
      (words !== "" || LINE_TAGS.test(tag)),
    // A hidden drawing is a store of icons, no panel.
    hidden: !/^svg$/i.test(tag) && isHidden(tag, has, classes),
    opens: [has.popovertarget, has.commandfor].filter(Boolean).map((name) => `#${name}`),
    code: Object.keys(has).filter((key) => /^on\w/.test(key)).map((key) => has[key]),
  };
}

// The scripts inside a page are code, the rest is markup. Both keep their line numbers.
function splitPage(text) {
  const clean = text.replace(/<!--[^]*?-->/g, blank);
  const script = /(<script\b[^>]*>)([^]*?)(<\/script>)/gi;
  const markup = clean
    .replace(script, (_, open, code, end) => open + blank(code) + end)
    .replace(/<style\b[^>]*>[^]*?<\/style>/gi, blank);
  let at = 0;
  let code = "";
  for (const found of clean.matchAll(script)) {
    const start = found.index + found[1].length;
    code += blank(clean.slice(at, start)) + found[2];
    at = start + found[2].length;
  }
  return { markup, code };
}

// A short name for a lookup, such as const $ = (q, root = document) => root.querySelector(q).
const HELPER = inParts(
  "g",
  String.raw`(?<![\w$])([\w$]+)\s*(?:=\s*)?`,
  String.raw`\(?\s*(\w+)\s*(?::\s*\w+\s*)?(?:,\s*\w+\s*=\s*document\s*)?\)?\s*`,
  String.raw`(?:=>|\{\s*return)\s*(?:\[\.\.\.)?\w+\s*\.\s*`,
  String.raw`(getElementById|querySelector)(?:All)?\(\s*\2\s*\)`,
);

const byId = ({ name, prefix }) =>
  name === undefined ? [{ prefix: `#${prefix}` }] : [{ name: `#${name}` }];

// Attributes are left out: [data-tab="bag"] is no name this check can follow.
function bySelector({ name, selector }) {
  const text = (name ?? selector).replace(/\[[^\]]*(?:]|$)/g, "");
  if (text.startsWith(OPEN)) return [{ prefix: "" }];
  return (text.match(/[#.][\w\u0000-]+/g) ?? []).map((part) =>
    part.includes(OPEN) ? { prefix: part.slice(0, part.indexOf(OPEN)) } : { name: part },
  );
}

// Writes the long name wherever a short one is called, so that the rest knows only one.
function withLongNames(code) {
  return [...code.matchAll(HELPER)].reduce((text, [whole, short, , long]) => {
    const calls = new RegExp(`(?<![\\w$.])${escaped(short)}\\(`, "g");
    return text.replace(whole, blank(whole)).replace(calls, `${long}(`);
  }, code);
}

function pageLookups({ code, file }) {
  const find = (names, read) =>
    [...code.matchAll(new RegExp(`(?<![\\w$])${names}\\(\\s*([^\\n]*)`, "g"))].flatMap((found) =>
      read(nameFrom(found[1])).map((one) => ({ ...one, file, line: lineAt(code, found.index) })),
    );
  const lookups = [...find("getElementById", byId), ...find("querySelector(?:All)?", bySelector)];
  return { lookups, left: 0 };
}

const PAGE_NAME = /\b(id|class|className)\b["']?\s*(?:=(?!=)|:|,)\s*\{?(["'`][^\n]*)/g;
const PAGE_CLASS = /classList\s*\.\s*(?:add|toggle|replace)\(([^)]*)\)/g;

// Only the quoted name itself, without what follows it on the line, except for a + that goes on.
const pieceOf = (value) => value.replace(/^(["'`])([^"'`]*)\1(?!\s*\+).*/, "$1$2$1");

function pageMade({ code }) {
  const set = [...code.matchAll(PAGE_NAME)].flatMap(([, key, value]) => {
    const inner = value.slice(1).match(/^[^"'`]*/)[0];
    // Inside a template, id="slot-${n}" stands between plain quotes.
    const made = nameFrom(inner.includes("${") ? `\`${inner}\`` : pieceOf(value));
    if (key === "id") return byId(made);
    return (made.name ?? made.prefix).split(/\s+/).map((name) => ({ name: `.${name}` }));
  });
  const added = [...code.matchAll(PAGE_CLASS)].flatMap(([, list]) =>
    [...list.matchAll(/["'`]([\w-]+)["'`]/g)].map(([, name]) => ({ name: `.${name}` })),
  );
  return [...set, ...added];
}

// What the code does to a part --------------------------------------------------------------------

const ACTIONS = {
  luau: {
    write: String.raw`\.Text\s*(?:\.\.)?=(?!=)`,
    open: String.raw`\.(?:Visible|Enabled)\s*=(?!=|\s*false\b)`,
    close: String.raw`\.(?:Visible|Enabled)\s*=\s*false\b`,
  },
  js: {
    write:
      String.raw`\.(?:(?:textContent|innerText|innerHTML|nodeValue|value)\s*\+?=(?!=)|` +
      String.raw`(?:append|replaceChildren|insertAdjacent\w+|text|html)\()`,
    open:
      String.raw`\.(?:(?:show|showModal|showPopover|togglePopover)\(|hidden\s*=(?!=|\s*true\b)|` +
      String.raw`(?:toggle|remove)Attribute\(\s*["']hidden|` +
      String.raw`setAttribute\(\s*["']open|open\s*=(?!=)|` +
      String.raw`classList\.(?:remove|toggle|replace)\(|className\s*=(?!=)|` +
      String.raw`style\.(?:display|visibility|opacity)\s*=(?!=|\s*["'](?:none|hidden|0)["']))`,
    close: String.raw`\.(?:close\(|hidePopover\(|hidden\s*=\s*true\b)`,
  },
};
const LOOKUP_END = inParts(
  "",
  String.raw`(?:WaitForChild|FindFirstChild\w*|getElementById|querySelector(?:All)?|closest|`,
  String.raw`matches|Instance\.new|\bName["'\]]*\s*=|\bid\s*=)\s*\(?\s*$`,
);

// How the code calls a part: by its name, in a lookup, or by a variable that holds the lookup.
function waysTo(name, code) {
  const word = escaped(name.replace(/^[#.]/, ""));
  const quoted = String.raw`["'\x60][^"'\x60\n]*(?<![\w-])${word}["'\x60]`;
  const binding = new RegExp(
    String.raw`([A-Za-z_$][\w$]*)(?:\s*:\s*[\w.?|]+)?\s*[=:]\s*[^\n,;{}]*` +
      String.raw`\(\s*${quoted}\s*[^\n.:\w]*(?:::|as\b|[,;)}\n]|$)`,
    "g",
  );
  const held = [...code.matchAll(binding)].map((found) => escaped(found[1]));
  // In Roblox a part is gui.Shop. In a page an id is a variable, but state.shop is something else,
  // and a class is no variable at all.
  const own = { "#": [`(?<!\\.)${word}`], ".": [] }[name[0]] ?? [word];
  const variables = [...new Set([...(/^[A-Za-z_]\w*$/.test(word) ? own : []), ...held])];
  const cast = String.raw`\s*\)(?:\s*(?:::|as)\s*\w+\s*\))?`;
  const one = variables.join("|");
  const called = one && String.raw`(?<![\w$])(?:${one})(?![\w$])`;
  return { quoted, called, any: [called, `${quoted}${cast}`].filter(Boolean).join("|") };
}

// Handed to something this script does not follow: a function, a table, another variable.
function isHandedOn({ quoted, called }, code) {
  // In $(".close", shop) the panel is only where the search begins.
  const roots = new RegExp(`querySelector\\((?:${QUOTED}),\\s*[\\w.]+\\s*\\)`, "g");
  const bare = withoutStrings(code.replace(roots, blank));
  const keeps = String.raw`\s*(?:[?!]?[.:[=(]|[-+*/%]=|\+\+|--)|\s+in\b`; // it stays with the part
  const passed = called && new RegExp(`${called}(?!${keeps})`).test(
    bare.replace(/\b(?:local|const|let|var|function)\s+[\w$]+/g, blank),
  );
  const named = [...code.matchAll(new RegExp(quoted, "g"))];
  return passed || named.some(({ index }) => !LOOKUP_END.test(code.slice(0, index)));
}

// Returns "yes", "closed" (only ever hidden), "passed" or "no".
function use(part, sources, action) {
  const found = new Set();
  for (const { code, language } of sources) {
    for (const name of part.names) found.add(useInFile(name, code, ACTIONS[language], action));
  }
  return ["yes", "passed", "closed"].find((state) => found.has(state)) ?? "no";
}

function useInFile(name, code, actions, action) {
  const ways = waysTo(name, code);
  const does = (pattern) => new RegExp(`(?:${ways.any})\\s*[?!]?${pattern}`).test(code);
  const asked = String.raw`(?:open|show|toggle|reveal)\w*\s*\(\s*(?:${ways.any}|${ways.quoted})`;
  if (does(actions[action])) return "yes";
  if (action === "open" && new RegExp(asked, "i").test(code)) return "yes";
  if (isHandedOn(ways, code)) return "passed";
  return action === "open" && does(actions.close) ? "closed" : "no";
}

// The verdict -------------------------------------------------------------------------------------

function read(root) {
  return filesIn(root).filter((path) => statSync(path).size < 2_000_000).map((path) => {
    return { path, file: relative(root, path).split(sep).join("/") };
  });
}

function gather(root) {
  const files = read(root);
  const load = (file) => ({ ...file, text: readFileSync(file.path, "utf8") });
  const of = (pattern) => files.filter(({ path }) => pattern.test(path)).map(load);
  const pages = of(/\.html?$/i).map((file) => ({ ...file, ...splitPage(file.text) }));
  const code = (list, language) =>
    list.map((file) => ({
      ...file, language, code: withoutComments(file.code ?? file.text, language),
    }));
  const js = (list) => code(list, "js").map((one) => ({ ...one, code: withLongNames(one.code) }));
  const scripts = js(of(/\.[cm]?[jt]sx?$/i));
  const luau = code(of(/\.luau?$/i), "luau").map((file) => {
    return { ...file, startsInside: IN_GUI.test(file.file) };
  });
  return {
    files,
    pages,
    luau,
    scripts: [...scripts, ...js(pages)],
    models: of(/\.(?:rbx[ml]x|(?:project|model|meta)\.json)$/i),
    unreadable: files.filter(({ path }) => /\.(?:rbxl|rbxm)$/i.test(path)),
  };
}

const named = (name) => ({ name });

function robloxSide({ files, luau, models }) {
  const parts = models.flatMap(partsOfRoblox);
  const made = luau.flatMap(robloxMade);
  // Files become parts of the interface only when they lie in StarterGui.
  const inside = files.filter(({ file }) => IN_GUI.test(file));
  const folders = inside.flatMap(({ file }) => file.split("/").slice(0, -1));
  const existing = [...ENGINE_NAMES, ...folders, ...inside.map(({ path }) => nameOfFile(path))];
  const inCode = luau.some(({ code }) =>
    [...code.matchAll(/Instance\.new\(\s*["'](\w+)["']/g)].some(([, type]) => GUI_CLASS.test(type)),
  );
  return {
    parts: parts.filter(({ gui }) => gui),
    made: [...made, ...[...existing, ...parts.flatMap(({ names }) => names)].map(named)],
    sources: luau,
    found: luau.map(robloxLookups),
    known: inCode || parts.some(({ gui }) => gui),
  };
}

function pageSide({ pages, scripts }) {
  const parts = pages.flatMap(({ markup, file }) =>
    [...markup.matchAll(TAG)].map((found) => pagePart(found, markup, file)),
  );
  const inMarkup = parts.flatMap(({ code }) => code).join("\n");
  const sources = [...scripts, { code: inMarkup, language: "js", file: "" }];
  return {
    parts: parts.filter(({ shown }) => !/^<(?:html|head|body|script|style)>$/i.test(shown)),
    made: [
      ...scripts.flatMap(pageMade),
      ...parts.flatMap(({ names }) => names.map(named)),
    ],
    opened: new Set(parts.flatMap(({ opens }) => opens)),
    sources,
    found: pages.length > 0 ? scripts.map(pageLookups) : [],
    known: pages.length > 0,
  };
}

const nameShown = (prefix) =>
  /^[#.]?$/.test(prefix) ? "nothing of it is fixed" : `it begins with "${prefix}"`;

function judgeLookups({ found, made, known }) {
  const names = new Set(made.map(({ name }) => name).filter((name) => name !== undefined));
  const prefixes = made.map(({ prefix }) => prefix).filter((text) => text && !/^[#.]$/.test(text));
  return found.flatMap(({ lookups }) => lookups).map((lookup) => {
    const { name, prefix, file } = lookup;
    const at = `${file}:${lookup.line}`;
    const open = (text) => ({ state: "open", at, text });
    if (name === undefined) {
      return open(`looks up a name made at run time (${nameShown(prefix)})`);
    }
    if (names.has(name)) return { state: "good" };
    const start = prefixes.find((text) => name.startsWith(text));
    if (start) return open(`"${name}" may be made at run time from "${start}"`);
    if (!known) return open(`looks up "${name}", but no interface is in the files`);
    return { state: "lead", at, text: `name-missing  looks up "${name}", which no file has` };
  });
}

const SAYS = {
  write: {
    rule: "label-unwritten",
    no: "shows a placeholder, and no code writes to it",
    passed: "shows a placeholder and is handed on, perhaps to what writes it",
  },
  open: {
    rule: "panel-unopened",
    no: "starts hidden, and no code opens it",
    closed: "starts hidden, and the code only ever hides it",
    passed: "starts hidden and is handed on, perhaps to what opens it",
  },
};

function judgeParts({ parts, sources, found, opened = new Set() }, kind, action) {
  const openOnes = found.flatMap(({ lookups }) => lookups).filter(({ name }) => name === undefined);
  return parts.filter((part) => part[kind]).map((part) => {
    const at = `${part.file}:${part.line}`;
    if (part.names.length === 0) {
      return { state: "open", at, text: `${part.shown} has no id or class to follow` };
    }
    const state = part.names.some((name) => opened.has(name)) ? "yes" : use(part, sources, action);
    const says = SAYS[action];
    const fits = ({ prefix }) => part.names.some((name) => name.startsWith(prefix));
    const atRunTime = openOnes.find(fits);
    if (state === "yes") return { state: "good" };
    if (state === "passed") return { state: "open", at, text: `${part.shown} ${says.passed}` };
    if (state === "no" && atRunTime) {
      const where = `${atRunTime.file}:${atRunTime.line}`;
      return { state: "open", at, text: `${part.shown} ${says.no} by name; ${where} makes names` };
    }
    return { state: "lead", at, text: `${says.rule}  ${part.shown} ${says[state]}` };
  });
}

export function wiring(root) {
  const all = gather(root);
  const sides = [robloxSide(all), pageSide(all)];
  const results = sides.flatMap((side) => [
    ...judgeLookups(side),
    ...judgeParts(side, "label", "write"),
    ...judgeParts(side, "hidden", "open"),
  ]);
  const of = (state) => results.filter((one) => one.state === state);
  const notRun = of("open").map(({ at, text }) => `cannot tell: ${at} ${text}`);
  for (const { file } of all.unreadable) {
    notRun.push(`${file} cannot be read; save its ScreenGuis as .rbxmx`);
  }
  if (!sides.some(({ known }) => known)) notRun.push("no interface was found in these files");
  const left = sides.flatMap(({ found }) => found).reduce((sum, one) => sum + one.left, 0);
  const drawn = all.pages.filter(({ markup }) => /<canvas\b/i.test(markup));
  const notes = drawn.map(({ file }) => `${file} has a canvas: what is drawn on it is not seen`);
  if (left > 0) notes.push(`${left} lookup(s) outside the interface, or too far to follow`);
  const leads = of("lead");
  return {
    verdict: leads.length > 0 ? "FAIL" : notRun.length > 0 ? "NOT RUN" : "PASS",
    passed: of("good").length,
    total: results.length,
    failures: leads.map(({ at, text }) => ({ file: at, message: `lead: ${text}` })),
    notRun,
    notes,
  };
}

// A file that cannot be read leaves a hole, so there is no verdict about the rest either.
function tried(root) {
  try {
    return wiring(root);
  } catch (problem) {
    return { verdict: "NOT RUN", passed: 0, total: 0, notRun: [problem.message] };
  }
}

function main(args) {
  const at = args.indexOf("--out");
  const out = at < 0 ? null : args[at + 1];
  const [root, ...rest] = at < 0 ? args : args.toSpliced(at, 2);
  const wrong = !root || root.startsWith("--") || rest.length > 0 || (at >= 0 && !out);
  if (wrong || !existsSync(root) || !statSync(root).isDirectory()) {
    console.error("Usage: node ui-wiring.mjs <project folder> [--out <folder>]");
    return 2;
  }
  const folder = out ? resolve(out) : null;
  if (folder) clear(folder, TOOL);
  const result = tried(resolve(root));
  report(folder, TOOL, result);
  return exitOf(result.verdict);
}

if (isStarted(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (problem) {
    console.error(`ui-wiring could not finish: ${problem.message}`);
    process.exitCode = 2;
  }
}
