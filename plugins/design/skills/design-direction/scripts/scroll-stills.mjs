// Scrolls a page the way a visitor does and photographs it on the way, because a full-page
// screenshot never fires scroll effects. All stills land on one contact sheet, sheet.png.
//
// Start:  node scroll-stills.mjs index.html stills/ [--size 1440x900] [--steps 8] [--wait 900]
//           [--dark] [--calm] [--no-script] [--block cdn.jsdelivr.net]
//         --calm asks for reduced motion, --no-script switches JavaScript off, --block refuses a
//         host: with each of them, every text and picture must still be there.
// Needs:  Node 22 or later and Google Chrome (or CHROME=/path/to/chrome). The page may load what it
//         links to; the script itself downloads and uploads nothing.
// Prints: script errors, failed files and sideways overflow, or "no problems found".

import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const CHROMES = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
];
const COLUMNS = 4;

export function parse(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      size: { type: "string", default: "1440x900" },
      steps: { type: "string", default: "8" },
      wait: { type: "string", default: "900" },
      dark: { type: "boolean", default: false },
      calm: { type: "boolean", default: false },
      "no-script": { type: "boolean", default: false },
      block: { type: "string", multiple: true, default: [] },
    },
  });
  const [page, out] = positionals;
  const [width, height] = values.size.split("x").map(Number);
  const steps = Number(values.steps);
  if (!page || !out) throw new Error("usage: scroll-stills.mjs <page.html or address> <folder>");
  if (!(width > 0 && height > 0)) throw new Error("--size takes WIDTHxHEIGHT, such as 390x844");
  if (!(Number.isInteger(steps) && steps > 1)) throw new Error("--steps takes 2 or more");
  return { url: /^https?:/.test(page) ? page : pathToFileURL(resolve(page)).href,
    out: resolve(out), width, height, steps, wait: Number(values.wait), dark: values.dark,
    calm: values.calm, script: !values["no-script"], block: values.block };
}

