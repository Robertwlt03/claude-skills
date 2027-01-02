// Shared by the tests: writes files into a new folder with a space and an umlaut in its name,
// starts a check there and returns what it printed and wrote.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { after } from 'node:test';
import { fileURLToPath } from 'node:url';

export function testFolder(tool) {
  const script = fileURLToPath(new URL(`./${tool}.mjs`, import.meta.url));
  const root = mkdtempSync(join(tmpdir(), 'playtest Pr\u00fcfung '));
  after(() => rmSync(root, { recursive: true, force: true }));
  let count = 0;

  /** `files` maps a path to its text, bytes, or a value written as JSON. */
  return function start(files, argument) {
    count += 1;
    const folder = join(root, `case ${count}`);
    for (const [name, content] of Object.entries(files)) {
      const path = join(folder, name);
      mkdirSync(dirname(path), { recursive: true });
      const raw = typeof content === 'string' || content instanceof Uint8Array;
      writeFileSync(path, raw ? content : JSON.stringify(content));
    }
    const text = (name) => {
      const path = join(folder, name);
      return existsSync(path) ? readFileSync(path, 'utf8') : null;
    };
    const again = () => spawnSync(process.execPath, [script, join(folder, argument)],
      { encoding: 'utf8' });
    const { status, stdout, stderr } = again();
    return { status, stdout, stderr, text, folder, again };
  };
}
