// Finds the functions a player can reach (remotes, prompts, touches) and what the client sent them.
//
// Start:  no program of its own; scan.mjs and its helpers import it.

import { basename } from "node:path";

import { splitTop } from "./luau.mjs";

export const MONEY = new RegExp("coin|cash|gold|gem|money|balance|currency|credit|diamond|token"
  + "|wallet|price|cost", "i");
export const PROGRESS = /(?:level|xp|exp|wins|kills|rank)$/i;
export const PLACE_CHECK = /Magnitude|Raycast|[a-z]cast\s*\(|dist|range|reach/i;
// "rate" also stands in crate, generate and iterate.
export const RATE_LIMIT = new RegExp("cool|(?<!c|gene|ope|ite|sepa|deco)rate|limit|clock"
  + "|throttl|debounce|bucket|allow|last[A-Z]|busy", "i");
export const YIELD = /\btask\.wait\s*\(|:\s*(?:\w+Async|InvokeClient|Wait|WaitForChild)\s*\(/g;
export const OWN_THREAD = /(?:task\.(?:spawn|defer|delay)|:\s*(?:Connect|Once))\s*\([^()]*$/;

// `Connect(limited(5, handler))`
export const WRAPPED = "\\s*(?:[\\w.:]+\\s*\\((?:[^()\\n]*,)?\\s*)?";
export const FIRED = "\\.OnServerEvent\\s*:\\s*(?:Connect|Once|ConnectParallel)\\s*\\(";
export const INVOKED = "\\.OnServerInvoke\\s*=";

/** Names of functions given to an event. */
export function passedNames(file, connect) {
  const byName = new RegExp(`${connect}${WRAPPED}([\\w.]+)[ \\t]*(?:[)\\n;]|$)`, "g");
  return [...file.code.matchAll(byName)].filter((m) => !/\bfunction\b/.test(m[0])).map((m) => {
    // `for name, handler in handlers do ... Connect(handler)` connects every function in the table.
    const table = new RegExp(`\\bfor\\s+\\w+\\s*,\\s*${m.at(-1)}\\s+in\\s+`
      + "(?:pairs\\s*\\(\\s*)?(\\w+)").exec(file.code)?.[1];
    return table ? `${table}.*` : m.at(-1);
  });
}

/** Functions connected to an event: written in place or passed by name. */
export function handlersOf(file, connect) {
  const inPlace = file.functions.filter((f) => new RegExp(`${connect}${WRAPPED}$`).test(f.before));
  const names = passedNames(file, connect);
  return [...inPlace, ...file.functions.filter((f) => f.name && names.includes(f.name))];
}

/** True if `name`, such as `Shop.sell` or `handlers.*`, means the function `path` in this file. */
function isNamed(file, path, name) {
  const module = basename(file.name).replace(/\..*$/, "").toLowerCase();
  const [method, table] = path.split(/[.:]/).reverse();
  const [wanted, owner] = name.split(".").reverse();
  return Boolean(table && owner) && (wanted === method || wanted === "*")
    && (owner === table || owner.toLowerCase() === module);
}

/** Functions of this file that another file connects, such as `Connect(Shop.sell)`. */
export function connectedElsewhere(file, names = []) {
  return file.functions.filter((f) => names.some((name) => isNamed(file, f.name, name)));
}

/** The names, and for each table or field also the functions that were put there by name. */
export function withAliases(files, names) {
  const behind = files.flatMap((file) => file.aliases
    .filter((alias) => names.some((name) => isNamed(file, alias.name, name))).map((a) => a.to));
  return [...new Set([...names, ...behind])];
}

/** Every function name that is connected to a remote somewhere. */
export const connectedNames = (files) => withAliases(files,
  files.flatMap((f) => [...passedNames(f, FIRED), ...passedNames(f, INVOKED)]));

/** Handlers of remotes: connected directly, or given by name to a router such as `Router.on`. */
export function remoteHandlers(file, outside) {
  if (file.side === "client") return [];
  const router = /[.:](?:on|bind|handle|listen|register)\w*\(\s*["'][^"'\n]*["']\s*,[^()]*$/i;
  const direct = new Set([
    ...handlersOf(file, FIRED), ...handlersOf(file, INVOKED), ...connectedElsewhere(file, outside),
    ...file.functions.filter((f) => f.name && !/[.:]/.test(f.name) && outside?.includes(f.name)
      && f.params.length > 0),
  ]);
  const routed = file.functions
    .filter((f) => /^(player|plr)$/.test(f.params[0]) && router.test(f.before));
  return [...[...direct].map((fn) => ({ fn, routed: false })),
    ...routed.map((fn) => ({ fn, routed: true }))];
}

/** Names in a handler that hold what the client sent: parameters and plain copies of them. */
export function clientNames(body, sent) {
  const names = sent.filter((p) => p && p !== "...");
  const assigned = [...body.matchAll(/\blocal\s+(\w[^=\n]*?)\s*=\s*([^\n;]+)/g)]
    .flatMap(([, left, right]) => {
      const values = splitTop(right);
      return splitTop(left).map((name, i) => [/^\w+/.exec(name)?.[0], values[i] ?? ""]);
    });
  for (let i = 0; i < names.length; i += 1) {
    // also `d and d.amount`, `if d then d.amount else 0` and `d["amount"]`
    const copy = new RegExp("^(?:[\\w.]+\\s+and\\s+|if\\b.*?\\bthen\\s+)?"
      + "(?:(?:tonumber|tostring|math\\.\\w+)\\s*\\()?"
      + `\\s*${names[i]}(?:\\.\\w+|\\[[^\\]]*\\])*\\s*\\)?\\s*(?:$|(?:or|else)\\b)`);
    for (const [name, value] of assigned) {
      if (name && copy.test(value) && !names.includes(name)) names.push(name);
    }
  }
  return names;
}

// `isNumber(n)` lets -100 and NaN through, `isFinite(n)` lets -100 through.
const TYPE_ONLY = "(?!_?(?:[Nn]um(?:ber)?|[Ss]tr(?:ing)?|[Ii]nt(?:eger)?|[Tt]able|[Bb]ool(?:ean)?"
  + "|[Ii]nstance|[Tt]ype|[Nn]a[Nn]|[Ff]inite)\\b)";

/** True if the code before the use checks the value itself or hands it to a checking function. */
export function isChecked(before, name) {
  const value = `\\b${name}(?:\\.\\w+)*`;
  const has = (pattern) => new RegExp(pattern).test(before);
  if (has(`\\b(?:[Cc]an|[Cc]heck${TYPE_ONLY}|[Vv]alid|[Vv]erify|[Ii]s${TYPE_ONLY}[A-Z_])\\w*`
    + `\\s*\\([^()\\n]*${value}`)
    || has(`\\bif\\b[^\\n]*\\w\\[\\s*${value}\\s*\\]`)) return true;
  // `not (n >= 1 and n <= 50)` is true for NaN, so it stops everything at once.
  if (has(`\\bnot\\s*\\([^()\\n]*${value}\\s*>=?\\s*[01]\\b(?![.\\d])[^()\\n]*${value}\\s*<=?`)) {
    return true;
  }
  const lower = has(`${value}\\s*[<>]=?\\s*[01]\\b(?![.\\d])`);
  const floor = `math\\.floor\\s*\\(\\s*${value}\\s*\\)`; // only a comparison with it stops NaN
  const finite = has(`[iI]s_?(?:[fF]inite|[Nn]a[Nn])\\s*\\(\\s*${value}`
    + `|${value}\\s*[~=]=\\s*(?:${value}|${floor})|${floor}\\s*[~=]=|${value}\\s*%\\s*1\\b`);
  return lower && finite;
}

/** What a remote is called where its handler is connected, or the word given to a router. */
export function remoteName(files, { file, fn }) {
  const last = (expression) => {
    const found = [...expression.matchAll(/["'](\w[^"'\n]*)["']|([A-Za-z_]\w*)/g)].at(-1);
    return found?.[1] ?? found?.[2] ?? "";
  };
  const connected = /([^\n;=]*)\.OnServer(?:Event|Invoke)\b[^\n]*$/;
  const before = file.text.slice(Math.max(0, fn.start - 200), fn.start);
  const inPlace = connected.exec(before)?.[1];
  if (inPlace) return last(inPlace);
  const method = fn.name.split(/[.:]/).at(-1);
  const byName = method && new RegExp("([^\\n;=]*)(?:"
    + `${FIRED}|${INVOKED})${WRAPPED}(?:\\w+[.:])*${method}\\b`);
  const outside = byName && files.map((f) => byName.exec(f.text)?.[1]).find(Boolean);
  if (outside) return last(outside);
  return /["']([^"'\n]*)["']\s*,[^()]*$/.exec(before)?.[1] ?? method;
}
