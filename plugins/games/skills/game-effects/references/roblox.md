# Roblox

Contents: files, playing, who plays what, facts, traps, looking at it in Studio, checks. Facts were
read in the Creator Docs on 2 January 2027. The two modules ran in Lune with stand-ins for the
engine, never in Studio.

## Files

Copy `scripts/EffectPlan.luau` and `scripts/EffectPlayer.luau` side by side into
`ReplicatedStorage/Effects/`, with your descriptions beside them. Rojo turns `hit.json` into a
module that returns the table. Without Rojo, paste it as a Luau table into a ModuleScript.

The pictures go up through the user's own account, in Studio or the Creator Hub. Ask for the ids;
never upload them yourself, and never invent an id.

## Playing

```lua
-- StarterPlayerScripts/Effects.client.luau
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Effects = ReplicatedStorage.Effects
local EffectPlayer = require(Effects.EffectPlayer)
local known = { hit = require(Effects.hit), explosion = require(Effects.explosion) }

local player = EffectPlayer.new({
	dot = "rbxassetid://0", ring = "rbxassetid://0", streak = "rbxassetid://0", -- the user's ids
	spark = "rbxassetid://0", smoke = "rbxassetid://0",
})
player.low = false -- the game decides: a setting, or what it measured on this device
player:preload({ known.hit, known.explosion })

ReplicatedStorage.PlayEffect.OnClientEvent:Connect(function(name, point, direction)
	local effect = known[name]
	if effect and direction.Magnitude > 0 then
		player:play(effect, CFrame.lookAlong(point, direction))
	end
end)
```

- The place looks along the blow; for dust, along the way the character moves. An effect on the
  ground gets a level direction.
- `play` returns false when eight copies run. Nothing else happens, and nothing waits.
- `player.flashes = false` is the switch for the settings menu. Reduce Motion is read at every
  play.
- One player object for the whole game: it holds the one gate for flashes. If the game already has
  such a gate, for example for a white hit flash, set `player.mayFlash` to it: a function that gets
  `os.clock()` at the moment the flash is due and answers true or false.
- Pass the same table each time, as `require` gives it. A table decoded anew for every hit would get
  new emitters every time.

## Who plays what

The server checks the hit and sends only name, place and direction, by `UnreliableRemoteEvent`,
which is meant for short-lived effects. More than 1,000 bytes are dropped. Your own swing plays at
once on your client; the hit effect waits for the server. Never call `Emit` on the server and never
let a client tell the server which effect others see.

## Facts

| What | Documented |
|---|---|
| Particles a second | 400 per emitter, 100 on mobile |
| Lifetime | 20 s at most, `Trail.Lifetime` 0.01 to 20 s |
| Flipbook speed | 30 pictures a second at most; `OneShot` ignores it and fits the lifetime |
| `LightEmission` | 0 normal, 1 added light |
| `LightInfluence` | 1 when inserted by Studio's tools, 0 by `Instance.new`: always set it |
| `TimeScale` | 0 to 1; 0 freezes |
| Property changes | on emitters they can cost a lot: make emitters once, use them again |

## Traps

- **Sheet size.** One page asks only for a multiple of the grid, another says flipbooks need 1024 x
  1024 and are switched off otherwise. So: 1024 x 1024 with 4 x 4. In Studio, read
  `FlipbookIncompatible` of the emitter: it holds the error message when a sheet does not fit.
- **Flipbooks can go away.** When memory is short, the client turns them off. What is drawn then is
  not documented, so the first picture must read alone. Few different sheets, used often.
- **`FlipbookMode.Random` is no random picture**; it plays all of them in random order. One fixed
  random picture: `FlipbookStartRandom` with a frame rate of 0.
- **`EmitCount`, `EmitDelay` and `EmitDuration` are attributes**, a habit of some editors, not
  properties. Effects made with them show nothing until your code reads them and calls `Emit`.
- **`Drag`**: higher brakes sooner. The page speaks of a "rate in seconds"; the preview takes it as
  halvings a second. Compare once in Studio.
- **`SpreadAngle`**: the docs call 360 the full circle, the modules pass the angle to each side.
  Not compared in Studio.
- **`VelocityParallel`** needs a speed above 0. That a picture's top then points along the flight
  is an assumption of the streaks; if they fly sideways, turn `streak.png`.
- **Low graphics settings** thin out particles. Look at Studio's lowest and highest Editor Quality
  Level.

## Looking at it in Studio

With Studio's MCP server connected, and only if the user wants it: start a playtest, play the
effect, set `TimeScale = 0` on its emitters after 0.1 s, take a picture with `screen_capture` from
the player's camera, set it back. Again at 0.3 s and after the end. Particles are random each time,
so compare shapes, not pixels. For motion, `screen_capture` can record a playtest. Otherwise the
user does it with this list: dark and light ground, near and far, ten at once, lowest quality, a
real phone.

## Checks

- Nothing calls `Emit` on the server; no emitter or attachment is created per hit.
- After ten hits in a second and a pause, `workspace.Terrain` holds no more attachments than
  before.
- No effect uses `RunService` or keeps a connection.
