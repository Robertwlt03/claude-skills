// Writes a first level file to change: spawn, two platforms and a goal, with gaps that fit the
// character's own jump, so that nobody has to start with an empty JSON file.
//
// Start:  node starter.mjs <roblox|godot|godot2d|unity|unreal|browser> <new level.json>
//              [speed=16] [jumpSpeed=50] [gravity=196.2] and any other number of "movement"
// Needs:  Node 22 or later. Writes only the new file and never replaces one. Exit 0 written and
//         checked, 2 nothing written.

import { existsSync, realpathSync, writeFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { fail, n } from "./level-fields.mjs";
import { ENGINES, movementOf, reach } from "./movement.mjs";
import { checkLevel } from "./reach.mjs";

const SHARE = 0.6; // of the widest gap: in the middle of what is comfortable on the main way
const RISE = 0.3; // of the jump's height

function readValues(words) {
  return Object.fromEntries(words.map((word) => {
    const [, key, value] = /^(\w+)=(-?[\d.]+)$/.exec(word) ?? fail(`"${word}" is no name=number`);
    return [key, Number(value)];
  }));
}

/** A small level in a row, in the engine's own axes. */
export function starterLevel(engine, movement) {
  const move = movementOf({ engine, movement });
  const { yDown, zUp } = ENGINES[engine];
  const round = (value) => Number(n(value));
  const body = move.bodyWidth;
  const [wide, thick] = [round(6 * body), round(move.bodyHeight / 4)];
  const place = (along, up) => {
    if (zUp) return [round(along), 0, round(up)];
    return yDown ? [round(along), round(-up)] : [round(along), round(up), 0];
  };
  const size = (long) => {
    if (zUp) return [long, wide, thick];
    return yDown ? [long, thick] : [long, thick, wide];
  };
  const [small, rise] = [round(2 * body), RISE * move.apex];
  const gap = SHARE * reach(move, rise);
  const first = wide / 2 + gap + small / 2;
  const second = first + small + gap;
  const nodes = [
    { id: "spawn", at: place(0, 0), size: size(wide) },
    { id: "step1", at: place(first, rise), size: size(small) },
    { id: "step2", at: place(second, 2 * rise), size: size(small), has: "something to collect" },
    { id: "goal", at: place(second + small / 2 + gap + wide / 2, 3 * rise), size: size(wide) },
  ];
  const links = nodes.slice(1).map(({ id }, i) => ({ from: nodes[i].id, to: id, kind: "jump" }));
  return { engine, movement: { ...movement, source: "write here where each value was read" },
    start: "spawn", goal: "goal", nodes, links };
}

function main([engine, file, ...words]) {
  if (!engine || !file) {
    console.error("usage: node starter.mjs <engine> <new level.json> [speed=16] ...");
    return 2;
  }
  try {
    if (existsSync(file)) fail(`${file} exists and is kept`);
    const level = starterLevel(engine, readValues(words));
    const { open } = checkLevel(level);
    if (open.length) fail(`these values give no usable level: ${open[0].text}`);
    writeFileSync(file, `${JSON.stringify(level, null, 2)}\n`, { flag: "wx" });
    console.log(`PASS  level file written: ${file}\nnext: reach.mjs check, then move things`);
    return 0;
  } catch (error) {
    console.log(`NOT RUN  no level file written: ${error.message}`);
    return 2;
  }
}

const started = process.argv[1];
if (started && existsSync(started)
  && realpathSync(started) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
