// Puts the positions and sizes measured in an engine into the plan, so that reach.mjs checks the
// level that was built and not the one that was meant.
//
// Start:  not started alone; reach.mjs check <level.json> --built <built.json> uses it.
// Needs:  the file the readers in scripts/engines/ write (references/engines.md): `boxes` with
//         id, at, size, yaw and tilted, plus `unread` names and `movement` where known.

const KNOWN = new Set(["engine", "boxes", "unread", "movement", "note"]);
const fail = (message) => { throw new Error(`the built file: ${message}`); };
const numbers = (list) => Array.isArray(list) && list.length >= 2 && list.every(Number.isFinite);

// The name a box has in the plan and in the engine. Builders use the same rule.
const pieceName = (raw, i, isBlock) => raw.id ?? (isBlock ? `block${i}` : undefined);

const turned = (a = 0, b = 0) => Math.abs((((a - b) % 360) + 540) % 360 - 180);

function differs(plan, box, tolerance) {
  const far = (a, b) => a.some((v, i) => Math.abs(v - (b[i] ?? v)) > tolerance);
  return far(plan.at, box.at) || far(plan.size, box.size) || turned(plan.yaw, box.yaw) > 0.5;
}

function readBoxes(built, engine) {
  if (typeof built !== "object" || built === null) fail("must be an object");
  for (const key of Object.keys(built)) if (!KNOWN.has(key)) fail(`unknown entry "${key}"`);
  if (built.engine !== engine) fail(`is for ${built.engine}, the plan for ${engine}`);
  if (!Array.isArray(built.boxes)) fail(`needs "boxes"`);
  for (const [i, box] of built.boxes.entries()) {
    const good = typeof box?.id === "string" && numbers(box.at) && numbers(box.size);
    if (!good) fail(`boxes[${i}] needs id, at and size`);
  }
  return built.boxes;
}

function mergeMovement(plan = {}, measured) {
  if (!measured) return { movement: plan, notes: ["movement not measured, taken from the plan"] };
  const kept = { ...plan };
  if (measured.jumpSpeed !== undefined) delete kept.jumpHeight;
  if (measured.jumpHeight !== undefined) delete kept.jumpSpeed;
  const notes = Object.entries(measured).filter(([key, value]) => key !== "source"
    && plan[key] !== undefined && Math.abs(Math.abs(plan[key]) - Math.abs(value)) > 0.01)
    .map(([key, value]) => `movement ${key}: planned ${plan[key]}, built ${value}`);
  return { movement: { ...kept, ...measured }, notes };
}

/** Returns the plan with measured values, findings about the pieces, notes, and their number. */
export function applyBuilt(plan, built, tolerance) {
  const boxes = readBoxes(built, plan.engine);
  const { movement, notes } = mergeMovement(plan.movement, built.movement);
  const findings = [];
  const seen = new Set();
  const measure = (raw, i, isBlock) => {
    const id = pieceName(raw, i, isBlock);
    if (seen.has(id)) fail(`two pieces of the plan are called ${id}`);
    seen.add(id);
    const found = boxes.filter((box) => box.id === id);
    const add = (kind, text) => findings.push({ kind, where: `built ${id}`, text });
    if (!found.length) add("missing", "planned, but not in the built level");
    if (found.length > 1) add("twice", `${found.length} pieces with this name`);
    if (found.some((box) => box.tilted)) add("tilted", "leans, the plan has it upright");
    const box = found[0];
    if (!box || !differs(raw, box, tolerance)) return raw;
    notes.push(`moved ${id}: planned at ${raw.at} size ${raw.size}, `
      + `built at ${box.at} size ${box.size}`);
    return { ...raw, at: box.at, size: box.size, yaw: box.yaw ?? 0 };
  };
  const nodes = (plan.nodes ?? []).map((raw, i) => measure(raw, i, false));
  const blocks = (plan.blocks ?? []).map((raw, i) => measure(raw, i, true));
  const extra = boxes.filter((box) => !seen.has(box.id));
  for (const { id, at, size, yaw = 0, tilted } of extra) {
    if (!tilted) blocks.push({ id, at, size, yaw });
    if (tilted) notes.unshift(`NOT CHECKED, leaning piece outside the plan: ${id}`);
    else notes.push(`extra ${id}: not in the plan, counted as a block`);
  }
  // The output is cut after 18 lines, so what was not checked comes before what merely moved.
  if (built.unread?.length) notes.unshift(`NOT MEASURED: ${built.unread.join(", ")}`);
  return { level: { ...plan, movement, nodes, blocks }, findings, notes, pieces: seen.size };
}
