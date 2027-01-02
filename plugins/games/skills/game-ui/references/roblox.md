# Roblox

Contents: areas of the screen, the thumbs, size and text, windows in the engine, styling, cost,
player text, the check in Studio, the modules.

Read in the creator documentation in December 2026, the parts on insets, orientation, display size
and thumbs again on 2 January 2027. If a page now says something else, it wins. Nothing here was
measured in Studio; `UiCheck.live` reads the real values there.

## Areas of the screen

- `ScreenGui.ScreenInsets` decides what the element coordinates start from. `CoreUISafeInsets` is
  the default and right for everything that can be pressed. `DeviceSafeInsets` avoids the notch,
  but not Roblox's top bar. `TopbarSafeInsets` is the free strip between the buttons of the top
  bar. `None` is for backgrounds only.
- `IgnoreGuiInset = true` does not mean full screen any more: on a default ScreenGui it switches to
  `DeviceSafeInsets`, and your buttons slide under the top bar. Set `ScreenInsets` instead.
- `AbsolutePosition` counts from below the top bar in all of them. A negative Y is not an error,
  it lies in the bar.
- `GuiService:GetInsetArea(insets)` gives each area as a `Rect`. The documentation's example phone
  has a bar of 58 points, 59 on both sides for the notch, and 21 below. Do not write these numbers
  into the game; read them.
- `GuiService.TopbarInset` changes while playing (health bar, core UI switched off). Listen with
  `GetPropertyChangedSignal("TopbarInset")`.
- **Orientation**: the pages disagree. The class page calls `Sensor` the default (upright too), the
  guide for mobile input `LandscapeSensor`. Read `StarterGui.ScreenOrientation` in the project and
  set it on purpose; with `Sensor` the interface has to work upright as well.

## The thumbs

I found no page with the size of the touch controls. The values in `UiCheck.zones` come from the
default PlayerModule scripts. For a short side of up to 500 points:

- Jump button 70 x 70, its right edge 25 from the right and its bottom edge 20 from the bottom.
- Thumbstick drawn as a ring of 74, with its middle at 66 from the left and 56 from the bottom.
- In landscape, the thumbstick listens in the left 40 % of the width and the lower two thirds of
  the height. A button in there takes away movement; a text does not.

On larger screens the button and the ring are 120 and 148. With **avatar abilities** on, the scripts
of 30 December 2026 move both inward: on a phone a jump button of 72 and the ring, each 64 from its
side and from the bottom; on larger screens both are 120, 100 from the side and 112 from the bottom.

`UiCheck.sizes` assumes the places without abilities. `UiCheck.live` reads the real ones from
`PlayerGui.TouchGui`, and a note names each one it had to assume. It also says when the top bar is
not the 58 points that `sizes` takes off; then set `UiCheck.TOPBAR` to the real number. A game with
its own controls passes its own zones.

## Size and text

- **`GuiService.ViewportDisplaySize`**: `Small` is phones **and most tablets**. `Medium` is
  laptops, `Large` TVs. Use it instead of `IsTenFootInterface`, which is always true on a console.
  `UiCheck.live` takes `Large` as a television and asks for 26 points on a height of 1080, and
  for 18 on a monitor. `Theme.scaleFor(shortSide, choice, "tv")` or `"pc"` keeps the
  smallest text there.
- **Input**: branch on `UserInputService.PreferredInput` and its changed signal, not on
  `TouchEnabled`: a laptop with a touch screen has that as well.
- **`TextScaled` or `AutomaticSize`**: the documentation advises against `TextScaled` and never
  both on one label. `TextScaled` ignores `TextSize`, always wraps, and does not follow the
  player's text setting. Where it stays, give it a `UITextSizeConstraint` with `MinTextSize = 12`.
- **`GuiService.PreferredTextSize`** (Medium to Largest): the engine enlarges every fixed
  `TextSize` by itself. So a box with a fixed height cuts the text. Use `AutomaticSize = Y` with
  `TextWrapped`, and test at Largest.
- **`PreferredTransparency`**: multiply it with the `BackgroundTransparency` of your plates. 0
  makes them solid.
- **`ReducedMotionEnabled`**: tween time 0, or a fade. All three settings can be changed in the
  Settings menu during a playtest.
