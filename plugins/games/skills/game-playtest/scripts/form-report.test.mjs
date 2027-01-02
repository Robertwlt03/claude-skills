// Start: node --test form-report.test.mjs
// All answers are invented; no person in them exists.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import { parseTable } from './form-table.mjs';
import { testFolder } from './test-folder.mjs';

const start = testFolder('form-report');

const ANSWERS = [
  'Time,Your letter,E-mail,Name,Played this genre,Score,Did you find the lever?,'
    + 'Which sounds did you hear?,What nearly made you stop?',
  '10:00,a1,zora@example.com,Zora Quill,never,8,Yes,"Wind, far away, Bell",'
    + '"The bridge, it ""eats"" me',
  'twice"',
  '10:05,A2,,,often,3,Yes,Bell,Zora told me to write to zora@example.com about the bridge',
  '10:07,A3,,,never,7,No,,',
  '10:09,A4,,,often,"6,5",Yes,Wind,The map. Call 0151 2345678',
  '10:11,A5,,,never,9,No,Dripping,',
  '10:12,,,,often,4,No,,Nothing really, ',
  '10:13,A3,,,never,5,No,,I got lost at the river',
  '',
].join('\r\n').replace('Nothing really, ', '"Nothing, really"');

const EVENTS = [
  'tester,event,minute',
  'A1,lever_seen,1', 'A1,lever_used,2', 'A2,lever_seen,1', 'A3,lever_seen,2', 'A3,lever_used,4',
  'A5,start,0', 'B9,lever_seen,1', 'T0,lever_used,1',
].join('\n');

const form = () => ({
  answers: 'answers.csv',
  events: 'events.csv',
  columns: {
    Time: 'time',
    'Your letter': 'tester',
    'E-mail': 'private',
    Name: 'private',
    'Played this genre': 'group',
    Score: { kind: 'number', min: 0, max: 10 },
    'Did you find the lever?': { kind: 'choice', options: ['Yes', 'No'] },
    'Which sounds did you hear?': { kind: 'choices', options: ['Wind, far away', 'Wind', 'Bell'] },
    'What nearly made you stop?': 'text',
  },
  places: { bridge: ['bridge', 'river'], map: ['map'] },
  links: [{
    question: 'Did you find the lever?', answer: 'Yes', event: 'lever_used', reached: 'lever_seen',
  }],
  ignore: ['T0'],
});

const confirmed = (kind) => ({ kind, confirmed: true });

const run = (settings = form(), answers = ANSWERS, more = {}) => start(
  { 'form.json': settings, 'answers.csv': answers, 'events.csv': EVENTS, ...more },
  'form.json',
);

function rejects(name, expected, plant) {
  test(`rejects ${name}`, () => {
    const { status, stdout } = run(form(), plant(ANSWERS));
    assert.equal(status, 1, stdout);
    assert.match(stdout, /^FAIL {2}form answers/);
    assert.match(stdout, expected);
  });
}

function notRun(name, expected, settings, answers = ANSWERS) {
  test(`does not run with ${name}`, () => {
    const changed = form();
    settings(changed);
    const { status, stdout, text } = run(changed, answers);
    assert.equal(status, 2, stdout);
    assert.match(stdout, /^NOT RUN {2}form answers/);
    assert.match(stdout, expected);
    assert.equal(text('form-report.md'), null, 'an old or half report must not stay');
  });
}

test('counts people, numbers, groups and choices', () => {
  const { status, stdout, stderr, text } = run();
  assert.equal(status, 0, stdout + stderr);
  const page = text('form-report.md');
  assert.match(page, /6 people answered; sent more than once, counted once: A3/);
  // 8, 3, 6.5, 9, 4 and the second answer of A3: 5
  assert.match(page, /6 of 6 answered: median 5\.75, from 3 to 9/);
  assert.match(page, /Played this genre = never: 3 people, too few for a median: 5, 8, 9/);
  assert.match(page, /- Yes: 3 of 6\n- No: 3 of 6/);
  assert.match(page, /- Bell: 2 of 4/);
  assert.match(page, /- Wind, far away: 1 of 4/, 'an option with a comma stays one option');
  assert.match(page, /- something else: 1 of 4/);
  assert.match(page, /often \(3 people, too few to compare\)/);
});

