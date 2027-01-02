// Runs through the code as if the data store had just failed, and sees what becomes of the player.
// It follows the value, not its name: through locals, helpers, pcall, xpcall and retries. An empty
// save that reaches the game on this way is the fault. Where it cannot be followed, it says so.
//
// Start:  no program of its own; scan.mjs imports it.
// lean: a loop runs once. A question with an unknown answer is tried both ways, MAX_RUNS at most.

import { findFunction } from "./grants.mjs";
import { parseLuau, pathOf } from "./syntax.mjs";

const MAX_RUNS = 400;
const MAX_STEPS = 20000;
const MAX_CALLERS = 3;
const LOGS = new RegExp("^(?:print|warn|tostring|tonumber|select|typeof|type|next|ipairs|pairs"
  + "|unpack|require|(?:string|math|table|os|task|utf8|debug|coroutine)\\..*)$"
  + "|log|warn|report|analytics", "i");
const THREAD = /^(?:task\.(?:spawn|defer|delay)|spawn|delay|coroutine\.wrap)$/;
// Names that say "this is an empty save". Needed only where the function is not in the files.
const EMPTY = /default|template|fresh|new|blank|empty|starter|initial|clone|copy/i;
const CONSTANT = /^[A-Z][A-Z\d_]*$/;
const ERRORS = /err|fail|log|retry|queue/i;

const UNKNOWN = { k: "?" };
const NIL = { k: "nil" };
const isFalsy = (v) => v.k === "nil" || v.k === "false";
const truth = (v) => (isFalsy(v) ? false : v.k === "?" || v.unsure ? undefined : true);

class Stop extends Error {} // the code goes no further: kicked out, endless retry
class Raised extends Error {} // an error in the game's code; pcall catches it
class Leave extends Error { // return, break
  constructor(kind, values = []) { super(kind); this.kind = kind; this.values = values; }
}

const trees = new WeakMap();
function treeOf(file) {
  if (!trees.has(file)) {
    let tree = null;
    try { tree = parseLuau(file); } catch { /* not readable: the caller says "cannot tell" */ }
    trees.set(file, tree);
  }
  return trees.get(file);
}

/** One way through the code; `choices` answers the questions nobody can answer from here. */
class Run {
  constructor(files, site, choices) {
    Object.assign(this, { files, site, choices, asked: 0, steps: 0, decided: 0, marks: new Set(),
      loaded: false, open: false, sunk: null, held: null, consulted: false });
  }

  choose() {
    if (this.asked === this.choices.length) this.choices.push(true);
    return this.choices[this.asked++];
  }

  /** The answer to a condition, and whether the failed load has decided it. */
  ask(value) {
    const known = truth(value);
    if (value.f) this.consulted = true;
    if (known !== undefined) return { yes: known, sure: Boolean(value.f) };
    if (value.taint) this.open = true;
    return { yes: this.choose(), sure: false };
  }

  // --- values

  evalAll(nodes, scope) {
    return nodes.flatMap((node, i) => (node.t === "call" && i === nodes.length - 1
      ? this.call(node, scope) : [this.eval(node, scope)]));
  }

  eval(node, scope) {
    this.steps += 1;
    if (this.steps > MAX_STEPS) throw new RangeError("too long");
    return this[`_${node.t}`]?.(node, scope) ?? UNKNOWN;
  }

  _const({ v }) { return { k: v }; }
  _text() { return { k: "text" }; }
  _table({ fields }, scope) {
    const values = fields.map(({ value }) => this.eval(value, scope));
    fields.forEach(({ key }, i) => this.mark(key, values[i]));
    return values.find((v) => v.k === "fresh") ?? { k: "table", bare: fields.length === 0,
      lost: fields.filter((_, i) => values[i].f && isFalsy(values[i])).map((f) => f.key) };
  }
  _fn(node, scope) { return { k: "fn", node, scope }; }
  _paren({ e }, scope) { return this.eval(e, scope); }
  _name({ v }, scope) { return lookUp(scope, v)?.get(v) ?? UNKNOWN; }
  _call(node, scope) { return this.call(node, scope)[0] ?? NIL; }

