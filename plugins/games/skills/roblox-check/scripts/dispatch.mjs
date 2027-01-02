// Follows calls whose function is only known while the game runs: `handlers[action](player)`.
// What cannot be followed is handed on as "cannot tell", so that nobody reads silence as an answer.
//
// Start:  no program of its own; scan.mjs and remotes.mjs import it.

import { conditionsBefore, originsOf } from "./conditions.mjs";
import { connectedElsewhere, connectedNames, remoteHandlers, withAliases } from "./handlers.mjs";
import { bodyOf, matchParen } from "./luau.mjs";

const PICKED = /(?<![\w.])([A-Za-z_][\w.]*)\[[^\]\n]*](?:\.\w+)?\s*\(/g;
const PLAIN = /(?<![\w.:])([A-Za-z_]\w*)\s*\(/g;
const FROM_TABLE = /^([A-Za-z_][\w.]*)\s*(?:\[|:\s*FindFirstChild\b)/;
const WORD = /^(?:if|elseif|while|until|and|or|not|return|then|else|do|in|function|require)$/;

/** Calls in a function that do not name what they run; `table` is where the function comes from. */
export function openCalls(file, fn) {
  const body = bodyOf(file, fn);
  const origins = originsOf(body);
  const call = (m, table) => {
    const end = matchParen(body, m.index + m[0].length - 1) + 1;
    return { at: fn.bodyStart + m.index, table, show: body.slice(m.index, end).replace(/\s+/g, " "),
      first: /^\s*(\w*)/.exec(body.slice(m.index + m[0].length, end))[1] };
  };
  const picked = [...body.matchAll(PICKED)].map((m) => call(m, m[1]));
  const isValue = (name) => fn.params.includes(name)
    || (origins.has(name) && !/^function\b/.test(origins.get(name)));
  const held = [...body.matchAll(PLAIN)].filter((m) => !WORD.test(m[1]) && isValue(m[1])
    && !/\bfunction\s+$/.test(body.slice(0, m.index)))
    .map((m) => call(m, FROM_TABLE.exec(origins.get(m[1]) ?? "")?.[1] ?? null));
  return [...picked, ...held].sort((a, b) => a.at - b.at);
}

/** The functions of the project that stand in this table. */
export function membersOf(files, table) {
  const names = withAliases(files, [`${table.split(".").at(-1)}.*`]);
  return files.flatMap((file) => [...connectedElsewhere(file, names),
    ...file.functions.filter((f) => f.name && names.includes(f.name))]);
}

/** Tables whose functions a remote runs by a name the client sends. */
function dispatched(files, outside) {
  return files.flatMap((file) => remoteHandlers(file, outside).flatMap(({ fn }) =>
    openCalls(file, fn).filter((c) => c.table && c.first === fn.params[0]).map((c) => ({
      name: `${c.table.split(".").at(-1)}.*`,
      guarded: conditionsBefore(file, fn, c.at).length > 0 }))));
}

/** Names of all functions a player reaches without a question by the function that calls them. */
export function openNames(files) {
  const outside = connectedNames(files);
  return withAliases(files, [...outside,
    ...dispatched(files, outside).filter((d) => !d.guarded).map((d) => d.name)]);
}

/** Names behind a dispatcher that asks something first; the answer to "what" is in its own row. */
export const guardedNames = (files) => withAliases(files,
  dispatched(files, connectedNames(files)).filter((d) => d.guarded).map((d) => d.name));
