// Plays a browser game in headless Chrome with real key presses and reports what a player would
// run into: a key that does nothing, an end nobody reaches, a restart that keeps something, a
// lost save, a game that runs faster on a fast screen, a file only this computer finds.
//
// Start:  node browser-check.mjs <project> [--site dist] [--only win,restart] [--chrome <path>]
// Needs:  Node 22 or later and Chrome or Edge (or CHROME=<path>), no packages. It RUNS the
//         project's code, so use it on your own game only.
// Writes: <project>/.check/ (log, check-result.json, pictures, the solved run), nothing else.
//         The page cannot reach the internet. Exit 0 pass, 1 fail, 2 not run or incomplete.
// What the project must offer stands in references/browser/loop.md.

import { spawn, spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative, resolve, sep } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { serve } from '../starter/browser/serve.mjs';
import { report } from './report.mjs';

const PREFIX = '/some/folder/'; // portals serve games from a subfolder
const DECIDE = 6; // steps between two decisions of a simulated player
const MARK = 10; // decisions between two stored states of a recorded run: one second
const RATES = [30, 60, 144, 240];
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 720 };
const WAIT = 15_000; // milliseconds for one answer of the browser
const ENDLESS = 'the page stopped answering: an endless loop?';
const ENDS = new Set(['won', 'lost']);
const { env } = process;
const WINDOWS_FOLDERS = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA];
const BROWSERS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ...WINDOWS_FOLDERS.filter(Boolean).flatMap((folder) => [
    join(folder, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(folder, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ]),
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
];
const NAMED_KEYS = {
  Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], Tab: ['Tab', 9],
  Backspace: ['Backspace', 8], ArrowLeft: ['ArrowLeft', 37], ArrowUp: ['ArrowUp', 38],
  ArrowRight: ['ArrowRight', 39], ArrowDown: ['ArrowDown', 40], ShiftLeft: ['Shift', 16],
  ControlLeft: ['Control', 17],
};

/** A finding about the game, as opposed to a mistake in this script. */
class Finding extends Error {
  constructor(message, place = {}) {
    super(message);
    this.place = place;
  }
}
const expect = (holds, message, place) => {
  if (!holds) throw new Finding(message, place);
};
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ---- Comparing states ----------------------------------------------------------------------

const at = (state, path) => path.split('.').reduce((value, key) => value?.[key], state);

/** Paths at which two states differ, `ignore` left out. */
export function differences(a, b, ignore = [], path = '') {
  if (ignore.includes(path) || isDeepStrictEqual(a, b)) return [];
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return [`${path || 'state'}: ${JSON.stringify(a)} became ${JSON.stringify(b)}`];
  }
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) =>
    differences(a[key], b[key], ignore, path ? `${path}.${key}` : key));
}

const BROKEN = 'not a number: '; // how the page marks NaN and Infinity, which JSON cannot hold

function brokenNumber(value, path = 'state') {
  if (typeof value === 'string' && value.startsWith(BROKEN)) {
    return `${path} became ${value.slice(BROKEN.length)}`;
  }
  if (value === null || typeof value !== 'object') return null;
  return Object.entries(value).map(([key, part]) => brokenNumber(part, `${path}.${key}`))
    .find(Boolean) ?? null;
}

function expectSame(a, b, message, ignore) {
  const found = differences(a, b, ignore);
  expect(found.length === 0, `${message}: ${found.slice(0, 3).join('; ')}`);
}

// ---- Rules without page, clock and chance --------------------------------------------------

const FORBIDDEN = [
  [/\bMath\s*\.\s*random\b/, 'chance without a seed'],
  [/\bDate\s*\.\s*now\b|\bnew\s+Date\b|\bperformance\s*\.\s*now\b/, 'the clock'],
  [/\b(?:document|window|localStorage|navigator)\s*[.[]|\brequestAnimationFrame\b/, 'the page'],
  [/from\s+['"](?:phaser|three|pixi\.js|@babylonjs|playcanvas)\b/, 'the engine'],
];

/** Lines of a rules file that use something a rule must not know. */
export function impureLines(source) {
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ''))
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  return code.split('\n').flatMap((text, index) => FORBIDDEN
    .filter(([pattern]) => pattern.test(text))
    .map(([, what]) => ({ line: index + 1, what })));
}

function codeFiles(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : codeFiles(path);
    return /\.(?:[cm]?js|ts)$/.test(entry.name) ? [path] : [];
  });
}