  _index({ o, by, key }, scope) {
    const owner = this.eval(o, scope);
    if (key && owner.lost?.includes(key)) return { k: "nil", f: true };
    if (by) this.eval(by, scope);
    if (owner.f && isFalsy(owner)) throw new Raised("index of nil");
    return owner.k === "message" ? { k: "nil", f: true } : UNKNOWN;
  }

  _sum({ parts }, scope) {
    const values = parts.map((part) => this.eval(part, scope));
    if (values.some((v) => v.f && isFalsy(v))) throw new Raised("sum with nil");
    return { k: "?", text: true };
  }

  _not({ e }, scope) {
    const v = this.eval(e, scope);
    const known = truth(v);
    return known === undefined ? { k: "?", taint: v.taint } : { k: String(!known), f: v.f };
  }

  _and({ a, b }, scope) {
    const left = this.eval(a, scope);
    if (truth(left) === false) return left;
    const right = this.eval(b, scope);
    if (truth(left) === true) return { ...right, f: right.f || (left.f && truth(right) === false) };
    return isFalsy(right) ? right : { k: "?", taint: left.taint || right.taint };
  }

  _or({ a, b }, scope) {
    const left = this.eval(a, scope);
    if (truth(left) === true) return left;
    const right = this.eval(b, scope);
    if (truth(left) === undefined) return { k: "?", taint: left.taint || right.taint };
    if (!left.f) return right;
    if (isFalsy(right)) return { ...right, f: true };
    return right.k === "true" || /^(?:compare|not|and)$/.test(b.t) ? right : this.instead(right, b);
  }

  _compare({ op, a, b }, scope) {
    const [left, right] = [this.eval(a, scope), this.eval(b, scope)];
    const same = this.isSame(left, right, [a, b]);
    if (same === undefined || !/^[~=]=$/.test(op)) {
      const empty = [left, right].some((v) => v.f && isFalsy(v));
      if (empty && !/^[~=]=$/.test(op)) throw new Raised("compared with nil");
      return { k: "?", taint: left.taint || right.taint };
    }
    return { k: String(same === (op === "==")), f: left.f || right.f };
  }

  /** Only what the failure says for certain: nil is no table, a message is not nil. */
  isSame(left, right, nodes) {
    const typed = [left, right].findIndex((v) => v.typeOf);
    if (typed >= 0) {
      const wanted = nodes[1 - typed].v;
      const real = { nil: "nil", false: "boolean", message: "string" }[[left, right][typed].typeOf];
      return wanted === undefined ? undefined : wanted === real;
    }
    const plain = /^(?:nil|true|false)$/;
    if (plain.test(left.k) && plain.test(right.k)) return left.k === right.k;
    const other = plain.test(left.k) ? right : plain.test(right.k) ? left : null;
    return other && /^(?:message|table|fresh|text|fn)$/.test(other.k) && !other.unsure
      ? false : undefined;
  }

  _if({ test, yes, no }, scope) {
    const asked = this.ask(this.eval(test, scope));
    const node = asked.yes ? yes : no;
    const value = this.eval(node, scope);
    if (!asked.sure) return value;
    if (isFalsy(value)) return { ...value, f: true };
    return value.k === "table" || (value.k === "?" && /^(?:call|name|index)$/.test(node.t))
      ? this.instead(value, node) : value;
  }

  /** What the code takes because the load failed. Is it an empty save? */
  instead(value, node) {
    if (value.k === "fresh") return value;
    const path = pathOf(node.t === "call" ? node.f : node, node.method);
    const last = path.split(".").at(-1);
    const sure = /^(?:table|text)$/.test(value.k) || EMPTY.test(path) || CONSTANT.test(last);
    return { k: "fresh", unsure: !sure, at: node.at };
  }

  // --- calls

