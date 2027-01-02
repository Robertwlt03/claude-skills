// Judges the picture of a layer: size, grid, empty rims, first picture, clean edges.
//
// Start:  imported by effect-check.mjs, not started itself
// Needs:  Node 22.2 or newer, no packages

const RIM = 1 / 32; // empty part of a cell on each side: 8 pixels of 256
const SEEN = 8; // alpha from which a pixel counts
const ROBLOX_SHEET = 1024;

const isPower = (value) => value > 0 && (value & (value - 1)) === 0;

function* cellPixels({ width, pixels }, cell, frame, grid) {
  const [left, top] = [(frame % grid) * cell, Math.floor(frame / grid) * cell];
  for (let y = 0; y < cell; y += 1) {
    for (let x = 0; x < cell; x += 1) {
      yield { x, y, at: ((top + y) * width + left + x) * 4, pixels };
    }
  }
}

export function sheetProblems(picture, grid) {
  const { width, height } = picture;
  const problems = [];
  if (!isPower(width) || !isPower(height)) {
    problems.push(`${width} x ${height}: take sides such as 256, 512 or 1024`);
  }
  if (grid > 1 && (width !== height || width % grid !== 0)) {
    return [...problems, `${width} x ${height} cannot be cut into ${grid} x ${grid} equal squares`];
  }
  if (grid > 1 && width !== ROBLOX_SHEET) {
    problems.push(`a sheet of ${width}: Roblox may not play one that is not ${ROBLOX_SHEET} wide`);
  }
  const cell = width / grid;
  const rim = Math.max(1, Math.round(cell * RIM));
  const filled = [];
  const bleeding = [];
  const dark = [];
  for (let frame = 0; frame < grid * grid; frame += 1) {
    let [seen, touches, fringe] = [0, false, 0];
    for (const { x, y, at, pixels } of cellPixels(picture, cell, frame, grid)) {
      const alpha = pixels[at + 3];
      if (alpha >= SEEN) seen += 1;
      if (alpha > 0 && Math.min(x, y, cell - 1 - x, cell - 1 - y) < rim) touches = true;
      if (alpha === 0 && Math.max(pixels[at], pixels[at + 1], pixels[at + 2]) < 64) fringe += 1;
    }
    filled.push(seen / cell ** 2);
    if (touches) bleeding.push(frame + 1);
    if (fringe > 0) dark.push(frame + 1);
  }
  if (bleeding.length > 0) {
    problems.push(`no empty rim of ${rim} pixels in picture ${bleeding.slice(0, 4).join(", ")}: `
      + "neighbors or edges show when it is drawn small");
  }
  if (dark.length > 0) {
    problems.push("the invisible pixels are dark, which draws a dark line around the shape; "
      + "make them white");
  }
  const most = Math.max(...filled);
  if (filled[0] < most * 0.15 || most === 0) {
    problems.push("the first picture is nearly empty; it must read alone, because Roblox turns "
      + "flipbooks off when memory is short");
  }
  const gap = filled.slice(0, -1).findIndex((share, index) =>
    share === 0 && filled.slice(index + 1).some((later) => later > 0));
  if (gap > 0) problems.push(`picture ${gap + 1} is empty in the middle of the sheet`);
  return problems;
}
