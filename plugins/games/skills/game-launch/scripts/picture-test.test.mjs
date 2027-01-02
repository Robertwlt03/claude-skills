import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { bestByLuck, chanceOfGap, interval, neededImpressions } from './chance.mjs';
import { judge } from './picture-test.mjs';

const SCRIPT = fileURLToPath(new URL('./picture-test.mjs', import.meta.url));
let folder;
before(() => { folder = mkdtempSync(path.join(tmpdir(), 'Bilder f\u00fcr \u00d6l-')); });
after(() => rmSync(folder, { recursive: true }));

/** A cleanly run test; each result is [plays, impressions]. */
const sheet = (results, changes = {}) => ({ days: 7, looks: 1, planned: 0, source: 'home page',
  pictures: results.map(([plays, impressions], at) => ({ name: `P${at + 1}`, plays, impressions })),
  ...changes });
const hints = (input) => judge(input).found.hints.join('\n');
const near = (got, wanted, slack) => assert.ok(Math.abs(got - wanted) <= slack, `${got}`);
const run = (...args) => spawnSync(process.execPath, args, { encoding: 'utf8' });

// Reference values from Python: statistics.NormalDist and exact whole-number arithmetic.
test('needed impressions match the reference values', () => {
  const wanted = [[0.02, 0.03, 1, 3826], [0.02, 0.03, 3, 5103], [0.02, 0.03, 10, 6489],
    [0.027, 0.028, 1, 419816], [0.017, 0.045, 1, 601]];
  for (const [from, to, pairs, needed] of wanted) {
    assert.equal(neededImpressions(from, to, pairs), needed);
    assert.equal(neededImpressions(to, from, pairs), needed);
  }
});

test('the exact test matches the reference values', () => {
  const wanted = [[1, 10, 11, 14, 0.0027594562], [3, 4, 1, 4, 0.4857142857],
    [77, 3826, 115, 3826, 0.0066974493], [160, 8000, 205, 8000, 0.0196979287]];
  for (const [plays, impressions, otherPlays, otherImpressions, chance] of wanted) {
    const other = { plays: otherPlays, impressions: otherImpressions };
    near(chanceOfGap({ plays, impressions }, other), chance, 1e-8);
    near(chanceOfGap(other, { plays, impressions }), chance, 1e-8);
  }
});

test('ranges and the luckiest picture match the reference values', () => {
  const [low, high] = interval(3, 100);
  near(low, 0.01025, 0.00001);
  near(high, 0.08452, 0.00001);
  assert.equal(interval(0, 50)[0], 0);
  assert.deepEqual(bestByLuck({ rate: 0.02, pictures: 20, impressions: 500 }),
    { usual: 0.032, oneInTwenty: 0.04 });
});

test('a real difference is clear', () => {
  const { verdict, winner, found } = judge(sheet([[77, 3826], [125, 3826]], { planned: 3826 }));
  assert.deepEqual([verdict, winner, found.verdict], ['clear', 'P2', 'PASS']);
  assert.doesNotMatch(found.hints.join(), /peeking|unequal|hardly/);
});

test('planted fault: a lucky one among equal pictures does not win', () => {
  const lucky = [[160, 8000], [165, 8000], [205, 8000]];
  const alone = [[160, 8000], [205, 8000]];
  assert.equal(judge(sheet(alone)).verdict, 'clear', 'alone it would look like a winner');
  const { verdict, winner, found } = judge(sheet(lucky));
  assert.deepEqual([verdict, winner, found.verdict], ['not clear', undefined, 'FAIL']);
  const twenty = [[22, 500], ...Array(19).fill([10, 500])];
  assert.equal(judge(sheet(twenty)).verdict, 'too few');
});

/** Repeatable throws of a die: a small linear generator with a fixed start. */
function dice(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 2 ** 32;
    return state / 2 ** 32;
  };
}

test('equal pictures win at most one test in twenty', () => {
  const next = dice(7);
  const plays = () => Array.from({ length: 1000 }, next).filter((value) => value < 0.03).length;
  let wins = 0;
  for (let round = 0; round < 200; round += 1) {
    const results = Array.from({ length: 4 }, () => [plays(), 1000]);
    if (judge(sheet(results)).winner) wins += 1;
  }
  assert.ok(wins <= 10, `${wins} of 200`);
});

