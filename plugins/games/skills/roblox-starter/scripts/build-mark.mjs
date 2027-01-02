// Marks a build, so a playtest shows whether Studio runs the code on the disk or an old copy. The
// server prints the mark at its start, and --seen compares that line with the files.
//
// Start:  node build-mark.mjs [project folder]                    writes a new mark
//         node build-mark.mjs [project folder] --seen "<line>"    compares a line from the console
// Needs:  Node 22 or later. Writes only <project>/build/BuildMark.txt, and nothing with --seen.
//         Exit code 0 pass, 1 fail, 2 not run.

import { createHash } from 'node:crypto';
import {
  existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const EXIT = { PASS: 0, FAIL: 1, 'NOT RUN': 2 };
const MARK = /\b([0-9a-f]{12}) (\d{4}-\d\d-\d\dT[\d:.]+Z)/;
const fileOf = (project) => join(project, 'build', 'BuildMark.txt');

/** Every file below a folder, as paths with forward slashes in the same order on every system. */
export function filesBelow(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1)
      .replaceAll('\\', '/'))
    .sort();
}

/** A fingerprint of everything in src. Line endings do not count: Git may change them. */
export function fingerprint(project) {
  const source = join(project, 'src');
  const hash = createHash('sha256');
  for (const name of filesBelow(source)) {
    const text = readFileSync(join(source, name), 'latin1').replaceAll('\r\n', '\n');
    hash.update(`${name}\0${text}\0`);
  }
  return hash.digest('hex').slice(0, 12);
}

/** Writes a new mark. The time makes two builds of the same code differ. */
export function writeMark(project) {
  const mark = `${fingerprint(project)} ${new Date().toISOString()}`;
  mkdirSync(join(project, 'build'), { recursive: true });
  writeFileSync(fileOf(project), mark); // no line break: it would be part of the value in the game
  return mark;
}

/** Compares a line from Studio's console with the last mark and with the files as they are now. */
export function compare(project, line) {
  const seen = MARK.exec(line);
  if (!seen) return ['NOT RUN', 'no mark in this line: copy the whole line that starts with BUILD'];
  if (!existsSync(fileOf(project))) return ['NOT RUN', 'there is no mark here yet: build first'];
  const written = readFileSync(fileOf(project), 'utf8').trim();
  if (seen[0] !== written) {
    return ['FAIL', `Studio runs build ${seen[0]}, the last one here is ${written}: sync again`];
  }
  if (seen[1] !== fingerprint(project)) {
    return ['FAIL', 'src has changed since this build: build again, sync and play again'];
  }
  return ['PASS', 'Studio runs the files that are on the disk'];
}

function main(args) {
  const { values, positionals } = parseArgs({
    args, allowPositionals: true, options: { seen: { type: 'string' } },
  });
  const project = resolve(positionals[0] ?? '.');
  if (!existsSync(join(project, 'src'))) throw new Error(`no folder src in ${project}`);
  if (values.seen === undefined) {
    console.log(`BUILD ${writeMark(project)}`);
    return 0;
  }
  const [verdict, reason] = compare(project, values.seen);
  console.log(`${verdict}  build mark\n${reason}`);
  return EXIT[verdict];
}

/** True when this file was started itself, also through a linked folder. */
export const isStarted = (url) => Boolean(process.argv[1]) && existsSync(process.argv[1])
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(url));

if (isStarted(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(`NOT RUN  build mark\n${error.message}`);
    process.exitCode = EXIT['NOT RUN'];
  }
}
