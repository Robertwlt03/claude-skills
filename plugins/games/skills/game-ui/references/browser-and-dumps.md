# Browser games, the list every engine writes, and the real phone

Contents: browser, by hand, canvas and the format of the list, the test on a real phone.

`ui-check.mjs` judges any list of rectangles by the same rules.

## Browser

One command for an interface made of HTML elements:

```bash
node ui-measure.mjs index.html --devices phone,upright,pc --hud \
  --state "shop=document.querySelector('#open-shop').click()"
```

It needs Chrome or Edge, opens the page in a hidden window at every size of the named devices, and
does this for the page as it loads and for each `--state`, which is a name and the code that leads
there. It measures each twice, as it is and with longer, accented text, keeps a picture of each in
`ui-measure/`, and ends with the verdict of `ui-check.mjs`. The phone with a notch is one of the
sizes. Give a file, or the address of the project's own server when the game is built first. A
state that needs more time gets `--wait 1500`.

- `--hud` says that the page as it loads shows the HUD and no window. Only then can the check say
  how much of the game it covers. Leave it out when a menu comes first, and mark the HUD by hand.
- `upright` belongs in the list unless the game says "turn your phone", and then that message needs
  checking too.
- **Open the pictures.** The check knows sizes, not whether something looks good.
- The longer text is put back within the same step, so nothing of it is drawn. A page that watches
  its own text (`MutationObserver`) hears of the change all the same.

## By hand

1. Put `ui-dump.js` into the page: paste it into the console, or let the project's test browser add
   it. `uiDump("shop open")` returns what is drawn right now, `uiDump("HUD", { hud: true })` marks
   the HUD, `{ stretch: true }` measures with longer text.
2. Take one dump per size and state, put them into one JSON list, and run `node ui-check.mjs
   dumps.json --devices phone,pc`. Name every device the game is for: `phone`, `upright` (a phone
   held upright), `tablet`, `pc`, `deck`, `tv`. A size that is missing, or was measured as another
   device (a phone's size with a mouse), is then exit code 2, not a pass. Exit code 1 means
   findings; 2 also means a file that cannot be judged, with the place and the reason. All
   findings stand in `ui-check.log` beside the dump.

Take dumps with touch emulation on for the phone sizes: `(pointer: coarse)` decides whether 44 or
24 points count, and whether the text limits are those of a phone or of a monitor. For a television:
`uiDump("menu", { view: "tv" })`. Mark areas for thumbs with `data-ui-zone="stick"`, buttons that do
the same with `data-ui-job="buy"`, and what is meant with `data-ui-skip="uneven-size"`.

What to know:

- The page needs `<meta name="viewport" content="width=device-width, viewport-fit=cover">`, or
  `env(safe-area-inset-*)` stays 0 and a notch cannot be respected. By hand, an emulated phone
  usually reports 0 as well; `ui-measure.mjs` sets a notch of 59 points on both sides and 21 below.
- `<dialog>` with `showModal()` brings focus, Escape and an inert page behind it. Use it before you
  build your own. The dump then judges only the open dialog.
- A gamepad does not move focus in a page. The Gamepad API only gives button values, so the game
  has to move focus itself.
- `height: 100vh` can lie under the browser's bars on a phone; use `100dvh`.
- `touch-action: manipulation` on buttons stops the zoom on a double tap, `touch-action: none` on
  the game area stops scrolling.
- `prefers-reduced-motion` applies to scripts and canvas as well, not only to CSS.

What the dump does not see: text over a sibling instead of a parent (it takes the parents' colors),
opacity of parents, colors outside `rgb()` (reported as "look yourself"), pseudo-elements, and
what lies inside an iframe or a shadow root. What covers what follows `z-index` and the order in
the page; layers that only a transform or an opacity creates are not taken into account.

## Drawn on a canvas

There is nothing to read in the page, so the game writes the list from its own buttons and labels:

```json
{
  "screen": { "name": "HUD in a fight", "w": 667, "h": 375, "touch": true,
    "safe": { "x": 0, "y": 0, "w": 667, "h": 375 },
    "zones": [{ "name": "stick", "x": 0, "y": 215, "w": 160, "h": 160 }] },
  "items": [
    { "id": 1, "name": "shop", "x": 600, "y": 12, "w": 48, "h": 48,
      "button": true, "named": true, "focusable": true },
    { "id": 2, "parent": 1, "name": "shop label", "x": 606, "y": 28, "w": 36, "h": 14,
      "text": "Shop", "textSize": 14, "color": { "r": 255, "g": 255, "b": 255 },
      "backs": [{ "r": 28, "g": 32, "b": 44, "a": 1 }] }
  ]
}
```

All positions in CSS pixels as drawn, not in the canvas's own pixels. **The order of the list is the
order of drawing**: a later item lies on top. Add plates that hide something, such as a boss bar,
with `"panel": true`, and pictures with `"picture": true` as well.

A button needs `named` (it has words) and `focusable`, a text needs `textSize` and `color`. Every
color is `{ "r", "g", "b" }` from 0 to 255. Optional: `id`, `parent`, `cut`, `disabled`, `bold`,
`outline`, `unlimited`, `textHeight` (from the lowest to the highest letter edge), `order` with
`group`, `job` (buttons with the same one should look the same), `skip` (a list of rules left out on
purpose). On the screen: `hud` (only the HUD is there, no window), `view` (`phone`, `pc`, `tv`)
and `short`, the short side of the whole screen when `w` and `h` leave out a bar. A value
that is missing, wrong or unknown is refused, since a rule would otherwise pass without a word.
`backs` starts with the nearest plate; leave it empty for text on the world. For players who use a
screen reader, a canvas needs real HTML buttons beside it.

**The way without a mouse** is judged when `screen` has `focus`, the id of the button focused first,
and every button has `next`, the list of ids the four arrows lead to from there. Take both from the
engine, never from the plan. A dump from a page has neither, so the game's own code, which moves the
focus there, writes them. `"focus": null` says that nothing has the focus, which is a finding. A
television dump with buttons and no `focus` at all ends with exit code 2.

## The real phone

An emulator proves size, not touch. It cannot show that a thumb hides the timer, that the button
needs a stretch, or that the text is hard to read in the sun. Ask the user for ten minutes, and
give them this list:

1. Smallest phone at hand, held with both hands, in the orientation of the game.
2. Play three minutes, one fight included. Which button did you miss or press by accident?
3. Without moving your grip: can you reach every fight button? What does the left thumb hide?
4. Open every window and close it again with your thumb. Does the notch or a round corner cut
   something off?
5. Tap a buy button quickly three times. How often did it react?
6. Set the text to the largest size in the system or the platform's settings, and open the shop
   again.
7. Brightness at half, outside or at a window: read the HUD.
8. With a gamepad, if the game supports one: put the phone down, then open, use and close each
   window without touching the screen.

Until someone has done that, the report says "size checked, touch not tested".