// ---- Chrome over its DevTools protocol -----------------------------------------------------

async function openBrowser(program) {
  const profile = mkdtempSync(join(tmpdir(), 'browser-check-'));
  const chrome = spawn(program, [
    '--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--mute-audio',
    '--no-first-run', '--no-default-browser-check', '--use-mock-keychain', '--disable-extensions',
    '--disable-background-networking', '--disable-component-update', '--disable-sync',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
  const gone = new Promise((done) => chrome.once('exit', done));
  const address = await new Promise((done, fail) => {
    let text = '';
    chrome.stderr.setEncoding('utf8').on('data', (part) => {
      text += part;
      const found = /DevTools listening on (ws:\S+)/.exec(text);
      if (found) done(found[1]);
    });
    chrome.once('error', fail);
    chrome.once('exit', () => fail(new Error(`the browser quit at the start: ${text.trim()}`)));
    setTimeout(() => fail(new Error('the browser did not answer in time')), WAIT * 2).unref();
  }).catch((error) => {
    chrome.kill();
    throw error;
  });

  const socket = new WebSocket(address);
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = () => fail(new Error('no connection to the browser'));
  });
  let lastId = 0;
  const waiting = new Map();
  const listeners = new Map(); // one per page, by session
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id === undefined) {
      listeners.get(message.sessionId)?.(message);
      return;
    }
    const { done, fail, timer } = waiting.get(message.id) ?? {};
    if (!done) return;
    clearTimeout(timer);
    waiting.delete(message.id);
    if (message.error) fail(new Error(message.error.message));
    else done(message.result);
  };
  const send = (method, params = {}, sessionId = undefined) => new Promise((done, fail) => {
    lastId += 1;
    const id = lastId;
    const timer = setTimeout(() => {
      waiting.delete(id);
      fail(new Finding(ENDLESS));
    }, WAIT);
    waiting.set(id, { done, fail, timer });
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return {
    send,
    listeners,
    async close() {
      await send('Browser.close').catch(() => chrome.kill());
      const late = setTimeout(() => chrome.kill(), 5000);
      await gone;
      clearTimeout(late);
      chrome.stderr.destroy();
      // Windows lets go of the profile a moment after the program has ended.
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      } catch {
        console.error(`could not remove ${profile}`);
      }
    },
  };
}

function keyOf(code) {
  if (NAMED_KEYS[code]) return NAMED_KEYS[code];
  const [, sign] = /^(?:Key|Digit)([A-Z0-9])$/.exec(code) ?? [];
  if (!sign) throw new Finding(`check.plan.mjs: unknown key code ${code}`);
  return [sign.toLowerCase(), sign.charCodeAt(0)];
}

