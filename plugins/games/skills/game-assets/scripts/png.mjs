// Reads a PNG without packages into width, height and RGBA bytes. Sixteen bits are cut to eight.
import { inflateSync } from "node:zlib";

const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const MAX_PIXELS = 64e6; // a small file can unpack to gigabytes

function* chunks(bytes) {
  for (let at = 8; at + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(at);
    const end = at + 8 + length;
    if (end + 4 > bytes.length) throw new Error("PNG is cut off");
    yield [bytes.toString("latin1", at + 4, at + 8), bytes.subarray(at + 8, end)];
    at = end + 4;
  }
}

function predictor(left, up, corner) {
  const guess = left + up - corner;
  const [a, b, c] = [left, up, corner].map((value) => Math.abs(guess - value));
  if (a <= b && a <= c) return left;
  return b <= c ? up : corner;
}

/** Undoes the filter that PNG puts on every row. */
function unfilter(raw, rowBytes, height, step) {
  const out = Buffer.alloc(rowBytes * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (rowBytes + 1)];
    for (let x = 0; x < rowBytes; x += 1) {
      const at = y * rowBytes + x;
      const left = x >= step ? out[at - step] : 0;
      const up = y ? out[at - rowBytes] : 0;
      const corner = y && x >= step ? out[at - rowBytes - step] : 0;
      const add = [0, left, up, (left + up) >> 1][filter] ?? predictor(left, up, corner);
      out[at] = raw[y * (rowBytes + 1) + 1 + x] + add;
    }
  }
  return out;
}

/** The value of one sample, unscaled; sixteen bits give the high byte. */
function sample(rows, rowBytes, bits, x, y) {
  if (bits === 8) return rows[y * rowBytes + x];
  if (bits === 16) return rows[y * rowBytes + x * 2];
  const byte = rows[y * rowBytes + ((x * bits) >> 3)];
  return (byte >> (8 - bits - ((x * bits) & 7))) & ((1 << bits) - 1);
}

export function readPng(bytes) {
  if (bytes.toString("latin1", 1, 4) !== "PNG") {
    throw new Error("not a PNG, whatever its name says");
  }
  const parts = new Map();
  const data = [];
  for (const [name, body] of chunks(bytes)) {
    if (name === "IDAT") data.push(body);
    else if (!parts.has(name)) parts.set(name, body);
  }
  const head = parts.get("IHDR");
  const [width, height] = [head.readUInt32BE(0), head.readUInt32BE(4)];
  const [bits, type, , , interlaced] = head.subarray(8);
  if (interlaced) throw new Error("interlaced PNG, export it without interlacing");
  if (width * height > MAX_PIXELS) throw new Error(`${width} x ${height} is too large to measure`);
  const channels = CHANNELS[type];
  const rowBytes = Math.ceil((width * channels * bits) / 8);
  const size = (rowBytes + 1) * height;
  const raw = inflateSync(Buffer.concat(data), { maxOutputLength: size + 1024 });
  if (raw.length < size) throw new Error("PNG holds too little picture data");
  const rows = unfilter(raw, rowBytes, height, Math.max(1, (channels * bits) >> 3));
  const [palette, clear] = [parts.get("PLTE"), parts.get("tRNS")];
  const full = bits < 8 ? 255 / ((1 << bits) - 1) : 1;
  const cut = bits === 16 ? 8 : 0;
  const key = clear && type !== 3
    ? [0, 2, 4].slice(0, channels).map((at) => clear.readUInt16BE(at) >> cut) : null;
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const v = [];
      for (let c = 0; c < channels; c += 1) {
        v.push(sample(rows, rowBytes, bits, x * channels + c, y));
      }
      const at = (y * width + x) * 4;
      if (type === 3) {
        rgba.set(palette.subarray(v[0] * 3, v[0] * 3 + 3), at);
        rgba[at + 3] = clear?.[v[0]] ?? 255;
      } else {
        const color = type === 2 || type === 6 ? v.slice(0, 3) : [v[0], v[0], v[0]];
        rgba.set(color.map((value) => value * full), at);
        const hidden = key?.every((value, i) => value === v[i]);
        rgba[at + 3] = type >= 4 ? v[channels - 1] : hidden ? 0 : 255;
      }
    }
  }
  return { width, height, rgba };
}
