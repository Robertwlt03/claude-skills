#!/usr/bin/env node
// Counts the answers to a playtest form and sets them beside what the same testers did.
//
// Start:  node form-report.mjs <answers.csv>   lists the columns, for writing form.json
//         node form-report.mjs <form.json>     counts; the format is in references/form-answers.md
// Needs:  Node 22 or newer, no packages
// Writes: with form.json, beside it: form-report.md, comments.md, form-report-result.json and
//         form-report.log. Earlier results of its own are removed first. With a
//         table: nothing. The answers and the events are only read.
import { basename, dirname, extname, join, resolve } from 'node:path';
import process from 'node:process';
import {
  counter, filled, isObject, listOf, persons, plain, read, readJson, removeOwn, report,
  startedDirectly, Unusable, writeOwn,
} from './check-output.mjs';
import { COMMENTS_HEAD, isComments } from './comments-file.mjs';
import { groupsOf, picksOf, same, sectionsOf } from './form-count.mjs';
import { masker, suspicion, titlesAreAnswers } from './form-privacy.mjs';
import { parseTable } from './form-table.mjs';

const COUNTED = ['number', 'choice', 'choices', 'text'];
const KINDS = ['tester', 'private', 'time', 'skip', 'group', ...COUNTED];
const KEYS = ['answers', 'events', 'columns', 'places', 'links', 'ignore'];
// a single letter or letters with a number; anything else, such as TOM, could be a name
const LETTER = /^(?:[A-Z]|[A-Z]{1,3}[- ]?\d{1,4})$/;
const LONG_ANSWER = 20;
const REPORT_HEAD = '# Answers to the form';

const ours = {
  'form-report.md': ([head]) => head === REPORT_HEAD,
  'comments.md': isComments,
};

function load(path) {
  const table = parseTable(read(path), basename(path));
  if (titlesAreAnswers(table.titles)) {
    throw new Unusable(`${basename(path)}: the first row holds answers, not the titles`);
  }
  return table;
}
const names = (people) => people.map((person) => person.who).join(', ');

// ---- who answered -------------------------------------------------------------------------

/** No column passes unseen: each needs a kind, and one that looks like names a confirmation. */
function stopAtNames(columns, titles, rows) {
  const open = titles.filter((title) => !columns.some((column) => column.title === title));
  const doubted = columns.map((column) => ({ ...column, why: suspicion(column, rows) }))
    .filter(({ why }) => why !== null);
  const reasons = [
    ...open.map((title) => `"${title}" has no kind in form.json yet`),
    ...doubted.map(({ title, why }) => `"${title}" ${why}: make it private, or ask the user`
      + ' and set "confirmed": true'),
  ];
  if (reasons.length > 0) throw new Unusable(`columns withheld: ${reasons.join('; ')}`);
}

function columnsOf(form, { titles, rows }) {
  if (!isObject(form.columns)) throw new Unusable('"columns" must name the columns to read');
  const columns = Object.entries(form.columns).map(([title, given]) => {
    const settings = typeof given === 'string' ? { kind: given } : given;
    if (!isObject(settings) || !KINDS.includes(settings.kind)) {
      throw new Unusable(`column "${title}": the kind must be one of ${KINDS.join(', ')}`);
    }
    return { ...settings, title: plain(title) };
  });
  const missing = columns.find(({ title }) => !titles.includes(title));
  if (missing) throw new Unusable(`the answers have no column "${missing.title}"`);
  if (columns.filter(({ kind }) => kind === 'tester').length > 1) {
    throw new Unusable('only one column can hold the tester letter');
  }
  const open = columns.find(({ kind, options }) => kind === 'choices' && !Array.isArray(options));
  if (open) throw new Unusable(`column "${open.title}": choices need their "options"`);
  if (!columns.some(({ kind }) => COUNTED.includes(kind))) {
    throw new Unusable('no column holds an answer');
  }
  stopAtNames(columns, titles, rows);
  return columns;
}

/** Names the person of a row by letter, or by row if there is none. Never shows a wrong letter. */
function whoIs({ row, cells }, letterTitle, file, check) {
  const letter = letterTitle ? cells.get(letterTitle).toUpperCase() : '';
  const fits = letter === '' || LETTER.test(letter);
  if (letterTitle) check(fits, `${file} row ${row}: this is no tester letter, counted by row`);
  return { letter: fits ? letter : '', who: fits && letter ? letter : `row ${row}` };
}

/** The last answer of a tester counts. Without a letter only equal long answers are one person. */
function withoutRepeats(people, columns) {
  const texts = columns.filter(({ kind }) => kind === 'text').map(({ title }) => title);
  const keyOf = ({ letter, cells }) => {
    if (letter) return letter;
    const long = texts.some((title) => cells.get(title).length >= LONG_ANSWER);
    return long ? JSON.stringify(columns.map(({ title }) => cells.get(title))) : null;
  };
  const last = new Map(people.map((person) => [keyOf(person), person]));
  const kept = people.filter((person) => [null, undefined].includes(keyOf(person))
    || last.get(keyOf(person)) === person);
  return { kept, repeated: people.filter((person) => !kept.includes(person)) };
}

