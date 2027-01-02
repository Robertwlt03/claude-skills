// Keeps, breaks and restores a small project; every refusal is provoked once.
//
// Start:  node --test best-build.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync,
  statSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildOf, projectFiles } from './game-files.mjs';

const SCRIPT = fileURLToPath(new URL('best-build.mjs', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'bester \u00fc '));
after(() => rmSync(home, { recursive: true, force: true }));

function project(name) {
  const folder = join(home, name);
  mkdirSync(join(folder, 'levels'), { recursive: true });
  writeFileSync(join(folder, 'rules.js'), 'jump = 3');
  writeFileSync(join(folder, 'levels', 'one.json'), '[1]');
  writeFileSync(join(folder, 'STATUS.md'), 'first');
  return folder;
}

function best(action, folder, result) {
  const options = result ? ['--result', join(folder, 'result.log')] : [];
  if (result) writeFileSync(join(folder, 'result.log'), JSON.stringify(result));
  const { status, stdout, stderr } = spawnSync(process.execPath,
    [SCRIPT, action, folder, ...options], { encoding: 'utf8' });
  return { status, text: stdout + stderr };
}

/** The result lies among the files here, so its own content may not count into the build. */
function passed(folder) {
  mkdirSync(join(folder, '.check'), { recursive: true });
  const path = join(folder, '.check', 'check-result.json');
  writeFileSync(path, JSON.stringify({
    verdict: 'PASS', tool: 'browser-check', build: buildOf(folder),
  }));
  return spawnSync(process.execPath, [SCRIPT, 'keep', folder, '--result', path],
    { encoding: 'utf8' });
}

const put = (folder, file, text) => {
  mkdirSync(dirname(join(folder, file)), { recursive: true });
  writeFileSync(join(folder, file), text);
};
const read = (folder, file) => readFileSync(join(folder, file), 'utf8');
const undone = (folder) => readdirSync(join(folder, '.best'))
  .filter((name) => name.startsWith('undone-'));

function confirm(folder) {
  const { status, stdout, stderr } = spawnSync(process.execPath,
    [SCRIPT, 'back', folder, '--yes'], { encoding: 'utf8' });
  return { status, text: stdout + stderr };
}

/** Shows the plan, then confirms it. */
function goBack(folder) {
  const shown = best('back', folder);
  assert.equal(shown.status, 2, shown.text);
  assert.match(shown.text, /^PLAN .*nothing was changed yet/);
  return { ...confirm(folder), shown: shown.text };
}

function kept(name, more = {}) {
  const folder = project(name);
  for (const [file, text] of Object.entries(more)) put(folder, file, text);
  const { status, stdout, stderr } = passed(folder);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Not covered, neither kept nor put back:\n {2}notes \(\.md\)/);
  return folder;
}

test('puts back what changed, went missing or was added, and keeps the undone version', () => {
  const folder = kept('back');
  const build = buildOf(folder);
  put(folder, 'rules.js', 'jump = 9');
  rmSync(join(folder, 'levels', 'one.json'));
  put(folder, 'levels/two.json', '[2]');
  const before = Date.now() - 2000;
  const { status, text } = goBack(folder);
  assert.equal(status, 0, text);
  assert.equal(buildOf(folder), build);
  assert.equal(read(folder, 'rules.js'), 'jump = 3');
  assert.ok(statSync(join(folder, 'rules.js')).mtimeMs > before, 'compilers need a new time');
  assert.ok(!existsSync(join(folder, 'levels', 'two.json')));
  const [aside] = undone(folder);
  assert.equal(read(folder, `.best/${aside}/rules.js`), 'jump = 9');
  assert.equal(read(folder, `.best/${aside}/levels/two.json`), '[2]');
  const again = best('back', folder);
  assert.equal(again.status, 0);
  assert.match(again.text, /^SAME/);
});

