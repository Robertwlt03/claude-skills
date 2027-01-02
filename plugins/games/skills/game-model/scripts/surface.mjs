// Measures what an engine gets to see of a surface: closed and convex hulls, hard edges without a
// UV seam, the gap between UV islands, pixels per unit. Takes parts as read by glb.mjs.
import { boundsOf } from "./glb.mjs";

const SAME_DIRECTION = Math.cos(Math.PI / 180); // normals closer than one degree are one
const SAME_UV = 1e-5;
const RASTER = 1024; // the needed gap is a share of the width, so one grid serves every picture
const GAP = 7; // of 8 cells, width / 128; one cell is the error of the grid
const UNEVEN = 2; // times away from the part's middle value

const minus = (a, b) => a.map((value, i) => value - b[i]);
const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
const length = (a) => Math.hypot(...a);
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
const key = (point) => point.join(" "); // split corners of one point are equal to the last bit

/** Every triangle as corners with place, normal and UV. */
function* facesOf(piece, uvSet = 0) {
  const uvs = piece.uvs[uvSet];
  for (const triangle of piece.triangles) {
    yield triangle.map((i) =>
      ({ point: piece.points[i], normal: piece.normals?.[i], uv: uvs?.[i] }));
  }
}

/** The two triangles at each edge, whatever the order in which they name its ends. */
function edgesOf(faces) {
  const edges = new Map();
  faces.forEach((corners, face) => corners.forEach((corner, i) => {
    const ends = [corner, corners[(i + 1) % 3]].sort((a, b) =>
      (key(a.point) < key(b.point) ? -1 : 1));
    const name = ends.map(({ point }) => key(point)).join(" | ");
    edges.set(name, [...edges.get(name) ?? [], { face, ends }]);
  }));
  return edges;
}

/** What is wrong with a collision part: it must be closed and bulge outward everywhere. */
export function hullFaults(part) {
  const faces = part.pieces.flatMap((piece) => [...facesOf(piece)]);
  if (!faces.length) return ["has no triangles"];
  const faults = [];
  const { low, high, size } = boundsOf(faces.flat().map(({ point }) => point));
  const volume = faces.reduce((sum, corners) => {
    const [a, b, c] = corners.map(({ point }) => minus(point, low));
    return sum + dot(a, cross(b, c)) / 6;
  }, 0);
  if (Math.abs(volume) <= length(size) ** 3 * 1e-6) faults.push("encloses no space");
  const isClosed = [...edgesOf(faces).values()].every((sides) => sides.length === 2);
  if (!isClosed) faults.push("is not closed");
  const points = new Map(faces.flat().map(({ point }) => [key(point), point]));
  const middle = low.map((value, i) => (value + high[i]) / 2);
  const allowed = length(size) * 1e-3;
  const dented = faces.some(([a, b, c]) => {
    const across = cross(minus(b.point, a.point), minus(c.point, a.point));
    const area = length(across);
    if (area < 1e-12) return false;
    const side = dot(across, minus(middle, a.point)) > 0 ? -1 : 1; // either winding is fine
    return [...points.values()].some((point) =>
      side * dot(across, minus(point, a.point)) / area > allowed);
  });
  return dented ? [...faults, "is not convex"] : faults;
}

const sameUv = (a, b) => length(minus(a.uv, b.uv)) < SAME_UV;
const isHard = (a, b) => dot(a.normal, b.normal) < SAME_DIRECTION;

/** Hard edges where the picture runs on without a seam; a baked normal map shows a line there. */
export function hardEdgesWithoutSeam(piece, uvSet) {
  return [...edgesOf([...facesOf(piece, uvSet)]).values()].filter((sides) => {
    if (sides.length !== 2) return false;
    const [one, other] = sides.map(({ ends }) => ends);
    return one.some((end, i) => isHard(end, other[i]))
      && one.every((end, i) => sameUv(end, other[i]));
  }).length;
}

/** Numbers the faces by UV island: neighbors whose shared edge has the same UVs. */
function islandsOf(faces) {
  const parent = faces.map((_, i) => i);
  const root = (i) => {
    let top = i;
    while (parent[top] !== top) top = parent[top] = parent[parent[top]];
    return top;
  };
  for (const sides of edgesOf(faces).values()) {
    for (const { face, ends } of sides.slice(1)) {
      if (ends.every((end, i) => sameUv(end, sides[0].ends[i]))) {
        parent[root(face)] = root(sides[0].face);
      }
    }
  }
  return faces.map((_, i) => root(i));
}