test('reads quoted cells and sorts open answers by place, one line each', () => {
  const { text } = run();
  const comments = text('comments.md').split('\n');
  assert.equal(comments[0], 'person | question | comment');
  assert.equal(comments[1], 'A1 | What nearly made you stop? | The bridge, it "eats" me twice');
  assert.match(text('form-report.md'), /### bridge: 3 people\n\n- A1, comments\.md:2: /);
  assert.match(text('form-report.md'), /### no place named: 1 person\n\n- row 7, /);
});

test('sets words beside play and shows who is missing', () => {
  const { stdout } = run();
  assert.match(stdout, /letters: 4 in form and game, 2 only in the form, 1 only in the game/);
  assert.match(stdout, /Yes \/ lever_used: said and did 1, said only 1 \(A2\), did only 1 \(A3\)/);
  assert.match(stdout, /neither 0; left out: 2 without a game record, 1 never got to lever_seen/);
});

test('leaves names, addresses and numbers out of everything it writes', () => {
  const { stdout, text } = run();
  const all = ['form-report.md', 'comments.md', 'form-report.log', 'form-report-result.json']
    .map(text).join('\n') + stdout;
  for (const secret of [/zora/i, /quill/i, /example\.com/, /2345678/]) {
    assert.doesNotMatch(all, secret);
  }
  assert.match(all, /A2 \| .* \| \[name] told me to write to \[mail] about the bridge/);
  assert.match(all, /left out: Time, E-mail, Name/);
});

const ASKED = 'Wie hei\u00dft du?';
const UNKNOWN_TITLE = [
  `${ASKED},Why?`,
  'Chris,Annika told me that the bridge is too narrow',
  "Chris,Jo fell in and Roberts lever got stuck on Jo's side",
  'Annika,So I walked past the lever without seeing it',
  'Robert,It was no fun to me in the dark down there',
  'Jo,The lever looked like a part of the wall',
].join('\n');
const asked = (kind) => ({
  answers: 'answers.csv', columns: { 'Why?': 'text', ...(kind ? { [ASKED]: kind } : {}) },
});
const INVENTED = /chris|annika|robert|\bjo\b/i;

test('withholds names under a title it does not know, until the column is classed', () => {
  const look = start({ 'answers.csv': UNKNOWN_TITLE }, 'answers.csv');
  assert.match(look.stdout, /5 filled, 4 different; holds short, mostly different answers/);
  assert.doesNotMatch(look.stdout, INVENTED);
  for (const kind of [undefined, 'text', 'group', 'choice', 'skip']) {
    const { status, stdout, text } = run(asked(kind), UNKNOWN_TITLE);
    assert.equal(status, 2, `${kind}: ${stdout}`);
    assert.match(stdout, /columns withheld: "Wie hei\u00dft du\?"/);
    assert.doesNotMatch(stdout + text('form-report.log'), INVENTED);
    assert.equal(text('comments.md'), null);
  }
});

test('takes the names of a private column out of the comments, short ones and with an s', () => {
  const { status, stdout, text } = run(asked('private'), UNKNOWN_TITLE);
  assert.equal(status, 0, stdout);
  const comments = text('comments.md');
  assert.doesNotMatch(comments + stdout + text('form-report.md'), INVENTED);
  assert.match(comments, /\[name] fell in and \[name] lever got stuck on \[name] side/);
  assert.match(comments, /It was no fun to me/);
});

test('removes the comments of an earlier run when a column is withheld', () => {
  const old = { 'comments.md': 'person | question | comment\nrow 2 | Why? | Annika told me' };
  const { status, text } = run(asked(), UNKNOWN_TITLE, old);
  assert.equal(status, 2);
  assert.equal(text('comments.md'), null);
});

test('shows a name typed into a group with options only as something else', () => {
  const answers = ['Genre?,Score', 'often,1', 'often,2', 'never,3', 'Annika,4'].join('\n');
  const columns = { 'Genre?': { kind: 'group', options: ['often', 'never'] }, Score: 'number' };
  const { status, stdout, text } = run({ answers: 'answers.csv', columns }, answers);
  assert.equal(status, 0, stdout);
  assert.match(text('form-report.md'), /Genre\? = something else: 1 person/);
  assert.doesNotMatch(text('form-report.md'), INVENTED);
});

const CONTACTS = {
  'mail addresses': ['zora@example.com', 'tam@example.org'],
  'phone numbers': ['5550102233', '+49 151 0000000'],
  handles: ['@zora_q', 'tam#1234'],
  'postal addresses': ['Invented Lane 12, 12345 Nowhere Upon Example', 'Mill Road 3, 54321 Else'],
};
for (const [what, cells] of Object.entries(CONTACTS)) {
  test(`withholds ${what} passed as an answer, whatever the title`, () => {
    const rows = cells.map((cell, index) => `"${cell}",${index}`);
    const answers = ['Anything?,Score', ...rows].join('\n');
    for (const kind of ['text', 'number', 'skip']) {
      const columns = { 'Anything?': kind, Score: 'number' };
      const { status, stdout } = run({ answers: 'answers.csv', columns }, answers);
      assert.equal(status, 2, stdout);
      assert.match(stdout, /withheld: "Anything\?" holds addresses, phone numbers or handles/);
    }
  });
}

test('does not take the first tester for the titles', () => {
  const answers = 'Zora,zora@example.com\nTam,x';
  const { status, stdout } = start({ 'answers.csv': answers }, 'answers.csv');
  assert.equal(status, 2);
  assert.match(stdout, /the first row holds answers/);
  assert.doesNotMatch(stdout, /zora/i);
});

test('writes no share and no average below 100 people, and both from 100 on', () => {
  const rows = (count) => ['Score,Again?', ...Array.from({ length: count },
    (_, i) => `${i % 11},${i % 4 ? 'yes' : 'no'}`)].join('\n');
  const settings = { answers: 'answers.csv', columns: { Score: 'number', 'Again?': 'choice' } };
  const small = run(settings, rows(99)).text('form-report.md');
  assert.doesNotMatch(small, /%|average/);
  const large = run(settings, rows(100)).text('form-report.md');
  assert.match(large, /yes: 75 of 100 \(75 %, give or take 10 points\)/);
  assert.match(large, /average \d/);
});

test('counts equal long answers without a letter once, equal short ones each', () => {
  const long = 'The lever is as gray as the wall';
  const answers = ['Why?', long, long, 'no', 'no'].join('\n');
  const { text } = run({ answers: 'answers.csv', columns: { 'Why?': confirmed('text') } }, answers);
  assert.match(text('form-report.md'), /3 people answered; .* counted once: row 2/);
});

test('reads semicolons, tabs and the UTF-16 files of spreadsheets', () => {
  const columns = { Score: 'number', 'Gef\u00fchl': confirmed('text') };
  const settings = { answers: 'answers.csv', columns };
  const table = 'Score;Gef\u00fchl\n4;gut, aber kurz\n5;"sch\u00f6n"';
  const utf16 = Buffer.from(`\uFEFF${table.replaceAll(';', '\t')}`, 'utf16le');
  for (const answers of [table, utf16]) {
    const { status, stdout, text } = run(settings, answers);
    assert.equal(status, 0, stdout);
    assert.match(text('comments.md'), /row 3 \| Gef\u00fchl \| sch\u00f6n/);
  }
});

rejects('a name where the letter belongs, without showing it', /row 7: this is no tester letter/,
  (text) => text.replace('10:12,,', '10:12,Zora,'));
rejects('a score outside the scale', /row 3: "Score" is no number in its range/,
  (text) => text.replace('often,3,', 'often,30,'));
rejects('a score in words', /row 3: "Score" is no number in its range/,
  (text) => text.replace('often,3,', 'often,three,'));

test('rejects an event that no game sent, instead of counting zero', () => {
  const settings = form();
  settings.links[0].event = 'lever_usd';
  const { status, stdout } = run(settings);
  assert.equal(status, 1);
  assert.match(stdout, /no game sent the event "lever_usd"/);
});

test('rejects an answer that nobody could give', () => {
  const settings = form();
  settings.links[0].answer = 'Yep';
  const { status, stdout } = run(settings);
  assert.equal(status, 1);
  assert.match(stdout, /nobody answered "Yep"/);
});

test('rejects free text counted as a choice', () => {
  const answers = ['Why?', ...Array.from({ length: 16 }, (_, i) => `reason ${i}`)].join('\n');
  const settings = { answers: 'answers.csv', columns: { 'Why?': confirmed('choice') } };
  const { status, stdout } = run(settings, answers);
  assert.equal(status, 1);
  assert.match(stdout, /16 different answers: read it as text/);
});

notRun('a renamed column', /no column "Rating"/, (f) => { f.columns.Rating = 'number'; });
notRun('a misspelled key', /unknown key "link"/, (f) => { f.link = []; });
notRun('an unknown kind', /the kind must be one of/, (f) => { f.columns.Score = 'stars'; });
notRun('a name as group', /"Name" has a title that asks for a name/,
  (f) => { f.columns.Name = 'group'; });
notRun('a column without a kind', /"Name" has no kind in form\.json yet/,
  (f) => { delete f.columns.Name; });
notRun('names passed as times', /"Name" holds more than times/,
  (f) => { f.columns.Name = 'time'; });
notRun('choices without options', /need their "options"/,
  (f) => { delete f.columns['Which sounds did you hear?'].options; });
notRun('links but no events', /"links" need the file/, (f) => { delete f.events; });
notRun('a missing table', /cannot read/, (f) => { f.answers = 'gone.csv'; });
notRun('titles only', /holds no rows/, () => {}, ANSWERS.split('\r\n')[0]);
notRun('a row that lost a cell', /row 4 has 8 cells, the titles have 9/, () => {},
  ANSWERS.replace('10:07,', ''));
notRun('a quote that never ends', /broken quote/, () => {}, `${ANSWERS}"open`);
notRun('a file in another encoding', /not UTF-8/, () => {},
  Buffer.from('Gef\u00fchl\ngut', 'latin1'));

test('never overwrites a file it did not write, but its own', () => {
  const mine = run(form(), ANSWERS, { 'comments.md': 'my own notes' });
  assert.equal(mine.status, 2);
  assert.match(mine.stdout, /was not written by this script/);
  assert.equal(mine.text('comments.md'), 'my own notes');
  const own = run();
  assert.equal(own.again().status, 0);
});

test('lists the columns of a table without showing any value', () => {
  const { status, stdout, text } = start({ 'answers.csv': ANSWERS }, 'answers.csv');
  assert.equal(status, 2);
  assert.match(stdout, /^NOT RUN/);
  assert.match(stdout, /"Name": 1 of 7 filled, 1 different; has a title that asks for a name/);
  assert.match(stdout, /"Played this genre": 7 of 7 filled, 2 different\n/);
  assert.doesNotMatch(stdout, /zora|river|often/i);
  assert.equal(text('form-report.log'), null);
});

test('keeps two columns with the same title apart', () => {
  const { titles, rows } = parseTable('a,a,b\n1,,3\n', 'x.csv');
  assert.deepEqual(titles, ['a', 'a (2)', 'b']);
  assert.equal(rows[0].cells.get('a (2)'), '');
});
