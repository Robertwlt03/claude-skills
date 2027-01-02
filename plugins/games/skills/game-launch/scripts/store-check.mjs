// Checks a store listing before a person hands it in: picture sizes, text lengths, tags, forbidden
// words, and promises the game does not keep.
//
// Start:  node store-check.mjs <listing.json> [--out <folder for the log>]
// Needs:  Node 22 or later, no packages, no network. Reads the files the listing names, writes
//         store-check.log and check-result.json into launch-check/store-check beside the listing.
//         The listing's format: references/formats.md.
// Exit:   0 clean, 1 findings, 2 not readable or something could not be checked.
import { Buffer } from 'node:buffer';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { clearOld, Findings, finish, orRefuse, readJson, startedDirectly } from './result.mjs';
import { readPicture } from './media.mjs';
import { checkSteamPage } from './steam-page.mjs';

// Sizes and limits as the stores' own pages gave them on 1 January 2027, see SOURCES.md.
const KB = 1024;
const exact = (...sizes) => ({ sizes });
const wide = (width, height) => [[width, height], [height, width]];
const IPHONE_MEDIUM = [...wide(1179, 2556), ...wide(1206, 2622)];
const IPHONE_LARGE = [...wide(1260, 2736), ...wide(1290, 2796), ...wide(1320, 2868),
  ...wide(1284, 2778), ...wide(1242, 2688)];
const IPAD = [...wide(2064, 2752), ...wide(2048, 2732)];

export const STORES = {
  steam: {
    texts: { shortDescription: { aim: 300 }, about: {} },
    noLinks: true,
    images: {
      header: exact([920, 430]), small: exact([462, 174]), main: exact([1232, 706]),
      vertical: exact([748, 896]), libraryCapsule: exact([600, 900]),
      libraryHero: exact([3840, 1240]),
      libraryLogo: { oneSide: [1280, 720], alpha: true },
      libraryHeader: { ...exact([920, 430]), optional: true },
      background: { ...exact([1438, 810]), optional: true },
      screenshots: { count: [5, Infinity], least: [1920, 1080], ratio: 16 / 9 },
    },
  },
  googlePlay: {
    texts: { name: { max: 30 }, shortDescription: { max: 80 }, description: { max: 4000 } },
    links: ['privacyUrl'],
    images: {
      icon: { ...exact([512, 512]), bytes: 1024 * KB, types: ['png'] },
      feature: { ...exact([1024, 500]), alpha: false },
      phone: { count: [2, 8], sides: [320, 3840], longest: 2.3, bytes: 8 * KB * KB },
    },
  },
  appStore: {
    texts: { name: { max: 30 }, subtitle: { max: 30, optional: true },
      keywords: { maxBytes: 100 }, description: { max: 4000 },
      promotionalText: { max: 170, optional: true } },
    links: ['privacyUrl', 'supportUrl'],
    images: {
      iphoneMedium: { ...exact(...IPHONE_MEDIUM), count: [1, 10], alpha: false },
      iphoneLarge: { ...exact(...IPHONE_LARGE), count: [1, 10], alpha: false },
      ipad: { ...exact(...IPAD), count: [1, 10], alpha: false, when: 'runsOnIpad' },
    },
  },
  crazyGames: { texts: {}, images: {
    landscape: exact([1920, 1080]), portrait: exact([800, 1200]), square: exact([800, 800]),
  } },
  itch: { texts: {}, images: { cover: { least: [315, 250], ratio: 315 / 250 } } },
  roblox: { texts: {}, images: {
    icon: { least: [512, 512], ratio: 1 },
    thumbnails: { count: [1, 10], ratio: 16 / 9, bytes: 3 * KB * KB },
  } },
};