/** One visitor with an empty browser: nothing stored, nothing cached. */
async function openPage(browser, { plan, origin, site, size = DESKTOP, before = '' }) {
  const { browserContextId } = await browser.send('Target.createBrowserContext');
  const { targetId } = await browser.send('Target.createTarget',
    { url: 'about:blank', browserContextId, ...size });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  const problems = []; // what the page complained about, each with its place in the project
  const requests = new Map();
  let bytes = 0;
  let held = [];

  const placeOf = (url, line) => {
    if (!url?.startsWith(origin + PREFIX)) return {};
    const file = decodeURIComponent(new URL(url).pathname.slice(PREFIX.length)) || 'index.html';
    return { file: join(site, file), ...(line >= 0 && { line: line + 1 }) };
  };
  const events = {
    'Runtime.exceptionThrown': ({ exceptionDetails: d }) => problems.push(new Finding(
      (d.exception?.description ?? d.text).split('\n')[0], placeOf(d.url, d.lineNumber))),
    'Runtime.consoleAPICalled': ({ type, args, stackTrace }) => {
      if (type !== 'error' && type !== 'assert') return;
      const [frame] = stackTrace?.callFrames ?? [];
      problems.push(new Finding(`console: ${args.map((a) => a.value ?? a.description).join(' ')}`,
        placeOf(frame?.url, frame?.lineNumber)));
    },
    'Network.requestWillBeSent': ({ requestId, request }) => {
      if (!/^https?:/.test(request.url)) return;
      requests.set(requestId, request.url);
      if (!request.url.startsWith(origin)) {
        problems.push(new Finding(`asks another server: ${request.url.slice(0, 120)}`));
        return;
      }
      const path = request.url.slice(origin.length);
      if (!path.startsWith(PREFIX) && path !== '/favicon.ico') {
        problems.push(new Finding(`absolute path, fails on a portal: ${path}`));
      }
    },
    'Network.responseReceived': ({ response }) => {
      if (response.status < 400 || !response.url.startsWith(origin + PREFIX)) return;
      problems.push(new Finding(`file missing (upper and lower case count): ${
        response.url.slice((origin + PREFIX).length)}`));
    },
    'Network.loadingFinished': ({ requestId, encodedDataLength }) => {
      if (requests.has(requestId)) bytes += encodedDataLength;
    },
    'Page.javascriptDialogOpening': () => {
      send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    },
  };
  browser.listeners.set(sessionId, ({ method, params }) => events[method]?.(params));
  for (const domain of ['Runtime', 'Page', 'Network']) await send(`${domain}.enable`);
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride',
    { ...size, deviceScaleFactor: 1, mobile: size === PHONE });
  if (before) await send('Page.addScriptToEvaluateOnNewDocument', { source: before });

  async function run(expression) {
    const { result, exceptionDetails } = await send('Runtime.evaluate',
      { expression, awaitPromise: true, returnByValue: true, timeout: WAIT / 2 })
      .catch((error) => { // what Chrome answers when it had to stop the code itself
        throw error.message === 'Internal error' ? new Finding(ENDLESS) : error;
      });
    if (exceptionDetails) {
      const { exception, text, url, lineNumber } = exceptionDetails;
      const message = (exception?.description ?? text).split('\n')[0];
      throw new Finding(message, placeOf(url, lineNumber));
    }
    return result.value;
  }
  /** Runs `code` and returns the state after it, with broken numbers as findings. */
  async function state(code = '') {
    const text = await run(`${code}; JSON.stringify(window.__game.state(), (key, value) =>
      typeof value === 'number' && !Number.isFinite(value) ? '${BROKEN}' + value : value)`);
    expect(text, '__game.state() returned nothing');
    const value = JSON.parse(text);
    const broken = text.includes(BROKEN) && brokenNumber(value);
    expect(!broken, broken);
    return value;
  }
  async function key(type, code) {
    const [name, number] = keyOf(code);
    await send('Input.dispatchKeyEvent', {
      type, code, key: name, windowsVirtualKeyCode: number, nativeVirtualKeyCode: number,
      ...(type === 'keyDown' && name.length === 1 && { text: name }),
    });
  }
  const codeOf = (action) => {
    expect(plan.keys?.[action], `check.plan.mjs: no key for the action "${action}"`);
    return plan.keys[action];
  };

  const page = {
    problems,
    run,
    state,
    bytes: () => bytes,
    async go(query) {
      await send('Page.navigate', { url: `${origin}${PREFIX}${query}` });
      const deadline = performance.now() + WAIT;
      while (performance.now() < deadline) {
        const [ready, hook] = await run('[document.readyState, typeof window.__game]')
          .catch(() => []); // the page was just being replaced
        if (ready === 'complete' && (hook === 'object' || query !== '?test')) return;
        if (ready === 'complete' && problems.length > 0) throw problems[0];
        await sleep(50);
      }
      throw new Finding(query === '?test' ? 'window.__game is missing with ?test in the address'
        : 'the page did not finish loading');
    },
    async seed(number) {
      await page.hold([]);
      await state(`window.__game.seed(${number})`);
      for (const action of plan.begin ?? []) await page.tap(action);
      return state();
    },
    step: (count) => state(`window.__game.step(${count})`),
    /** Real key events for what changed; `actions` are all that stay down. */
    async hold(actions) {
      const wanted = [...new Set(actions)];
      const released = held.filter((action) => !wanted.includes(action));
      const added = wanted.filter((action) => !held.includes(action));
      for (const action of released) await key('keyUp', codeOf(action));
      for (const action of added) await key('keyDown', codeOf(action));
      held = wanted;
    },
    /** Down and up before the next step, as a quick finger does it. */
    async tap(action) {
      await key('keyDown', codeOf(action));
      await key('keyUp', codeOf(action));
      return page.step(1);
    },
    async drag([fromX, fromY, toX, toY], work) {
      const mouse = (type, x, y) => send('Input.dispatchMouseEvent', {
        type, x: x * size.width, y: y * size.height, button: 'left', clickCount: 1,
        buttons: type === 'mouseReleased' ? 0 : 1,
      });
      await mouse('mousePressed', fromX, fromY);
      await mouse('mouseMoved', toX, toY);
      const result = await work();
      await mouse('mouseReleased', toX, toY);
      return result;
    },
    /** The playing field as a picture, a coarse gray copy to compare, and its number of colors. */
    async picture() {
      const clip = await run(`(() => {
        const box = (document.querySelector('canvas') ?? document.body).getBoundingClientRect();
        return { x: box.x, y: box.y, width: box.width, height: box.height, scale: 1 };
      })()`);
      expect(clip.width > 0 && clip.height > 0, 'the playing field has no size');
      const { data } = await send('Page.captureScreenshot', { format: 'png', clip });
      const look = await run(`(async () => {
        const image = new Image();
        image.src = 'data:image/png;base64,${data}';
        await image.decode();
        const field = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
        const pen = field.getContext('2d');
        pen.drawImage(image, 0, 0, 160, 90);
        const raw = pen.getImageData(0, 0, 160, 90).data;
        const colors = new Set();
        const gray = [];
        for (let i = 0; i < raw.length; i += 4) {
          colors.add(raw[i] >> 3 << 10 | raw[i + 1] >> 3 << 5 | raw[i + 2] >> 3);
          gray.push(raw[i] + raw[i + 1] + raw[i + 2]);
        }
        return { colors: colors.size, gray };
      })()`);
      return { ...look, png: Buffer.from(data, 'base64') };
    },
    async close() {
      browser.listeners.delete(sessionId);
      await browser.send('Target.disposeBrowserContext', { browserContextId });
    },
  };
  return page;
}

