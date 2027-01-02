// Finds rewards, items and rights a player gets without a condition, and trades in which the client
// says who gives what.
//
// Start:  no program of its own; scan.mjs and remotes.mjs import it.

import { basename } from "node:path";

import { CHAIN, asksForMoney, conditionsBefore } from "./conditions.mjs";
import { MONEY, PROGRESS, YIELD, clientNames, handlersOf } from "./handlers.mjs";
import { bodyOf, lineText, matchParen, splitTop } from "./luau.mjs";

// What is worth having. A name is split into words first: `PickaxeLevel` is pickaxe and level.
const GOODS = new Set(("vip premium gamepass pass owned unlocked unlocks area zone pet item"
  + " inventory backpack skin weapon tool sword badge title ticket spin key crystal"
  + " point score star trophy boost perk life wood stone ore food win level xp exp kill rank"
  + " rebirth multiplier").split(" "));
const NOT_GIVEN = new Set(("last next time at count claimed used opened settings cooldown seen"
  + " equipped selected current active busy pending request phase").split(" "));
const WORN = /equip|selected|wearing|worn|(?:current|active)(?:Skin|Pet|Weapon|Title|Tool)/i;
const GIVES = /^(?:give|grant|award|unlock|reward)(?!Up)\w*$/i;
const MOVES = /^(?:move|transfer|swap|exchange|give|add|insert)\w*$/i;
const PERSON = /partner|target|other|friend|player|plr|who|user|^with$|^to$|^from$/i;
const OFTEN = new RegExp("daily|hourly|weekly|play_?time|streak|log_?in"
  + "|free_?(?:spin|chest|gift|crate|reward)", "i");
const ONCE = new RegExp("claim|redeem|sell|sold|recycle|code|reward|quest|mission|achieve"
  + "|starter|gift|bonus|tutorial", "i");
const COOLDOWN = /(?<![a-zA-Z])rate|Rate|[lL]imit|[tT]hrottl|[cC]ool|[dD]ebounce|[bB]usy|COOL/;
const MARKS = /^(?:mark|claim|use|consume|record|stamp|close|finish|take|remove|spend|try)\w*$/i;

const words = (name) => name.replace(/([a-z\d])([A-Z])/g, "$1 $2").toLowerCase()
  .split(/[^a-z\d]+/)
  .map((w) => w.replace(/ies$/, "y").replace(/(?<=ss)es$|(?<=\w\w)s$/, ""));
const lastName = (path) => path.split(/[.:]/).at(-1);

function isGood(name) {
  const parts = words(name);
  return !parts.some((w) => NOT_GIVEN.has(w))
    && (MONEY.test(name) || PROGRESS.test(name) || parts.some((w) => GOODS.has(w)));
}

