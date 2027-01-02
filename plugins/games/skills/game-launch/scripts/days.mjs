// Calendar days as plain numbers, shared by the date checks of this skill.
const DAY = 86_400_000;

/** Days since 1970, or undefined for anything that is not a real calendar day. */
export function dayOf(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text ?? '')) return undefined;
  const time = Date.parse(`${text}T00:00:00Z`);
  const real = !Number.isNaN(time) && new Date(time).toISOString().startsWith(text);
  return real ? time / DAY : undefined;
}

export const textOf = (day) => new Date(day * DAY).toISOString().slice(0, 10);

/** 0 for Sunday to 6 for Saturday. */
export const weekday = (day) => new Date(day * DAY).getUTCDay();

export function localToday() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY;
}

/** Monday to Friday after `from`, up to and with `to`. Public holidays are not known here. */
export function businessDays(from, to) {
  let count = 0;
  for (let day = from + 1; day <= to; day += 1) {
    if (![0, 6].includes(weekday(day))) count += 1;
  }
  return count;
}
