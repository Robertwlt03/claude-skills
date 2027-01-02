import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { readMedia, readPicture } from './media.mjs';
import { checkListing, pictureFaults, readCsv } from './store-check.mjs';

const SCRIPT = fileURLToPath(new URL('./store-check.mjs', import.meta.url));
const HEAD = 'file,source,author,license,url,ai_used,ai_tool,changes,checked_on,ok\n';
let folder;

/** The first bytes of a PNG: enough for a check that never decodes the picture. */
function png(width, height, colorType = 2) {
  const bytes = Buffer.alloc(64);
  bytes.writeUInt32BE(0x89504e47, 0);
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  bytes[24] = 8;
  bytes[25] = colorType;
  return bytes;
}

function jpeg(width, height) {
  const frame = Buffer.from([0xff, 0xc2, 0, 17, 8, 0, 0, 0, 0, 3]);
  frame.writeUInt16BE(height, 5);
  frame.writeUInt16BE(width, 7);
  const extra = Buffer.from([0xff, 0xe1, 0, 6, 1, 2, 3, 4]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), extra, frame, Buffer.alloc(20)]);
}

const write = (name, content) => writeFileSync(path.join(folder, name), content);

before(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'Laden f\u00fcr \u00d6l-'));
  const pictures = { header: [920, 430], small: [462, 174], main: [1232, 706],
    vertical: [748, 896], capsule: [600, 900], hero: [3840, 1240], shot: [1920, 1080],
    oldHeader: [460, 215] };
  for (const [name, size] of Object.entries(pictures)) write(`${name}.png`, png(...size));
  write('logo.png', png(1280, 500, 6));
  write('solid logo.png', png(1280, 500));
  write('licenses.csv', `${HEAD}music.ogg,shop,"Doe, J",CC0,,no,,,2027-01-01,yes\n`);
  write('ai.csv', `${HEAD}icon.png,own,me,own,,yes,tool,,2027-01-01,yes\n`);
  write('open.csv', `${HEAD}music.ogg,web,?,?,,no,,,,\n`);
  write('refused.csv', `${HEAD}music.ogg,web,?,?,,no,,,,no\n`);
  write('coop.json', '{"verdict":"PASS"}');
  write('broken.json', '{"verdict":"FAIL"}');
});
after(() => rmSync(folder, { recursive: true }));

const STEAM = {
  shortDescription: 'Carry shells to the boat before the tide takes them. Co-op for two.',
  about: 'Every shell makes you slower. No online multiplayer.',
  tags: ['Collectathon', 'Exploration', 'Local Co-Op', 'Cute', 'Casual'],
  images: { header: 'header.png', small: 'small.png', main: 'main.png', vertical: 'vertical.png',
    libraryCapsule: 'capsule.png', libraryHero: 'hero.png', libraryLogo: 'logo.png',
    screenshots: Array(5).fill('shot.png') },
};
const GOOD = { features: [{ text: 'Co-op for two', proof: 'coop.json' }], languages: ['en', 'de'],
  buildLanguages: ['en', 'de'], licenses: 'licenses.csv', stores: { steam: STEAM } };
const steam = (changes) => ({ ...GOOD, stores: { steam: { ...STEAM, ...changes } } });
const pictures = (changes) => steam({ images: { ...STEAM.images, ...changes } });
const messages = (found) => found.failures.map(({ message }) => message).join('\n');

test('a complete listing passes', () => {
  const found = checkListing(GOOD, folder);
  assert.equal(found.verdict, 'PASS', messages(found));
});

test('every planted fault is found', () => {
  const faults = [
    [pictures({ header: 'oldHeader.png' }), /header: oldHeader.png is 460 x 215, needs 920 x 430/],
    [pictures({ main: undefined }), /main has 0 picture/],
    [pictures({ main: 'lost.png' }), /lost.png does not exist/],
    [pictures({ main: 'coop.json' }), /neither a PNG nor a JPEG/],
    [pictures({ libraryLogo: 'solid logo.png' }), /transparent background/],
    [pictures({ screenshots: Array(4).fill('shot.png') }), /screenshots has 4 picture/],
    [steam({ about: 'Play it. [more here]' }), /placeholder: \[more here]/],
    [steam({ about: 'See tideboat.com' }), /holds a link/],
    [steam({ shortDescription: 'Out now!' }), /no dated wording/],
    [steam({ about: 'With Steam Workshop and achievements' }), /promises achievements/],
    [steam({ about: 'Mit Koop und Bestenliste' }), /promises leaderboards/],
    [{ ...GOOD, features: [{ text: 'Co-op' }] }, /feature "Co-op" has no proof/],
    [{ ...GOOD, features: [{ text: 'Co-op', proof: 'broken.json' }] }, /broken.json says FAIL/],
    [{ ...GOOD, buildLanguages: ['en'] }, /not in the build: de/],
    [{ ...GOOD, licenses: 'ai.csv' }, /1 file\(s\) in ai.csv are AI-made/],
    [{ ...GOOD, licenses: 'open.csv' }, /music.ogg is not cleared/],
    [{ ...GOOD, licenses: 'refused.csv' }, /not cleared, "ok" is "no"/],
    [{ ...GOOD, randomPaidItems: true }, /without their odds/],
  ];
  for (const [listing, expected] of faults) {
    assert.match(messages(checkListing(listing, folder)), expected);
  }
});

