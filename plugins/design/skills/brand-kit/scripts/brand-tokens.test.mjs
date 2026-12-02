// Checks the color math and the build of brand-tokens.mjs on a few typical brand colors.
//
// Start:  node --test scripts/brand-tokens.test.mjs
// Needs:  Node 18 or later.

import assert from "node:assert/strict";
import { test } from "node:test";
import { check, contrast, css, init } from "./brand-tokens.mjs";

test("contrast follows WCAG", () => {
  assert.equal(contrast("#000000", "#ffffff"), 21);
  assert.equal(contrast("#777777", "#777777"), 1);
});

test("the brand color stays unchanged and every pair passes", () => {
  for (const brand of ["#c8742c", "#1a5fb4", "#e11d48", "#facc15", "#111111", "#7c3aed"]) {
    const tokens = init(brand);
    const hexes = Object.values(tokens.color.brand).map((t) => t.$value.hex);
    assert.ok(hexes.includes(brand), `${brand} is in its ramp`);
    assert.deepEqual(check(tokens).filter((r) => !r.ok), [], `${brand} passes`);
    assert.match(css(tokens), /:root\[data-theme="dark"\]/);
  }
});

test("a gray brand gets gray neutrals", () => {
  const { neutral } = init("#111111").color;
  assert.ok(Object.values(neutral).every((t) => t.$value.components[1] < 0.002));
});
