// Draws effects on a 2D canvas: for the browser game itself and for the preview page.
//
// Start:  import { EffectStage, loadTextures } from "./effect-canvas.mjs", beside effect-core.mjs
// Needs:  a browser, nothing else. Starts no timer and no loop: the game calls play() and draw().
//
//   const stage = new EffectStage({ textures: await loadTextures("textures/"), pixels: 24 });
//   stage.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
//   stage.play(hit, { x: 320, y: 180, angle: 0.3, now });      // when it lands, in seconds
//   stage.draw(context, now);                                  // once per frame, after the scene

import { FlashGate, colorAt, endOf, layersFor, spritesAt } from "./effect-core.mjs";

const TILE = 128; // pixels; a tinted particle is kept at this size
const SHADES = 16; // a layer then keeps 1 MB at most; a sheet of 8 x 8 keeps 64, so 4 MB
const GRIDS = { dot: 1, ring: 1, streak: 1, spark: 1, slash: 4, smoke: 4 };

// Waits for the event and not for decode(), which never answers while the tab is in the background.
const loadImage = (url) => new Promise((done, fail) => {
  const image = new Image();
  image.onload = () => done(image);
  image.onerror = () => fail(new Error(`no picture at ${url.slice(0, 80)}`));
  image.src = url;
});

// `sources` names each picture with its address and grid, such as { dot: { url, grid: 1 } }.
export async function loadPictures(sources) {
  return Object.fromEntries(await Promise.all(Object.entries(sources).map(
    async ([name, { url, grid }]) => [name, { image: await loadImage(url), grid }])));
}

export const loadTextures = (folder, grids = GRIDS) => loadPictures(Object.fromEntries(
  Object.entries(grids).map(([name, grid]) => [name, { url: `${folder}${name}.png`, grid }])));

export class EffectStage {
  #gate = new FlashGate();
  #running = [];
  #tinted = new WeakMap();

  // pixels: length of a unit; pitch: degrees the camera looks down; most: effects at a time
  constructor({ textures, pixels = 24, pitch = 0, most = 24, low = false, calm = false }) {
    Object.assign(this, { textures, pixels, pitch, most, low, calm, flashes: true });
  }

  get running() { return this.#running.length; }

  // False when too many are running; the game goes on without this one.
  play(effect, { x, y, now, angle = 0, seed = Math.floor(Math.random() * 1e6) }) {
    this.#running = this.#running.filter(({ end }) => end > now);
    if (this.#running.length >= this.most) return false;
    const missing = effect.layers.find(({ texture }) => !this.textures[texture]);
    if (missing) throw new Error(`no picture for the texture ${missing.texture}`);
    const options = { seed, angle, low: this.low, calm: this.calm };
    const layers = layersFor(effect, options);
    // The gate is asked when the flash is due, not now: a later flash would slip past it.
    const flashAt = now + Math.min(...layers.filter(({ flash }) => flash).map(({ at = 0 }) => at));
    this.#running.push({ effect, x, y, now, flashAt, options: { ...options, flash: false },
      end: now + endOf(layers) });
    return true;
  }

  draw(context, now) {
    this.#running = this.#running.filter(({ end }) => end > now);
    for (const one of this.#running) {
      const { effect, x, y, now: start, options } = one;
      if (now >= one.flashAt) {
        options.flash = this.flashes && this.#gate.allow(now);
        one.flashAt = Infinity;
      }
      this.#drawOne(context, effect, now - start, { x, y, options });
    }
  }

  clear() { this.#running = []; }

  #drawOne(context, effect, time, { x, y, options }) {
    const pitch = (this.pitch * Math.PI) / 180;
    const onScreen = (up, away) => up * Math.cos(pitch) + away * Math.sin(pitch);
    context.save();
    context.translate(x, y);
    context.scale(this.pixels, this.pixels);
    for (const sprite of spritesAt(effect, time, options)) {
      const { layer, size, motion } = sprite;
      context.save();
      context.translate(sprite.x, -onScreen(sprite.y, sprite.z));
      // Textures point up, so a quarter turn lays them along x.
      if (layer.align === "velocity") {
        context.rotate(Math.PI / 2 - Math.atan2(onScreen(motion[1], motion[2]), motion[0]));
      } else if (layer.align === "forward") context.rotate(Math.PI / 2 - options.angle);
      else if (layer.align === "flat") context.scale(1, Math.max(0.2, Math.sin(pitch)));
      else context.rotate((sprite.turn * Math.PI) / 180);
      context.globalAlpha = Math.min(1, Math.max(0, sprite.alpha));
      context.globalCompositeOperation = layer.blend === "add" ? "lighter" : "source-over";
      context.drawImage(this.#tint(effect, sprite), -size / 2, -size / 2, size, size);
      context.restore();
    }
    context.restore();
  }

  // Coloring is slow, so a layer keeps one colored picture for each of a few moments of its life.
  #tint(effect, { layer, part }) {
    const { image, grid } = this.textures[layer.texture];
    const shades = Math.max(SHADES, grid * grid);
    const moment = Math.floor(part * shades);
    const key = `${layer.index} ${moment}`;
    if (!this.#tinted.has(effect)) this.#tinted.set(effect, new Map());
    const kept = this.#tinted.get(effect);
    if (kept.has(key)) return kept.get(key);
    const tile = Object.assign(document.createElement("canvas"), { width: TILE, height: TILE });
    const frame = Math.floor((moment / shades) * grid * grid);
    const cell = image.width / grid;
    const context = tile.getContext("2d");
    const paint = () => context.drawImage(image, (frame % grid) * cell,
      Math.floor(frame / grid) * cell, cell, cell, 0, 0, TILE, TILE);
    paint();
    context.globalCompositeOperation = "multiply";
    context.fillStyle = `rgb(${colorAt(layer, effect.palette, moment / shades).map(Math.round)})`;
    context.fillRect(0, 0, TILE, TILE);
    context.globalCompositeOperation = "destination-in"; // the color filled the empty part too
    paint();
    kept.set(key, tile);
    return tile;
  }
}
