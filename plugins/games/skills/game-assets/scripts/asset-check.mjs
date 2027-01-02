// Measures the pictures (PNG) and sounds (WAV) of a game against its style sheet: size, palette,
// pixel size, outline, lightness against the ground, silhouettes, tile seams, peak, clipping,
// loudness, silence, loop seam. It measures. It does not see beauty and hears nothing.
//
// Start:  node asset-check.mjs <style.json> [--measure] [--ffmpeg <program>] [--out <folder>]
// Needs:  Node 22 or later, no packages, no network. Format: references/style-sheet.md.
//         --measure  prints the values of the approved files, to take limits from
//         --ffmpeg   an installed ffmpeg that reads OGG, MP3, JPG, WebP and others for the check
// Writes: check-result.json and check.log into --out (default: checks/assets where you start it).
//         Exit 0 clean, 1 findings, 2 not run or incomplete.
import { clearResult, parseArguments, report, startIf } from "./shared.mjs";
import { inspect, loadStyle } from "./style.mjs";

function printMeasures({ entries }) {
  const approved = entries.filter((entry) => entry.approved);
  for (const { file, values } of approved) {
    console.log(`${file}  ${Object.entries(values).map(([name, value]) =>
      `${name}=${value}`).join("  ")}`);
  }
  if (!approved.length) throw new Error('no measurable file under "approved" in style.json');
  console.log(`${approved.length} approved file(s) measured, nothing judged`);
}

function main(args) {
  const { values, flags } = parseArguments(args,
    { withValue: ["out", "ffmpeg"], plain: ["measure"] });
  if (values.length !== 1) {
    throw new Error("usage: node asset-check.mjs <style.json> [--measure]"
      + " [--ffmpeg <program>] [--out <folder>]");
  }
  const out = flags.out?.[0] ?? "checks/assets";
  if (!flags.measure) clearResult(out);
  const result = inspect(loadStyle(values[0]), null, flags.ffmpeg?.[0]);
  if (flags.measure) {
    printMeasures(result);
    return 0;
  }
  const { entries, failures, notRun, notes } = result;
  return report({ what: "pictures and sounds", tool: "asset-check", total: entries.length,
    passed: entries.filter(({ wrong }) => !wrong.length).length, failures, notRun, notes }, out);
}

startIf(import.meta.url, "pictures and sounds", main);