// A page that says one of these promises it. Each needs an entry in `features` with a proof.
const PROMISES = {
  'co-op': /\bco-?op\b|\bkoop\b/i,
  multiplayer: /\bmultiplayer\b|\bmehrspieler/i,
  achievements: /\bachievements?\b|\berrungenschaften\b/i,
  'cloud saves': /\bcloud[- ]?(saves?|speicher\w*)\b/i,
  controller: /\b(controller|gamepad)s?\b/i,
  leaderboards: /\bleaderboards?\b|\bbestenlisten?\b/i,
  workshop: /\bworkshop\b|\bmod support\b/i,
  'Steam Deck': /\bsteam deck\b/i,
  VR: /\bVR\b/,
};
const DENIED = /\b(no|not|without|kein\w*|ohne)\s+(\w+\s+){0,2}$/i;
// Steam formats its long text with tags such as [h2] or [list]; those are no placeholders.
const STEAM_TAG = new RegExp(String.raw`\[/?(h[1-6]|p|b|i|u|strike|spoiler|noparse|hr|\*|`
  + String.raw`o?list|url|img|video|quote|code|table|tr|th|td|previewyoutube|dynamiclink|c)`
  + String.raw`([= ][^\]]*)?]`, 'gi');
const PLACEHOLDER = /\b(todo|tbd|lorem ipsum)\b|\[[^\]]+]/i;
const TIMED = new RegExp(String.raw`\b(available on|now available|out now|available now|`
  + String.raw`pre-?purchase|wishlist now|jetzt erh\w+)\b`, 'i');
const FUTURE = /\b(coming soon|planned|will be added|roadmap|geplant|folgt bald)\b/i;
const LINK = /https?:|\bwww\.|\b[\w-]+\.(com|net|org|io|gg|de)\b/i;

/** What is wrong with one picture, as a list of short texts. */
export function pictureFaults({ width, height, type, alpha }, bytes, spec) {
  const size = `${width} x ${height}`;
  const faults = [];
  const fits = ([w, h]) => w === width && h === height;
  if (spec.sizes && !spec.sizes.some(fits)) {
    const wanted = spec.sizes.slice(0, 3).map((pair) => pair.join(' x ')).join(' or ');
    faults.push(`is ${size}, needs ${wanted}`);
  }
  if (spec.oneSide && width !== spec.oneSide[0] && height !== spec.oneSide[1]) {
    faults.push(`is ${size}, needs ${spec.oneSide[0]} wide or ${spec.oneSide[1]} high`);
  }
  if (spec.least && (width < spec.least[0] || height < spec.least[1])) {
    faults.push(`is ${size}, needs at least ${spec.least.join(' x ')}`);
  }
  if (spec.ratio && Math.abs(width / height / spec.ratio - 1) > 0.01) {
    faults.push(`is ${size}, the wrong shape (needs ${spec.ratio.toFixed(2)} to 1)`);
  }
  const [short, long] = [Math.min(width, height), Math.max(width, height)];
  if (spec.sides && (short < spec.sides[0] || long > spec.sides[1])) {
    faults.push(`is ${size}, each side must be ${spec.sides.join(' to ')}`);
  }
  if (spec.longest && long / short > spec.longest) {
    faults.push(`is ${size}, the long side may be ${spec.longest} times the short one at most`);
  }
  if (spec.alpha === true && !alpha) faults.push('needs a transparent background (PNG)');
  if (spec.alpha === false && alpha) faults.push('must have no transparency');
  if (spec.types && !spec.types.includes(type)) faults.push(`must be ${spec.types.join(' or ')}`);
  if (bytes > (spec.bytes ?? Infinity)) {
    faults.push(`has ${Math.ceil(bytes / KB)} KB, allowed are ${spec.bytes / KB}`);
  }
  return faults;
}

