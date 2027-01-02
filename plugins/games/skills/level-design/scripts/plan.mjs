// Draws a level file as a picture, from above and from the side, with every open finding marked.
//
// Start:  node plan.mjs <level.json> --out <plan.svg> [--built <built.json>]
// Needs:  Node 22 or later. Reads only the files named, writes only the SVG, and replaces an SVG
//         only when this script has drawn it. Exit 0 drawn and clean, 1 drawn with open findings,
//         2 nothing drawn, or drawn with points nobody could check. Any browser opens it.

import { existsSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { corners } from "./geometry.mjs";
import { fail, n } from "./level-fields.mjs";
import { ENGINES } from "./movement.mjs";
import { checkFile } from "./reach.mjs";
import { readFlags } from "./result.mjs";

const MARK = "<!-- drawn by plan.mjs -->";
const [WIDTH, MARGIN, TALLEST] = [1000, 50, 620]; // pixels
const LINE = 16;
const LETTERS = 130; // characters per line in the list
const EXIT = { PASS: 0, FAIL: 1, "NOT RUN": 2 };
const MANY = 40; // with more nodes, only those that matter carry their name
const STYLE = `text{font:12px sans-serif;fill:#16130f}.head{font-weight:bold;font-size:14px}
.node{fill:#dfe3e8;stroke:#4a5058}.block{fill:#8d949e;stroke:#4a5058}
.start{fill:#bfe3c6}.goal{fill:#ffe08a}.closed{fill:url(#closed)}
.link{stroke:#4a5058;stroke-width:1.5}.route{stroke:#1c62b9;stroke-width:3}
.view{stroke:#6d5aa8;stroke-dasharray:2 4}.place{fill:#6d5aa8}
.broken{stroke:#b3261e;stroke-width:3;stroke-dasharray:7 4}.badge{fill:#b3261e}
.number{fill:#fff;font-weight:bold;text-anchor:middle}`;

const SIGNS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
// Control characters are not allowed in XML at all.
const safe = (text) => String(text).replace(/[\u0000-\u001f]/g, " ")
  .replace(/[&<>"]/g, (sign) => SIGNS[sign]);

// ---- Which shape a finding belongs to

function placeOf(level, where) {
  const plain = where.replace(" (way back)", "");
  const [first, second] = plain.split(" ");
  const [, list, index] = /^(nodes|links|views|blocks)\[(\d+)]/.exec(first) ?? [];
  if (list === "links") return { link: level.links[index] };
  if (list === "nodes") return { box: [...level.nodes.values()][index] };
  if (list === "views") return { view: Number(index) };
  if (first === "goal") return { box: level.nodes.get(level.goal) };
  const name = plain.slice(first.length + 1);
  const block = level.blocks.find(({ id }, i) => (id ?? `block${i}`) === name);
  return first === "built" && second ? { box: level.nodes.get(name) ?? block } : {};
}

// ---- From the level's units to pixels

function frame(level) {
  const shapes = [...level.nodes.values(), ...level.blocks];
  const points = [...shapes.flatMap(corners), ...level.places.map(({ at }) => [at[0], at[2]])];
  const heights = [...shapes.flatMap(({ at, size }) => [at[1], at[1] - size[1]]),
    ...level.places.map(({ at }) => at[1])];
  const range = (list) => list.reduce(([low, high], v) => [Math.min(low, v), Math.max(high, v)],
    [Infinity, -Infinity]);
  const sides = [range(points.map(([x]) => x)), range(points.map(([, z]) => z))];
  const long = (k) => sides[k][1] - sides[k][0];
  const across = level.flat || long(0) >= long(1) ? 0 : 1; // the longer side lies across the page
  const up = range(heights);
  const scale = Math.min((WIDTH - 2 * MARGIN) / long(across), TALLEST / long(1 - across),
    TALLEST / (up[1] - up[0]));
  const top = 2 * MARGIN;
  const between = level.flat ? 0 : long(1 - across) * scale + 2 * MARGIN;
  const left = (v) => MARGIN + (v - sides[across][0]) * scale;
  const down = (v) => top + (v - sides[1 - across][0]) * scale;
  return { across, scale, top, sideTop: top + between,
    bottom: top + between + (up[1] - up[0]) * scale,
    above: (point) => [left(point[across]), down(point[1 - across])],
    aside: (point, height) => [left(point[across]), top + between + (up[1] - height) * scale],
    data: { across: across ? "z" : "x", scale, left: MARGIN, top, side: top + between,
      fromAcross: sides[across][0], fromDown: sides[1 - across][0], fromUp: up[1] } };
}

const list = (points) => points.map((p) => p.map((v) => v.toFixed(2)).join(",")).join(" ");
const flatAt = ({ at }) => [at[0], at[2]];

function drawBox(level, look, view, box) {
  const shape = corners(box);
  const isNode = level.nodes.get(box.id) === box;
  const kind = isNode ? "node" : "block";
  const role = [[level.start, "start"], [level.goal, "goal"]]
    .filter(([id]) => isNode && id === box.id)
    .map(([, name]) => name);
  const classes = [kind, ...role, ...(box.offLimits ? ["closed"] : [])].join(" ");
  const across = shape.map((point) => view(point, box.at[1])[0]);
  const [left, right] = [Math.min(...across), Math.max(...across)];
  const high = look.aside([0, 0], box.at[1])[1];
  const low = look.aside([0, 0], box.at[1] - box.size[1])[1];
  const outline = view === look.above ? shape.map((point) => view(point))
    : [[left, high], [right, high], [right, low], [left, low]];
  const name = safe(box.id ?? box.where);
  const title = `${name}, top at ${n(box.at[1])}${box.offLimits ? ", off limits" : ""}`;
  return `<polygon class="${classes}" data-${kind}="${name}" points="${list(outline)}">`
    + `<title>${title}</title></polygon>`;
}

function drawLine(classes, name, from, to) {
  const [[x1, y1], [x2, y2]] = [from, to].map((p) => p.map((v) => v.toFixed(2)));
  return `<line class="${classes}" data-${name} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
}

function label([x, y], text, classes = "") {
  const look = classes && ` class="${classes}"`;
  return `<text${look} x="${x.toFixed(2)}" y="${y.toFixed(2)}">${safe(text)}</text>`;
}

function badge([x, y], number) {
  const place = `cx="${x.toFixed(2)}" cy="${y.toFixed(2)}"`;
  return `<circle class="badge" data-finding="${number}" ${place} r="10"/>`
    + label([x, y + 4], number, "number");
}

// Names under their nodes, each moved down until it covers no other one.
function names(pairs) {
  const taken = [];
  const hits = (x, y, text) => taken.some((other) => Math.abs(other.y - y) < 12
    && x < other.x + 7 * other.text.length && other.x < x + 7 * text.length);
  return pairs.map(([text, [nodeX, nodeY]]) => {
    const x = nodeX + 4;
    let y = nodeY + 14;
    while (hits(x, y, text)) y += 13;
    taken.push({ x, y, text });
    return label([x, y], text);
  });
}

// One of the two pictures. `marks` are the findings with the shape each of them belongs to.
function panel(level, look, view, { marks, route, views }) {
  const middle = (box) => view(flatAt(box), box.at[1]);
  const center = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const broken = new Set(marks.map(({ place }) => place.link).filter(Boolean));
  const walked = new Set(route.map(({ link }) => link));
  const lines = level.links.map((link) => {
    const classes = ["link", walked.has(link) && "route", broken.has(link) && "broken"];
    return drawLine(classes.filter(Boolean).join(" "), `link="${safe(link.where)}"`,
      middle(link.from), middle(link.to));
  });
  const ends = views.map(({ from, look: to }) => [level.nodes.get(from), level.nodes.get(to)]);
  const sights = ends.map(([from, to], i) =>
    drawLine("view", `view="${i}"`, middle(from), middle(to)));
  const marked = new Set(marks.map(({ place }) => place.box));
  const named = [...level.nodes.values()].filter((node) => level.nodes.size <= MANY
    || [level.start, level.goal].includes(node.id) || marked.has(node));
  const counts = new Map(); // several findings on one shape stand side by side
  const badges = marks.map(({ place, number }) => {
    const { link, box } = place;
    const pair = link ? [link.from, link.to] : ends[place.view];
    const [x, y] = pair ? center(...pair.map(middle)) : middle(box);
    const shape = link ?? box ?? ends[place.view];
    const before = counts.get(shape) ?? 0;
    counts.set(shape, before + 1);
    return badge([x + 22 * before, y - 14], number);
  });
  const places = level.places.map(({ what, at }) => {
    const [x, y] = view([at[0], at[2]], at[1]);
    return `<circle class="place" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="4">`
      + `<title>${safe(what)}</title></circle>`;
  });
  // Low things first, so that what lies above them covers them as it does in the level.
  const boxes = [...level.nodes.values(), ...level.blocks].sort((a, b) => a.at[1] - b.at[1]);
  return [...boxes.map((box) => drawBox(level, look, view, box)), ...sights, ...lines, ...places,
    ...names(named.map((node) => [`${node.id} ${n(node.at[1])}`, middle(node)])), ...badges];
}

function wrap(text) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    if (`${lines[last]} ${word}`.length > LETTERS) lines.push(`    ${word}`);
    else lines[last] += lines[last] ? ` ${word}` : word;
  }
  return lines;
}

/** The SVG for a checked level, and how many of its findings have a place in the picture. */
export function draw(file, { raw, result, open }) {
  const { level, route, notRun } = result;
  const look = frame(level);
  const all = open.map((finding, i) => ({ finding, number: i + 1,
    place: placeOf(level, finding.where) }));
  const marks = all.filter(({ place }) => Object.values(place).some((part) => part !== undefined));
  const parts = { marks, route, views: raw.views ?? [] };
  const [right, down] = ENGINES[level.engine].zUp ? ["x", "y"] : ["x", "z"];
  const [across, other] = look.across ? [down, right] : [right, down];
  const state = open.length ? `${open.length} open findings` : "no open finding";
  const above = level.flat ? [] : [label([MARGIN, look.top - 12],
    `From above: ${across} to the right, ${other} down`, "head"),
  ...panel(level, look, look.above, parts)];
  const rows = [...all.flatMap(({ finding: { kind, where, text }, number }) =>
    wrap(`${number}  ${kind.toUpperCase()}  ${where}: ${text}`)),
  ...notRun.flatMap((reason) => wrap(`NOT RUN  ${reason}`)),
  "Blue: fastest route. Red, dashed: broken or doubtful link. Hatched: off limits. "
    + "Dotted: view. Number after a name: height of its top."];
  const bar = 10 ** Math.floor(Math.log10(200 / look.scale)); // a round length under 200 pixels
  const foot = look.bottom + MARGIN;
  const height = foot + 3 * LINE + rows.length * LINE;
  const data = Object.entries(look.data)
    .map(([key, value]) => `data-${key.toLowerCase()}="${value}"`);
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" `
    + `viewBox="0 0 ${WIDTH} ${height.toFixed(0)}" role="img" aria-label="Plan of ${safe(file)}, ${state}" ${data.join(" ")}>`, MARK,
  `<style>${STYLE}</style>`,
  '<defs><pattern id="closed" width="8" height="8" patternUnits="userSpaceOnUse">'
    + '<path d="M0 8L8 0" stroke="#b3261e"/></pattern></defs>',
  `<rect width="${WIDTH}" height="${height.toFixed(0)}" fill="#fff"/>`,
  label([MARGIN, 30], `${file}: ${state}`, "head"), ...above,
  label([MARGIN, look.sideTop - 12], `From the side: ${across} to the right`, "head"),
  ...panel(level, look, look.aside, parts),
  drawLine("link", 'bar="1"', [MARGIN, foot], [MARGIN + bar * look.scale, foot]),
  label([MARGIN, foot + LINE], `${bar} units`),
  ...rows.map((row, i) => label([MARGIN, foot + (3 + i) * LINE], row)), "</svg>"];
  return { svg: `${svg.join("\n")}\n`, marked: marks.length };
}

// ---- The command

function readArguments([file, ...rest]) {
  const flags = readFlags(rest);
  return file && !file.startsWith("--") && flags?.out ? { file, ...flags } : null;
}

function makeRoom(out) { // an old picture must not look like the result of a failed run
  if (!existsSync(out)) return;
  if (!readFileSync(out, "utf8").includes(MARK)) fail(`${out} was not drawn by this script: kept`);
  rmSync(out);
}

function main(given) {
  const options = readArguments(given);
  if (!options) {
    console.error("usage: node plan.mjs <level.json> --out <plan.svg> [--built <built.json>]");
    return 2;
  }
  const { file, built, out } = options;
  try {
    makeRoom(out);
    const checked = checkFile(file, built);
    const { svg, marked } = draw(file.split(/[\\/]/).pop(), checked);
    writeFileSync(out, svg);
    const { open, result: { notRun } } = checked;
    const verdict = open.length ? "FAIL" : notRun.length ? "NOT RUN" : "PASS";
    console.log(`${verdict}  level plan, drawn with ${open.length} open findings, ${marked} of `
      + `them marked, ${notRun.length} points not checked\npicture: ${out}`);
    return EXIT[verdict];
  } catch (error) {
    console.log(`NOT RUN  level plan, no picture: ${error.message}`);
    return 2;
  }
}

const started = process.argv[1];
if (started && existsSync(started)
  && realpathSync(started) === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2));
}
