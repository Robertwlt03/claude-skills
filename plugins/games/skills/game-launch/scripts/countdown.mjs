// Counts back from a release date: what must be done by when, and which date cannot be met.
//
// Start:  node countdown.mjs <launch-plan.json>
//         node countdown.mjs --release 2027-10-19 --stores steam,googlePlay
//         Options: --today 2027-01-31, --out <folder for the log>
// Needs:  Node 22 or later, no packages, no network. Writes countdown.log and check-result.json
//         into launch-check/countdown beside the plan. The plan's format: references/formats.md.
// Exit:   0 every date fits, 1 a date breaks a rule or is missing, 2 not readable or incomplete.
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { businessDays, dayOf, localToday, textOf, weekday } from './days.mjs';
import { clearOld, Findings, finish, orRefuse, readJson, startedDirectly } from './result.mjs';
import { checkEvents, checkSales, SEASONAL } from './sales-events.mjs';

// The stores change their rules. Every entry was read on the stores' own pages on this day.
export const CHECKED_ON = '2027-01-01';
const STALE_AFTER = 90; // days, a judgment
const REVIEW = 12; // business days for a build at most, said by Valve on 3 November 2026

// Steam's own calendar. Deadlines end in Pacific time, so in Europe plan one day earlier.
const FESTS = {
  '2027-02': { cancelled: true },
  '2027-06': {
    register: '2027-04-25', trailer: '2027-05-03', press: '2027-05-10', submit: '2027-05-24',
    start: '2027-06-14', end: '2027-06-21',
  },
};
const CROWDED = [
  ...Object.values(SEASONAL),
  ['Steam Next Fest', '2027-06-14', '2027-06-21'],
];

// Days before release. `rule`: the store enforces it. `aim`: better, and `by` says who says so.
const PHONE = { label: 'played on a real, weak phone', aim: 21, by: 'practice', required: true };
const STEPS = {
  steam: {
    accountStarted: { label: 'account opened, tax and identity handed in', aim: 114,
      by: 'practice: 47 days wait reported in November 2026, then page and 60 days of date' },
    feePaid: { label: 'app fee paid', rule: 21, aim: 60, by: 'practice', required: true,
      skip: (steam) => steam.firstTitles === false },
    pageSubmitted: { label: 'store page handed in for review', aim: 67,
      by: 'Steam advises: 7 days before it goes public' },
    pagePublic: { label: 'store page public', rule: 14, aim: 60, by: 'Steam advises',
      required: true },
    exactDate: { label: 'exact date shown on the page', aim: 60, by: 'Steam advises' },
    buildSubmitted: { label: 'release build handed in', aim: 30,
      by: 'practice: a review, a repair and a second review', required: true },
    cleanPcTest: { label: 'installed and played on a PC without tools', aim: 7, by: 'practice',
      required: true },
  },
  googlePlay: {
    testStarted: { label: 'closed test with 12 testers running', rule: 14, aim: 28,
      by: 'practice: 14 days, then about a week each for two reviews', required: true,
      skip: (play) => !needsClosedTest(play) },
    phoneTest: PHONE,
  },
  appStore: {
    buildSubmitted: { label: 'build handed in for review', aim: 14, by: 'practice',
      required: true },
    phoneTest: PHONE,
  },
  roblox: {
    openTo16Plus: { label: 'public for 16 and older, so the evaluation can run', aim: 60,
      by: 'the evaluation looks at 60 days', required: true,
      skip: ({ audience }) => audience === '16+' },
    phoneTest: PHONE,
  },
  web: { phoneTest: PHONE },
  itch: {},
};

// Which step needs which other one first. `why` names the store's rule behind it.
const ORDER = {
  steam: [
    ['accountStarted', 'feePaid', 'the fee is paid in the finished account'],
    ['feePaid', 'pageSubmitted', 'the fee opens the game in Steamworks'],
    ['feePaid', 'pagePublic', 'the fee opens the game in Steamworks'],
    ['feePaid', 'buildSubmitted', 'the fee opens the game in Steamworks'],
    ['accountStarted', 'buildSubmitted', 'without an account there is nothing to hand in'],
    ['accountStarted', 'pagePublic', 'without an account there is no page'],
    ['pageSubmitted', 'pagePublic', 'the page is reviewed before it can be public'],
    ['pageSubmitted', 'buildSubmitted', 'Steam takes the build only after the page'],
  ],
  googlePlay: [['accountCreated', 'testStarted', 'the test runs in the account']],
};

function needsClosedTest({ account, accountCreated }) {
  if (account === 'organization') return false;
  return !(dayOf(accountCreated) <= dayOf('2023-11-13'));
}