  call(node, scope) {
    const isSite = node.at >= this.site.index && node.at <= this.site.end;
    if (isSite) this.fail();
    const { path } = node;
    if (/^x?pcall$/.test(path)) return this.protectedCall(node, scope);
    const own = this.eval(node.f, scope);
    const args = this.evalAll(node.args, scope);
    if (/^type(?:of)?$/.test(path) && args[0]?.f) {
      return [{ k: "text", typeOf: args[0].k, f: true }];
    }
    if (path === "assert" && truth(args[0] ?? NIL) === false) throw new Raised("assert");
    if (path === "error") throw new Raised("error");
    if (THREAD.test(path)) return this.thread(args);
    if (node.method === "Kick") this.kicked = true;
    if (node.method === "SetAttribute") this.mark(node.args[0]?.v, args[1]);
    const target = own.k === "fn" && !node.method ? own : this.find(path, scope);
    if (target) return this.enter(target, node.method && !target.colon ? [UNKNOWN, ...args] : args);
    return this.unknownCall(node, args);
  }

  fail() {
    this.loaded = true;
    throw new Raised("data store");
  }

  unknownCall({ path, method }, args) {
    if (path === "table.clone") return [args[0]?.k === "fresh" ? args[0] : { k: "table" }];
    if (LOGS.test(path)) return [UNKNOWN];
    const given = args.find((v) => v.k === "fresh" || (v.k === "message" && v.data));
    if (given) this.sink(given);
    const lost = args.some((v) => v.f && isFalsy(v));
    if (!/^(?:FireClient|SetAttribute|Kick)$/.test(method ?? "")) {
      // A function we cannot read may be the one that stops or marks the player.
      if (lost || (this.decided > 0 && !method && !EMPTY.test(path))) this.open = true;
    }
    return [{ k: "?", taint: lost, empty: EMPTY.test(path) }];
  }

  thread(args) {
    const target = args.find((v) => v.k === "fn");
    if (!target) return [UNKNOWN];
    try { this.enter(target, []); } catch (e) { if (!(e instanceof Raised)) throw e; }
    return [UNKNOWN];
  }

  find(path, scope) {
    if (!path) return null;
    const plain = path.replace(/^self\./, "");
    const found = findFunction(this.files, scope.file, plain);
    const node = found && treeOf(found.file)?.functions.get(found.fn.start);
    return node && { k: "fn", node, scope: rootOf(found.file), colon: found.fn.name.includes(":") };
  }

  enter({ node, scope }, args) {
    const inner = new Scope(scope);
    node.params.forEach((name, i) => inner.set(name, args[i] ?? (args.length > i ? UNKNOWN : NIL)));
    this.depth = (this.depth ?? 0) + 1;
    if (this.depth > 12) throw new RangeError("too deep");
    try {
      this.block(node.body, inner);
    } catch (leave) {
      if (!(leave instanceof Leave)) throw leave;
      return leave.values;
    } finally {
      this.depth -= 1;
      if (this.diverted > this.depth + 1) this.diverted = 0;
    }
    return [];
  }

  protectedCall(node, scope) {
    const [first, ...rest] = node.args;
    const passed = first?.t === "index" && first.at >= this.site.index && first.at <= this.site.end;
    const message = { k: "message", f: true, data: passed || first?.t !== "fn" || returns(first) };
    try {
      if (passed) this.fail();
      const target = first && (this.eval(first, scope).k === "fn" ? this.eval(first, scope)
        : this.find(pathOf(first), scope));
      if (!target) return [UNKNOWN, UNKNOWN];
      const given = this.evalAll(node.path === "xpcall" ? rest.slice(1) : rest, scope);
      return [{ k: "true" }, ...this.enter(target, given)];
    } catch (error) {
      if (!(error instanceof Raised)) throw error;
      if (this.loaded && first?.t === "fn") this.neverFilled(first.body, scope);
      return [{ k: "false", f: true }, message];
    }
  }

