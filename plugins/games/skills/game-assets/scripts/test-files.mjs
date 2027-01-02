// Draws the small pictures and sounds the tests need. Only the tests use this.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { rgbOf } from "./pictures.mjs";
import { pngOf, wavOf } from "./write.mjs";

export { pngOf, wavOf };

/** `paint(x, y)` gives "#rrggbb", [r, g, b, a], or null for a clear pixel. */
export function draw(width, height, paint) {
  const pixel = (x, y) => {
    const color = paint(x, y) ?? [0, 0, 0, 0];
    return typeof color === "string" ? [...rgbOf(color), 255] : color;
  };
  const rows = Array.from({ length: height }, (_, y) =>
    [0, ...Array.from({ length: width }, (__, x) => pixel(x, y)).flat()]);
  return pngOf({ width, height, rows });
}

export const sine = (frequency, size) => (t) => size * Math.sin(2 * Math.PI * frequency * t);

export function put(folder, name, content) {
  const file = join(folder, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof content === "object" && !Buffer.isBuffer(content)
    ? JSON.stringify(content) : content);
  return file;
}
