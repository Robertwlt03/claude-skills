// Renders the slides of a carousel page to one PNG per slide and one PDF, with headless Chrome.
//
// Start:  node render.mjs <slides.html> <width> <height> [<out-folder>]
//         (width and height match the slide size in the page's CSS and its @page rule;
//         out-folder defaults to the page's folder; CHROME=<path> picks the browser)
// Needs:  Node 18 or later, and Google Chrome, Chromium or Microsoft Edge.
//         The page holds one <section class="slide" id="s1"> ... id="sN"> per slide, shows only the
//         slide named in the address (#s3) on screen, and sets @page to the slide size for print,
//         as references/layout.md does. Exit 0 when every file was written, 1 when one was not or
//         no browser was found, 2 on bad input.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const BROWSERS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
];
const COMMANDS = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];

function findBrowser() {
  if (process.env.CHROME) return existsSync(process.env.CHROME) ? process.env.CHROME : null;
  const path = BROWSERS.find((p) => existsSync(p));
  if (path) return path;
  for (const command of COMMANDS) {
    try {
      return execFileSync("which", [command], { encoding: "utf8" }).trim();
    } catch {
      // not installed under this name
    }
  }
  return null;
}

const [page, width, height, out] = process.argv.slice(2);
if (!page || !(Number(width) > 0) || !(Number(height) > 0)) {
  console.error("Usage: node render.mjs <slides.html> <width> <height> [<out-folder>]");
  process.exit(2);
}
const browser = findBrowser();
if (!browser) {
  console.error("No Chrome, Chromium or Edge found; set CHROME=<path to the browser>.");
  process.exit(1);
}
const html = readFileSync(page, "utf8");
const slide = /<section\b[^>]*\bid=["'](s\d+)["']/g;
const ids = [...new Set([...html.matchAll(slide)].map((m) => m[1]))];
if (!ids.length) {
  console.error(`No slides in ${page}: each needs id="s1", id="s2" and so on.`);
  process.exit(2);
}
const folder = resolve(out ?? dirname(page));
mkdirSync(folder, { recursive: true });
const url = pathToFileURL(resolve(page)).href;
// --virtual-time-budget lets web fonts and images finish loading before the shot. A profile of its
// own in TMPDIR, because sandboxes often block the folder Chrome would pick for itself.
const profile = mkdtempSync(join(tmpdir(), "carousel-chrome-"));
const headless = ["--headless", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=5000",
  `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check"];

function run(args, file) {
  rmSync(file, { force: true }); // an old file must not pass for a new one
  try {
    execFileSync(browser, [...headless, ...args], { stdio: ["ignore", "ignore", "pipe"] });
  } catch (error) {
    console.error(error.message); // the check below reports the file as missing
  }
}

// ponytail: one browser start per slide, about 1 s each; a DevTools session if 35 slides get slow.
const written = [];
for (const [index, id] of ids.entries()) {
  const file = join(folder, `slide-${String(index + 1).padStart(2, "0")}.png`);
  run(["--force-device-scale-factor=1", `--window-size=${width},${height}`,
    `--screenshot=${file}`, `${url}#${id}`], file);
  written.push(file);
}
const pdf = join(folder, "carousel.pdf");
run(["--no-pdf-header-footer", `--print-to-pdf=${pdf}`, url], pdf);
written.push(pdf);

rmSync(profile, { recursive: true, force: true });
const missing = written.filter((file) => !existsSync(file));
for (const file of written) console.log(existsSync(file) ? `wrote ${file}` : `MISSING ${file}`);
if (missing.length) {
  console.error("The browser did not write every file; see 'When the browser cannot run' in "
    + "references/layout.md.");
}
process.exit(missing.length ? 1 : 0);