  /** `data = store:GetAsync(key)` did not happen: `data` still holds what it had before. */
  neverFilled(body, scope) {
    for (const { name, key } of assignedIn(body)) {
      const home = lookUp(scope, name);
      const before = home?.get(name);
      if (!before) continue;
      if (isFalsy(before)) home.set(name, { ...before, f: true });
      else if (before.bare && key) {
        home.set(name, { ...before, lost: [...(before.lost ?? []), key] });
      } else if (before.k === "table" || before.empty) home.set(name, this.held = { k: "fresh" });
    }
  }

  // --- where a value ends up

  sink(value) { this.sunk = this.sunk && !this.sunk.unsure ? this.sunk : value; }

  /** `data.Failed = true` beside the failure: somebody may ask for it before saving. */
  mark(name, value) {
    const told = value && (value.k === "true" || value.k === "false");
    if (name && told && (this.decided > 0 || value.f)) this.marks.add(name);
  }

  assign(target, value, scope, node) {
    const home = target.t === "name" && lookUp(scope, target.v);
    const isLocal = home && !home.isRoot;
    const before = home ? home.get(target.v) : UNKNOWN;
    const replaces = this.decided > 0 && !ERRORS.test(pathOf(target))
      && (target.t === "index" || !isLocal || before.f)
      && (value.k === "table" || (value.k === "?" && /^(?:call|name|index)$/.test(node?.t)
        && before.f && !value.text));
    const now = replaces ? this.instead(value, node)
      : this.decided > 0 && isFalsy(value) ? { ...value, f: true } : value;
    if (isLocal) {
      home.set(target.v, now);
      if (now.k === "fresh") this.held = now;
      return;
    }
    if (target.t === "name") lookUpRoot(scope).set(target.v, now);
    this.store(target, now);
  }

  store(target, value) {
    this.mark(target.key ?? pathOf(target).split(".").at(-1), value);
    if (value.k === "fresh") this.sink(value);
    if (value.k === "message" && value.data && this.decided === 0) this.sink(value);
    if ((value.k === "nil" && value.f) || value.lost?.length > 0) this.open = true;
  }

  // --- statements

  block(body, scope) { for (const s of body) this[`do_${s.t}`]?.(s, scope); }

  do_call({ call }, scope) { this.call(call, scope); }
  do_do({ body }, scope) { this.block(body, new Scope(scope)); }
  do_break() { throw new Leave("break"); }

  do_local({ names, values }, scope) {
    const given = this.evalAll(values, scope);
    const open = values.at(-1)?.t === "call" || values.at(-1)?.t === "rest";
    names.forEach((name, i) => {
      scope.set(name, given[i] ?? (open && !given.length ? NIL : open ? UNKNOWN : NIL));
      if (given[i]?.k === "fresh") this.held = given[i];
    });
  }

  do_assign({ targets, values }, scope) {
    const given = this.evalAll(values, scope);
    targets.forEach((t, i) => this.assign(t, given[i] ?? UNKNOWN, scope, values[i]));
  }

  do_return({ values }, scope) {
    const given = this.evalAll(values, scope);
    // `if ok then return data end` was passed by, so this nil stands for the failure.
    const failed = this.decided > 0 || this.diverted;
    throw new Leave("return", given.map((v) => (failed && isFalsy(v) ? { ...v, f: true } : v)));
  }

  do_if({ branches, last }, scope) {
    for (const [i, { test, body }] of branches.entries()) {
      const { yes, sure } = this.ask(this.eval(test, scope));
      this.decided += Number(sure);
      try {
        if (sure && !yes) this.notReached(body, scope);
        if (yes) {
          for (const other of branches.slice(i + 1)) if (sure) this.notReached(other.body, scope);
          this.block(body, new Scope(scope));
          return;
        }
        if (last && i === branches.length - 1) this.block(last, new Scope(scope));
      } finally {
        this.decided -= Number(sure);
      }
    }
  }

