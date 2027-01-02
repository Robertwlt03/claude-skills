# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026, those for
monitors, televisions, languages, the three engines, the browser protocol and the two skill collections on
1 January 2027. GuiService, StarterGui, the guide for mobile input and the default PlayerModule scripts
(version 0.751, 30 December 2026) were read again on 2 January 2027.

| Source | License | What this skill draws on |
|---|---|---|
| [Roblox Creator documentation](https://create.roblox.com/docs): ScreenGui, GuiService, GuiObject, GuiButton, TextLabel, CanvasGroup, UIStroke, StyleRule, InputContext, TextService, PolicyService, UI layout and styling, input, paid random items, Device Simulator | CC BY 4.0 for the prose, MIT for the code samples | Screen areas, text and motion settings, focus, input sinks, flex, style conditions, text filtering, odds that must be shown, tools in Studio |
| [Default PlayerModule scripts](https://github.com/MaximumADHD/Roblox-Client-Tracker/tree/roblox/scripts/PlayerScripts), as mirrored by the Roblox Client Tracker | Roblox's own, linked, not copied | Position and size of thumbstick and jump button, with and without avatar abilities |
| Xbox Accessibility Guidelines [101](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-101-text-display), [102](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-102-contrast), [112](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-112-ui-navigation) | Microsoft's, linked, not copied | 26 and 18 px at 1080p, how to measure, large text, disabled text, 200 %, line length; arrows alone, lists that go round, grids that do not |
| [Steam Deck compatibility](https://partner.steamgames.com/doc/steamdeck/compat) | Valve's, linked, not copied | 9 and 12 px at 1280 x 800, symbols, typing, default layout |
| [Text size in translation](https://www.w3.org/International/articles/article-text-size), W3C, with IBM's numbers | W3C document license, linked, not copied | Growth by length of the English text |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | W3C document license, linked, not copied | The contrast formula, 4.5 : 1 and 3 : 1, 24 points for a pointer |
| [MDN web docs](https://developer.mozilla.org/docs/Web) | CC BY-SA 2.5, linked, not copied | Safe area variables, dialog, touch-action, gamepad |
| [Godot class reference](https://github.com/godotengine/godot/tree/master/doc/classes) | CC BY 3.0 | Safe area, focus, button and label properties, canvas and viewport transforms, pseudolocalization; [upgrading to 4.8](https://docs.godotengine.org/en/latest/tutorials/migrating/upgrading_to_godot_4.8.html) for the gamepad without focus; also [multiple resolutions](https://docs.godotengine.org/en/stable/tutorials/rendering/multiple_resolutions.html) and [pseudolocalization](https://docs.godotengine.org/en/stable/tutorials/i18n/pseudolocalization.html) |
| [Unity scripting reference](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Screen-safeArea.html) and uGUI package | Unity terms, linked, not copied | Safe area and its origin, Canvas Scaler, focus; [comparison of the interface systems](https://docs.unity.com/en-us/engine/6000.7/manual/uitoolkits/ui-system-compare.md), [event system](https://docs.unity.com/en-us/engine/6000.7/manual/uitoolkits/uielements/uie-support-for-runtime-ui/uie-render-runtime-ui/uie-runtime-event-system.md), [Selectable](https://docs.unity3d.com/Packages/com.unity.ugui@2.0/api/UnityEngine.UI.Selectable.html), [pseudo-localization methods](https://docs.unity3d.com/Packages/com.unity.localization@1.5/manual/Pseudo-Localization-Methods.html) |
| Epic's documentation: [Common UI quickstart](https://dev.epicgames.com/documentation/unreal-engine/common-ui-quickstart-guide-for-unreal-engine?lang=en-US), [activatable widget](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/CommonUI/UCommonActivatableWidget?lang=en-US), [DPI scaling](https://dev.epicgames.com/documentation/en-us/unreal-engine/dpi-scaling-in-unreal-engine), [safe zone debugging](https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-tv-safe-zone-debugging-in-unreal-engine), [UMG best practices](https://dev.epicgames.com/documentation/en-us/unreal-engine/umg-best-practices-in-unreal-engine) | Epic's, linked, not copied | Setup, focus and back, the curve, the 0.9 of the title zone, scale box |
| Epic's [5.9 release notes](https://dev.epicgames.com/documentation/en-us/unreal-engine/unreal-engine-5-9-release-notes) | Epic's, linked, not copied | The Beta mark; taken from research notes, not read again |
| PEGI: [criteria of March 2026](https://pegi.info/news/pegi-expands-age-rating-criteria-interactive-risk-categories), [existing games](https://pegi.info/news/pegi-updates-age-ratings-existing-games-paid-random-items) | Linked, not copied | Ratings for paid random items, limited offers and rewards for coming back, since June 2026 |
| [Chrome DevTools Protocol](https://github.com/ChromeDevTools/devtools-protocol) | BSD 3-Clause | Screen size, touch and notch in `ui-measure.mjs`. The command for the notch is marked as experimental; it worked in Chrome 159 |
| [roblox-ai-skills](https://github.com/SyphoDev-yt/roblox-ai-skills) by SyphoDev | Own license: free use, no selling, link back; not open source | Ideas only, taken from a description of what it checks: parts without a connection, a share of 20 % for a lasting HUD, longer text as a test, equal buttons. No code or wording was opened or taken |
| [Scenario's game skills](https://github.com/scenario-labs/skills) | MIT | Ideas only, from the same kind of description: a budget for the screen, longer text, a written look at the visual order |
| Vault notes, see below | CC BY 4.0 | Starting values, traps from practice, order of work |

Parts adapted from the notes "HUD Design", "Menu Archetypes - Shop Settings Codes Rewards", "Notification and Toast Systems", "Responsive UI for Phone Tablet Console and PC", "Safe Areas and Insets", "ScreenGui Fundamentals", "Accessibility", "Gamepad and Console UX", "Layout - Scale Offset and Constraints", "Localization", "Settings Menu Design for Roblox - Layout, Controls and Motion", "Text Fonts and Rich Text", "UI Motion Language and Timing", "`Colour-Blind Safe Design`", "Readable Text and UI Scale", "Confirmation and Undo Patterns for Destructive and Paid Actions", "Notification Queues and Limits", "Mobile Button Layout Editor", "UI Scale HUD Hide and Compact Mode" of the fwjelaa vault, © 2026 fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened, reworded, checked against the official documentation. Not reviewed or endorsed by fwjelaa.

## Deliberate differences

- 12 points on a phone is a floor from practice. Xbox guideline 101 asks for more there; the text in
  `references/pc-and-tv.md` says so instead of hiding it.
- The limits for monitor and television grow with the short side of the screen. The guideline names
  1080p and 4K only; the line between and below them, never under 12, is mine.
- 5 % at the edge of a television, the times for a held direction, buttons at twice the length and
  the remaining advice on play without a mouse are starting values or judgment.
- The Unreal parts on plain UMG, text and Slate, and in Unity the effects of a wrong input module,
  are general knowledge without a page behind them; both files say so.
- The dumps for Godot and Unity were written from the documentation and never run.
- The interface is measured on the drawn result, by rules that Roblox and browser games share. The
  same list of cases tests both checkers.
- Warnings never make a check fail. What looks uneven is often meant, so the check speaks only of
  sizes and gaps that are almost equal, and a mark ends the question. 20 % and 5 % for the HUD, 1.25
  for "almost equal" and the rest of these limits are judgment.
- The search for dead parts calls its results leads, and says "cannot tell" for names made at run
  time. It is no proof in either direction.
- Longer text takes the lower end of IBM's table, so it finds what surely breaks, not all of it.
- `Settings.luau` and the new parts of `UiCheck.luau` ran in Lune with stand-ins for the engine's
  objects, never in Studio. `ui-measure.mjs` ran in Chrome on a Mac, not yet on Windows.
- Numbers are cut off, not rounded, so a balance never looks larger than it is.
- A purchase dialog is refused in a fight and never kept for later, instead of waiting in line
  with the other windows.
- The zones for the thumbs come from the default control scripts, not from an estimate. In a
  playtest `UiCheck.live` reads them from the running game, and says which ones it assumed.
- No device size, top bar or control was measured in Studio. The numbers are the documentation's and
  the scripts'; the check compares the top bar with the real one when it runs.
- The code in `scripts/` is my own and contains nothing copied from the notes.
- Numbers that come from one project are called starting values. The numbers from the notes were
  not measured again, unless an official source is named beside them.
