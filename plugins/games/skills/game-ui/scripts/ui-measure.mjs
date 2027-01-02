#!/usr/bin/env node
// Measures a browser game's interface on every screen size it is made for: opens the page in a
// hidden Chrome, brings it into each state, lists what is drawn, once as it is and once with longer
// text, takes a picture, and lets ui-check.mjs judge all of it.
//
// Start:  node ui-measure.mjs <index.html or address> --devices phone,upright,pc [--hud]
//              [--state "shop=document.querySelector('#open-shop').click()"] [--wait 500]
//              [--out <folder>] [--chrome <path>]
//         Every --state starts on a fresh page and runs its code there. --hud says that the page
//         as it loads shows the HUD and no window. What else ui-check.mjs takes is handed on.
// Needs:  Node 22 or later and Chrome or Edge. It RUNS the page and the code you give it, so use it
//         on your own game only. For a page that is built first, start the project's own server and
//         give its address; a file is served from its folder, to this computer only.
// Writes: dumps.json, a picture per size and state, check-result.json and ui-check.log into
//         ui-measure/ in the current folder, or into --out. The browser's own temporary folder is
//         removed at the end, also after an error and after Ctrl+C.
// Exit:   as ui-check.mjs: 0 nothing found, 1 findings, 2 not run or incomplete.

import { spawn } from "node:child_process";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, normalize, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { clear, exitOf, isStarted, report } from "./result.mjs";
import { SIZES, main as judge } from "./ui-check.mjs";

const PATIENCE = 20_000; // milliseconds for one answer of the browser
const DUMP = fileURLToPath(new URL("ui-dump.js", import.meta.url));
const FOLDERS = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"]].filter(Boolean);
const PROGRAMS = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  ...FOLDERS.map((folder) => join(folder, "Google/Chrome/Application/chrome.exe")),
  ...FOLDERS.map((folder) => join(folder, "Microsoft/Edge/Application/msedge.exe")),
  ...["google-chrome", "chromium", "chromium-browser"].map((name) => `/usr/bin/${name}`),
];
export const findBrowser = (path) =>
  (path ? [path] : PROGRAMS).find((one) => one && existsSync(one));

// The page ----------------------------------------------------------------------------------------

const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".wasm": "application/wasm",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
};

// Scripts that are modules do not load from a file address, so the folder gets a small server.
async function serveFolder(folder) {
  const server = createServer((request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      const body = readFileSync(join(folder, normalize(path)));
      const type = TYPES[extname(path).toLowerCase()] ?? "text/plain";
      response.writeHead(200, { "Content-Type": type }).end(body);
    } catch {
      response.writeHead(404).end(); // not there, or an address that is none, such as 100%.png
    }
  });
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  return server;
}

// The browser -------------------------------------------------------------------------------------

async function connect(address) {
  const socket = new WebSocket(address);
  const waiting = new Map();
  const events = new Set();
  let count = 0;
  await new Promise((open, fail) => {
    socket.onopen = open;
    socket.onerror = () => fail(new Error("the browser does not answer"));
  });
  socket.onmessage = ({ data }) => {
    const { id, error, result, method } = JSON.parse(data);
    if (method) events.add(method);
    waiting.get(id)?.(error ? { error } : { result });
    waiting.delete(id);
  };
  let isLost = false;
  const lost = new Promise((done) => {
    socket.onclose = () => done({ error: { message: "the browser ended" } });
  });
  lost.then(() => (isLost = true));
  const send = async (method, params = {}) => {
    const id = (count += 1);
    const late = sleep(PATIENCE, { error: { message: "no answer in time" } }, { ref: false });
    const answer = new Promise((done) => waiting.set(id, done));
    socket.send(JSON.stringify({ id, method, params }));
    const { error, result } = await Promise.race([answer, lost, late]);
    if (error) throw new Error(`${method}: ${error.message}`);
    return result;
  };
  const happened = async (method) => {
    for (const end = Date.now() + PATIENCE; !events.has(method); await sleep(20)) {
      if (isLost || Date.now() > end) throw new Error("the page did not finish loading");
    }
  };
  const forget = () => events.clear();
  return { send, happened, forget, close: () => socket.close() };
}

