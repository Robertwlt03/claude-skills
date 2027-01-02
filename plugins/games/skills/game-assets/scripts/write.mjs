// Writes PNG and WAV without packages. The same input gives the same bytes.
import { crc32, deflateSync } from "node:zlib";

function chunk(name, body) {
  const named = Buffer.concat([Buffer.from(name, "latin1"), body]);
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  size.writeUInt32BE(body.length);
  sum.writeUInt32BE(crc32(named));
  return Buffer.concat([size, named, sum]);
}

/** PNG from raw rows; every row starts with the number of its filter. */
export function pngOf({ width, height, bits = 8, type = 6, rows, extra = [], interlaced = 0 }) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width);
  head.writeUInt32BE(height, 4);
  head.set([bits, type, 0, 0, interlaced], 8);
  return Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), chunk("IHDR", head),
    ...extra.map(([name, body]) => chunk(name, Buffer.from(body))),
    chunk("IDAT", deflateSync(Buffer.concat(rows.map((row) => Buffer.from(row))))),
    chunk("IEND", Buffer.alloc(0))]);
}

/** A picture as the reader gives it back: width, height and RGBA bytes. */
export function encodePng({ width, height, rgba }) {
  const rows = Array.from({ length: height }, (_, y) => Buffer.concat([Buffer.alloc(1),
    Buffer.from(rgba.buffer, rgba.byteOffset + y * width * 4, width * 4)]));
  return pngOf({ width, height, rows });
}

/** 16-bit WAV; `wave(t, channel)` gives -1 to 1. */
export function wavOf({ seconds, rate = 48000, channels = 1, wave }) {
  const length = Math.round(seconds * rate);
  const data = Buffer.alloc(length * channels * 2);
  for (let i = 0; i < length * channels; i += 1) {
    const value = wave(Math.floor(i / channels) / rate, i % channels);
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write("RIFF", 0, "latin1");
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8, "latin1");
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(channels, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * channels * 2, 28);
  head.writeUInt16LE(channels * 2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36, "latin1");
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}
