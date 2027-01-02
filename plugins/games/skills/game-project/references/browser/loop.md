# Browser: build, play, prove

## Start

1. Existing game: keep its layout and tools. Add the hook and `check.plan.mjs`, then repair what the
   check finds before you build anything new.
2. New game: copy `starter/browser/` (hidden `.gitignore` included), rename it in `package.json`,
   `index.html` and `SAVE_KEY`. It needs Node 22 or later and installs nothing. `npm start` serves
   it; a double click cannot load its modules.
3. Add an engine only when the picture needs one. Ask the person before the first package. Run
   `npm view <package> version` before the first line of engine code, and read `changes.md`.

| Game | Picture |
|---|---|
| few shapes, cards, text, puzzles | canvas or plain page, as in the starter |
| 2D with many sprites, tile maps, scenes | Phaser |
| small 3D | three.js |
| larger 3D with physics and menus | Babylon.js |
| phone-first 3D, or Steam or consoles as the main goal | not the browser |

Judgment, not measured.

## Move a prototype without changing it

1. On a copy of the prototype, add the hook and a plan with `win`. `--only win` records the run in
   `.check/win-replay.json`, with the state at every second. If the rules are a `game` with `step`
   and `restart`, the hook replaces the page's last `requestAnimationFrame(frame)`; `readDevices`
   stands for the page's own reading of its keys:

   ```js
   if (new URLSearchParams(location.search).has('test')) {
     window.__game = {
       seed(number) { game.restart({ seed: number }); },
       step(count) {
         for (let i = 0; i < count; i += 1) { readDevices(); game.step(1 / 60); }
         draw(game.state);
       },
       state: () => game.state,
     };
   } else requestAnimationFrame(frame);
   ```

2. Move rules, numbers **and the random generator** unchanged. Copy the recording along and add to
   the new plan: `sameAs: { file: 'test/prototype.json', paths: { hero: 'player' } }`. `paths`
   says what was renamed, old to new, or `null` for what was dropped.
3. `--only "same run"` names the first second and value that differ. Repair the move, never the
   recording. Take `sameAs` out when you change the rules on purpose.

## Layout

- `sim/`: rules. No page, clock, engine or `Math.random`. One step is 1/60 s; chance comes from a
  seed kept in the state.
- `sim/values.js`: every number with its unit. Levels and enemies are data files too.
- `view/`: draws the state, never changes it. In Phaser, `update(time, delta)` calls
  `frame(delta / 1000)`, and Arcade bodies only draw.
- `platform/`: input by action name, save, one adapter per portal.

## The hook

With `?test` in the address the clock stands still and the page offers `window.__game`:

| Call | Must do |
|---|---|
| `seed(n)` | start a new run; every later run uses this seed too |
| `step(n)` | take the input, run n fixed steps, draw |
| `frame(ms)` | what one display frame of that length does, catch-up limit included |
| `state()` | plain data with `phase` (`ready`, `play`, `won`, `lost`) and `tick` |
| `saved()` | the progress as the game holds it now |

It appears once everything is loaded, never without `?test`. A "restart" step returns the fresh
state without advancing it.

## The plan file

`check.plan.mjs` describes the game; the starter's is the model.

- `keys`: action name to key code; a touch game needs some too, for simulated players. `begin`: actions tapped first if there is a title screen.
- `controls`: one line per control: what is held or dragged, which value it changes, which way.
- `win(state)` and `lose(state)` return the actions held for the next tenth of a second.
- `seeds`, `seconds`, `rules`, `save.key`, `save.old` with the expected values of each old save.
- Optional: `site` (folder with the built game), `firstDownloadMB` (5), `ignore` (paths a restart
  may keep), `gpu: true` when only a real graphics card counts, `unitTests` if `node --test` is not
  your runner. Vitest, not run here: `['node_modules/vitest/vitest.mjs', 'run']`.

Let a second agent write `win` from goal and state alone: a player built from the rules repeats
their mistakes.

## Run it

```text
node "<skill>/scripts/browser-check.mjs" <project>
node "<skill>/scripts/browser-check.mjs" <project> --site dist
node "<skill>/scripts/browser-check.mjs" <project> --only win,restart
```

`--only` after a small change never counts as a pass. Before "done", the whole run.
It uses an installed Chrome or Edge, otherwise `--chrome <path>`, and runs without internet.
Results are in `.check/`: log, `check-result.json`, pictures, the winning run. Before the first
PASS on a computer counts: `first-run.md`.

| Check | Finds |
|---|---|
| unit tests, pure rules | wrong rules, hidden chance or clock |
| first visit | dead loop, missing files, letter case, absolute paths, outside servers, size |
| without WebGPU, phone size | games that need one browser or one screen |
| control, focus loss | keys that do nothing or stay down |
| win, loss | ends nobody reaches, a run that differs with the same seed |
| same run as before | a value that changed while the prototype moved |
| restart | values left over, a key held across the change of screen |
| frame rates | other speed at 30, 60, 144, 240 Hz; a hidden tab that catches up |
| save | lost, old, broken, newer and blocked saves |

Then look at the pictures yourself.

## False successes

| Looks fine | Really | Counter-check |
|---|---|---|
| picture is right | keys change nothing | state before and after |
| 60 frames in a test | the clock was stepped | visible window on a weak device |
| second start is fast | shaders and files were cached | empty browser profile, older phone |
| WebGL works in the test | software drew it | graphics name in the log, `gpu: true` |
| dev server works | it forgives letter case | `--site dist` |
| build exits 0 | Vite does not check types | `tsc --noEmit` before the build |

## Left for people

Fun, difficulty, touch feel, sound, heat, real frame rate, a real iPhone. Name these.
