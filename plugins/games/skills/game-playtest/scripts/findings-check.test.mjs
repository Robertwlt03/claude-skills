// Start: node --test findings-check.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { linesOf } from './check-output.mjs';

const SCRIPT = fileURLToPath(new URL('./findings-check.mjs', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'playtest Pr\u00fcfung '));
after(() => rmSync(root, { recursive: true, force: true }));

const NOTES = [
  '# Sunday, build 3',
  'A: fell into the gap four times, then put it down',
  'B: walks past the lever, falls into the gap twice',
  'B says the music is nice',
  'C: jumps over it at once, plays three rounds',
  'D: l\u00e4uft am Hebel vorbei und f\u00e4llt in die L\u00fccke',
  'E: over the gap at the second try',
].join('\r\n');

const quote = (tester, line, text, kind = 'did') => ({ tester, line, quote: text, kind });

/** Findings that pass; each test plants one fault in them. */
function good() {
  return {
    notes: '../notes.md',
    question: 'Do they get over the gap?',
    testers: [['A', '2'], ['B', '3-4'], ['C', '5'], ['D', '6'], ['E', '7']]
      .map(([id, lines]) => ({ id, lines, version: '3', stranger: true })),
    causes: [{
      cause: 'The gap looks narrower than it is',
      status: 'cause',
      blocker: true,
      couldShow: ['A', 'B', 'C', 'D', 'E'],
      evidence: [
        quote('A', 2, 'fell into the gap four times'), quote('B', 3, 'falls into the gap  twice'),
        // written with a combining umlaut, as macOS does in file names
        quote('D', 6, 'f\u00e4llt in die L\u00fccke'.normalize('NFD')),
      ],
      against: [quote('C', 5, 'jumps over it at once')],
      change: 'Bright edge on the far side',
      check: 'New testers jump before the edge',
    }],
    verdict: 'change',
    verdictVersions: ['3'],
    reason: 'Three of five fell where the gap looks small.',
  };
}

let count = 0;
function check(findings, script = SCRIPT) {
  count += 1;
  const folder = join(root, `case ${count}`, 'playtest');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, '..', 'notes.md'), NOTES);
  const path = join(folder, 'findings.json');
  writeFileSync(path, typeof findings === 'string' ? findings : JSON.stringify(findings));
  const run = spawnSync(process.execPath, [script, path], { encoding: 'utf8' });
  const { status, stdout, stderr } = run;
  const saved = JSON.parse(readFileSync(join(folder, 'check-result.json'), 'utf8'));
  return { status, stdout, stderr, saved, folder };
}

function rejects(name, expected, plant) {
  test(`rejects ${name}`, () => {
    const findings = good();
    plant(findings);
    const { status, stdout, saved } = check(findings);
    assert.equal(status, 1, stdout);
    assert.match(stdout, /^FAIL {2}playtest findings/);
    assert.match(stdout, expected);
    assert.equal(saved.verdict, 'FAIL');
  });
}

test('passes sound findings and counts people itself', () => {
  const { status, stdout, stderr, saved, folder } = check(good());
  assert.equal(status, 0, stdout + stderr);
  assert.match(stdout, /^PASS {2}playtest findings {2}(\d+)\/\1\n/);
  assert.match(stdout, /3 of 5 \(did 3, against 1\)/);
  assert.match(stdout, /5 people, 5 strangers on 3/);
  assert.equal(saved.passed, saved.total);
  assert.equal(readFileSync(join(folder, '..', 'notes.md'), 'utf8'), NOTES, 'notes stay untouched');
});

