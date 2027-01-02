// Looks for passwords and keys by their kind. Names the kind and the line, never the value.
// A search like this knows some kinds and is no guarantee that a file holds none.

// Keys that are recognized by their own shape, wherever they stand.
const SHAPES = [
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['an AWS access key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['a Google client secret', /\bGOCSPX-[\w-]{20,}/],
  ['a Google API key', /\bAIza[\w-]{35}(?![\w-])/],
  ['a GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{40,})/],
  ['a GitLab token', /\bglpat-[\w-]{20,}/],
  ['an npm token', /\bnpm_[A-Za-z0-9]{36}\b/],
  ['a payment key', /\b(?:[sr]k_live_|whsec_)[0-9A-Za-z]{20,}/],
  ['a Slack token', /\bxox[abeoprs]-[\w-]{20,}/],
  ['a Discord webhook', /\bdiscord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]{20,}/],
  ['a key of an AI service', /\bsk-(?:ant|proj|svcacct)-[\w-]{20,}/],
  ['a mail service key', /\bSG\.[\w-]{16,}\.[\w-]{16,}/],
  ['a login inside an address', new RegExp(String.raw`\b[a-z][a-z\d+.-]{1,20}://`
    + String.raw`[^\s:/@"'<>$\{}%]+:[^\s:/@"'<>$\{}%]+@[\w.-]`, 'i')],
];

const NAME = String.raw`(?:password|passwd|passwort|secret|token|api[_-]?key|access[_-]?key)`
  + String.raw`["']?[ \t]*`;
// Short names count only as a whole part of a name: STEAM_PW, but neither "bypass" nor "PWM".
const SHORT = String.raw`(?<![a-z])(?:pass\d*|pwd?\d*(?:[_-]\w+)?)["']?[ \t]*`;
const CAMEL = /([a-z\d])(P(?:wd?|WD?|ass))(?![a-z])/g; // steamPw is read as steam_Pw
// Variables, commands that ask for the value, and words that only stand for one.
const NO_VALUE = String.raw`(?![%$<{(*=>\[]|your|xxx|change|example|secrets?\b|password\b|null\b|`
  + String.raw`none\b|true\b|false\b|undefined\b|read-host|get-|input\(|process\.|os\.|env\.)`;
const VALUE = String.raw`["']?${NO_VALUE}[^\s"'%$,;&|]`;

// Counters such as PASS=2, and the shell's own PWD with its folder, are no passwords.
const SHORT_VALUE = String.raw`(?!["']?(?:\d{1,3}\b|[/.~\\]|[a-z]:[\\/]))${VALUE}`;

const IN_COMMANDS = [
  ['a Steam password', new RegExp(
    String.raw`\+login[ \t]+"?[^\s+"]+"?[ \t]+["']?(?!\+)${NO_VALUE}[^\s"']`, 'i')],
  ['a password or key under its name', new RegExp(
    `${NAME}=[ \\t]*${VALUE}|${SHORT}=[ \\t]*${SHORT_VALUE}`, 'i')],
  ['a password as an option', new RegExp(`--?pass(?:word)?[ \\t]+${VALUE}`, 'i')],
];
const WITH_COLON = ['a password or key under its name', new RegExp(
  `${NAME}:[ \\t]*${VALUE}|${SHORT}:[ \\t]*${SHORT_VALUE}`, 'i')];
// In the game's own files only long values with letters and digits, or every menu text would count.
const IN_GAME = ['a password or key under its name', new RegExp(
  String.raw`${NAME}[:=][ \t]*["']?${NO_VALUE}(?=[\w+/.~-]*\d)(?=[\w+/.~-]*[a-z])[\w+/.~-]{12,}`,
  'i')];
// "pass" is also a step of drawing, so here the value needs small and capital letters and a digit.
const SHORT_IN_GAME = ['a password or key under its name', new RegExp(
  String.raw`(?<![A-Za-z])(?:pass|Pass|PASS|pwd?|Pwd?|PWD?)["']?[ \t]*[:=][ \t]*["']?`
  + String.raw`(?=[\w+/.~-]*\d)(?=[\w+/.~-]*[a-z])(?=[\w+/.~-]*[A-Z])[\w+/.~-]{12,}`)];

const COLON_FILE = /\.(ya?ml|json|toml)$/i;
const TEXT_FILE = new RegExp(String.raw`\.(json|txt|cfg|conf|config|ini|ya?ml|toml|xml|plist|env|`
  + String.raw`properties|m?js|lua|luau|gd|cs|py|html?|csv|bat|cmd|ps1|sh)$`, 'i');
const ASKS = /^.*\bset[ \t]+\/p\b.*$/gim; // `set /p` asks the person, which is the right way
const CI_VARIABLE = /\$\{\{.*?}}/g;

const lineOf = (text, at) => text.slice(0, at).split('\n').length;

function search(text, kinds) {
  return kinds.map(([kind, wanted]) => ({ kind, at: text.search(wanted) }))
    .filter(({ at }) => at >= 0).map(({ kind, at }) => ({ kind, line: lineOf(text, at) }));
}

/** Kinds of secrets in a start file, a script or a settings file around the build. */
export function secretsInCommands(name, text) {
  const plain = text.replaceAll('\0', '').replaceAll(CI_VARIABLE, '%CI%').replaceAll(ASKS, '')
    .replaceAll(CAMEL, '$1_$2');
  const named = COLON_FILE.test(name) ? [...IN_COMMANDS, WITH_COLON] : IN_COMMANDS;
  return search(plain, [...SHAPES, ...named]);
}

/** Kinds of secrets in a file of the game. The text may be any file, read as latin1. */
export function secretsInGame(name, text) {
  const readable = TEXT_FILE.test(name);
  const kinds = readable ? [...SHAPES, IN_GAME, SHORT_IN_GAME] : SHAPES;
  const split = readable ? text.replaceAll(CAMEL, '$1_$2') : text;
  const direct = search(split, kinds);
  if (direct.length > 0 || !text.includes('\0')) return direct;
  return search(text.replaceAll('\0', ''), kinds); // two bytes per letter, as Windows likes it
}

export const KNOWN_KINDS = SHAPES.length;
