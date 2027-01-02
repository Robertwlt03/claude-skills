// Judges a test of store pictures without taking luck for a winner, and says beforehand how many
// impressions such a test needs.
//
// Start:  node picture-test.mjs need --from 2 --to 3 [--pictures 3]
//         node picture-test.mjs luck --rate 2 --pictures 20 --impressions 500
//         node picture-test.mjs judge <picture-test.json> [--out <folder for the log>]
//         Rates are percent. The file's format: references/picture-tests.md.
// Needs:  Node 22 or later, no packages, no network. `need` and `luck` only print. `judge` writes
//         picture-test.log and check-result.json into launch-check/picture-test beside the file.
// Exit:   0 clear (or only printed), 1 not clear, 2 too few impressions or not readable.
import path from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import { bestByLuck, chanceOfGap, interval, neededImpressions, pairsOf } from './chance.mjs';
import { clearOld, Findings, finish, orRefuse, readJson, startedDirectly } from './result.mjs';

// Starting values of this skill, no store's rule.
const WORTH_FINDING = 50; // percent more plays than the average picture, such as 3 % instead of 2 %
const UNEVEN = 1.5; // one picture shown this many times as often as another
const ALMOST_NONE = 0.1; // share of the needed impressions
const WEEK = 7;

const USAGE = 'usage: picture-test.mjs need --from 2 --to 3 | luck --rate 2 --pictures 20 '
  + '--impressions 500 | judge <picture-test.json>';
const percent = (rate) => `${(rate * 100).toFixed(rate < 0.01 ? 2 : 1)} %`;
const { format: count } = new Intl.NumberFormat('en-US');
const names = (list) => list.map(({ name }) => `"${name}"`).join(', ');

function wholeNumber(value, least, label) {
  const number = Number(value);
  if (value === undefined || !Number.isSafeInteger(number) || number < least) {
    throw new Error(`${label} must be a whole number, at least ${least}`);
  }
  return number;
}

function rateFrom(value, label) {
  const rate = Number(value) / 100;
  if (!(rate > 0 && rate < 1)) throw new Error(`${label} must be a percentage such as 2.5`);
  return rate;
}

function readPictures({ pictures }) {
  if (!Array.isArray(pictures) || pictures.length < 2) {
    throw new Error('"pictures" must list at least two pictures');
  }
  const seen = new Set();
  return pictures.map((entry) => {
    const name = entry?.name;
    if (typeof name !== 'string' || !name.trim() || seen.has(name)) {
      throw new Error('each picture needs a "name" of its own');
    }
    seen.add(name);
    for (const key of ['impressions', 'plays']) {
      if (!Number.isSafeInteger(entry[key]) || entry[key] < 0) {
        throw new Error(`"${name}": "${key}" must be a whole number; a rate alone proves nothing`);
      }
    }
    const { impressions, plays } = entry;
    if (plays > impressions) throw new Error(`"${name}" has more plays than impressions`);
    return { name, impressions, plays, rate: impressions > 0 ? plays / impressions : 0 };
  });
}

/**
 * For each picture, the ones it beats by more than chance explains.
 * @returns {{name: string, impressions: number, plays: number, rate: number, beats: object[]}[]}
 */
function compare(pictures, limit) {
  return pictures.map((one) => ({ ...one, beats: pictures.filter((other) => one.rate > other.rate
    && other.impressions > 0 && chanceOfGap(one, other) < limit) }));
}

function warnings({ days, source, planned, looks }, pictures, needed) {
  const shown = pictures.map(({ impressions }) => impressions);
  const few = Number.isFinite(needed) ? needed * ALMOST_NONE : 1;
  const barely = pictures.filter(({ impressions }) => impressions < few);
  const list = [];
  if (barely.length > 0) {
    list.push(`hardly shown: ${names(barely)}. That means not tested, not bad`);
  }
  if (Math.max(...shown) > UNEVEN * Math.min(...shown)) {
    list.push('unequal distribution: the store chose who saw what and when, so the pictures may '
      + 'have met different people. Being shown most is no proof of being best');
  }
  if (looks === undefined || looks === null) {
    list.push('peeking: "looks" is missing. Looking often and stopping at the first lead turns '
      + 'luck into a winner; write down how often somebody looked');
  } else if (looks > 1) {
    list.push(`peeking: ${looks} looks, so the test is ${looks} times as strict`);
  }
  if (planned === undefined || planned === null) {
    list.push('"planned" is missing: nobody wrote down beforehand when the test ends');
  }
  if (!(days >= WEEK)) list.push('less than a full week, or "days" is missing: weekends differ');
  if (!source) list.push('"source" is missing: never mix home page, search and ads');
  return list;
}

