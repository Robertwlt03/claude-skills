// Writes the white pictures effects are made of: dot, ring, streak, spark, and as sheets of 4 x 4
// pictures a slash and a puff of smoke.
//
// Start:  node make-textures.mjs <folder> [--only ring,smoke] [--seed 1] [--cell 256] [--force]
//         --cell 256  sheets of 1024 x 1024, the size Roblox asks for
//         --cell 128  sheets of 512 x 512, a quarter of the memory, for browser games
// Needs:  Node 22.2 or newer, png.mjs, shapes.mjs and start.mjs beside it, no packages.
//         The same seed gives the same files, byte for byte.
// Writes: one PNG per picture into the folder. Exit 0 written, 2 not written.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { toPng } from "./png.mjs";
import { SHAPES, drawTexture } from "./shapes.mjs";
import { isMain, start } from "./start.mjs";

const CELLS = [64, 128, 256];

function main(args) {
  const { values, positionals: [folder, ...rest] } = parseArgs({ args, allowPositionals: true,
    options: { only: { type: "string" }, seed: { type: "string", default: "1" },
      cell: { type: "string", default: "256" }, force: { type: "boolean", default: false } } });
  if (!folder || rest.length > 0) throw new Error("name one folder for the pictures");
  const names = values.only?.split(",").map((name) => name.trim()) ?? Object.keys(SHAPES);
  const unknown = names.find((name) => !Object.hasOwn(SHAPES, name));
  if (unknown !== undefined) {
    throw new Error(`there is no shape "${unknown}"; there are ${Object.keys(SHAPES).join(", ")}`);
  }
  const [seed, cell] = [Number(values.seed), Number(values.cell)];
  if (!Number.isInteger(seed) || seed < 0) throw new Error("--seed needs a whole number");
  if (!CELLS.includes(cell)) throw new Error(`--cell is one of ${CELLS.join(", ")}`);
  const files = names.map((name) => ({ name, path: join(resolve(folder), `${name}.png`) }));
  // All or nothing: look first, so a stop does not leave half a set.
  const taken = files.find(({ path }) => !values.force && existsSync(path));
  if (taken) throw new Error(`${taken.path} exists already; add --force to replace it`);
  mkdirSync(resolve(folder), { recursive: true });
  for (const { name, path } of files) {
    const picture = drawTexture(name, { seed, cell });
    writeFileSync(path, toPng(picture));
    const { grid } = SHAPES[name];
    console.log(`written: ${path}  ${picture.width} x ${picture.height}, ${grid} x ${grid}`);
  }
  return 0;
}

if (isMain(import.meta.url)) start("make-textures", main);