test('planted fault: peeking is punished and named', () => {
  const lead = [[160, 8000], [205, 8000]];
  assert.equal(judge(sheet(lead, { looks: 10 })).verdict, 'not clear');
  assert.match(hints(sheet(lead, { looks: 10 })), /peeking: 10 looks/);
  assert.match(hints(sheet(lead, { looks: undefined })), /peeking: "looks" is missing/);
  const early = judge(sheet([[10, 1000], [60, 1000]], { planned: 4000 }));
  assert.equal(early.verdict, 'too few');
  assert.match(early.found.notRun.join(), /stopped early: 4,000/);
});

test('a picture that was hardly shown is not tested, not bad', () => {
  const starved = sheet([[200, 8000], [1, 12], [90, 8000]]);
  const { verdict, found } = judge(starved);
  assert.equal(verdict, 'too few');
  assert.match(found.hints.join('\n'), /hardly shown: "P2". That means not tested, not bad/);
  assert.match(found.hints.join('\n'), /unequal distribution/);
  assert.match(found.hints.join('\n'), /"P1".*clearly ahead of "P3"/);
  assert.match(hints(sheet([[20, 900], [0, 0]])), /"P2": never shown/);
  assert.equal(judge(sheet([[0, 5000], [0, 5000]])).verdict, 'too few');
  assert.equal(judge(sheet([[0, 0], [0, 0]])).verdict, 'too few');
});

test('a short or mixed test is named', () => {
  const text = hints(sheet([[77, 3826], [125, 3826]],
    { days: 3, source: '', planned: null, looks: null }));
  assert.match(text, /"looks" is missing/);
  assert.match(text, /full week/);
  assert.match(text, /"source" is missing/);
  assert.match(text, /"planned" is missing/);
});

test('input that cannot be judged is refused', () => {
  const one = { name: 'a', impressions: 10, plays: 1 };
  const refused = [[{}, /at least two/], [{ pictures: [one, one] }, /of its own/],
    [{ pictures: [one, { name: 'b', rate: 4.5 }] }, /a rate alone proves nothing/],
    [{ pictures: [one, { name: 'b', impressions: 1, plays: 2 }] }, /more plays/],
    [sheet([[1, 10], [1, 10]], { looks: 0 }), /"looks"/],
    [sheet([[1, 10], [1, 10]], { worthFinding: 0 }), /"worthFinding"/]];
  for (const [input, message] of refused) assert.throws(() => judge(input), message);
});

test('the program prints, writes and ends as promised, also through a link', () => {
  const link = path.join(folder, 'linked script.mjs');
  symlinkSync(SCRIPT, link);
  const need = run(link, 'need', '--from', '2', '--to', '3');
  assert.match(need.stdout, /^3,826 impressions per picture, 7,652 for 2/);
  const three = run(SCRIPT, 'need', '--from', '2', '--to', '3', '--pictures', '3');
  assert.match(three.stdout, /^5,103 impressions per picture, 15,309 for 3/);
  const luck = run(SCRIPT, 'luck', '--rate', '2', '--pictures', '20', '--impressions', '500');
  assert.match(luck.stdout,
    /usually shows about 3.2 %, and in one test of twenty 4.0 % or more/);

  const file = path.join(folder, 'picture-test.json');
  const cases = [[[[77, 3826], [125, 3826]], 0, /^PASS {2}picture test: clear, "P2" is ahead/],
    [[[160, 8000], [165, 8000]], 1, /^FAIL {2}picture test: not clear/],
    [[[9, 300], [14, 300]], 2, /^NOT RUN {2}picture test: too few/]];
  for (const [results, status, head] of cases) {
    writeFileSync(file, JSON.stringify(sheet(results)));
    const judged = run(SCRIPT, 'judge', file);
    assert.equal(judged.status, status, judged.stdout + judged.stderr);
    assert.match(judged.stdout, head);
    assert.match(judged.stdout, /log: .*picture-test\.log\n$/);
  }
  const saved = path.join(folder, 'launch-check', 'picture-test', 'check-result.json');
  assert.equal(JSON.parse(readFileSync(saved, 'utf8')).verdict, 'NOT RUN');
  writeFileSync(file, '{}');
  assert.equal(run(SCRIPT, 'judge', file).status, 2);
  assert.equal(existsSync(saved), false, 'an old verdict must not outlive an unreadable file');
  assert.equal(run(SCRIPT).status, 0, 'without arguments it explains itself');
  for (const bad of [['need', '--from', '2'], ['judge', path.join(folder, 'lost.json')]]) {
    assert.equal(run(SCRIPT, ...bad).status, 2);
  }
});