  /** `if ok then loaded[player] = true end`: that it is missing is a mark as well. */
  notReached(body, scope) {
    this.neverFilled(body, scope);
    if (statementsIn(body).some((s) => s.t === "return")) this.diverted = (this.depth ?? 0) + 1;
    for (const s of body) {
      if (s.t === "assign" && s.targets[0].t === "index" && s.values[0].t === "const") {
        this.mark(s.targets[0].key ?? pathOf(s.targets[0]).split(".").at(-1), { k: s.values[0].v });
      } else if (s.t === "call" && s.call.method === "SetAttribute") {
        this.mark(s.call.args[0]?.v, { k: s.call.args[1]?.v });
      }
    }
  }

  loop(body, scope) {
    try {
      this.block(body, scope);
    } catch (leave) {
      if (!(leave instanceof Leave) || leave.kind !== "break") throw leave;
      return true;
    }
    return false;
  }

  do_for({ names, from, body }, scope) {
    this.evalAll(from, scope);
    if (!this.choose()) return;
    const inner = new Scope(scope);
    for (const name of names) inner.set(name, UNKNOWN);
    this.loop(body, inner);
  }

  do_while({ test, body }, scope) {
    if (!this.ask(this.eval(test, scope)).yes || this.loop(body, new Scope(scope))) return;
    if (truth(this.eval(test, scope)) === true) throw new Stop("goes round until it works");
  }

  do_repeat({ body, test }, scope) {
    const inner = new Scope(scope); // `until` sees the locals of the body
    if (this.loop(body, inner)) return;
    if (truth(this.eval(test, inner)) === false) throw new Stop("goes round until it works");
  }
}

class Scope extends Map {
  constructor(outer, file = outer.file) { super(); this.outer = outer; this.file = file; }
}

function rootOf(file) {
  const root = new Scope(null, file);
  root.isRoot = true;
  return root;
}

function lookUp(scope, name) {
  for (let s = scope; s; s = s.outer) if (s.has(name)) return s;
  return null;
}

function lookUpRoot(scope) {
  let s = scope;
  while (s.outer) s = s.outer;
  return s;
}

/** All statements of a body, also those in branches and loops, but not in inner functions. */
const statementsIn = (body) => body.flatMap((s) => [s, ...statementsIn([
  ...(Array.isArray(s.body) ? s.body : []), ...(s.branches ?? []).flatMap((b) => b.body),
  ...(s.last ?? [])])]);
/** The names a body writes to; `key` for a field of a table, as in `result.data = ...`. */
const assignedIn = (body) => statementsIn(body).flatMap((s) => s.targets ?? [])
  .map((t) => (t.t === "index" ? { name: t.o.v, key: t.key } : { name: t.v }))
  .filter((t) => t.name);
const returns = (fn) => statementsIn(fn.body).some((s) => s.t === "return" && s.values.length > 0);

// ---------------------------------------------------------------------------------------------
// From one load to the functions that wait for it

/** The function in which the load belongs: not the piece of code given to pcall or a helper. */
function startOf(tree, index) {
  const around = [...tree.functions.values()].filter((f) => f.at < index && index < f.end)
    .sort((a, b) => b.at - a.at);
  return around.find((f) => !tree.calls.some((c) => c.args.includes(f) && !THREAD.test(c.path)
    && !/^(?:Connect|ConnectParallel|Once|BindToClose)$/.test(c.method ?? ""))) ?? tree.main;
}

function runOnce(files, site, entry, choices) {
  const run = new Run(files, site, choices);
  const scope = new Scope(rootOf(entry.file));
  for (const name of entry.fn.params) scope.set(name, UNKNOWN);
  try {
    run.block(entry.fn.body, scope);
    run.sunk ??= run.held;
  } catch (error) {
    if (error instanceof Leave) run.returned = error.values;
    else if (error instanceof Raised) run.raised = true;
    else if (error instanceof RangeError) run.lost = true;
    else if (!(error instanceof Stop)) throw error;
  }
  return run;
}