function checkPictures(found, folder, store, entry) {
  for (const [id, spec] of Object.entries(STORES[store].images)) {
    if (spec.when && !entry[spec.when]) continue;
    const given = [entry.images?.[id] ?? []].flat();
    const [least, most] = spec.count ?? [1, 1];
    if (given.length === 0 && spec.optional) continue;
    found.expect(given.length >= least && given.length <= most,
      `${store}: ${id} has ${given.length} picture(s), needs ${least}`
      + `${most === least ? '' : ` to ${most === Infinity ? 'any number' : most}`}`);
    for (const name of given.map((one) => one?.file ?? one)) {
      const file = path.resolve(folder, String(name));
      if (!found.expect(existsSync(file), `${store}: ${id}: ${name} does not exist`)) continue;
      const bytes = readFileSync(file);
      const picture = readPicture(bytes);
      const faults = picture ? pictureFaults(picture, bytes.length, spec)
        : ['is neither a PNG nor a JPEG'];
      found.expect(faults.length === 0, `${store}: ${id}: ${name} ${faults.join('; ')}`);
    }
  }
}

function checkTexts(found, store, entry) {
  const { texts, links = [], noLinks } = STORES[store];
  for (const [id, limit] of Object.entries(texts)) {
    const text = entry[id];
    if (!text && limit.optional) continue;
    if (!found.expect(typeof text === 'string' && text.trim(), `${store}: ${id} is missing`)) {
      continue;
    }
    const length = [...text].length;
    const inBytes = Buffer.byteLength(text);
    found.expect(length <= (limit.max ?? Infinity),
      `${store}: ${id} has ${length} characters, allowed are ${limit.max}`);
    found.expect(inBytes <= (limit.maxBytes ?? Infinity),
      `${store}: ${id} has ${inBytes} bytes, allowed are ${limit.maxBytes}`);
    if (length > limit.aim) {
      found.hints.push(`${store}: ${id} has ${length} characters, aim for ${limit.aim}`);
    }
    const [placeholder] = PLACEHOLDER.exec(text.replaceAll(STEAM_TAG, '')) ?? [];
    found.expect(!placeholder, `${store}: ${id} still holds a placeholder: ${placeholder}`);
    found.expect(!noLinks || !LINK.test(text),
      `${store}: ${id} holds a link, which belongs in the link fields`);
    const undated = store === 'steam' && id === 'shortDescription';
    found.expect(!undated || !TIMED.test(text),
      `${store}: ${id} says "${TIMED.exec(text)?.[0]}", Steam wants no dated wording`);
    if (FUTURE.test(text)) {
      found.hints.push(`${store}: ${id} says "${FUTURE.exec(text)[0]}": sell what is there today`);
    }
  }
  for (const id of links) {
    found.expect(/^https:\/\/\S+\.\S+/.test(entry[id] ?? ''), `${store}: ${id} is missing`);
  }
}

function verdictIn(file) {
  try {
    return readJson(file).verdict ?? 'nothing';
  } catch {
    return 'something that is no JSON';
  }
}

function checkPromises(found, folder, { features = [], stores, languages, buildLanguages }) {
  for (const { text, proof } of features) {
    const name = `feature "${text}"`;
    if (!found.expect(typeof proof === 'string' && proof.trim(), `${name} has no proof`)) continue;
    const byHand = /^hand:\s*\S/i.test(proof);
    if (byHand) {
      found.hints.push(`${name}: proved by hand only, ${proof.slice(5).trim()}`);
      continue;
    }
    const file = path.resolve(folder, proof);
    if (!found.expect(existsSync(file), `${name}: its proof ${proof} does not exist`)) continue;
    if (path.extname(file) === '.json') {
      const verdict = verdictIn(file);
      found.expect(verdict === 'PASS', `${name}: ${proof} says ${verdict}`);
    }
  }
  const proven = features.map(({ text }) => text).join('\n');
  for (const [store, entry] of Object.entries(stores)) {
    const page = Object.keys(STORES[store]?.texts ?? {}).map((id) => entry[id] ?? '').join('\n');
    for (const [name, pattern] of Object.entries(PROMISES)) {
      const hits = [...page.matchAll(new RegExp(pattern, `${pattern.flags}g`))]
        .filter(({ index }) => !DENIED.test(page.slice(0, index)));
      if (hits.length === 0) continue;
      found.expect(pattern.test(proven),
        `${store}: the text promises ${name}, no entry in "features" proves it`);
    }
  }
  if (!Array.isArray(languages) || !Array.isArray(buildLanguages)) {
    found.notRun.push('languages: "languages" or "buildLanguages" is missing, not compared');
    return;
  }
  const missing = languages.filter((language) => !buildLanguages.includes(language));
  found.expect(missing.length === 0, `languages on the page but not in the build: ${missing}`);
}

