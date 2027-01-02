import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkPlan } from './countdown.mjs';
import { businessDays, dayOf } from './days.mjs';

const SCRIPT = fileURLToPath(new URL('./countdown.mjs', import.meta.url));
const TODAY = '2027-01-31';
const GOOD = {
  game: 'Tide Boat',
  release: '2027-07-20',
  steam: {
    accountStarted: '2027-02-01', feePaid: '2027-02-10', pageSubmitted: '2027-04-01',
    pagePublic: '2027-04-10',
    exactDate: '2027-05-14', buildSubmitted: '2027-06-18', cleanPcTest: '2027-07-10',
    nextFest: { edition: '2027-06', registered: '2027-04-20', demoSubmitted: '2027-05-09' },
    launchDiscount: { percent: 10, days: 7 },
  },
};
const PLAY = { accountCreated: '2027-01-02', testStarted: '2027-06-10', testers: 15,
  phoneTest: '2027-06-20' };

const check = (plan, today = TODAY, strict = true) =>
  checkPlan(plan, { today: dayOf(today), strict }).found;
const withSteam = (changes) => ({ ...GOOD, steam: { ...GOOD.steam, ...changes } });
const messages = (found) => found.failures.map(({ message }) => message).join('\n');

function inFolder(run) {
  const folder = mkdtempSync(path.join(tmpdir(), 'mein Spiel f\u00fcr \u00d6l-'));
  try {
    return run(folder);
  } finally {
    rmSync(folder, { recursive: true });
  }
}
const start = (script, ...args) =>
  spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

test('a sound plan passes without hints', () => {
  const found = check(GOOD);
  assert.equal(found.verdict, 'PASS', messages(found));
  assert.deepEqual(found.hints, []);
});

test('only real calendar days count as dates', () => {
  assert.equal(dayOf('2027-02-29'), undefined);
  assert.equal(dayOf('1.2.2027'), undefined);
  assert.equal(dayOf('2028-02-29') - dayOf('2028-02-28'), 1);
});

