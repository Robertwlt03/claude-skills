// Plants gaps into a license list and checks that each one blocks the release.
//
// Start:  node --test license-check.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

import { hashOf } from "./hash.mjs";
import { compare, countriesOf, creditsOf, flawsOf, marketOf, noticeOf, readCsv, seal }
  from "./license-check.mjs";
import { KNOWN, licenseOf } from "./licenses.mjs";
import { put } from "./test-files.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = mkdtempSync(join(tmpdir(), "lizenzen \u00e4 "));
after(() => rmSync(ROOT, { recursive: true, force: true }));

const HEAD = readFileSync(join(HERE, "..", "starter", "licenses.csv"), "utf8").trim();
const X = hashOf("x"); // every file of these tests holds one x
const PACK = hashOf(["art/pack/a.png", "art/pack/b.png"].map((file) => `${file} ${X}`).join("\n"));
const ROWS = {
  hero: `art/hero.png,own,Mia Example,own work,,no,,,2026-12-01,yes,no,${X},3,,`,
  hit: "art/sfx/hit.wav,Impact Pack,\"Example, Kim\",CC-BY-4.0,https://example.com/hit,no,,"
    + `shortened,2026-12-01,yes,yes,${X},3,,none`,
  tree: "art/tree.png,generator,Mia Example,Apache-2.0,https://example.com/model,yes,Some Model 4B,"
    + `repainted,2026-12-01,yes,yes,${X.slice(0, 12)},3,,none`,
  pack: "art/pack/**,Blocks,Studio Example,CC0,https://example.com/pack,no,,,2026-12-01,yes,yes,"
    + `${PACK},3,,none`,
  code: "code:game,own,Mia Example,own work,,yes,a coding agent,,2026-12-01,yes,yes,,,,none",
};
const FILES = ["art/hero.png", "art/sfx/hit.wav", "art/tree.png", "art/pack/a.png",
  "art/pack/b.png"];

let count = 0;
function check({ rows = ROWS, files = FILES, more = [], text, version = 3, change = {} } = {}) {
  const folder = join(ROOT, `projekt ${count += 1}`);
  for (const file of files) put(folder, file, "x");
  for (const [file, content] of Object.entries(change)) put(folder, file, content);
  put(folder, "style.json", { version });
  put(folder, "art/licenses.csv", text ?? [HEAD, ...Object.values(rows)].join("\n"));
  const ran = spawnSync(process.execPath, [join(HERE, "license-check.mjs"), "art/licenses.csv",
    "--files", "art", "--style", "style.json", ...more], { cwd: folder, encoding: "utf8" });
  return { ...ran, folder };
}

test("a complete list passes", () => {
  const { status, stdout } = check();
  assert.equal(status, 0, stdout);
  assert.match(stdout, /^PASS {2}license list {2}5\/5\n/);
});

test("one sound without a row blocks", () => {
  const { status, stdout } = check({ files: [...FILES, "art/sfx/door.wav"] });
  assert.equal(status, 1);
  assert.match(stdout, /FAIL.*5\/6\nart\/sfx\/door\.wav has no row/);
});

const row = (change) => ({ ...Object.fromEntries(HEAD.split(",").map((name, i) =>
  [name, ["a.png", "Pack", "Kim", "CC0", "https://example.com", "no", "", "", "2026-12-01", "yes",
    "yes", "", "", "", "none"][i]])), width: 15, wanted: 15, line: 2, ...change });
for (const [change, words] of [
  [{ ok: "" }, /not approved/], [{ ok: "no" }, /not approved/],
  [{ license: "" }, /license is empty/],
  [{ license: "CC BY-NC 4.0" }, /allow selling/], [{ license: "free" }, /allow selling/],
  [{ license: "non commercial" }, /allow selling/],
  [{ license: "Not for commercial use" }, /allow selling/],
  [{ license: "All rights reserved" }, /allow selling/],
  [{ license: "free to use" }, /allow selling/], [{ license: "GPLv3" }, /needs a reason/],
  [{ license: "LGPLv2.1" }, /needs a reason/],
  [{ license: "CC-BY-SA-4.0" }, /needs a reason/], [{ url: "" }, /url is empty/],
  [{ ai_used: "" }, /neither yes nor no/], [{ ai_used: "yes" }, /ai_tool is empty/],
  [{ checked_on: "01.12.2026" }, /checked_on/], [{ checked_on: "2026-02-30" }, /checked_on/],
  [{ checked_on: "2999-01-01" }, /checked_on/], [{ width: 16 }, /quote commas/],
  [{ file: "a/**", ai_used: "yes", ai_tool: "x" }, /one row each/],
]) {
  test(`blocks ${JSON.stringify(change)}`, () => {
    assert.deepEqual(flawsOf(row({})), []);
    assert.match(flawsOf(row(change)).join("\n"), words);
  });
}