function allRuns(files, site, entry) {
  const runs = [];
  let choices = [];
  while (runs.length < MAX_RUNS) {
    const run = runOnce(files, site, entry, choices);
    runs.push(run);
    choices = run.choices.slice(0, run.asked);
    while (choices.length > 0 && !choices.at(-1)) choices.pop();
    if (choices.length === 0) return runs;
    choices[choices.length - 1] = false;
  }
  runs.at(-1).lost = true;
  return runs;
}

/** True if the project asks for a mark such as `loadFailed` anywhere. */
const isAsked = (files, name) => files.some((f) => new RegExp(
  `\\b(?:if|and|or|not|while|until|assert)\\b[^\\n]*\\b${name}\\b`
  + "(?![\\w.]*(?:\\[[^\\]]*\\])?\\s*=(?!=))").test(f.text));

/** What one run says: "bad", "open", "up" (the caller decides) or "fine". */
function verdictOf(files, run) {
  if (run.lost) return "open";
  if (!run.loaded) return "unseen";
  const marked = [...run.marks].some((name) => isAsked(files, name));
  const back = run.returned ?? [];
  const told = back.some((v) => v.f && (isFalsy(v) || v.data));
  const given = back.find((v) => v.k === "fresh");
  if (!told && given) run.sunk ??= given;
  if (run.sunk && !marked) return run.open || run.kicked || run.sunk.unsure ? "open" : "bad";
  if (run.raised || told || given) return "up";
  return run.open || (!run.consulted && !run.returned) ? "open" : "fine";
}

function callersOf(files, { file, fn }) {
  const own = file.functions.find((f) => f.start === fn.at);
  if (!own?.name) return [];
  const name = own.name.split(/[.:]/).at(-1);
  const isOwn = (f, path) => path.split(".").at(-1) === name
    && findFunction(files, f, path.replace(/^self\./, ""))?.fn === own;
  return files.flatMap((f) => {
    const tree = treeOf(f);
    if (!tree) return new RegExp(`\\b${name}\\b`).test(f.code) ? [null] : [];
    const places = tree.calls.flatMap((c) => [
      ...(isOwn(f, c.path) ? [c] : []),
      ...c.args.filter((a) => /^(?:name|index)$/.test(a.t) && isOwn(f, pathOf(a)))]);
    return [...new Set(places.map((place) => startOf(tree, place.at)))]
      .map((caller) => ({ file: f, fn: caller }));
  });
}

/** "bad", "open" or "fine" for a load at `site`, with the entries it went through. */
function follow(files, site, entry, seen = []) {
  const path = [...seen, entry];
  const verdicts = allRuns(files, site, entry).map((run) => verdictOf(files, run));
  const says = (v) => verdicts.includes(v);
  if (says("bad")) return { verdict: "bad", path };
  const open = { verdict: "open", path };
  if (says("open") || !verdicts.some((v) => v !== "unseen")) return open;
  if (!says("up")) return { verdict: "fine", path };
  const callers = callersOf(files, entry);
  if (callers.includes(null)) return open; // a file that could not be read may call it too
  const named = entry.file.functions.some((f) => f.start === entry.fn.at && f.name);
  if (callers.length === 0) return named ? open : { verdict: "fine", path };
  if (seen.length >= MAX_CALLERS) return open;
  const next = callers.filter((c) => !path.some((p) => p.fn === c.fn))
    .map((caller) => follow(files, site, caller, path));
  return next.find((n) => n.verdict === "bad") ?? next.find((n) => n.verdict === "open")
    ?? { verdict: "fine", path };
}

/** What a failed load at `index` leads to: { verdict, path }. */
export function afterFailedLoad(files, file, index) {
  const tree = treeOf(file);
  if (!tree) return { verdict: "open", path: [] };
  const call = /^\w+\s*[:.]\s*\w+\s*\(?/.exec(file.code.slice(index));
  return follow(files, { index, end: index + call[0].length }, { file, fn: startOf(tree, index) });
}
