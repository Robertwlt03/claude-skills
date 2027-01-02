#!/usr/bin/env node
// Checks the findings of a playtest against the notes they come from: is every quote really on
// its line, does the line belong to that tester, and can this many testers carry the verdict?
//
// Start:  node findings-check.mjs <findings.json>
// Needs:  Node 22 or newer, no packages
// Writes: check-result.json and findings-check.log beside the findings; the notes are only read
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import {
  checkWords, counter, filled, linesOf, listOf, read, readJson, report, startedDirectly, Unusable,
} from './check-output.mjs';
import { ownerOf } from './comments-file.mjs';

const VERDICTS = ['continue', 'change', 'stop', 'not enough'];
const MAX_CAUSES = 5;
const STRANGERS_FOR_A_VERDICT = 5;
const PEOPLE_FOR_A_SHARE = 100;

// Shares and general claims about players, in figures and in English or German words. Other
// wordings pass; the output says so.
const START = '(?<!\\p{L})';
const END = '(?!\\p{L})';
const PEOPLE = '(?:players?|testers?|people|persons|users|gamers|participants|strangers|them'
  + `|spielern?|testern?|leuten?|personen|menschen|nutzern?|teilnehmern?)${END}`;
const PART = '(?:(?:thirds?|quarters?|fifths?|tenths?)|drittel|viertel|f\u00fcnftel|zehntel)';
const WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  ein: 1, einer: 1, zwei: 2, drei: 3, vier: 4, 'f\u00fcnf': 5, sechs: 6, sieben: 7, acht: 8,
  neun: 9, zehn: 10,
};
const NUMBER = `(\\d+|(?:${Object.keys(WORDS).join('|')})${END})`;
const SMALL_WORD = `(?:of|the|our|my|these|those|all|other|der|die|den|unserer?n?|dieser?n?)${END}`;
// "all five testers" is a count, so a number may not stand in between
const OF_PEOPLE = `(?:\\s+${SMALL_WORD}){0,3}(?:\\s+(?!${NUMBER})\\p{L}+)?\\s+${PEOPLE}`;
const SOME = 'half|most|all|every|each|many|few|hardly any|no|none|h\u00e4lfte|meisten|alle[nr]?'
  + '|jede[rnms]?|viele[nr]?|wenige[nr]?|kaum ein(?:e[nr]?)?|keine?[nr]?|keiner';
const NEARLY = 'nearly|almost|virtually|practically|hardly|fast|beinahe|nahezu|kaum';
const SHARES = [
  `\\d\\s*%|${START}(?:per\\s?cent|prozent)${END}`,
  `${START}(?:majority|mehrheit|mehrzahl|everyone|everybody)${END}`,
  `${START}(?:${SOME}|${PART}|\\d+/\\d+)${OF_PEOPLE}`,
  `${START}(?:${NEARLY})\\s+(?:all|alle[nr]?|jede[rnm]?|anyone|anybody|nobody|niemand`
    + `|jemand|keiner)${END}(?!\\s+${NUMBER})`,
  `${START}(?:every|jede[rnm]?)\\s+(?:second|third|fourth|fifth|tenth|zweite|dritte`
    + `|vierte|f\u00fcnfte|zehnte)[rn]?${OF_PEOPLE}`,
  `${START}${NUMBER}\\s+in\\s+${NUMBER}${OF_PEOPLE}`,
  // without "of", nothing but the testers can be meant: "two thirds fell"
  `${START}(?:one|two|three|four|ein|zwei|drei|vier)[\\s-]${PART}(?!\\p{L}|\\s+(?:of|des|der)\\s)`,
].map((pattern) => new RegExp(pattern, 'iu'));
const COUNT = new RegExp(`${START}${NUMBER}\\s+(?:out of|of|von)\\s+${NUMBER}${OF_PEOPLE}`, 'giu');

/** One tester can stand in several files: the notes, the answers to the form, a chat. */
function readSources(entry, findings, folder, check) {
  const given = entry.sources === undefined
    ? [{ file: entry.file ?? findings.notes, lines: entry.lines }]
    : listOf(entry.sources, `sources of ${entry.id}`);
  const sources = new Map();
  for (const { file = findings.notes, lines: text } of given) {
    if (!filled(file)) throw new Unusable('"notes" must name the file with the notes');
    const notes = read(resolve(folder, file)).split(/\r?\n/);
    const lines = linesOf(text, notes.length);
    check(lines, `tester ${entry.id}: "lines" must look like "4-8, 21" and lie inside ${file}`);
    check(!sources.has(file), `tester ${entry.id}: ${file} is listed twice`);
    sources.set(file, { notes, lines: lines ?? new Set() });
  }
  return sources;
}

function readTesters(findings, folder, check) {
  const testers = new Map();
  for (const entry of listOf(findings.testers, 'testers')) {
    const sources = readSources(entry, findings, folder, check);
    check(filled(entry.id) && !testers.has(entry.id), `tester "${entry.id}" needs its own id`);
    check(filled(entry.version), `tester ${entry.id}: no version`);
    check(typeof entry.stranger === 'boolean',
      `tester ${entry.id}: "stranger" must be true or false`);
    testers.set(entry.id, { ...entry, sources });
  }
  return testers;
}

function checkQuote(entry, name, couldShow, testers, check) {
  const tester = testers.get(entry.tester);
  if (!check(tester, `${name}: unknown tester "${entry.tester}"`)) return;
  const file = entry.file ?? [...tester.sources.keys()][0];
  const source = tester.sources.get(file);
  if (!check(source, `${name}: "${file}" is no source of tester ${tester.id}`)) return;
  const place = { file, line: entry.line };
  check(['did', 'said'].includes(entry.kind), `${name}: "kind" must be did or said`, place);
  check(couldShow.includes(entry.tester), `${name}: couldShow lacks ${entry.tester}`, place);
  check(source.lines.has(entry.line), `${name}: this line is not about tester ${tester.id}`, place);
  const owner = ownerOf(source.notes, entry.line);
  check(owner === null || owner === tester.id, `${name}: this comment is from ${owner}`, place);
  check(owner === null || entry.kind !== 'did', `${name}: a comment is said, not did`, place);
  checkWords(entry.quote, source.notes[entry.line - 1], name, place, check);
}