// ---- The checks ----------------------------------------------------------------------------

/** Lets a simulated player play until the run ends. Returns its end, keys and marks. */
async function play(page, { plan, seed, decide, goal }) {
  let state = await page.seed(seed);
  const inputs = [];
  const marks = [state];
  const turns = ((plan.seconds ?? 120) * 60) / DECIDE;
  for (let turn = 0; turn < turns && !ENDS.has(state.phase); turn += 1) {
    const actions = decide(state, turn) ?? [];
    inputs.push(actions);
    await page.hold(actions);
    state = await page.step(DECIDE);
    if (inputs.length % MARK === 0) marks.push(state);
  }
  await page.hold([]);
  expect(ENDS.has(state.phase), `seed ${seed}: no end after ${plan.seconds ?? 120} s of game time`);
  expect(state.phase === goal,
    `seed ${seed}: the player who should have ${goal} has ${state.phase}`);
  return { state, inputs, marks };
}

const isNear = (a, b) => isDeepStrictEqual(a, b) || (typeof a === 'number' && typeof b === 'number'
  && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a)));

/** Every single value of a state with its path, and the length of every list. */
const leaves = (value, path = '') => {
  if (value === null || typeof value !== 'object') return [[path, value]];
  const parts = Object.entries(value)
    .flatMap(([key, part]) => leaves(part, path ? `${path}.${key}` : key));
  return Array.isArray(value) ? [[`${path}.length`, value.length], ...parts] : parts;
};

/** Where a value of the old state lies now; null if it was dropped on purpose. */
function newPlace(path, paths) {
  const [from] = Object.keys(paths).filter((key) => `${path}.`.startsWith(`${key}.`))
    .sort((a, b) => b.length - a.length);
  if (from === undefined) return path;
  return paths[from] === null ? null : paths[from] + path.slice(from.length);
}

/**
 * Values of a recorded state that the game no longer has or that differ. What is new in the game
 * does not count. `paths` names what moved: old path to new path, or to null for what is gone.
 */
