// Tests ui-measure.mjs and ui-dump.js in a real browser, on a small page with planted faults.
//
// Start:  node --test ui-measure.test.mjs
// Needs:  Node 22 or later and Chrome or Edge; without one the tests say that they were skipped.
//         Writes into the system's temporary folder and deletes it again. Needs no network.

import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { findBrowser } from "./ui-measure.mjs";

const here = (name) => fileURLToPath(new URL(name, import.meta.url));
const skip = findBrowser() ? false : "no Chrome or Edge on this computer";

const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, viewport-fit=cover"><style>
body { margin: 0; background: #1c202c; color: #fff; font: 16px sans-serif; }
button { min-width: 48px; height: 48px; font: 16px sans-serif; background: #2e3446; color: #fff;
  border: 0; overflow: hidden; white-space: nowrap; }
#bar { position: fixed; top: 10px; left: max(10px, env(safe-area-inset-left)); }
dialog { background: #1c202c; color: #fff; width: 280px; }
</style></head><body>
<div id="bar"><button id="open">Shop</button></div>
<dialog id="shop"><button id="close">Close</button></dialog>
<script type="module" src="game.js"></script></body></html>`;
const GAME = `document.querySelector("#open").onclick = () => {
  document.querySelector("#shop").showModal();
};`;

// Runs the command line on the page in a folder with a space and an umlaut in its name.
function measure(page, ...args) {
  const outer = mkdtempSync(join(tmpdir(), "ui-measure-test-"));
  const folder = join(outer, "Mein Men\u00fc");
  mkdirSync(folder);
  writeFileSync(join(folder, "index.html"), page);
  writeFileSync(join(folder, "game.js"), GAME);
  const command = [here("ui-measure.mjs"), "index.html", "--wait", "50", ...args];
  const { status, stdout, stderr } = spawnSync(process.execPath, command, {
    cwd: folder,
    encoding: "utf8",
  });
  const read = (name) => JSON.parse(readFileSync(join(folder, "ui-measure", name), "utf8"));
  const result = { status, stdout, stderr };
  if (existsSync(join(folder, "ui-measure", "dumps.json"))) result.dumps = read("dumps.json");
  if (existsSync(join(folder, "ui-measure", "check-result.json"))) {
    result.failures = read("check-result.json").failures.map(({ message }) => message);
    result.warnings = read("check-result.json").warnings.map(({ message }) => message);
  }
  result.picture = existsSync(join(folder, "ui-measure", "start 375x667.png"));
  rmSync(outer, { recursive: true });
  return result;
}
const UPRIGHT = ["--devices", "upright"];

test("a clean page passes in every state, and a picture is there", { skip }, () => {
  const open = "shop=document.querySelector('#open').click()";
  const found = measure(PAGE, ...UPRIGHT, "--hud", "--state", open);
  assert.equal(found.status, 0, found.stdout + found.stderr);
  assert.equal(found.dumps.length, 4);
  assert.ok(found.picture);
  const [hud, , shop] = found.dumps;
  assert.deepEqual([hud.screen.touch, hud.screen.hud, shop.screen.hud], [true, true, undefined]);
  assert.ok(shop.items.some(({ name }) => name === "#close"), "the module opened the dialog");
});

test("a label that only fits in English is found, and only with longer text", { skip }, () => {
  const tight = PAGE.replace('id="open"', 'id="open" style="width: 60px"');
  const { failures } = measure(tight, ...UPRIGHT);
  assert.deepEqual(failures, [
    "[start, longer text 375x667] cut-off  #open: does not fit its box",
  ]);
});

test("the page is the same after the longer text", { skip }, () => {
  const code = `${readFileSync(here("ui-dump.js"), "utf8")};
    const before = document.documentElement.outerHTML;
    const longer = uiDump("x", { stretch: true });
    if (!longer.items.some(({ text }) => text.startsWith("Sh\\u00f6p"))) throw new Error("short");
    if (document.documentElement.outerHTML !== before) throw new Error("changed");`;
  const { status, stdout } = measure(PAGE, ...UPRIGHT, "--state", `same=${code}`);
  assert.equal(status, 0, stdout);
});

test("a button under the notch is found on the phone with one", { skip }, () => {
  const fixed = PAGE.replace("max(10px, env(safe-area-inset-left))", "10px");
  const { failures } = measure(fixed, "--devices", "phone");
  assert.deepEqual(failures.map((text) => text.replace(/:.*/, "")), [
    "[start, notch 844x390] outside-safe  #open",
    "[start, notch, longer text 844x390] outside-safe  #open",
  ]);
});

test("a HUD that covers much of the game is a warning, no failure", { skip }, () => {
  const wide = PAGE.replace("#bar {", "#bar { background: #444; width: 100%; height: 40%;");
  const { status, warnings } = measure(wide, ...UPRIGHT, "--hud");
  assert.equal(status, 0);
  assert.match(warnings.join(), /hud-share {2}#bar: the HUD covers \d+/);
});

test("what cannot be measured is exit 2 and no pass", { skip }, () => {
  const broken = measure(PAGE, ...UPRIGHT, "--state", "shop=openShop()");
  assert.equal(broken.status, 2);
  assert.match(broken.stdout, /^NOT RUN[^]*state "shop": ReferenceError: openShop/);
  const nobody = measure(PAGE, ...UPRIGHT, "--chrome", "no-such-program");
  assert.equal(nobody.status, 2);
  assert.match(nobody.stdout, /no Chrome or Edge was found/);
});

test("a wrong call is exit 2", () => {
  assert.match(measure(PAGE).stderr, /--devices takes upright, phone/);
  assert.equal(measure(PAGE, "--devices", "fridge").status, 2);
  assert.equal(measure(PAGE, ...UPRIGHT, "--state", "nothing").status, 2);
});

// Starts the command line with its own folder for temporary files, where a forgotten profile and a
// browser that still uses it can be found.
function started(target, ...args) {
  const outer = mkdtempSync(join(tmpdir(), "um-"));
  writeFileSync(join(outer, "index.html"), PAGE);
  writeFileSync(join(outer, "game.js"), GAME);
  const command = [here("ui-measure.mjs"), target, "--out", "out", "--wait", "50", ...args];
  const env = { ...process.env, TMPDIR: outer, TEMP: outer, TMP: outer };
  const child = spawn(process.execPath, command, { cwd: outer, env });
  let text = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (part) => (text += part));
  const profiles = () => readdirSync(outer).filter((name) => name.startsWith("ui-measure-"));
  const browsers = () => {
    if (process.platform === "win32") return [];
    const { stdout } = spawnSync("ps", ["-axww", "-o", "pid=,command="], { encoding: "utf8" });
    const lines = stdout.split("\n").filter((line) => line.includes(`--user-data-dir=${outer}`));
    return lines.map((line) => Number.parseInt(line, 10));
  };
  const ended = once(child, "close").then(([status]) => {
    const left = browsers();
    const result = { status, text, profiles: profiles(), browsers: left.length };
    endAll(left);
    rmSync(outer, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    return result;
  });
  const hasBrowser = async () => {
    for (let left = 200; left > 0 && browsers().length === 0; left -= 1) await sleep(50);
  };
  return { child, browsers, ended, hasBrowser };
}
function endAll(ids) {
  for (const id of ids) {
    try {
      process.kill(id, "SIGKILL");
    } catch {} // it ended by itself in the meantime
  }
}
async function serve(context, answer) {
  const server = createServer((_, response) => answer(response)).listen(0, "127.0.0.1");
  context.after(() => server.close());
  await once(server, "listening");
  return `http://127.0.0.1:${server.address().port}/`;
}
const WINDOWS = process.platform === "win32" && "needs signals and ps, which Windows lacks";
const CLEAN = { profiles: [], browsers: 0 };
const leftOver = ({ profiles, browsers }) => ({ profiles, browsers });

test("an address the page writes wrongly is a 404 and ends nothing", { skip }, () => {
  for (const source of ["100%.png", "//", "%00.png"]) {
    const page = PAGE.replace("<dialog", `<img src="${source}" alt="" hidden><dialog`);
    const { status, stdout, stderr } = measure(page, ...UPRIGHT);
    assert.equal(status, 0, `${source}: ${stdout}${stderr}`);
  }
});

test("nothing stays behind after a pass, after an error and when it is stopped", { skip },
  async (context) => {
    const pass = await started("index.html", ...UPRIGHT).ended;
    assert.deepEqual([pass.status, leftOver(pass)], [0, CLEAN], pass.text);
    const broken = ["--state", "shop=openShop()"];
    const wrong = await started("index.html", ...UPRIGHT, ...broken).ended;
    assert.deepEqual([wrong.status, leftOver(wrong)], [2, CLEAN], wrong.text);
    for (const signal of ["SIGINT", "SIGTERM"]) {
      await context.test(signal, { skip: WINDOWS }, async () => {
        const run = started("index.html", ...UPRIGHT, "--wait", "60000");
        await run.hasBrowser();
        run.child.kill(signal);
        const began = Date.now();
        const stopped = await run.ended;
        assert.deepEqual([stopped.status, leftOver(stopped)], [2, CLEAN], stopped.text);
        assert.match(stopped.text, new RegExp(`^NOT RUN[^]*stopped by ${signal}`));
        assert.ok(Date.now() - began < 10_000);
      });
    }
  });

test("a browser that ends in the middle is exit 2", { skip: skip || WINDOWS }, async (context) => {
  // An address, so that no server of the script keeps the process alive.
  const address = await serve(context, (response) => response.end(PAGE));
  const run = started(address, ...UPRIGHT, "--state", "gone=new Promise(() => {})");
  await run.hasBrowser();
  await sleep(1500);
  endAll(run.browsers());
  const began = Date.now();
  const gone = await run.ended;
  assert.deepEqual([gone.status, leftOver(gone)], [2, CLEAN], gone.text);
  assert.ok(Date.now() - began < 10_000, "waited for a browser that is gone");
});

test("a browser that does not start is exit 2", { skip }, async () => {
  const none = await started("index.html", ...UPRIGHT, "--chrome", here("ui-dump.js")).ended;
  assert.deepEqual([none.status, leftOver(none)], [2, CLEAN], none.text);
  assert.match(none.text, /the browser did not start/);
});

test("a page that is not there is exit 2, not an empty screen", { skip }, async (context) => {
  const address = await serve(context, (response) => response.writeHead(404).end("<p>Gone</p>"));
  const found = await started(address, ...UPRIGHT).ended;
  assert.equal(found.status, 2, found.text);
  assert.match(found.text, /answers with 404/);
  const folder = await started(".", ...UPRIGHT).ended;
  assert.equal(folder.status, 2, folder.text);
});

test("a script copied without its dump function is exit 2", { skip }, () => {
  const folder = mkdtempSync(join(tmpdir(), "um-"));
  try {
    for (const name of ["ui-measure.mjs", "ui-check.mjs", "result.mjs"]) {
      copyFileSync(here(name), join(folder, name));
    }
    writeFileSync(join(folder, "index.html"), PAGE);
    const command = ["ui-measure.mjs", "index.html", "--out", "out", ...UPRIGHT];
    const call = { cwd: folder, encoding: "utf8" };
    const { status, stdout, stderr } = spawnSync(process.execPath, command, call);
    assert.equal(status, 2, stderr);
    assert.match(stdout, /^NOT RUN[^]*ui-dump\.js/);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