- **`TextFits`** is false for cut **and** for shortened text. It is the property to check.
- **Flex**: `UIListLayout` with `HorizontalFlex = Fill` for a row of tabs, `UIFlexItem` for the one
  child that takes the rest. A small extra cost, according to the documentation. Use a grid when
  rows and columns must line up.
- **Scrolling lists**: `AutomaticCanvasSize = Y` and `CanvasSize = UDim2.new()`. `AutomaticSize`
  on the frame itself makes it grow instead of scroll.
- `LayoutOrder` in steps of 100. Equal values fall back to the order of insertion.
- Names and formatted numbers get `AutoLocalize = false`, or the translation table fills up with
  them.

## Windows in the engine

- A dark `Frame` behind a window lets presses through. Set `InputSink = All` on it. That also tells
  `UiCheck.live` where the window begins.
- `ZIndex` only sorts inside one ScreenGui, `DisplayOrder` sorts the ScreenGuis. One ScreenGui per
  layer: HUD 0, windows 10, dialogs 20, messages 30.
- `ResetOnSpawn = false` for everything that must survive a death. A ScreenGui in a folder inside
  StarterGui is also rebuilt on every spawn unless that is off.
- Focus: `GuiService:Select(window)` picks the visible, selectable element with the lowest
  `SelectionOrder`. All start at 0, so give the one that should win a -1. `SelectionGroup = true`
  with the four `SelectionBehavior…` properties on `Stop` keeps the pad inside.
- Large invisible tap areas get `Selectable = false`, or the pad lands on them.
- Two tools for back: `InputContext` with `Sink = true`, as below, or `BindActionAtPriority`. The
  documentation keeps its contexts in a folder `Inputs` in ReplicatedStorage and switches them
  from client scripts. Make the folder, the context, the action and the binding there in Studio
  or in the project file, as it does. I found no page that builds them with a script.

```lua
--!strict
-- LocalScript. Each window is a ScreenGui in PlayerGui, off at first, with a Sheet (InputSink All)
-- and a Window (SelectionGroup, the four SelectionBehavior properties on Stop).
-- ReplicatedStorage.Inputs.WindowContext is an InputContext: Priority 3000, Sink on (so B does not
-- reach the game while a window is open), Enabled off. In it an InputAction "Close" with an
-- InputBinding on ButtonB. No letter or Backspace there: players type in search boxes.
local GuiService = game:GetService("GuiService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local playerGui = game:GetService("Players").LocalPlayer:WaitForChild("PlayerGui")
local Windows = require(ReplicatedStorage.Shared.Ui.Windows)

local back = ReplicatedStorage:WaitForChild("Inputs"):WaitForChild("WindowContext") :: InputContext
local close = back:WaitForChild("Close") :: InputAction

local function setOpen(name: string, open: boolean)
	local gui = playerGui:WaitForChild(name) :: ScreenGui
	gui.Enabled = open
	if open and UserInputService.PreferredInput == Enum.PreferredInput.Gamepad then
		GuiService:Select(gui:WaitForChild("Window"))
	end
end

local windows: Windows.Manager
windows = Windows.new({
	open = function(name)
		setOpen(name, true)
		back.Enabled = true
	end,
	close = function(name)
		setOpen(name, false)
		back.Enabled = windows:top() ~= nil
	end,
	getFocus = function()
		return GuiService.SelectedObject
	end,
	setFocus = function(target)
		GuiService.SelectedObject = target
	end,
})
close.Pressed:Connect(function()
	windows:closeTop()
end)

while task.wait(1) do
	windows:update() -- windows that wait for a calm moment
end
```

## Styling

`StyleSheet`, `StyleRule` and `StyleLink` do for Roblox what CSS does for a page; colors and sizes
stand as attributes ("tokens") on a sheet, and one tree takes one StyleSheet. Built-in conditions
such as `@ViewportDisplaySizeSmall`, `@PreferredInputTouch`, `@PreferredTextSizeLargest` and
`@ReducedMotionEnabledTrue` replace scripts that listen to those properties; `:Hover` and `:Press`
are states. Use them in a new interface. In an existing one, stay with what the project does:
`Theme.luau` is the small answer for code that sets properties itself.

## Cost

- `CanvasGroup` takes texture memory by its size. Above the limit, which depends on the graphics
  quality, it is drawn as **a blank area**. Only for fading a whole panel, small, never changing
  size. It also always cuts what stands out.
