// What the scripts of this skill share: whether they were started, and what happens on an error.
//
// Start:  imported by them, not started itself
// Needs:  Node 22.2 or newer, no packages

import { existsSync, realpathSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

// Also true when the script is called through a link.
export function isMain(url) {
  const called = process.argv[1];
  return Boolean(called) && existsSync(called)
    && realpathSync(called) === realpathSync(fileURLToPath(url));
}

const sentence = ({ code, path, message }) => ({
  EEXIST: `${path} exists already; add --force to replace it`,
  ENOENT: `${path} is not there`,
})[code] ?? message;

export function start(tool, main) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.log(`NOT RUN  ${tool}  0/0\n${sentence(error)}\nlog: none`);
    process.exitCode = 2;
  }
}
