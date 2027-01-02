// Finds decisions that were left to the client: the time, the shape of saved data, and a trade
// that can still be changed when the other side has accepted it.
//
// Start:  no program of its own; scan.mjs imports it.

import { conditionsBefore, originsOf } from "./conditions.mjs";
import { changesIn, findFunction, grantsOf } from "./grants.mjs";
import { MONEY, clientNames, isChecked } from "./handlers.mjs";
import { bodyOf } from "./luau.mjs";

const SERVER_TIME = /\bos\.(?:time|clock)\b|GetServerTimeNow|\btick\s*\(|DateTime\.now/;
const TIME_NAME = /time|now|clock|date|stamp|today|hour|^day/i;
const MOMENT = /last|next|time|until|expires|cooldown|claimed|daily|streak/i;
const ENDS = /(?<!\w)[A-Z\d_]*(?:END|START|UNTIL|OPENS|CLOSES)[A-Z\d_]*\b/;
// A question the client answers itself: "I am a member", "I have done 10 of 10".
const ANSWER = /^(?:is|has|owns|did|was|can)[A-Z]|^(?:won|done|finished|completed|success)$/;
const GOAL = "[\\w.]*(?:[gG]oal|[nN]eeded|[rR]equired|[tT]arget)\\w*\\b";
const ACCEPT = /accept|confirm|(?<!al)ready|agree|locked/i;
const TRADE = /trade|offer|swap|deal/i;
const RECORD = /profile|data|save|session|store/i;

/** A piece of code with each local that does not come from the client spelled out. */
function expand(text, origins, names, depth = 3) {
  if (depth === 0) return text;
  return text.replace(/(?<![\w.:])[A-Za-z_]\w*/g, (word) => {
    const origin = names.includes(word) ? undefined : origins.get(word);
    return origin === undefined || origin.includes("function") ? word
      : expand(origin, origins, names.concat(word), depth - 1);
  });
}

/** Fields that hold a moment: their name says so, or the project sets them to the server's time. */
function isMoment(files, path) {
  const field = /\w*$/.exec(path.replace(/\[[^\]]*]/g, ""))[0];
  return field !== "" && (/^(?:last|next)(?:[A-Z]|$)|time|until|expires|claimed|daily/i.test(field)
    && !/slot|name|id$|place|item/i.test(field)
    || files.some((f) => new RegExp(`\\b${field}\\s*=\\s*(?:os\\.(?:time|clock)|workspace:Get)`)
      .test(f.code)));
}

/** The client's own clock compared with, or written to, a moment the server keeps. */
function timeRule(files, { file, fn, names, add }) {
  const body = bodyOf(file, fn);
  const origins = originsOf(body);
  // `math.abs(os.time() - x) < 5`: the server has compared it with its own clock.
  const isProven = (name) => body.split("\n").some((line) => SERVER_TIME.test(line)
    && new RegExp(`\\b${name}\\b`).test(line));
  for (const m of body.matchAll(/[^\n]+/g)) {
    const sent = names.map((n) => new RegExp(`(?<![\\w.])${n}((?:\\.\\w+)*)`).exec(m[0]))
      .find((hit) => hit && !isProven(/^\w+/.exec(hit[0])[0]));
    if (!sent || SERVER_TIME.test(m[0])) continue;
    const rest = expand(m[0].replaceAll(sent[0], " "), origins, names);
    const others = rest.match(/\w+(?:\.\w+|\[[^\]]*])+/g) ?? [];
    // What is subtracted from a moment, or compared with it, is a time, whatever it is called.
    const value = sent[0].replaceAll(".", "\\.");
    const counts = new RegExp(`\\b${value}\\s*[-<>]|(?:[-<]|[^-]>)=?\\s*${value}\\b`).test(m[0])
      && others.some((o) => isMoment(files, o));
    const called = TIME_NAME.test(sent[0]) && /[-<>]|[~=]?=/.test(m[0])
      && (ENDS.test(m[0]) || others.some((o) => MOMENT.test(o)));
    if (!counts && !called) continue;
    add("client-time", fn.bodyStart + m.index + m[0].search(/\S/),
      `\`${sent[0]}\` comes from the client`);
    return;
  }
}

