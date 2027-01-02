// The geometry of boxes seen from above and from the side: edges, gaps, free height, sight lines.
// A box has `at`, the middle of its top surface as x, up, z, and `size` and `yaw`.
//
// Start:  not started alone; reach.mjs, leaks.mjs, camera.mjs and plan.mjs import it.
// Needs:  nothing. Reads and writes no files.

const CLOSE = 1e-6;

export function corners({ at, size, yaw }) {
  const turn = (yaw * Math.PI) / 180;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sz]) => {
    const [x, z] = [(sx * size[0]) / 2, (sz * size[2]) / 2];
    return [at[0] + x * Math.cos(turn) + z * Math.sin(turn),
      at[2] - x * Math.sin(turn) + z * Math.cos(turn)];
  });
}

export const edges = (shape) => shape.map((a, i) => [a, shape[(i + 1) % shape.length]]);

function apart(shapeA, shapeB) { // is there an edge direction that separates the two shapes?
  return [...edges(shapeA), ...edges(shapeB)].some(([a, b]) => {
    const along = ([x, z]) => x * (b[1] - a[1]) - z * (b[0] - a[0]);
    const [one, two] = [shapeA.map(along), shapeB.map(along)];
    return Math.max(...one) < Math.min(...two) || Math.max(...two) < Math.min(...one);
  });
}

export function onEdge([x, z], [[ax, az], [bx, bz]]) { // the point of the edge that is nearest
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return [ax + t * dx, az + t * dz];
}

function toEdge(point, edge) {
  const [x, z] = onEdge(point, edge);
  return Math.hypot(point[0] - x, point[1] - z);
}

export function gapBetween(a, b) {
  const [one, two] = [corners(a), corners(b)];
  if (!apart(one, two)) return 0;
  const from = (points, shape) => points.flatMap((p) => edges(shape).map((e) => toEdge(p, e)));
  return Math.min(...from(one, two), ...from(two, one));
}

export function isOver(point, shape, margin) { // inside the shape, or closer to it than `margin`
  const sides = edges(shape).map(([a, b]) => (b[0] - a[0]) * (point[1] - a[1])
    - (b[1] - a[1]) * (point[0] - a[0]));
  if (sides.every((side) => side > CLOSE) || sides.every((side) => side < -CLOSE)) return true;
  return margin > 0 && edges(shape).some((edge) => toEdge(point, edge) < margin);
}

// Spots on a node to stand on: a grid that includes the rim, 9 by 9.
export function spots(node) {
  const [a, b, , d] = corners(node);
  const share = Array.from({ length: 9 }, (_, i) => i / 8);
  return share.flatMap((u) => share.map((v) => [0, 1]
    .map((k) => a[k] + u * (b[k] - a[k]) + v * (d[k] - a[k]))));
}

// Clear height over a spot on `node`; 0 when something stands right there. A ceiling counts half a
// body further out, because the head is wider than the spot; the target itself does not. The spot
// is moved a hair inward, so that a rim shared with a neighbor is free and one under a roof is not.
export function clearance({ move, blocks, nodes }, node, spot, target) {
  const [x, , z] = node.at;
  const inside = [spot[0] + (x - spot[0]) * 1e-3, spot[1] + (z - spot[1]) * 1e-3];
  let clear = Infinity;
  for (const box of [...blocks, ...nodes.values()]) {
    const above = box.at[1] - node.at[1]; // how far its top is above the spot
    if (box === node || box.through || above <= move.step + 0.01) continue;
    const under = Math.max(0, above - box.size[1]);
    const margin = box === target || under < move.bodyHeight ? 0 : move.bodyWidth / 2;
    if (isOver(inside, corners(box), margin)) clear = Math.min(clear, under);
  }
  return clear < move.bodyHeight ? 0 : clear;
}

// Where the line from `eye` to `target` runs through a box, as shares of the line, or null. Slab
// test in the box's own axes; with the axes 0 and 2 it looks at the plan from above only.
export function crossing(eye, target, { at, size, yaw }, axes) {
  const turn = (-yaw * Math.PI) / 180;
  const local = ([x, y, z]) => {
    const [dx, dz] = [x - at[0], z - at[2]];
    return [dx * Math.cos(turn) + dz * Math.sin(turn), y - (at[1] - size[1] / 2),
      -dx * Math.sin(turn) + dz * Math.cos(turn)];
  };
  const [p, q] = [local(eye), local(target)];
  let [enter, leave] = [0, 1];
  for (const axis of axes) {
    const step = q[axis] - p[axis];
    const half = size[axis] / 2;
    if (step === 0 && Math.abs(p[axis]) >= half) return null;
    if (step === 0) continue;
    const [t1, t2] = [(-half - p[axis]) / step, (half - p[axis]) / step].sort((a, b) => a - b);
    enter = Math.max(enter, t1);
    leave = Math.min(leave, t2);
  }
  return enter < leave ? [enter, leave] : null;
}