- Do not animate the `Thickness` of a `UIStroke` on text: every step stores new letters.
- `ViewportFrame`: the pages I read give no number for its cost. Do not put one into every row of
  an inventory before you have measured it on a phone; a picture does the same there.
- Images: 4096 x 4096 is the engine's limit, not a goal. About twice the size drawn is enough
  (starting value).
- What moves all the time goes into its own ScreenGui, apart from what stands still.

## Text that players write

Everything one player typed and another can read goes through the server:
`TextService:FilterStringAsync` in a `pcall`, then `GetNonChatStringForBroadcastAsync` or
`GetNonChatStringForUserAsync`. When it fails, show nothing, never the original. Saved text is
filtered again when it is loaded. Conversations belong into `TextChatService`. In a label with
`RichText`, escape `<`, `>` and `&` in names.

## Buying

- `PromptProductPurchaseFinished` only says that the dialog closed. The item is granted in the
  receipt handler on the server, and only that sends "Thank you" to the client.
- `PolicyService:GetPolicyInfoForPlayerAsync` in a `pcall`: when
  `ArePaidRandomItemsRestricted` is true, or the call fails, do not offer paid random items.
- A refresh of a random shop paid with Robux counts as a paid random item too.

## The check in Studio

1. **Edit mode, sizes.** Put `UiCheck.luau` into the project as a ModuleScript for development.
   `UiCheck.sizes(game.StarterGui.Hud, situations)` copies the interface onto a stage for each
   screen, brings it into each situation, prints the findings, and removes the stage. The upright
   phone is measured when `StarterGui.ScreenOrientation` is `Portrait` or `Sensor`; otherwise a
   line says that it was left out. A situation is a name and a function that changes the copy:
   `{ name = "German", apply = function(root) root.Shop.Title.Text = "Benachrichtigungen" end }`.
   Scripts do not run there, so an interface that code builds needs step 2. `hud = true` in a
   situation marks the plain HUD, so that its share of the screen is judged, and
   `UiCheck.sizes(gui, situations, { stretch = true })` measures each one again with longer text.
2. **Play mode, everything together.** Start a playtest with the **Device Simulator**, choose a
   phone, open a state, and run on the client `UiCheck.live(game.Players.LocalPlayer.PlayerGui,
   "shop open")`. Once per state and size. This is the run that finds overlaps between ScreenGuis.
   A third value `{ hud = true, stretch = true }` does the same as above; the old texts come back
   after about a tenth of a second. Labels with `RichText` are left as they are, and counted.
3. **Language**: Test menu, Player Emulator, choose the language, or Pseudolocalize for longer text.
4. **Gamepad**: the Controller Emulator. Open, use and close every window.

A finding you mean gets the attribute `UiSkip = "overlap"` on the element; the report counts them.
A picture button without words gets `Label = "Shop"`, which is what you show as a tooltip. Buttons
that do the same get `UiJob = "buy"`; the check warns when they differ in size.

A plate that is at least half solid and drawn over a button or a text is reported as "covered by".
What it cannot judge: what a picture hides (it counts the elements under one), the order of drawing
with `ZIndexBehavior.Global` (it says so), what lies behind an open window's sheet (it names the
sheet), colors on pictures and gradients (it says how many), plates that are siblings of the text
instead of parents, rotated elements, the transparency of a `CanvasGroup`, and whether it looks
good.

## The modules

| Module | What it is for | Call |
|---|---|---|
| `Windows` | One line for all windows | See above; `open("Buy", { kind = "purchase", pressed = true, over = "Shop" })` |
| `Button` | No double run, visible states | `Button.attach(guiButton, action, look)`; `:disable("50 coins missing")` |
| `NumberFormat` | 1.23B, 1,23 Mrd., 1.234.567 | `NumberFormat.short(n, LocalizationService.RobloxLocaleId)` |
| `Settings` | Shake, flashes, hit stop, text size, volumes | `settings:set("shake", false)`; see `wiring-and-settings.md` |
| `Theme` | Colors, sizes, spacing, lowest scale | `Theme.scaleFor(shortSide, choice, "pc")` |

Copy only what the project lacks. When it already has a window manager or a theme, repair that one
by the rules in `windows-and-buying.md` instead of adding a second.