// Clips with nothing but the fields that hold their size and length.
function gif(hundredths, size = 64) {
  const bytes = Buffer.alloc(size);
  bytes.write('GIF89a', 'latin1');
  bytes.writeUInt16LE(780, 6);
  bytes.set([0x21, 0xf9, 4, 0, 0, 0, 0, 0, 0x2c, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 1, 9, 0], 13);
  bytes.writeUInt16LE(hundredths, 17);
  bytes.set([0x21, 0xf9, 4, 0, 50, 0, 0, 0, 0x3b], 35); // second picture after the first's data
  return bytes;
}

const box = (name, ...content) => {
  const body = Buffer.concat(content);
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8);
  head.write(name, 4, 'latin1');
  return Buffer.concat([head, body]);
};

function mp4(seconds, width = 1170) {
  const movie = Buffer.alloc(100);
  movie.writeUInt32BE(1000, 12);
  movie.writeUInt32BE(seconds * 1000, 16);
  const track = Buffer.alloc(84);
  track.writeUInt32BE(width * 65536, 76);
  return Buffer.concat([box('ftyp', Buffer.from('isom')),
    box('moov', box('mvhd', movie), box('trak', box('tkhd', track)))]);
}

function webm(seconds) {
  const length = Buffer.alloc(8);
  length.writeDoubleBE(seconds * 1000);
  return Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x80, 0x2a, 0xd7, 0xb1, 0x83, 0x0f,
    0x42, 0x40, 0x44, 0x89, 0x88]), length]);
}

function webp(milliseconds) {
  const bytes = Buffer.alloc(54);
  bytes.write('RIFF0000WEBPVP8X', 'latin1');
  bytes.writeUInt32LE(10, 16);
  bytes.writeUIntLE(779, 24, 3);
  bytes.write('ANMF', 30, 'latin1');
  bytes.writeUInt32LE(16, 34);
  bytes.writeUIntLE(milliseconds, 50, 3);
  return bytes;
}

test('reads the length of each kind of clip', () => {
  assert.deepEqual(readMedia(gif(150)), { type: 'gif', width: 780, seconds: 2 });
  assert.deepEqual(readMedia(mp4(7)), { type: 'mp4', width: 1170, seconds: 7 });
  assert.deepEqual(readMedia(webm(9)), { type: 'webm', seconds: 9 });
  assert.deepEqual(readMedia(webp(2500)), { type: 'webp', width: 780, seconds: 2.5 });
  assert.equal(readMedia(Buffer.from('GIF89a')), undefined, 'a file that breaks off');
});

const MB = 1_000_000;
const withMedia = (files, about = 'Carry shells.') => {
  for (const [name, bytes] of Object.entries(files)) write(name, bytes);
  return checkListing(steam({ about, aboutMedia: Object.keys(files) }), folder);
};

test('media in the long text just below every limit passes', () => {
  const large = gif(1150, 5 * MB - 1);
  const found = withMedia({ 'a.gif': large, 'b.gif': large, 'c.gif': large, 'd.mp4': mp4(12, 4096),
    'e.webm': webm(12) }, '[img]a[/img][img]b[/img][img]c[/img][video]d[/video]');
  assert.equal(found.verdict, 'PASS', messages(found));
});

test('each limit on media in the long text fails on its own', () => {
  const third = gif(100, 4 * MB);
  const faults = [
    [{ 'big.gif': gif(100, 5 * MB) }, /big.gif has 5.00 MB, .* under 5/],
    [{ 'a.gif': third, 'b.gif': third, 'c.gif': third, 'd.gif': gif(100, 3 * MB) },
      /15.00 MB together/],
    [{ 'long.gif': gif(1151) }, /long.gif runs 12.01 seconds/],
    [{ 'long.mp4': mp4(13) }, /long.mp4 runs 13.00 seconds/],
    [{ 'wide.mp4': mp4(5, 4097) }, /wide.mp4 is 4097 wide/],
    [{ 'text.gif': Buffer.from('no picture at all') }, /text.gif is no PNG/],
  ];
  for (const [files, expected] of faults) {
    const { failures } = withMedia(files);
    assert.equal(failures.length, 1, messages({ failures }));
    assert.match(failures[0].message, expected);
  }
  assert.match(messages(checkListing(steam({ about: 'See [img]a.gif[/img]' }), folder)),
    /about shows 1 .* lists 0/);
  assert.match(messages(checkListing(steam({ aboutMedia: ['lost.gif'] }), folder)),
    /lost.gif does not exist/);
});

