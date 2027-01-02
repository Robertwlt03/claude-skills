// Reads Luau without running it: blanks out what is not code, then finds functions and blocks.
//
// Start:  no program of its own; scan.mjs and its helpers import it.

const LONG_OPEN = /^\[(=*)\[/;
export const blank = (text) => text.replace(/[^\n]/g, " ");

function stringEnd(src, i) {
  for (let j = i + 1; j < src.length; j += 1) {
    if (src[j] === "\\") { // `\z` also swallows the line breaks after it
      const skipped = src[j + 1] === "z" ? /^\s*/.exec(src.slice(j + 2, j + 500))[0].length : 0;
      j += 1 + skipped;
    }
    else if (src[j] === src[i] || (src[j] === "\n" && src[i] !== "`")) return j;
  }
  return src.length;
}

/** `code` has comments and string contents blanked, `text` only the comments. Same positions. */
export function mask(src) {
  let code = "";
  let text = "";
  for (let i = 0; i < src.length;) {
    const comment = src.startsWith("--", i);
    const long = LONG_OPEN.exec(src.slice(comment ? i + 2 : i, i + 40));
    let end = i + 1;
    if (long) {
      const close = src.indexOf(`]${long[1]}]`, i);
      end = close < 0 ? src.length : close + long[1].length + 2;
    } else if (comment) {
      const line = src.indexOf("\n", i);
      end = line < 0 ? src.length : line;
    } else if (/["'`]/.test(src[i])) {
      end = Math.min(stringEnd(src, i) + 1, src.length);
    }
    const part = src.slice(i, end);
    const plain = !comment && !long && part.length === 1;
    const quoted = part.length > 1 && !comment && !long;
    text += comment ? blank(part) : part;
    code += plain ? part : quoted ? part[0] + blank(part.slice(1, -1)) + part.at(-1) : blank(part);
    i = end;
  }
  return { code, text };
}

export function matchParen(code, open, [opens, closes] = "()") {
  let depth = 0;
  for (let i = open; i < code.length; i += 1) {
    if (code[i] === opens) depth += 1;
    else if (code[i] === closes && (depth -= 1) === 0) return i;
  }
  return code.length;
}

export function splitTop(list) {
  const parts = [""];
  let depth = 0;
  for (const c of list.replace(/->/g, "  ")) {
    if ("({[<".includes(c)) depth += 1;
    else if (")}]>".includes(c)) depth -= 1;
    if (c === "," && depth === 0) parts.push("");
    else parts[parts.length - 1] += c;
  }
  return parts.map((p) => p.trim()).filter(Boolean);
}

function functionAt(code, start) {
  const head = /^function\s*([\w.:]*)\s*(?:<[^(]*>)?\s*\(/.exec(code.slice(start, start + 300));
  const open = head ? start + head[0].length - 1 : start;
  const close = matchParen(code, open);
  const before = code.slice(Math.max(0, start - 300), start);
  const assigned = /([\w.]+)\s*(?::[^=\n]*)?=\s*$/.exec(before);
  return {
    start, end: code.length, before, bodyStart: close + 1,
    name: head?.[1] || assigned?.[1] || "",
    params: splitTop(code.slice(open + 1, close)).map((p) => /^[\w.]+/.exec(p)?.[0] ?? ""),
  };
}

/**
 * All blocks with `kind`, `start` and `end`; a function also has its name and parameters. An `if`
 * used as a value has no `end`, so it is told apart. `head` is where the loop's keyword stands.
 */
function blocksOf(code) {
  const found = [];
  const open = [];
  let loop = null; // a `while` or `for` whose `do` has not come yet
  let valueBranch = false; // the last then/else belonged to an if used as a value
  const push = (block) => open.push(block) && found.push(block);
  const words = /\b(function|if|then|else|elseif|while|for|do|repeat|end|until)\b/g;
  for (const m of code.matchAll(words)) {
    const word = m[1];
    const top = open.at(-1);
    const block = { kind: word, start: m.index, head: m.index, end: code.length };
    if (word === "function") {
      push({ kind: word, ...functionAt(code, m.index) });
    } else if (word === "if") {
      const before = code.slice(Math.max(0, m.index - 60), m.index).trimEnd();
      const branch = /\b(then|else)$/.test(before);
      const value = branch ? valueBranch : /(?:[=(,{[+\-*/%^<>~]|\b(?:return|and|or|not|in)|\.\.)$/
        .test(before);
      if (value) open.push("value");
      else push(block);
    } else if (word === "while" || word === "for") {
      loop = block;
    } else if (word === "do") {
      push(loop ? { ...loop, start: m.index } : block);
      loop = null;
    } else if (word === "repeat") {
      push(block);
    } else if (word === "then" || word === "elseif") {
      valueBranch = top === "value";
    } else if (word === "else") {
      valueBranch = top === "value";
      if (valueBranch) open.pop();
    } else {
      const closed = open.pop();
      if (closed?.kind) closed.end = m.index;
    }
  }
  return found;
}

export const functionsOf = (code) => blocksOf(code).filter((b) => b.params);

const KEY = "(?:([A-Za-z_]\\w*)|\\[\\s*[\"']([^\"']+)[\"']\\s*])\\s*=\\s*";

/** Tables written out in the code. One that a module returns directly is called `module`. */
function tablesOf(code) {
  const opening = /(?:([\w.]+)[ \t]*(?::[^=\n]*)?=\s*|\breturn\s*)\{/g;
  return [...code.matchAll(opening)].map((m) => {
    const start = m.index + m[0].length - 1;
    return { name: m[1] ?? "module", start, end: matchParen(code, start, "{}") };
  });
}

/** Gives `{ Buy = function() end }` in `local handlers` the name `handlers.Buy`. */
function nameTableFunctions(functions, tables, text) {
  const entry = new RegExp(`[{,;]\\s*${KEY}$`);
  for (const fn of functions) {
    const table = tables.filter((t) => t.start < fn.start && fn.start < t.end).at(-1);
    const key = table && entry.exec(text.slice(Math.max(table.start, fn.start - 300), fn.start));
    if (key) fn.name = `${table.name}.${key[1] ?? key[2]}`;
  }
}

/** Functions put into a table by name: `{ Sell = onSell }` and `handlers.Sell = onSell`. */
function aliasesOf(code, text, tables) {
  const named = new RegExp(`^${KEY}([A-Za-z_][\\w.]*)$`);
  const inTables = tables.flatMap(({ name, start, end }) =>
    splitTop(text.slice(start + 1, end)).map((part) => named.exec(part)).filter(Boolean)
      .map((m) => ({ name: `${name}.${m[1] ?? m[2]}`, to: m[3] })));
  const lines = /^[ \t]*(\w+)(?:\.(\w+)|\[["'](\w+)["']])[ \t]*=[ \t]*([A-Za-z_][\w.]*)[ \t]*;?$/gm;
  return [...inTables, ...[...text.matchAll(lines)]
    .map((m) => ({ name: `${m[1]}.${m[2] ?? m[3]}`, to: m[4] }))];
}

/** One source file, ready for the rules. */
export function parseFile(name, source, side = "server", visible = side !== "server") {
  const src = source.replace(/\r\n?/g, "\n"); // files written on Windows
  const { code, text } = mask(src);
  const lineStarts = [0, ...[...src.matchAll(/\n/g)].map((m) => m.index + 1)];
  const lineAt = (index) => lineStarts.findLastIndex((s) => s <= index) + 1;
  const blocks = blocksOf(code);
  const functions = blocks.filter((b) => b.params);
  const tables = tablesOf(code);
  nameTableFunctions(functions, tables, text);
  return { name, side, visible, code, text, lineAt, blocks, functions,
    aliases: aliasesOf(code, text, tables) };
}

export const bodyOf = (file, fn) => file.code.slice(fn.bodyStart, fn.end);
export const around = (file, index) =>
  file.functions.filter((f) => f.start < index && index < f.end);

export function lineText(source, index) {
  const start = source.lastIndexOf("\n", index - 1) + 1;
  const end = source.indexOf("\n", index);
  return source.slice(start, end < 0 ? source.length : end);
}