test('the three planted faults: cancelled festival, late page, no closed test', () => {
  const found = check({ ...withSteam({ pagePublic: '2027-07-10',
    nextFest: { edition: '2027-02' } }), googlePlay: { ...PLAY, testStarted: undefined } });
  assert.equal(found.verdict, 'FAIL');
  assert.match(messages(found), /Next Fest 2027-02: cancelled/);
  assert.match(messages(found), /store page public: planned 2027-07-10, latest 2027-07-06 \(rule/);
  assert.match(messages(found), /closed test .* missing from the plan, latest 2027-07-06/);
});

test('each store rule fails on its own', () => {
  const faults = [
    [withSteam({ feePaid: '2027-06-30' }), /app fee paid: planned/],
    [withSteam({ feePaid: undefined }), /app fee paid: missing/],
    [withSteam({ buildSubmitted: '2027-07-21' }), /build handed in: .* after the release/],
    [withSteam({ exactDate: 'May' }), /"May" is no date/],
    [withSteam({ launchDiscount: { percent: 50, days: 7 } }), /discount 50 %/],
    [withSteam({ launchDiscount: { percent: 20, days: 20 } }), /for 20 days/],
    [withSteam({ nextFest: { edition: '2027-10' } }), /no dates known/],
    [withSteam({ nextFest: { ...GOOD.steam.nextFest, usedBefore: true } }), /only once/],
    [withSteam({ nextFest: { ...GOOD.steam.nextFest, registered: '2027-04-26' } }), /registered/],
    [withSteam({ nextFest: { ...GOOD.steam.nextFest, demoSubmitted: '2027-05-25' } }), /demo/],
    [withSteam({ nextFest: { ...GOOD.steam.nextFest, demoSubmitted: undefined } }),
      /demo and its page handed in: missing from the plan, latest 2027-05-24/],
    [{ ...GOOD, release: '2027-06-21' }, /after its end/],
    [{ ...GOOD, googlePlay: { ...PLAY, testers: 11 } }, /needs 12 testers, the plan has 11/],
    [{ ...GOOD, web: { portals: ['poki', 'crazyGames'], phoneTest: '2027-06-01' } }, /Poki/],
    [{ ...GOOD, appStore: { buildSubmitted: '2027-07-01' } },
      /real, weak phone: missing .* \(practice\)/],
  ];
  for (const [plan, expected] of faults) assert.match(messages(check(plan)), expected);
});

test('the judge\'s plan: build in February, account in August, page in October', () => {
  const steam = { accountStarted: '2027-08-01', feePaid: '2027-08-10', pagePublic: '2027-10-10',
    exactDate: '2027-10-10', buildSubmitted: '2027-02-02', cleanPcTest: '2027-12-01' };
  const found = check({ release: '2027-12-09', steam });
  assert.equal(found.verdict, 'FAIL');
  assert.match(messages(found), /buildSubmitted 2027-02-02 comes before accountStarted/);
  assert.match(messages(found), /buildSubmitted 2027-02-02 comes before feePaid/);
  assert.match(found.notRun.join(), /takes the build only after the page was handed in/);
});

test('each wrong order of two steps is found', () => {
  const late = { nextFest: undefined, accountStarted: '2027-01-01' };
  const faults = [
    [{ accountStarted: '2027-02-11' }, /feePaid 2027-02-10 comes before accountStarted/],
    [{ ...late, feePaid: '2027-04-02' }, /pageSubmitted 2027-04-01 comes before feePaid/],
    [{ ...late, pageSubmitted: undefined, feePaid: '2027-04-11' },
      /pagePublic 2027-04-10 comes before feePaid/],
    [{ pageSubmitted: '2027-04-11' }, /pagePublic 2027-04-10 comes before pageSubmitted/],
    [{ ...late, buildSubmitted: '2027-03-31' },
      /buildSubmitted 2027-03-31 comes before pageSubmitted/],
  ];
  for (const [changes, expected] of faults) {
    const { failures } = check(withSteam(changes));
    assert.equal(failures.length, 1, messages({ failures }));
    assert.match(failures[0].message, expected);
  }
  const play = { ...PLAY, accountCreated: '2027-06-11' };
  assert.match(messages(check({ ...GOOD, googlePlay: play })), /testStarted .* before accountCr/);
});

test('a build before the page is public needs the day the page was handed in', () => {
  const early = { buildSubmitted: '2027-04-05' };
  assert.equal(check(withSteam(early)).verdict, 'PASS');
  const unsaid = check(withSteam({ ...early, pageSubmitted: undefined }));
  assert.equal(unsaid.verdict, 'NOT RUN', messages(unsaid));
  assert.match(unsaid.notRun[0], /add "pageSubmitted"/);
  const short = check(withSteam({ pageSubmitted: '2027-04-04' }));
  assert.match(short.hints.join(), /handed in 6 days before/);
});

test('a date is locked in its last 14 days, and a delay without a cut is named', () => {
  const plan = { ...withSteam({ nextFest: undefined }), movedFrom: '2027-02-14' };
  assert.match(messages(check(plan)), /locked since 2027-01-31/);
  const earlier = check(plan, '2027-01-30');
  assert.equal(earlier.verdict, 'PASS', messages(earlier));
  assert.match(earlier.hints.join('\n'), /nothing that was cut/);
});

const sale = (start, changes = {}) => ({ name: 'Autumn', start, end: '2027-10-10', percent: 20,
  ...changes });
const withSales = (sales, changes = {}) =>
  withSteam({ launchDiscount: undefined, sales, ...changes });

test('no sale within 30 days of the release: 29 fails, 30 and 31 pass', () => {
  const plan = (release) => ({ ...withSales([{ seasonal: 'summer-2027', percent: 20 }],
    { nextFest: undefined, buildSubmitted: '2027-04-20', exactDate: '2027-03-20',
      pageSubmitted: '2027-03-01', pagePublic: '2027-03-10', cleanPcTest: '2027-05-01',
      accountStarted: '2027-01-20' }), release });
  const late = messages(check(plan('2027-05-26')));
  assert.match(late, /Summer Sale starts 2027-06-24, 29 days after the release/);
  assert.match(late, /no discount before 2027-06-25/);
  for (const release of ['2027-05-25', '2027-05-24']) {
    const found = check(plan(release));
    assert.equal(found.verdict, 'PASS', messages(found));
    assert.deepEqual(found.hints, []);
  }
});

test('an unplanned seasonal sale that the release shuts out is a hint', () => {
  const found = check({ release: '2027-06-10', steam: {} }, TODAY, false);
  assert.match(found.hints.join('\n'), /no discount in the Steam Summer Sale .* by 2027-05-25/);
});

test('each rule on sales fails on its own', () => {
  const launchDiscount = { percent: 10, days: 7 }; // ends on 27 July
  const faults = [
    [withSales([sale('2027-08-25', { end: '2027-08-30' })], { launchDiscount }),
      /29 days after the launch discount ends on 2027-07-27/],
    [withSales([sale('2027-08-20', { end: '2027-08-30' }), sale('2027-09-28')]),
      /29 days after sale "Autumn" ends on 2027-08-30/],
    [withSales([sale('2027-10-01')], { priceRaised: '2027-09-02' }), /price was raised on/],
    [withSales([sale('2027-10-01')], { priceRaised: 'May' }), /priceRaised "May" is no date/],
    [withSales([sale('2027-10-01', { percent: 5 })]), /with 5 %, allowed are 10 to 95/],
    [withSales([sale('2027-09-25')]), /runs 15 days, allowed are 1 to 14/],
    [withSales([sale('soon')]), /needs "start" and a later "end"/],
  ];
  for (const [plan, expected] of faults) {
    const { failures } = check(plan);
    assert.equal(failures.length, 1, messages({ failures }));
    assert.match(failures[0].message, expected);
  }
});

test('sales with their pauses kept pass, and a later price rise does not touch them', () => {
  const found = check(withSales([sale('2027-08-26', { end: '2027-08-30' }), sale('2027-09-29')],
    { launchDiscount: { percent: 10, days: 7 }, priceRaised: '2027-11-01' }));
  assert.equal(found.verdict, 'PASS', messages(found));
});

test('a seasonal sale without known dates is never a pass', () => {
  const found = check(withSales([{ seasonal: 'autumn-2027', percent: 20 }]));
  assert.equal(found.verdict, 'NOT RUN', messages(found));
  assert.match(found.notRun[0], /autumn-2027.*open Steam's calendar/);
});

test('a build handed in too late for the review time Valve named is a hint', () => {
  assert.equal(businessDays(dayOf('2027-07-02'), dayOf('2027-07-20')), 12);
  const hints = (day) => check(withSteam({ buildSubmitted: day })).hints.join('\n');
  assert.match(hints('2027-07-05'), /11 business days between build and release/);
  assert.doesNotMatch(hints('2027-07-02'), /business days between/);
});

const EVENT = { name: 'Beach Games Week', start: '2027-05-03', end: '2027-05-10',
  deadline: '2027-04-01', takes: 'unreleased', cost: '0 EUR, 6 hours', aiRule: 'not stated',
  fit: 'games about the sea', source: 'https://example.org/beach', checkedOn: '2027-01-01' };
const withEvent = (changes) => ({ ...GOOD, events: [{ ...EVENT, ...changes }] });

test('an event with a fresh source passes, one read over 30 days ago is not run', () => {
  const found = check(withEvent({}));
  assert.equal(found.verdict, 'PASS', messages(found));
  const old = check(withEvent({ checkedOn: '2026-12-31' }));
  assert.equal(old.verdict, 'NOT RUN');
  assert.match(old.notRun[0], /Beach Games Week.*over 30 days ago/);
});

test('each rule on events fails on its own', () => {
  const faults = [
    [{ source: undefined }, /no source/],
    [{ source: 'a friend' }, /no source/],
    [{ checkedOn: undefined }, /"checkedOn" must be/],
    [{ checkedOn: '2027-02-01' }, /"checkedOn" must be/],
    [{ cost: '' }, /"cost" is missing/],
    [{ aiRule: undefined }, /"aiRule" is missing/],
    [{ fit: undefined }, /"fit" is missing/],
    [{ deadline: 'spring' }, /needs "deadline"/],
    [{ deadline: '2027-01-30' }, /registration ended on 2027-01-30/],
    [{ registered: '2027-04-02' }, /registration ended on 2027-04-01/],
    [{ registered: 'yes' }, /registered "yes" is no date/],
    [{ takes: 'all' }, /"takes" must be/],
    [{ takes: 'released' }, /takes only released games/],
    [{ end: '2027-07-20' }, /takes only unreleased games/],
  ];
  for (const [changes, expected] of faults) {
    const { failures } = check(withEvent(changes));
    assert.equal(failures.length, 1, messages({ failures }));
    assert.match(failures[0].message, expected);
  }
});

test('more than three events are named as too many', () => {
  const found = check({ ...GOOD, events: Array(4).fill(EVENT) });
  assert.match(found.hints.join(), /4 events: keep the 3/);
});

test('an older Google account and an organization need no closed test', () => {
  for (const account of [{ accountCreated: '2023-11-13' }, { account: 'organization' }]) {
    const googlePlay = { ...account, phoneTest: '2027-06-20' };
    assert.equal(check({ ...GOOD, googlePlay }).verdict, 'PASS');
  }
});

test('a bare date fails only where a deadline has passed, and names the earliest day', () => {
  assert.equal(check({ release: '2027-10-19', steam: {} }, TODAY, false).verdict, 'PASS');
  const late = check({ release: '2027-02-10', steam: {} }, TODAY, false);
  assert.match(messages(late), /store page public: can no longer be met, latest 2027-01-27/);
  assert.match(late.hints[0], /earliest release .* 2027-02-21/);
});

test('the earliest day is named only if starting today would still be too late', () => {
  const late = check(withSteam({ pagePublic: '2027-07-10', exactDate: undefined }));
  assert.doesNotMatch(late.hints.join('\n'), /earliest release/);
  assert.match(late.hints.join('\n'), /exact date shown on the page: not in the plan/);
});

test('crowded days and weekends are hints, not failures', () => {
  const found = check({ ...GOOD, release: '2027-06-27', steam: { ...GOOD.steam,
    buildSubmitted: '2027-05-20', exactDate: '2027-04-20', cleanPcTest: '2027-06-10' } });
  assert.equal(found.verdict, 'PASS', messages(found));
  assert.match(found.hints.join('\n'), /weekend[\s\S]*Summer Sale/);
});

test('unknown stores and rules that are too old never count as a pass', () => {
  assert.equal(check({ ...GOOD, playstation: {} }).verdict, 'NOT RUN');
  assert.equal(check({ release: '2027-07-20' }).verdict, 'NOT RUN');
  const later = { release: '2027-12-07', steam: {} };
  assert.match(check(later, '2027-05-01', false).notRun[0], /open the stores' pages/);
});

test('the example plan in references/formats.md passes', () => {
  const text = readFileSync(new URL('../references/formats.md', import.meta.url), 'utf8');
  const plan = JSON.parse(text.split('```json')[1].split('```')[0]);
  const found = check(plan, '2027-03-20');
  assert.equal(found.verdict, 'PASS', messages(found) + found.notRun.join());
});

test('the program works with spaces, umlauts and a link, and writes only its own folder', () => {
  inFolder((folder) => {
    const plan = path.join(folder, 'launch plan.json');
    writeFileSync(plan, `\uFEFF${JSON.stringify(GOOD)}`);
    const link = path.join(folder, 'linked scripts');
    symlinkSync(path.dirname(SCRIPT), link, 'junction');
    const run = start(path.join(link, 'countdown.mjs'), plan, '--today', TODAY);
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /^PASS {2}launch dates {2}\d+\/\d+\nlog: /);
    const out = path.join(folder, 'launch-check', 'countdown');
    assert.match(readFileSync(path.join(out, 'countdown.log'), 'utf8'), /2027-07-20 +release/);
    assert.equal(JSON.parse(readFileSync(path.join(out, 'check-result.json'))).verdict, 'PASS');
    writeFileSync(plan, '{broken');
    assert.equal(start(SCRIPT, plan).status, 2);
    assert.equal(existsSync(path.join(out, 'check-result.json')), false, 'an old PASS stays');
  });
});

test('bad input is not run, exit 2, and writes nothing', () => {
  inFolder((folder) => {
    const plan = path.join(folder, 'plan.json');
    writeFileSync(plan, '{"release": "soon"}');
    for (const args of [[plan], [], ['missing.json'], ['--release', '2027-13-01']]) {
      const run = start(SCRIPT, ...args);
      assert.equal(run.status, 2, run.stdout);
      assert.match(run.stdout, /^NOT RUN/);
    }
    assert.equal(existsSync(path.join(folder, 'launch-check')), false);
  });
});
