// Reads the Luau files of a Roblox project and lists places that look like known holes.
// Every line is a suspect: it becomes a finding only after a person or Claude has read the code.
//
// Usage:  node scan.mjs <project folder, .luau file, or place or model as .rbxlx or .rbxmx>
//         Lists the 40 worst and counts the rest by rule; --all lists every one.
//         --remotes lists every way into the server instead: what is checked, what it changes.
// Exit:   0 nothing suspicious or --remotes, 1 suspects listed, 2 wrong call or nothing to read
// Needs:  Node 22 or later. Reads files only: writes nothing, sends nothing.

import { existsSync, realpathSync } from "node:fs";
import { basename } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { MONEY, OWN_THREAD, PLACE_CHECK, PROGRESS, RATE_LIMIT, YIELD, clientNames,
  handlersOf, isChecked, remoteHandlers, remoteName } from "./handlers.mjs";
import { openNames } from "./dispatch.mjs";
import { grantRules, worldRules } from "./grants.mjs";
import { afterFailedLoad } from "./loads.mjs";
import { around, blank, bodyOf, lineText } from "./luau.mjs";
import { readProject } from "./project.mjs";
import { printInventory } from "./remotes.mjs";
import { requestRules, savedRule } from "./requests.mjs";

const MAX_SHOWN = 40;
const RANK = { critical: 0, high: 1, medium: 2, low: 3 };

// id: [severity, reference, why it matters]
export const RULES = {
  "client-price": ["critical", "security", "the player's own client names the price or reward"],
  "client-amount": ["critical", "security",
    "a value from the client reaches money or progress without a lower limit and a NaN check"],
  "require-by-id": ["critical", "security",
    "loads code its owner can change at any time; a common backdoor"],
  "secret-in-code": ["critical", "security", "everything that replicates can be read by players"],
  "client-damage": ["high", "security", "the client decides how much damage it deals"],
  "hit-claim": ["high", "security",
    "the client says whom it hit, and no distance or ray is checked here"],
  "client-stat": ["high", "security", "the client sets a speed or health on the server"],
  "client-instance": ["high", "security",
    "the client chooses which object is destroyed or who is kicked; it can name anything it sees"],
  "client-item": ["high", "security",
    "the client names an item and gets it; no check here that it is owned or paid"],
  "client-position": ["high", "security", "the client chooses where something is placed"],
  "teleport-data": ["high", "rounds-and-places",
    "travels through the player's device: an old copy, or one from a foreign game, can arrive"],
  "free-grant": ["critical", "security",
    "gives something worth having, and no condition was found: any player can call it at any time"],
  "reward-without-time": ["critical", "security",
    "the name promises a reward now and then; no time or count that changes is asked before it"],
  "repeat-claim": ["high", "security",
    "nothing that is asked here changes when it pays, so the same claim may work again"],
  "client-trade": ["critical", "saves",
    "the client says what both sides give; the server must hold the offer and check who owns what"],
  "trade-not-reset": ["critical", "saves",
    "the offer changes after the other side said yes, and that yes still counts"],
  "client-time": ["critical", "security",
    "the player's device sets this time; only os.time() on the server decides what is due"],
  "client-claim": ["critical", "security",
    "the reward hangs on an answer that only the client gives; it can always say yes"],
  "client-data-saved": ["high", "saves",
    "goes into the save as it came: any size and content, so it can also make every save fail"],
  "unpaid-purchase": ["critical", "security",
    "takes a price, and nothing before it asks whether the player has that much"],
  "unguarded-reward": ["high", "security",
    "pays on every touch, press or click; nothing here is used up, marked or timed"],
  "name-check": ["high", "security",
    "a right that hangs on a name: display names are free to choose, user names can change"],
  "wrong-time": ["medium", "rounds-and-places",
    "changes a round or a life, and no check here that it is allowed at this moment"],
  "runtime-code": ["high", "security", "runs text as code; free models hide backdoors this way"],
  "obfuscated-code": ["high", "security", "code nobody can read; game code has no need for it"],
  "remote-spam": ["medium", "security",
    "costly work per call and no rate limit; one client can send hundreds a second"],
  "invoke-client": ["medium", "security", "a client that never answers holds this thread forever"],
  "http-host": ["medium", "security", "data leaves for this host; make sure you know it"],
  "load-failure-ignored": ["critical", "saves",
    "after a failed load the player gets an empty save, and the next save overwrites the real one"],
  "purchase-in-prompt-event": ["critical", "saves",
    "this event can be faked and can be missed; only the receipt proves a purchase"],
  "no-receipt-handler": ["critical", "saves",
    "without a receipt handler a purchase is taken as delivered, and nothing is granted"],
  "receipt-without-id": ["high", "saves",
    "receipts arrive more than once; without a stored PurchaseId the item is granted again"],
  "several-receipt-handlers": ["high", "saves",
    "only the last ProcessReceipt counts; products of the others are never granted"],
  "set-async": ["high", "saves", "overwrites whatever another server has saved in the meantime"],
  "no-bind-to-close": ["high", "saves", "at shutdown the last changes of everyone online are lost"],
  "no-session-lock": ["high", "saves",
    "after a quick rejoin two servers write the same key and the older state can win"],
  "store-without-pcall": ["high", "saves",
    "data store calls fail now and then; the error stops this thread"],
  "check-then-wait": ["high", "saves",
    "checked, then waited, then changed: a second request passes the same check meanwhile"],
  "save-result-ignored": ["medium", "saves", "a failed save goes unnoticed"],
  "connect-per-spawn": ["medium", "performance",
    "every respawn adds one more, and nobody ends the old ones"],
  "endless-loop": ["high", "performance",
    "runs without a pause: the server or the game stands still, then the script is stopped"],
  "per-frame-work": ["medium", "performance", "a full search or a broadcast on every frame"],
  "player-table-leak": ["medium", "performance",
    "entries stay after the player has left, so memory grows all day"],
  "streaming-off": ["medium", "performance", "every phone has to load the whole map"],
  "player-added-late": ["medium", "symptoms",
    "players who joined before this line ran are never set up"],
  "wait-without-timeout": ["low", "symptoms",
    "if the child never comes, this handler waits forever"],
  "avatar-joint": ["high", "symptoms",
    "avatars change from Motor6D to AnimationConstraint; this code stops working on them"],
  "deprecated-api": ["low", "symptoms", "deprecated"],
  "unfiltered-text": ["high", "publishing", "players see text by others that was never filtered"],
  "random-items-policy": ["high", "publishing",
    "paid random items are not allowed everywhere, and nothing here asks PolicyService"],
  "chat-text": ["medium", "publishing",
    "with platform chat the message text arrives empty; required for all games from May 2027"],
};

