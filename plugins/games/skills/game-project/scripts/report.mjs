// The one result format every engine check in this skill prints and saves.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildOf } from './game-files.mjs';

const EXIT = { PASS: 0, FAIL: 1, 'NOT RUN': 2 };
const MAX_FAILURE_LINES = 18;
const TOOLS = new Set(['browser-check', 'godot-check', 'unity-check', 'unreal-check']);
const NOT_PLAYED = /^(?:unreal (?:scan|build|package|log)|Unity build)$/;

/** Whether a saved result comes from a run of the game or its tests, not only from a build. */
export const isFromGame = ({ tool, what }) => TOOLS.has(tool) && !NOT_PLAYED.test(what);

/**
 * Decides the verdict. A failure always wins; a check that did not run, or fewer tests
 * than expected, never counts as a pass.
 */
export function verdictOf({ passed, total, minimum = 1, failures = [], notRun = [] }) {
  if (failures.length > 0 || passed < total) return 'FAIL';
  if (notRun.length > 0) return 'NOT RUN';
  return total < minimum ? 'FAIL' : 'PASS';
}

/**
 * @param {object} result
 * @param {string} result.what short name of the check, for the first line
 * @param {string} result.tool
 * @param {string} result.engine
 * @param {string} result.engineVersion
 * @param {number} result.passed
 * @param {number} result.total
 * @param {number} [result.minimum] fewest tests that may count as a pass
 * @param {{file?: string, line?: number, message: string}[]} [result.failures]
 * @param {string[]} [result.notRun] what could not be checked, and why
 * @param {string} result.log path of the full log
 * @param {string} [result.project] its files give the id of the build that was checked
 * @param {string} folder where check-result.json is written
 * @returns {number} exit code: 0 pass, 1 fail, 2 not run or incomplete
 */
export function report(result, folder) {
  const { what, tool, engine, engineVersion, passed, total, log, project } = result;
  const { minimum = 1, failures = [], notRun = [] } = result;
  const verdict = verdictOf(result);
  const shown = [
    ...failures.map(({ file, line, message }) => {
      const place = [file, line].filter(Boolean).join(':');
      return place ? `${place} ${message}` : message;
    }),
    ...notRun.map((reason) => `not run: ${reason}`),
  ];
  if (total < minimum) shown.unshift(`only ${total} tests found, at least ${minimum} expected`);
  const lines = shown.slice(0, MAX_FAILURE_LINES);
  if (shown.length > lines.length) {
    lines[lines.length - 1] = `and ${shown.length - lines.length + 1} more, see the log`;
  }
  console.log([`${verdict}  ${what}  ${passed}/${total}`, ...lines, `log: ${log}`].join('\n'));
  const saved = {
    what, tool, engine, engineVersion, ...(project && { build: buildOf(project) }), verdict, passed,
    total, minimum, failures, notRun, log,
  };
  writeFileSync(join(folder, 'check-result.json'), `${JSON.stringify(saved, null, 2)}\n`);
  return EXIT[verdict];
}
