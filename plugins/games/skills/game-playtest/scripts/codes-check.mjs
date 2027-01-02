#!/usr/bin/env node
// Checks how many comments were sorted into codes: is every comment in a code or set aside, does
// each code carry a real quote, how many people stand behind it, did a person check a sample?
//
// Start:  node codes-check.mjs <codes.json>   the format is in references/form-answers.md
// Needs:  Node 22 or newer, no packages
// Writes: hand-check.md, codes-check-result.json and codes-check.log beside codes.json; the
//         comments are only read
import { hash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import {
  checkWords, counter, filled, isObject, linesOf, listOf, persons, plain, read, readJson, report,
  startedDirectly, Unusable, writeOwn,
} from './check-output.mjs';
import { isComments, ownerOf } from './comments-file.mjs';

const SAMPLE = 50;
const WRONG_ALLOWED = 0.1;
const SAMPLE_HEAD = '# Hand check';

const sorted = (lines) => [...lines].sort((a, b) => a - b);

function readComments(codes, folder) {
  if (!filled(codes.comments)) throw new Unusable('"comments" must name the file to sort');
  const lines = read(resolve(folder, codes.comments)).split(/\r?\n/);
  const first = isComments(lines) ? 2 : 1;
  const numbers = lines.map((text, index) => (text.trim() === '' ? 0 : index + 1))
    .filter((line) => line >= first);
  if (numbers.length === 0) throw new Unusable(`${codes.comments} holds no comments`);
  return { file: codes.comments, lines, numbers, signed: first === 2 };
}

/** Spread evenly over the file, so nobody picks the easy ones. */
function sampleOf(numbers) {
  const size = Math.min(SAMPLE, numbers.length);
  return Array.from({ length: size }, (_, i) => numbers[Math.floor((i * numbers.length) / size)]);
}

/** Changes when a code, its meaning or a comment changes; moving single lines keeps it. */
function stampOf(list, comments) {
  const words = [list.map(({ code, means }) => [code, means]), comments.lines];
  return hash('sha256', JSON.stringify(words)).slice(0, 8);
}

function readLines(text, name, comments, check) {
  const lines = linesOf(text, comments.lines.length);
  check(lines, `${name}: "lines" must look like "4-8, 21" and lie inside ${comments.file}`);
  const empty = [...lines ?? []].filter((line) => !comments.numbers.includes(line));
  check(empty.length === 0, `${name}: no comment on line ${empty.join(', ')}`);
  return lines ?? new Set();
}

function checkCode(entry, comments, check) {
  const name = filled(entry.code) ? entry.code : 'a code without a name';
  check(filled(entry.code), 'a code has no name');
  check(filled(entry.means), `${name}: does not say what belongs in it`);
  const lines = readLines(entry.lines, name, comments, check);
  const place = { file: comments.file, line: entry.line };
  check(lines.has(entry.line), `${name}: the quote is from a line outside this code`, place);
  checkWords(entry.quote, comments.lines[entry.line - 1], name, place, check);
  const people = new Set([...lines].map((line) => ownerOf(comments.lines, line))).size;
  const count = comments.signed ? `${persons(people)}, ` : '';
  return { name, lines, text: `${name}: ${count}${lines.size} comments` };
}

function checkComplete(codes, sortedCodes, comments, check) {
  const aside = codes.noCode ? readLines(codes.noCode, 'noCode', comments, check) : new Set();
  const used = new Set(sortedCodes.flatMap(({ lines }) => [...lines]));
  const lost = comments.numbers.filter((line) => !used.has(line) && !aside.has(line));
  check(lost.length === 0, `in no code and not in "noCode": line ${lost.join(', ')}`);
  const both = [...aside].filter((line) => used.has(line));
  check(both.length === 0, `in a code and in "noCode": line ${both.join(', ')}`);
  return `no code: ${aside.size} comments`;
}

/** Returns the reason why the check by a person is still open, or null if it is done. */
function checkByHand(handCheck, sample, stamp, check) {
  if (!isObject(handCheck) || handCheck.by !== 'person') {
    return `a person has not compared the ${sample.length} comments in hand-check.md yet`;
  }
  if (handCheck.of !== stamp) return `codes or comments changed since the hand check, now ${stamp}`;
  const wrong = handCheck.wrong;
  if (!Array.isArray(wrong)) return 'handCheck.wrong must be a list of lines, [] for none';
  const strange = wrong.filter((line) => !sample.includes(line));
  check(strange.length === 0, `handCheck names lines outside the sample: ${strange.join(', ')}`);
  check(new Set(wrong).size <= sample.length * WRONG_ALLOWED,
    `${new Set(wrong).size} of ${sample.length} were sorted wrong: reword the codes, sort again`);
  return null;
}

function writeSample(folder, sample, sortedCodes, comments, stamp) {
  const rows = sample.map((line) => {
    const own = sortedCodes.filter(({ lines }) => lines.has(line)).map(({ name }) => name);
    const text = plain(comments.lines[line - 1]);
    return `- ${line}: ${text}\n  sorted into: ${own.join(', ') || 'no code'}`;
  });
  const head = [`${SAMPLE_HEAD} ${stamp}`, '', `A person reads these ${sample.length} comments and`
    + ' says which lines were sorted wrong. This file is written again on every run.', ''];
  writeOwn(join(folder, 'hand-check.md'), [...head, ...rows],
    ([first]) => first.startsWith(SAMPLE_HEAD));
}

function checkCodes(path) {
  const folder = dirname(path);
  const codes = readJson(path);
  const comments = readComments(codes, folder);
  const list = listOf(codes.codes, 'codes');
  if (list.length === 0) throw new Unusable('no codes listed, so there is nothing to check');
  const { check, failures, total } = counter();
  const names = list.map(({ code }) => code);
  check(new Set(names).size === names.length, 'two codes have the same name');
  const sortedCodes = list.map((entry) => checkCode(entry, comments, check));
  const rest = checkComplete(codes, sortedCodes, comments, check);
  const sample = sampleOf(comments.numbers);
  const stamp = stampOf(list, comments);
  writeSample(folder, sample, sortedCodes, comments, stamp);
  const open = checkByHand(codes.handCheck, sample, stamp, check);
  const byPeople = sortedCodes
    .map(({ text, lines }) => `${text}, line ${sorted(lines).join(', ')}`);
  return {
    failures,
    total: total(),
    notRun: open ? [open] : [],
    counts: [...byPeople, rest, `hand check: ${sample.length} comments, stamp ${stamp}`],
  };
}

function main(argument) {
  return report(argument, {
    tool: 'codes-check',
    title: 'sorted comments',
    usage: '<codes.json>',
    saved: 'codes-check-result.json',
    work: checkCodes,
  });
}

if (startedDirectly(import.meta.url)) process.exitCode = main(process.argv[2]);
