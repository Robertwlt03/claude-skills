// Reads the log of Godot, Unity or Unreal and judges it. Engines end with 0 after many failures,
// and no list of words knows every failure. So a pass needs three things: no known error, the line
// of the end, and a proof the engine's wording cannot fake: a file this run wrote, or a line that
// the game itself prints. Lines that only sound bad are shown and decide nothing.
// Part of first-project.mjs; start it with: node first-project.mjs read <engine> <log file>

const LOGS = {
  godot: {
    errors: [/^(?:USER )?(?:\w+ )?ERROR: /, /\bParse Error\b/, /Program crashed with signal/,
      /CrashHandlerException/],
    ready: null, // Godot prints no such line itself, the game has to
  },
  unity: {
    errors: [/\.cs\(\d+,\d+\): error /, /Scripts have compiler errors/,
      /(?:^|[\s|])\w*Exception: /, /Error building Player/, /\bBuild (?:failed|failure)\b/i,
      /Build Finished, Result: (?!Succe)/, /return code [1-9-]/, /Aborting batchmode due to/,
      /No valid Unity Editor license/i, /Crash!!!|Native Crash Reporting/,
      /another Unity instance is running/i, /\bFatal Error\b/i],
    ready: /Exiting batchmode successfully now|\[Project] Loading completed in|Result: Success/,
  },
  unreal: {
    errors: [/\bLog\w+: (?:Error|Fatal): /, /\bFatal error\b/i, /Assertion failed: /,
      /: (?:fatal )?error (?:C|LNK|CS|MSB)\d+/, /\bResult: Failed/, /\b(?:BUILD|COOK) FAILED/i,
      /\bERROR: /, /\bFailure - \d+ error/, /\bExitCode=[1-9-]/, /\bCritical error\b/i,
      /Unhandled Exception/],
    ready: new RegExp('\\(Engine Initialization\\) Total time|Success - 0 error\\(s\\)|'
      + '\\bResult: Succeeded|\\bBUILD SUCCESSFUL'),
  },
};
// Words that may mean a failure this file has no pattern for, apart from counts of zero.
const DOUBTFUL = new RegExp('\\b(?:errors?|failed|failure|fatal|exception|crashed|aborted|'
  + 'did not|could not|unable to)\\b', 'i');
const ZERO = /\b(?:0|no) (?:errors?|failed|failures?)\b|\b(?:errors?|failed): 0\b/gi;
const MILD = /\bwarning\b|: (?:Display|Log|Verbose): /i;
const isDoubtful = (row) => !MILD.test(row) && DOUBTFUL.test(row.replace(ZERO, ''));
export const ENGINES = Object.keys(LOGS);

/** Text of a log file. PowerShell 5.1 writes UTF-16 when a log is sent to a file with ">". */
export function decodeLog(bytes) {
  const isUtf16 = bytes[0] === 0xFF && bytes[1] === 0xFE;
  const colors = /\u001B\[[\d;]*m/g;
  return bytes.toString(isUtf16 ? 'utf16le' : 'utf8').replace(/^\uFEFF/, '').replace(colors, '');
}

/**
 * `{ verdict, errors, doubts, reason }`. `ready` is a line the game itself prints once it runs,
 * `proof` what checkBuilt says about a file the run had to write.
 */
export function judgeLog(engine, log, { ready = null, allow = [], proof = null } = {}) {
  const rows = log.split(/\r?\n/).map((row) => row.trim());
  const { errors: patterns, ready: usual } = LOGS[engine];
  const isKnown = (row) => allow.some((known) => row.includes(known));
  const isError = (row) => patterns.some((pattern) => pattern.test(row)) && !isKnown(row);
  // Godot names the script one or two lines below the message.
  const place = (index) => rows.slice(index + 1, index + 3).join(' ')
    .match(/^at: .*?\((res:\/\/[^)]+:\d+)\)/)?.[1];
  const errors = [...new Set(rows.flatMap((row, index) => {
    if (!isError(row)) return [];
    return [place(index) ? `${place(index)} ${row}` : row];
  }))];
  const doubts = [...new Set(rows.filter((row) => isDoubtful(row) && !isKnown(row)))];
  const result = (verdict, reason = null) => ({ verdict, errors, doubts, reason });
  if (errors.length > 0) return result('FAIL');
  if (proof?.problem) return result('FAIL', proof.problem);
  const ended = rows.some((row) => (ready ? row.includes(ready) : usual?.test(row)));
  if (!ended) {
    const wanted = ready ? `the line "${ready}"` : 'a line that proves the engine got to the end';
    return result('NOT RUN', `no known error, but ${wanted} is missing`);
  }
  if (!ready && !proof) {
    return result('NOT RUN', 'no known error, but the words of a log prove nothing alone: name a '
      + 'file this run had to write, with --built <file> --started <time>');
  }
  return result('PASS');
}
