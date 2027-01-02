---
name: game-ui
description: Builds and repairs a game's interface (HUD, shop, inventory, settings, dialogs, touch controls) so it works on the screens the game is made for (a small phone, a monitor, a television), with touch, mouse or only a gamepad. It has code for Roblox, browser games, Godot, Unity and Unreal. It measures the interface as drawn and lists overlaps, cut or tiny text, small targets, elements under the thumbs, the notch or the top bar, weak contrast, words that break the layout in another language, and buttons a gamepad cannot reach. It also finds labels nobody writes to and windows nothing opens, and brings tested modules for windows, buttons, numbers, a theme and settings. Use it whenever a game's interface is planned, built, fixed or judged, such as "make a shop for my Roblox game", "my HUD is a mess on phones" or "players buy things twice by accident", even when the user does not name the skill. Not for websites or apps that are no game, not for how a jump or a hit feels, and not for drawing icons.
---

# Game interface

An interface is built on a large monitor, with a mouse, in English. It is used on a phone in a
fight, or from a sofa with a gamepad. So its builder does not see most faults: text at 5 points, a
boss bar on the quest list, a menu the gamepad never enters. This skill measures them.

## Ground rules

- **Hardest screen first.** For a game on phones that is 667 x 375 points with touch. For one that
  never runs on a phone it is the smallest monitor or the Steam Deck, and the television for text.
  Every state. What works there gets more room elsewhere; the other way round it breaks.
- **Measure what is drawn, never what is set**, after all scales:

  | | Text at least | Target at least |
  |---|---|---|
  | Phone, tablet | 12 points, better 14 | 44 points |
  | Monitor at 1080p | 18 px high | 24 px |
  | Television at 1080p | 26 px high | focus you can see from 3 m |

  And everywhere: no overlaps, nothing under the thumbs or the platform's own buttons.
- **Remove before you shrink.** What the player does not need every few seconds opens on demand.
- **One gate for windows.** Every window goes through the same manager, the daily reward too. A
  purchase opens only from the player's own press, never on top of a fight.
- **Honest selling.** Price before the press, a visible way out, no false hurry, real chances
  shown for paid random items. Asked for a trick, name the problem and build the honest version.
- **Repair what is there.** Keep the project's look, names and way of building. No second theme or
  window manager beside an existing one.
- **Nothing leaves the project.** Do not publish, upload, commit or push unless the user asks. Ask
  before installing software or spending money.

## Steps

1. **Read the project**: engine, how the interface is built (by hand, by code, a framework), the
   existing theme and window code, devices, orientation, languages. Search for every place that
   opens a window or starts a purchase. When nothing names the devices, take what the input
   code points to, and say so. Roblox and browser:
   `node "${CLAUDE_SKILL_DIR}/scripts/ui-wiring.mjs" <project>` lists names, labels and windows that
   nothing is connected to. These are leads; `references/wiring-and-settings.md` explains them.
2. **List information, decision and states**, as a table: what is shown, and what the player decides
   with it. Write down what can be visible at the same time, such as boss bar, quest list and
   dialog, and the empty and the full state of every window.
3. **Measure first**, with the plain HUD marked as `hud` and every text once longer (`stretch`).
   - Browser, HTML: `scripts/ui-measure.mjs <page> --devices phone,pc --hud` opens every size in
     Chrome, takes pictures and judges. More in `references/browser-and-dumps.md`.
   - Roblox: `scripts/UiCheck.luau`, as `references/roblox.md` says.
   - Canvas, Godot, Unity, Unreal: a list as in `references/browser-and-dumps.md`, with the dump in
     `references/godot.md`, `unity.md` or `unreal.md`; then
     `scripts/ui-check.mjs dumps.json --devices phone,tv`.
   - Engine not at hand: calculate the rectangles for the hardest screen from the code, run
     `ui-check.mjs` on them, and call them calculated.
4. **Arrange**: what stays, what opens on demand, one table of slots, the phone's own layout, room
   for long words and big numbers. Something new is first a draft in gray. Read
   `references/screens-and-hud.md` before you place anything, go through its visual order with
   the picture open, and read `references/languages.md` for a second language.
5. **Windows, buttons, buying**: read `references/windows-and-buying.md` before you touch any of
   them. In Roblox, copy what the project lacks from `scripts/`: `Windows.luau`, `Button.luau`,
   `NumberFormat.luau`, `Theme.luau`, `Settings.luau`; for a browser `settings.mjs`. Elsewhere,
   port the logic together with its tests.
6. **Make it reachable without touch and without a mouse**: first focus, a way to every button with
   the arrows alone and back again, focus back after closing, B or Escape closes the top one,
   reduced motion and text size respected. For a monitor, a television or a gamepad, read
   `references/pc-and-tv.md`.
7. **Measure again**, all screens and states, until no finding is open. Warnings (share of the HUD,
   uneven sizes and gaps, two main buttons) ask for a decision, not always for a change. What you
   mean stays with a skip mark and a reason. Break one thing on purpose, such as a button at 30
   points, and make sure the check reports it.
8. **Check your own result**: every number in the report comes from a run or is marked as
   calculated; every place that opens a window goes through the manager; nothing the project had
   is lost. Then give the user the list for the real phone from `references/browser-and-dumps.md`,
   because an emulator proves size, not touch, or for a television the walk with a real gamepad from
   `references/pc-and-tv.md`.

A small request gets a small answer. For one button that fires twice, fix the lock on the client,
look at the check on the server, and stop.

## Report

In the user's language:

```text
Before / after: findings per screen and state, elements always visible
Changed: files, and what each change does for the player
Removed from the HUD: what, and where it is now
Checked: screens, states, languages, gamepad alone, keyboard alone;
  each "measured", "calculated" or "not run", with the reason
Left on purpose: skip marks with their reason
Open: the list for the real phone or television, decisions about selling that belong to the user
```

## Example

"My HUD is a mess on phones."

❌ Put a `UIScale` of 0.5 on everything. The text is drawn at 7 points, the buttons at
24, the boss bar still covers the quests, and the report says "optimized".

✅ Measure at 667 x 375: 9 findings, among them the quest list under the boss bar. Move five
elements into a menu, give the top one slot in which the boss bar wins, keep text at 14. Measured
again, all screens in four states: 0 findings. Touch not tested; eight things to try.
