// The licenses a game may ship under by name, each with what it asks for. Every other text needs
// proof in its row: where the license stands and the sentence in it that allows selling, because
// no list of forbidden words is ever complete. The bans below only catch what no proof can heal.
const LICENSE_TEXT = "ship the license text and the copyright line";
const SHARED = "share what you make from it under the same license; name author, link and changes";

// `name` is compared with the whole text after `plain`. `reason` marks conditions on changes.
export const KNOWN = [
  { example: "own work", name: /^own work$/, asks: "nothing, as long as it is your own" },
  { example: "CC0", name: /^(cc0|creative commons zero)( 1\.0)?( universal)?$/,
    asks: "nothing; a credit is polite" },
  { example: "Unlicense", name: /^(0bsd|unlicense)$/, asks: "nothing; a credit is polite" },
  { example: "CC-BY-4.0", name: /^(cc by|creative commons attribution) [1-4]\.[05]$/,
    asks: "name author, link and license in the credits, and say what was changed" },
  { example: "CC-BY-SA-4.0", reason: true, asks: SHARED,
    name: /^(cc by sa|creative commons attribution share ?alike) [1-4]\.[05]$/ },
  { example: "CC-BY-ND-4.0", reason: true, asks: "ship it unchanged; name author and link",
    name: /^(cc by nd|creative commons attribution no ?deriv[a-z]*) [1-4]\.[05]$/ },
  { example: "MIT", name: /^(mit|isc|zlib|bsd [23] clause)$/, asks: LICENSE_TEXT },
  { example: "Apache-2.0", name: /^apache 2(\.0)?$/,
    asks: "ship the license text and its NOTICE file, and mark changed files" },
  { example: "OFL-1.1", name: /^(sil )?(ofl|open font)( 1\.1)?$/,
    asks: "ship the license text with the font, and never sell the font alone" },
  { example: "GPL-3.0", reason: true, name: /^[al]?gpl ?[23](\.[01])?( only| or later|\+)?$/,
    asks: "publish the source of what is built with it under the same license" },
];

// "not for", "never to be" and the like, before a word about selling, in a few languages.
const DENIED = "(^|[^a-z])(no|non|not|never|cannot|nicht|pas)"
  + "([ -]+(for|any|be|to|de|in))*";
const BANS = [
  /(^|[^a-z])nc([^a-z]|$)/,
  new RegExp(`${DENIED}[ -]*[ck]om+er[csz]i`),
  new RegExp(`${DENIED} (sale|sell(ing)?|sold)(?! (separately|alone|on its own|by itself))`),
  /([ck]om+er[csz]i|sell|sale)[^.;]* (prohibited|forbidden|excluded|disallowed|banned)/,
  /([ck]om+er[csz]i|sell|sale)[^.;]* (reserved|not (allowed|permitted|granted|included))/,
  /all rights reserved|fair use|evaluation|educational|editorial/,
  /unknown|unclear|placeholder|\?|^free( to use.*| download.*)?$|royalty.free$/,
];
// These words also stand in licenses that do allow selling, and those say so.
const SMALL = new RegExp("personal (use|projects?|only)|(^|[^a-z])(students?|trial|demo)([^a-z]|$)"
  + "|(^|[^a-z])priv(ate?|ad|\u00e9)");

/** One spelling: no fancy hyphens, underscores or letters that only look different. */
const plain = (text) => text.normalize("NFKC").toLowerCase().replace(/[\p{Pd}_\s]+/gu, " ").trim();
/** The bare name, without words that add nothing. */
const bare = (text) => plain(text).replace(/^the /, "").replace(/ licen[sc]e\b/, "")
  .replace(/ (international|unported)$/, "").replace(/ v(ersion )?\.?(?=\d)|(?<=gpl)v/, " ").trim();

/** The entry of the list for a license text, or undefined when nobody knows it by name. */
export const licenseOf = (text) => KNOWN.find(({ name }) => name.test(bare(text)));

/** True when a text forbids selling or names no license at all. */
export function isBan(text) {
  const words = plain(text);
  return BANS.some((ban) => ban.test(words))
    || (SMALL.test(words) && !words.includes("commercial"));
}