const REASON = "yes: the seller allowed the game by mail on 3 May"; // enough for conditions only
const QUOTE = "You may use the assets in commercial games.";
const PROOF = `yes: https://example.com/license "${QUOTE}"`;
const inCsv = (cell) => `"${cell.replaceAll('"', '""')}"`;

test("a clear ban blocks, also with a reason", () => {
  for (const license of ["Not for sale", "nicht kommerziell", "Free for personal projects",
    "Student License", "Trial version", "CC BY-NC 4.0", "CC_BY_NC_SA", "Non\u2011Commercial",
    "non comercial", "may not be sold", "For evaluation only", "MIT, not for commercial use",
    "Free for personal use", "Demo version", "Commercial use prohibited",
    "Commercial use is not allowed", "Selling forbidden", "For private use", "Uso privado",
    "Usage priv\u00e9", "Privater Gebrauch", "free", "unknown", "CC0?"]) {
    for (const ok of ["yes", REASON, PROOF]) {
      assert.match(flawsOf(row({ license, ok })).join("\n"), /does not clearly allow selling/,
        `${license} with ${ok}`);
    }
  }
});

test("a license nobody knows by name needs a source and a quote, however it is worded", () => {
  for (const license of ["Fab Standard", "Standard commercial license", "Pixabay Content License",
    "Public domain", "Free as in beer", "CC-BY", "MIT with changes", "xyz", "Hobby tier",
    "You may look at it"]) {
    for (const ok of ["yes", "yes:", "yes!!!", "yes: ok", "yes sure",
      "yes: looks good to me", REASON]) {
      assert.match(flawsOf(row({ license, ok })).join("\n"), /is not on the list/,
        `${license} with ${ok}`);
    }
    assert.deepEqual(flawsOf(row({ license, ok: PROOF })), [], license);
  }
});

test("the quote has to allow selling, without a ban, a limit or a condition", () => {
  const said = (quote, from = "https://example.com/l") =>
    flawsOf(row({ license: "Shop License", ok: `yes: ${from} "${quote}"` })).join("\n");
  for (const quote of ["Commercial use is prohibited.", "You may not use this in commercial games.",
    "Commercial use is allowed only for students.", "You may use it in games for private fun.",
    "Commercial use is permitted up to $100,000 revenue.", "You can look at all the files here.",
    "Commercial use requires a separate license.", "You may sell games unless they use AI.",
    "Free for personal use, commercial license available.", "All commercial rights reserved.",
    "Commercial use permitted with prior written consent.", "You may sell your game until 2027.",
    "Commercial use can\u2019t be granted here.", "commercial allowed"]) {
    assert.match(said(quote), /the quote/, quote);
  }
  for (const quote of [QUOTE, "You are free to use it in personal and commercial projects.",
    "Licensee may sell games that contain the assets, worldwide.",
    "You can use it for any purpose, even commercially, without restriction."]) {
    assert.equal(said(quote), "", quote);
  }
  assert.match(said(QUOTE, "the shop page"), /names no link and no file/);
  for (const [open, close] of ["\u201c\u201d", "\u201e\u201c", "\u00ab\u00bb"]) {
    const ok = `yes: https://example.com/l ${open}${QUOTE}${close}`;
    assert.deepEqual(flawsOf(row({ license: "Shop License", ok })), []);
  }
});

