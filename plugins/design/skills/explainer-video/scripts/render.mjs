// Renders an animated HTML page into an MP4, or into a few still frames to check by eye. The page
// defines window.duration (seconds) and window.seek(seconds), which shows the frame at that time;
// this script steps through time frame by frame, so the video never drops or rushes a frame.
//
// Start:  node render.mjs video.html video.mp4 [--size 1920x1080] [--fps 30] [--reduced-motion]
//         node render.mjs video.html stills/ --at 2.5,8,14.9 [--size ...] [--reduced-motion]
// Needs:  Node 22 or later, Google Chrome (or CHROME=/path/to/chrome), and for an MP4 ffmpeg
//         with libx264 (brew install ffmpeg). Nothing is downloaded; nothing leaves the machine.
//
// Chrome runs headless and is driven over its DevTools protocol with Node's own WebSocket;
// frames go as PNG straight into ffmpeg's stdin, so no frame folder fills the disk.

import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const CHROMES = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
];

export function parse(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      size: { type: "string", default: "1920x1080" },
      fps: { type: "string", default: "30" },
      at: { type: "string" },
      "reduced-motion": { type: "boolean", default: false },
    },
  });
  const [page, out] = positionals;
  const [width, height] = values.size.split("x").map(Number);
  const fps = Number(values.fps);
  const at = values.at?.split(",").map((t) => (t.trim() ? Number(t) : NaN));
  if (!page || !out) throw new Error("usage: render.mjs <page.html> <out.mp4 | stills-folder/>");
  if (!(width > 0 && height > 0) || width % 2 || height % 2) {
    throw new Error("--size takes WIDTHxHEIGHT in even pixels, such as 1080x1920");
  }
  if (!(fps > 0 && fps <= 60)) throw new Error("--fps takes a number from 1 to 60");
  const stills = !/\.\w{2,4}$/.test(out); // an output without a file extension is a folder
  if (!stills && !/\.mp4$/i.test(out)) throw new Error("the video is written as .mp4");
  if (stills && !at?.length) throw new Error("stills need --at with seconds, such as --at 2,8.5");
  if (at?.some((t) => !(t >= 0))) throw new Error("--at takes seconds of 0 or more");
  return { page: resolve(page), out: resolve(out), width, height, fps, at, stills,
    reduced: values["reduced-motion"] };
}

// One page in headless Chrome; send() calls a DevTools method and waits for its answer.
async function openChrome({ out, width, height, reduced }) {
  const chrome = CHROMES.find((path) => path && existsSync(path));
  if (!chrome) throw new Error("no Chrome found: install it or set CHROME=/path/to/chrome");
  // The profile sits next to the output, which is writable even where a sandbox closes the
  // system's temp folder; Chrome puts its own temp files there too.
  const profile = mkdtempSync(join(dirname(out), ".render-"));
  const proc = spawn(chrome, ["--headless", "--remote-debugging-port=0", "--hide-scrollbars",
    "--mute-audio", "--no-first-run", "--allow-file-access-from-files",
    `--user-data-dir=${profile}`],
  { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, TMPDIR: profile } });
  let log = "";
  const url = await new Promise((done, fail) => {
    proc.stderr.on("data", (chunk) => {
      log += chunk;
      const found = log.match(/(ws:\/\/\S+)\n/); // whole line only: chunks can split it
      if (found) done(found[1]);
    });
    proc.on("exit", () => fail(new Error(`Chrome quit before it was ready:\n${log}`)));
  });
  const socket = new WebSocket(url);
  const close = async () => {
    socket.close();
    if (proc.exitCode === null && proc.signalCode === null) {
      const exited = once(proc, "exit");
      proc.kill();
      await exited; // Chrome writes its profile until it is gone
    }
    rmSync(profile, { recursive: true, force: true });
  };
  try {
    return await connect(socket, { width, height, reduced, close });
  } catch (error) {
    await close();
    throw error;
  }
}