// From https://create.roblox.com/docs/reference/engine/deprecated.md, read 2026-12-30. Only names
// that no other class uses for something current.
const TELEPORT = "TeleportService:TeleportAsync";
const RESERVED = `${TELEPORT} with TeleportOptions.ReservedServerId`;
const DEPRECATED = {
  AwardBadge: "AwardBadgeAsync", UserHasBadge: "UserHasBadgeAsync",
  CheckUserBadgesAsync: "GetUserBadgesAsync", GetProductInfo: "GetProductInfoAsync",
  PlayerOwnsAsset: "PlayerOwnsAssetAsync", LoadCharacter: "LoadCharacterAsync",
  PromptPremiumPurchase: "PromptRobloxSubscriptionPurchase", IsInGroup: "IsInGroupAsync",
  GetRankInGroup: "GroupService:GetRolesInGroupAsync",
  GetRankInGroupAsync: "GroupService:GetRolesInGroupAsync",
  TeleportPartyAsync: TELEPORT, TeleportToPlaceInstance: TELEPORT, TeleportToSpawnByName: TELEPORT,
  ReserveServer: RESERVED, ReserveServerAsync: RESERVED, TeleportToPrivateServer: RESERVED,
  SetPrimaryPartCFrame: "PivotTo", FindPartOnRay: "workspace:Raycast",
  FindPartOnRayWithIgnoreList: "workspace:Raycast", FindPartOnRayWithWhitelist: "workspace:Raycast",
  MakeJoints: "WeldConstraint", FilterStringForPlayerAsync: "TextService:FilterStringAsync",
  GetChatForUserAsync: "TextChatService (this returns an empty string now)",
};

const PRICE_NAME = /(price|cost|reward|payout|prize)$/i;
const TEXT_NAME = /text|message|msg|name|title|note|caption|comment|sentence|content|words/i;
const STAT = "WalkSpeed|JumpPower|JumpHeight|MaxHealth|Health";
const PLAYER_KEY = /UserId|\b(player|plr)\b/;
// A store that is only called "ProfileStore" has no lock, so the module itself has to be loaded.
const SAVE_LIBRARY = new RegExp("\\brequire\\b[^\\n]*\\b(?:ProfileStore|ProfileService)\\b"
  + "|\\bProfileStore\\.New\\s*\\(|\\bProfileService\\.GetProfileStore\\s*\\(");
const FRAME_EVENT = new RegExp("\\b(Heartbeat|RenderStepped|Stepped|PreRender|PreAnimation"
  + "|PreSimulation|PostSimulation)\\s*:\\s*Connect\\s*\\(\\s*$");
const COSTLY = new RegExp("Instance\\.new\\s*\\(|:(?:Clone|FireAllClients|GetDescendants"
  + "|(?:Get|Set|Update|Request|Post|FilterString)Async)\\s*\\(");
// Moves a whole round or brings a player back; the same words in the remote's name count too.
const ROUND_ACTION = new RegExp("(?:restart|play_?again|rematch|respawn|revive|LoadCharacter"
  + "|(?:start|end|next|skip|new|finish)_?(?:round|match|wave|game|run|level|stage)(?![a-z]))",
"i");
const PHASE = new RegExp("state|phase|status|stage|active|running|playing|finish|over\\b|alive"
  + "|health|dead|ended|started|lobby|intermission|(?:can|may)(?:Re|Start|Skip|End|Next)", "i");