test("a quote is compared with the license file, and a missing file is a finding", () => {
  const rows = { ...ROWS, hit: ROWS.hit.replace("CC-BY-4.0", "Shop License")
    .replace(",yes,yes,", `,${inCsv(`yes: legal/shop.txt "${QUOTE}"`)},yes,`) };
  const text = `SHOP LICENSE\n\nYou may use the\nassets in commercial   games. No resale.`;
  const good = check({ rows, change: { "legal/shop.txt": text } });
  assert.equal(good.status, 0, good.stdout);
  assert.match(good.stdout, /the quote stands in legal\/shop\.txt/);
  const other = check({ rows, change: { "legal/shop.txt": "You may look at it." } });
  assert.equal(other.status, 1);
  assert.match(other.stdout, /hit\.wav:3 .*the quote does not stand in legal\/shop\.txt/);
  const cut = check({ rows, change: { "legal/shop.txt":
    "You may use the assets in commercial games only with the paid plan." } });
  assert.match(cut.stdout, /the whole sentence in legal\/shop\.txt says more/);
  assert.match(check({ rows }).stdout, /hit\.wav:3 .*legal\/shop\.txt does not exist/);
  const pdf = { ...rows, hit: rows.hit.replace("shop.txt", "shop.pdf") };
  assert.match(check({ rows: pdf, change: { "legal/shop.pdf": "%PDF" } }).stdout,
    /not compared with legal\/shop\.pdf, open it/);
});

test("\"own work\" holds only for what is the person's own", () => {
  assert.match(flawsOf(row({ license: "own work" })).join(), /source is "Pack"/);
  assert.deepEqual(flawsOf(row({ license: "own work", source: "own" })), []);
});

test("every known license passes by its name, in the usual spellings", () => {
  for (const { example, reason } of KNOWN) {
    const source = example === "own work" ? "own" : "Pack";
    assert.deepEqual(flawsOf(row({ license: example, source, ok: reason ? REASON : "yes" })), [],
      example);
    assert.ok(licenseOf(example).asks.length > 10, example);
    if (reason) assert.match(flawsOf(row({ license: example })).join(), /needs a reason/, example);
  }
  for (const license of ["The MIT License", "CC BY 4.0", "cc-by 3.0", "CC0 1.0 Universal",
    "Apache License 2.0", "SIL OFL 1.1", "Creative Commons Attribution 4.0 International"]) {
    assert.deepEqual(flawsOf(row({ license })), [], license);
  }
});

test("the release report quotes every reason and says what the known licenses ask for", () => {
  const rows = { ...ROWS, hit: ROWS.hit.replace("CC-BY-4.0", "Fab Standard")
    .replace(",yes,yes,", `,${inCsv(PROOF)},yes,`),
    tree: ROWS.tree.replace("Apache-2.0", "CC-BY-SA-4.0").replace(",yes,yes,", `,${REASON},yes,`),
    pack: ROWS.pack.replace("CC0", "Apache-2.0") };
  const { status, stdout, folder } = check({ rows });
  assert.equal(status, 0, stdout);
  const log = readFileSync(join(folder, "checks/licenses/check.log"), "utf8");
  assert.ok(log.includes('art/sfx/hit.wav: license "Fab Standard" is unknown to the script, '
    + `the row says: https://example.com/license "${QUOTE}"; `
    + "not compared with https://example.com/license, open it"), log);
  assert.ok(log.includes('tree.png: license "CC-BY-SA-4.0", the row says: the seller'), log);
  assert.match(log, /Apache-2\.0 \(1 row\) asks: .*license text/);
  const bare = check({ rows: { ...ROWS, hit: ROWS.hit.replace("CC-BY-4.0", "Fab Standard") } });
  assert.equal(bare.status, 1);
  assert.match(bare.stdout, /hit\.wav:3 license "Fab Standard" is not on the list/);
});

test("an unknown license of a source needs its proof in the row of the source", () => {
  const source = row({ file: "raw.png", license: "Some Model License", line: 3 });
  const said = (one, two) => compare([row({ made_from: "raw.png", ok: one }), { ...source,
    ok: two }], ["a.png"], { exists: () => false });
  for (const one of ["yes", PROOF]) {
    assert.match(said(one, "yes").failures[0].message, /made from raw\.png.*is not on the list/);
  }
  const { failures, notes } = said("yes", PROOF);
  assert.deepEqual(failures, []);
  assert.match(notes.join("\n"), /raw\.png: license "Some Model License" is unknown/);
});

test("share-alike passes with a reason", () => {
  assert.deepEqual(flawsOf(row({ license: "CC-BY-SA-4.0", ok: "yes: unchanged picture" })), []);
});

test("a row whose file the system cannot open by that spelling is still checked", () => {
  const list = [row({ file: "t\u00fcr.png", ok: "" })];
  const { failures, passed } = compare(list, ["tu\u0308r.png"], { exists: () => false });
  assert.match(failures[0].message, /not approved/);
  assert.equal(passed, 0);
});