/** A reward behind a question that only the client has answered. */
function claimRule(files, { file, fn, names, add }) {
  const [grant] = grantsOf(files, file, fn);
  if (!grant) return;
  const before = file.code.slice(fn.bodyStart, grant.change.at);
  const claimed = names.find((n) => new RegExp(`\\b${n}\\s*(?:>=?|==)\\s*${GOAL}`
    + `|${GOAL}\\s*(?:<=?|==)\\s*${n}\\b`).test(before)
    || (ANSWER.test(n) && new RegExp(`\\b(?:if|and|or|not)\\s+${n}\\s+(?:and|or|then)\\b`)
      .test(before)));
  if (claimed) add("client-claim", grant.change.at, `\`${claimed}\` comes from the client`);
}

/** True if the code says more about a value than "it is there" and "it is a table". */
function isLookedAt(file, fn, name, at) {
  const before = file.text.slice(fn.bodyStart, at);
  const questions = [...(before.match(/\b(?:if|elseif|assert)\b[^\n]*/g) ?? []),
    ...conditionsBefore(file, fn, at).map(({ full }) => full)];
  const asked = questions.map((line) => line
    .replace(new RegExp(`\\btypeof\\s*\\(\\s*${name}\\s*\\)\\s*[~=]=\\s*["']table["']`, "g"), "")
    .replace(new RegExp(`\\bnot\\s+${name}\\b|\\b${name}\\s*[~=]=\\s*nil`, "g"), ""));
  const looked = new RegExp(`\\[\\s*${name}(?:\\.\\w+)*\\s*]`
    + `|\\bfind\\s*\\([^()\\n]*\\b${name}\\b`);
  return isChecked(before, name) || looked.test(before)
    || asked.some((line) => new RegExp(`\\b${name}\\b`).test(line));
}

