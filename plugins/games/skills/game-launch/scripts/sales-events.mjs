// Two parts of a launch plan that countdown.mjs checks: planned sales on Steam, and events.
import { dayOf, textOf } from './days.mjs';

// Steam's four seasonal sales are the only ones without a pause between two discounts.
export const SEASONAL = {
  'winter-2026': ['Steam Winter Sale', '2026-12-17', '2027-01-04'],
  'spring-2027': ['Steam Spring Sale', '2027-03-18', '2027-03-25'],
  'summer-2027': ['Steam Summer Sale', '2027-06-24', '2027-07-08'],
};
const PAUSE = 30; // days without a discount after release, a raised price or another discount
const FRESH = 30; // days until an event's page has to be opened again, a judgment
const FEW = 3; // events in one plan, a judgment

/** Start and end of one planned sale, or undefined with the reason noted. */
function readSale(found, sale, tableDate) {
  if (sale.seasonal !== undefined) {
    const known = Object.hasOwn(SEASONAL, sale.seasonal) ? SEASONAL[sale.seasonal] : undefined;
    if (!known) {
      found.notRun.push(`sale "${sale.seasonal}": no seasonal sale with known dates on `
        + `${tableDate}, open Steam's calendar`);
      return undefined;
    }
    const [name, start, end] = known;
    return { name, seasonal: true, percent: sale.percent, start: dayOf(start), end: dayOf(end) };
  }
  const name = `sale "${sale.name ?? 'without a name'}"`;
  const [start, end] = [dayOf(sale.start), dayOf(sale.end)];
  const readable = found.expect(start !== undefined && end >= start,
    `${name}: needs "start" and a later "end" like 2027-09-30`);
  return readable ? { name, seasonal: false, percent: sale.percent, start, end } : undefined;
}

function checkPause(found, sale, [since, what]) {
  const first = since + PAUSE;
  found.expect(sale.start >= first, `steam: ${sale.name} starts ${textOf(sale.start)}, `
    + `${sale.start - since} days after ${what} ${textOf(since)}; no discount before `
    + `${textOf(first)} (rule)`);
}

function checkSale(found, sale, { release, raised }) {
  found.expect(sale.percent >= 10 && sale.percent <= 95,
    `steam: ${sale.name} with ${sale.percent ?? 'no'} %, allowed are 10 to 95 (rule)`);
  checkPause(found, sale, [release, 'the release on']);
  if (raised <= sale.start) checkPause(found, sale, [raised, 'the price was raised on']);
  if (sale.seasonal) return;
  const length = sale.end - sale.start;
  found.expect(length >= 1 && length <= 14,
    `steam: ${sale.name} runs ${length} days, allowed are 1 to 14 (rule)`);
}

/** Planned sales against Steam's pauses. A themed fest counts as an ordinary sale. */
export function checkSales({ found, release, plan: { steam } }, tableDate) {
  const planned = new Set((steam.sales ?? []).map(({ seasonal }) => seasonal));
  for (const [id, [name, from, to]] of Object.entries(SEASONAL)) {
    if (planned.has(id)) continue; // checked as a planned sale below
    const last = dayOf(from) - PAUSE;
    if (release > last && release <= dayOf(to)) {
      found.hints.push(`no discount in the ${name} from ${from}: for that the release must be `
        + `by ${textOf(last)} (rule)`);
    }
  }
  const raised = dayOf(steam.priceRaised);
  found.expect(steam.priceRaised === undefined || raised !== undefined,
    `steam: priceRaised "${steam.priceRaised}" is no date like 2027-04-30`);
  const sales = (steam.sales ?? []).map((sale) => readSale(found, sale, tableDate))
    .filter(Boolean).toSorted((a, b) => a.start - b.start);
  for (const sale of sales) checkSale(found, sale, { release, raised });

  const launchDays = steam.launchDiscount?.days;
  let before = launchDays ? [release + launchDays, 'the launch discount ends on'] : undefined;
  for (const sale of sales.filter(({ seasonal }) => !seasonal)) {
    if (before) checkPause(found, sale, before);
    before = [sale.end, `${sale.name} ends on`];
  }
}

const NEEDED = {
  fit: 'why this game fits', cost: 'its cost in money and hours', aiRule: 'its rule on AI',
};

function checkSource({ found, today }, name, { source, checkedOn }) {
  found.expect(/^https:\/\/\S+\.\S+/.test(source ?? ''),
    `${name}: no source, give the link of the organizer's own page`);
  const read = dayOf(checkedOn);
  const known = found.expect(read !== undefined && read <= today,
    `${name}: "checkedOn" must be the day its page was opened`);
  if (known && today - read > FRESH) {
    found.notRun.push(`${name}: its page was read on ${checkedOn}, over ${FRESH} days ago, `
      + 'open it again');
  }
}

function checkEventDates({ found, today, release }, name, event) {
  const [start, end, deadline] = [event.start, event.end, event.deadline].map(dayOf);
  const readable = start !== undefined && end >= start && deadline !== undefined;
  if (!found.expect(readable, `${name}: needs "deadline", "start" and "end" as dates`)) return;
  const signed = dayOf(event.registered);
  found.expect(event.registered === undefined || signed !== undefined,
    `${name}: registered "${event.registered}" is no date`);
  found.expect((signed ?? today) <= deadline,
    `${name}: registration ended on ${event.deadline} (rule)`);
  const takes = found.expect(['unreleased', 'released', 'both'].includes(event.takes),
    `${name}: "takes" must be unreleased, released or both`);
  if (!takes || event.takes === 'both') return;
  const out = release <= (event.takes === 'released' ? start : end);
  found.expect(out === (event.takes === 'released'),
    `${name}: takes only ${event.takes} games, the release is ${textOf(release)} (rule)`);
}

/** Events a person means to enter. Without a source or with an old one, none counts as checked. */
export function checkEvents(context) {
  const { found, plan: { events = [] } } = context;
  for (const event of events) {
    const name = `event "${event.name ?? 'without a name'}"`;
    checkSource(context, name, event);
    for (const [id, what] of Object.entries(NEEDED)) {
      found.expect(typeof event[id] === 'string' && event[id].trim(),
        `${name}: "${id}" is missing: ${what}, or "not stated"`);
    }
    checkEventDates(context, name, event);
  }
  if (events.length > FEW) {
    found.hints.push(`${events.length} events: keep the ${FEW} that fit best (judgment)`);
  }
}