/** Headless Chrome with one tab: send() calls a DevTools method, on() listens to its events. */
async function openTab(folder) {
  const chrome = CHROMES.find((path) => path && existsSync(path));
  if (!chrome) throw new Error("no Chrome found: install it or set CHROME=/path/to/chrome");
  const profile = mkdtempSync(join(folder, ".chrome-"));
  const proc = spawn(chrome, ["--headless", "--remote-debugging-port=0", "--hide-scrollbars",
    "--mute-audio", "--no-first-run",
    `--user-data-dir=${profile}`], { stdio: ["ignore", "ignore", "pipe"] });
  const stopped = () => { proc.kill("SIGKILL"); process.exit(1); };
  process.once("SIGINT", stopped).once("SIGTERM", stopped);
  const address = await new Promise((done, fail) => {
    let log = "";
    proc.stderr.on("data", (chunk) => {
      log += chunk;
      const found = log.match(/(ws:\/\/\S+)\n/);
      if (found) done(found[1]);
    });
    proc.on("error", fail);
    proc.on("exit", () => fail(new Error(`Chrome quit before it was ready:\n${log}`)));
  });
  const socket = new WebSocket(address);
  await once(socket, "open");
  const waiting = new Map();
  const listeners = new Map();
  let last = 0;
  socket.onmessage = ({ data }) => {
    const { id, error, result, method, params } = JSON.parse(data);
    if (!id) return listeners.get(method)?.(params);
    const { done, fail } = waiting.get(id);
    waiting.delete(id);
    return error ? fail(new Error(error.message)) : done(result);
  };
  const call = (method, params, sessionId) => new Promise((done, fail) => {
    waiting.set(++last, { done, fail });
    socket.send(JSON.stringify({ id: last, method, params, sessionId }));
  });
  const { targetId } = await call("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
  return {
    send: (method, params = {}) => call(method, params, sessionId),
    on: (method, listener) => listeners.set(method, listener),
    async close() {
      socket.close();
      const gone = once(proc, "exit");
      proc.kill();
      const force = setTimeout(() => proc.kill("SIGKILL"), 3000); // Chrome can hang while closing
      await gone;
      clearTimeout(force);
      process.off("SIGINT", stopped).off("SIGTERM", stopped);
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

async function open(tab, url) {
  const loaded = new Promise((done, fail) => {
    const limit = setTimeout(() => fail(new Error(`${url}: not loaded within 30 seconds. `
      + "Is a font or script host slow? Then add --block HOST")), 30000);
    tab.on("Page.loadEventFired", () => { clearTimeout(limit); done(); });
  });
  loaded.catch(() => {}); // a failed navigation ends open() before anyone waits for this
  const { errorText } = await tab.send("Page.navigate", { url });
  if (errorText) throw new Error(`${url}: ${errorText}`);
  await loaded;
}

async function ask(tab, expression) {
  const { result } = await tab.send("Runtime.evaluate", { expression, returnByValue: true });
  return result.value;
}

async function photograph(tab, file) {
  const { data } = await tab.send("Page.captureScreenshot", { format: "png" });
  writeFileSync(file, Buffer.from(data, "base64"));
}

function collectProblems(tab) {
  const problems = new Set();
  tab.on("Runtime.exceptionThrown", ({ exceptionDetails: { exception, text } }) => {
    problems.add(`script error: ${(exception?.description ?? text).split("\n")[0]}`);
  });
  const files = new Map();
  tab.on("Network.requestWillBeSent",
    ({ requestId, request }) => files.set(requestId, request.url));
  tab.on("Network.loadingFailed", ({ requestId, errorText, canceled }) => {
    if (!canceled) problems.add(`not loaded: ${files.get(requestId)} (${errorText})`);
  });
  tab.on("Network.responseReceived", ({ response: { status, url } }) => {
    if (status >= 400) problems.add(`not loaded: ${url} (${status})`);
  });
  return problems;
}

async function contactSheet(tab, { out, width, height }, stills) {
  const thumb = Math.min(480, width);
  const rows = Math.ceil(stills.length / COLUMNS);
  const pictures = stills.map(({ name, y }) =>
    `<figure><img src="${name}" alt="" width="${thumb}"><figcaption>${y} px</figcaption></figure>`);
  const sheet = join(out, "sheet.html");
  writeFileSync(sheet, `<style>body{margin:8px;display:grid;gap:8px;background:#888;`
    + `font:14px sans-serif;grid-template-columns:repeat(${COLUMNS},${thumb}px)}figure{margin:0}`
    + `img{display:block}</style>${pictures.join("")}`);
  await tab.send("Emulation.setDeviceMetricsOverride", { width: COLUMNS * (thumb + 8) + 8,
    height: Math.ceil(rows * (thumb * height / width + 28)) + 8, deviceScaleFactor: 1,
    mobile: false });
  await open(tab, pathToFileURL(sheet).href);
  await photograph(tab, join(out, "sheet.png"));
  rmSync(sheet);
}

export async function scrollStills(options) {
  const { url, out, width, height, steps, wait, dark, calm, script, block } = options;
  mkdirSync(out, { recursive: true });
  const tab = await openTab(out);
  try {
    const problems = collectProblems(tab);
    for (const domain of ["Page", "Runtime", "Network"]) await tab.send(`${domain}.enable`);
    await tab.send("Network.setBlockedURLs", { urls: block.map((host) => `*${host}*`) });
    await tab.send("Emulation.setDeviceMetricsOverride",
      { width, height, deviceScaleFactor: 1, mobile: width < 768 });
    await tab.send("Emulation.setEmulatedMedia", { features: [
      { name: "prefers-reduced-motion", value: calm ? "reduce" : "no-preference" },
      { name: "prefers-color-scheme", value: dark ? "dark" : "light" }] });
    if (!script) await tab.send("Emulation.setScriptExecutionDisabled", { value: true });
    await open(tab, url);
    await pause(Math.max(wait, 1500)); // the entrance and late fonts
    const stills = [];
    for (let i = 0; i < steps; i++) {
      // Measured anew each time: pinned scenes and late pictures make the page longer.
      const end = await ask(tab, "document.documentElement.scrollHeight - innerHeight");
      const y = Math.round(end * i / (steps - 1));
      await ask(tab, `scrollTo({ top: ${y}, behavior: "instant" })`);
      await pause(wait);
      const name = `${String(i + 1).padStart(2, "0")}.png`;
      await photograph(tab, join(out, name));
      stills.push({ name, y });
    }
    // Not innerWidth: on an emulated phone it grows with the page and hides the overflow.
    const wide = await ask(tab, "document.documentElement.scrollWidth") - width;
    if (wide > 0) problems.add(`the page is ${wide} px wider than the window`);
    await contactSheet(tab, options, stills);
    return [...problems];
  } finally {
    await tab.close();
  }
}

if (import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    const options = parse(process.argv.slice(2));
    const problems = await scrollStills(options);
    console.log(problems.length ? problems.join("\n") : "no problems found");
    console.log(`look at ${join(options.out, "sheet.png")}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
  process.exit(); // the closed DevTools socket can keep Node waiting
}