rejects('an invented quote', /notes\.md:3 .*not in the notes: "gave up angrily"/, (f) => {
  f.causes[0].evidence[1].quote = 'gave up angrily';
});
rejects('a real quote given to another tester', /not about tester C/, (f) => {
  f.causes[0].evidence[0].tester = 'C';
});
rejects('a real quote on the wrong line', /not in the notes/, (f) => {
  f.causes[0].evidence[1].line = 4;
});
rejects('a quote that could stand anywhere', /too short/, (f) => {
  f.causes[0].evidence[0].quote = 'gap';
});
rejects('an invented line that says the opposite', /not in the notes: "never had trouble"/, (f) => {
  f.causes[0].against[0].quote = 'never had trouble';
});
rejects('a cause made of one person who went on', /needs two people who did it/, (f) => {
  f.causes[0].blocker = false;
  f.causes[0].evidence.length = 1;
});
rejects('a cause made of opinions', /needs two people who did it/, (f) => {
  for (const entry of f.causes[0].evidence) entry.kind = 'said';
});
rejects('someone counted who never got there', /couldShow lacks A/, (f) => {
  f.causes[0].couldShow.shift();
});
rejects('a stop after four strangers', /"stop" needs 5 strangers .* here are 4/, (f) => {
  f.verdict = 'stop';
  f.testers[4].stranger = false;
});
rejects('strangers from another build', /"stop" needs 5 strangers .* here are 4/, (f) => {
  f.verdict = 'stop';
  f.testers[4].version = '2';
});
rejects('continue with a blocker', /although somebody could not go on/, (f) => {
  f.verdict = 'continue';
});
rejects('a percentage from five people', /a share or general claim from 5 people/, (f) => {
  f.reason = '60 % of players fall into the gap.';
});
rejects('a stop without a cause', /"stop" without a cause/, (f) => {
  f.verdict = 'stop';
  f.causes[0].status = 'watch';
});
rejects('a sixth cause', /more than 5 causes/, (f) => {
  f.causes = Array.from({ length: 6 }, () => structuredClone(f.causes[0]));
});
rejects('a cause without a check', /next test should show/, (f) => {
  delete f.causes[0].check;
});
rejects('lines outside the notes', /must look like/, (f) => {
  f.testers[0].lines = '2-900';
});

rejects('one tester as evidence and counter-evidence', /the same person on both sides: B/, (f) => {
  f.causes[0].against.push(quote('B', 3, 'walks past the lever'));
});
const SHARES = [
  'Two thirds of all players fell.', 'Two-thirds fell.', 'Half of the testers fell.',
  'Most players fall there.', 'Sixty percent fell.', '2/3 of the players fell.',
  '9 out of 10 players fall.', 'Zwei Drittel der Spieler fallen.', 'Die meisten Tester fallen.',
  'The majority fell.',
  'Nearly all players fell.', 'Every second player fell.', '2 in 3 players fell.',
  'All players fell.', 'Almost every tester fell.', 'Every player fell.',
  'Hardly any players jump.',
  'Few players see it.', 'Many new players fall.', 'No players saw the edge.',
  'None of the testers saw it.', 'Almost everyone fell.', 'Everybody fell.', 'Hardly anyone jumps.',
  'Two in three players fell.', 'Nine out of ten players fall.', '4 in 5 of them fell.',
  'Alle Spieler fallen.', 'Fast alle fallen.', 'Fast jeder Tester f\u00e4llt.',
  'Jeder zweite Spieler f\u00e4llt.', 'Kaum ein Spieler springt.', 'Kein Spieler springt.',
  'Viele Spieler fallen.', 'Neun von zehn Spielern fallen.', '2 von 10 Testern fallen.',
];
for (const claim of SHARES) {
  rejects(`"${claim}" from five people`, /a share or general claim from 5 people/, (f) => {
    f.reason = claim;
  });
}

test('allows counts and parts of things that are no people', () => {
  const claims = ['Three of five fell.', '3 out of 5 testers fell.',
    'The edge shows for half a second.', 'Two thirds of the gap are dark.',
    '4 of 5 testers fell.', 'Four of the five testers fell.', 'All 5 testers fell.',
    'All five testers fell.', 'None of the 5 testers jumped.', '2 of 3 testers who got there fell.',
    '4 von 5 Testern fielen.', 'Alle f\u00fcnf Tester fielen.', 'Keiner der 5 Tester sprang.',
    'All walls hide what players need.', 'Most of the edge is dark.', 'No hint tells testers why.',
    'New testers jump before the edge.'];
  for (const claim of claims) {
    const { status, stdout } = check({ ...good(), reason: claim });
    assert.equal(status, 0, `${claim}\n${stdout}`);
  }
});

