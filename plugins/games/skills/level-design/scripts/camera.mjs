// Checks whether the camera behind the character has room in doors and under ceilings.
//
// Start:  not started alone; reach.mjs check uses it.
// Needs:  the level as reach.mjs has read it. Reads and writes no files.
//
// How:    the arm runs from the pivot (a point at the head) straight back to the camera. When the
//         character walks through the middle of a door, every height of the arm crosses the lintel
//         once. What is too high or too wide pushes the camera toward the pivot.

import { clearance, spots } from "./geometry.mjs";
import { fail, n } from "./level-fields.mjs";

const OPENINGS = new Set(["door", "corridor"]);
const PIVOT = 0.9; // of the body's height, as the eye in "views"
const RADIUS = 0.1; // of the body's width, when the project's value is not given
const ROOF_SHARE = 0.25; // judgment: one beam over a room is no ceiling
const LOW_ROOF = 4; // bodies: higher roofs do not ask for camera values

/** The part of its distance the camera keeps under `height`, in an opening `width` wide. */
export function kept({ height: top, pivot, radius, shoulder }, height, width = Infinity) {
  if (Math.abs(shoulder) + radius > width / 2 || pivot + radius > height) return 0;
  return top + radius <= height ? 1 : (height - radius - pivot) / (top - pivot);
}

function readCamera({ camera, move }) {
  if (camera.distance === undefined) fail('camera needs "distance", 0 for one that is not behind');
  if (camera.distance > 0 && !camera.height) fail('camera needs "height", above the floor');
  const assumed = { pivot: PIVOT * move.bodyHeight, radius: RADIUS * move.bodyWidth };
  return { ...assumed, shoulder: 0, ...camera };
}

// Floors with a ceiling: the lowest height that at least a quarter of the spots have.
function roofed(level) {
  return [...level.nodes.values()].filter((node) => !node.offLimits).flatMap((node) => {
    const heights = spots(node).map((spot) => clearance(level, node, spot, null))
      .filter((height) => height > 0).sort((a, b) => a - b);
    const height = heights[Math.ceil(ROOF_SHARE * heights.length) - 1];
    return Number.isFinite(height) ? [{ where: node.where, height, accept: node.accept }] : [];
  });
}

function judge(level, camera, { where, height, width, accept }) {
  const share = kept(camera, height, width);
  if (share >= level.limits.cameraShare) return [];
  const wide = width ? ` and ${n(2 * (Math.abs(camera.shoulder) + camera.radius))} wide` : "";
  const text = `the camera keeps ${n(share * camera.distance)} of its ${n(camera.distance)} `
    + `distance; it is free at ${n(Math.max(camera.height, camera.pivot) + camera.radius)} high${wide}`;
  return [{ kind: "camera", where, text, accepted: accept?.camera }];
}

/** Findings of kind "camera", reasons why it could not be checked, and notes for the output. */
export function checkCamera(level) {
  const nothing = { findings: [], notRun: [], notes: [] };
  const camera = level.camera ? readCamera(level) : null;
  if (level.flat) return nothing; // seen from the side
  const doors = level.links.filter((link) => OPENINGS.has(link.kind));
  const roofs = roofed(level);
  const low = roofs.filter(({ height }) => height < LOW_ROOF * level.move.bodyHeight);
  const asking = doors.length + low.length;
  if (!camera && !asking) return nothing;
  if (!camera) {
    const text = `camera at ${doors.length} doors and ${low.length} low ceilings: give "camera" `
      + 'with "distance" and "height", or distance 0 when none follows behind';
    return { ...nothing, notRun: [text] };
  }
  if (camera.distance === 0) {
    return { ...nothing, notes: ["Camera: not behind the character, doors need no room for it."] };
  }
  const notes = ["pivot", "radius"].filter((key) => level.camera[key] === undefined)
    .map((key) => `Camera ${key} ASSUMED: ${n(camera[key])}.`);
  return { ...nothing, notes,
    findings: [...doors, ...roofs].flatMap((spot) => judge(level, camera, spot)) };
}
