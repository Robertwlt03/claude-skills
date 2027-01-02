// Reads the names of passed and failed tests out of whatever the four engine checks leave behind:
// the browser and Godot log, Node's own test lines, the XML of Unity, GUT and gdUnit4, and
// Unreal's report. Used by plan-check.mjs, so that a proof names one test and not a stray word.
import { attributesOf } from './unity-check.mjs';

// Each finds the name in one line: [pattern, whether the test passed].
const LINES = [
  [/^\s*pass {2}(.+?)(?: {2}\d+ ms)?\s*$/, true],
  [/^\s*FAIL {2}(.+?)(?: {2}.*)?$/, false],
  [/^\s*CHECK ok (.+?)\s*$/, true],
  [/^\s*CHECK FAIL (.+?)(?:: .*)?$/, false],
  [/^\s*not ok \d+ - (.+?)\s*$/, false],
  [/^\s*ok \d+ - (.+?) # (?:SKIP|TODO)\b.*$/i, false],
  [/^\s*ok \d+ - (.+?)\s*$/, true],
];

/** The test that one line of a log reports, or null. */
export function testIn(line) {
  for (const [pattern, isPassed] of LINES) {
    const name = pattern.exec(line)?.[1];
    if (name) return { names: [name], isPassed };
  }
  return null;
}

function inXml(text) {
  const tests = text.matchAll(
    /<(test-?case)\b((?:[^>"]|"[^"]*")*?)(?:\/>|>([\s\S]*?)<\/\1>)/g,
  );
  return [...tests].map(([, kind, tag, body = '']) => {
    const { name, fullname, result } = attributesOf(tag);
    const isPassed = kind === 'test-case' ? result === 'Passed'
      : !/<(?:failure|error|skipped)\b/.test(body);
    return { names: [name, fullname].filter(Boolean), isPassed };
  });
}

function inReport(text) {
  try {
    const { tests } = JSON.parse(text.replace(/^\uFEFF/, ''));
    return tests.map(({ fullTestPath, testDisplayName, state }) => (
      { names: [fullTestPath, testDisplayName].filter(Boolean), isPassed: state === 'Success' }));
  } catch {
    return []; // other JSON, such as a replay, holds no tests
  }
}

/** Names of a file's tests. One that failed anywhere counts as failed. */
export function testNames(text) {
  const start = text.trimStart();
  const inFormat = { '<': inXml, '{': inReport, '\uFEFF': inReport }[start[0]];
  const tests = inFormat ? inFormat(text) : text.split(/\r?\n/).map(testIn).filter(Boolean);
  const namesOf = (wanted) => tests.filter(({ isPassed }) => isPassed === wanted)
    .flatMap(({ names }) => names);
  return { passed: new Set(namesOf(true)), failed: new Set(namesOf(false)) };
}
