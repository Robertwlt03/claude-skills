// Starts a brand's token file from one color and checks it: ramps in OKLCH, semantic colors for
// light and dark, every pair the roles imply measured against the WCAG contrast ratio, and the
// CSS custom properties written only when every pair passes.
//
// Start:  node brand-tokens.mjs init "#hex" > brand/brand.tokens.json
//         node brand-tokens.mjs build brand/brand.tokens.json   (writes brand/brand.css, and a
//         copy of this script beside it, so the kit can be rebuilt on its own)
// Needs:  Node 18 or later. Exit 0 when every pair passes, 1 when one fails, 2 on bad input.
//
// File format: Design Tokens Format Module 2025.10 (W3C Design Tokens Community Group). Color
// math: sRGB to OKLab and back (Ottosson, 2020); contrast ratio from WCAG 2.2.

import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve as absolute } from "node:path";
import { fileURLToPath } from "node:url";

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const LIGHTNESS = [0.97, 0.93, 0.87, 0.79, 0.7, 0.61, 0.53, 0.45, 0.38, 0.31, 0.25];
const CHROMA_SHARE = [0.12, 0.25, 0.5, 0.75, 0.92, 1, 1, 0.95, 0.85, 0.72, 0.6]; // ends calmer
const SEMANTIC = { // hue in degrees, chroma
  success: [145, 0.15], warning: [70, 0.15], danger: [27, 0.19], info: [250, 0.13],
};
const NEUTRAL_CHROMA = 0.012; // the brand's hue, barely visible, so grays sit with the brand

// Role: [light, dark] as aliases into the ramps; references/color.md explains each role.
const ROLES = {
  surface: ["neutral.50", "neutral.950"],
  "surface-raised": ["neutral.100", "neutral.900"],
  text: ["neutral.900", "neutral.50"],
  "text-muted": ["neutral.700", "neutral.400"],
  line: ["neutral.200", "neutral.800"],
  border: ["neutral.500", "neutral.500"],
  primary: ["brand.600", "brand.400"],
  "primary-hover": ["brand.700", "brand.300"],
  "on-primary": ["neutral.50", "neutral.950"],
  link: ["brand.700", "brand.300"],
  "focus-ring": ["brand.500", "brand.400"],
  ...Object.fromEntries(Object.keys(SEMANTIC).flatMap((name) => [
    [name, [`${name}.700`, `${name}.300`]],
    [`${name}-surface`, [`${name}.50`, `${name}.950`]],
  ])),
};

// Foreground, background, minimum ratio: 4.5 for text, 3 for borders, focus rings and controls.
const TEXT_ON_SURFACES = ["text", "text-muted", "link", ...Object.keys(SEMANTIC)]
  .flatMap((fg) => ["surface", "surface-raised"].map((bg) => [fg, bg, 4.5]));
const PAIRS = [
  ...TEXT_ON_SURFACES,
  ["on-primary", "primary", 4.5],
  ["on-primary", "primary-hover", 4.5],
  ...Object.keys(SEMANTIC).map((name) => [name, `${name}-surface`, 4.5]),
  ["primary", "surface", 3],
  ["border", "surface", 3],
  ["focus-ring", "surface", 3],
];

const HEX = /^#[0-9a-f]{6}$/i;
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

function toOklch(hex) {
  const [r, g, b] = rgb(hex).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(a, bb), ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360];
}