/** Rows of a CSV file with a header line; quoted cells may hold commas and line breaks. */
export function readCsv(text) {
  const rows = [[]];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n');
  for (let at = 0; at < source.length; at += 1) {
    const sign = source[at];
    if (sign === '"' && quoted && source[at + 1] === '"') {
      cell += '"';
      at += 1;
    } else if (sign === '"') {
      quoted = !quoted;
    } else if (!quoted && (sign === ',' || sign === '\n')) {
      rows.at(-1).push(cell.trim());
      cell = '';
      if (sign === '\n') rows.push([]);
    } else {
      cell += sign;
    }
  }
  rows.at(-1).push(cell.trim());
  const [head, ...rest] = rows.filter((row) => row.some(Boolean));
  return rest.map((row) => Object.fromEntries((head ?? []).map((name, i) => [name, row[i] ?? ''])));
}

function checkLicenses(found, folder, { licenses, aiStatement }) {
  const file = licenses && path.resolve(folder, licenses);
  if (!file || !existsSync(file)) {
    found.notRun.push('licenses.csv not found: rights and AI use were not checked');
    return;
  }
  const rows = readCsv(readFileSync(file, 'utf8'));
  found.expect(rows.length > 0, `${licenses} has no rows`);
  for (const row of rows) {
    const cleared = row.ok && !/^(no|false|0|nein)$/i.test(row.ok);
    found.expect(cleared, `${licenses}: ${row.file || 'a row without a file'} is not cleared, `
      + `"ok" is ${row.ok ? `"${row.ok}"` : 'empty'}`);
  }
  const made = rows.filter(({ ai_used: used }) => /^(yes|true|1|ja)$/i.test(used ?? ''));
  found.expect(made.length === 0 || aiStatement?.trim(),
    `${made.length} file(s) in ${licenses} are AI-made, but "aiStatement" is empty`);
}

export function checkListing(listing, folder) {
  const found = new Findings();
  const stores = listing.stores ?? {};
  if (Object.keys(stores).length === 0) throw new Error('"stores" is missing or empty');
  for (const [store, entry] of Object.entries(stores)) {
    if (!Object.hasOwn(STORES, store)) {
      found.notRun.push(`${store}: this script knows no sizes for it`);
      continue;
    }
    checkTexts(found, store, entry);
    checkPictures(found, folder, store, entry);
    if (store === 'steam') checkSteamPage(found, folder, entry);
  }
  checkPromises(found, folder, { ...listing, stores });
  checkLicenses(found, folder, listing);
  found.expect(!listing.randomPaidItems || listing.oddsShown,
    'paid random items without their odds shown before the purchase');
  return found;
}

const NOT_SEEN = ['Not checked, a person has to look:',
  '- words, awards or prices painted into the pictures, and whether they show real play',
  '- whether a clip in the long text shows the finished game',
  '- whether the title is readable at 120 x 45',
  '- whether a proof file still fits the build that is handed in'];

function run(args) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true,
    options: { out: { type: 'string' } } });
  if (positionals.length !== 1) throw new Error('usage: store-check.mjs <listing.json>');
  const folder = path.dirname(path.resolve(positionals[0]));
  const out = path.resolve(values.out ?? path.join(folder, 'launch-check', 'store-check'));
  clearOld(out);
  const found = checkListing(readJson(positionals[0]), folder);
  return finish({ tool: 'store-check', what: 'store listing', found, details: NOT_SEEN,
    folder: out });
}

if (startedDirectly(import.meta.url)) process.exitCode = orRefuse('store listing', run);
