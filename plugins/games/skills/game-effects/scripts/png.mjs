// Writes pictures as PNG with transparency, and reads such files back.
//
// Start:  imported by make-textures.mjs, effect-check.mjs and preview.mjs, not started itself
// Needs:  Node 22.2 or newer, no packages. Reads 8 bits per channel with or without transparency;
//         other kinds are refused with a sentence that says how to save them again.

import { Buffer } from "node:buffer";
import { crc32, deflateSync, inflateSync } from "node:zlib";

const START = Buffer.from("89504e470d0a1a0a", "hex");
const MOST = 8192 * 8192; // pixels; a header that says more is damaged

export function block(name, body) {
  const out = Buffer.alloc(body.length + 12);
  out.writeUInt32BE(body.length, 0);
  out.write(name, 4, "latin1");
  body.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, body.length + 8)), body.length + 8);
  return out;
}

export function toPng({ width, height, pixels }) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.writeUInt16BE(0x0806, 8); // 8 bits, red green blue alpha
  const stride = width * 4;
  const body = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y += 1) {
    // Every row stores the difference to the row above, which packs soft shapes well.
    const to = y * (stride + 1);
    body[to] = 2;
    for (let x = 0; x < stride; x += 1) {
      const at = y * stride + x;
      body[to + 1 + x] = pixels[at] - (y > 0 ? pixels[at - stride] : 0);
    }
  }
  return Buffer.concat([START, block("IHDR", head), block("IDAT", deflateSync(body)),
    block("IEND", Buffer.alloc(0))]);
}

function parts(data) {
  const body = [];
  let head = null;
  let at = START.length;
  while (at + 12 <= data.length) {
    const size = data.readUInt32BE(at);
    if (at + 12 + size > data.length) throw new Error("the picture is cut off");
    const name = data.toString("latin1", at + 4, at + 8);
    if (name === "IHDR") head = data.subarray(at + 8, at + 8 + size);
    if (name === "IDAT") body.push(data.subarray(at + 8, at + 8 + size));
    at += size + 12;
  }
  if (head?.length !== 13 || body.length === 0) throw new Error("the picture is damaged");
  return { head, body: Buffer.concat(body) };
}

function paeth(left, up, corner) {
  const [toLeft, toUp] = [Math.abs(up - corner), Math.abs(left - corner)];
  const toCorner = Math.abs(left + up - 2 * corner);
  if (toLeft <= toUp && toLeft <= toCorner) return left;
  return toUp <= toCorner ? up : corner;
}

// Undoes what the writer of the file did to each row, in place.
function restore(raw, rows, stride, step) {
  for (let y = 0; y < rows; y += 1) {
    const start = y * (stride + 1);
    const kind = raw[start];
    if (kind > 4) throw new Error("the picture is damaged");
    for (let x = 1; x <= stride; x += 1) {
      const at = start + x;
      const left = x > step ? raw[at - step] : 0;
      const up = y > 0 ? raw[at - stride - 1] : 0;
      const corner = x > step && y > 0 ? raw[at - stride - 1 - step] : 0;
      const guess = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][kind];
      raw[at] += guess;
    }
  }
}

export function fromPng(data) {
  if (!data.subarray(0, 8).equals(START)) throw new Error("this is no PNG");
  const { head, body } = parts(data);
  const [width, height] = [head.readUInt32BE(0), head.readUInt32BE(4)];
  const step = { 2: 3, 6: 4 }[head[9]];
  if (head[8] !== 8 || !step || head[12] !== 0) {
    throw new Error("save it again as PNG with 8 bits per channel, RGBA, not interlaced");
  }
  if (!width || !height || width * height > MOST) throw new Error("the picture is damaged");
  const stride = width * step;
  const raw = inflateSync(body, { maxOutputLength: MOST * 5 });
  if (raw.length < height * (stride + 1)) throw new Error("the picture is cut off");
  restore(raw, height, stride, step);
  const pixels = Buffer.alloc(width * height * 4, 255);
  for (let at = 0; at < width * height; at += 1) {
    const from = Math.floor(at / width) * (stride + 1) + 1 + (at % width) * step;
    raw.copy(pixels, at * 4, from, from + step);
  }
  return { width, height, pixels };
}