const peopleIn = (entries) => new Set(entries.map((entry) => entry.tester)).size;

function checkCause(cause, index, testers, check) {
  const name = filled(cause.cause) ? cause.cause : `cause ${index + 1}`;
  const evidence = listOf(cause.evidence, `evidence of "${name}"`);
  const against = listOf(cause.against, `against of "${name}"`);
  const couldShow = Array.isArray(cause.couldShow) ? cause.couldShow : [];
  check(filled(cause.cause), `${name}: has no text`);
  check(['cause', 'watch'].includes(cause.status), `${name}: "status" must be cause or watch`);
  check(evidence.length > 0, `${name}: no line from the notes`);
  check(new Set(couldShow).size === couldShow.length, `${name}: couldShow names someone twice`);
  for (const id of couldShow) {
    check(testers.has(id), `${name}: couldShow has unknown tester "${id}"`);
  }
  for (const entry of [...evidence, ...against]) checkQuote(entry, name, couldShow, testers, check);

  const didIt = evidence.filter((entry) => entry.kind === 'did');
  if (cause.status === 'cause') {
    const enough = peopleIn(didIt) >= 2 || (cause.blocker === true && didIt.length > 0);
    check(enough, `${name}: needs two people who did it, or one the game left no way on`);
    check(filled(cause.change), `${name}: no change named`);
    check(filled(cause.check), `${name}: nothing named that the next test should show`);
  }
  const sides = new Set(against.map((entry) => entry.tester));
  const both = [...new Set(evidence.map((entry) => entry.tester))].filter((id) => sides.has(id));
  check(both.length === 0, `${name}: the same person on both sides: ${both.join(', ')}; decide by`
    + ' what they did, and split the cause if they met two different things');
  return `${cause.status}: ${name}: ${peopleIn(evidence)} of ${couldShow.length}`
    + ` (did ${peopleIn(didIt)}, against ${peopleIn(against)})`;
}

function checkVerdict(findings, testers, check) {
  const { verdict, causes } = findings;
  const versions = Array.isArray(findings.verdictVersions) ? findings.verdictVersions : [];
  const people = [...testers.values()];
  const strangers = people
    .filter((t) => t.stranger === true && versions.includes(t.version)).length;
  check(VERDICTS.includes(verdict), `the verdict must be one of: ${VERDICTS.join(', ')}`);
  check(filled(findings.reason), 'the verdict has no reason');
  check(versions.length > 0, '"verdictVersions" names no version');
  for (const version of versions) {
    check(people.some((t) => t.version === version), `nobody played version ${version}`);
  }
  if (verdict === 'continue' || verdict === 'stop') {
    check(strangers >= STRANGERS_FOR_A_VERDICT, `"${verdict}" needs ${STRANGERS_FOR_A_VERDICT}`
      + ` strangers on the named versions, here are ${strangers}`);
  }
  if (verdict === 'continue') {
    check(!causes.some((c) => c.blocker === true), '"continue" although somebody could not go on');
  }
  if (verdict === 'change' || verdict === 'stop') {
    check(causes.some((c) => c.status === 'cause'), `"${verdict}" without a cause`);
  }
  return `verdict: ${verdict}; ${people.length} people, ${strangers} strangers on ${versions}`;
}

/** A count over more people than there were, "9 out of 10 players", is a share as well. */
function isShare(text, peopleCount) {
  return SHARES.some((pattern) => pattern.test(text))
    || [...text.matchAll(COUNT)].map(([, , all]) => WORDS[all.toLowerCase()] ?? Number(all))
      .some((all) => all > peopleCount);
}

function checkShares(findings, peopleCount, check) {
  // "change" is left out: "20 % narrower" is a value in the game, not a share of people
  const texts = findings.causes.flatMap((c) => [c.cause, c.check]);
  const share = [...texts, findings.reason]
    .find((text) => filled(text) && isShare(text, peopleCount));
  check(!share || peopleCount >= PEOPLE_FOR_A_SHARE,
    `a share or general claim from ${peopleCount} people, write a count, 3 of 5: "${share}"`);
}

/** Checks a findings file and returns the result without printing or writing anything. */
export function checkFindings(path) {
  const findings = readJson(path);
  const { check, failures, total } = counter();
  const testers = readTesters(findings, dirname(path), check);
  if (testers.size === 0) throw new Unusable('no testers listed, so there is nothing to check');
  const causes = listOf(findings.causes, 'causes');
  check(filled(findings.question), 'no question; write "none was set before the test" if so');
  check(causes.filter((c) => c.status === 'cause').length <= MAX_CAUSES,
    `more than ${MAX_CAUSES} causes: keep the ones that end the game earliest`);
  const counts = causes.map((cause, index) => checkCause(cause, index, testers, check));
  counts.push(checkVerdict(findings, testers, check));
  checkShares(findings, testers.size, check);
  counts.push('shares and general claims are only known in English and German:'
    + ' read the texts yourself');
  return { failures, counts, total: total() };
}

function main(argument) {
  return report(argument, {
    tool: 'findings-check',
    title: 'playtest findings',
    usage: '<findings.json>',
    saved: 'check-result.json',
    work: checkFindings,
  });
}

if (startedDirectly(import.meta.url)) process.exitCode = main(process.argv[2]);
