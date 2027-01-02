# What you may use freely in your game

The skills in this plugin are under [AGPL-3.0-or-later](../../LICENSE). Your game does not have to be.
Two things are free for any use, also in a game you sell with closed source, without naming me:

1. **What a skill makes for you.** I claim no rights to the code, levels, pictures, sounds, models, clips, plans
   and texts you get by using these skills.
2. **The files below, which the skills copy into your game.** You may use them under
   [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) instead of the AGPL. They come as they are,
   without any warranty.

Parts that come from somebody else keep their own terms; see [the exception](#the-exception).

## The files

| Skill | Free under CC0 1.0 |
|---|---|
| `roblox-starter` | Everything in `assets/template/`, and `check-game.mjs` and `build-mark.mjs` in `scripts/` |
| `game-project` | Everything in `starter/` |
| `game-assets` | Everything in `starter/`, and the drawings and sound recipes in `scripts/pixel-maps.mjs`, `scripts/shapes.mjs`, `scripts/grounds.mjs` and `scripts/sounds.mjs` |
| `game-setup` | The Godot project and the Git rules its scripts write |
| `game-slice` | The sample game in `references/sample/` |
| `game-feel` | `FeelCore.luau`, `FeelTrace.luau`, `feel-core.mjs`, `feel-trace.mjs` and `feel-header.mjs` in `scripts/` |
| `game-effects` | Everything in `examples/`, the pictures its scripts compute, and `EffectPlan.luau`, `EffectPlayer.luau`, `effect-core.mjs` and `effect-canvas.mjs` in `scripts/` |
| `game-ui` | `Theme.luau`, `NumberFormat.luau`, `Settings.luau`, `Windows.luau`, `Button.luau`, `UiCheck.luau` and `settings.mjs` in `scripts/` |
| `level-design` | The four `.luau` modules without tests, and everything in `engines/`, all in `scripts/` |
| `game-animation` | `ClipBuilder.luau`, `ClipPlayer.luau`, `Ragdoll.luau`, `FallTrace.luau`, `rigs.py`, and my part of the example clips in `make_examples.py`, all in `scripts/` |
| `game-model` | My part of `modelkit.py`, `build_longsword.py`, `build_cabin.py` and `build_creature.py` in `scripts/` |
| all | The code examples in `references/` |

Everything else stays under the AGPL: the instructions, and the programs that check, measure and search. You can
run those on any game. That does not change the license of your game.

## The exception

Some parts are adapted from the notes and scripts of fwjelaa (FWJ STUDIOS). They are under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): free to use, also in a game you sell, **if you name
the author**. This matters most for the 3D kit, the three example models and the example clips. If you use one of
them, put this into your credits:

```text
Parts adapted from the vault of fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa,
CC BY 4.0, https://creativecommons.org/licenses/by/4.0/, changed.
```

The `SOURCES.md` of each skill names what was adapted. Files you add yourself, such as bought sounds or generated
pictures, keep the terms of the place they come from.
