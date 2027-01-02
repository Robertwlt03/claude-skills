// Lists every way a player can reach the server, with what is checked there and what it changes.
// The list shows what no pattern finds: a row that changes money and has "asks: none" is read
// first. It is a reading aid and no verdict.
//
// Start:  node scan.mjs <project> --remotes
// Needs:  Node 22 or later. Reads only.

import { conditionsBefore } from "./conditions.mjs";
import { guardedNames, membersOf, openCalls, openNames } from "./dispatch.mjs";
import { WORLD_EVENT, changesIn, findFunction, isGrant } from "./grants.mjs";
import { FIRED, INVOKED, RATE_LIMIT, connectedElsewhere, handlersOf, isChecked, passedNames,
  remoteHandlers, remoteName, withAliases } from "./handlers.mjs";
import { bodyOf, lineText } from "./luau.mjs";

const QUIET = new RegExp("^(?:print|warn|assert|error|type|typeof|tonumber|tostring|pcall|xpcall|if"
  + "|and|or|not|return|then|else|function|unpack|pairs|ipairs|next|setmetatable|require)$");
const LIBRARY = new RegExp("^(?:math|string|os|task|table|utf8|coroutine|CFrame|Vector3|Color3"
  + "|Enum|Instance)\\b");
const LOOKS = /^(?:Get|Find|Is|Wait|Connect|get|find|is|[cC]heck|[hH]as|[oO]wns|[cC]an|[aA]llow)/;
const last = (path) => path.split(/[.:]/).at(-1);

/** The changes worth a word: no locals, no look-ups, no plain library calls. */
function effects(file, fn) {
  const open = new Set(openCalls(file, fn).map((c) => c.at)); // they get a line of their own
  return changesIn(file, fn).filter(({ kind, target, at }) => {
    if (open.has(at)) return false;
    if (kind !== "call") return kind !== "flag";
    if (/^table[.](?:insert|remove|clear)$/.test(target)) return true;
    return !QUIET.test(target) && !LIBRARY.test(target) && !LOOKS.test(last(target));
  });
}

const short = (text) => (text.length > 70 ? `${text.slice(0, 67)}...` : text);
const unique = (list) => [...new Set(list)];

function argumentState(file, fn) {
  const body = bodyOf(file, fn);
  return fn.params.slice(1).map((name) => {
    if (!name) return "...: cannot tell"; // a function that takes any number of values
    const typed = new RegExp(`\\b(?:typeof|type)\\s*\\(\\s*${name}\\b|\\b${name}\\s*:\\s*IsA\\b`)
      .test(body);
    if (isChecked(body, name)) return `${name} checked`;
    return typed ? `${name} type only` : `${name} unchecked`;
  });
}

/** Calls by a plain name whose function is not in these files, apart from Luau's own. */
const unknownCalls = (files, file, fn) => changesIn(file, fn).filter(({ kind, target }) =>
  kind === "call" && !target.includes(":") && !QUIET.test(target) && !LIBRARY.test(target)
  && !findFunction(files, file, target)).map((c) => c.target);

/** Calls that are decided while the game runs: what they can reach, or that nobody can tell. */
function openRows(files, file, fn) {
  return openCalls(file, fn).map(({ table, show }) => {
    const members = table ? membersOf(files, table).map((f) => last(f.name)) : [];
    return members.length > 0 ? `${short(show)} runs one of: ${unique(members).join(", ")}`
      : `cannot tell what ${short(show)} runs, read it`;
  });
}

/** A function around the handler or a router may ask something that this handler does not show. */
function askedAround({ file, fn, routed, guarded }) {
  const wrapper = `(?:${FIRED}|${INVOKED})\\s*([\\w.:]+)\\s*\\(`;
  const around = new RegExp(`${wrapper}[^()]*$`).exec(fn.before)?.[1]
    ?? (fn.name && new RegExp(`${wrapper}[^()\\n]*\\b${last(fn.name)}\\b`).exec(file.code)?.[1]);
  if (around) return `cannot tell what \`${around}\` around it asks, read it`;
  if (guarded) return "the function that calls it asks first, see its row";
  return routed ? "cannot tell what the router asks, read it" : null;
}

