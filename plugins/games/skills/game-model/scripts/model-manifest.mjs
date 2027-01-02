// Writes down what an exported model holds, checks it, and compares it with what an engine made
// of it. Runs without Blender and without an engine.
//
// Start:  node model-manifest.mjs write <model.glb|.gltf> --engine roblox|unity|unreal|godot|web
//           [--manifest <file>] [--collision <n>] [--vertices <n>] [--density <pixels per unit>]
//           [--baked] [--report <folder>] [--replace]
//         node model-manifest.mjs compare <name.manifest.json> <engine.json> [--report <folder>]
// Needs:  Node 22 or later, no packages, no network. Files beside it: glb.mjs, surface.mjs,
//         report.mjs. Format of engine.json: references/after-import.md.
//         --baked  the model has its own unwrapped picture with a baked normal map
// Writes: <name>.manifest.json beside the model, never over an old one without --replace;
//         check-result.json and check.log into --report (default: checks/model/<name>).
//         Exit 0 clean, 1 findings, 2 not run or incomplete.
import { existsSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";

import { boundsOf, pointsOf, readModel } from "./glb.mjs";
import { clearResult, Findings, parseArguments, readJson, report, startIf } from "./report.mjs";
import { densityOf, hardEdgesWithoutSeam, hullFaults, islandGaps } from "./surface.mjs";

const TOOL = "model-manifest";
const ENGINES = { // which names are collision, and whether _LOD0, _LOD1 ... mean something
  roblox: {}, web: { levels: true }, unity: { levels: true },
  unreal: { levels: true, collision: /^(?:UBX|UCP|USP|UCX)_(.+)$/ },
  godot: { collision: /^(.+?)[-_$](?:convcolonly|colonly)$/i, own: /[-_$](?:conv)?col$/i },
};
const LEVEL = /^(.+)_LOD(\d+)$/;
const SIZE_ERROR = 0.01;
const LEVEL_ERROR = 0.05; // for each level, because a later one is seen from further away
const DENSITY_ERROR = 0.25; // starting value
const UNEVEN_SHARE = 0.1; // of the surface; starting value
const CLIP_ERROR = 0.05; // seconds
const SWATCHES = 64; // pixels; a picture this low is a palette and has no density
const PER_METER = { m: 1, cm: 100 };

const round = (value) => Math.round(value * 1e4) / 1e4 || 0; // no minus zero
const sum = (values) => values.reduce((total, value) => total + value, 0);
const trianglesOf = (part) => sum(part.pieces.map(({ triangles }) => triangles.length));
/** Pieces that share one list of points, one per material, count it once. */
const verticesOf = (part) => sum([...new Map(part.pieces.map(({ positions, points }) =>
  [positions, points.length])).values()]);

/** Sorts the parts into what players see, collision, and detail levels above 0. */
function sortParts(parts, { collision, levels }) {
  const sorted = { seen: [], hulls: [], levels: [] };
  for (const part of parts) {
    const hull = collision?.exec(part.name);
    const level = levels && LEVEL.exec(part.name);
    if (hull) sorted.hulls.push({ part, target: hull[1] });
    else if (level && Number(level[2]) > 0) {
      sorted.levels.push({ part, target: level[1], level: Number(level[2]) });
    } else sorted.seen.push(part);
  }
  const names = new Set(sorted.seen.map(({ name }) => name));
  for (const hull of sorted.hulls) { // the number at the end belongs to the hull, or to the part
    if (!names.has(hull.target)) hull.target = hull.target.replace(/_\d+$/, "");
  }
  return sorted;
}

function checkHulls({ seen, hulls }, engine, own, wanted) {
  const names = new Set(seen.map(({ name }) => name));
  const { low, high, size } = boundsOf(seen.flatMap(pointsOf));
  const slack = Math.hypot(...size) * SIZE_ERROR;
  const findings = hulls.flatMap(({ part, target }) => {
    const box = boundsOf(pointsOf(part));
    const faults = hullFaults(part);
    if (engine === "unreal" && !names.has(target)) {
      faults.push(`belongs to no visible part called ${target}`);
    }
    if (box.low.some((value, i) => value < low[i] - slack || box.high[i] > high[i] + slack)) {
      faults.push("reaches out of the visible model");
    }
    return faults.map((fault) => `${part.name} ${fault}`);
  });
  const count = hulls.length + own.length;
  if (wanted !== undefined && count !== wanted) {
    findings.push(`${count} collision parts, wanted ${wanted}`);
  }
  if (engine === "unreal" && hulls.length && seen.length > 1) {
    findings.push(`${seen.length} visible parts; Unreal takes custom collision only for the first `
      + "one in a file");
  }
  return findings;
}

function checkLevels({ seen, levels }) {
  return [...new Set(levels.map(({ target }) => target))].flatMap((target) => {
    const first = seen.find(({ name }) => name === `${target}_LOD0`);
    if (!first) return [`${target}_LOD0 is missing`];
    const chain = levels.filter((one) => one.target === target).sort((a, b) => a.level - b.level);
    const full = boundsOf(pointsOf(first)).size;
    let before = trianglesOf(first);
    return chain.flatMap(({ part, level }, i) => {
      const now = trianglesOf(part);
      const findings = level === i + 1 ? [] : [`${target}_LOD${i + 1} is missing`];
      if (now >= before) {
        findings.push(`${part.name} has ${now} triangles, the one before ${before}`);
      }
      const size = boundsOf(pointsOf(part)).size;
      if (size.some((value, axis) => Math.abs(value - full[axis])
        > LEVEL_ERROR * level * Math.max(...full))) {
        findings.push(`${part.name} has another size than ${first.name}`);
      }
      before = now;
      return findings;
    });
  });
}

const texturedPieces = (seen, materials, slot) => seen.flatMap(({ name, pieces }) =>
  pieces.map((piece) => ({ name, piece, texture: materials[piece.material]?.[slot] }))
    .filter(({ texture }) => texture));

function checkDensity(seen, materials, wanted, found) {
  const pieces = texturedPieces(seen, materials, "color");
  const measurable = pieces.filter(({ texture, piece }) => texture.size
    && Math.min(...texture.size) > SWATCHES && piece.uvs[texture.uvSet]);
  if (measurable.length < pieces.length || !pieces.length) {
    found.notRun.push(`density: ${pieces.length - measurable.length} of ${pieces.length} textured `
      + "pieces have only a palette, no UVs, or a picture that is neither PNG nor JPEG");
  }
  const measured = measurable.map(({ name, piece, texture }) =>
    ({ name, ...densityOf(piece, texture) }));
  if (!measured.length) return [];
  found.check("density", measured.flatMap(({ name, density, uneven }) => [
    ...(!(Math.abs(density / wanted - 1) <= DENSITY_ERROR) // a part without area has none
      ? [`${name} has ${density.toFixed(0)} pixels per unit, wanted ${wanted}`] : []),
    ...(uneven > UNEVEN_SHARE ? [`${name}: ${(uneven * 100).toFixed(0)} % of the surface is more `
      + "than twice as fine or coarse as the rest"] : []),
  ]));
  return measured.map(({ name, density }) => ({ name, pixelsPerUnit: round(density) }));
}

function checkBaked(seen, materials, found) {
  const pieces = texturedPieces(seen, materials, "normal");
  const usable = pieces.filter(({ piece, texture }) => piece.normals && piece.uvs[texture.uvSet]);
  if (!usable.length || usable.length < pieces.length) {
    found.notRun.push("baked: no normal map, or a part with one has no normals or UVs");
    return;
  }
  found.check("hard edges", usable.flatMap(({ name, piece, texture }) => {
    const count = hardEdgesWithoutSeam(piece, texture.uvSet);
    return count ? [`${name} has ${count} hard edges without a UV seam`] : [];
  }));
  const once = new Map(usable.map((one) => // copies of one mesh share their place on purpose
    [`${one.piece.positions} ${one.piece.material}`, one])).values();
  const sheets = Map.groupBy(once, ({ piece }) => piece.material);
  found.check("padding", [...sheets].flatMap(([material, used]) => {
    const { inside, close } = islandGaps(used.map(({ piece }) => piece), used[0].texture.uvSet);
    if (!inside) return [`${materials[material].name}: no UV island lies on the picture`];
    return close ? [`${materials[material].name}: ${close} pairs of UV islands overlap or lie `
      + "closer than a 128th of the picture's width"] : [];
  }));
}

function describe(model, sorted, engine, own) {
  const { seen, hulls, levels } = sorted;
  const { low, size } = boundsOf(seen.flatMap(pointsOf));
  const used = new Set(seen.flatMap(({ pieces }) => pieces.map(({ material }) => material)));
  const totals = (parts) => ({ triangles: sum(parts.map(trianglesOf)),
    vertices: sum(parts.map(verticesOf)) });
  const numbers = [...new Set(levels.map(({ level }) => level))].sort((a, b) => a - b);
  return {
    format: 1, engine, unit: engine === "roblox" ? "stud" : "m", up: "Y", front: "+Z",
    size: size.map(round), low: low.map(round), origin: [0, 0, 0], ...totals(seen),
    materials: [...used].map((number) => model.materials[number]?.name ?? "none").sort(),
    uvSets: Math.max(0, ...seen.flatMap(({ pieces }) => pieces.map(({ uvs }) => uvs.length))),
    parts: seen.map((part) => ({ name: part.name, ...totals([part]),
      ...(part.extras ? { properties: part.extras } : {}) })),
    collision: [...hulls.map(({ part, target }) => ({ name: part.name, for: target,
      triangles: trianglesOf(part) })), ...own.map(({ name }) => ({ name, for: name }))],
    detailLevels: numbers.map((number) => ({ level: number,
      ...totals(levels.filter(({ level }) => level === number).map(({ part }) => part)) })),
    bones: model.bones, rootBones: model.rootBones, clips: model.clips,
  };
}

/** Checks an exported model. Returns its manifest and what was found. */
export function inspect(file, { engine, collision, vertices, density, baked }) {
  const model = readModel(file);
  const sorted = sortParts(model.parts, ENGINES[engine]);
  const { seen, levels } = sorted;
  if (!seen.some(trianglesOf)) throw new Error(`${file} shows nothing: no visible triangles`);
  const found = new Findings();
  const own = seen.filter(({ name }) => ENGINES[engine].own?.test(name));
  const manifest = describe(model, sorted, engine, own);
  found.check("parts", seen.filter((part) => !trianglesOf(part)).map(({ name }) =>
    `${name} has no triangles`));
  if (manifest.collision.length || collision !== undefined) {
    found.check("collision", checkHulls(sorted, engine, own, collision));
  } else found.notes.push("collision: no part of its own; say what the engine shall use");
  if (levels.length) found.check("detail levels", checkLevels(sorted));
  if (vertices === undefined) found.notes.push("vertices: no --vertices given");
  else {
    found.check("vertices", manifest.vertices > vertices
      ? [`${manifest.vertices} after export, the budget is ${vertices}`] : []);
  }
  if (density === undefined) found.notes.push("density: no --density given");
  else manifest.density = checkDensity(seen, model.materials, density, found);
  if (baked) checkBaked(seen, model.materials, found);
  else found.notes.push("hard edges and padding: only for baked pictures, with --baked");
  if (manifest.rootBones.length > 1) {
    found.check("root bone", [`${manifest.rootBones.join(", ")}: give the rig one root`]);
  }
  found.notes.unshift(`${manifest.triangles} triangles became ${manifest.vertices} vertices`);
  return { manifest: { ...manifest, checks: found.verdict }, found };
}

const differs = (now, should, largest) =>
  Math.abs(now - should) > SIZE_ERROR * largest;
const isNumbers = (value, count) => Array.isArray(value) && value.length === count
  && value.every(Number.isFinite);

function unitFactor(manifest, engine) {
  const factor = manifest.unit === engine.unit ? 1
    : PER_METER[engine.unit] / PER_METER[manifest.unit];
  if (!Number.isFinite(factor)) {
    throw new Error(`cannot turn ${manifest.unit} into "${engine.unit}"; unit is m, cm or stud`);
  }
  if (!["Y", "Z"].includes(engine.up)) throw new Error('"up" in the engine\'s file is Y or Z');
  return factor;
}

/** The engine's box along the manifest's axes: right, up, front. */
const turned = ([x, y, z], up) => (up === "Z" ? [x, z, y] : [x, y, z]);

function compareSize(manifest, engine) {
  const factor = unitFactor(manifest, engine);
  const should = manifest.size.map((value) => value * factor);
  const now = turned(engine.size, engine.up);
  const largest = Math.max(...should);
  const wrong = [0, 1, 2].filter((axis) => differs(now[axis], should[axis], largest));
  if (!wrong.length) return [];
  const ratios = now.map((value, axis) => value / should[axis]);
  const same = ratios.every((ratio) => Math.abs(ratio / ratios[0] - 1) < SIZE_ERROR);
  if (same) return [`${round(ratios[0])} times as large as exported, a wrong unit`];
  if (!differs(now[0], should[2], largest) && !differs(now[2], should[0], largest)
    && !wrong.includes(1)) return ["turned by a quarter around the upright axis"];
  return wrong.map((axis) => `${["width", "height", "depth"][axis]} ${round(now[axis])} `
    + `${engine.unit}, exported ${round(should[axis])}`);
}

function compareCount(name, now, should) {
  return now === should ? [] : [`${now} ${name}, exported ${should}`];
}

function compareClips(now, should) {
  const lengths = new Map(now.map(({ name, seconds }) => [name, seconds]));
  return should.flatMap(({ name, seconds }) => {
    if (!lengths.has(name)) return [`clip ${name} is missing`];
    return Math.abs(lengths.get(name) - seconds) <= CLIP_ERROR ? []
      : [`clip ${name} lasts ${lengths.get(name)} s, exported ${round(seconds)} s`];
  });
}

/** What can be compared: the field in the engine's file, its form, and the comparison. */
const COMPARED = {
  size: [(v) => isNumbers(v, 3), compareSize],
  bottom: [Number.isFinite, (manifest, engine) => {
    const should = manifest.low[1] * unitFactor(manifest, engine);
    const largest = Math.max(...manifest.size) * unitFactor(manifest, engine);
    return differs(engine.bottom, should, largest)
      ? [`lowest point at ${round(engine.bottom)}, exported ${round(should)}, origin moved`] : [];
  }],
  scale: [(v) => isNumbers(v, 3), (_, { scale }) =>
    (scale.every((value) => Math.abs(value - 1) < 1e-3) ? []
      : [`the root is scaled by ${scale.map(round).join(", ")}`])],
  triangles: [Number.isInteger, (manifest, engine) =>
    compareCount("triangles", engine.triangles, manifest.triangles)],
  materials: [Number.isInteger, (manifest, engine) =>
    compareCount("materials", engine.materials, manifest.materials.length)],
  collision: [Number.isInteger, (manifest, engine) => (manifest.collision.length
    ? compareCount("collision parts", engine.collision, manifest.collision.length) : [])],
  detailLevels: [Number.isInteger, (manifest, engine) => {
    if (manifest.detailLevels.length) {
      return compareCount("detail levels", engine.detailLevels, manifest.detailLevels.length + 1);
    }
    return engine.detailLevels < 1 ? ["no detail level at all"] : []; // engines make their own
  }],
  bones: [Number.isInteger, (manifest, engine) =>
    compareCount("bones", engine.bones, manifest.bones.length)],
  clips: [Array.isArray, (manifest, engine) => compareClips(engine.clips, manifest.clips)],
};

/** Compares a manifest with what was read back in the engine. A field not given is not run. */
export function compare(manifest, engine) {
  if (manifest.format !== 1) throw new Error("this is no model manifest of format 1");
  const found = new Findings();
  for (const [name, [isUsable, differences]] of Object.entries(COMPARED)) {
    const empty = Array.isArray(manifest[name]) && !manifest[name].length;
    if (isUsable(engine[name])) found.check(name, differences(manifest, engine));
    else if (engine[name] !== undefined) {
      throw new Error(`"${name}" in the engine's file is unusable`);
    } else if (!empty) found.notRun.push(`${name}: not in the engine's file`);
  }
  if (manifest.checks !== "PASS") {
    found.notes.push(`the exported file itself ended with ${manifest.checks}`);
  }
  return found;
}

function countOf(flags, name) {
  if (flags[name] === undefined) return undefined;
  const value = Number(flags[name]);
  if (!Number.isInteger(value) || value < 0) throw new Error(`--${name} takes a whole number`);
  return value;
}

function write([file], flags) {
  if (!file || !Object.hasOwn(ENGINES, flags.engine ?? "")) {
    throw new Error(`usage: write <model.glb> --engine ${Object.keys(ENGINES).join("|")}`);
  }
  const name = basename(file, extname(file));
  const folder = flags.report ?? join("checks", "model", name);
  clearResult(folder);
  const target = flags.manifest ?? join(dirname(file), `${name}.manifest.json`);
  if (existsSync(target) && !flags.replace) {
    throw new Error(`${target} exists already. Choose another with --manifest, or give --replace`);
  }
  const density = flags.density === undefined ? undefined : Number(flags.density);
  if (density !== undefined && !(density > 0)) throw new Error("--density takes a number above 0");
  const { manifest, found } = inspect(file, { engine: flags.engine, density, baked: flags.baked,
    collision: countOf(flags, "collision"), vertices: countOf(flags, "vertices") });
  writeFileSync(target, `${JSON.stringify({ name, ...manifest }, null, 2)}\n`);
  found.notes.unshift(`manifest: ${target}`);
  return report({ what: `exported model ${name}`, tool: TOOL, file, engine: flags.engine, found },
    folder);
}

function compareFiles([file, engineFile], flags) {
  if (!file || !engineFile) throw new Error("usage: compare <name.manifest.json> <engine.json>");
  const name = basename(file, ".manifest.json");
  const folder = flags.report ?? join("checks", "model", `${name}-imported`);
  clearResult(folder);
  const engine = readJson(engineFile);
  return report({ what: `imported model ${name}`, tool: TOOL, file: engineFile,
    engine: engine.engine, engineVersion: engine.engineVersion,
    found: compare(readJson(file), engine) }, folder);
}

function main(args) {
  const { values: [command, ...files], flags } = parseArguments(args, { plain: ["baked", "replace"],
    withValue: ["engine", "manifest", "collision", "vertices", "density", "report"] });
  if (command === "write") return write(files, flags);
  if (command === "compare") return compareFiles(files, flags);
  throw new Error("usage: node model-manifest.mjs write|compare ...");
}

startIf(import.meta.url, "model", main);
