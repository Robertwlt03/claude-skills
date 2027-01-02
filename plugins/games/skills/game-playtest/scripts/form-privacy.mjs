// Finds columns that could name a person, and takes names and addresses out of texts.
// Not started by itself. Nothing here decides that a column is harmless: every column has to be
// classed in form.json, and what looks like names stops until the user has confirmed it.
import { picksOf, SOMETHING_ELSE } from './form-count.mjs';

// only a hint for titles, never complete: the values are judged as well
const PRIVATE_TITLE = new RegExp('\\b(?:(?:sur|last|first|full|nick|user|vor|nach)?-?name|e-?mail'
  + '|mail|phone|telephone|telefon|mobile|discord|address|adresse|handle|contact)\\b', 'i');
const LONGEST_PRIVATE_TITLE = 4;
const LONGEST_NAME = 4;
const SHORTEST_ANY_CASE = 3;
const UNSHOWN = ['private', 'tester'];

const PATTERNS = [
  [/[^\s<>,;()]+@[^\s<>,;()]+\.[^\s<>,;()]+/g, '[mail]'],
  [/[^\s<>,;()]+\s*[([]\s*at\s*[)\]]\s*[^\s<>,;()]+/gi, '[mail]'],
  [/(?:https?:\/\/|www\.)\S+/gi, '[link]'],
  [/(?<![\p{L}\d])[+0]\d[\d\s()/.-]{5,}\d(?!\d)/gu, '[phone]'],
  [/(?<!\d)\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}(?!\d)/g, '[phone]'],
  [/(?<![\p{L}\d])@[\p{L}\d_.]{2,}/gu, '[handle]'],
  [/[\p{L}\d_.]{2,}#\d{4}(?!\d)/gu, '[handle]'],
];
const ONLY_MARKS = /^(?:\s*\[(?:mail|link|phone|handle)][\s,;]*)+$/;
const LONG_NUMBER = /^[+(]?\d(?:[\s()/.-]*\d){6,}$/;
const LONGEST_ADDRESS = 10;
const POST_CODE = /(?<![\p{L}\d])\d{4,5}(?![\p{L}\d])/u;
const STREET = /\p{L}{3,} \d{1,4} ?[a-z]?(?:,|$)/iu;
const CLOCK_OR_DATE = /\d{1,4}[:./-]\d{1,2}/;

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const withoutContacts = (text) => PATTERNS
  .reduce((rest, [pattern, mark]) => rest.replace(pattern, mark), text);
const isContact = (text) => LONG_NUMBER.test(text) || ONLY_MARKS.test(withoutContacts(text));
const isShort = (text) => /\p{L}/u.test(text) && text.split(' ').length <= LONGEST_NAME;

export const looksPrivate = (title) => title.split(' ').length <= LONGEST_PRIVATE_TITLE
  && PRIVATE_TITLE.test(title);

/** True if half of all answers are a few words long and half of those differ, as names do. */
function readLikeNames(values, answered) {
  const short = values.filter(isShort);
  return short.length > 0 && short.length * 2 >= answered
    && new Set(short).size * 2 >= short.length;
}

const isAddress = (text) => text.split(' ').length <= LONGEST_ADDRESS && /\p{L}/u.test(text)
  && (POST_CODE.test(text) || STREET.test(text));

/** Says why a column could name people, or null. Never contains a value. */
export function suspicion(column, rows) {
  if (UNSHOWN.includes(column.kind) || column.confirmed === true) return null;
  const filled = rows.filter(({ cells }) => cells.get(column.title) !== '');
  const values = filled.map(({ cells }) => cells.get(column.title));
  if (column.kind === 'time') {
    return values.every((value) => CLOCK_OR_DATE.test(value)) ? null : 'holds more than times';
  }
  if (looksPrivate(column.title)) return 'has a title that asks for a name or an address';
  const addresses = values.filter(isAddress).length;
  if (values.some(isContact) || (addresses > 0 && addresses * 2 >= values.length)) {
    return 'holds addresses, phone numbers or handles';
  }
  // an answer the form itself offers is no name
  const own = Array.isArray(column.options)
    ? filled.filter((row) => picksOf(column, row).includes(SOMETHING_ELSE))
      .map(({ cells }) => cells.get(column.title))
    : values;
  return readLikeNames(own, values.length)
    ? 'holds short, mostly different answers, as names are' : null;
}

/** A title row that is missing would show the first tester as titles. */
export const titlesAreAnswers = (titles) => titles.some(isContact);

/** The cell itself and its words; of a mail address only what stands before the @. */
function wordsOf(cell) {
  const words = cell.replace(/(?<=\S)@\S+/g, '').split(/[^\p{L}]+/u);
  return [cell, ...words].filter((word) => word.length > 1);
}

/** Two letters such as Jo are only replaced with a capital, or "no" and "so" would go as well. */
function formsOf(word) {
  const capital = word[0].toUpperCase() + word.slice(1).toLowerCase();
  return word.length < SHORTEST_ANY_CASE ? [capital, word.toUpperCase()] : [word];
}

/** The words as one pattern, longest first; without words it can match nothing. */
function anyOf(words) {
  if (words.length === 0) return '(?!)';
  const longestFirst = [...words].sort((a, b) => b.length - a.length).map(escaped);
  const ending = "(?:['\u2019]?s)?(?![\\p{L}\\d])";
  return `(?<![\\p{L}\\d])(?:${longestFirst.join('|')})${ending}`;
}

/** Builds a function that replaces addresses, numbers, links and the given names in a text. */
export function masker(names) {
  const words = [...new Set(names.flatMap(wordsOf).flatMap(formsOf))];
  const known = [
    new RegExp(anyOf(words.filter((word) => word.length >= SHORTEST_ANY_CASE)), 'giu'),
    new RegExp(anyOf(words.filter((word) => word.length < SHORTEST_ANY_CASE)), 'gu'),
  ];
  return (text) => known
    .reduce((rest, pattern) => rest.replace(pattern, '[name]'), withoutContacts(text));
}
