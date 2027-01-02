// Builds one page that plays effects and freezes them at any moment, close up and from the
// player's distance, on dark, light and busy ground.
//
// Start:  node preview.mjs <effect.json>... [--textures <folder>] [--out effects.html] [--force]
//         page.html#strip          every effect at six fixed moments as one picture
//         page.html#strip=hit      only this effect; add &low for the version of weak devices
// Needs:  Node 22.2 or newer and the files beside it, no packages. Without --textures the
//         pictures are drawn in memory with seed 1. The page needs no server and loads nothing.
// Writes: the one page. Exit 0 written, 2 not written.

import { Buffer } from "node:buffer";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { readEffect } from "./effect-rules.mjs";
import { toPng } from "./png.mjs";
import { SHAPES, drawTexture } from "./shapes.mjs";
import { isMain, start } from "./start.mjs";

const beside = (name) => readFileSync(fileURLToPath(new URL(name, import.meta.url)), "utf8");
const asAddress = (kind, body) => `data:${kind};base64,${Buffer.from(body).toString("base64")}`;

function textureOf({ texture, grid }, folder) {
  const own = folder && join(folder, `${texture}.png`);
  if (own && existsSync(own)) return readFileSync(own);
  if (!Object.hasOwn(SHAPES, texture) || (grid && grid !== SHAPES[texture].grid)) {
    throw new Error(`no picture for the texture ${texture}; name its folder with --textures`);
  }
  return toPng(drawTexture(texture));
}

export function buildPage(effects, folder) {
  const textures = {};
  for (const layer of effects.flatMap(({ layers }) => layers)) {
    textures[layer.texture] ??= { grid: layer.grid ?? SHAPES[layer.texture]?.grid ?? 1,
      url: asAddress("image/png", textureOf(layer, folder)) };
  }
  // A page opened from disk may not load modules from disk, so they travel inside it.
  const core = asAddress("text/javascript", beside("effect-core.mjs"));
  const canvas = asAddress("text/javascript",
    beside("effect-canvas.mjs").replace(/from "\.\/effect-core\.mjs"/, () => `from "${core}"`));
  const data = JSON.stringify({ effects, textures }).replaceAll("<", "\\u003c");
  return beside("preview.html").replace('"DATA"', () => data)
    .replace("./effect-canvas.mjs", () => canvas).replace("./effect-core.mjs", () => core);
}

function main(args) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    textures: { type: "string" }, out: { type: "string", default: "effects.html" },
    force: { type: "boolean", default: false } } });
  if (positionals.length === 0) throw new Error("name at least one effect.json");
  const page = buildPage(positionals.map(readEffect), values.textures);
  const out = resolve(values.out);
  writeFileSync(out, page, { flag: values.force ? "w" : "wx" });
  console.log(`written: ${out}\nOpen it in a browser. ${out}#strip shows all moments at once.`);
  return 0;
}

if (isMain(import.meta.url)) start("preview", main);