/** Calls `mark` for every cell a UV triangle covers, its outline included. */
function paint(corners, mark) {
  const flat = corners.map(({ uv }) => uv.map((value) => value * RASTER));
  const { low, high } = boundsOf(flat.map((place) => [...place, 0]));
  const [[ax, ay], [bx, by], [cx, cy]] = flat;
  const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  for (let y = Math.max(0, Math.floor(low[1])); y <= Math.min(RASTER - 1, high[1]); y += 1) {
    for (let x = Math.max(0, Math.floor(low[0])); x <= Math.min(RASTER - 1, high[0]); x += 1) {
      const [u, v] = [x + 0.5 - ax, y + 0.5 - ay];
      const b = (u * (cy - ay) - (cx - ax) * v) / area;
      const c = ((bx - ax) * v - u * (by - ay)) / area;
      if (b >= 0 && c >= 0 && b + c <= 1) mark(x, y);
    }
  }
  flat.forEach(([x, y], i) => {
    const [toX, toY] = flat[(i + 1) % 3];
    const steps = Math.ceil(Math.max(Math.abs(toX - x), Math.abs(toY - y), 1));
    for (let step = 0; step <= steps; step += 1) {
      mark(Math.floor(x + (toX - x) * step / steps), Math.floor(y + (toY - y) * step / steps));
    }
  });
}

/** Pairs of UV islands on one picture that lie closer than width / 128, and how many faces lie on
 *  the picture at all. Islands pushed out of the
 *  picture by a whole unit are the usual way to reuse a place, and are left out. */
export function islandGaps(pieces, uvSet) {
  const faces = pieces.flatMap((piece) => [...facesOf(piece, uvSet)]);
  const islands = islandsOf(faces);
  const grid = new Int32Array(RASTER * RASTER).fill(-1);
  const close = new Set();
  let inside = 0;
  const pair = (a, b) => close.add(`${Math.min(a, b)} ${Math.max(a, b)}`);
  const border = [];
  faces.forEach((corners, face) => {
    const middle = [0, 1].map((axis) => corners.reduce((sum, { uv }) => sum + uv[axis], 0) / 3);
    if (middle.some((value) => value < 0 || value > 1)) return;
    inside += 1;
    paint(corners, (x, y) => {
      if (x < 0 || y < 0 || x >= RASTER || y >= RASTER) return;
      const there = grid[y * RASTER + x];
      if (there === -1) grid[y * RASTER + x] = islands[face];
      else if (there !== islands[face]) pair(there, islands[face]);
    });
  });
  const at = (x, y) => (x < 0 || y < 0 || x >= RASTER || y >= RASTER ? -1 : grid[y * RASTER + x]);
  for (let y = 0; y < RASTER; y += 1) {
    for (let x = 0; x < RASTER; x += 1) {
      if (at(x, y) !== -1 && (at(x + 1, y) === -1 || at(x, y + 1) === -1 || at(x - 1, y) === -1
        || at(x, y - 1) === -1)) border.push([x, y]);
    }
  }
  for (const [x, y] of border) {
    for (let dy = 0; dy <= GAP; dy += 1) {
      for (let dx = dy ? -GAP : 1; dx <= GAP; dx += 1) {
        const other = at(x + dx, y + dy);
        if (other !== -1 && other !== at(x, y) && Math.hypot(dx, dy) <= GAP) pair(at(x, y), other);
      }
    }
  }
  return { inside, close: close.size };
}

const areaOf = ([a, b, c]) => length(cross(minus(b.point, a.point), minus(c.point, a.point))) / 2;
const uvAreaOf = ([a, b, c]) => {
  const [[x, y], [u, v]] = [minus(b.uv, a.uv), minus(c.uv, a.uv)];
  return Math.abs(x * v - y * u) / 2;
};

/** Pixels per unit of a textured piece, and the share of its surface far away from that. */
export function densityOf(piece, { size: [width, height], uvSet, scale }) {
  const pixels = width * height * Math.abs(scale[0] * scale[1]);
  const faces = [...facesOf(piece, uvSet)].map((corners) => ({
    area: areaOf(corners), pixels: uvAreaOf(corners) * pixels })).filter(({ area }) => area > 0);
  const area = faces.reduce((sum, face) => sum + face.area, 0);
  const density = Math.sqrt(faces.reduce((sum, face) => sum + face.pixels, 0) / area);
  const odd = faces.filter((face) => {
    const own = Math.sqrt(face.pixels / face.area);
    return own > density * UNEVEN || own < density / UNEVEN;
  });
  return { density, uneven: odd.reduce((sum, face) => sum + face.area, 0) / area };
}