async function startBrowser(program) {
  const profile = mkdtempSync(join(tmpdir(), "ui-measure-"));
  const flags = ["--headless", "--remote-debugging-port=0", `--user-data-dir=${profile}`];
  const quiet = ["--no-first-run", "--mute-audio", "--hide-scrollbars", "about:blank"];
  let child;
  // Without waiting, because nothing can be waited for while the process ends.
  const remove = () => {
    child?.kill("SIGKILL");
    removeFolder(profile);
  };
  process.once("exit", remove);
  const stop = async () => {
    child?.kill();
    await Promise.race([hasEnded(child), sleep(5000, null, { ref: false })]);
    remove();
    process.off("exit", remove);
  };
  try {
    child = spawn(program, [...flags, ...quiet], { stdio: "ignore" });
    child.once("error", () => {}); // portOf sees it, because there is no process then
    const port = await portOf(child, join(profile, "DevToolsActivePort"));
    const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const page = await connect(pages.find(({ type }) => type === "page").webSocketDebuggerUrl);
    return { page, stop };
  } catch (problem) {
    await stop();
    throw problem;
  }
}

function removeFolder(folder) {
  try {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch (problem) {
    console.error(`ui-measure could not remove ${folder}: ${problem.message}`);
  }
}

const isRunning = (child) => child?.pid && child.exitCode === null && child.signalCode === null;
const hasEnded = (child) =>
  isRunning(child) ? new Promise((done) => child.once("exit", done)) : Promise.resolve();

async function portOf(child, file) {
  for (const end = Date.now() + PATIENCE; isRunning(child) && Date.now() < end; await sleep(50)) {
    const [port, path] = existsSync(file) ? readFileSync(file, "utf8").split("\n") : [];
    if (path) return port;
  }
  throw new Error("the browser did not start");
}

// Runs code in the page. A failure there is a failure here.
export async function run(page, code) {
  const params = { expression: code, awaitPromise: true, returnByValue: true };
  const { result, exceptionDetails: wrong } = await page.send("Runtime.evaluate", params);
  if (wrong) throw new Error((wrong.exception?.description ?? wrong.text).split("\n")[0]);
  return result.value;
}

// Measuring ---------------------------------------------------------------------------------------

const NOTCH = { left: 59, right: 59, bottom: 21 };

function screensFor(devices) {
  const screens = devices.flatMap((device) => SIZES[device]).map((size) => {
    const [points, view] = size.split(" ");
    const [width, height] = points.split("x").map(Number);
    return { width, height, view, insets: {} };
  });
  const phone = screens.find(({ width, height }) => width === 844 && height === 390);
  return phone ? [...screens, { ...phone, insets: NOTCH, name: ", notch" }] : screens;
}

async function setScreen(page, { width, height, view, insets }) {
  const touch = view === undefined;
  const size = { width, height, deviceScaleFactor: 1, mobile: touch };
  await page.send("Emulation.setDeviceMetricsOverride", size);
  await page.send("Emulation.setTouchEmulationEnabled", { enabled: touch, maxTouchPoints: 5 });
  await page.send("Emulation.setSafeAreaInsetsOverride", { insets });
}

async function measure(page, { address, screen, state, wait, out, dump }) {
  await setScreen(page, screen);
  page.forget();
  const { errorText } = await page.send("Page.navigate", { url: address });
  if (errorText) throw new Error(`${address} does not open: ${errorText}`);
  await page.happened("Page.loadEventFired");
  const status = await run(page, 'performance.getEntriesByType("navigation")[0]?.responseStatus');
  if (status >= 400) throw new Error(`${address} answers with ${status}`);
  await sleep(wait);
  if (state.code) {
    await run(page, state.code).catch((problem) => {
      throw new Error(`state "${state.name}": ${problem.message}`);
    });
    await sleep(wait);
  }
  await run(page, `${dump}; globalThis.uiDump = uiDump; 0`);
  const name = JSON.stringify(`${state.name}${screen.name ?? ""}`);
  const view = screen.view === "tv" ? "tv" : undefined;
  const options = (more) => JSON.stringify({ view, hud: state.hud || undefined, ...more });
  const plain = await run(page, `uiDump(${name}, ${options({})})`);
  const longer = await run(page, `uiDump(${name}, ${options({ stretch: true })})`);
  const { data } = await page.send("Page.captureScreenshot", { format: "png" });
  const file = `${state.name}${screen.name ?? ""} ${screen.width}x${screen.height}.png`;
  writeFileSync(join(out, file.replace(/[^\w .-]+/g, "")), Buffer.from(data, "base64"));
  return [plain, longer];
}

async function measureAll(call) {
  const dump = readFileSync(DUMP, "utf8");
  const server = call.folder ? await serveFolder(call.folder) : null;
  const address = server
    ? `http://127.0.0.1:${server.address().port}/${encodeURIComponent(call.file)}`
    : call.address;
  let browser;
  try {
    browser = await startBrowser(call.program);
    await browser.page.send("Page.enable");
    const dumps = [];
    for (const screen of call.screens) {
      for (const state of call.states) {
        dumps.push(...(await measure(browser.page, { ...call, address, screen, state, dump })));
      }
    }
    return dumps;
  } finally {
    browser?.page.close();
    await browser?.stop();
    server?.close();
  }
}

// The command line --------------------------------------------------------------------------------

const OPTIONS = {
  devices: { type: "string" },
  state: { type: "string", multiple: true, default: [] },
  limit: { type: "string", multiple: true, default: [] },
  hud: { type: "boolean", default: false },
  wait: { type: "string", default: "500" },
  out: { type: "string", default: "ui-measure" },
  chrome: { type: "string" },
};

function stateOf(text) {
  const at = text.indexOf("=");
  if (at < 1) throw new Error('--state needs a name and code: "shop=openShop()"');
  return { name: text.slice(0, at).trim(), code: text.slice(at + 1) };
}

function readCall(args) {
  const { values, positionals } = parseArgs({ args, options: OPTIONS, allowPositionals: true });
  const [target, ...more] = positionals;
  if (!target || more.length > 0) throw new Error("needs one page");
  const devices = (values.devices ?? "").split(",").map((name) => name.trim());
  const strange = devices.find((name) => !Object.hasOwn(SIZES, name));
  if (strange !== undefined) throw new Error(`--devices takes ${Object.keys(SIZES).join(", ")}`);
  const isAddress = /^https?:\/\//.test(target);
  const isFile = statSync(target, { throwIfNoEntry: false })?.isFile();
  if (!isAddress && !isFile) throw new Error(`does not find a file ${target}`);
  const wait = Number(values.wait);
  if (!(wait >= 0)) throw new Error("--wait takes milliseconds");
  return {
    address: isAddress ? target : null,
    folder: isAddress ? null : dirname(resolve(target)),
    file: basename(target),
    screens: screensFor(devices),
    states: [{ name: "start", hud: values.hud }, ...values.state.map(stateOf)],
    wait,
    out: resolve(values.out),
    program: findBrowser(values.chrome),
    handedOn: ["--devices", devices.join(","), ...values.limit.flatMap((one) => ["--limit", one])],
  };
}

// What ends the process from outside, or from a callback that no one waits for, must not look like
// a finding. The browser goes with the process, see startBrowser.
function endWith(stopped) {
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.once(signal, () => process.exit(stopped(`stopped by ${signal}`)));
  }
  process.once("uncaughtException", (problem) =>
    process.exit(stopped(`unexpected error: ${problem?.message ?? problem}`)));
}

async function main(args) {
  let call;
  try {
    call = readCall(args);
  } catch (problem) {
    console.error(`ui-measure ${problem.message}`);
    console.error("Usage: node ui-measure.mjs <page> --devices phone,pc [--state name=code] ...");
    return 2;
  }
  mkdirSync(call.out, { recursive: true });
  clear(call.out, "ui-check");
  const stopped = (why) => {
    report(call.out, "ui-check", { verdict: "NOT RUN", passed: 0, total: 0, notRun: [why] });
    return exitOf("NOT RUN");
  };
  endWith(stopped);
  if (!call.program) return stopped("no Chrome or Edge was found; name it with --chrome <path>");
  const file = join(call.out, "dumps.json");
  try {
    writeFileSync(file, JSON.stringify(await measureAll(call)));
  } catch (problem) {
    return stopped(problem.message);
  }
  return judge([file, ...call.handedOn, "--out", call.out]);
}

if (isStarted(import.meta.url)) {
  process.exitCode = 2; // until main says otherwise
  process.exitCode = await main(process.argv.slice(2)).catch((problem) => {
    console.error(`ui-measure could not finish: ${problem.message}`);
    return 2;
  });
}
