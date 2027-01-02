# Screens, HUD, text and numbers

Contents: before you draw, screens to check, what stays on the HUD, visual order, thumbs, text,
numbers, color, lists.

"Starting value" marks a number that comes from one project or from judgment. Change it when your
own test says otherwise.

## Before you draw

1. **A table of information and decision**, one row each: what is shown, which decision it helps
   with, how often, where. A row without a decision leaves the screen. Nothing is drawn before the
   table stands.
2. **A draft in gray**, in the game, with real words and real numbers. If the main button and the
   danger are not found in gray, color will not repair it. Color comes after that.
3. **Every state of a window before its look**: empty, one, full, too long, loading, no connection,
   cannot afford. The empty state is the first one a new player sees.

## Screens to check

Take the rows of the devices the game is for, and write down which ones you left out.

| Screen | Points | Look for |
|---|---|---|
| Small phone | 667 x 375 | Everything. In Roblox about 317 points of height are left under the top bar |
| Phone | 844 x 390, once plain and once with a notch | Elements at the left and right edge |
| Large phone | 932 x 430 | Holes, stretched panels |
| Small tablet | 1024 x 600 | Which layout it gets: it is a touch device, but no phone |
| Laptop | 1366 x 768 | Hover, keyboard focus |
| Large screen | 1920 x 1080, 4K when supported | Text of 18 px and more, at 4K 36 |
| Handheld PC | 1280 x 800 | Everything by gamepad |
| Television | 1920 x 1080 | Text of 26 px and more, the outer 5 %, everything by gamepad |

Each size in the states that go wrong together, not only at rest: HUD in a fight with every
element on, each window, a dialog on its window, the longest language with the largest text
setting, an inventory with 0, 1 and 300 items, a balance of 1,234,567,890.

**A scale is not a layout.** One global scale turned 15 points of text into 5 on a phone in one
project. Work out the lowest scale from the smallest text and the smallest button
(`Theme.scaleFor`), and when the window does not fit at that scale, give the phone its own
arrangement: pages instead of panes side by side, tabs as a strip that scrolls sideways, fewer
columns, one main button at the bottom.

**Measure what is drawn**, after every scale. A property that says 14 proves nothing.

## What stays on the HUD

Ask of each element: does the player decide something with it every few seconds? Yes: it stays. No:
it opens on demand, or shows itself for 2 to 3 seconds when it changes.

- Count the permanent elements first and write the number down. At most 7 on a phone and 10 on a
  large screen (starting values). A game that sits above that needs elements removed, not smaller
  ones.
- A number stands beside what it describes: ammunition at the weapon, damage at the enemy, the
  price on the button that spends it. The balance is visible wherever something costs.
- The middle of the screen belongs to the game. Corners fill up first: name an owner for each.
- **The check warns** when the HUD covers more than 20 % of the screen, or more than 5 % of its
  middle, which is 40 % of the width and of the height. Plates that are mostly see-through do not
  count, their text does. Both are judgment: a strategy game may need more
  (`--limit hudShare=0.3`), an action game less.
- Every button that hides the HUD has a visible way back that works by touch.
- Damage numbers: at most 12 at once, hits within 0.55 seconds merged into one (starting values).

**Give each corner slots, in one table**, with what may be there at the same time. Overlaps come
from pairs nobody saw together, such as the boss bar and the quest tracker. The table names, per
slot, what wins and where the loser goes. The check has to run through the game's own placement
code, not through a copy of it.

## Visual order

Go through this with a picture of each screen open, first in gray and blurred or at a fifth of its
size, then in color. Write one sentence per point, also when it is fine.

1. **One thing first.** Name what the eye meets first. Is it what the player decides here? On the
   HUD that is the danger or the goal, in a window the main action, never the close button.
2. **One main action per window.** It alone gets the strong color; the others are quiet plates. Two
   equally loud ones make the player read both. Danger gets its own color and is not the loudest.
3. **Near means related.** The gap inside a group is at most half of the gap between groups, such as
   8 and 24. Lines and boxes come only after distance has failed.
4. **Same job, same look.** Every "Buy" has the same size, color and place in its card. What looks
   the same must do the same.
5. **Few steps, far apart.** Three text sizes and two weights carry a window. Sizes that differ
   by less than a quarter read as a mistake: make them equal, or clearly different.
6. **Shared edges.** Labels in one column start at the same line, numbers end at the same line.
7. **Calm at rest.** Without news, nothing glows or moves. Then a change is seen.

The check helps with three of them, as warnings: `uneven-size` (neighbors that are almost equal, or
the same job in two sizes), `uneven-gap` (three or more neighbors with gaps that are almost equal)
and `two-mains` (two strong buttons of about the same size on one plate). It leaves clear differences
alone, since they are usually meant. Mark what does the same with a job, `data-ui-job="buy"` or the
attribute `UiJob`. The numbers in this section are starting values from judgment.

## Under the thumbs

Bottom left and bottom right belong to the movement and jump controls. Your own action buttons
form an arc around the jump button, at least 8 points apart. A thumb also hides what lies under
it: no health, timer or message there. Zones for Roblox: `UiCheck.zones`, explained in `roblox.md`.

## Text

- 12 points drawn is the floor, 14 the aim for anything that gets read, 16 for sentences.
  These are numbers for a phone in the hand; monitor and television need more: `pc-and-tv.md`.
- **Short words grow most in a translation**, a button to twice its length and more, and one long
  word cannot wrap: "Benachrichtigungen". Let the box grow, wrap at two lines, and only then shorten
  the wording. Test buttons at twice the length. More in `languages.md`.
- Test the longest language and the largest text setting **together**. One at a time passes.
- Never cut a price, a count or the verb on a button. A player's name may end in "…", when the
  whole name can be opened.
- Sentence case. Whole words in capitals are slower to read and wider.
- Text that stands on the moving world needs a plate or an outline. Judge it over white and over
  black: white text without either has a contrast of 1 : 1 in front of a bright sky. A black plate
  needs an opacity of 0.54 before white text reaches 4.5 : 1 over white, a dark blue-gray one
  (28, 32, 44) about 0.62.
- Outline about 8 to 12 % of the text size (starting value). More closes the holes in 6, 8 and 9.

## Numbers

`NumberFormat.luau` cuts off instead of rounding. Rounding shows 999,950 as 1M, and the player
then cannot pay a price of 1M. The bugs it avoids, for ports to other languages:

| Input | Common wrong output | Cause |
|---|---|---|
| 160,000,000 | 16M | Zeros removed from the end of a whole number |
| 999,950 | 1000K | Rounded after the unit was chosen |
| 1,150,000 | 1.14M | 1.15 * 100 is 114.99… in floating point |

Short on the HUD, in full where a decision depends on it (confirming a trade, a long price).
Digits of equal width, or a box as wide as the widest number, so that the row does not jump.
German: 1.234.567 and 1,23 Mrd.; keep K, M, B only if the game uses them in every language.

## State by more than color

Every state shows in two ways: color plus an icon, a word, a shape or a position. Rarity gets its
name, team colors a symbol, "cannot afford" the missing amount, a selected tab a bar. Check by
looking at a gray screenshot: can you still tell which tab is open and which button is disabled?
Contrast: 4.5 : 1 for text, 3 : 1 for text from 24 points (bold from 19) and for icons that carry
meaning. On a monitor and a television, "large" starts higher.

## Lists

Up to about 100 rows: build them all. Up to about 500: reuse the rows. Above that: create only the
visible ones (all estimated; measure on the weakest phone). Always: an empty state that says what
to do, a search or filter from about 30 items, and the scroll position kept when a detail closes.
