// Drives an installed Chrome or Edge without a window: real keys, real fingers, pictures, and a
// clock that only moves when told to. page-check.mjs uses it.
//
// Start:  not by itself; import openChrome from it.
// Needs:  Node 22 or later and Chrome or Edge, no packages. The browser gets its own empty profile
//         in the system's temp folder, removed at the end, and no connection to the internet.

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

const PATIENCE = 15000; // ms for one answer of the browser
const LONGEST_CODE = 5000; // ms the page's code may run at a stretch
const ENDLESS = "the page stopped answering: an endless loop?";
const INSTALLED = {
  darwin: ["Google Chrome", "Microsoft Edge", "Chromium"]
    .map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`),
  win32: ["ProgramFiles", "ProgramFiles(x86)", "LocalAppData"].map((name) => process.env[name])
    .filter(Boolean).flatMap((folder) => [join(folder, "Google/Chrome/Application/chrome.exe"),
      join(folder, "Microsoft/Edge/Application/msedge.exe")]),
  linux: ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser",
    "microsoft-edge"].map((name) => `/usr/bin/${name}`),
};
const QUIET = ["--headless", "--remote-debugging-port=0", "--mute-audio", "--no-first-run",
  "--no-default-browser-check", "--disable-extensions", "--disable-sync",
  "--disable-background-networking", "--disable-component-update", "--use-mock-keychain",
  "--host-resolver-rules=MAP * ~NOTFOUND", "--force-device-scale-factor=1"];
const KEY_NUMBERS = { Backspace: 8, Tab: 9, Enter: 13, ShiftLeft: 16, ControlLeft: 17, Escape: 27,
  Space: 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };

/** Something wrong with the game, not with this script. `kind` is the name of the check. */
export class Finding extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

export const findChrome = (given) => [given, process.env.CHROME,
  ...(INSTALLED[process.platform] ?? [])].find((path) => path && existsSync(path));

/** What a key code such as "KeyA" or "Space" sends, or null for one this script does not know. */
export function keyEvent(code) {
  const sign = /^(?:Key([A-Z])|Digit(\d))$/.exec(code);
  const number = sign ? (sign[1] ?? sign[2]).charCodeAt(0) : KEY_NUMBERS[code];
  if (!number) return null;
  const named = code === "Space" ? " " : code.replace(/^(Shift|Control)Left$/, "$1");
  const key = sign ? (sign[1] ?? sign[2]).toLowerCase() : named;
  return { code, key, windowsVirtualKeyCode: number, ...(key.length === 1 && { text: key }) };
}

// Waits until the browser has written the address it listens on.
function addressOf(chrome) {
  return new Promise((done, fail) => {
    let said = "";
    setTimeout(() => fail(new Error("the browser did not start in time")), PATIENCE).unref();
    chrome.stderr.on("data", (part) => {
      said += part;
      const [, address] = /listening on (ws:\S+)/.exec(said) ?? [];
      if (address) done(address);
    });
    chrome.once("error", fail);
    chrome.once("exit", () => fail(new Error(`the browser quit at the start: ${said.trim()}`)));
  });
}

// One line to the browser for all tabs. `listen` gets what a tab reports by itself.
async function connect(address) {
  const socket = new WebSocket(address);
  const open = new Map();
  const ears = new Map();
  let last = 0;
  await new Promise((done, fail) => {
    socket.addEventListener("open", done);
    socket.addEventListener("error", () => fail(new Error("no connection to the browser")));
  });
  socket.addEventListener("message", ({ data }) => {
    const { id, method, params, result, error, sessionId } = JSON.parse(data);
    if (method) ears.get(sessionId)?.(method, params);
    open.get(id)?.(error, result);
  });
  const send = (method, params = {}, sessionId = undefined) => new Promise((done, fail) => {
    const id = last += 1;
    const settle = (error, result) => {
      clearTimeout(late);
      open.delete(id);
      if (error) fail(error instanceof Error ? error : new Error(`${method}: ${error.message}`));
      else done(result);
    };
    const late = setTimeout(settle, PATIENCE,
      new Finding("page-error", ENDLESS));
    open.set(id, settle);
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return { send, listen: (sessionId, ear) => ears.set(sessionId, ear), end: () => socket.close() };
}

export async function openChrome(program) {
  const profile = mkdtempSync(join(tmpdir(), "page-check-"));
  const chrome = spawn(program, [...QUIET, `--user-data-dir=${profile}`, "about:blank"],
    { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
  process.once("exit", () => chrome.kill());
  const gone = new Promise((done) => { chrome.once("exit", done).once("error", done); });
  const close = async () => {
    const late = setTimeout(() => chrome.kill(), 3000);
    await gone;
    clearTimeout(late);
    // Windows holds on to the profile for a moment after the end.
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };
  try {
    const line = await connect(await addressOf(chrome));
    const { product } = await line.send("Browser.getVersion");
    return {
      version: product,
      tab: (options) => openTab(line, options),
      async close() {
        await line.send("Browser.close").catch(() => chrome.kill());
        line.end();
        await close();
      },
    };
  } catch (error) {
    chrome.kill();
    await close();
    throw error;
  }
}

/** A tab of a visitor who was never here. `before` is code that runs ahead of the page's own. */
async function openTab(line, { width, height, phone = false, before = "" }) {
  const { browserContextId } = await line.send("Target.createBrowserContext");
  const { targetId } = await line.send("Target.createTarget",
    { url: "about:blank", browserContextId });
  const { sessionId } = await line.send("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => line.send(method, params, sessionId);
  const problems = []; // { kind, text } for everything the page complained about
  const complain = (kind, text) => problems.push({ kind, text: text.split("\n")[0] });
  const heard = {
    "Runtime.exceptionThrown": ({ exceptionDetails: { exception, text, lineNumber } }) =>
      complain("page-error", `line ${lineNumber + 1}: ${exception?.description ?? text}`),
    "Runtime.consoleAPICalled": ({ type, args }) => type === "error"
      && complain("page-error", `console: ${args.map((a) => a.value ?? a.description).join(" ")}`),
    "Log.entryAdded": ({ entry: { level, text, url = "" } }) => level === "error"
      && complain(/^(?:https?|wss?):/.test(url) ? "network" : "page-error", `${text} ${url}`),
    "Page.javascriptDialogOpening": () =>
      send("Page.handleJavaScriptDialog", { accept: true }).catch(() => {}),
  };
  line.listen(sessionId, (method, params) => heard[method]?.(params));
  for (const domain of ["Runtime", "Log", "Page"]) await send(`${domain}.enable`);
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await send("Emulation.setDeviceMetricsOverride",
    { width, height, deviceScaleFactor: 1, mobile: phone });
  await send("Emulation.setTouchEmulationEnabled", { enabled: phone, maxTouchPoints: 5 });
  if (before) await send("Page.addScriptToEvaluateOnNewDocument", { source: before });

  return {
    problems,
    async run(expression) {
      const { result, exceptionDetails: thrown } = await send("Runtime.evaluate",
        { expression, awaitPromise: true, returnByValue: true, timeout: LONGEST_CODE })
        .catch((error) => { // what Chrome answers when it had to stop the code
          throw /Internal error/.test(error.message) ? new Finding("page-error", ENDLESS) : error;
        });
      if (!thrown) return result.value;
      const [reason] = (thrown.exception?.description ?? thrown.text).split("\n");
      throw new Finding("page-error", reason);
    },
    go: (url) => send("Page.navigate", { url }),
    key: (code, isDown) => {
      const { text, ...event } = keyEvent(code);
      return send("Input.dispatchKeyEvent",
        { ...event, type: isDown ? "keyDown" : "keyUp", ...(isDown && text && { text }) });
    },
    /** `points` are all fingers that are down now, in shares of the window. */
    fingers: (type, points) => send("Input.dispatchTouchEvent", { type,
      touchPoints: points.map(({ id, x, y }) => ({ id, x: x * width, y: y * height })) }),
    async picture(box = { x: 0, y: 0, width, height }) {
      const { data } = await send("Page.captureScreenshot",
        { format: "png", clip: { ...box, scale: 1 } });
      return data;
    },
    close: () => line.send("Target.disposeBrowserContext", { browserContextId }),
  };
}
