// Finds out what a handler asks before it changes something. "Does the profile exist" and "is this
// a string" are no conditions: every player passes them. "Is the money there", "has this been
// claimed" and "is the player on the list" are.
//
// Start:  no program of its own; grants.mjs imports it.
// lean: it follows values through plain `local` lines only. A condition it cannot follow counts as
// one, so that it stays quiet rather than blame code it did not understand.

import { MONEY, clientNames } from "./handlers.mjs";
import { bodyOf, matchParen, splitTop } from "./luau.mjs";

const CALL = "\\((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*\\)";
const INDEX = "\\[(?:[^\\[\\]]|\\[[^\\[\\]]*\\])*\\]";
/** A name with everything behind it: `Data.get(player).Pets[id]`. */
export const CHAIN = `[A-Za-z_]\\w*(?:[.:]\\w+|${CALL}|${INDEX})*`;
const WORD = new RegExp("^(?:and|or|not|nil|true|false|if|then|else|elseif|while|until|do|in"
  + "|function|return)$");
const LIBRARY = new RegExp("^(?:math|string|table|utf8|typeof|type|tostring|tonumber|assert|os"
  + "|task|next|ipairs)$");
const TYPE_CALL = new RegExp(`\\b(?:typeof|type)\\s*${CALL}|[\\w.]+:IsA${CALL}`, "g");
// Functions that only fetch something: getting an answer says nothing about the player's right.
const FETCH = new RegExp("^(?:FindFirst\\w*|WaitForChild|GetPlayer\\w*|GetChildren|GetPivot"
  + "|GetService|GetTagged|[gG]et|fetch|find|load"
  + "|[gG]et(?:Profile|Data|Save|Session|Stats|State)\\w*"
  + "|[iI]s_?(?:Number|String|Integer|Finite|Table|Boolean|Instance|NaN)|IsDescendantOf)$");
const RECORD = /profile|data|session|stats|save|player|state/i;
const EMPTY_FIELD = /^(?:Character|Parent|Name|DisplayName|UserId|Position|CFrame|leaderstats)$/;
const LOADED = /load|ready|init|release/i;
const CONSTANT = /^[A-Z][A-Z\d_]*$/;

/** What each `local` in the code was set to. */
export function originsOf(body) {
  const origins = new Map();
  for (const m of body.matchAll(/\blocal\s+(\w[^=\n]*?)\s*=(?!=)\s*/g)) {
    const from = m.index + m[0].length;
    const line = /^[^\n;]*/.exec(body.slice(from))[0];
    const open = line.indexOf("(");
    const call = open >= 0 && /\bfunction\b/.test(line)
      ? body.slice(from, matchParen(body, from + open) + 1) : line;
    const parts = splitTop(line);
    splitTop(m[1]).forEach((name, i) => {
      origins.set(/^\w+/.exec(name)?.[0], call === line ? parts[i] ?? parts[0] : call);
    });
  }
  return origins;
}

/** The values of a handler: what came from the client, and where the others came from. */
function valuesOf(file, fn, sent) {
  const body = bodyOf(file, fn);
  const origins = originsOf(body);
  const client = clientNames(body, sent ? fn.params.slice(1) : []);
  const touching = [...origins].find(([, origin]) => /GetPlayerFromCharacter/.test(origin))?.[0];
  return { player: touching ?? fn.params[0], client, origins, params: fn.params };
}

const fieldsOf = (chain) => chain.replace(new RegExp(`${CALL}|${INDEX}`, "g"), "")
  .split(/[.:]/).slice(1);
const mentions = (text, names) => names.some((n) => n && new RegExp(`\\b${n}\\b`).test(text));
const chainsIn = (text) => [...text.matchAll(new RegExp(`(?<![\\w.:])${CHAIN}`, "g"))]
  .map((m) => m[0]).filter((c) => !WORD.test(c));

/** What a `local` holds: an answer about the player, a saved record, or a row the client chose. */
function kindOf(name, values, seen) {
  const origin = values.origins.get(name);
  if (seen.includes(name)) return "record";
  const inner = [...seen, name];
  if (/[<>]|[~=]=/.test(origin) || chainsIn(origin).some((c) => asksState(c, values, inner))) {
    return "state";
  }
  if (!mentions(origin, values.client) || RECORD.test(origin.split("(")[0])) return "record";
  return "row";
}

