# Unreal Engine 5

Contents: Common UI or plain UMG, setting Common UI up, size and television, text, measuring.

For 5.8 and 5.9. Setup, scaling, safe zone and best practices were read in Epic's documentation in
December 2026; the parts on plain UMG, text and Slate are general knowledge, so look a name up
before you build on it. I had no Unreal here: nothing below has been run, on Windows or elsewhere.
Read `EngineAssociation` in the `.uproject` first.

## Common UI or plain UMG

| The game | Use |
|---|---|
| Will have a gamepad, a console version, or windows on top of windows | Common UI, from the first menu on |
| Mouse only, a few screens, already built in UMG | Stay with UMG and set focus by hand |

Changing later means giving every window and button a new parent class. Ask the person before you
convert an existing interface. In 5.9, the link between activatable widgets and Enhanced Input is
marked Beta: do not build on it without saying so.

## Setting Common UI up

When one of these is missing, the mouse works and the gamepad does nothing, without an error:

1. Project Settings > Engine > General Settings: **Game Viewport Client Class** is
   `CommonGameViewportClient`, or a class that extends it.
2. A data table with the row type `CommonInputActionDataBase` holds Click and Back; a Blueprint of
   `CommonUIInputData` names these two rows and stands under Common Input Settings > Input Data.
3. One `CommonInputBaseControllerData` per device holds the symbols, listed under Platform Input.
   The **Default Gamepad Name must be written exactly** as in one of them, or symbols stay empty.
4. Each window is a `CommonActivatableWidget`:
   - It names its first focus (`BP_GetDesiredFocusTarget`, in C++ `NativeGetDesiredFocusTarget`).
     Without it, focus falls back to the window itself, and nothing looks selected.
   - It is a back handler, or B does nothing. Back **deactivates** it and does not destroy it: take
     it out of its stack, or it stays in memory.
   - It is not activated by being created, unless auto-activate is on.
5. One layer per purpose in one root widget: HUD, menu, dialog, message. Nothing calls
   `AddToViewport` on its own; that is how windows end up on top of each other. The rules for who
   may open are in `windows-and-buying.md`: port `Windows.luau` as plain C++ with its tests.

## Plain UMG

Set focus when the widget is on the screen (`SetUserFocus` or `SetKeyboardFocus` on the first
button), and put it back when it closes. The button needs Is Focusable. Give the focused state its
own look: the default is a thin dashed line that nobody sees on a television.

## Size and television

- **DPI scaling** is on in every project: Project Settings > User Interface, rule Shortest Side, a
  curve from resolution to scale. Font sizes in the designer are before that curve. Look at the
  value at 720, 1080 and 2160, and measure the text in a screenshot: the number in the designer
  is not the drawn one.
- Put HUD and windows into a **Safe Zone** widget. Show the border in a full-screen play window with
  `r.DebugSafeZone.TitleRatio 0.9`, then `r.DebugSafeZone.Mode 1`.
- Scale with a Scale Box, not with a render transform: that one is not part of the layout, so
  neighbors do not make room.

## Text

- Every visible text is an `FText` from a string table or `LOCTEXT`. An `FString` shown to the
  player is never translated.
- `FText::Format` with named places, not glued strings.
- Auto Wrap on for sentences. Overflow "Ellipsis" hides that a text is too long: off while testing.
- No property bindings that format text on every frame; set it when the value changes.

## Measuring

There is no dump script for Unreal here. Two ways, the first is enough for most work:

1. Take screenshots at 1280 x 720, 1920 x 1080 and 3840 x 2160 in every state. Measure the height of
   the smallest word and the edges of each button in pixels, and write them into the list format
   in `browser-and-dumps.md` with `"textHeight"`. Call it "measured in the screenshot".
2. In C++, walk the widget tree of each window, take `GetCachedGeometry()` of every visible button
   and text after a frame has been drawn, and turn its corners into viewport pixels with
   `USlateBlueprintLibrary::LocalToViewport`. Before the first frame, the geometry is empty.

Then press through every window with real gamepad input. The **Widget Reflector** shows which widget
has the focus at each step: write the order down as `next`, and the check finds buttons that are
never reached.
