// Reads and writes PNG pictures as plain RGBA bytes.
//
// Start:  imported by sprite-check.mjs and its test, not started itself
// Needs:  Node 22 or newer, no packages. Interlaced pictures are refused, not guessed.

import { Buffer } from "node:buffer";
import { crc32, deflateSync, inflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const LARGEST = 1 << 28; // pixels; more is a damaged header

function chunks(data) {
  const found = { IDAT: [] };
  for (let at = 8; at + 8 <= data.length;) {
    const size = data.readUInt32BE(at);
    const kind = data.toString("latin1", at + 4, at + 8);
    const body = data.subarray(at + 8, at + 8 + size);
    if (body.length < size) throw new Error("the picture is cut off");
    if (kind === "IDAT") found.IDAT.push(body); else found[kind] ??= body;
    at += size + 12;
  }
  return found;
}

const near = (left, up, corner) => {
  const guess = left + up - corner;
  const [a, b, c] = [left, up, corner].map((value) => Math.abs(guess - value));
  if (a <= b && a <= c) return left;
  return b <= c ? up : corner;
};
const FILTERS = [() => 0, (left) => left, (_, up) => up, (left, up) => (left + up) >> 1, near];

function unfiltered(raw, rows, width, step) {
  if (raw.length < rows * (width + 1)) throw new Error("the picture holds too little data");
  const out = Buffer.alloc(rows * width);
  for (let y = 0; y < rows; y += 1) {
    const guess = FILTERS[raw[y * (width + 1)]];
    if (!guess) throw new Error("the picture is damaged");
    for (let x = 0; x < width; x += 1) {
      const at = y * width + x;
      const left = x >= step ? out[at - step] : 0;
      const up = y > 0 ? out[at - width] : 0;
      const corner = x >= step && y > 0 ? out[at - width - step] : 0;
      out[at] = raw[y * (width + 1) + 1 + x] + guess(left, up, corner);
    }
  }
  return out;
}

// One sample as it stands in the file, 1 to 16 bits wide.
function sample(row, index, depth) {
  if (depth === 8) return row[index];
  if (depth === 16) return row.readUInt16BE(index * 2);
  const shift = 8 - depth - ((index * depth) % 8);
  return (row[(index * depth) >> 3] >> shift) & ((1 << depth) - 1);
}

function coloring(kind, depth, { PLTE, tRNS }) {
  const top = (1 << depth) - 1;
  const byte = (value) => Math.round((value * 255) / top);
  if (kind === 3) {
    if (!PLTE) throw new Error("the picture has no palette");
    return ([index]) => [...PLTE.subarray(index * 3, index * 3 + 3), tRNS?.[index] ?? 255];
  }
  const clear = tRNS && (kind === 0 || kind === 2)
    ? Array.from({ length: CHANNELS[kind] }, (_, index) => tRNS.readUInt16BE(index * 2)) : null;
  return (parts) => {
    const hidden = clear?.every((value, index) => value === parts[index]);
    const gray = kind === 0 || kind === 4;
    const color = gray ? [parts[0], parts[0], parts[0]] : parts.slice(0, 3);
    const alpha = kind === 4 ? parts[1] : kind === 6 ? parts[3] : top;
    return [...color.map(byte), hidden ? 0 : byte(alpha)];
  };
}

export function readPng(data) {
  if (!data.subarray(0, 8).equals(SIGNATURE)) throw new Error("no PNG");
  const found = chunks(data);
  if (!found.IHDR || found.IHDR.length < 13) throw new Error("the picture has no header");
  const [width, height] = [found.IHDR.readUInt32BE(0), found.IHDR.readUInt32BE(4)];
  const [depth, kind, , , interlaced] = found.IHDR.subarray(8, 13);
  const channels = CHANNELS[kind];
  if (!channels || ![1, 2, 4, 8, 16].includes(depth) || !width || !height
    || width * height > LARGEST) throw new Error("the picture has a damaged header");
  if (interlaced) throw new Error("interlaced PNG: save it again without interlacing");
  const line = Math.ceil((width * channels * depth) / 8);
  const step = Math.max(1, (channels * depth) >> 3);
  const rows = unfiltered(inflateSync(Buffer.concat(found.IDAT)), height, line, step);
  const color = coloring(kind, depth, found);
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const row = rows.subarray(y * line, (y + 1) * line);
    for (let x = 0; x < width; x += 1) {
      const parts = Array.from({ length: channels },
        (_, index) => sample(row, x * channels + index, depth));
      pixels.set(color(parts), (y * width + x) * 4);
    }
  }
  return { width, height, pixels };
}

export function writePng({ width, height, pixels }) {
  const chunk = (kind, body) => {
    const named = Buffer.concat([Buffer.from(kind, "latin1"), body]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(body.length);
    sum.writeUInt32BE(crc32(named));
    return Buffer.concat([size, named, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const rows = Array.from({ length: height }, (_, y) => Buffer.concat(
    [Buffer.from([0]), pixels.subarray(y * width * 4, (y + 1) * width * 4)]));
  return Buffer.concat([SIGNATURE, chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}