function readPeople(form, table, columns, file, check) {
  const hidden = columns.filter(({ kind }) => kind === 'private').map(({ title }) => title);
  const letterTitle = columns.find(({ kind }) => kind === 'tester')?.title;
  // somebody who typed a name where the letter belongs is hidden as well
  const typed = table.rows.map(({ cells }) => cells.get(letterTitle) ?? '')
    .filter((text) => !LETTER.test(text.toUpperCase()));
  const given = table.rows.flatMap(({ cells }) => hidden.map((title) => cells.get(title)));
  const mask = masker([...given, ...typed]);
  const ignored = (form.ignore ?? []).map((letter) => String(letter).toUpperCase());
  const people = table.rows
    .map((entry) => ({ ...entry, ...whoIs(entry, letterTitle, file, check) }))
    .filter(({ letter }) => !ignored.includes(letter))
    .map((person) => ({
      ...person, cells: new Map([...person.cells].map(([title, text]) => [title, mask(text)])),
    }));
  if (people.length === 0) throw new Unusable('only ignored rows, so nobody answered');
  return { ...withoutRepeats(people, columns), ignored };
}

// ---- open answers -------------------------------------------------------------------------

function commentsOf(columns, people) {
  const texts = columns.filter(({ kind }) => kind === 'text');
  return people.flatMap((person) => texts
    .filter(({ title }) => person.cells.get(title) !== '')
    .map(({ title }) => ({ person, title, text: person.cells.get(title) })))
    .map((comment, index) => ({ ...comment, line: index + 2 }));
}

function placesOf(form) {
  const places = Object.entries(form.places ?? {});
  const wrong = places.find(([, words]) => !Array.isArray(words) || !words.every(filled));
  if (wrong) throw new Unusable(`place "${wrong[0]}" needs a list of words`);
  return places.map(([name, words]) => ({ name, words }));
}

/** Whole words only, so list plurals and other names of a place as words of their own. */
function mentions(text, words) {
  const padded = ` ${text.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ')} `;
  return words.some((word) => padded
    .includes(` ${word.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim()} `));
}

function placeSections(form, comments) {
  const places = placesOf(form).map(({ name, words }) => ({
    name, found: comments.filter(({ text }) => mentions(text, words)),
  }));
  const placed = new Set(places.flatMap(({ found }) => found));
  places.push({ name: 'no place named', found: comments.filter((entry) => !placed.has(entry)) });
  return places.map(({ name, found }) => ({
    head: `${name}: ${persons(new Set(found.map(({ person }) => person)).size)}`,
    lines: found.map(({ person, line, text }) => `- ${person.who}, comments.md:${line}: "${text}"`),
  }));
}

// ---- said and did -------------------------------------------------------------------------

function readEvents(form, folder, ignored) {
  if (form.events === undefined) return null;
  const table = load(resolve(folder, form.events));
  for (const title of ['tester', 'event']) {
    if (!table.titles.includes(title)) throw new Unusable(`the events have no column "${title}"`);
  }
  const done = new Map();
  for (const { cells } of table.rows) {
    const letter = cells.get('tester').toUpperCase();
    if (ignored.includes(letter)) continue;
    done.set(letter, (done.get(letter) ?? new Set()).add(cells.get('event')));
  }
  return done;
}

function countLetters(people, events) {
  const letters = people.map(({ letter }) => letter).filter(Boolean);
  const both = letters.filter((letter) => events.has(letter)).length;
  return `letters: ${both} in form and game, ${people.length - both} only in the form,`
    + ` ${events.size - both} only in the game`;
}

function joinOne(link, columns, people, events, check) {
  const { question, answer, event, reached } = link;
  const column = columns.find(({ title }) => filled(question) && title === plain(question));
  if (!column || !['choice', 'choices'].includes(column.kind) || !filled(answer)) {
    throw new Unusable(`link to "${question}": name a choice column and one of its answers`);
  }
  const all = new Set([...events.values()].flatMap((set) => [...set]));
  for (const name of [event, reached].filter((entry) => entry !== undefined)) {
    check(all.has(name), `no game sent the event "${name}": misspelled or never recorded`);
  }
  const saidIt = (person) => picksOf(column, person).some((pick) => same(pick, answer));
  const given = people.filter((person) => picksOf(column, person).length > 0);
  check(given.some(saidIt) || column.options?.some((option) => same(option, answer)),
    `nobody answered "${answer}" to "${column.title}": check the spelling`);
  const known = given.filter(({ letter }) => events.has(letter));
  const could = known.filter(({ letter }) => !reached || events.get(letter).has(reached));
  const didIt = ({ letter }) => events.get(letter).has(event);
  const pick = (said, did) => could.filter((p) => saidIt(p) === said && didIt(p) === did);
  const only = pick(true, false);
  const silent = pick(false, true);
  const left = reached ? `, ${known.length - could.length} never got to ${reached}` : '';
  return `"${column.title}" ${answer} / ${event}: said and did ${pick(true, true).length},`
    + ` said only ${only.length}${only.length ? ` (${names(only)})` : ''},`
    + ` did only ${silent.length}${silent.length ? ` (${names(silent)})` : ''},`
    + ` neither ${pick(false, false).length}; left out: ${given.length - known.length} without`
    + ` a game record${left}`;
}