/** The client's values, each with the one it was taken out of; loops over its tables included. */
function clientValues(body, sent) {
  const from = new Map(clientNames(body, sent).map((n) => [n, null]));
  const loops = /\bfor\s+(\w+)(?:\s*,\s*(\w+))?\s+in\s+(?:i?pairs\s*\(\s*|next\s*,\s*)?(\w+)/g;
  for (const [, key, value, list] of body.matchAll(loops)) {
    if (!from.has(list)) continue;
    for (const name of [key, value]) if (name && !from.has(name)) from.set(name, list);
  }
  return from;
}

/** Something the client sent goes into the saved record as it came. */
export function savedRule({ file, fn, add }) {
  const values = clientValues(bodyOf(file, fn), fn.params.slice(1));
  const names = [...values.keys()];
  const origins = originsOf(bodyOf(file, fn));
  const isProven = (name, at) => isLookedAt(file, fn, name, at)
    || [...values].some(([other, list]) => other !== name && list && list === values.get(name)
      && isLookedAt(file, fn, other, at))
    || Boolean(values.get(name) && isProven(values.get(name), at));
  // `local ok, layout = pcall(HttpService.JSONDecode, HttpService, sent)` is still the client's.
  for (const [name, origin] of origins) {
    const call = /JSONDecode\b([^]*)/.exec(origin)?.[1];
    if (call && names.some((n) => new RegExp(`\\b${n}\\b`).test(call))) names.push(name);
  }
  // `p.layout[key]` with `local p = cache[player]`: what the server keeps about this player.
  const isKept = (root) => new RegExp(`[[(]\\s*${fn.params[0]}(?:\\.UserId)?\\s*[\\])]`)
    .test(expand(root, origins, names));
  const isSaved = (root) => RECORD.test(`${root} ${expand(root, origins, names)}`)
    || /state/i.test(expand(root, origins, names));
  const isRecord = (target) => {
    const root = /^\w+/.exec(target)?.[0] ?? "";
    return /[.[]/.test(target) && (RECORD.test(root) || isSaved(root) || isKept(root));
  };
  for (const { kind, target, value, at } of changesIn(file, fn)) {
    const parts = value.split(",").map((part) => part.trim());
    const puts = kind === "call" && /(?:^|[.:])(?:insert|set\w*|save\w*|update\w*)$/i.test(target)
      && (RECORD.test(target) || isRecord(parts[0]));
    const sent = kind === "set" && isRecord(target) ? [value.trim()] : puts ? parts : [];
    const raw = sent.map((v) => v.replace(/^[\w.]*(?:clone|[cC]opy)\w*\s*\((.*)\)$/, "$1"))
      .find((v) => /^\w+(?:\.\w+)*$/.test(v) && names.includes(/^\w+/.exec(v)[0]));
    if (!raw || isProven(/^\w+/.exec(raw)[0], at)) continue;
    const root = /^\w+/.exec(kind === "call" ? parts[0] : target)?.[0] ?? "";
    add("client-data-saved", at, `\`${raw}\` comes from the client${isSaved(root) || puts ? ""
      : `; cannot tell whether \`${root}\` is saved, read it`}`);
    return;
  }
}

/** All changes here and one call further. */
const reached = (files, file, fn) => changesIn(file, fn).flatMap((change) => {
  const inner = change.kind === "call" ? findFunction(files, file, change.target) : null;
  return inner && inner.fn !== fn ? [change, ...changesIn(inner.file, inner.fn)] : [change];
});

/** An offer changes, and the other side's "yes" to the old offer still counts. */
function offerRule(files, { file, fn, add }) {
  // `local mine = s.left == player and s.leftPets or s.rightPets`: `mine` is a part of the trade.
  const origins = originsOf(bodyOf(file, fn));
  const isOffer = (path) => {
    const whole = expand(path, origins, fn.params);
    return /[.[]/.test(whole) && TRADE.test(whole) && !ACCEPT.test(whole)
      && (MONEY.test(whole) || /offer|item|pet|slot/i.test(whole.replace(/^\w+/, "")));
  };
  const all = reached(files, file, fn);
  const edit = changesIn(file, fn).find(({ kind, target, value }) => (kind === "call"
    ? /(?:^|[.:])(?:insert|remove|clear)$/.test(target) && isOffer(value.split(",")[0])
    : kind !== "flag" && isOffer(target)));
  const accepts = files.some((f) => f.side !== "client" && f.functions.some((other) => other !== fn
    && TRADE.test(bodyOf(f, other)) && changesIn(f, other).some((c) =>
      ACCEPT.test(c.kind === "call" ? "" : c.target) && /^true\b/.test(c.value))));
  if (!edit || !accepts) return;
  const asked = file.code.slice(fn.bodyStart, edit.at).match(/\b(?:if|assert)\b[^\n]*/g) ?? [];
  if (asked.some((line) => ACCEPT.test(line))) return;
  const resets = all.filter((c) => (c.kind === "call"
    ? /reset|clear|un(?:accept|confirm|ready)|cancel/i.test(c.target)
      && ACCEPT.test(c.target + c.value)
    : ACCEPT.test(`${c.target} ${c.value}`)));
  const own = new RegExp(`\\[\\s*${fn.params[0]}(?:\\.UserId)?\\s*]$`);
  if (resets.some((c) => !own.test(c.target))) return;
  add("trade-not-reset", edit.at,
    resets.length > 0 ? "only the player's own yes is taken back" : "");
}

/** Rules for one remote that do not depend on what the handler gives. */
export function requestRules(files, { file, fn, add }) {
  offerRule(files, { file, fn, add });
  const names = clientNames(bodyOf(file, fn), fn.params.slice(1));
  timeRule(files, { file, fn, names, add });
  claimRule(files, { file, fn, names, add });
}
