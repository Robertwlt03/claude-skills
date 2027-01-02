// Stands in for Unity's command line tool and for an exported game. It writes the fixtures that
// the FAKE_ variables name, to the places the real programs were told to write to.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const after = (name) => args[args.indexOf(name) + 1];
const {
  FAKE_LOG = 'clean.log', FAKE_XML, FAKE_CODE = '0', FAKE_OUTPUT, FAKE_PLAYER, FAKE_SECOND,
  FAKE_WAIT,
} = process.env;

if (FAKE_WAIT) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Number(FAKE_WAIT));
if (args.includes('-smoke')) {
  const text = after('-logFile').includes('player-2') ? FAKE_SECOND ?? FAKE_PLAYER : FAKE_PLAYER;
  writeFileSync(after('-logFile'), text);
} else {
  copyFileSync(join(here, FAKE_LOG), after('--log-file'));
  if (args[0] === 'test' && FAKE_XML) copyFileSync(join(here, FAKE_XML), after('--output'));
  if (args[0] === 'build' && FAKE_OUTPUT) {
    mkdirSync(dirname(after('--output')), { recursive: true });
    writeFileSync(after('--output'), FAKE_OUTPUT);
  }
}
process.exitCode = Number(FAKE_CODE);