/** One step of one store against its latest days. */
function checkStep(context, store, id, step) {
  const { found, calendar, release, today, strict, plan } = context;
  const name = `${store}: ${step.label}`;
  const given = plan[store][id];
  const rule = step.rule === undefined ? undefined : release - step.rule;
  const aim = release - step.aim;
  const latest = `latest ${textOf(rule ?? aim)}`;
  const state = { name, rule, aim, by: step.by, planned: undefined };
  calendar.push(state);

  if (given === undefined || given === null) {
    if (strict && step.required) {
      const source = rule === undefined ? step.by : 'rule';
      found.expect(false, `${name}: missing from the plan, ${latest} (${source})`);
    } else if (rule !== undefined) {
      found.expect(rule >= today, `${name}: can no longer be met, ${latest} (rule)`);
    }
    if (strict && !step.required && aim >= today) {
      found.hints.push(`${name}: not in the plan, better by ${textOf(aim)} (${step.by})`);
    }
    if (aim < today && !(rule < today)) {
      found.hints.push(`${name}: better by ${textOf(aim)}, already past (${step.by})`);
    }
    return;
  }
  const planned = dayOf(given);
  if (!found.expect(planned !== undefined, `${name}: "${given}" is no date like 2027-04-30`)) {
    return;
  }
  state.planned = planned;
  const broken = rule === undefined ? 'which is after the release' : `${latest} (rule)`;
  if (!found.expect(planned <= (rule ?? release), `${name}: planned ${given}, ${broken}`)) return;
  if (planned > aim) {
    found.hints.push(`${name}: planned ${given}, better by ${textOf(aim)} (${step.by})`);
  }
}

/** The order of a store's steps. Equal days are allowed; absent dates are judged elsewhere. */
function checkOrder({ found, plan }, store) {
  const entry = plan[store];
  for (const [before, after, why] of ORDER[store] ?? []) {
    const wrong = dayOf(entry[before]) > dayOf(entry[after]);
    found.expect(!wrong, `${store}: ${after} ${entry[after]} comes before ${before} `
      + `${entry[before]}: ${why} (rule)`);
  }
}

/** A build may wait for a page that is not public yet, but not for one never handed in. */
function checkPageFirst({ found, plan: { steam } }) {
  const [submitted, open] = [steam.pageSubmitted, steam.pagePublic].map(dayOf);
  if (submitted === undefined && dayOf(steam.buildSubmitted) < open) {
    found.notRun.push(`steam: the build is handed in on ${steam.buildSubmitted}, the page is `
      + `public on ${steam.pagePublic}; Steam takes the build only after the page was handed in `
      + '(rule): add "pageSubmitted"');
  }
  if (open - submitted >= 0 && open - submitted < 7) {
    found.hints.push(`steam: the page is handed in ${open - submitted} days before it should be `
      + 'public, Steam advises 7');
  }
}

function checkFest({ found, calendar, release, today, strict, plan: { steam } }) {
  const fest = steam.nextFest;
  if (!fest) return;
  const dates = FESTS[fest.edition];
  if (!found.expect(dates, `Next Fest ${fest.edition}: no dates known on ${CHECKED_ON}, `
    + 'open the store\'s calendar')) return;
  if (!found.expect(!dates.cancelled, `Next Fest ${fest.edition}: cancelled by Valve, plan the `
    + 'next one or go without')) return;
  found.expect(!fest.usedBefore, 'Next Fest: this game took part before, each game may only once');
  found.expect(release > dayOf(dates.end),
    `Next Fest ${fest.edition}: the release must come after its end on ${dates.end} (rule)`);
  const page = dayOf(steam.pagePublic);
  found.expect(page !== undefined && page < dayOf(dates.start),
    `Next Fest ${fest.edition}: needs a public store page before ${dates.start} (rule)`);
  const steps = [['registered', 'registered', dates.register],
    ['demoSubmitted', 'demo and its page handed in', dates.submit]];
  for (const [id, label, last] of steps) {
    const name = `Next Fest ${fest.edition}: ${label}`;
    const planned = dayOf(fest[id]);
    calendar.push({ name, rule: dayOf(last), by: '', planned });
    if (fest[id] === undefined) {
      const late = dayOf(last) < today;
      found.expect(!late && !strict, `${name}: `
        + `${late ? 'can no longer be met' : 'missing from the plan'}, latest ${last} (rule)`);
    } else {
      found.expect(planned <= dayOf(last), `${name}: planned ${fest[id]}, latest ${last} (rule)`);
    }
  }
  if (!(dayOf(fest.demoSubmitted) <= dayOf(dates.press))) {
    found.hints.push(`Next Fest: for the press preview hand the demo in by ${dates.press}`);
  }
}

function checkSteam(context) {
  const { found, release, today, plan: { steam, movedFrom, cut } } = context;
  checkFest(context);
  checkSales(context, CHECKED_ON);
  checkPageFirst(context);
  const waiting = businessDays(dayOf(steam.buildSubmitted), release);
  if (steam.buildSubmitted && waiting < REVIEW) {
    found.hints.push(`steam: ${waiting} business days between build and release; Valve said on `
      + `3 November 2026 that a review takes up to ${REVIEW}`);
  }
  const discount = steam.launchDiscount;
  if (discount) {
    found.expect(discount.percent >= 10 && discount.percent <= 40,
      `steam: launch discount ${discount.percent} %, allowed are 10 to 40 (rule)`);
    found.expect(discount.days >= 7 && discount.days <= 14,
      `steam: launch discount for ${discount.days} days, allowed are 7 to 14 (rule)`);
  }
  if (movedFrom !== undefined) {
    const locked = dayOf(movedFrom) - 14;
    found.expect(today < locked, `steam: the date ${movedFrom} has been locked since `
      + `${Number.isNaN(locked) ? 'an unreadable day' : textOf(locked)} (rule)`);
    if (!cut) found.hints.push('the date moved, but the plan names nothing that was cut for it');
  }
  if ([0, 6].includes(weekday(release))) {
    found.hints.push(`${textOf(release)} is a weekend: Steam's personal calendar shows Monday`);
  }
  for (const [name, from, to] of CROWDED) {
    if (release >= dayOf(from) && release <= dayOf(to)) {
      found.hints.push(`${textOf(release)} lies inside ${name}, ${from} to ${to} (practice)`);
    }
  }
}

