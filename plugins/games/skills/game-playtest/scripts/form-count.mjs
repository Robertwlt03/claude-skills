// Counts numbers, choices and groups in the answers to a form. Not started by itself.
import { persons, plain } from './check-output.mjs';

const PEOPLE_FOR_A_SHARE = 100;
const PEOPLE_FOR_A_MEDIAN = 5;
export const MOST_CHOICES = 15;
export const SOMETHING_ELSE = 'something else';

export const same = (a, b) => plain(a).toLowerCase() === plain(b).toLowerCase();

export function tally(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]);
}

/** A share with its margin, only from 100 people on; below that the count has to do. */
function shareOf(count, people) {
  if (people < PEOPLE_FOR_A_SHARE) return '';
  const margin = Math.ceil(98 / Math.sqrt(people));
  return ` (${Math.round((100 * count) / people)} %, give or take ${margin} points)`;
}

function numbersIn(column, people, file, check) {
  const { title, min = -Infinity, max = Infinity } = column;
  const values = [];
  for (const { row, cells } of people.filter((person) => person.cells.get(title) !== '')) {
    const text = cells.get(title).replace(',', '.');
    const value = /^-?\d+(?:\.\d+)?$/.test(text) ? Number(text) : NaN;
    const fits = value >= min && value <= max;
    check(fits, `${file} row ${row}: "${title}" is no number in its range, left out`);
    if (fits) values.push(value);
  }
  return values.sort((a, b) => a - b);
}

function describeNumbers(values) {
  if (values.length === 0) return 'no answers';
  if (values.length < PEOPLE_FOR_A_MEDIAN) return `too few for a median: ${values.join(', ')}`;
  const middle = values.length / 2;
  const median = (values[Math.ceil(middle) - 1] + values[Math.floor(middle)]) / 2;
  const spread = `median ${median}, from ${values[0]} to ${values.at(-1)}`;
  if (values.length < PEOPLE_FOR_A_SHARE) return spread;
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  return `${spread}, average ${average.toFixed(1)}`;
}

/** Takes the known options out of a cell with several; what stays is the tester's own answer. */
function optionsIn(text, options) {
  let rest = ` ${text} `;
  const found = [];
  for (const option of [...options].sort((a, b) => b.length - a.length)) {
    const at = rest.toLowerCase().indexOf(option.toLowerCase());
    const alone = at > 0 && /[\s,;]/.test(rest[at - 1]) && /[\s,;]/.test(rest[at + option.length]);
    if (!alone) continue;
    found.push(option);
    rest = `${rest.slice(0, at)};${rest.slice(at + option.length)}`;
  }
  return /[^\s,;]/.test(rest) ? [...found, SOMETHING_ELSE] : found;
}

export function picksOf({ title, kind, options }, { cells }) {
  const text = cells.get(title);
  if (text === '') return [];
  if (kind === 'choices') return optionsIn(text, options.map(plain));
  if (!Array.isArray(options)) return [text];
  return [options.map(plain).find((option) => same(option, text)) ?? SOMETHING_ELSE];
}

function countPicks(column, people) {
  const picks = people.map((person) => picksOf(column, person)).filter((list) => list.length > 0);
  const known = (column.options ?? []).map((option) => [plain(option), 0]);
  const counts = new Map([...known, ...tally(picks.flat())]);
  return { answered: picks.length, counts: [...counts].sort((a, b) => b[1] - a[1]) };
}

function describePicks(column, people) {
  const { answered, counts } = countPicks(column, people);
  return counts
    .map(([pick, count]) => `${pick}: ${count} of ${answered}${shareOf(count, answered)}`);
}

export function groupsOf(columns, people) {
  return columns.filter(({ kind }) => kind === 'group').flatMap((column) => {
    const groupOf = (person) => picksOf(column, person)[0] ?? 'not answered';
    return tally(people.map(groupOf)).map(([name]) => ({
      name: `${column.title} = ${name}`,
      people: people.filter((person) => groupOf(person) === name),
    }));
  });
}

const smallNote = (count) => (count < PEOPLE_FOR_A_MEDIAN ? ', too few to compare' : '');

function numberSection(column, people, groups, file, check) {
  const values = numbersIn(column, people, file, check);
  const quiet = () => true;
  return [
    `${values.length} of ${people.length} answered: ${describeNumbers(values)}`,
    `How often each value came: ${tally(values).sort((a, b) => a[0] - b[0])
      .map(([value, count]) => `${value} (${count})`).join(', ') || 'none'}`,
    ...groups.map((group) => {
      const own = numbersIn(column, group.people, file, quiet);
      return `- ${group.name}: ${persons(own.length)}, ${describeNumbers(own)}`;
    }),
  ];
}

function choiceSection(column, people, groups, check) {
  const { answered, counts } = countPicks(column, people);
  check(counts.length <= MOST_CHOICES,
    `"${column.title}" has ${counts.length} different answers: read it as text`);
  return [
    `${answered} of ${people.length} answered`,
    ...describePicks(column, people).map((line) => `- ${line}`),
    ...groups.map((group) => `- ${group.name} (${persons(group.people.length)}`
      + `${smallNote(group.people.length)}): ${describePicks(column, group.people).join('; ')}`),
  ];
}

/** One section per counted question: its title and its lines, the first one sums it up. */
export function sectionsOf(columns, people, groups, file, check) {
  const count = {
    number: (column) => numberSection(column, people, groups, file, check),
    choice: (column) => choiceSection(column, people, groups, check),
    choices: (column) => choiceSection(column, people, groups, check),
  };
  return columns.filter(({ kind }) => count[kind])
    .map((column) => [column.title, count[column.kind](column)]);
}