test('the plan lists every file, changes nothing, and counts only for what it showed', () => {
  const folder = kept('plan');
  put(folder, 'rules.js', 'jump = 9');
  put(folder, 'my drawing.svg', '<svg/>');
  const early = confirm(folder);
  assert.equal(early.status, 2);
  assert.match(early.text, /no plan was shown/);
  assert.match(early.text, /Replaced by the kept version:\n {2}rules\.js/);
  assert.match(early.text, /perhaps somebody's own work:\n {2}my drawing\.svg/);
  assert.equal(read(folder, 'rules.js'), 'jump = 9');
  put(folder, 'late.js', 'new work');
  const late = confirm(folder);
  assert.equal(late.status, 2);
  assert.match(late.text, /late\.js/);
  assert.equal(read(folder, 'late.js'), 'new work');
  assert.deepEqual(undone(folder), []);
});

test('a name that changed only its capitals comes back, file and folder', () => {
  const folder = kept('capitals', { 'levels/note.md': 'mine' });
  const files = projectFiles(folder);
  renameSync(join(folder, 'rules.js'), join(folder, 'Rules.js'));
  renameSync(join(folder, 'levels'), join(folder, 'Levels'));
  const { status, text } = goBack(folder);
  assert.equal(status, 0, text);
  assert.deepEqual(projectFiles(folder), files);
  assert.equal(read(folder, 'rules.js'), 'jump = 3');
});

test('never writes through a link, neither a file nor a folder nor .best itself', (t) => {
  const outside = join(home, 'outside');
  put(outside, 'shared.js', 'SHARED');
  put(outside, 'one.json', 'SHARED');
  const attempts = [
    ['file link', 'rules.js', 'shared.js', 'file'], ['folder link', 'levels', '', 'junction'],
    ['best link', '.best/stage', '', 'junction'],
  ];
  for (const [name, path, target, kind] of attempts) {
    const folder = kept(name);
    put(folder, 'extra.js', 'changed');
    rmSync(join(folder, path), { recursive: true, force: true });
    try {
      symlinkSync(join(outside, target), join(folder, path), kind);
    } catch {
      t.diagnostic(`no right to create a ${name} here`);
      continue;
    }
    const { status, text } = best('back', folder);
    assert.equal(status, 1, text);
    assert.match(text, /is a link and may lead outside the project; nothing was changed/);
    assert.equal(read(folder, 'extra.js'), 'changed');
  }
  const folder = kept('hard link');
  rmSync(join(folder, 'rules.js'));
  linkSync(join(outside, 'shared.js'), join(folder, 'rules.js'));
  assert.equal(goBack(folder).status, 0);
  assert.deepEqual(['shared.js', 'one.json'].map((file) => read(outside, file)),
    ['SHARED', 'SHARED']);
});

test('names what it does not cover and what of that changed', () => {
  const folder = kept('others', {
    'Game.csproj': '<a/>', 'library/books.json': '[]', 'story.md': 'once', 'gone.md': 'x',
  });
  put(folder, 'Game.csproj', '<changed/>');
  put(folder, 'library/books.json', '[1, 2]');
  put(folder, 'story.md', 'twice upon a time');
  put(folder, '.env', 'new');
  rmSync(join(folder, 'gone.md'));
  const list = ['.env (new)', 'Game.csproj', 'gone.md (gone)', 'library/books.json', 'story.md'];
  const expected = `left as they are:\n  ${list.join('\n  ')}\n`;
  const same = best('back', folder);
  assert.equal(same.status, 0);
  assert.match(same.text, /^SAME {2}the covered files/);
  assert.ok(same.text.includes(expected), same.text);
  put(folder, 'rules.js', 'jump = 9');
  const { status, text, shown } = goBack(folder);
  assert.equal(status, 0, text);
  assert.ok(shown.includes(expected) && text.includes(expected), text);
  assert.equal(read(folder, 'story.md'), 'twice upon a time');
});

test('a step that fails takes everything back', () => {
  const folder = kept('midway');
  put(folder, 'rules.js', 'jump = 9');
  put(folder, 'new.js', 'mine');
  // A folder with a note stands where a kept file belongs, so putting that file back must fail.
  rmSync(join(folder, 'levels', 'one.json'));
  put(folder, 'levels/one.json/note.md', 'mine');
  const state = () => projectFiles(folder).map((file) => [file, read(folder, file),
    statSync(join(folder, file)).mtimeMs]);
  const before = state();
  const { status, text } = goBack(folder);
  assert.equal(status, 1, text);
  assert.match(text, /something else stands at levels\/one\.json; everything is as it was before/);
  assert.deepEqual(state(), before);
  assert.equal(read(folder, 'levels/one.json/note.md'), 'mine');
});

test('a file and a folder that changed places are put back', () => {
  const folder = kept('places');
  rmSync(join(folder, 'levels'), { recursive: true });
  put(folder, 'levels', 'now a file');
  rmSync(join(folder, 'rules.js'));
  put(folder, 'rules.js/part.js', 'now a folder');
  const { status, text } = goBack(folder);
  assert.equal(status, 0, text);
  assert.deepEqual(projectFiles(folder), ['levels/one.json', 'rules.js']);
});

test('a hidden file that hides a folder stops the undo without a loss', () => {
  const folder = kept('hidden');
  put(folder, 'levels/.gdignore', '');
  put(folder, 'levels/one.json', 'my version');
  const { status, text } = goBack(folder);
  assert.equal(status, 1, text);
  assert.equal(read(folder, 'levels/one.json'), 'my version');
});

test('a large file changed in the middle is another build', () => {
  const folder = project('large');
  const data = Buffer.alloc(9 * 1024 * 1024);
  writeFileSync(join(folder, 'big.bin'), data);
  const build = buildOf(folder);
  data[data.length / 2] = 1;
  writeFileSync(join(folder, 'big.bin'), data);
  assert.notEqual(buildOf(folder), build);
});

test('keeps only what passed, and only for the build that was checked', () => {
  const folder = project('refused');
  const result = { verdict: 'FAIL', tool: 'browser-check', build: buildOf(folder) };
  const refusals = [
    [result, /no passed run/], [{ ...result, verdict: 'NOT RUN' }, /no passed run/],
    [{ ...result, verdict: 'PASS', tool: 'plan-check' }, /no passed run/],
    [{ ...result, verdict: 'PASS', build: '0123456789' }, /the check saw build 0123456789/],
    [null, /needs --result/],
  ];
  for (const [given, message] of refusals) {
    const { status, text } = best('keep', folder, given);
    assert.equal(status, 1, text);
    assert.match(text, message);
  }
  assert.ok(!existsSync(join(folder, '.best')));
});

test('without a kept build nothing is put back', () => {
  const folder = project('none');
  const { status, text } = best('back', folder);
  assert.equal(status, 2);
  assert.match(text, /no build was kept/);
  assert.equal(best('away', folder).status, 2);
});
