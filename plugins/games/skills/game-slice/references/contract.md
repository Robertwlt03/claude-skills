# The test handle and play-check.mjs

Contents: [The idea](#the-idea) · [The handle](#the-handle) ·
[The players file](#the-players-file) · [Running it](#running-it) ·
[What the findings mean](#what-the-findings-mean) · [Reading the table](#reading-the-table) ·
[What it cannot see](#what-it-cannot-see) · [The sample](#the-sample)

## The idea

The rules of the game are one function without a page: no drawing, no clock, no `Math.random`. The
page calls it with real time and real keys. The script calls it with made-up time and simulated
players, and plays hundreds of rounds in about a second.

Build it this way from the first line. Pulling the rules out of finished page code later costs
more than writing them apart.

## The handle

```js
function createGame({ seed = 1, tuning = {} } = {}) {
  // ...
  return game;
}
const game = window.game = createGame({ seed: Date.now() }); // in the page
```

| Part | Must do |
|---|---|
| `game.state` | Plain data: numbers, texts, lists, tables. No functions, no page elements, no `Map`, `Set` or class, no links in a circle, never `NaN`. `Infinity` is allowed. |
| `state.phase` | `"ready"`, `"play"`, `"won"` or `"lost"` |
| `state.time` | Seconds played. Stands still outside `play`; the script checks that. After `won` or `lost` nothing in the rules may change the phase but a restart. |
| `game.step(seconds)` | Lets the time of one frame pass. Collects it, and runs the rules in fixed ticks. Takes at most 0.25 s of a longer frame. |
| `game.input(name, value)` | Notes what is pressed. A tap stays noted until a tick has used it. Called on every change, and often again with the same value. |
| `game.restart({ seed })` | Gives exactly what `createGame({ seed })` gives, title included, also in the middle of a round. The page may press start right after it, so that one key is enough. |

The fixed tick, and the three lines most often wrong in it:

```js
game.step = (seconds) => {
  rest += Math.min(seconds, 0.25); // a hidden tab comes back with minutes
  while (rest >= TICK) {           // several ticks on a slow screen, none on a fast one
    rest -= TICK;
    tick();                        // moves by TICK, never by `seconds`
  }
};
```

- Restart may put a new object into `game.state`. So read `game.state` again in every frame; a
  page that stored the old object goes on drawing the old round.
- `input` is called when something changes, and may be called again with a value that has not
  changed: the script does so about ten times a second. A key that is held must not count as many
  presses. If only the press matters, compare with the last value: `if (value && !held) tap = true`.
- Things that last one frame (a sound to play, a flash) go into `game.events`, not into the state.
- `rest`, pressed keys and timers live outside the state, so the restart has to clear them too.
- A best score may survive a restart: name it under `keep` in the players file.
- Take a tick of 1/60 or 1/120 second. The script measures the tick from `state.time`.
- No clock and no `Math.random` in the rules. In the script both stop with a finding. `new Date()`
  with a given date is fine.

The script finds the rules in `<script id="rules">` of an HTML file (also with `src`), in a plain
`.js` file, or in an `.mjs` file that exports `createGame`. An `.mjs` file is loaded like any
module, so a clock read while it loads, or stored in a variable there, is not noticed.

## The players file

It says what can be pressed and how a sensible person plays. Write it for each game anew:

```js
// players.mjs
export const inputs = { move: [0, -1, 1], jump: [false, true] }; // the resting value first
export const start = { jump: true };  // what leaves "ready"; let go again at once
export const taps = ["jump"];         // short presses, from `inputs`: two ticks, then let go
export const ends = ["won", "lost"];  // leave one out if the game does not have it
export const seconds = 120;           // a round is cut off here
export const keep = ["best"];         // top parts of the state a restart may keep
export const accept = {};             // finding: reason, for one you mean
// export const page = { keys, touch } // for page-check.mjs, see page.md
export function play(state, { random, memory }) {
  return { move: state.player.x < state.goal.x ? 1 : -1 }; // what is not named rests
}
```

`play` may press only names from `inputs` or `start`; another name ends the check. Without `taps`
the check `lost-tap` does not run, and the report says so. `play` decides
from what a player sees. It must not look at hidden values, such as where the next
enemy will appear. It is asked about ten times a second, and what it returns is held until the next
time, except for `taps`. The script makes three players out of it: they see a state that is 0.1,
0.3 or 0.5 seconds old, and miss 0, 10 or 30 % of their decisions. These are starting values, not
measurements of people. Two more need no `play`: one does nothing, one presses at random. Chance
comes from `random()`, and what `play` wants to remember goes into `memory`.

## Running it

```text
node <path>/play-check.mjs index.html players.mjs --seeds 20 --out check
```

Step 4 of SKILL.md has the command with its full path. Take that one.

It runs both files as code, so point it only at a game you wrote or read. Without `--out` it writes
nothing. With it, the full list and `check-result.json` go into that folder, and older ones there
are deleted first. The first line is the verdict, such as `PASS  play-check  17/17`, the last one
names the log. A run that takes longer than two minutes is stopped with a finding. Exit code 0 means
no finding, 1 findings, 2 that the check did not run: a file is missing or does not fit the
contract.

Lines with `accepted`, `note` and `not run` do not change the verdict, but they belong in the
report. They show what the players file excused, kept or left out, so a pass is never wider than it
is.

## What the findings mean

| Finding | Usual reason | Repair |
|---|---|---|
| `contract` | a part of the handle is missing, the state is not plain data, time or phase move on outside `play`, or the phase takes another name or falls back to `ready` | see above |
| `endless` | a loop in the rules never ends, or the check is too big | repair the loop at the named seed and time; fewer seeds or a smaller state |
| `clock` | the rules read the time of day | count time in `step` |
| `crash` | rules touch `document` or `window`, or a real error | move page code out of the rules |
| `broken-number` | division by 0, length of a zero vector, a missing tuning value | guard the place, not the symptom |
| `restart` | a key, a timer, a pace or a rest of time survives, or a counter that waits for a later round: one game is restarted 30 times, and the note says how many it was; the message says when it shows | clear it in the one function a new game uses too |
| `frame-rate` | movement per frame, or by frame time | fixed tick |
| `hitch` | no cap on a long frame | `Math.min(seconds, 0.25)` |
| `random` | `Math.random`, or something else that differs between two games with one seed | chance from the seed |
| `growth` | shots, trails or enemies are never removed | remove them when they leave the field |
| `dead-input` | the name does not match, or the input, or one value of it, does nothing half a second into the round | rename it, or accept it with the reason |
| `lost-tap` | press and release fall between two ticks | note the press until a tick used it |
| `no-win`, `no-loss` | out of reach, too easy, or `play` is too weak | watch one run first, then tune |
| `no-threat` | nothing comes for a player who stands still | the core sentence has no "while" |
| `plays-itself` | the win comes without a decision | tie the win to the verb |
| `skill-flat` | chance decides, or `play` is no better than chance | improve `play` once; if it stays, the game lacks a decision |
| `sudden-loss` | the good player is out within 3 seconds | a calm start, a warning before the first threat |

`contract`, `endless`, `clock`, `crash`, `broken-number`, `restart`, `random` and `frame-rate`
cannot be accepted. The others can, with a reason in words that a reader understands.

## Reading the table

```text
player    won  lost  open  median s  middle half s
idle        0   100     0       9.1  4.4 to 13.9
random      0   100     0       8.7  4.3 to 19.1
slow        4    96     0      24.4  10.0 to 34.0
average    38    62     0      29.3  19.1 to 35.0
good       74    26     0      24.5  20.4 to 26.8
```

This is the sample below with 100 seeds. Look for three things:

- **A staircase.** Each line does better than the one above. That shows there is something to get
  better at. It does not show that getting better is fun.
- **The spread.** The middle half says how much luck a seed carries. If it is wider than the
  distance between two players, luck is stronger than skill.
- **Open rounds.** Many of them mean that the game can stand still.

As a starting value for a first try, let `average` win a third to a half of the rounds. Real
people are usually worse than that in round one, because they do not know the rules yet.

Change one tuning value, run again, and compare the lines. Do not tune until the table looks
pretty; people decide.

## What it cannot see

The page, drawing, sound, touch, gamepad, text sizes, whether a warning can be seen, and fun. Keys,
touch, pictures and text sizes are the work of `page-check.mjs`, see `page.md`. The rest needs
hands and eyes.

## The sample

`sample/index.html` with `sample/players.mjs` is a complete small game that passes: carry shells to
the boat before the sea takes the beach; each shell makes you slower. It shows the split between
rules and page, tuning with units and by address (`?walkSpeed=120`), keyboard, touch and gamepad,
pause when hidden, sound after the first input, a restart with one key, and a panel for tuning by
hand (key T).

Read it for the structure. Do not copy its beach, its values or its look into another game: they
fit this one question ("Is it fun to carry one more although the water comes?").

---

Parts adapted from the notes "A 2D Engine in a ScreenGui - Game Loop Entities and Rendering" of the fwjelaa vault, © 2026 fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened, reworded, checked against the official documentation. Not reviewed or endorsed by fwjelaa.