function joinAll(form, columns, people, events, check) {
  if (!events) {
    if (form.links !== undefined) throw new Unusable('"links" need the file "events"');
    return [];
  }
  const links = listOf(form.links ?? [], 'links');
  return [countLetters(people, events),
    ...links.map((link) => joinOne(link, columns, people, events, check))];
}

// ---- the whole report ---------------------------------------------------------------------

function readForm(path) {
  const form = readJson(path);
  const unknown = Object.keys(form).find((key) => !KEYS.includes(key));
  if (unknown) throw new Unusable(`unknown key "${unknown}", known are ${KEYS.join(', ')}`);
  if (!filled(form.answers)) throw new Unusable('"answers" must name the table with the answers');
  return form;
}

function pageOf(who, skipped, joined, sections, places) {
  return [REPORT_HEAD, '', who, '', skipped,
    ...(joined.length ? ['', '## Said and did', '', ...joined.map((line) => `- ${line}`)] : []),
    ...sections.flatMap(([title, lines]) => ['', `## ${title}`, '', ...lines]),
    ...(places.length ? ['', '## Open answers by place'] : []),
    ...places.flatMap(({ head, lines }) => ['', `### ${head}`, '', ...lines])];
}

function checkForm(path) {
  const folder = dirname(path);
  // an old result could hold the names that stop this run
  for (const [name, isOurs] of Object.entries(ours)) removeOwn(join(folder, name), isOurs);
  const form = readForm(path);
  const file = basename(form.answers);
  const table = load(resolve(folder, form.answers));
  const columns = columnsOf(form, table);
  const { check, failures, total } = counter();
  const { kept: people, repeated, ignored } = readPeople(form, table, columns, file, check);
  const joined = joinAll(form, columns, people, readEvents(form, folder, ignored), check);
  const sections = sectionsOf(columns, people, groupsOf(columns, people), file, check);
  const comments = commentsOf(columns, people);
  const places = comments.length ? placeSections(form, comments) : [];

  const unread = columns.filter(({ kind }) => ['private', 'time', 'skip'].includes(kind))
    .map(({ title }) => title);
  const who = `${persons(people.length)} answered; sent more than once, counted once:`
    + ` ${repeated.length ? names(repeated) : 'nobody'}`;
  const skipped = unread.length ? `left out: ${unread.join(', ')}` : 'every column was read';
  check(people.length > 0, 'nobody answered');

  const lines = comments.map(({ person, title, text }) => `${person.who} | ${title} | ${text}`);
  const page = pageOf(who, skipped, joined, sections, places);
  writeOwn(join(folder, 'comments.md'), [COMMENTS_HEAD, ...lines], ours['comments.md']);
  writeOwn(join(folder, 'form-report.md'), page, ours['form-report.md']);
  return {
    failures,
    total: total(),
    counts: [who, skipped, ...joined,
      ...sections.map(([title, [first]]) => `${title}: ${first}`),
      ...places.map(({ head }) => `open answers, ${head}`),
      'names inside open answers may be left: read comments.md before you share it'],
  };
}

// ---- first look ---------------------------------------------------------------------------

/** Shows the titles and how the columns are filled, never a value: any value could be a name. */
function listColumns(path) {
  const { titles, rows } = load(path);
  const lines = titles.map((title) => {
    const values = rows.map(({ cells }) => cells.get(title)).filter((value) => value !== '');
    const why = suspicion({ title, kind: 'text' }, rows);
    return `"${title}": ${values.length} of ${rows.length} filled,`
      + ` ${new Set(values).size} different${why ? `; ${why}` : ''}`;
  });
  return ['NOT RUN  form answers  0/0', 'not run: nothing counted yet, these are the columns:',
    ...lines, `give every column a kind in form.json: ${KINDS.join(', ')}`];
}

function look(path) {
  try {
    console.log(listColumns(path).join('\n'));
  } catch (error) {
    if (!(error instanceof Unusable)) throw error;
    console.log(`NOT RUN  form answers  0/0\nnot run: ${error.message}`);
  }
  return 2;
}

function main(argument) {
  const isTable = argument && ['.csv', '.tsv', '.txt'].includes(extname(argument).toLowerCase());
  if (isTable) return look(resolve(argument));
  return report(argument, {
    tool: 'form-report',
    title: 'form answers',
    usage: '<answers.csv or form.json>',
    saved: 'form-report-result.json',
    work: checkForm,
  });
}

if (startedDirectly(import.meta.url)) process.exitCode = main(process.argv[2]);
