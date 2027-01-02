# Monitor, television, play without a mouse

Contents: text sizes, on a television, without a mouse.

## Text sizes

The smallest text, counted **from the lowest to the highest edge of the letters** in a screenshot,
not as the font size in the engine. From Xbox guidelines 101 and 102, which are guidance and not a
condition for a store:

| Where | At 1080p | At 4K | Counts as large from (1080p) |
|---|---|---|---|
| Television, console | 26 px | 52 px | 52 px |
| Monitor | 18 px | 36 px | 36 px |
| Steam Deck, 1280 x 800 | 9 px never less, 12 px advised (Valve) | | |

- **Font size is not letter height.** A label set to 26 usually draws letters that are lower.
  Measure one word with both a tall and a low letter, such as "Highly", in a screenshot at full
  size, and work out the factor for this font once.
- Letters inside button symbols and on icons count too. They are the ones everybody forgets.
- Contrast 4.5 : 1, large text 3 : 1, measured at the **worst** spot of the background. Text on a
  disabled button also needs 3 : 1, and `ui-check.mjs` does not judge disabled ones: look yourself.
- Let the player enlarge text up to 200 % without losing content; the layout must reflow, not
  scroll in two directions. A line holds at most 80 characters, a block has a line spacing of 1.5.
- **Trap, pixel fonts.** A font 5 px high on a 320 x 180 canvas is drawn 30 px high at 1080p and
  passes everywhere. On 640 x 360 the same font is 15 px and fails everywhere. Decide the canvas and
  the font together.
- On a phone this skill accepts 12 points, which is a floor from practice. The same guideline asks
  for far more there (18 px at 100 DPI, about 4.6 mm). So offer a larger text setting on phones.

In a dump, `"touch": false` means a monitor; set `"view": "tv"` for a television and
`"view": "pc"` for a handheld PC. The check scales the limits with the short side of the screen.
Where the list leaves out a bar, give the full short side as `short`. With `textHeight` it judges
the letters, without it the font size, and says so.

## On a television

- Keep text and buttons out of the outer 5 % of each side (starting value; Unreal's debug zone
  uses the same 0.9). In a dump at 1080p: `"safe": {"x": 96, "y": 54, "w": 1728, "h": 972}`.
- One list or one grid per screen. Three panes that need a mouse become pages with the shoulder
  buttons, and the shoulder symbols stand beside the tabs.
- Stand 3 m away, or look at the screenshot at a fifth of its size. What you cannot read there, no
  one on a sofa reads.

## Without a mouse

Play the whole game once with the mouse unplugged: first with a gamepad, then with the keyboard
alone. Start to settings to play to pause to quit, every window, also the error message and the
first start.

1. **A focus from the first frame.** The start screen, each window, each tab. Nothing focused means
   that the pad seems dead. After a mouse move hides the focus, the next arrow press shows it again.
2. **Every button is reached by the arrows alone, and left again the same way.** The stick is only
   a second way. Write the neighbors the engine gives into the dump (`focus` on the screen, `next`
   on the items) and the check walks them: rule `no-way`.
3. **A list goes from the last row to the first, a grid does not.**
4. **Focus survives changes.** When the focused item is sold, deleted or disabled, focus moves to
   its neighbor. This is the fault that appears in every inventory.
5. **The focused row is scrolled into view**, and a held direction repeats: first after about 0.4 s,
   then every 0.1 s (starting values).
6. **The accept button that opened a window does not press a button in it.** Wait for its release.
7. **Symbols follow the last device used**, at once, not after a restart. A mouse that lies still
   and shakes by a pixel must not switch them back: ask for a few pixels of movement.
8. **No hover-only information.** What a tooltip shows, focus shows too.
9. **Typing** opens the platform's keyboard, or is offered as a choice. For its "Verified" badge on
   the Deck, Valve asks for that, for matching symbols, and that the default layout reaches all
   content without any change in the settings.
10. **A lost controller pauses** and says so. A game in the background ignores the pad.
11. Repeated things, such as Back and the tabs, stand in the same place on every screen. A large
    collection has a second way in: a filter or a search.

Report which device pressed the buttons. A call to `grab_focus` or `Select` in a test proves
nothing about the pad; send real input events.
