// Checks a chart palette: lightness band, chroma, separation for color-vision deficiency, separation
// for normal vision, and contrast against the chart surface; or, with --ordinal, an ordered ramp.
//
// Start:  node check-palette.mjs "#1f6feb,#d9480f,..." [--mode light|dark] [--surface #hex]
//         [--pairs adjacent|all] [--ordinal]; or in a page: <script type="module" src="...">
//         with <body data-palette="..."> (data-mode, data-surface, data-pairs, data-ordinal).
// Needs:  Node 18 or later, or a browser. Exit 0 when nothing fails, 1 on a failure, 2 on bad input.
//
// Color math: sRGB to OKLab (Ottosson, 2020); simulated protanopia, deuteranopia and
// tritanopia (Machado, Oliveira and Fernandes, 2009, severity 1.0) on linear RGB; distance is
// Euclidean OKLab x 100.

const LIMITS = {
  band: { light: [0.43, 0.78], dark: [0.48, 0.7] },
  chroma: 0.1,
  cvdTarget: 8,
  cvdFloor: 6,
  normalFloor: 15,
  contrast: 3,
  ordinalStep: 0.06,
  ordinalContrast: 2,
  ordinalHueSpread: 40,
};
const SURFACE = { light: "#ffffff", dark: "#1a1a1a" };
const CVD = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

const HEX = /^#?[0-9a-f]{6}$/i;
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (hex) => [0, 2, 4].map((i) => linear(parseInt(hex.replace("#", "").slice(i, i + 2), 16) / 255));
const apply = (m, [r, g, b]) => m.map(([x, y, z]) => Math.min(1, Math.max(0, x * r + y * g + z * b)));

function oklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function lch(hex) {
  const [L, a, b] = oklab(rgb(hex));
  return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

export function distance(hexA, hexB, kind) {
  const sim = (hex) => oklab(kind ? apply(CVD[kind], rgb(hex)) : rgb(hex));
  const [p, q] = [sim(hexA), sim(hexB)];
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

export function contrast(hexA, hexB) {
  const lum = (hex) => {
    const [r, g, b] = rgb(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(hexA), lum(hexB)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const pairsOf = (n, all) =>
  all ? [...Array(n).keys()].flatMap((i) => [...Array(n).keys()].slice(i + 1).map((j) => [i, j]))
    : [...Array(Math.max(0, n - 1)).keys()].map((i) => [i, i + 1]);

function worst(palette, pairs, kinds) {
  let best = { value: Infinity, pair: null, kind: null };
  for (const [i, j] of pairs) {
    for (const kind of kinds) {
      const value = distance(palette[i], palette[j], kind);
      if (value < best.value) best = { value, pair: [i + 1, j + 1], kind: kind ?? "normal" };
    }
  }
  return best;
}

export function check(palette, { mode = "light", surface = SURFACE[mode], pairs = "adjacent" } = {}) {
  const rows = [];
  const [lo, hi] = LIMITS.band[mode];
  const colors = palette.map(lch);
  const offBand = colors.flatMap((c, i) => (c.L < lo || c.L > hi ? [`${i + 1}: L ${c.L.toFixed(3)}`] : []));
  rows.push(["lightness band", offBand.length ? "FAIL" : "PASS", offBand.join(", ") || `all in ${lo}–${hi}`]);
  const gray = colors.flatMap((c, i) => (c.C < LIMITS.chroma ? [`${i + 1}: C ${c.C.toFixed(3)}`] : []));
  rows.push(["chroma floor", gray.length ? "FAIL" : "PASS", gray.join(", ") || `all at C ${LIMITS.chroma} or more`]);
  const list = pairsOf(palette.length, pairs === "all");
  if (list.length) {
    const cvd = worst(palette, list, ["protan", "deutan"]);
    const tritan = worst(palette, list, ["tritan"]);
    const cvdStatus = cvd.value >= LIMITS.cvdTarget ? "PASS" : cvd.value >= LIMITS.cvdFloor ? "WARN" : "FAIL";
    rows.push(["color-blind separation", cvdStatus,
      `worst ${pairs} ${cvd.pair.join("–")} ΔE ${cvd.value.toFixed(1)} (${cvd.kind}); tritan ${tritan.value.toFixed(1)}`]);
    const normal = worst(palette, list, [undefined]);
    rows.push(["normal-vision floor", normal.value >= LIMITS.normalFloor ? "PASS" : "FAIL",
      `worst ${normal.pair.join("–")} ΔE ${normal.value.toFixed(1)}`]);
  }
  const low = palette.flatMap((h, i) => (contrast(h, surface) < LIMITS.contrast ? [`${i + 1}: ${contrast(h, surface).toFixed(2)}:1`] : []));
  rows.push(["contrast on surface", low.length ? "WARN" : "PASS",
    low.length ? `${low.join(", ")}; needs visible labels or a table view` : `all at ${LIMITS.contrast}:1 or more`]);
  return { rows, ok: rows.every((r) => r[1] !== "FAIL") };
}

export function checkOrdinal(palette, { mode = "light", surface = SURFACE[mode] } = {}) {
  const colors = palette.map(lch);
  const L = colors.map((c) => c.L);
  const up = L.every((v, i) => i === 0 || v >= L[i - 1]);
  const down = L.every((v, i) => i === 0 || v <= L[i - 1]);
  const steps = L.slice(1).map((v, i) => Math.abs(v - L[i]));
  const nearest = palette[mode === "light" ? L.indexOf(Math.max(...L)) : L.indexOf(Math.min(...L))];
  const hues = colors.map((c) => c.h);
  let spread = Math.max(...hues) - Math.min(...hues);
  if (spread > 180) spread = 360 - spread;
  const rows = [
    ["lightness in order", up || down ? "PASS" : "FAIL", L.map((v) => v.toFixed(3)).join(" ")],
    ["step size", steps.every((s) => s >= LIMITS.ordinalStep) ? "PASS" : "FAIL",
      `smallest ΔL ${Math.min(...steps, Infinity).toFixed(3)}, needs ${LIMITS.ordinalStep}`],
    ["lightest end visible", contrast(nearest, surface) >= LIMITS.ordinalContrast ? "PASS" : "FAIL",
      `${contrast(nearest, surface).toFixed(2)}:1 against ${surface}, needs ${LIMITS.ordinalContrast}:1`],
    ["one hue", spread <= LIMITS.ordinalHueSpread ? "PASS" : "FAIL", `hue spread ${spread.toFixed(0)}°`],
  ];
  return { rows, ok: rows.every((r) => r[1] !== "FAIL") };
}

function parse(text) {
  const palette = text.split(",").map((s) => s.trim()).filter(Boolean);
  if (!palette.length || !palette.every((h) => HEX.test(h))) return null;
  return palette.map((h) => (h.startsWith("#") ? h : `#${h}`).toLowerCase());
}

function report({ rows, ok }, title) {
  const lines = [title, ...rows.map(([name, status, detail]) => `  [${status}] ${name.padEnd(24)} ${detail}`)];
  lines.push(ok ? "All checks pass." : "Failed: fix the marked checks.");
  return lines.join("\n");
}

// Real paths, because the folder of the skill may be reached through a link. Node's modules are
// loaded only here, because a browser has none.
async function isStarted() {
  const started = typeof process === "undefined" ? undefined : process.argv?.[1];
  if (!started) return false;
  const { existsSync, realpathSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  return existsSync(started)
    && realpathSync(started) === realpathSync(fileURLToPath(import.meta.url));
}

if (await isStarted()) {
  const args = process.argv.slice(2);
  const flag = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args.splice(i, 2)[1] : undefined;
  };
  const ordinal = args.includes("--ordinal") && args.splice(args.indexOf("--ordinal"), 1);
  const mode = flag("mode") ?? "light";
  const pairs = flag("pairs") ?? "adjacent";
  const surfaceArg = flag("surface");
  const palette = args.length === 1 ? parse(args[0]) : null;
  if (!palette || !["light", "dark"].includes(mode) || !["adjacent", "all"].includes(pairs) ||
      (surfaceArg && !HEX.test(surfaceArg))) {
    console.error('usage: node check-palette.mjs "#hex,#hex,..." [--mode light|dark] [--surface #hex] [--pairs adjacent|all] [--ordinal]');
    process.exit(2);
  }
  const surface = surfaceArg ? (surfaceArg.startsWith("#") ? surfaceArg : `#${surfaceArg}`) : SURFACE[mode];
  const result = ordinal ? checkOrdinal(palette, { mode, surface }) : check(palette, { mode, surface, pairs });
  console.log(report(result, `${ordinal ? "Ordinal ramp" : "Palette"} (${mode}, surface ${surface}): ${palette.length} colors`));
  process.exit(result.ok ? 0 : 1);
} else if (typeof document !== "undefined" && document.body?.dataset.palette) {
  const d = document.body.dataset;
  const palette = parse(d.palette);
  const mode = d.mode ?? "light";
  if (!palette) {
    console.warn("check-palette: data-palette holds no valid #rrggbb list; not checking");
  } else {
    const options = { mode, surface: d.surface ?? SURFACE[mode], pairs: d.pairs ?? "adjacent" };
    const result = "ordinal" in d ? checkOrdinal(palette, options) : check(palette, options);
    console.table(result.rows.map(([check, status, detail]) => ({ check, status, detail })));
    if (!result.ok) console.warn("check-palette: a check failed");
  }
}