/** The names behind the first one, without what stands in brackets: `p.Pets[id]` gives Pets. */
function fieldNames(target) {
  const names = target.replace(/\((?:[^()]|\([^()]*\))*\)|\[[^\]"']*]/g, "")
    .split(/[.:[]/).map((n) => n.replace(/\W/g, ""));
  if (names.length === 2 && names[1] === "Value") return [names[0]]; // `cash.Value += 10`
  return names.slice(1).filter((n) => n && n !== "Value");
}

const SET = new RegExp(`(?:^|[\\n;]|\\b(?:then|do|else)\\b)[ \\t]*(${CHAIN})\\s*([-+]?=)(?!=)`
  + "\\s*([^\\n;]*)", "g");
const SEVERAL = new RegExp(`(?:^|\\n)[ \\t]*(${CHAIN}(?:[ \\t]*,[ \\t]*${CHAIN})+)[ \\t]*=(?!=)`
  + "[ \\t]*([^\\n;]*)", "g");
const CALLED = /(?<!\w|\bfunction )((?:\w+[.:])*\w+|(?<=[)\]]):\w+)\s*\(/g;

/** Everything a function changes that others can notice, with its place in the file. */
export function changesIn(file, fn) {
  const code = bodyOf(file, fn);
  const text = file.text.slice(fn.bodyStart, fn.end);
  const found = [];
  const add = (index, change) => found.push({ at: fn.bodyStart + index, ...change,
    show: lineText(text, index).trim().slice(0, 60) });
  for (const m of code.matchAll(SET)) {
    const index = m.index + m[0].indexOf(m[1]);
    const target = text.slice(index, index + m[1].length);
    const kind = { "+=": "more", "-=": "less" }[m[2]] ?? (/[.[]/.test(target) ? "set" : "flag");
    add(index, { kind, target, value: m[3] });
  }
  for (const m of code.matchAll(SEVERAL)) { // `a.Pets, b.Pets = x, y`
    const values = splitTop(m[2]);
    splitTop(m[1]).forEach((target, i) => add(m.index + m[0].search(/\S/),
      { kind: /[.[]/.test(target) ? "set" : "flag", target, value: values[i] ?? "" }));
  }
  for (const m of code.matchAll(CALLED)) {
    const open = m.index + m[0].length - 1;
    add(m.index, { kind: "call", target: m[1],
      value: text.slice(open + 1, matchParen(code, open)) });
  }
  return found.sort((a, b) => a.at - b.at);
}

/** True if the change gives the player something. */
export function isGrant(change) {
  const { kind, target, value } = change;
  if (kind === "set" && /\.Parent$/.test(target)) return /\bBackpack\b/.test(value);
  const fields = fieldNames(target);
  const good = fields.slice(-2).some(isGood)
    && !words(fields.at(-1)).some((w) => NOT_GIVEN.has(w));
  if (kind === "more") return good;
  if (kind === "set") {
    const more = value.startsWith(`${target.trim()} +`);
    const right = /^(?:true\b|\{\s*\w|\d*[1-9])/.test(value)
      && (/^true\b/.test(value) || target.endsWith("]"));
    return good && (more || right);
  }
  if (kind !== "call") return false;
  const name = lastName(target);
  if (name === "insert") return fieldNames(value.split(",")[0]).some(isGood);
  if (name === "SetAttribute") {
    const [key, given = ""] = value.split(",");
    return isGood(key) && !/^\s*(?:false|nil|0)\s*$/.test(given);
  }
  const adds = /^(?:add|increment|increase)/i.test(name);
  const about = [name, target.split(/[.:]/).at(-2) ?? "", ...value.match(/["']\w+["']/g) ?? []];
  return value.trim() !== "" && (GIVES.test(name) || (adds && about.some(isGood)));
}

/** Does something the handler asks for change when it pays? Otherwise it pays every time. */
function paysOnce(changes, conditions, paid) {
  const marked = changes.filter((c) => c !== paid && /^(?:flag|set|less)$/.test(c.kind))
    .map((c) => fieldNames(c.target).at(-1) ?? /^\w+/.exec(c.target)[0]);
  for (const { kind, target, value } of changes) {
    if (kind !== "call") continue;
    const name = lastName(target);
    if (name === "SetAttribute") marked.push(/^\s*["'](\w+)/.exec(value)?.[1]);
    if (/^(?:remove|clear)$/.test(name)) marked.push(...fieldNames(value.split(",")[0]));
  }
  const asked = (name) => conditions.some(({ full }) => new RegExp(`\\b${name}\\b`).test(full));
  // "Has it already" turns into yes through the gift itself.
  const fills = paid.kind !== "more" && conditions.some(({ text }) =>
    /\b(?:has|owns)\w*\s*\(|\bBackpack\b/i.test(text));
  const asksHelper = conditions.some(({ text }) => /\b(?:can|may|try|take|spend|consume)\w*\s*\(/i
    .test(text));
  const marksInHelper = conditions.length > 0 && changes.some((c) => c !== paid
    && c.kind === "call" && !isGrant(c) && MARKS.test(lastName(c.target)));
  return fills || asksHelper || marksInHelper || marked.some((name) => name && asked(name));
}

// ---------------------------------------------------------------------------------------------
// Following a call into the project's own function

/** Finds `Shop.open` in Shop.luau or in this file. A bare name is looked up in this file only. */
export function findFunction(files, file, path) {
  const [method, owner] = path.split(/[.:]/).reverse();
  const named = (f) => lastName(f.name) === method;
  const here = file.functions.find((f) => f.name && named(f) && (!owner || f.name === path));
  if (here) return { file, fn: here };
  if (!owner) return null;
  const home = files.find((f) => basename(f.name).replace(/\..*$/, "") === owner);
  const fn = home?.functions.find((f) => /[.:]/.test(f.name) && named(f));
  return fn ? { file: home, fn } : null;
}

/** Grants in the handler itself and one call further, each with the conditions before it. */
export function grantsOf(files, file, fn, sent = true) {
  const own = changesIn(file, fn);
  return own.flatMap((change) => {
    const before = () => conditionsBefore(file, fn, change.at, sent);
    const inner = change.kind === "call" ? findFunction(files, file, change.target) : null;
    if (!inner || inner.fn === fn) {
      return isGrant(change) ? [{ change, conditions: before(), changes: own }] : [];
    }
    const changes = changesIn(inner.file, inner.fn);
    const first = changes.find(isGrant);
    if (!first && !isGrant(change)) return [];
    const at = first?.at ?? inner.fn.end;
    return [{ change, through: change.target, changes: [...own, ...changes],
      conditions: [...before(), ...conditionsBefore(inner.file, inner.fn, at, false)] }];
  });
}

// ---------------------------------------------------------------------------------------------
// Rules for remotes

const isMove = ({ kind, target }) => (kind === "call" ? MOVES.test(lastName(target))
  : kind === "set" && fieldNames(target).some(isGood));

/** The values by the client that change owner here: whole lists, or single items. */
function movedByClient(file, fn, changes) {
  const names = clientNames(bodyOf(file, fn), fn.params.slice(1));
  const fromClient = (text) => [...text.matchAll(/(?<![\w.])([A-Za-z_]\w*)((?:\.\w+)*)/g)]
    .filter((m) => names.includes(m[1]) && !PERSON.test(lastName(m[0]))).map((m) => m[0]);
  const moving = changes.filter(isMove);
  const loops = file.blocks.filter((b) => b.kind === "for" && b.start > fn.start && b.end <= fn.end
    && moving.some((c) => b.start < c.at && c.at < b.end));
  const lists = loops.flatMap((b) => fromClient(file.code.slice(b.head, b.start)
    .replace(/^.*?\bin\b/, "")));
  return [...new Set([...lists, ...moving.flatMap((c) => fromClient(c.value))])];
}

function tradeRule({ file, fn, name, add }) {
  const changes = changesIn(file, fn);
  const moved = movedByClient(file, fn, changes);
  const last = changes.filter(isMove).at(-1);
  if (moved.length < 2 || !last) return;
  const conditions = conditionsBefore(file, fn, last.at);
  const proven = moved.filter((m) => conditions.some(({ full }) =>
    new RegExp(`\\b${lastName(m)}\\b`).test(full)));
  const trades = /trade|swap|exchange|offer|deal/i.test(name + fn.name + bodyOf(file, fn));
  if (trades && proven.length < moved.length) {
    const named = moved.map((m) => `\`${m}\``).join(" and ");
    add("client-trade", last.at, `${named} come from the client`);
  }
}

function wornRule({ file, fn, add }) {
  const names = clientNames(bodyOf(file, fn), fn.params.slice(1));
  for (const { kind, target, value, at } of changesIn(file, fn)) {
    const sent = names.find((n) => new RegExp(`\\b${n}\\b`).test(value));
    const field = fieldNames(target).at(-1) ?? "";
    if (kind !== "set" || !sent || !WORN.test(field)) continue;
    const proven = conditionsBefore(file, fn, at).some(({ full }) => full.includes(sent));
    if (!proven) add("client-item", at, `\`${sent}\` comes from the client`);
  }
}

function unpaidRule({ file, fn, add }) {
  const names = clientNames(bodyOf(file, fn), fn.params.slice(1));
  const cost = changesIn(file, fn).find((c) => MONEY.test(fieldNames(c.target).at(-1) ?? "")
    && c.kind === "less" && !names.includes(c.value.trim()));
  if (!cost || asksForMoney(conditionsBefore(file, fn, cost.at))) return false;
  add("unpaid-purchase", cost.at, "");
  return true;
}

/** Rules for one remote. `name` is the remote's, `add` reports, `told` says what was reported. */
export function grantRules(files, { file, fn, name, add, told }) {
  tradeRule({ file, fn, name, add });
  wornRule({ file, fn, add });
  if (told() || unpaidRule({ file, fn, add })) return; // the handler has to be read anyway
  const called = `${name} ${fn.name}`;
  for (const { change, conditions, changes, through } of grantsOf(files, file, fn)) {
    const note = through ? `through \`${through}\`` : "";
    const right = change.kind === "set" || change.kind === "call";
    const real = conditions.filter(({ text }) => !COOLDOWN.test(text) || (!right
      && /cool|debounce/i.test(text)));
    const once = paysOnce(changes, conditions, change);
    const rule = OFTEN.test(called) && !once ? "reward-without-time"
      : real.length === 0 ? "free-grant" : ONCE.test(called) && !once ? "repeat-claim" : null;
    if (rule) {
      add(rule, change.at, note);
      return;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Rules for things in the world: touch, prompt, click

export const WORLD_EVENT = "\\.(?:Touched|Triggered|MouseClick)\\s*:\\s*"
  + "Connect(?:Parallel)?\\s*\\(";
const REMOVED = /:Destroy\s*\(|\.Enabled\s*=\s*false|\.CanTouch\s*=\s*false|\.Parent\s*=\s*nil/;

export function worldRules(files, file, add) {
  if (file.side === "client") return;
  for (const fn of new Set(handlersOf(file, WORLD_EVENT))) {
    for (const { change, conditions, changes, through } of grantsOf(files, file, fn, false)) {
      const code = bodyOf(file, fn);
      const gone = REMOVED.exec(code);
      const paidAt = change.at - fn.bodyStart;
      const waits = gone && new RegExp(YIELD.source).test(code.slice(paidAt, gone.index));
      if ((gone && !waits) || paysOnce(changes, conditions, change)) continue;
      add("unguarded-reward", change.at, through ? `through \`${through}\`` : "");
      break;
    }
  }
}