function asksInCall(chain, values, seen) {
  const open = chain.search(/\(/);
  const method = /\w*$/.exec(chain.slice(0, open))[0]; // empty for `handlers[id](player)`
  const args = chain.slice(open + 1, matchParen(chain, open));
  const root = /^\w+/.exec(chain)[0];
  if (/^GetAttribute$/.test(method)) return true;
  const rest = chain.slice(matchParen(chain, open) + 1);
  if (LIBRARY.test(root)) return chainsIn(args).some((c) => asksState(c, values, seen));
  if (/^FindFirst/.test(method) && /\b(?:Backpack|Inventory)\b/.test(chain)) return true;
  if (FETCH.test(method)) {
    const field = fieldsOf(`x${rest}`)[0];
    return Boolean(field) && !EMPTY_FIELD.test(field) && !FETCH.test(field);
  }
  const given = chainsIn(args);
  return given.length === 0 || given.some((c) => !values.client.includes(/^\w+/.exec(c)[0]));
}

/** True if this one value says something about the player or the game, not only the request. */
function asksState(chain, values, seen = []) {
  const root = /^\w+/.exec(chain)[0];
  const fields = fieldsOf(chain);
  if (values.client.includes(root) || LOADED.test(chain)) return false;
  if (chain.includes("(")) return asksInCall(chain, values, seen);
  if (LIBRARY.test(root)) return false;
  const answers = fields.length > 0 && !EMPTY_FIELD.test(fields.at(-1));
  if (root === values.player) return answers;
  if (values.origins.has(root)) {
    const kind = kindOf(root, values, seen);
    return kind === "state" || (kind === "record" && (answers || chain.includes("[")));
  }
  if (values.params.includes(root)) return answers;
  const key = /\[([^]*)]/.exec(chain)?.[1];
  if (key !== undefined) return mentions(key, [values.player]) && !RECORD.test(root);
  return !CONSTANT.test(root) && !/config|settings|constants/i.test(root);
}

/** Where a question ends: `then`, `do`, the closing bracket of `assert`, or the line. */
function questionAt(code, start) {
  const text = code.slice(start, start + 1500);
  if (text.startsWith("assert")) return text.slice(0, matchParen(text, text.indexOf("(")) + 1);
  return /^[^]*?(?=\bthen\b|\bdo\b|$)/.exec(text)[0];
}

/** The questions that really stand between the function's start and `at`; `raw` has strings. */
function questionsBefore(file, fn, at) {
  const inside = (b) => b.start >= fn.bodyStart && b.start < at;
  const loops = file.blocks.filter((b) => /^(?:while|for|repeat)$/.test(b.kind));
  const stops = (block) => {
    const body = file.code.slice(block.start, block.end);
    if (/\b(?:return|error)\b/.test(body)) return true;
    const loop = loops.filter((l) => l.start < block.start && block.end <= l.end).at(-1);
    return /\b(?:break|continue)\b/.test(body) && loop !== undefined && at < loop.end;
  };
  const asked = file.blocks.filter((b) => b.kind === "if" && inside(b) && (b.end > at || stops(b)))
    .flatMap((b) => [b.start, ...[...file.code.slice(b.start, Math.min(b.end, at))
      .matchAll(/\belseif\b/g)].map((m) => b.start + m.index)]);
  const asserts = [...file.code.slice(fn.bodyStart, at).matchAll(/\bassert\s*\(/g)]
    .map((m) => fn.bodyStart + m.index);
  return [...asked, ...asserts].map((start) => {
    const text = questionAt(file.code, start);
    return { text, raw: file.text.slice(start, start + text.length) };
  });
}

/** The text of a question with each `local` in it replaced by what it was set to. */
function spelledOut(question, values, depth = 3) {
  const added = chainsIn(question).map((c) => values.origins.get(/^\w+/.exec(c)[0]))
    .filter(Boolean);
  if (depth === 0 || added.length === 0) return question;
  return `${question} ${added.map((a) => spelledOut(a, values, depth - 1)).join(" ")}`;
}

/** The conditions before `at`: each as written, and as `full` with its locals spelled out. */
export function conditionsBefore(file, fn, at, sent = true) {
  const values = valuesOf(file, fn, sent);
  const comparesPlayer = new RegExp(`[~=]=\\s*${values.player}\\b(?![.:[])`
    + `|(?<![\\w.])${values.player}\\s*[~=]=\\s*(?!nil)`);
  return questionsBefore(file, fn, at)
    .map(({ text, raw }) => ({ text: raw.replace(/\s+/g, " ").trim(),
      plain: text.replace(TYPE_CALL, " ") }))
    .filter(({ plain }) => /Magnitude|Raycast/.test(spelledOut(plain, values))
      || (values.player && comparesPlayer.test(plain))
      || chainsIn(plain).some((c) => asksState(c, values)))
    .map(({ text, plain }) => ({ text, full: `${text} ${spelledOut(plain, values)}` }));
}

export const asksForMoney = (conditions) => conditions.some(({ full }) => MONEY.test(full));