test("reads a list that a German Excel saved", () => {
  const text = `\uFEFF${[HEAD, ...Object.values({ ...ROWS, hit: ROWS.hit.replace('"Example, Kim"',
    "Kim") })].join("\r\n").replaceAll(",", ";")}\r\n`;
  assert.equal(check({ text }).status, 0);
  const quoted = readCsv(`${HEAD}\n"a ""b"".png","two\nlines",,,,,,,,,,,,,\nc.png,,,,,,,,,,,,,,`);
  assert.deepEqual(quoted.map(({ file, line }) => [file, line]), [['a "b".png', 2], ["c.png", 4]]);
});

test("an umlaut stored in two ways is one file", () => {
  const rows = { ...ROWS, t\u00fcr: ROWS.hero.replace("hero", "t\u00fcr".normalize("NFD")) };
  const files = [...FILES, `art/${"t\u00fcr".normalize("NFC")}.png`];
  assert.equal(check({ rows, files }).status, 0);
});

test("a list without its columns did not run", () => {
  const { status, stderr } = check({ text: "file,license\na.png,CC0" });
  assert.equal(status, 2);
  assert.match(stderr, /lacks the columns source/);
});

test("credits and notice come from the list, only when nothing blocks, never over a file", () => {
  const more = ["--credits", "out/credits.txt", "--ai-notice", "out/ai.txt"];
  const blocked = check({ files: [...FILES, "art/x.png"], more });
  assert.match(blocked.stdout, /not written/);
  assert.ok(!existsSync(join(blocked.folder, "out")));
  const { folder } = check({ more });
  const credits = readFileSync(join(folder, "out/credits.txt"), "utf8");
  assert.match(credits, /Impact Pack by Example, Kim\n {2}License: CC-BY-4\.0\n/);
  assert.match(credits, /\n {2}Changes: shortened/);
  assert.ok(!credits.includes("hero"));
  const notice = readFileSync(join(folder, "out/ai.txt"), "utf8");
  assert.match(notice, /Pictures \(1\): Some Model 4B\. Edited by hand: 1 of 1/);
  assert.match(notice, /Code \(1\): a coding agent/);
  const again = spawnSync(process.execPath, [join(HERE, "license-check.mjs"), "art/licenses.csv",
    "--files", "art", "--style", "style.json", ...more], { cwd: folder, encoding: "utf8" });
  assert.equal(again.status, 2);
  assert.match(again.stderr, /exists already/);
  assert.match(noticeOf([]), /names no AI-made content/);
  assert.equal(creditsOf([]), "\n");
});

test("one changed pixel after the approval blocks, in a pack too", () => {
  const one = check({ change: { "art/hero.png": "y" } });
  assert.equal(one.status, 1);
  assert.match(one.stdout, /4\/5\nart\/hero\.png:2 changed after the approval/);
  const pack = check({ change: { "art/pack/b.png": "y" } });
  assert.match(pack.stdout, /3\/5\nart\/pack\/\*\*:5 changed after the approval/);
});

test("a new style version lists every older approval as outdated", () => {
  const { status, stdout } = check({ version: 4 });
  assert.equal(status, 1);
  assert.equal(stdout.match(/outdated: approved under style 3, the style is 4/g).length, 4);
});

test("an approval without fingerprint or style version is none", () => {
  const rows = { ...ROWS, hero: ROWS.hero.replace(`${X},3`, ","),
    hit: ROWS.hit.replace(`${X},3`, `${X},`) };
  const { status, stdout } = check({ rows });
  assert.equal(status, 1);
  assert.match(stdout, /hero\.png:2 approved without a fingerprint/);
  assert.match(stdout, /hit\.wav:3 approved without a style version/);
});

test("sealing ties approved rows to their files, fills no ok and changes no filled cell", () => {
  const rows = { ...ROWS, hero: ROWS.hero.replace(`${X},3`, ","),
    hit: ROWS.hit.replace(",yes,yes,", ",,yes,").replace(`${X},3`, ","),
    tree: ROWS.tree.replace(X.slice(0, 12), "0".repeat(64)) };
  const { folder, stdout, status } = check({ rows, more: ["--seal"] });
  assert.equal(status, 1);
  assert.match(stdout, /hit\.wav:3 not approved/);
  assert.match(stdout, /tree\.png:4 changed after the approval/);
  const list = readCsv(readFileSync(join(folder, "art/licenses.csv"), "utf8"));
  assert.deepEqual(list.slice(0, 3).map((line) => [line.ok, line.sha256, line.style_version]),
    [["yes", X, "3"], ["", "", ""], ["yes", "0".repeat(64), "3"]]);
  assert.equal(list[1].author, "Example, Kim");
});