const describe = ({ name, impressions, plays, rate, beats }) => {
  if (impressions === 0) return `"${name}": never shown`;
  const [low, high] = interval(plays, impressions).map(percent);
  const better = beats.length > 0 ? `; clearly ahead of ${names(beats)}` : '';
  return `"${name}": ${percent(rate)}, 95 % range ${low} to ${high}, `
    + `${count(plays)} of ${count(impressions)}${better}`;
};

/** The verdict on a finished test: `clear`, `not clear` or `too few`. */
export function judge(input) {
  const pictures = readPictures(input);
  const looks = wholeNumber(input.looks ?? 1, 1, '"looks"');
  const planned = wholeNumber(input.planned ?? 0, 0, '"planned"');
  const gain = Number(input.worthFinding ?? WORTH_FINDING) / 100;
  if (!(gain > 0)) throw new Error('"worthFinding" must be a percentage above 0');

  const comparisons = pairsOf(pictures.length) * looks;
  const shown = pictures.reduce((sum, { impressions }) => sum + impressions, 0);
  const average = pictures.reduce((sum, { plays }) => sum + plays, 0) / shown;
  const measurable = average > 0 && average < 1;
  const needed = measurable ? neededImpressions(average,
    Math.min(average * (1 + gain), (1 + average) / 2), comparisons) : Infinity;
  const found = new Findings();
  const compared = compare(pictures, 0.05 / comparisons);
  const winner = compared.find(({ beats }) => beats.length === pictures.length - 1);
  const early = pictures.filter(({ impressions }) => impressions < planned);
  const short = pictures.filter(({ impressions }) => impressions < needed);

  let verdict = 'clear';
  if (early.length > 0) {
    verdict = 'too few';
    found.notRun.push(`stopped early: ${count(planned)} impressions each were planned, `
      + `${names(early)} had fewer. A lead before the end does not count`);
  } else if (winner) {
    for (const loser of winner.beats) found.expect(true, loser.name);
  } else if (short.length > 0) {
    verdict = 'too few';
    found.notRun.push(measurable
      ? `about ${count(needed)} impressions each are needed, ${names(short)} had fewer. `
        + 'Decide by judgment and say so'
      : 'without both plays and passes there is nothing to compare');
  } else {
    verdict = 'not clear';
    found.expect(false, 'no picture is ahead of all others by more than luck explains. '
      + 'Keep the one that shows the game best, and say that it was a choice');
  }
  found.hints.push(...warnings(input, pictures, needed), ...compared.map(describe));
  return { verdict, winner: verdict === 'clear' ? winner.name : undefined, needed, found };
}

function runJudge(file, out) {
  const folder = path.resolve(out
    ?? path.join(path.dirname(path.resolve(file)), 'launch-check', 'picture-test'));
  clearOld(folder);
  const { verdict, winner, found } = judge(readJson(file));
  return finish({ tool: 'picture-test', folder, found,
    what: `picture test: ${verdict}${winner ? `, "${winner}" is ahead` : ''}`,
    details: ['Not checked: whether the picture shows the real first minute, whether anything else',
      'changed during the test, and whether the same person saw a picture several times.'] });
}

function runNeed({ from, to, pictures = '2' }) {
  const rates = [rateFrom(from, '--from'), rateFrom(to, '--to')];
  if (rates[0] === rates[1]) throw new Error('--from and --to must differ');
  const number = wholeNumber(pictures, 2, '--pictures');
  const needed = neededImpressions(...rates, pairsOf(number));
  console.log(`${count(needed)} impressions per picture, ${count(needed * number)} for ${number} `
    + `pictures, to tell ${from} % from ${to} %\n`
    + '5 % error over all comparisons, 80 % chance to find the difference. This is the least: the '
    + 'same\nperson sees a picture several times.');
  return 0;
}

function runLuck({ rate, pictures, impressions }) {
  const setup = { rate: rateFrom(rate, '--rate'), pictures: wholeNumber(pictures, 2, '--pictures'),
    impressions: wholeNumber(impressions, 1, '--impressions') };
  const { usual, oneInTwenty } = bestByLuck(setup);
  console.log(`${pictures} pictures, all really at ${rate} %, ${count(setup.impressions)} `
    + `impressions each:\nthe best one usually shows about ${percent(usual)}, and in one test of `
    + `twenty ${percent(oneInTwenty)} or more.\nThat lead is pure luck.`);
  return 0;
}

function run(args) {
  if (args.length === 0) { // also how `node --test` starts it, because of its name
    console.log(USAGE);
    return 0;
  }
  const text = { type: 'string' };
  const { values, positionals: [mode, file, ...rest] } = parseArgs({ args, allowPositionals: true,
    options: { from: text, to: text, pictures: text, rate: text, impressions: text, out: text } });
  if (mode === 'judge' && file && rest.length === 0) return runJudge(file, values.out);
  if (mode === 'need' && !file) return runNeed(values);
  if (mode === 'luck' && !file) return runLuck(values);
  throw new Error(USAGE);
}

if (startedDirectly(import.meta.url)) process.exitCode = orRefuse('picture test', run);