function describe(files, entry) {
  const { file, fn, kind, name } = entry;
  const own = effects(file, fn);
  const followed = changesIn(file, fn).flatMap((change) => {
    const found = change.kind === "call" ? findFunction(files, file, change.target) : null;
    return !found || found.fn === fn ? [] : [{ ...found, through: change.target }];
  });
  const inner = followed.flatMap(({ file: f, fn: g, through }) => effects(f, g)
    .map((c) => ({ ...c, show: `in ${through}: ${c.show}` })));
  const asks = (f, g, at, sent) => conditionsBefore(f, g, at, sent)
    .map(({ text }) => text.replace(/^(?:else)?if |^assert\s*/, ""));
  const all = [...own, ...inner];
  const sent = kind === "remote";
  const open = openRows(files, file, fn);
  const unknown = unique(unknownCalls(files, file, fn));
  const told = (c) => (c.kind === "call" && unknown.includes(c.target)
    ? `${short(c.show)} (not in these files: cannot tell what it does)` : short(c.show));
  const changes = unique([...open, ...all.map(told)]);
  if (changes.length === 0 && unknown.length > 0) {
    changes.push(`cannot tell, read it: calls ${unknown.join(", ")}`);
  }
  return { name, kind, file: file.name, line: file.lineAt(fn.start),
    args: sent ? argumentState(file, fn) : [],
    limited: RATE_LIMIT.test(bodyOf(file, fn) + lineText(file.code, fn.start)),
    conditions: unique([...asks(file, fn, own.at(-1)?.at ?? fn.end, sent),
      ...followed.flatMap(({ file: f, fn: g, through }) =>
        asks(f, g, effects(f, g).at(-1)?.at ?? g.end, false).map((t) => `in ${through}: ${t}`))]),
    around: askedAround(entry), changes, gives: all.some(isGrant),
    open: changes.some((c) => /cannot tell/.test(c)) };
}

/** Connections whose function could not be found, such as a handler from a package. */
function unfound(file, files) {
  const isHere = (name) => files.some((f) => f.functions.some((fn) => fn.name === name))
    || (/[.]/.test(name) && membersOfName(files, name).length > 0);
  return [FIRED, INVOKED].flatMap((connect) => passedNames(file, connect))
    .flatMap((name) => (name.endsWith(".*") ? withAliases(files, [name]) : [name]))
    .filter((name) => !isHere(name));
}

const membersOfName = (files, name) => files.flatMap((f) => connectedElsewhere(f, [name]));

/** Every remote, prompt, click and touch with a handler on the server, riskiest first. */
export function inventory(files) {
  const names = openNames(files);
  const behind = guardedNames(files);
  const isOpen = (file) => new Set(remoteHandlers(file, names).map(({ fn }) => fn));
  const rows = files.filter((f) => f.side !== "client").flatMap((file) => [
    ...remoteHandlers(file, [...names, ...behind]).map(({ fn, routed }) => ({ file, fn, routed,
      guarded: !isOpen(file).has(fn), kind: "remote", name: remoteName(files, { file, fn }) })),
    ...[...new Set(handlersOf(file, WORLD_EVENT))].map((fn) => ({ file, fn, kind: "world",
      name: /([\w.]+)\s*:\s*Connect\w*\s*\(\s*$/.exec(fn.before)?.[1] ?? fn.name })),
  ]).map((entry) => describe(files, entry))
    .filter((row) => row.kind === "remote" || row.changes.length > 0);
  const weight = (row) => (row.gives ? 0 : row.open ? 1 : 3)
    + (row.conditions.length === 0 ? 0 : 1);
  return { rows: rows.sort((a, b) => weight(a) - weight(b) || a.file.localeCompare(b.file)
    || a.line - b.line),
  missing: files.filter((f) => f.side !== "client")
    .flatMap((file) => unfound(file, files).map((name) => `${name} in ${file.name}`)) };
}

export function printInventory(files) {
  const { rows, missing } = inventory(files);
  const list = (values) => (values.length > 0 ? values.join("; ") : "none");
  for (const row of rows) {
    console.log(`${row.name}  ${row.file}:${row.line}${row.kind === "world" ? "  (touch, prompt"
      + " or click)" : ""}`);
    if (row.args.length > 0) console.log(`  arguments: ${row.args.join(", ")}`);
    const asks = [...row.conditions.map(short), row.around].filter(Boolean);
    console.log(`  limit: ${row.limited ? "maybe" : "none seen"}   asks: ${list(asks)}`);
    console.log(`  changes: ${list(row.changes)}`);
  }
  for (const name of missing) {
    console.log(`CANNOT TELL  ${name}: no function found for this connection, read it there`);
  }
  const open = rows.filter((r) => r.gives && r.conditions.length === 0 && !r.around).length;
  const untold = rows.filter((r) => r.open).length + missing.length;
  console.log(`Ways in: ${rows.length}. Giving something without a condition that the scan could`
    + ` see: ${open}. Cannot tell: ${untold}. Read it from the top; it is no verdict.`);
}
