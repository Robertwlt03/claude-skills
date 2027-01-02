// Reads size, transparency and length of pictures and clips from their first bytes, no packages.

function readPng(bytes) {
  const palette = bytes.includes('tRNS', 33, 'latin1');
  return { type: 'png', width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20),
    alpha: [4, 6].includes(bytes[25]) || palette };
}

function readJpeg(bytes) {
  for (let at = 2; at + 9 < bytes.length && bytes[at] === 0xff;) {
    const marker = bytes[at + 1];
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      return { type: 'jpeg', alpha: false, height: bytes.readUInt16BE(at + 5),
        width: bytes.readUInt16BE(at + 7) };
    }
    at += marker === 0xff ? 1 : 2 + bytes.readUInt16BE(at + 2);
  }
  return undefined;
}

/** Width, height, type and transparency from the first bytes of a PNG or JPEG. */
export function readPicture(bytes) {
  if (bytes.length > 33 && bytes.readUInt32BE(0) === 0x89504e47) return readPng(bytes);
  if (bytes.length > 4 && bytes.readUInt16BE(0) === 0xffd8) return readJpeg(bytes);
  return undefined;
}

const tableSize = (flags) => (flags & 0x80 ? 3 * 2 ** ((flags & 7) + 1) : 0);

/** Where a GIF's chain of sub-blocks that starts at `at` ends. */
function afterBlocks(bytes, at) {
  while (at < bytes.length && bytes[at] !== 0) at += bytes[at] + 1;
  return at + 1;
}

function readGif(bytes) {
  let hundredths = 0;
  let at = 13 + tableSize(bytes[10]);
  while (at + 9 < bytes.length && bytes[at] !== 0x3b) {
    const control = bytes[at] === 0x21 && bytes[at + 1] === 0xf9;
    if (control) hundredths += bytes.readUInt16LE(at + 4);
    const head = bytes[at] === 0x21 ? 2 : 11 + tableSize(bytes[at + 9]);
    at = afterBlocks(bytes, at + head);
  }
  return { type: 'gif', width: bytes.readUInt16LE(6), seconds: hundredths / 100 };
}

function readWebp(bytes) {
  let width;
  let milliseconds = 0;
  for (let at = 12; at + 8 <= bytes.length;) {
    const name = bytes.toString('latin1', at, at + 4);
    if (name === 'VP8X' && at + 15 <= bytes.length) width = bytes.readUIntLE(at + 12, 3) + 1;
    if (name === 'ANMF' && at + 23 <= bytes.length) milliseconds += bytes.readUIntLE(at + 20, 3);
    const size = bytes.readUInt32LE(at + 4);
    at += 8 + size + (size % 2);
  }
  return { type: 'webp', width, seconds: milliseconds / 1000 };
}

/** The boxes of an MP4 between two places, as name, start and end of their content. */
function boxes(bytes, from, to) {
  const list = [];
  for (let at = from; at + 8 <= to;) {
    const short = bytes.readUInt32BE(at);
    const long = short === 1 && at + 16 <= to;
    const size = long ? Number(bytes.readBigUInt64BE(at + 8)) : short || to - at;
    if (size < 8) break;
    list.push({ name: bytes.toString('latin1', at + 4, at + 8), start: at + (long ? 16 : 8),
      end: Math.min(at + size, to) });
    at += size;
  }
  return list;
}

function readMp4(bytes) {
  const inside = (box, name) => (box ? boxes(bytes, box.start, box.end) : [])
    .filter((one) => one.name === name);
  const [movie] = inside({ start: 0, end: bytes.length }, 'moov');
  const [head] = inside(movie, 'mvhd');
  if (!head) return { type: 'mp4' };
  const wide = bytes[head.start] === 1;
  const scale = bytes.readUInt32BE(head.start + (wide ? 20 : 12));
  const length = wide ? Number(bytes.readBigUInt64BE(head.start + 24))
    : bytes.readUInt32BE(head.start + 16);
  const widths = inside(movie, 'trak').flatMap((track) => inside(track, 'tkhd'))
    .map(({ end }) => bytes.readUInt32BE(end - 8) / 65536);
  return { type: 'mp4', width: Math.max(0, ...widths) || undefined, seconds: length / scale };
}

/** A WebM's length: its "Duration" field, counted in units of "TimestampScale". */
function readWebm(bytes) {
  const head = bytes.subarray(0, 65536);
  const scaleAt = head.indexOf(Uint8Array.of(0x2a, 0xd7, 0xb1));
  const scale = scaleAt < 0 ? 1e6 : head.readUIntBE(scaleAt + 4, head[scaleAt + 3] & 7);
  const at = head.indexOf(Uint8Array.of(0x44, 0x89), Math.max(scaleAt, 0));
  const read = { 0x84: () => head.readFloatBE(at + 3), 0x88: () => head.readDoubleBE(at + 3) };
  const length = at < 0 ? undefined : read[head[at + 2]]?.();
  return { type: 'webm', seconds: length === undefined ? undefined : length * scale / 1e9 };
}

/** Type, width and seconds of a picture or clip. What cannot be read stays undefined. */
export function readMedia(bytes) {
  const start = bytes.toString('latin1', 0, 12);
  try {
    if (start.startsWith('GIF8')) return readGif(bytes);
    if (start.startsWith('RIFF') && start.endsWith('WEBP')) return readWebp(bytes);
    if (start.slice(4, 8) === 'ftyp') return readMp4(bytes);
    if (start.startsWith('\x1a\x45\xdf\xa3')) return readWebm(bytes);
    const picture = readPicture(bytes);
    return picture && { ...picture, seconds: 0 };
  } catch (error) {
    if (error instanceof RangeError) return undefined; // the file breaks off
    throw error;
  }
}
