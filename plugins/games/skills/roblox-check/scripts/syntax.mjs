// Reads masked Luau into a tree, so that loads.mjs can run through it. Types are skipped.
//
// Start:  no program of its own; loads.mjs imports it.
// lean: the text in backticks is one string; what stands in its braces is not read.

const TOKEN = new RegExp("[A-Za-z_]\\w*|0[xXbB][\\w]+|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][-+]?\\d+)?"
  + "|\\.\\.\\.|\\.\\.=|//=|\\.\\.|//|::|->|[-+*/%^=~<>]=|\"[^\"]*\"|'[^']*'|`[^`]*`"
  + "|\\[=*\\[|\\S", "g");
const LEVELS = [["or"], ["and"], ["<", ">", "<=", ">=", "~=", "=="], [".."], ["+", "-"],
  ["*", "/", "//", "%"]];
const CLOSING = new Set(["end", "else", "elseif", "until"]);

export function parseLuau(file) {
  // Long strings are blank in `code`; in `text` their opening bracket still shows where they are.
  const tokens = [...file.code.matchAll(TOKEN)].map((m) => ({ v: m[0], at: m.index }));
  for (const m of file.text.matchAll(/\[(=*)\[[^]*?]\1]/g)) {
    if (/\S/.test(file.code.slice(m.index, m.index + m[0].length))) continue;
    tokens.push({ v: '""', at: m.index });
  }
  tokens.sort((a, b) => a.at - b.at);
  const calls = [];
  const functions = new Map();
  let i = 0;
  let inside = null;
  const peek = (ahead = 0) => tokens[i + ahead]?.v;
  const at = () => tokens[i]?.at ?? file.code.length;
  const take = (v) => {
    const fits = i < tokens.length && peek() === v;
    i += Number(fits);
    return fits;
  };
  const need = (v) => {
    if (!take(v)) throw new SyntaxError(`${file.name}: ${v} expected at ${at()}`);
  };
  const word = () => {
    if (!/^[A-Za-z_]/.test(peek() ?? "")) throw new SyntaxError(`${file.name}: name at ${at()}`);
    return tokens[i++].v;
  };

  function skipBalanced(open, close) {
    need(open);
    for (let depth = 1; depth > 0; i += 1) {
      if (i >= tokens.length) throw new SyntaxError(`${file.name}: ${close} missing`);
      depth += Number(peek() === open) - Number(peek() === close);
    }
  }

  function skipSimpleType() {
    take("...");
    if (peek() === "(") skipBalanced("(", ")");
    else if (peek() === "{") skipBalanced("{", "}");
    else i += 1;
    while (take(".")) i += 1;
    if (peek() === "(") skipBalanced("(", ")"); // typeof(x)
    if (peek() === "<") skipBalanced("<", ">");
    while (peek() === "?") i += 1;
    if (take("->")) skipType();
  }

  function skipType() {
    take("|");
    do skipSimpleType(); while (take("|") || take("&"));
  }

  const list = (read) => {
    const items = [read()];
    while (take(",")) items.push(read());
    return items;
  };
  const typedName = () => {
    const name = word();
    if (take(":")) skipType();
    if (take("<")) { i += 1; need(">"); } // <const>
    return name;
  };

  function functionRest(start) {
    if (peek() === "<") skipBalanced("<", ">");
    need("(");
    const params = [];
    while (!take(")")) {
      params.push(peek() === "..." ? "..." : typedName());
      if (take("...") && take(":")) skipType();
      take(",");
    }
    if (take(":")) skipType();
    const node = { t: "fn", at: start, params, outer: inside };
    functions.set(start, node);
    inside = node;
    node.body = block();
    inside = node.outer;
    node.end = at();
    need("end");
    return node;
  }

  function table() {
    need("{");
    const fields = [];
    while (!take("}")) {
      let key = null;
      if (take("[")) { expression(); need("]"); need("="); } else if (peek(1) === "=") {
        key = word();
        need("=");
      }
      fields.push({ key, value: expression() });
      if (!take(",")) take(";");
    }
    return { t: "table", fields };
  }

  function choice() {
    const test = expression();
    need("then");
    const yes = expression();
    if (take("elseif")) return { t: "if", test, yes, no: choice() };
    need("else");
    return { t: "if", test, yes, no: expression() };
  }

  function atom() {
    const start = at();
    const v = peek();
    if (v === "{") return table();
    if (take("function")) return functionRest(start);
    if (take("if")) return choice();
    if (take("(")) {
      const inner = expression();
      need(")");
      return { t: "paren", e: inner, at: start };
    }
    i += 1;
    if (v === undefined) throw new SyntaxError(`${file.name}: ends too early`);
    if (/^(?:nil|true|false)$/.test(v)) return { t: "const", v };
    if (/^["'`\d]|^\.\.\.$/.test(v)) {
      return { t: v === "..." ? "rest" : "text", at: start,
        v: file.text.slice(start + 1, start + v.length - 1) };
    }
    if (!/^[A-Za-z_]/.test(v) || CLOSING.has(v)) {
      throw new SyntaxError(`${file.name}: ${v} at ${start}`);
    }
    return { t: "name", v, at: start };
  }

  function callOf(f, method) {
    const start = at();
    let args;
    if (take("(")) {
      args = peek() === ")" ? [] : list(expression);
      need(")");
    } else args = [peek() === "{" ? table() : atom()];
    const node = { t: "call", f, method, args, at: start, inside, path: pathOf(f, method) };
    calls.push(node);
    return node;
  }

  function suffixed() {
    let e = atom();
    if (!/^(?:name|paren)$/.test(e.t)) return e;
    for (;;) {
      const start = at();
      if (take(".")) e = { t: "index", o: e, key: word(), at: start };
      else if (take("[")) {
        e = { t: "index", o: e, by: expression(), at: start };
        need("]");
      } else if (take(":")) {
        const method = word();
        e = callOf(e, method);
      } else if (peek() === "(" || /^["'`{]/.test(peek() ?? "")) e = callOf(e, null);
      else return e;
    }
  }

  function unary() {
    if (take("not")) return { t: "not", e: unary() };
    if (take("-") || take("#")) return { t: "sum", parts: [unary()] };
    let e = suffixed();
    while (take("::")) skipType();
    if (take("^")) e = { t: "sum", parts: [e, unary()] };
    return e;
  }

  function expression(level = 0) {
    if (level === LEVELS.length) return unary();
    let left = expression(level + 1);
    while (LEVELS[level].includes(peek())) {
      const op = tokens[i++].v;
      const right = expression(level + 1);
      left = level < 2 ? { t: op, a: left, b: right }
        : level === 2 ? { t: "compare", op, a: left, b: right }
          : { t: "sum", parts: [left, right] };
    }
    return left;
  }

  function ifStatement() {
    const branches = [];
    let last = null;
    do {
      const test = expression();
      need("then");
      branches.push({ test, body: block() });
    } while (take("elseif"));
    if (take("else")) last = block();
    need("end");
    return { t: "if", branches, last };
  }

  function forStatement() {
    const names = list(typedName);
    if (!take("in")) need("=");
    const from = list(expression);
    need("do");
    const body = block();
    need("end");
    return { t: "for", names, from, body };
  }

  function localStatement() {
    if (take("function")) {
      const start = tokens[i - 1].at;
      const name = word();
      return { t: "local", names: [name], values: [functionRest(start)] };
    }
    const names = list(typedName);
    return { t: "local", names, values: take("=") ? list(expression) : [] };
  }

  function typeStatement() {
    word();
    if (peek() === "<") skipBalanced("<", ">");
    need("=");
    skipType();
    return { t: "none" };
  }

  function bodyUntil(read) {
    const body = block();
    need("end");
    return { ...read, body };
  }

  const WORDS = {
    local: localStatement,
    if: ifStatement,
    for: forStatement,
    while: () => {
      const test = expression();
      need("do");
      return bodyUntil({ t: "while", test });
    },
    do: () => bodyUntil({ t: "do" }),
    repeat: () => {
      const body = block();
      need("until");
      return { t: "repeat", body, test: expression() };
    },
    return: () => {
      const isBare = peek() === undefined || peek() === ";" || CLOSING.has(peek());
      return { t: "return", values: isBare ? [] : list(expression) };
    },
    break: () => ({ t: "break" }),
    function: () => {
      const start = tokens[i - 1].at;
      word();
      while (take(".") || take(":")) word();
      functionRest(start);
      return { t: "none" };
    },
  };

  function statement() {
    const start = at();
    const v = peek();
    if (v === "export" && peek(1) === "type") i += 1;
    if (peek() === "type" && /^[A-Za-z_]/.test(peek(1) ?? "")) { i += 1; return typeStatement(); }
    if (v === "continue" && !/^[.:=([,]/.test(peek(1) ?? "")) { i += 1; return { t: "break" }; }
    if (Object.hasOwn(WORDS, v)) { i += 1; return { ...WORDS[v](), at: start }; }
    const first = suffixed();
    const targets = [first];
    while (take(",")) targets.push(suffixed());
    if (take("=")) return { t: "assign", targets, values: list(expression), at: start };
    if (/^(?:[-+*/%^]|\.\.|\/\/)=$/.test(peek() ?? "")) {
      i += 1;
      const sum = { t: "sum", parts: [first, expression()] };
      return { t: "assign", targets, values: [sum], at: start };
    }
    if (first.t !== "call") throw new SyntaxError(`${file.name}: statement at ${start}`);
    return { t: "call", call: first, at: start };
  }

  function block() {
    const body = [];
    while (i < tokens.length && !CLOSING.has(peek())) {
      if (!take(";")) body.push(statement());
    }
    return body;
  }

  const body = block();
  if (i < tokens.length) throw new SyntaxError(`${file.name}: ${peek()} at ${at()}`);
  return { main: { t: "fn", at: -1, params: [], body, outer: null }, functions, calls };
}

/** `Data.get` and `self.load` for a call, `cache` for `cache[player]`. */
export function pathOf(node, method) {
  const own = node.t === "name" ? node.v
    : node.t === "index" ? `${pathOf(node.o)}${node.key ? `.${node.key}` : ""}` : "";
  return method ? `${own}.${method}` : own;
}
