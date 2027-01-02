# Connections and settings

Contents: what the wiring check finds, how to read it, settings in Roblox, settings in a browser.

## What the wiring check finds

`node ui-wiring.mjs <project folder>` reads a Roblox project in files, or HTML with JavaScript. It
runs nothing and writes nothing (with `--out <folder>` a log and a result).

| Lead | What the player sees | Look at |
|---|---|---|
| `name-missing` | An error, or a button that does nothing | A part was renamed, or the code waits forever in `WaitForChild` |
| `label-unwritten` | "0" or "Label" for the whole game | The line that should write it, often lost in a rebuild |
| `panel-unopened` | A window that exists and never comes | The button without a connection, or a window nobody needs |

**A lead is a place to look, not a fault.** Open the line, decide, and say in the report what it was:
connected now, removed, or meant. Ask before you delete a window that somebody built.

## How to read it

- "cannot tell" means that the name is put together at run time (`"Slot" .. i`), or that the part is
  handed to a function the check does not follow. Look at these yourself. They end with exit code
  2, never with a pass.
- **The interface exists only in Studio?** Then the files hold no names to compare with. Ask the
  user to save the ScreenGui from Studio as a model file in the XML format, `.rbxmx`, or compare the
  listed names with the Explorer yourself.
- Of an opened window it knows only that some code opens it. Whether a player gets there shows when
  you press the button.
- It does not see: parts reached by a dot (`gui.Window.Close`), names handed in as a parameter, what
  a framework such as React or Vue builds, text drawn on a canvas, files of Godot, Unity and Unreal.
  There, search by hand: each `%Name`, `get_node`, `Q<Label>("...")` and `BindWidget` against the
  scene, and each label with a placeholder against the code.

## Settings

Both modules hold the same values: `shake`, `flashes`, `hitStop`, `reducedMotion` (true or
false), `textSize` (0.8 to 2), `volumeMaster`, `volumeMusic`, `volumeEffects` (0 to 1).

- **The system's reduced motion is the starting value** and is not saved. Once the player sets the
  switch in the game, that choice counts and is saved.
- `onChange` calls at once and after every change. Connect each part there, once, so that no
  setting waits for a restart. A switch nobody listens to is worse than none.
- Saved data is checked value by value. What is broken falls back alone; the rest stays.
- Ask `canShake()` before every shake, `get("flashes")` before a flash, and `get("hitStop")` before
  the short pause on a hit, which stays on with reduced motion: a pause does not move.
- Move a slider and something must happen that the player can see or hear: a sound at the new
  volume, a short shake, the menu's own text in the new size.

### Roblox

From the documentation, not yet run in Studio. `data` and `send` stand for the project's own way to
load and save on the server, which checks the values again.

```lua
local GuiService = game:GetService("GuiService")
local SoundService = game:GetService("SoundService")
local Settings = require(ReplicatedStorage.Shared.Ui.Settings)

local settings = Settings.new({
	saved = data,
	reducedMotion = GuiService.ReducedMotionEnabled,
	save = send,
})
GuiService:GetPropertyChangedSignal("ReducedMotionEnabled"):Connect(function()
	settings:followPlatform(GuiService.ReducedMotionEnabled)
end)
settings:onChange(function()
	SoundService.Music.Volume = settings:volume("Music") -- a SoundGroup
	SoundService.Effects.Volume = settings:volume("Effects")
	uiScale.Scale = Theme.scaleFor(shortSide, settings:get("textSize"))
end)
```

A slider sends many values a second: wait until it rests before you call the server.

### Browser

```js
import { pageSettings } from "./settings.mjs";

const settings = pageSettings("my-game-settings"); // kept in localStorage
settings.onChange((values) => {
  document.documentElement.style.setProperty("--text", values.textSize);
  document.documentElement.toggleAttribute("data-still", values.reducedMotion);
  music.volume = settings.volume("Music");
});
shakeSwitch.addEventListener("change", () => settings.set("shake", shakeSwitch.checked));
```

In the style sheet: `font-size: calc(1rem * var(--text, 1))`, and `[data-still]` instead of the media
query, or the switch in the game has no effect on CSS.
