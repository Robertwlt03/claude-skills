// Writes a new Roblox project from the template beside this script: settings, pinned tools, saving,
// purchases, settings menu, tests, CI and CLAUDE.md. It never changes a file that is already there.
//
// Start:  node new-game.mjs <new folder> [--name "Tower Friends"]
// Needs:  Node 22 or later. Writes only into that folder, which must be empty apart from .git.
//         Installs, downloads and commits nothing. Exit code 0 written, 2 nothing was written.

import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { filesBelow, isStarted, writeMark } from './build-mark.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = join(HERE, '..', 'assets', 'template');
// The project gets its own copy, so its checks also run in CI and without this skill.
const TOOLS = ['build-mark.mjs', 'check-game.mjs'];
// Under its own name, Claude would read the template's rules as rules for this folder.
const RENAMED = { 'CLAUDE.template.md': 'CLAUDE.md' };
const MAY_EXIST = new Set(['.git', '.DS_Store']);

/** Small letters, digits and hyphens: what Wally accepts as a package name. */
export const slugOf = (name) => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'game';

/** Why nothing can be written here, or null. */
function obstacle(folder, name) {
  if (!name.trim() || name.length > 50 || /["\\{}<>\p{Cc}]/u.test(name)) {
    return 'the name needs 1 to 50 characters without quotes, brackets and backslashes';
  }
  if (!existsSync(folder)) return null;
  if (!statSync(folder).isDirectory()) return `${folder} is a file`;
  const there = readdirSync(folder).filter((entry) => !MAY_EXIST.has(entry));
  if (there.length === 0) return null;
  return `${folder} already holds ${there.slice(0, 3).join(', ')}${there.length > 3 ? ' ...' : ''}`;
}

function filesToWrite(name) {
  const fill = (text) => text.replaceAll('{{GAME}}', name).replaceAll('{{SLUG}}', slugOf(name));
  const fromTemplate = filesBelow(TEMPLATE)
    .filter((file) => basename(file) !== '.DS_Store')
    .map((file) => [RENAMED[file] ?? file, fill(readFileSync(join(TEMPLATE, file), 'utf8'))]);
  const tools = TOOLS.map((file) => [`tools/${file}`, readFileSync(join(HERE, file), 'utf8')]);
  return [...fromTemplate, ...tools];
}

function main(args) {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true, options: { name: { type: 'string' } },
  });
  if (positionals.length !== 1) throw new Error('usage: new-game.mjs <new folder> [--name "..."]');
  const folder = resolve(positionals[0]);
  const name = values.name ?? basename(folder);
  const reason = obstacle(folder, name);
  if (reason) throw new Error(`${reason}. Nothing was written.`);

  const files = filesToWrite(name);
  for (const [file, text] of files) {
    const path = join(folder, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text, { flag: 'wx' }); // fails rather than replaces
  }
  writeMark(folder);
  console.log([`PASS  ${name}  ${files.length} files written to ${folder}`,
    'Next, in that folder: rokit install, then node tools/check-game.mjs --minimum 34',
    'Not done: no tool was installed, nothing committed, and nothing ran in Studio'].join('\n'));
  return 0;
}

if (isStarted(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`NOT RUN  new game\n${error.message}`);
    process.exitCode = 2;
  }
}
