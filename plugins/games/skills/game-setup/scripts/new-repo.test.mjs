// Start: node --test "<this folder>/new-repo.test.mjs"   (needs Git and Git LFS)
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync,
} from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { prove, rulesFor } from './new-repo.mjs';
import { canLink, temporaryFolder } from './test-tools.mjs';

const SCRIPT = fileURLToPath(new URL('./new-repo.mjs', import.meta.url));
const ENGINES = ['browser', 'godot', 'unity', 'unreal', 'plain'];
const root = temporaryFolder();

// A Git configuration of its own, so the tests neither read nor change the person's.
const withLfs = path.join(root, 'with lfs.gitconfig');
const withoutLfs = path.join(root, 'without lfs.gitconfig');
writeFileSync(withLfs, '[filter "lfs"]\n\tclean = git-lfs clean -- %f\n[user]\n\tname = T\n'
  + '\temail = t@example.com\n');
writeFileSync(withoutLfs, '');
const envWith = (config) => ({
  ...process.env, GIT_CONFIG_GLOBAL: config, GIT_CONFIG_NOSYSTEM: '1',
});

const start = (args, config = withLfs, script = SCRIPT) => spawnSync(process.execPath,
  [script, ...args], { encoding: 'utf8', env: envWith(config) });
const gitIn = (folder) => (...args) => {
  const { status, stdout } = spawnSync('git', args,
    { cwd: folder, encoding: 'utf8', env: envWith(withLfs) });
  return { ok: status === 0, text: stdout.trim() };
};

for (const engine of ENGINES) {
  test(`${engine}: rules are written, work and are not committed`, () => {
    const folder = path.join(root, engine);
    const { status, stdout } = start([engine, folder]);
    assert.equal(status, 0, stdout);
    assert.match(stdout, /^PASS {2}repository rules/);
    assert.match(stdout, /not committed/);
    assert.equal(gitIn(folder)('rev-parse', '--verify', '-q', 'HEAD').ok, false);
  });
}

test('a rule without its slash or its letters is caught', () => {
  const folder = path.join(root, 'planted');
  start(['unity', folder]);
  const git = gitIn(folder);
  assert.deepEqual(prove(git, 'unity').failures, []);
  appendFileSync(path.join(folder, '.gitignore'), 'Build/\n*.meta\n');
  assert.deepEqual(prove(git, 'unity').failures,
    ['Assets/Build/Placer.cs would be left out', 'Assets/Hero.png.meta would be left out']);
  writeFileSync(path.join(folder, '.gitignore'), '.env\n');
  assert.ok(prove(git, 'unity').failures.includes('Library/ArtifactDB would be committed'));
  writeFileSync(path.join(folder, '.gitattributes'), '*.psd filter=lfs\n');
  assert.ok(prove(git, 'unity').failures.includes('Wall.PSD would not go to Git LFS'));
});

test('without a set up Git LFS the result is a failure', () => {
  const { status, stdout } = start(['godot', path.join(root, 'no lfs')], withoutLfs);
  assert.equal(status, 1);
  assert.match(stdout, /Git LFS is not set up/);
});

test('existing rules stay without --force', () => {
  const folder = path.join(root, 'own rules');
  mkdirSync(folder);
  const file = path.join(folder, '.gitignore');
  writeFileSync(file, 'mine\n');
  assert.equal(start(['godot', folder]).status, 2);
  assert.equal(readFileSync(file, 'utf8'), 'mine\n');
  assert.equal(existsSync(path.join(folder, '.git')), false);
  assert.equal(start(['godot', folder, '--force']).status, 0);
  assert.equal(readFileSync(file, 'utf8'), rulesFor('godot')['.gitignore']);
});

test('a repository with commits is left alone, also with --force', () => {
  const folder = path.join(root, 'old');
  mkdirSync(folder);
  const git = gitIn(folder);
  git('init', '-q');
  git('commit', '-q', '--allow-empty', '-m', 'x');
  const { status, stdout } = start(['unity', folder, '--force']);
  assert.equal(status, 2);
  assert.match(stdout, /already has commits/);
  assert.equal(existsSync(path.join(folder, '.gitignore')), false);
});

test('staged files and a broken .git are left alone', () => {
  const staged = path.join(root, 'staged');
  mkdirSync(staged);
  gitIn(staged)('init', '-q');
  writeFileSync(path.join(staged, 'hero.psd'), 'x');
  gitIn(staged)('add', 'hero.psd');
  const first = start(['plain', staged]);
  assert.equal(first.status, 2);
  assert.match(first.stdout, /already staged/);
  const broken = path.join(root, 'broken');
  mkdirSync(path.join(broken, '.git'), { recursive: true });
  assert.equal(start(['plain', broken]).status, 2);
  assert.equal(existsSync(path.join(broken, '.gitignore')), false);
});

test('another spelling of the same folder is the same folder', (t) => {
  const folder = path.join(root, 'Spelling');
  const other = path.join(root, 'sPELLING');
  mkdirSync(folder);
  if (!existsSync(other)) return t.skip('this disk tells upper from lower case');
  gitIn(folder)('init', '-q');
  const { status, stdout } = start(['plain', other]);
  return assert.equal(status, 0, stdout);
});

test('no repository inside a repository', () => {
  const folder = path.join(root, 'outer');
  mkdirSync(folder);
  gitIn(folder)('init', '-q');
  const inner = path.join(folder, 'deep', 'game');
  assert.match(start(['plain', inner]).stdout, /inside another repository/);
  assert.equal(existsSync(inner), false);
});

test('a project one folder further down is noticed', () => {
  const folder = path.join(root, 'parent');
  mkdirSync(path.join(folder, 'MyGame', 'ProjectSettings'), { recursive: true });
  const { status, stdout } = start(['unity', folder]);
  assert.equal(status, 2);
  assert.match(stdout, /the project lies in MyGame/);
});

test('wrong calls do nothing', () => {
  assert.equal(start(['roblox', path.join(root, 'r')]).status, 2);
  assert.equal(start(['godot']).status, 2);
  assert.equal(existsSync(path.join(root, 'r')), false);
});

test('works through a symbolic link', (t) => {
  const link = path.join(root, 'new repo link.mjs');
  if (!canLink(SCRIPT, link)) return t.skip('Windows allows links only in developer mode');
  return assert.equal(start(['browser', path.join(root, 'linked')], withLfs, link).status, 0);
});
