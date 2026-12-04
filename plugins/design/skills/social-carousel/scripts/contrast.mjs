// Prints the WCAG 2.2 contrast ratio of text colors on background colors.
//
// Start:  node contrast.mjs <text>/<background> [<text>/<background> ...]
//         colors as #rgb or #rrggbb, e.g. node contrast.mjs "#ffffff/#1d3557" "#e63946/#f1faee"
// Needs:  Node 18 or later. Exit 0 when every pair reaches 4.5:1, 1 when one does not,
//         2 on bad input.

const MIN = 4.5; // WCAG AA for normal text; large text needs 3, but slides shrink on a phone

function luminance(hex) {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits;
  if (!/^[0-9a-f]{6}$/i.test(full)) throw new Error(`not a color: ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const pairs = process.argv.slice(2);
if (!pairs.length) {
  console.error("Usage: node contrast.mjs <text>/<background> [...]");
  process.exit(2);
}
let failed = false;
try {
  for (const pair of pairs) {
    const [text, background] = pair.split("/");
    const [hi, lo] = [luminance(text), luminance(background ?? "")].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    failed ||= ratio < MIN;
    const verdict = ratio >= MIN ? "ok  " : "FAIL";
    console.log(`${verdict} ${ratio.toFixed(2)}:1  ${text} on ${background}`);
  }
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
process.exit(failed ? 1 : 0);