async function connect(socket, { width, height, reduced, close }) {
  await once(socket, "open");
  let next = 0;
  const waiting = new Map();
  const events = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const call = waiting.get(message.id);
    if (call) {
      waiting.delete(message.id);
      if (message.error) call.fail(new Error(message.error.message));
      else call.done(message.result);
    } else events.get(message.method)?.(message.params);
  };
  const call = (method, params = {}, sessionId) => new Promise((done, fail) => {
    waiting.set(++next, { done, fail });
    socket.send(JSON.stringify({ id: next, method, params, sessionId }));
  });
  const { targetId } = await call("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
  const send = (method, params) => call(method, params, sessionId);
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride",
    { width, height, deviceScaleFactor: 1, mobile: false });
  if (reduced) {
    await send("Emulation.setEmulatedMedia",
      { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  }
  return { send, events, close };
}

async function evaluate(send, expression) {
  const { result, exceptionDetails } = await send("Runtime.evaluate",
    { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) {
    throw new Error(`the page failed: ${exceptionDetails.exception?.description
      ?? exceptionDetails.text}`);
  }
  return result.value;
}

async function frame(send, seconds) {
  await evaluate(send, `window.seek(${seconds})`);
  const { data } = await send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true });
  return Buffer.from(data, "base64");
}

function startEncoder({ out, fps }) {
  const ffmpeg = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe",
    "-framerate", String(fps), "-c:v", "png", "-i", "-", "-c:v", "libx264", "-preset", "medium",
    "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out],
  { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((ok, fail) => {
    ffmpeg.on("error", () => fail(new Error("ffmpeg not found: brew install ffmpeg")));
    ffmpeg.on("exit", (code) => (code ? fail(new Error(`ffmpeg stopped with ${code}`)) : ok()));
  });
  ffmpeg.stdin.on("error", () => {}); // a dead ffmpeg surfaces through done, not as EPIPE
  done.catch(() => {}); // a failure surfaces where done is awaited
  return { input: ffmpeg.stdin, done };
}

export async function render(options) {
  if (options.stills) mkdirSync(options.out, { recursive: true });
  const chrome = await openChrome(options);
  try {
    const loaded = new Promise((done) => chrome.events.set("Page.loadEventFired", done));
    const url = pathToFileURL(options.page);
    url.hash = "render"; // the page plays live in a browser, and holds still for this script
    await chrome.send("Page.navigate", { url: url.href });
    await loaded;
    const duration = await evaluate(chrome.send, "document.fonts.ready.then(() =>"
      + " typeof window.seek === 'function' ? Number(window.duration) : NaN)");
    if (!(duration > 0)) throw new Error("the page needs window.seek(seconds) and window.duration");
    if (options.stills) {
      const late = options.at.find((t) => t >= duration);
      if (late !== undefined) throw new Error(`--at ${late} is past the end (${duration} s)`);
      for (const t of options.at) {
        writeFileSync(join(options.out, `${t}s.png`), await frame(chrome.send, t));
      }
      return { duration, files: options.at.map((t) => join(options.out, `${t}s.png`)) };
    }
    const encoder = startEncoder(options);
    const frames = Math.round(duration * options.fps);
    for (let i = 0; i < frames; i++) {
      if (!encoder.input.write(await frame(chrome.send, i / options.fps))) {
        await Promise.race([once(encoder.input, "drain"), encoder.done]);
      }
    }
    encoder.input.end();
    await encoder.done;
    return { duration, frames, files: [options.out] };
  } finally {
    await chrome.close();
  }
}

// Real paths, because the folder of the skill may be reached through a link.
const started = process.argv[1];
const self = realpathSync(fileURLToPath(import.meta.url));
if (started && existsSync(started) && realpathSync(started) === self) {
  try {
    const result = await render(parse(process.argv.slice(2)));
    console.log(`${result.duration} s rendered: ${result.files.join(", ")}`);
  } catch (error) {
    console.error(`render.mjs: ${error.message}`);
    process.exit(1);
  }
}