// Linear sRGB channels of an OKLCH color; outside 0..1 means outside sRGB.
function linearRgb([L, C, h]) {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

// Lowers the chroma until the color fits sRGB, keeping lightness and hue.
function oklchToHex([L, C, h]) {
  const fits = (c) => linearRgb([L, c, h]).every((v) => v >= -1e-6 && v <= 1 + 1e-6);
  let [lo, hi] = fits(C) ? [C, C] : [0, C];
  for (let i = 0; i < 30 && lo < hi; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) lo = mid;
    else hi = mid;
  }
  return "#" + linearRgb([L, lo, h])
    .map((v) => Math.round(gamma(Math.min(1, Math.max(0, v))) * 255))
    .map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function contrast(hexA, hexB) {
  const lum = (hex) => {
    const [r, g, b] = rgb(hex).map(linear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(hexA), lum(hexB)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const token = (hex) => {
  const [L, C, h] = toOklch(hex);
  const round = (v, d) => Number(v.toFixed(d));
  const components = [round(L, 4), round(C, 4), round(h, 2)];
  return { $value: { colorSpace: "oklch", components, hex } };
};

// An 11-step ramp of one hue; with a pinned color, the step nearest in lightness is that color.
export function ramp(hue, chroma, pinned) {
  const hexes = STEPS.map((_, i) => oklchToHex([LIGHTNESS[i], chroma * CHROMA_SHARE[i], hue]));
  if (pinned) {
    const [pinnedL] = toOklch(pinned);
    const gaps = LIGHTNESS.map((v) => Math.abs(v - pinnedL));
    hexes[gaps.indexOf(Math.min(...gaps))] = pinned;
  }
  return Object.fromEntries(STEPS.map((step, i) => [String(step), token(hexes[i])]));
}

export function init(brandHex) {
  const [, C, h] = toOklch(brandHex);
  const color = {
    $type: "color",
    brand: ramp(h, Math.max(C, 0.02), brandHex),
    neutral: ramp(h, C < 0.02 ? 0 : NEUTRAL_CHROMA), // a gray brand has no hue to lean toward
  };
  for (const [name, [hue, chroma]] of Object.entries(SEMANTIC)) color[name] = ramp(hue, chroma);
  const theme = (i) => ({
    $type: "color",
    ...Object.fromEntries(
      Object.entries(ROLES).map(([role, refs]) => [role, { $value: `{color.${refs[i]}}` }])),
  });
  return {
    $description: `Brand tokens from ${brandHex}; theme.light and theme.dark hold the roles.`,
    color,
    theme: { light: theme(0), dark: theme(1) },
    font: {
      $type: "fontFamily",
      display: { $value: ["system-ui", "sans-serif"] },
      body: { $value: ["system-ui", "sans-serif"] },
      mono: { $value: ["ui-monospace", "Menlo", "Consolas", "monospace"] },
    },
  };
}

// The token at a dotted path, with aliases followed; throws on a missing token or a loop.
function resolve(tokens, path, seen = []) {
  if (seen.includes(path)) throw new Error(`alias loop: ${[...seen, path].join(" -> ")}`);
  const node = path.split(".").reduce((n, key) => n?.[key], tokens);
  if (node?.$value === undefined) throw new Error(`no token at ${path}`);
  const alias = typeof node.$value === "string" && node.$value.match(/^\{(.+)\}$/);
  return alias ? resolve(tokens, alias[1], [...seen, path]) : node.$value;
}

function hexOf(value, path) {
  if ((value?.alpha ?? 1) < 1) throw new Error(`${path}: a role must be opaque to be checked`);
  if (HEX.test(value?.hex ?? "")) return value.hex.toLowerCase();
  if (value?.colorSpace === "oklch") return oklchToHex(value.components);
  if (value?.colorSpace === "srgb") {
    const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0");
    return "#" + value.components.map(byte).join("");
  }
  throw new Error(`${path}: a color needs a 6-digit hex, or oklch or srgb components`);
}

const roleHex = (tokens, mode, role) => hexOf(resolve(tokens, `theme.${mode}.${role}`), role);

export function check(tokens) {
  const rows = [];
  for (const mode of ["light", "dark"]) {
    for (const [fg, bg, min] of PAIRS) {
      const ratio = contrast(roleHex(tokens, mode, fg), roleHex(tokens, mode, bg));
      rows.push({ mode, fg, bg, ratio: Math.floor(ratio * 100) / 100, min, ok: ratio >= min });
    }
  }
  return rows;
}

const varName = (path) => `--${path.replace(/^theme\.\w+\./, "color-").replaceAll(".", "-")}`;
const family = (name) => (/^[\w-]+$/.test(name) ? name : `"${name}"`);

export function css(tokens) {
  const lines = (group, prefix) => Object.entries(group)
    .filter(([key]) => !key.startsWith("$"))
    .flatMap(([key, node]) => (node.$value === undefined ? lines(node, `${prefix}.${key}`)
      : [[`${prefix}.${key}`, node.$value]]));
  const declare = (entries, indent) =>
    entries.map(([path, value]) => `${indent}${varName(path)}: ${value};`);
  const colors = lines(tokens.color, "color")
    .map(([path, value]) => [path.replace(/^color\./, ""), hexOf(value, path)]);
  const fonts = lines(tokens.font ?? {}, "font")
    .map(([path, value]) => [path, [value].flat().map(family).join(", ")]);
  const roles = (mode) => Object.keys(tokens.theme[mode]).filter((key) => !key.startsWith("$"))
    .map((role) => [`theme.${mode}.${role}`, roleHex(tokens, mode, role)]);
  const dark = (indent) => [...declare(roles("dark"), indent), `${indent}color-scheme: dark;`];
  return [
    "/* Generated by brand-tokens.mjs from brand.tokens.json; change the tokens, not this file. */",
    ":root {",
    ...declare([...colors, ...fonts, ...roles("light")], "  "),
    "  color-scheme: light;",
    "}",
    "@media (prefers-color-scheme: dark) {",
    '  :root:not([data-theme="light"]) {',
    ...dark("    "),
    "  }",
    "}",
    ':root[data-theme="dark"] {',
    ...dark("  "),
    "}",
    "",
  ].join("\n");
}

function main([command, arg]) {
  if (command === "init" && HEX.test(arg ?? "")) {
    console.log(JSON.stringify(init(arg.toLowerCase()), null, 2));
    return 0;
  }
  if (command !== "build" || !arg) {
    console.error('usage: node brand-tokens.mjs init "#rrggbb" | build <brand.tokens.json>');
    return 2;
  }
  let tokens, rows, sheet;
  try {
    tokens = JSON.parse(readFileSync(arg, "utf8"));
    rows = check(tokens);
    sheet = css(tokens);
  } catch (error) {
    console.error(`brand-tokens: ${error.message}`);
    return 2;
  }
  console.log("| Mode | Foreground | Background | Ratio | Needs | Passes |");
  console.log("|---|---|---|---|---|---|");
  for (const r of rows) {
    const ratio = `${r.ratio.toFixed(2)}:1`;
    const passes = r.ok ? "yes" : "NO";
    console.log(`| ${r.mode} | ${r.fg} | ${r.bg} | ${ratio} | ${r.min}:1 | ${passes} |`);
  }
  // line is decoration, with no floor
  const paired = new Set(["line", ...PAIRS.flatMap(([fg, bg]) => [fg, bg])]);
  const unpaired = Object.keys(tokens.theme.light)
    .filter((key) => !key.startsWith("$") && !paired.has(key));
  if (unpaired.length) console.log(`Not checked, no pair names them: ${unpaired.join(", ")}.`);
  const failed = rows.filter((r) => !r.ok).length;
  if (failed) {
    console.log(`${failed} pairs fail: move a role to another step, build again. No CSS written.`);
    return 1;
  }
  const out = join(dirname(arg), "brand.css");
  writeFileSync(out, sheet);
  const self = fileURLToPath(import.meta.url);
  const copy = join(dirname(arg), basename(self));
  if (absolute(copy) !== self) copyFileSync(self, copy);
  console.log(`All ${rows.length} pairs pass. Wrote ${out}.`);
  return 0;
}

if (process.argv[1]?.endsWith("brand-tokens.mjs")) process.exitCode = main(process.argv.slice(2));