test("an older list is read, never passes, and sealing adds its columns", () => {
  const cut = (line) => line.split(",").slice(0, 11).join(",");
  const text = [cut(HEAD), cut(ROWS.hero)].join("\n");
  const { status, stdout } = check({ text, files: ["art/hero.png"] });
  assert.equal(status, 2, stdout);
  assert.match(stdout, /^NOT RUN[\s\S]*the list is older and lacks sha256/);
  const made = seal(text, ["art/hero.png"], { hash: () => X, styleVersion: "3" });
  assert.deepEqual(made.done, ["art/hero.png"]);
  assert.equal(readCsv(made.text)[0].sha256, X);
});

test("without a style sheet the comparison is open, not passed", () => {
  const rows = [row({ sha256: X })];
  const hash = () => X;
  assert.match(compare(rows, ["a.png"], { hash }).notRun.join(), /style version not compared/);
  assert.match(check({ version: "" }).stderr, /has no "version"/);
});

const limited = row({ file: "raw.png", no_sale_in: "EU KR", line: 3 });
const middle = row({ file: "cut.png", made_from: "raw.png", line: 4 });
const last = row({ file: "a.png", made_from: "cut.png | own.png" });
const own = row({ file: "own.png", line: 5 });
const flawsIn = (rows, sold) => compare(rows, ["a.png"], { market: sold ? marketOf(sold) : null });

test("a region limit follows a picture through everything made from it", () => {
  const { failures } = flawsIn([last, limited, middle, own], "US DE KR");
  const mine = failures.filter(({ file }) => file === "a.png").map(({ message }) => message);
  assert.deepEqual(mine,
    ["made from raw.png (line 3): may not be sold in DE KR, where the game is sold"]);
  for (const sold of ["US JP", "world -EU -KR"]) {
    assert.deepEqual(flawsIn([last, limited, middle, own], sold).failures, [], sold);
  }
  assert.match(flawsIn([last, limited, middle, own]).notRun.join(), /nobody wrote where/);
});

test("the origin keeps its rules when its file is gone", () => {
  const gone = (change) => compare([last, { ...limited, no_sale_in: "none", ...change }, middle,
    own], ["a.png"], { exists: (name) => name !== "raw.png" })
    .failures.filter(({ file }) => file === "a.png").map(({ message }) => message).join("\n");
  assert.equal(gone({}), "");
  assert.match(gone({ license: "CC BY-NC 4.0" }), /made from raw\.png.*allow selling/);
  assert.match(gone({ license: "CC-BY-SA-4.0" }), /made from raw\.png.*ok needs a reason/);
  assert.match(gone({ ai_used: "yes" }), /is AI-made, but ai_used is not yes/);
  assert.match(gone({ no_sale_in: "" }), /made from raw\.png.*no_sale_in is empty/);
});

test("an origin without a row, a circle and a wrong country are named", () => {
  const said = (change) => compare([row(change)], ["a.png"]).failures
    .map(({ message }) => message).join("\n");
  assert.match(said({ made_from: "lost.png" }), /made from lost\.png: no row/);
  assert.match(said({ made_from: "a.png" }), /leads back to itself/);
  assert.match(said({ no_sale_in: "UK" }), /"UK" is no country code/);
  assert.match(said({ no_sale_in: "" }), /no_sale_in is empty/);
  assert.equal(said({}), "");
});

test("reads countries and markets", () => {
  assert.equal(countriesOf("EU").size, 27);
  assert.equal(countriesOf("EEA gb").size, 31);
  assert.ok(marketOf("world -KR")("DE") && !marketOf("world -KR")("KR"));
  assert.throws(() => marketOf("world DE"), /sold-in needs/);
  assert.throws(() => marketOf("Germany"), /no country code/);
});

test("the market comes from sold-in.txt beside the list", () => {
  const rows = { ...ROWS, tree: ROWS.tree.replace(/none$/, "KR") };
  assert.equal(check({ rows }).status, 2);
  assert.equal(check({ rows, change: { "art/sold-in.txt": "world -KR\n" } }).status, 0);
  const { status, stdout } = check({ rows, change: { "art/sold-in.txt": "world" } });
  assert.equal(status, 1);
  assert.match(stdout, /tree\.png:4 may not be sold in KR/);
});
