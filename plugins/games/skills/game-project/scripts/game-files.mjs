// Which files make up a game, and the short id of that exact build. Shared by the check scripts.
// Links are never followed. What does not count as the game is listed by otherFiles().
import { createHash } from 'node:crypto';
import {
  closeSync, existsSync, fstatSync, lstatSync, openSync, readdirSync, readSync, statSync,
} from 'node:fs';
import { join } from 'node:path';

const PART = 4 * 1024 * 1024; // bytes read at once
const ANYWHERE = new Set(['node_modules', 'binaries', 'intermediate', 'deriveddatacache']);
const AT_TOP = new Set([
  'build', 'builds', 'dist', 'library', 'logs', 'obj', 'proof', 'reports', 'saved', 'temp',
  'usersettings',
]);
const NO_GAME = /^\.|\.(?:md|sln|slnx|csproj)$/i;
const TESTS = /(?:^|\/)tests?\/|(?:^|\/)check\.plan\.mjs$|\.test\.[cm]?[jt]s$/i;

const isLeftOut = (name, folder) => name.startsWith('.') || ANYWHERE.has(name.toLowerCase())
  || (!folder && AT_TOP.has(name.toLowerCase()));

/** Every file that the person or an agent made, as sorted paths with forward slashes. */
export function projectFiles(project, folder = '') {
  const entries = readdirSync(join(project, folder), { withFileTypes: true });
  if (folder && entries.some(({ name }) => name === '.gdignore')) return [];
  return entries.flatMap((entry) => {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      return isLeftOut(entry.name, folder) ? [] : projectFiles(project, path);
    }
    return entry.isFile() && !NO_GAME.test(entry.name) ? [path] : [];
  }).sort();
}

// Folders with thousands of files that tools write again by themselves.
const NEVER_READ = new Set(['.git', '.best', '.check', '.godot', ...ANYWHERE]);
const UNITY_CACHES = new Set(['library', 'temp', 'obj', 'logs']);

/** What the lists of a game leave out, in words for the person. */
export const LEFT_OUT = [
  'notes (.md) and project files (.csproj, .sln, .slnx)',
  'hidden files and folders, folders with .gdignore, links',
  `folders at the top named ${[...AT_TOP].join(', ')}`,
  `never looked into: ${[...NEVER_READ].join(', ')}, and Unity's Library, Temp, Obj, Logs`,
];

/** Path and size with time of every file that projectFiles() leaves out, links as links. */
export function otherFiles(project) {
  const covered = new Set(projectFiles(project));
  const isUnity = existsSync(join(project, 'ProjectSettings', 'ProjectVersion.txt'));
  const isSkipped = (name, folder) => NEVER_READ.has(name.toLowerCase())
    || (isUnity && !folder && UNITY_CACHES.has(name.toLowerCase()));
  const walk = (folder) => readdirSync(join(project, folder), { withFileTypes: true })
    .flatMap((entry) => {
      const path = folder ? `${folder}/${entry.name}` : entry.name;
      if (entry.isDirectory()) return isSkipped(entry.name, folder) ? [] : walk(path);
      if (covered.has(path)) return [];
      const { size, mtimeMs } = lstatSync(join(project, path));
      return [[path, `${size} ${mtimeMs}`]];
    });
  return Object.fromEntries(walk(''));
}

/** The game alone: a new test makes no new build. */
export const gameFiles = (project) => projectFiles(project).filter((path) => !TESTS.test(path));

function addContent(hash, file) {
  const handle = openSync(file, 'r');
  try {
    const { size } = fstatSync(handle);
    const buffer = Buffer.alloc(Math.min(size, PART));
    hash.update(`${size}\0`);
    let count = size ? readSync(handle, buffer) : 0;
    while (count > 0) {
      hash.update(buffer.subarray(0, count));
      count = readSync(handle, buffer);
    }
  } finally {
    closeSync(handle);
  }
}

/** Ten characters that change with every change to the game, also with a deleted file. */
export function buildOf(project, files = gameFiles(project)) {
  const hash = createHash('sha256');
  for (const path of files) {
    hash.update(`${path.normalize('NFC')}\0`);
    addContent(hash, join(project, path));
  }
  return hash.digest('hex').slice(0, 10);
}

/** The game file changed last, with its time in milliseconds. */
export function lastChange(project, files = gameFiles(project)) {
  return files.map((path) => ({ path, time: statSync(join(project, path)).mtimeMs }))
    .reduce((a, b) => (b.time > a.time ? b : a), { path: '', time: 0 });
}
