# Windows, buttons, motion and buying

Contents: which window may open, keys and focus, buttons, motion, messages, settings, buying.

## Which window may open

`Windows.luau` holds these rules in one place. In another engine, port the module with its tests:
it is plain logic without any engine calls.

| Who asks | Nothing open | A window is open | Fight, death, cutscene, tutorial |
|---|---|---|---|
| Player pressed a button | Opens | Waits, comes next | Opens |
| Dialog of a window (`over`) | Refused | Opens on its own window only | Opens |
| Game (reward, news) | Opens | Waits, dropped after 20 s | Waits; after a death 8 s more |
| Anything that ends in a payment | Only from the player's press | Only on its own window | Refused, never kept for later |

A dialog the game itself wants to show on a window waits in a fight and then comes on that window
only. When the player asks for something the game already has in line, it becomes the player's.
20 and 8 seconds are starting values. When a fight begins, an open purchase dialog closes; nothing
was charged at that point.

Search the project for every place that shows a window. Each one goes through the manager, also
the daily reward and the "starter pack" that somebody opens with a timer. One that goes around it
is enough to bring the overlaps back.

The functions you hand in may wait, throw, and open or close windows themselves. When opening
fails, the window is closed again, the next one gets its turn, and `open()` returns "refused" with
the reason. Look at that answer; do not assume that the window is there.

## Keys and focus

- One key closes the top window, and only that: Escape in a browser, Godot and Unity, B on a
  gamepad, the back button on Android. In Roblox, Escape opens the platform's own menu, so the
  game needs B and a visible close button.
- `closeTop()` returns whether something closed. If yes, the key must not reach the game as well.
- Opening moves focus to the first useful element; closing puts it back where it was. Without this
  a gamepad player is stranded after the first window.
- Focus stays in the open window. The pad must not reach a HUD button behind it.
- Focus is visible: a ring or an outline, not only another shade. The whole list for play without a
  mouse stands in `pc-and-tv.md`.
- Every window has a visible close button of at least 44 points, inside the safe area at every UI
  scale, in the same corner everywhere.
- Show the button names of the device in use, and change them when the player changes the device.

## Buttons

`Button.luau` has the states rest, hover, pressed, loading, slow and disabled. What goes wrong:

- **A button fires twice** when the lock is set after the answer instead of before the request, or
  when an error leaves the function before the lock is released. The server checks again anyway,
  with an id per request: the lock on the client only protects from a double tap.
- **Loading never ends.** After 15 seconds the text says that it takes longer, not that it failed.
  The answer can still come, and "failed" makes the player pay twice.
- **The button shrinks when pressed**, its edge leaves the finger, and the tap is lost. Move a
  child or change the color; the pressable area stays as it is.
- **Disabled without a reason.** Say what is missing: "50 coins missing". A shop button that costs
  too much stays pressable or shows the missing amount.
- Fighting and movement react on press, menus on release, so that a finger can still slide off.
- A new window's main button takes presses only after about 0.3 seconds (starting value), and it
  does not lie where the finger just was. Otherwise the second tap of a double tap buys something.
- The verb stands on the button: "Sell 3 swords", not "OK". When it cannot be undone, the first
  focus is on Cancel, and the text says what is lost.

## Motion

| What | Seconds (starting values) |
|---|---|
| Answer to a press | 0.06 to 0.12 |
| Window in | 0.18 to 0.30 |
| Window out | 0.10 to 0.18, always shorter than in |
| Anything while navigating | never above 0.6 |

Closing works from the first moment, also while the window moves in. With reduced motion, the
window appears at once or fades; a shorter slide is still a slide. Nothing on the HUD moves
without a reason, since movement is how
the player is told to look there.

## Messages

Two to three at once on a phone, four to five on a large screen, at most ten waiting (starting
values). The same message again raises a counter ("Wood x12") instead of adding a line. Old ones
are dropped, not shown late. A message is never the only place where a loss or a payment is noted.

## Settings

Text size (0.8 to 2, limited so that the close button can always be reached), reduced motion,
screen shake, flashes, the pause on a hit, volumes apart from each other, button layout for touch,
a way to reset. The platform's own settings are the starting value; what the player picks in the
game wins and is saved. `Settings.luau` and `settings.mjs` do this: `wiring-and-settings.md`.

## Buying, and children

Design rules, not legal advice. A large part of the players of many games are minors.

- The price with its currency stands on the button **before** the press, and the platform's own
  dialog comes right after it. No own "are you sure" in front of a real-money dialog.
- Close and "No thanks" are as easy to see as Buy: same size of target, readable, there from the
  first moment.
- No countdown that starts again, no "only 2 left" that is not true, no sad character when the
  player says no, no purchase button where a harmless one was a second ago.
- Buying again takes a new press. Nothing is preselected that costs more.
- "Thank you" appears when the item has been granted, not when the dialog closes.
- **Paid random items** (Robux, or a currency bought with Robux, in Roblox): all possible results
  with their real chances in percent, shown before the purchase, adding up to 100 %. A clearly
  labeled "Details" view is allowed, a bare info icon is not enough. Luck boosts change the numbers
  shown. Where the platform says that they are restricted for this player, hide them, or offer the
  item directly.
- **PEGI, for games submitted since June 2026:** paid random items 16 by default, sometimes 18.
  Offers limited in time or number 12. Rewards for coming back, such as daily quests, 7, and 12 when
  a player loses something by staying away. So a daily reward alone can change a rating, and a
  streak that resets changes it more. Tell the user when a wish leads there.

If the user asks for a trick from the list above, say in one sentence why it is a problem, build
the honest version, and leave the decision with them.