export function movedDifferences(old, now, paths = {}) {
  return leaves(old).flatMap(([path, value]) => {
    const to = newPlace(path, paths);
    const is = to === null ? value : at(now, to);
    return isNear(value, is) ? []
      : [`${path}: ${JSON.stringify(value)} became ${JSON.stringify(is)}`];
  });
}

/** The recorded run of an earlier project, or the reason why it cannot be used. */
function readRun(file) {
  try {
    const run = JSON.parse(readFileSync(file, 'utf8'));
    const isWhole = Number.isInteger(run.seed) && run.stepsPerInput > 0 && run.inputsPerMark > 0
      && run.inputs?.length > 0
      && run.marks?.length === Math.floor(run.inputs.length / run.inputsPerMark) + 1 && run.end;
    return isWhole ? { run } : { reason: 'it holds no states: record it again with this script' };
  } catch (error) {
    return { reason: error.message };
  }
}

/** Plays the recorded keys and stops at the first second in which the two games differ. */
async function expectSameRun(page, run, paths) {
  const compare = (old, now, turn) => {
    const found = movedDifferences(old, now, paths);
    const seconds = ((turn * run.stepsPerInput) / 60).toFixed(1);
    expect(found.length === 0,
      `differs from the recorded run after ${seconds} s: ${found.slice(0, 3).join('; ')}`);
  };
  let state = await page.seed(run.seed);
  compare(run.marks[0], state, 0);
  for (const [index, actions] of run.inputs.entries()) {
    await page.hold(actions);
    state = await page.step(run.stepsPerInput);
    const turn = index + 1;
    if (turn % run.inputsPerMark === 0) compare(run.marks[turn / run.inputsPerMark], state, turn);
  }
  await page.hold([]);
  compare(run.end, state, run.inputs.length);
}

const changed = (a, b) => a.gray.filter((value, i) => Math.abs(value - b.gray[i]) > 24).length;
const isDrawn = (look) => expect(look.colors > 1, 'the playing field shows a single color');

const GRAPHICS_CARD = `(() => {
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  return gl ? gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'no WebGL 2';
})()`;

