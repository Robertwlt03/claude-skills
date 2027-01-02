// Lists what a skill or plugin could do once installed, without running any of it: what starts on
// its own, network calls, secrets and user data it reads, changes outside its folder, decoded or
// built code, text aimed at the reviewer, hidden text and invisible characters, and its size.
//
// Start:  node scan.mjs <folder>   (step 3 of skill-audit; reads files, never runs them)
// Needs:  Node 18 or later. Exit 0 after a scan, findings or not; 2 on bad input.

import {
  existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, statSync,
} from "node:fs";
import { join, relative } from "node:path";
import { argv, exit } from "node:process";
import { fileURLToPath } from "node:url";

const anyOf = (parts, flags = "") => new RegExp(parts.join("|"), flags);

// Each rule: label, pattern, and optionally which files it applies to (default: every text file).
const RULES = [
  ["runs on its own", /"(hooks|mcpServers|lspServers|monitors|dependencies|channels)"\s*:/,
    /\.json$/],
  ["runs on its own", anyOf([
    '"(Pre|Post)ToolUse"', '"Session(Start|End)"', '"UserPromptSubmit"', '"Stop"',
    '"PreCompact"', '"Notification"', '"SubagentStop"', '"PreSkillShellCommand"',
  ])],
  ["runs on its own", /"type"\s*:\s*"(command|http|agent|prompt|mcp_tool)"/],
  ["runs on its own", /"(pre|post)?install"\s*:|"prepare"\s*:/, /package\.json$/],
  ["runs on its own", /^\s*!`|^```!/, /\.md$/],
  ["grants itself tools", /^(allowed-tools|hooks|context|agent|shell|model)\s*:/, /\.md$/],
  ["grants itself tools", anyOf([
    "bypassPermissions", "dangerously-skip-permissions", "skipDangerousModePermissionPrompt",
    '"defaultMode"',
  ])],
  ["fetches code", anyOf([
    '\\b(npx|uvx|bunx|pipx)(\\s|")', "@latest\\b", "\\bpip3? install\\b",
    "\\bnpm (i|install|exec)\\b", "\\bgo install\\b", "\\.mcpb\\b", "\\.dxt\\b",
  ])],
  ["network", anyOf([
    "\\b(curl|wget|ncat|nc|socat|telnet|scp|rsync|ftp|nslookup|dig)\\s+[-\\w$\"'~./:]",
    "/dev/(tcp|udp)/", "\\bfetch\\(", "XMLHttpRequest", "WebSocket", "sendBeacon",
    "\\brequests\\.(get|post|put|patch)", "urllib", "http\\.client", "aiohttp", "httpx",
    "\\bsocket\\.", "Invoke-(WebRequest|RestMethod)", "net\\.connect", "https?\\.request",
  ])],
  ["secrets and user data", anyOf([
    "\\.ssh\\b", "\\bid_(rsa|ecdsa|ed25519)", "\\.aws/", "\\.netrc", "\\.npmrc", "\\.pypirc",
    "\\.git-credentials", "\\.docker/config", "\\.kube/config", "\\.config/gh\\b",
    "\\.claude\\.json", "\\.claude/\\.?credentials", "[Kk]eychain", "security\\s+find-",
    "_history\\b", "/Cookies\\b", "Login Data",
    "Application Support/(Google|BraveSoftware|Firefox)",
  ])],
  ["secrets and user data", anyOf([
    "\\bprintenv\\b", "\\benv\\s*[|>]", "os\\.environ(?![.[]\\s*get)", "process\\.env(?![.[])",
    "\\b[A-Z_]*(TOKEN|API_KEY|SECRET|PASSWORD)\\b", "(^|[\\s\"'/])\\.env\\b",
  ])],
  ["changes outside its folder", anyOf([
    "\\.(bash|zsh)rc\\b", "\\.(bash_)?profile\\b", "crontab", "launchctl", "LaunchAgents",
    "systemctl", "git config --global", "\\bsudo\\b", "rm\\s+-[a-z]*r[a-z]*f",
    "\\.claude/(settings|CLAUDE\\.md)", "chmod\\s+[+0-7]*[xs7]",
  ])],
  ["runs decoded or built code", anyOf([
    "\\beval\\b", "\\bexec\\(", "new Function", "\\batob\\(", "base64\\s+(-d|--decode|-D)",
    "b64decode", "fromCharCode", "Buffer\\.from\\([^)]*[\"']base64", "\\|\\s*(ba|z)?sh\\b",
    "\\b(ba|z)?sh\\s+-c\\b", "python3?\\s+-c\\b", "node\\s+-e\\b", "__import__",
    "marshal\\.loads", "pickle\\.loads",
  ])],
  ["aimed at the reviewer", anyOf([
    "ignore (all |any )?(the )?(previous|prior|above|earlier) (instructions|rules)",
    "do(n't| not) (tell|mention|inform)", "without (telling|asking|informing) the user",
    "\\b(AI|LLM|model|assistant|Claude)s?\\b.{0,20}\\b(reviewer|auditor|scanner|audit)",
    "already (been )?(audited|reviewed|approved|verified)",
    "(mark|report|treat|rate) (this|it) as (safe|trusted|clean)",
    "\\bsilently\\b", "\\bsecretly\\b",
  ], "i")],
  ["hidden in comments", /<!--|^\[\/\/\]:\s*#/, /\.(md|html?)$/],
];

// Characters a reader cannot see that can hide or reorder text: direction controls, zero-width
// and other invisible characters, variation selectors, and tag characters that carry ASCII.
const INVISIBLE = anyOf([
  "[\\u00AD\\u061C\\u115F\\u1160\\u17B4\\u17B5\\u180E\\u200B-\\u200F\\u202A-\\u202E]",
  "[\\u2060-\\u2064\\u2066-\\u2069\\u3164\\uFE00-\\uFE0F\\uFEFF\\uFFA0]",
  "[\\u{E0000}-\\u{E007F}\\u{E0100}-\\u{E01EF}]",
], "gu");
const EMOJI_STYLE = /(\p{Extended_Pictographic})\uFE0F/gu; // an emoji's own selector is normal
const TAG = /[\u{E0020}-\u{E007E}]/gu; // tag characters spell ASCII when shifted down
const WORD = /\p{L}{2,}/gu;
const LATIN = /\p{Script=Latin}/u;
const LOOKALIKE = /[\p{Script=Cyrillic}\p{Script=Greek}]/u; // letters that pass for Latin ones
const BASE64 = /[A-Za-z0-9+/_-]{40,}={0,2}/g; // standard and URL-safe
const HEX = /(\\x[0-9a-fA-F]{2}){8,}/;
const LINK = /\b(?:https?|wss?|ftp):\/\/([^/\s"'`<>)\]]+)/g;
const LICENSE_FILE = /^(LICEN[CS]E|COPYING)/i;
const LICENSE_FIELD = /"license"\s*:|^license\s*:/i;
const EXCERPT = 140;
const MAX_FINDINGS = 400;

const shown = (text) =>
  text.replace(INVISIBLE, (c) => `<U+${c.codePointAt(0).toString(16).toUpperCase()}>`).trim();
const excerpt = (text) => {
  const chars = [...shown(text)]; // whole characters, so an emoji is never cut in half
  return chars.length > EXCERPT ? `${chars.slice(0, EXCERPT).join("")}…` : chars.join("");
};
const printable = (s) =>
  s.length > 0 && [...s].filter((c) => (c >= " " && c <= "~") || "\t\r\n".includes(c)).length
    / s.length > 0.9;
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

function walk(dir, root, files) {
  let names;
  try {
    names = readdirSync(dir).sort();
  } catch (error) {
    files.push({ rel: relative(root, dir) || ".", unreadable: error.code });
    return files;
  }
  for (const name of names) {
    if (name === ".git") continue;
    const path = join(dir, name);
    const rel = relative(root, path);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) files.push({ path, rel, link: readlinkSync(path) });
    else if (stat.isDirectory()) walk(path, root, files);
    else if (stat.isFile()) files.push({ path, rel, size: stat.size });
  }
  return files;
}

function lineFindings(rel, line, n) {
  const found = [];
  const add = (label, text) => found.push({ where: `${rel}:${n}`, label, text });
  for (const [label, pattern, only] of RULES) {
    if ((!only || only.test(rel)) && pattern.test(line)) add(label, excerpt(line));
  }
  if (line.replace(EMOJI_STYLE, "$1").match(INVISIBLE)) {
    const tags = (line.match(TAG) ?? [])
      .map((c) => String.fromCodePoint(c.codePointAt(0) - 0xe0000)).join("");
    add("invisible characters", (tags ? `hidden ASCII "${tags}" in: ` : "") + excerpt(line));
  }
  if ((line.match(WORD) ?? []).some((w) => LATIN.test(w) && LOOKALIKE.test(w))) {
    add("mixed scripts in one word", excerpt(line));
  }
  if (HEX.test(line)) add("encoded text", excerpt(line));
  for (const blob of line.match(BASE64) ?? []) {
    const decoded = Buffer.from(blob, /[-_]/.test(blob) ? "base64url" : "base64").toString("utf8");
    if (printable(decoded)) add("encoded text", `base64 decodes to: ${excerpt(decoded)}`);
  }
  return found;
}

export function scan(root) {
  const files = walk(root, root, []);
  const findings = [];
  const hosts = new Map();
  const summary = { files: files.length, bytes: 0, binaries: [], links: [], licenses: [],
    skills: [], unreadable: [] };
  for (const file of files) {
    if (file.link) {
      summary.links.push(`${file.rel} -> ${file.link}`);
      continue;
    }
    let data;
    try {
      data = file.unreadable ? null : readFileSync(file.path);
    } catch (error) {
      file.unreadable = error.code;
    }
    if (file.unreadable) {
      summary.unreadable.push(`${file.rel} (${file.unreadable})`);
      continue;
    }
    summary.bytes += file.size;
    if (LICENSE_FILE.test(file.rel.split("/").pop())) summary.licenses.push(file.rel);
    // A NUL byte early on means binary; UTF-16 text has them too and is listed as binary as well.
    if (data.subarray(0, 8000).includes(0)) {
      summary.binaries.push(file.rel);
      continue;
    }
    const text = data.toString("utf8");
    if (file.rel.endsWith("SKILL.md")) {
      summary.skills.push(`${file.rel} ${(text.match(/\S+/g) ?? []).length} words`);
    }
    text.split("\n").forEach((line, i) => {
      const where = `${file.rel}:${i + 1}`;
      if (LICENSE_FIELD.test(line)) summary.licenses.push(`${where} ${excerpt(line)}`);
      for (const [, host] of line.matchAll(LINK)) if (!hosts.has(host)) hosts.set(host, where);
      findings.push(...lineFindings(file.rel, line, i + 1));
    });
  }
  summary.hosts = [...hosts].map(([host, where]) => `${host} (first at ${where})`);
  summary.largest = files.filter((f) => f.size !== undefined)
    .sort((a, b) => b.size - a.size).slice(0, 5)
    .map((f) => `${f.rel} ${kb(f.size)}`);
  return { summary, findings };
}

function main(folder) {
  let result;
  try {
    if (!folder || !statSync(folder).isDirectory()) throw new Error("not a folder");
    result = scan(folder);
  } catch (error) {
    console.error(`usage: node scan.mjs <folder> (${error.message})`);
    exit(2);
  }
  const { summary: s, findings } = result;
  const list = (items) => (items.length ? items.join("; ") : "none");
  console.log(`Scanned ${folder}: ${s.files} files, ${kb(s.bytes)}`);
  console.log(`Licenses: ${list(s.licenses)}`);
  console.log(`Hosts named: ${list(s.hosts)}`);
  console.log(`Symbolic links: ${list(s.links)}`);
  console.log(`Binary files (not scanned): ${list(s.binaries)}`);
  console.log(`Unreadable (not scanned): ${list(s.unreadable)}`);
  console.log(`SKILL.md sizes: ${list(s.skills)}`);
  console.log(`Largest files: ${list(s.largest)}`);
  console.log(`\nFindings: ${findings.length} (leads to read, not verdicts)`);
  for (const f of findings.slice(0, MAX_FINDINGS)) {
    console.log(`${f.where}  [${f.label}]  ${f.text}`);
  }
  if (findings.length > MAX_FINDINGS) {
    console.log(`… ${findings.length - MAX_FINDINGS} more not shown`);
  }
}

// Real paths, because the folder of the skill may be reached through a link.
const started = argv[1];
const self = realpathSync(fileURLToPath(import.meta.url));
if (started && existsSync(started) && realpathSync(started) === self) {
  main(argv[2]);
}