test('a clip whose length cannot be read is never a pass', () => {
  const found = withMedia({ 'odd.webm': Buffer.from([0x1a, 0x45, 0xdf, 0xa3, ...Array(20)]) });
  assert.equal(found.verdict, 'NOT RUN', messages(found));
});

test('tags: five different ones are needed, more than twenty are a hint', () => {
  const four = STEAM.tags.slice(1);
  assert.match(messages(checkListing(steam({ tags: four }), folder)), /4 tag\(s\)/);
  assert.match(messages(checkListing(steam({ tags: [...STEAM.tags, 'cute'] }), folder)), /twice/);
  const many = Array.from({ length: 21 }, (_, at) => `Tag ${at}`);
  assert.match(checkListing(steam({ tags: many }), folder).hints.join(), /21 tags/);
});

test('screenshots: five of gameplay are needed, ages and order are hints', () => {
  const shot = (shows, allAges = true) => ({ file: 'shot.png', shows, allAges });
  const shots = (...list) => checkListing(pictures({ screenshots: list }), folder);
  const play = Array(5).fill(shot('gameplay'));
  const good = shots(...play, shot('menu'));
  assert.equal(good.verdict, 'PASS', messages(good));
  assert.deepEqual(good.hints, []);
  assert.match(messages(shots(...play.slice(1), shot('menu'))), /4 show gameplay, Steam wants 5/);
  assert.match(messages(shots(...play, shot('logo'))), /needs "shows"/);
  assert.match(shots(shot('menu'), ...play).hints.join(), /first four should all show play/);
  const adult = shots(...Array(5).fill(shot('gameplay', false)));
  assert.match(adult.hints.join(), /0 marked for all ages/);
  assert.match(checkListing(GOOD, folder).hints.join(), /not said what each shows/);
});

test('tags of Steam and dated words in the long text are no faults', () => {
  const about = '[h2]Carry[/h2][list][*]Out now: [b]8 beaches[/b][/list]';
  const found = checkListing(steam({ about }), folder);
  assert.equal(found.verdict, 'PASS', messages(found));
});

test('phone stores count characters and bytes', () => {
  const googlePlay = { name: '\u00e4'.repeat(31), shortDescription: 'x', description: 'x' };
  const appStore = { name: 'x', keywords: '\u00fc'.repeat(51), description: 'x' };
  const text = messages(checkListing({ ...GOOD, stores: { googlePlay, appStore } }, folder));
  assert.match(text, /googlePlay: name has 31 characters, allowed are 30/);
  assert.match(text, /appStore: keywords has 102 bytes, allowed are 100/);
  assert.match(text, /googlePlay: privacyUrl is missing/);
});

test('reads sizes, transparency and shape', () => {
  assert.deepEqual(readPicture(jpeg(800, 1200)),
    { type: 'jpeg', alpha: false, width: 800, height: 1200 });
  assert.equal(readPicture(Buffer.from('RIFF0000WEBP')), undefined);
  const phone = { sides: [320, 3840], longest: 2.3, bytes: 10 };
  const shot = { type: 'png', alpha: false, width: 1080, height: 2640 };
  assert.match(pictureFaults(shot, 2048, phone).join(), /2.3 times .* 2 KB/);
});

test('reads quoted cells', () => {
  assert.deepEqual(readCsv('\uFEFFa,b\r\n"x, ""y""",2\r\n'), [{ a: 'x, "y"', b: '2' }]);
});

test('what was not checked never counts as a pass', () => {
  assert.equal(checkListing({ ...GOOD, languages: undefined }, folder).verdict, 'NOT RUN');
  assert.equal(checkListing({ ...GOOD, licenses: undefined }, folder).verdict, 'NOT RUN');
  assert.equal(checkListing({ ...GOOD, stores: { ...GOOD.stores, gog: {} } }, folder).verdict,
    'NOT RUN');
});

test('the program reports at most twenty lines', () => {
  write('listing.json', JSON.stringify({ ...GOOD, stores: { steam: {}, appStore: {},
    googlePlay: {}, crazyGames: {} } }));
  const run = spawnSync(process.execPath, [SCRIPT, path.join(folder, 'listing.json')],
    { encoding: 'utf8' });
  assert.equal(run.status, 1, run.stderr);
  const lines = run.stdout.trim().split('\n');
  assert.equal(lines.length, 20);
  assert.match(lines.at(-1), /^log: .*store-check\.log$/);
  const bad = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
});
