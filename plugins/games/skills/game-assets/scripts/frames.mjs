// Frame data of a sheet: a JSON file beside the picture that says where each frame lies, how long
// it stays and in which order the frames play. Writes the form that TexturePacker calls JSON Hash,
// and checks that form as well as the one with a list of frames.

/** Frame data for frames of one size, laid out in rows. `steps` are frame names in play order. */
export function dataOf({ image, name, names, steps, width, height, columns, ms }) {
  const rows = Math.ceil(names.length / columns);
  const frames = Object.fromEntries(names.map((frame, i) => [frame, {
    frame: { x: (i % columns) * width, y: Math.floor(i / columns) * height, w: width, h: height },
    rotated: false, trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w: width, h: height },
    sourceSize: { w: width, h: height }, duration: ms[i] ?? ms[0],
  }]));
  return { frames, animations: { [name]: steps },
    meta: { image, size: { w: columns * width, h: rows * height }, scale: "1" } };
}

/** The frames as a list with their names, whichever of the two forms the file has. */
const listOf = ({ frames }) => (Array.isArray(frames)
  ? frames.map((entry, i) => ({ ...entry, name: entry.filename ?? `frame ${i}` }))
  : Object.entries(frames).map(([name, entry]) => ({ ...entry, name })));

/** The place a frame takes in the sheet; a turned frame lies on its side. */
function placeOf({ frame, rotated }) {
  const { x, y, w, h } = frame ?? {};
  const [wide, high] = rotated ? [h, w] : [w, h];
  return { left: x, top: y, right: x + wide, bottom: y + high };
}
const isInside = ({ left, top, right, bottom }, { width, height }) =>
  [left, top, right, bottom].every(Number.isInteger) && left >= 0 && top >= 0 && right > left
  && bottom > top && right <= width && bottom <= height;
const isSame = (one, two) => Object.keys(one).every((side) => one[side] === two[side]);
const overlap = (one, two) => !isSame(one, two) && one.left < two.right && two.left < one.right
  && one.top < two.bottom && two.top < one.bottom;

function isClear({ left, top, right, bottom }, { width, rgba }) {
  for (let y = top; y < bottom; y += 1) {
    const row = rgba.subarray((y * width + left) * 4, (y * width + right) * 4);
    if (row.some((value, i) => i % 4 === 3 && value)) return false;
  }
  return true;
}

function metaFlaws({ image, size }, picture, file) {
  const flaws = [];
  const name = file.split("/").at(-1);
  if (image !== undefined && image.split(/[\\/]/).at(-1) !== name) {
    flaws.push(`the frame data belongs to ${image}, not to ${name}`);
  }
  if (size && (size.w !== picture.width || size.h !== picture.height)) {
    flaws.push(`the frame data was made for ${size.w}x${size.h}, `
      + `the sheet has ${picture.width}x${picture.height}`);
  }
  return flaws;
}

/** Every animation plays frames that exist, and every frame is played. */
function orderFlaws({ animations, meta }, names) {
  const flaws = (meta?.frameTags ?? []).filter(({ from, to }) =>
    !(from >= 0 && from <= to && to < names.length))
    .map(({ name }) => `animation ${name}: its frames go past the end of the list`);
  if (!animations) return flaws;
  const played = new Set(Object.values(animations).flat());
  for (const [name, steps] of Object.entries(animations)) {
    const lost = steps.filter((step) => !names.includes(step));
    if (lost.length) flaws.push(`animation ${name} plays ${lost[0]}, which is no frame`);
    if (!steps.length) flaws.push(`animation ${name} has no frames`);
  }
  const idle = names.filter((name) => !played.has(name));
  if (idle.length) flaws.push(`no animation plays ${idle.join(", ")}`);
  return flaws;
}

/** Everything that keeps an engine from cutting the right frames out of the sheet. */
export function frameFlaws(data, picture, file) {
  const frames = listOf(data);
  if (!frames.length) return ["the frame data names no frame"];
  const flaws = [...metaFlaws(data.meta ?? {}, picture, file),
    ...orderFlaws(data, frames.map(({ name }) => name))];
  const placed = frames.map((entry) => ({ ...entry, place: placeOf(entry) }));
  const outside = placed.filter(({ place }) => !isInside(place, picture));
  flaws.push(...outside.map(({ name }) => `frame ${name} does not lie inside the sheet`));
  const inside = placed.filter((entry) => !outside.includes(entry));
  flaws.push(...inside.filter(({ place }) => isClear(place, picture))
    .map(({ name }) => `frame ${name} is empty`));
  inside.forEach(({ name, place }, i) => {
    const hit = inside.slice(i + 1).find((other) => overlap(place, other.place));
    if (hit) flaws.push(`frames ${name} and ${hit.name} overlap`);
  });
  const sizeOf = ({ sourceSize, frame }) => {
    const { w, h } = sourceSize ?? frame ?? {};
    return `${w}x${h}`;
  };
  const odd = frames.find((entry) => sizeOf(entry) !== sizeOf(frames[0]));
  if (odd) flaws.push(`frame ${odd.name} has ${sizeOf(odd)}, the first one ${sizeOf(frames[0])}`);
  flaws.push(...frames.filter(({ duration }) => duration !== undefined && !(duration > 0))
    .map(({ name }) => `frame ${name} has no duration above 0`));
  return flaws;
}
