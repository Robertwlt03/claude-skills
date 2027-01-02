# Checking the page in a browser

Contents: [What it adds](#what-it-adds) · [The players file](#the-players-file) ·
[Running it](#running-it) · [What the findings mean](#what-the-findings-mean) ·
[Without a browser](#without-a-browser) · [Tuning by hand](#tuning-by-hand)

## What it adds

`play-check.mjs` proves the rules and never sees the page. `page-check.mjs` opens the page in the
Chrome or Edge that is already installed, without a window. It presses real keys, puts real
fingers on a phone-sized screen, and compares the state and the picture with a visit in which
nothing was pressed. Then it plays through the page until it has won and lost, and restarts.

## The players file

One more export tells it which key is which. Everything else is the file from `contract.md`:

```js
export const page = {
  keys: {                       // input -> value -> event.code, or a list of codes
    go: { true: ["Space", "Enter"] },
    x: { "-1": "ArrowLeft", 1: "ArrowRight" },
  },
  touch: {                      // input -> value -> [x, y], or [fromX, fromY, toX, toY]
    go: { true: [0.5, 0.5] },   // shares of the window, 0 to 1
    x: { "-1": [0.5, 0.5, 0.3, 0.5], 1: [0.5, 0.5, 0.7, 0.5] },
  },
  restart: "KeyR",              // only if it is not the start key
  accept: {},                   // finding: reason, as in the rest of the file
};
```

- Name every key the page listens to. Only named keys are tried.
- Leave out `touch` if nobody will play it on a phone. Leave out `keys` if it is played by
  touch only; then a finger plays the rounds too.
- If an input takes any number, such as a place on the screen, write a function instead of a
  table: `aim: (value) => [value / 640, 0.5]`.

## Running it

```text
node <path>/page-check.mjs index.html players.mjs --out page-check
```

Step 4 of SKILL.md has the full path. It runs both files as code, so use it on a game you wrote or
read. The browser gets an empty profile and no internet. The pictures `ready`, `play`, `won` and
`lost`, and `phone-ready` and `phone-play`, go into the folder after `--out`, with a log and
`check-result.json`; older ones are deleted first. Exit code 0 means no finding, 1 findings, 2 that
the check did not run.

**Open the pictures.** The script knows that something is drawn, not whether it can be understood.
Ask of each one: where am I, what gets me, what do I do next?

## What the findings mean

| Finding | Usual reason |
|---|---|
| `load` | no `window.game`, or the page opens in the middle of a round |
| `page-error` | an error, a missing file, or a loop that never ends |
| `network` | a font, picture or library from the internet: put it next to the page |
| `start-key`, `dead-key`, `dead-touch` | the name of the key or input does not match, or the listener sits on an element without focus |
| `stands-still` | the page asks for no next frame, or never calls `step()` |
| `frame-rate` | the page hands `step()` a fixed number or milliseconds instead of the seconds since the last frame |
| `blank` | nothing is drawn, or it has the color of the background |
| `unseen` | the state changes and the picture does not |
| `lost-tap` | the page looks at a key once per frame and misses a quick one: call `input()` in the key event |
| `stuck-key` | no `blur` listener that forgets all keys |
| `no-end` | 21 rounds through the page never ended that way: improve `play`, or a key does too little |
| `unseen-end` | nothing new to read after a win or a loss (a text needs a contrast of 3 to 1 to what lies behind it), or the same words for both. If only the picture changes, it is `not run`: look at it |
| `restart` | the key does nothing after the end, the end looks like the start, or the page kept the old `game.state` |
| `outside` | the page is larger than a phone screen: `100dvh`, `object-fit: contain` |
| `tiny-text` | under 11 px on a phone or 12 px in a window of 1280 by 720; a missing viewport tag also does it |
| `text-overlap`, `text-cut` | a text lies on another one, or runs over the edge |

`load`, `page-error`, `start-key`, `stands-still`, `frame-rate`, `blank`, `unseen-end` and
`restart` cannot be accepted. 11 px is the smallest text Apple names for iOS. 12 px is a judgment: 18 px on a full
screen of 1080 lines.

It cannot judge sound, gamepads, other browsers, the speed of a real phone, text drawn by WebGL or
as a picture, or whether a warning is noticed in time. CSS animations run on their own clock and can
hide an `unseen`.

## Without a browser

The first line says `NOT RUN`, and that is no pass. Ask the user for two minutes: open the file,
press each key, lose, restart, switch to another window with a key held down, then open it on the
phone. Put what they saw into the report under their name, not under "checked by script".

## Tuning by hand

Some values can only be found with the hands. `sample/index.html` has a small panel for that: key T,
or `?tune` after the address. One slider per number in the table, from half to double, with the
comment of that line as its label. It works while you play, a restart keeps the values, and "Copy
changes" gives the lines for the table.

- Offer it when the user keeps asking for "a bit more" of something. It takes one line in the rules
  (`game.tuning` is the table the rules read) and the last script block of the sample.
- Write the copied lines into the table, then run both checks again. A value that feels right to the
  one who built it can still be too hard for everybody else; the strangers decide.
- Take the panel out before strangers play.