test('allows a percentage in the change, where it is a game value', () => {
  const findings = good();
  findings.causes[0].change = 'Make the gap 20 % narrower';
  const { status, stdout } = check(findings);
  assert.equal(status, 0, stdout);
});

test('takes one file per person', () => {
  const findings = good();
  findings.testers[0].file = '../own.md';
  findings.testers[0].lines = '1';
  findings.causes[0].evidence[0] = quote('A', 1, 'stands before the gap');
  mkdirSync(join(root, `case ${count + 1}`), { recursive: true });
  writeFileSync(join(root, `case ${count + 1}`, 'own.md'), 'stands before the gap, gives up');
  const { status, stdout } = check(findings);
  assert.equal(status, 0, stdout);
});

/** Findings with a second source: the comments from the form, one person per line. */
function withComments(plant = (findings) => findings) {
  const findings = good();
  findings.testers[1].sources = [{ lines: '3-4' }, { file: '../comments.md', lines: '2-3' }];
  findings.causes[0].evidence.push({
    ...quote('B', 2, 'thought the gap was smaller', 'said'), file: '../comments.md',
  });
  plant(findings);
  const folder = join(root, `case ${count + 1}`);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'comments.md'), ['person | question | comment',
    'B | Stop? | thought the gap was smaller', 'C | Stop? | never had any trouble'].join('\n'));
  return check(findings);
}

test('takes several sources for one person and counts the person once', () => {
  const { status, stdout } = withComments();
  assert.equal(status, 0, stdout);
  assert.match(stdout, /3 of 5 \(did 3, against 1\)/);
});

const COMMENT_FAULTS = [
  ['an invented quote in the second source', /comments\.md:2 .*not in the notes/,
    { quote: 'the gap is a cheat' }],
  ['a comment by somebody else', /this comment is from C/,
    { line: 3, quote: 'never had any trouble' }],
  ['a comment taken as something done', /a comment is said, not did/, { kind: 'did' }],
  ['a file that is no source of the tester', /"\.\.\/other\.md" is no source of tester B/,
    { file: '../other.md' }],
];
for (const [name, expected, fault] of COMMENT_FAULTS) {
  test(`rejects ${name}`, () => {
    const { status, stdout } = withComments((f) => Object.assign(f.causes[0].evidence[3], fault));
    assert.equal(status, 1, stdout);
    assert.match(stdout, expected);
  });
}

test('a file that cannot be checked is NOT RUN, never a pass', () => {
  for (const broken of ['{ not json', '{}', '{"testers": [], "causes": []}', 'null',
    JSON.stringify({ ...good(), notes: '../missing.md' }),
    JSON.stringify({ ...good(), causes: [null] })]) {
    const { status, stdout, saved } = check(broken);
    assert.equal(status, 2, stdout);
    assert.match(stdout, /^NOT RUN/);
    assert.equal(saved.verdict, 'NOT RUN');
  }
});

test('says how to start it when the file is missing from the command', () => {
  const { status, stderr } = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
  assert.equal(status, 2);
  assert.match(stderr, /usage/);
});

test('runs through a symlink', (t) => {
  const link = join(root, 'link to check.mjs');
  try {
    symlinkSync(SCRIPT, link);
  } catch (error) {
    if (error.code === 'EPERM') return t.skip('this Windows account may not create symlinks');
    throw error;
  }
  assert.ok(existsSync(link));
  assert.match(check(good(), link).stdout, /^PASS/);
});

test('reads line lists', () => {
  assert.deepEqual([...linesOf('2-4, 7', 9)], [2, 3, 4, 7]);
  for (const wrong of ['', '0', '4-2', '3-10', 'all', undefined]) {
    assert.equal(linesOf(wrong, 9), null);
  }
});