const AVATAR_JOINT = /\b(?:Neck|Waist|(?:Left|Right) ?(?:Shoulder|Elbow|Wrist|Hip|Knee|Ankle))\b/;
// Escaped text, `require` written backwards, code pushed out of sight by spaces.
const HIDDEN = [/(?:\\\d{1,3}){20}/g, /(?:\\x[\da-f]{2}){20}/gi, /["']eriuqer["']/g,
  /string\.char\s*\((?:\s*\d+\s*,){8}/g, /\S[ \t]{200,}\S/g];
const SECRET = new RegExp("\\b\\w*(?:api_?key|secret|password|webhook|token|auth_?key)\\w*[\"'\\]]*"
  + "\\s*[=:]\\s*([\"'])(?=[^\"'\\s]*\\d)(?=[^\"'\\s]*[a-z])[^\"'\\s]{16,}\\1", "gi");
// `a.b:c("x"):Connect(` as a statement of its own; its result is thrown away.
const SPAWN_CONNECT = new RegExp("(?:^|\\n|;)[ \\t]*(\\w+)"
  + "(?:[.:]\\w+|\\(\\s*(?:[\"'][^\"'\\n]*[\"'])?\\s*\\))*"
  + "\\s*:\\s*Connect\\s*\\(", "g");

// ---------------------------------------------------------------------------------------------
// Helpers the rules share

function storeCalls(file) {
  const isHere = /DataStoreService|GetDataStore/.test(file.text); // else from another file
  const getsOther = new RegExp("(\\w+)\\s*(?::[^=\\n]*)?=\\s*[^\\n]*"
    + ":(?:GetOrderedDataStore|GetHashMap|GetSortedMap|GetQueue)\\s*\\(", "g");
  const other = new Set([...file.code.matchAll(getsOther)].map((m) => m[1]));
  // `store:SetAsync(` and the form for pcall: `pcall(store.SetAsync, store, ...)`
  const call = /(\w+)\s*(?::\s*(\w+)Async\s*\(|\.(\w+)Async\s*,)/g;
  return [...file.code.matchAll(call)]
    .filter((m) => /^(Get|Set|Update|Increment|Remove)$/.test(m[2] ?? m[3]) && !/http/i.test(m[1])
      && (isHere || (file.side !== "client" && /store|save|data|profile/i.test(m[1]))))
    .map((m) => ({
      index: m.index, method: m[2] ?? m[3], passed: Boolean(m[3]), ordered: other.has(m[1]),
      forPlayer: PLAYER_KEY.test(around(file, m.index).map((f) => f.before.slice(-80)
        + f.params.join(" ") + bodyOf(file, f)).join(" ") || lineText(file.code, m.index)),
    }));
}

const guardingCall = (fn) => /(?:pcall|retry|retries|attempt|try)\w*\s*\([^()]*$/i.test(fn.before);

// ---------------------------------------------------------------------------------------------
// Rules for one file. Each gets `add(rule, index, note)`.
// lean: money and position rules look at one line at a time; a formula spread over lines is missed.

function remoteRules(file, report, { outside, files }) {
  for (const { fn, routed } of remoteHandlers(file, outside)) {
    const told = new Set();
    const add = (rule, ...rest) => report(told.add(rule) && rule, ...rest);
    const body = bodyOf(file, fn);
    checkMoment(file, fn, body, add);
    const names = clientNames(body, fn.params.slice(1));
    const seen = new Set();
    const once = (rule, index, note, severity) => {
      if (!seen.has(rule + note)) add(rule, index, note, severity);
      seen.add(rule + note);
    };
    for (const m of body.matchAll(/[^\n]+/g)) {
      const at = fn.bodyStart + m.index + m[0].search(/\S/);
      const words = lineText(file.text, at);
      for (const name of names) {
        checkLine({ file, body, name, once, at, line: m[0], start: m.index, words });
      }
    }
    const damage = /:TakeDamage\s*\(|\.Health\s*-?=(?!=)/.exec(body);
    if (damage && names.length > 0 && !PLACE_CHECK.test(body)
      && !names.some((n) => isChecked(body, n))) {
      add("hit-claim", fn.bodyStart + damage.index, `\`${names[0]}\` comes from the client`);
    }
    const item = /:\s*FindFirstChild\s*\(\s*(\w+)/.exec(body);
    if (item && names.includes(item[1]) && /:\s*Clone\s*\(/.test(body) && /Backpack/.test(body)
      && !/own|inventory|unlock|bought|\bhas[A-Z]/i.test(body) && !MONEY.test(body)) {
      add("client-item", fn.bodyStart + item.index, `\`${item[1]}\` comes from the client`);
    }
    if (!routed && COSTLY.test(body) && !RATE_LIMIT.test(body + lineText(file.code, fn.start))) {
      add("remote-spam", fn.start, "");
    }
    const aboutValues = () => [...told].some((rule) => /^(?:client-|hit-claim)/.test(rule));
    requestRules(files, { file, fn, add });
    grantRules(files, { file, fn, add, told: aboutValues,
      name: remoteName(files, { file, fn }) });
    // The other rules say more about the same line, so this one speaks only if they are silent.
    if (![...told].some((rule) => rule !== "remote-spam")) savedRule({ file, fn, add });
  }
}

const RECEIVER = "(?:player|plr|speaker|sender|client|who|user|p)";
const BY_NAME = [
  new RegExp(`(?:lower|upper)\\s*\\(\\s*${RECEIVER}\\.(?:Display)?Name\\s*\\)\\s*[~=]=`, "gi"),
  new RegExp(`\\b${RECEIVER}\\.(?:Display)?Name:(?:lower|upper)\\(\\)\\s*[~=]=`, "gi"),
  new RegExp(`\\b${RECEIVER}\\.(?:Display)?Name\\s*[~=]=\\s*["'\`]`, "gi"),
  new RegExp(`["'\`]\\s*[~=]=\\s*${RECEIVER}\\.(?:Display)?Name\\b`, "gi"),
  new RegExp(`\\b[A-Z][A-Z\\d_]*\\s*[~=]=\\s*${RECEIVER}\\.(?:Display)?Name\\b`, "g"),
  new RegExp(`\\b${RECEIVER}\\.(?:Display)?Name\\s*[~=]=\\s*[A-Z][A-Z\\d_]*\\b(?![.(])`, "g"),
  new RegExp("\\b\\w*(?:admin|mod(?!el|e\\b|ul|if)|owner|staff|vip|whitelist|allowed|developer)\\w*"
    + `\\s*(?:\\[|,)\\s*${RECEIVER}\\.(?:Display)?Name\\b`, "gi"),
];

/** A right given by name instead of by user id. */
function nameRules(file, add) {
  for (const m of BY_NAME.flatMap((pattern) => [...file.code.matchAll(pattern)])) {
    const shownName = /\.DisplayName/.test(m[0]);
    add("name-check", m.index, shownName ? "anyone can take this display name" : "",
      shownName ? "critical" : undefined);
  }
}

/** A request that is fine in itself but not now: "play again" in the middle of the round. */
function checkMoment(file, fn, body, add) {
  const asksPhase = (code) => [...code.matchAll(/\b(?:if|elseif|assert)\b[^\n]*/g)]
    .some(([line]) => PHASE.test(line));
  const start = file.text.lastIndexOf("\n", fn.start) + 1;
  const called = [...body.matchAll(/([\w.:]+)\s*\(/g)]
    .map((m) => ({ name: m[1].split(/[.:]/).at(-1), index: m.index }));
  const calls = called.map(({ name }) => name);
  const first = called.find(({ name }) => ROUND_ACTION.test(name));
  const acts = ROUND_ACTION.test(file.text.slice(start, fn.start)) || ROUND_ACTION.test(fn.name)
    || first !== undefined;
  // A check that comes after the action does not stop it.
  const lineEnd = first ? body.indexOf("\n", first.index) : -1;
  if (!acts || asksPhase(lineEnd < 0 ? body : body.slice(0, lineEnd))) return;
  const own = file.functions.filter((f) => calls.includes(f.name.split(/[.:]/).at(-1)));
  if (!own.some((f) => asksPhase(bodyOf(file, f)))) add("wrong-time", fn.start, "");
}

/** What a player brings along when joining: teleport data and the data of a share link. */
function joinRules(file, add) {
  if (file.side === "client") return;
  const seen = new Set();
  // Only printing where the data came from compares nothing.
  const silent = file.code.replace(/\b(?:print|warn)\s*\([^\n]*/g, "");
  for (const m of file.code.matchAll(/\.(TeleportData|LaunchData)\b/g)) {
    const scope = around(file, m.index).at(-1);
    const end = scope?.end ?? file.code.length;
    const from = file.code.lastIndexOf("\n", m.index) + 1;
    const code = file.code.slice(from, end);
    const local = /^\s*local\s+(\w+)/.exec(code)?.[1];
    const names = [m[1], ...clientNames(code, local ? [local] : [])].join("|");
    const given = new RegExp("(?:Async|[Ll]oad\\w*|[Ss]ave\\w*)\\s*\\([^\\n]*"
      + `\\b(?:${names})\\b`);
    const stores = (at) => { // the attribute's name is a string, so it stands only in `text`
      const attribute = /:SetAttribute\s*\(\s*["'](\w+)/.exec(lineText(file.text, at))?.[1] ?? "";
      return MONEY.test(attribute) || PROGRESS.test(attribute);
    };
    const mentions = new RegExp(`\\b(?:${names})\\b`);
    const use = [...code.matchAll(/[^\n]+/g)].find(({ 0: line, index }) => mentions.test(line)
      && (MONEY.test(line) || PROGRESS.test(/([\w.]+)\s*[-+]?=(?!=)/.exec(line)?.[1])
        || given.test(line) || stores(from + index)));
    const unchecked = m[1] === "TeleportData" && !/Source(?:Game|Place)Id/.test(silent);
    const key = use ? from + use.index : unchecked ? "source" : null;
    if (key === null || seen.has(key)) continue;
    seen.add(key);
    if (use) add("teleport-data", key + use[0].search(/\S/), "reaches money, progress or a save");
    else add("teleport-data", m.index, "nothing compares SourceGameId or SourcePlaceId", "medium");
  }
}

function checkLine({ file, body, name, once, at, line, start, words }) {
  const plain = line.replace(/\[[^\]]*]/g, "[]"); // a client value used as a key is a lookup
  if (!new RegExp(`\\b${name}\\b`).test(plain)) return;
  const field = new RegExp(`\\b${name}((?:\\.\\w+)*)`).exec(plain)[1].split(".").at(-1);
  const label = field || name;
  const checked = isChecked(body.slice(0, start + line.length), name);
  const sum = /[-+*/]=|\w\s*[-+*/]\s*[\w(]/.test(plain.replace(/\bmath\.\w+/g, ""));
  const pays = /\b\w*(?:add|give|grant|award|spend|take|deduct|set)\w*\s*\([^)]*,/i.test(plain);
  const target = /^\s*(?!local\b)([\w.:[\]]+)\s*=(?!=)/.exec(plain)?.[1] ?? "";
  const stored = /:SetAttribute\s*\(\s*["'](\w+)/.exec(words)?.[1] ?? "";
  if ((MONEY.test(plain) && (sum || pays)) || MONEY.test(target) || MONEY.test(stored)
    || PROGRESS.test(target) || PROGRESS.test(stored)) {
    if (PRICE_NAME.test(label)) once("client-price", at, `\`${label}\` comes from the client`);
    else if (!checked) once("client-amount", at, `\`${label}\` comes from the client`);
  }
  if (new RegExp(`:TakeDamage\\s*\\([^\\n]*\\b${name}\\b|\\.Health\\s*-=[^\\n]*\\b${name}\\b`)
    .test(plain) && !checked) once("client-damage", at, `\`${label}\` comes from the client`);
  if (new RegExp(`\\.(?:CFrame|Position)\\s*=[^=\\n]*\\b${name}\\b|:(?:PivotTo|MoveTo)\\s*\\(`
    + `[^\\n]*\\b${name}\\b`).test(plain) && !checked && !PLACE_CHECK.test(body)) {
    once("client-position", at, `\`${label}\` comes from the client`);
  }
  // `if on then 24 else 16` only decides between values of the server.
  const chosen = plain.replace(/\bif\b.*?\bthen\b/g, "");
  if (new RegExp(`\\.(?:${STAT})\\s*=[^=\\n]*\\b${name}\\b`).test(chosen) && !checked) {
    once("client-stat", at, `\`${label}\` comes from the client`);
  }
  checkInstance({ body, name, once, at, plain });
  checkText({ file, body, name, label, once, at, plain: chosen });
}

function checkInstance({ body, name, once, at, plain }) {
  const path = `\\b${name}(?:\\.\\w+)*\\s*`;
  const destroyed = new RegExp(`${path}:\\s*(?:Destroy|Kick)\\b|:\\s*AddItem\\s*\\(\\s*${name}\\b`);
  const banned = new RegExp(`:\\s*(?:Unb|B)anAsync\\s*\\([^\\n]*\\b${name}\\b`);
  const proven = new RegExp(`${path}:\\s*IsDescendantOf|\\b${name}\\.Parent\\s*[~=]=`
    + `|HasTag\\s*\\(\\s*${name}\\b|\\b${name}\\s*:\\s*HasTag`
    + "|[Oo]wner|[Aa]dmin|ADMIN|[Rr]ank|[Rr]ole");
  const harms = destroyed.test(plain) || banned.test(plain);
  if (harms && !proven.test(body) && !isChecked(body, name)) {
    once("client-instance", at, `\`${name}\` comes from the client`);
  }
}

/** Text by one player shown to others. A helper it passes through may filter: then only a hint. */
function checkText({ file, body, name, label, once, at, plain }) {
  const shown = /\.Text\s*=(?!=)/.test(plain);
  const has = (pattern) => new RegExp(pattern).test(body);
  const textLike = TEXT_NAME.test(label) || has(`#\\s*${name}\\b`);
  const sent = /:Fire(?:All)?Clients?\s*\(|:SetAttribute\s*\(/.test(plain) && textLike;
  const isNumber = !textLike && has(`\\(\\s*${name}\\s*\\)\\s*[~=]=\\s*["']\\s*["']`)
    && has(`${name}\\s*(?:[<>]=?|%)`);
  if (!new RegExp(`\\b${name}\\b`).test(plain)) return;
  if ((!shown && !sent) || /Filter/.test(body) || isNumber) return;
  const inCall = new RegExp(`([\\w.:]+)\\s*\\([^()]*\\b${name}\\b`);
  const helper = inCall.exec(plain.replace(/.*\.Text\s*=/, ""))?.[1];
  const wrapped = helper
    && !/^(?:tostring|string\.\w+)$|:(?:Fire\w+|SetAttribute|format)$/.test(helper);
  if (!wrapped) {
    once("unfiltered-text", at, `\`${label}\` comes from the client`);
    return;
  }
  const last = (path) => path.split(/[.:]/).at(-1);
  const own = file.functions.find((f) => f.name && last(f.name) === last(helper));
  if (own && /Filter/.test(bodyOf(file, own))) return;
  once("unfiltered-text", at, `hint only: read whether \`${helper}\` filters it`, "low");
}

function sourceRules(file, add) {
  // A number, a sum, a variable that holds a number, or the same through another name for require.
  const locals = (value) => [...file.code.matchAll(
    new RegExp(`\\blocal\\s+(\\w+)\\s*(?::[^=\\n]*)?=\\s*${value}`, "g"))].map((m) => m[1]);
  const aliases = locals("\\(?\\s*require\\b(?!\\s*\\()");
  const numbers = locals("[\\d(][\\d \\t()+\\-*/^%_]{4,}(?:\\n|;|$)");
  const called = new RegExp(`(?<![\\w.:])(?:${["require", ...aliases].join("|")})\\s*\\(\\s*(?:`
    + `\\d{5,}|tonumber\\b|[\\d(][\\d\\s()]*[-+*/^]|\\w+\\s*[-+*^]\\s*\\w`
    + `${numbers.map((n) => `|${n}\\s*\\)`).join("")})`, "g");
  for (const m of file.code.matchAll(called)) add("require-by-id", m.index, "");
  for (const m of file.code.matchAll(/(?<![\w.:])(?:loadstring|getfenv|setfenv)\s*\(/g)) {
    add("runtime-code", m.index, "");
  }
  for (const hidden of HIDDEN) {
    for (const m of file.text.matchAll(hidden)) add("obfuscated-code", m.index, "");
  }
  for (const m of file.text.matchAll(SECRET)) {
    if (/rbxasset/.test(m[0])) continue;
    add("secret-in-code", m.index, file.visible ? "" : "on the server: use HttpService:GetSecret",
      file.visible ? undefined : "medium");
  }
  if (/HttpService/.test(file.text)) {
    for (const m of file.text.matchAll(/https?:\/\/([\w.-]+)/g)) {
      if (!/(^|\.)roblox\.com$/i.test(m[1])) add("http-host", m.index, m[1]);
    }
  }
  for (const m of file.code.matchAll(/:\s*InvokeClient\s*\(/g)) add("invoke-client", m.index, "");
}

/** Reads `local ok, value = pcall(function() ... end)` and looks whether `ok` is used later. */
function pcallResultUnused(file, index) {
  const literal = around(file, index).filter((f) => /\bpcall\s*\(\s*$/.test(f.before)).at(-1)
    ?? { start: index, end: index, before: file.code.slice(Math.max(0, index - 300), index) };
  // Only blanks between the names: a `local data` on the line above is another statement.
  const statement = new RegExp("(?:\\b(\\w+)[ \\t]*(?::[^,=\\n]*)?(?:,[^=\\n]*)?"
    + "=\\s*)?\\bpcall\\s*\\(\\s*$").exec(literal.before);
  if (!statement) return false;
  if (!statement[1]) return /(?:^|\n)\s*pcall\s*\(\s*$/.test(literal.before);
  const outer = around(file, literal.start).at(-1);
  const rest = file.code.slice(literal.end, outer?.end ?? file.code.length);
  return !new RegExp(`\\b${statement[1]}\\b`).test(rest);
}

/** All loads of a player's save: `bad` ones lose it, for `open` ones nobody can tell from here. */
export function playerLoads(files) {
  return files.filter((f) => f.side !== "client").flatMap((file) => storeCalls(file)
    .filter((c) => c.method === "Get" && !c.ordered).map(({ index, forPlayer }) => {
      const { verdict, path } = afterFailedLoad(files, file, index);
      const isPlayers = forPlayer || path.some((p) => PLAYER_KEY.test(
        p.fn.params.join(" ") + p.file.code.slice(Math.max(0, p.fn.at), p.fn.end)));
      return { file, index, verdict: isPlayers ? verdict : "fine", end: path.at(-1) };
    }));
}

function loadRules(files, addAt) {
  for (const { file, index, verdict, end } of playerLoads(files)) {
    const line = end?.fn.at >= 0 && end.file.lineAt(end.fn.at);
    const apart = line && !(end.fn.at < index && index < end.fn.end && end.file === file);
    if (verdict === "bad") {
      addAt("load-failure-ignored", [file, index],
        apart ? `the empty save is made in ${end.file.name}:${line}` : "");
    }
  }
}

function saveRules(file, add) {
  const guardedByName = (name) => new RegExp("(?:pcall|retry|retries|attempt|try)\\w*\\s*\\("
    + `\\s*${name}\\b`, "i").test(file.code);
  for (const call of storeCalls(file)) {
    const { index, method, passed, ordered, forPlayer } = call;
    const chain = around(file, index);
    if (method === "Set" && forPlayer && !ordered) add("set-async", index, "");
    if (!passed && (!ordered || /GetOrderedDataStore/.test(file.code))) {
      const guarded = chain.some((f) => guardingCall(f) || (f.name && guardedByName(f.name)));
      if (!guarded) add("store-without-pcall", index, "");
    }
    if (method === "Get") continue; // see loadRules
    if (forPlayer && pcallResultUnused(file, index)) add("save-result-ignored", index, "");
  }
  for (const fn of handlersOf(file, "\\.PromptProductPurchaseFinished\\s*:\\s*Connect\\s*\\(")) {
    const grants = file.side === "client" ? /:FireServer\s*\(|:InvokeServer\s*\(/
      : new RegExp("[-+]=|\\w[.\\]]\\w*\\s*=(?!=)\\s*(?!false|nil)\\S"
        + "|\\b\\w*(?:grant|give|award|add|unlock)\\w*\\s*\\(|:SetAttribute\\s*\\(", "i");
    if (grants.test(bodyOf(file, fn))) add("purchase-in-prompt-event", fn.start, "");
  }
  const receipt = [...handlersOf(file, "\\.ProcessReceipt\\s*="),
    ...handlersOf(file, ":\\s*BindReceiptHandler\\s*\\([^()]*,")];
  for (const fn of receipt) {
    const body = bodyOf(file, fn).replace(/\b(?:print|warn)\s*\([^\n]*/g, "");
    const passedOn = new RegExp(`\\(\\s*(?:[^()]*,\\s*)?${fn.params[0]}\\s*[,)]`).test(body);
    if (!/PurchaseId/.test(body) && !passedOn) add("receipt-without-id", fn.start, "");
  }
}

const CHANGE = /(?:^|\n)[ \t]*([\w.]+(?:\[[^\]\n]+][\w.]*)*)\s*(-?=)(?!=)([^\n]*)/g;
const ONE_TIME = /last|claim|daily|used|redeem|count|amount|stock/i;

/** Finds `if x enough` ... wait ... `x -= cost`, also for one-time rewards and removed items. */
function checkThenWait(file, add) {
  if (file.side === "client") return;
  for (const fn of file.functions) {
    let body = bodyOf(file, fn);
    for (const inner of file.functions) { // code in its own thread does not hold this one up
      if (inner.start <= fn.start || inner.end > fn.end || !OWN_THREAD.test(inner.before)) continue;
      const [from, to] = [inner.start - fn.bodyStart, inner.end - fn.bodyStart];
      body = body.slice(0, from) + blank(body.slice(from, to)) + body.slice(to);
    }
    if (/busy|pending|processing|inProgress|debounce/i.test(body)) continue;
    const waits = [...body.matchAll(YIELD)].map((m) => m.index);
    for (const m of body.matchAll(CHANGE)) {
      const [, target, sign, value] = m;
      const money = MONEY.test(target);
      const takes = sign === "-=" || /^\s*nil\b/.test(value) || ONE_TIME.test(target)
        || (money && value.includes("-"));
      const at = m.index + m[0].search(/\S/);
      const wait = waits.filter((w) => w < at).at(-1);
      if (!takes || wait === undefined) continue;
      const asks = (text) => [...text.matchAll(/\bif\b[^\n]*/g)].some(([line]) =>
        line.includes(target) || (money && MONEY.test(line) && /[<>]/.test(line)));
      if (asks(body.slice(0, wait)) && !asks(body.slice(wait, at))) {
        add("check-then-wait", fn.bodyStart + at, "");
      }
    }
  }
}

// Values other scripts or players change. A loop that only looks at them never sees a change.
const WATCHED = /GetPlayers|GetChildren|GetAttribute|\.Value\b|\.Character\b|os\.clock|\btick\b/;

/** The code that runs on every turn of the loop: no branches, no functions of their own. */
function everyTurn(file, loop) {
  let code = file.code.slice(loop.start, loop.end);
  const branches = file.blocks.filter((b) => b.start > loop.start && b.end <= loop.end
    && (b.kind === "function" ? !/\bpcall\s*\(\s*$/.test(b.before)
      : b.kind === "if" && !/\belse\b/.test(file.code.slice(b.start, b.end))));
  for (const b of branches) {
    const head = b.kind === "if" ? file.code.indexOf("then", b.start) : b.start;
    const [from, to] = [head - loop.start, b.end - loop.start];
    code = code.slice(0, from) + blank(code.slice(from, to)) + code.slice(to);
  }
  return code;
}

const PAUSE = new RegExp(`${YIELD.source}|(?<![\\w.:])wait\\s*\\(|\\bcoroutine\\.yield\\b`);

/** Names of the project's functions that wait, also through another function. */
function waitingNames(files) {
  const all = files.flatMap((file) => file.functions.filter((fn) => fn.name)
    .map((fn) => ({ name: fn.name.split(/[.:]/).at(-1), body: bodyOf(file, fn) })));
  const names = new Set(all.filter(({ body }) => PAUSE.test(body)).map(({ name }) => name));
  for (let before = -1; before !== names.size;) {
    before = names.size;
    for (const { name, body } of all) {
      if (calledIn(body).some((c) => names.has(c))) names.add(name);
    }
  }
  return { names, known: new Set(all.map(({ name }) => name)) };
}

const calledIn = (code) => [...code.matchAll(/(\w+)\s*\(/g)].map((m) => m[1]);

function loopRules(file, add, { waiting }) {
  for (const loop of file.blocks.filter((b) => b.kind === "while" || b.kind === "repeat")) {
    const body = file.code.slice(loop.start, loop.end);
    const turn = everyTurn(file, loop);
    const skips = /\bcontinue\b/.exec(body)?.index ?? Infinity;
    if ((PAUSE.test(turn) && skips > body.search(PAUSE)) 
      || calledIn(turn).some((name) => waiting.names.has(name))) continue;
    if (loop.kind === "while") {
      const forever = /^while\s+(?:true|1)\s*$/.test(file.code.slice(loop.head, loop.start));
      if (!forever || /\b(?:break|return|error)\b/.test(body)) continue;
    } else {
      const until = lineText(file.code, loop.end);
      const looks = WATCHED.test(body + until) && !/\.Parent\b|[-+]=/.test(body);
      if (!looks) continue;
    }
    // Functions of packages and of the engine are not in `known`; one of them may wait.
    const unknown = calledIn(turn).find((name) => !waiting.known.has(name)
      && !/^(?:[A-Z]\w*|while|if|and|or|not|print|warn|pairs|ipairs|insert|remove)$/.test(name));
    const sometimes = PAUSE.test(body);
    add("endless-loop", loop.head, sometimes ? "one path through it has no pause"
      : unknown ? `unless \`${unknown}\` waits` : "", unknown && !sometimes ? "medium" : undefined);
  }
}

function runtimeRules(file, add) {
  if (file.side === "server" && !/:\s*GetPlayers\s*\(/.test(file.code)) {
    const m = /\bPlayerAdded\s*:\s*Connect\b/.exec(file.code);
    if (m) add("player-added-late", m.index, "");
  }
  for (const fn of handlersOf(file, "\\bCharacterAdded\\s*:\\s*Connect\\s*\\(")) {
    const body = bodyOf(file, fn);
    for (const m of body.matchAll(SPAWN_CONNECT)) {
      const own = fn.params.includes(m[1]) || new RegExp(`\\blocal\\s+${m[1]}\\b`).test(body);
      if (!own) add("connect-per-spawn", fn.bodyStart + m.index + m[0].search(/\w/), "");
    }
    const loop = /\bwhile\s+true\s+do\b/.exec(body);
    if (loop && !/\bbreak\b|\breturn\b|\.Parent\b/.test(body.slice(loop.index))) {
      add("connect-per-spawn", fn.bodyStart + loop.index, "a loop without an end");
    }
  }
  const heavy = /:\s*(GetDescendants|FireAllClients|GetPartsInPart)\s*\(/g;
  const frames = file.functions.filter((f) => FRAME_EVENT.test(f.before))
    .map((f) => [f.bodyStart, f.end]);
  for (const [from, to] of frames) {
    for (const m of file.code.slice(from, to).matchAll(heavy)) {
      add("per-frame-work", from + m.index, m[1]);
    }
  }
  if (file.side === "client") return;
  for (const m of file.code.matchAll(/\b(\w+)\[(?:player|plr)(?:\.UserId)?]\s*=\s*(?!=|nil\b)/g)) {
    const [, table] = m;
    const local = new RegExp(`\\blocal\\s+${table}\\b`).test(file.code);
    const cleared = new RegExp(`\\b${table}\\[[\\w.]+][^\\n=]*=\\s*nil`).test(file.code);
    if (local && !cleared && !/__mode/.test(file.code)) add("player-table-leak", m.index, table);
  }
  if (file.side !== "server") return;
  for (const m of file.code.matchAll(/:\s*WaitForChild\s*\(\s*["'][^"']*["']\s*\)/g)) {
    const inHandler = around(file, m.index)
      .some((f) => /(?::\s*Connect\s*\(|On\w+Invoke\s*=)\s*$/.test(f.before));
    if (inHandler) add("wait-without-timeout", m.index, "");
  }
}

function platformRules(file, add) {
  const counts = new Map();
  const note = (index, old, better) => {
    const entry = counts.get(old) ?? { index, better, times: 0 };
    entry.times += 1;
    counts.set(old, entry);
  };
  for (const m of file.code.matchAll(/:\s*(\w+)\s*\(/g)) {
    if (Object.hasOwn(DEPRECATED, m[1])) note(m.index, m[1], DEPRECATED[m[1]]);
  }
  for (const m of file.code.matchAll(/\bTeleportService\s*:\s*Teleport\s*\(/g)) {
    note(m.index, "TeleportService:Teleport", `${TELEPORT} on the server`);
  }
  for (const m of file.code.matchAll(/(\w+)\s*(?:\([^()]*\)\s*)?:\s*[Ll]oadAnimation\s*\(/g)) {
    if (/hum/i.test(m[1])) note(m.index, "Humanoid:LoadAnimation", "Animator:LoadAnimation");
  }
  for (const m of file.code.matchAll(/(?<![\w.:]|function )(wait|spawn|delay)\s*\(/g)) {
    if (!new RegExp(`\\b(?:local|function)\\s+${m[1]}\\b`).test(file.code)) {
      note(m.index, m[1], `task.${m[1]}`);
    }
  }
  for (const [old, { index, better, times }] of counts) {
    add("deprecated-api", index, `${old}: use ${better}${times > 1 ? ` (${times} places)` : ""}`);
  }
  for (const m of file.text.matchAll(/\bMotor6D\b|\bC[01]\s*=/g)) {
    if (AVATAR_JOINT.test(lineText(file.text, m.index))) add("avatar-joint", m.index, "");
  }
  for (const m of file.code.matchAll(/\.Chatted\s*:\s*Connect|\.OnIncomingMessage\s*=/g)) {
    add("chat-text", m.index, "");
  }
}

// ---------------------------------------------------------------------------------------------
// Rules for the whole project

function projectRules(files, addAt) {
  const all = files.map((f) => f.code).join("\n");
  const first = (pattern) => {
    for (const file of files) {
      const m = pattern.exec(file.code);
      if (m) return [file, m.index];
    }
    return null;
  };
  const writes = files.flatMap((file) => storeCalls(file)
    .filter((c) => c.forPlayer && !c.ordered && /Set|Update/.test(c.method))
    .map((c) => [file, c.index]));
  if (writes.length > 0 && !files.some((f) => SAVE_LIBRARY.test(f.text))) {
    if (!/:\s*BindToClose\s*\(/.test(all)) addAt("no-bind-to-close", writes[0], "");
    const lock = writes.some(([f]) => /(?<![a-zA-Z])lock|Lock|LOCK|JobId/.test(f.code));
    if (!lock) addAt("no-session-lock", writes[0], "");
  }
  const receipts = files.flatMap((file) => [...file.code.matchAll(/\.ProcessReceipt\s*=(?!=)/g)]
    .map((m) => [file, m.index]));
  if (receipts.length > 1) addAt("several-receipt-handlers", receipts[1], "");
  const bound = receipts.length > 0 || /:\s*BindReceiptHandler\s*\(/.test(all);
  const prompt = first(/:\s*PromptProductPurchase\s*\(/);
  if (prompt && !bound) addAt("no-receipt-handler", prompt, "");
  if ((prompt || bound) && !/ArePaidRandomItemsRestricted/.test(all)) {
    const luck = /loot|crate|gacha|mystery|\begg|egg\b|\bspin|capsule/i;
    const file = files.find((f) => f.side !== "client" && luck.test(f.code)
      && /Random\.new|math\.random|:NextInteger|:NextNumber/.test(f.code));
    if (file) addAt("random-items-policy", [file, file.code.search(luck)], "");
  }
}

/** Scans parsed files; returns suspects sorted by severity. */
export function scanFiles(files) {
  const suspects = [];
  const addAt = (rule, [file, index], note, severity = RULES[rule][0]) => suspects.push({
    rule, severity, file: file.name, line: file.lineAt(index), note,
    // The secret itself stays out of the output, which may end up in a report or a log.
    text: (rule === "secret-in-code"
      ? lineText(file.text, index).replace(/(["'][^"'\s]{4})[^"'\s]{12,}/g, "$1...")
      : lineText(file.text, index)).trim().slice(0, 90),
  });
  const outside = openNames(files);
  const perFile = [remoteRules, joinRules, sourceRules, nameRules, saveRules, checkThenWait,
    loopRules, runtimeRules, platformRules];
  const project = { outside, files, waiting: waitingNames(files) };
  for (const file of files) {
    const add = (rule, index, note, severity) => addAt(rule, [file, index], note, severity);
    for (const rules of perFile) rules(file, add, project);
    worldRules(files, file, add);
  }
  projectRules(files, addAt);
  loadRules(files, addAt);
  return suspects.sort((a, b) => RANK[a.severity] - RANK[b.severity]
    || a.file.localeCompare(b.file) || a.line - b.line);
}

/** Reads a folder or a file from disk and scans it. */
export function scanPath(target) {
  const { files, streamingOff, left } = readProject(target);
  return { files, left, suspects: [...scanFiles(files), ...streamingOff.map((file) => (
    { rule: "streaming-off", severity: "medium", file, line: 1, note: "",
      text: "Workspace.StreamingEnabled is false" }))] };
}

function main(argv) {
  const args = argv.filter((a) => !/^--(?:all|remotes)$/.test(a));
  if (args.length !== 1 || !existsSync(args[0])) {
    console.error(`Usage: node ${basename(process.argv[1])}`
      + " <project folder, .luau, .rbxlx or .rbxmx file> [--all | --remotes]");
    return 2;
  }
  let result;
  try {
    result = scanPath(args[0]);
  } catch (error) { // a crash must not end with 1, which means "suspects listed"
    console.error(`Could not read the project: ${error.message}`);
    return 2;
  }
  const { files, suspects, left } = result;
  const notScanned = left.length > 0 ? `Not scanned: ${left.join(", ")}.` : "";
  if (files.length === 0) {
    console.error("No scripts here. For a game that lives only in Studio, save a copy as .rbxlx"
      + ` and scan that file, or read it through Studio's MCP server. ${notScanned}`.trimEnd());
    return 2;
  }
  if (argv.includes("--remotes")) {
    printInventory(files);
    if (notScanned) console.log(notScanned);
    return 0;
  }
  const listed = argv.includes("--all") ? suspects : suspects.slice(0, MAX_SHOWN);
  for (const s of listed) {
    const [, reference, why] = RULES[s.rule];
    console.log(`${s.severity.toUpperCase().padEnd(8)} ${s.rule}  ${s.file}:${s.line}`);
    console.log(`         ${s.text}`);
    console.log(`         ${s.note ? `${s.note}; ` : ""}${why} (references/${reference}.md)`);
  }
  if (listed.length < suspects.length) {
    const rest = Object.entries(Object.groupBy(suspects.slice(listed.length), (s) => s.rule));
    console.log(`${suspects.length - listed.length} more, --all lists them: `
      + rest.map(([rule, group]) => `${rule} ${group.length}`).join(", "));
  }
  for (const { file, index } of playerLoads(files).filter((l) => l.verdict === "open")) {
    console.log(`CANNOT TELL  ${file.name}:${file.lineAt(index)}: what the game does with the`
      + " player when this load fails. Follow it by hand (references/saves.md)");
  }
  if (notScanned) console.log(notScanned);
  const sides = ["server", "client", "shared"]
    .map((side) => `${files.filter((f) => f.side === side).length} ${side}`).join(", ");
  console.log(`${suspects.length} suspects in ${files.length} files (${sides}).`
    + " Packages and tests were skipped. Read each place before you call it a finding."
    + " The scan knows only some patterns: no suspects does not mean no holes.");
  return suspects.length > 0 ? 1 : 0;
}

// Real paths on both sides: the skill may be started through a linked folder.
const self = fileURLToPath(import.meta.url);
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(self)) {
  process.exitCode = main(process.argv.slice(2));
}