/** The reason behind "yes: ...". One word such as "ok" counts as none. */
export function reasonOf(ok) {
  const reason = /^yes\s*[:,;-]\s*(.*)$/is.exec(ok.trim())?.[1].trim() ?? "";
  return (reason.match(/\p{L}{2,}/gu) ?? []).length > 1 ? reason : "";
}

const SELLS = /commercial|(^|[^a-z])(sell|sale|sold|any purpose)/;
const ALLOWS = /(^|[^a-z])(may|can|free|allow|permit|permis|grant|right|licen[cs]ed)/;
// Any of these turns the sentence into a ban, a limit or a condition.
const LIMITS = new RegExp(["(^|[^a-z])(no|non|not|nor|never|cannot|can't|nicht|pas|only|solely",
  "until",
  "unless|except|but|if|under|below|above|over|up to|less than|trial|demo|private|fee|buy",
  "during|days?|months?|years?|revenue)([^a-z]|$)|(^|[^a-z])(prohibit|forbid|restrict|limit",
  "provided",
  "exclu|requir|separate|student|educat|evaluat|permission|consent|approv|reserv|available",
  "purchas|upgrad|contact|expire)|[$\u20ac\u00a3]"].join("|"));
const MIXED = /personal (use )?(and|or) commercial|commercial (use )?(and|or) personal/g;

/** Why a quoted sentence does not allow selling the game, or null. */
function quoteFlaw(quote) {
  const words = plain(quote).replaceAll("\u2019", "'").replace(MIXED, "commercial")
    .replace(/without (any )?(restriction|limitation)s?/g, "");
  if (words.split(" ").length < 4) return "the quote is no whole sentence";
  if (LIMITS.test(words) || isBan(words) || words.includes("personal")) {
    return "the quote reads like a ban, a limit or a condition";
  }
  return SELLS.test(words) && ALLOWS.test(words) ? null
    : "the quote does not say that selling or commercial use is allowed";
}

/** Text for a comparison: marks of HTML, line breaks and kinds of quotes do not count. */
const loose = (text) => plain(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** A quote may leave out the rest of its sentence, so the file is read to the full stop. */
function fileFlaw(quotes, text, place) {
  const clean = text.replace(/<[^>]+>/g, " ");
  if (!quotes.every((quote) => loose(clean).includes(loose(quote)))) {
    return `the quote does not stand in ${place}`;
  }
  const whole = clean.split(/[.;!?]|\n\s*\n/).filter((sentence) =>
    quotes.some((quote) => loose(sentence).includes(loose(quote))));
  return whole.some(quoteFlaw)
    ? `the whole sentence in ${place} says more: a ban or a limit` : null;
}

const QUOTED = /["\u201c\u201e\u00ab]([^"\u201c\u201d\u201e\u00ab\u00bb]+)["\u201c\u201d\u00bb]/g;
/**
 * The proof behind `yes: <link or file> "<sentence>"`. `read` gives the text of a file, "" for one
 * it cannot read and null for a missing one. Gives the flaw, or what was and was not compared.
 */
export function proofOf(ok, read) {
  const reason = reasonOf(ok);
  const quotes = [...reason.matchAll(QUOTED)];
  if (!quotes.length) return { flaw: "ok quotes no sentence of the license" };
  const rest = quotes.reduce((text, [whole]) => text.replace(whole, " "), reason);
  const place = /https?:\/\/[^\s"]+|[^\s"]+\.(txt|md|html?|pdf|rtf|docx?|eml|png|jpe?g)\b/i
    .exec(rest)?.[0];
  if (!place) return { flaw: "ok names no link and no file with the license text" };
  const bad = quotes.map(([, quote]) => quoteFlaw(quote)).find(Boolean);
  if (bad) return { flaw: bad };
  const text = /^https?:/i.test(place) ? "" : read(place);
  if (text === null) return { flaw: `${place} does not exist` };
  if (!text) return { note: `not compared with ${place}, open it` };
  const flaw = fileFlaw(quotes.map(([, quote]) => quote), text, place);
  return flaw ? { flaw } : { note: `the quote stands in ${place}` };
}