/** The first release day the stores' waiting times allow if every open step starts today. */
function earliest({ plan, today }) {
  const days = [today];
  for (const [store, steps] of Object.entries(STEPS)) {
    if (!plan[store]) continue;
    for (const [id, step] of Object.entries(steps)) {
      if (step.rule === undefined || step.skip?.(plan[store])) continue;
      const soonest = today + (id === 'pagePublic' ? 7 : 0); // Steam's advice for the review
      days.push(Math.min(dayOf(plan[store][id]) ?? soonest, soonest) + step.rule);
    }
  }
  return Math.max(...days);
}

function calendarLines(calendar, release) {
  const last = ({ rule, aim }) => aim ?? rule;
  return [`Calendar, rules read on ${CHECKED_ON}:`,
    'aim         latest (rule)  planned     step',
    ...calendar.toSorted((a, b) => last(a) - last(b)).map(({ name, rule, aim, planned, by }) => {
      const cell = (day, width) => (day === undefined ? '-' : textOf(day)).padEnd(width);
      return `${cell(aim, 12)}${cell(rule, 15)}${cell(planned, 12)}${name}${by ? ` (${by})` : ''}`;
    }),
    `${textOf(release).padEnd(39)}release`];
}

/** Checks a plan. `strict` is for a written plan: a required step that is absent is a failure. */
export function checkPlan(plan, { today, strict = true }) {
  const found = new Findings();
  const release = dayOf(plan.release);
  if (release === undefined) throw new Error('"release" must be a date like 2027-10-19');
  const context = { found, calendar: [], release, today, strict, plan };
  found.expect(release > today, `the release date ${plan.release} is not in the future`);
  if (today - dayOf(CHECKED_ON) > STALE_AFTER) {
    found.notRun.push(`these rules were read on ${CHECKED_ON}: open the stores' pages`);
  }
  const notStores = new Set(['game', 'release', 'movedFrom', 'cut', 'events']);
  const stores = Object.keys(plan).filter((key) => !notStores.has(key));
  if (stores.length === 0) found.notRun.push('the plan names no store');
  for (const store of stores) {
    if (!Object.hasOwn(STEPS, store)) {
      found.notRun.push(`${store}: this script knows no dates for it`);
      continue;
    }
    for (const [id, step] of Object.entries(STEPS[store])) {
      if (!step.skip?.(plan[store])) checkStep(context, store, id, step);
    }
    checkOrder(context, store);
  }
  if (plan.steam) checkSteam(context);
  checkEvents(context);
  if (strict && plan.googlePlay && needsClosedTest(plan.googlePlay)) {
    found.expect(plan.googlePlay.testers >= 12, 'googlePlay: the closed test needs 12 testers, '
      + `the plan has ${plan.googlePlay.testers ?? 'none'} (rule)`);
  }
  const portals = plan.web?.portals ?? [];
  found.expect(!portals.includes('poki') || portals.length === 1,
    'web: Poki wants the game on no other web portal, choose one (rule)');
  const first = earliest(context);
  if (first > release) {
    found.hints.unshift(`earliest release the waiting times allow: ${textOf(first)}`);
  }
  return { found, calendar: calendarLines(context.calendar, release) };
}

function run(args) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    release: { type: 'string' }, stores: { type: 'string' }, today: { type: 'string' },
    out: { type: 'string' },
  } });
  const [file] = positionals;
  if (positionals.length > 1 || Boolean(file) === Boolean(values.release)) {
    throw new Error('usage: countdown.mjs <launch-plan.json> | --release <date> --stores steam');
  }
  const folder = path.resolve(values.out
    ?? path.join(file ? path.dirname(file) : '.', 'launch-check', 'countdown'));
  clearOld(folder);
  const plan = file ? readJson(file) : { release: values.release,
    ...Object.fromEntries((values.stores ?? 'steam').split(',').map((name) => [name.trim(), {}])) };
  const today = values.today === undefined ? localToday() : dayOf(values.today);
  if (today === undefined) throw new Error('--today must be a date like 2027-01-31');
  const { found, calendar } = checkPlan(plan, { today, strict: Boolean(file) });
  return finish({ tool: 'countdown', what: 'launch dates', found, details: calendar, folder });
}

if (startedDirectly(import.meta.url)) process.exitCode = orRefuse('launch dates', run);