/** Every check by name. `visit` opens a fresh visitor, who is sent away at the end. */
function checksFor({ plan, project, visit, out, note }) {
  const seeds = plan.seeds ?? [1];
  const [first] = seeds;
  const control = plan.controls?.find(({ hold }) => hold);
  const checks = new Map();
  const notRun = [];
  const add = (name, needed, reason, work) => {
    if (needed) checks.set(name, work);
    else notRun.push(`${name}: ${reason}`);
  };
  const win = (page, seed = first) => play(page, { plan, seed, decide: plan.win, goal: 'won' });
  const lose = (page) => play(page, { plan, seed: first, decide: plan.lose, goal: 'lost' });
  const keep = (name, look) => writeFileSync(join(out, `${name}.png`), look.png);

  const own = plan.unitTests; // arguments for Node that start another test runner
  add('unit tests', own || existsSync(join(project, 'test')),
    'no folder "test" and no unitTests in check.plan.mjs', () => {
      const { NODE_TEST_CONTEXT: _, ...clean } = env;
      const { status, stdout, stderr } = spawnSync(process.execPath,
        own ?? ['--test', '--test-reporter=tap'], { cwd: project, encoding: 'utf8', env: clean });
      note(stdout + stderr);
      const [, failed] = /^\s*not ok \d+ - (.*)$/m.exec(stdout) ?? [];
      expect(status === 0,
        `node ${own?.join(' ') ?? '--test'}: ${failed ?? 'failed, see the log'}`);
      expect(own || /^# pass [1-9]/m.test(stdout), 'node --test found no test');
    });
  add('pure rules', plan.rules, 'check.plan.mjs names no rules folder', () => {
    const files = codeFiles(join(project, plan.rules));
    expect(files.length > 0, `no code in ${plan.rules}`);
    for (const file of files) {
      const [found] = impureLines(readFileSync(file, 'utf8'));
      expect(!found, `a rule uses ${found?.what}`, { file, line: found?.line });
    }
  });

  // The address a player opens, without ?test: cold cache, the real loop, the real keys.
  add('first visit', control, 'no control with a key', async () => {
    const page = await visit();
    await page.go('');
    await sleep(1500);
    expect(await page.run('typeof window.__game') === 'undefined',
      'window.__game exists without ?test: every player could use it');
    const limit = plan.firstDownloadMB ?? 5;
    const size = page.bytes() / 1e6;
    note(`first download ${size.toFixed(2)} MB`);
    expect(size <= limit, `first download is ${size.toFixed(1)} MB, limit ${limit} MB`);
    const card = await page.run(GRAPHICS_CARD);
    note(`graphics: ${card}`);
    if (plan.gpu && /swiftshader|software|llvmpipe|no WebGL/i.test(card)) {
      notRun.push(`the real graphics card: this browser draws with ${card}`);
    }
    for (const action of plan.begin ?? []) {
      await page.hold([action]);
      await sleep(100);
      await page.hold([]);
    }
    const before = await page.picture();
    isDrawn(before);
    await page.hold(control.hold);
    await sleep(500);
    const after = await page.picture();
    keep('first-visit', after);
    expect(changed(before, after) > 0, `half a second of "${control.name}" changes no pixel`);
  });
  checks.set('without WebGPU', async () => {
    const page = await visit({
      before: 'Object.defineProperty(Navigator.prototype, "gpu", { get: () => undefined });',
    });
    await page.go('?test');
    await page.seed(first);
    isDrawn(await page.picture());
  });
  checks.set('phone size', async () => {
    const page = await visit({ size: PHONE });
    await page.go('?test');
    await page.seed(first);
    const look = await page.picture();
    keep('phone', look);
    isDrawn(look);
    const outside = await page.run(`(() => {
      const page = document.documentElement;
      const field = document.querySelector('canvas')?.getBoundingClientRect() ?? { x: 0, y: 0 };
      return Math.round(Math.max(page.scrollWidth - innerWidth, page.scrollHeight - innerHeight,
        -field.x, -field.y, (field.right ?? 0) - innerWidth, (field.bottom ?? 0) - innerHeight));
    })()`);
    expect(outside <= 0, `${outside} px lie outside a phone of ${PHONE.width} by ${PHONE.height}`);
  });

  for (const line of plan.controls ?? []) {
    const { name, hold, drag, watch, expect: wanted = 'change', steps = 20 } = line;
    checks.set(`control ${name}`, async () => {
      const page = await visit();
      await page.go('?test');
      await page.seed(first);
      const idle = at(await page.step(steps), watch);
      await page.seed(first);
      if (hold) await page.hold(hold);
      const active = at(drag ? await page.drag(drag, () => page.step(steps))
        : await page.step(steps), watch);
      const way = {
        up: active > idle, down: active < idle, change: !isDeepStrictEqual(active, idle),
      };
      expect(way[wanted], `${watch} should go ${wanted}: ${idle} without, ${active} with it`);
    });
  }
  add('focus loss', control, 'no control with a key', async () => {
    const page = await visit();
    await page.go('?test');
    const after = async (leave) => {
      await page.seed(first);
      await page.hold(control.hold);
      await page.step(10);
      await leave();
      const state = await page.step(20);
      await page.hold([]);
      return state;
    };
    const released = await after(() => page.hold([]));
    const left = await after(() => page.run('window.dispatchEvent(new Event("blur"))'));
    expectSame(released, left, 'the key stays down after the window loses focus');
  });

  add('win', plan.win, 'no player that wins in check.plan.mjs', async () => {
    const page = await visit();
    await page.go('?test');
    let solved;
    for (const seed of seeds) {
      solved ??= { seed, ...await win(page, seed) };
    }
    keep('won', await page.picture());
    writeFileSync(join(out, 'win-replay.json'), `${JSON.stringify(
      {
        seed: solved.seed, stepsPerInput: DECIDE, inputsPerMark: MARK, inputs: solved.inputs,
        marks: solved.marks, end: solved.state,
      })}\n`);
    const again = await visit();
    await again.go('?test');
    const { state } = await play(again,
      { plan, seed: solved.seed, decide: (_, turn) => solved.inputs[turn], goal: 'won' });
    expectSame(solved.state, state, 'same seed, same keys, another run');
  });
  if (plan.sameAs) {
    const { run, reason } = readRun(join(project, plan.sameAs.file ?? ''));
    add('same run as before', run, `${plan.sameAs.file}: ${reason}`, async () => {
      const page = await visit();
      await page.go('?test');
      await expectSameRun(page, run, plan.sameAs.paths);
    });
  }
  add('loss', plan.lose, 'no player that loses in check.plan.mjs', async () => {
    const page = await visit();
    await page.go('?test');
    await lose(page);
    keep('lost', await page.picture());
  });
  for (const [name, finish] of [['win', win], ['loss', lose]]) {
    add(`restart after a ${name}`, plan[name === 'win' ? 'win' : 'lose'] && plan.keys?.restart,
      `needs a player for the ${name} and a key "restart"`, async () => {
        const page = await visit();
        await page.go('?test');
        await page.state(`window.__game.seed(${first})`);
        const fresh = await page.state();
        const later = await page.step(20);
        await finish(page);
        if (control) await page.hold(control.hold); // a key that is down while the screen changes
        expectSame(fresh, await page.tap('restart'), 'the restart keeps', plan.ignore);
        await page.hold([]);
        expectSame(later, await page.step(20), 'the new run goes another way', plan.ignore);
      });
  }

  const measured = plan.controls?.find((line) => line.hold && ['up', 'down'].includes(line.expect))
    ?? control;
  add('frame rates', measured, 'no control with a key', async () => {
    const page = await visit();
    await page.go('?test');
    const moved = new Map();
    for (const rate of RATES) {
      const start = at(await page.seed(first), measured.watch);
      await page.hold(measured.hold);
      const end = await page.state(
        `for (let i = 0; i < ${rate / 2}; i += 1) window.__game.frame(${1000 / rate})`);
      const value = at(end, measured.watch);
      moved.set(rate, typeof value === 'number' ? value - start : value);
    }
    const normal = moved.get(60);
    for (const [rate, way] of moved) {
      const same = typeof way === 'number' ? Math.abs(way - normal) <= Math.abs(normal) * 0.1
        : isDeepStrictEqual(way, normal);
      const show = (value) => (typeof value === 'number' ? value.toFixed(1)
        : JSON.stringify(value));
      expect(same, `half a second of "${measured.name}" changes ${measured.watch} by or to `
        + `${show(way)} at ${rate} Hz, ${show(normal)} at 60 Hz`);
    }
    const { tick } = await page.seed(first);
    await page.hold(measured.hold);
    const late = (await page.state('window.__game.frame(60000)')).tick - tick;
    expect(late <= 60, `after a minute in a hidden tab ${late} steps run at once`);
  });

  const { key: saveKey, old = [] } = plan.save ?? {};
  const store = (text) =>
    `localStorage.setItem(${JSON.stringify(saveKey)}, ${JSON.stringify(text)})`;
  const saved = (page) => page.run('JSON.parse(JSON.stringify(window.__game.saved()))');
  const reason = 'check.plan.mjs names no save key';
  add('save', saveKey && plan.win, reason, async () => {
    const page = await visit();
    await page.go('?test');
    const empty = await saved(page);
    await win(page);
    const kept = await saved(page);
    expect(!isDeepStrictEqual(empty, kept), 'a win changes nothing in __game.saved()');
    await page.go('?test');
    expectSame(kept, await saved(page), 'lost after closing and opening the game');
  });
  for (const { file, expect: wanted } of old) {
    add(`old save ${basename(file)}`, saveKey, reason, async () => {
      const page = await visit();
      await page.go('?test');
      await page.run(store(readFileSync(join(project, file), 'utf8')));
      await page.go('?test');
      const now = await saved(page);
      for (const [path, value] of Object.entries(wanted)) {
        const is = at(now, path);
        expect(isDeepStrictEqual(is, value),
          `${path} should be ${JSON.stringify(value)}, is ${JSON.stringify(is)}`, { file });
      }
    });
  }
  add('broken save', saveKey, reason, async () => {
    const page = await visit();
    await page.go('?test');
    await page.run(store('{"vers'));
    await page.go('?test');
    await page.seed(first);
  });
  add('save of a newer version', saveKey && plan.win, reason, async () => {
    const page = await visit();
    await page.go('?test');
    const newer = '{"version":999999,"fromTheFuture":true}';
    await page.run(store(newer));
    await page.go('?test');
    await win(page);
    const now = await page.run(`localStorage.getItem(${JSON.stringify(saveKey)})`);
    expect(now === newer, 'an older game overwrites the save of a newer one');
  });
  checks.set('blocked storage', async () => {
    const page = await visit({
      before: `for (const name of ['localStorage', 'indexedDB']) {
        Object.defineProperty(window, name,
          { get() { throw new DOMException('blocked', 'SecurityError'); } });
      }`,
    });
    await page.go('?test');
    await page.seed(first);
    if (plan.win) await win(page);
  });
  return { checks, notRun };
}

// ---- Running them --------------------------------------------------------------------------

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { site: { type: 'string' }, only: { type: 'string' }, chrome: { type: 'string' } },
  });
  const project = resolve(positionals[0] ?? '.');
  const planFile = join(project, 'check.plan.mjs');
  if (!existsSync(project) || !statSync(project).isDirectory()) {
    console.error(`no such folder: ${project}`);
    return 2;
  }
  const out = join(project, '.check');
  rmSync(out, { recursive: true, force: true }); // an old result must never look like a new one
  mkdirSync(out);
  const log = [];
  const note = (text) => log.push(String(text).trimEnd());
  const failures = [];
  let notRun = [];
  let total = 0;
  let passed = 0;
  let engineVersion = 'unknown';
  const logFile = join(out, 'browser-check.log');
  const finish = () => {
    writeFileSync(logFile, `${log.join('\n')}\n`);
    return report({
      what: basename(project), tool: 'browser-check', engine: 'browser', engineVersion, passed,
      total, failures, notRun, log: logFile, project,
    }, out);
  };

  const program = [values.chrome, env.CHROME, ...BROWSERS].find((path) => path && existsSync(path));
  if (!program) notRun.push('no Chrome or Edge found, pass --chrome <path>');
  if (!existsSync(planFile)) notRun.push('check.plan.mjs is missing in the project');
  if (notRun.length > 0) return finish();

  let plan;
  try {
    ({ default: plan } = await import(pathToFileURL(planFile).href));
  } catch (error) {
    note(error.stack);
  }
  if (plan === null || typeof plan !== 'object') {
    notRun.push('check.plan.mjs does not load or has no default export, see the log');
    return finish();
  }
  const site = resolve(project, values.site ?? plan.site ?? '.');
  if (!existsSync(join(site, 'index.html'))) {
    notRun.push(`no index.html in ${site}: build the game first`);
    return finish();
  }
  const server = await serve(site, { prefix: PREFIX });
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await openBrowser(program);
    engineVersion = (await browser.send('Browser.getVersion')).product;
    let pages = [];
    const visit = async (options) => {
      const page = await openPage(browser, { plan, origin, site, ...options });
      pages.push(page);
      return page;
    };
    const wanted = checksFor({ plan, project, visit, out, note });
    notRun = wanted.notRun;
    const only = values.only?.split(',').map((name) => name.trim());
    for (const [name, work] of wanted.checks) {
      if (only && !only.some((part) => name.includes(part))) continue;
      total += 1;
      const begun = performance.now();
      let finding = null;
      try {
        await work();
      } catch (error) {
        if (!(error instanceof Finding)) note(error.stack);
        finding = error;
      }
      // An error the page reported explains more than what followed from it.
      finding = pages.flatMap((page) => page.problems)[0] ?? finding;
      for (const page of pages) await page.close();
      pages = [];
      if (finding) {
        const { file, line } = finding.place ?? {};
        failures.push({
          ...(file && { file: relative(project, resolve(project, file)).split(sep).join('/') }),
          ...(line && { line }),
          message: `${name}: ${finding.message}`,
        });
      } else {
        passed += 1;
      }
      note(`${finding ? 'FAIL' : 'pass'}  ${name}  ${Math.round(performance.now() - begun)} ms`
        + `${finding ? `  ${finding.message}` : ''}`);
    }
    if (only) notRun.push(`everything except --only ${values.only}`);
  } catch (error) {
    note(error.stack);
    notRun.push(`the check broke off: ${error.message.split('\n')[0]}`);
  } finally {
    await browser?.close();
    server.close();
    server.closeAllConnections();
  }
  return finish();
}

const called = process.argv[1] && realpathSync(process.argv[1]);
if (called === realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = await main();
}
