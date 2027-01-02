# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. The sources were read in January 2027. Rows
marked "from notes" were read for the research behind this skill and not opened again while building it.

| Source | License | What this skill draws on |
|---|---|---|
| Roblox Creator documentation: [ParticleEmitter](https://create.roblox.com/docs/reference/engine/classes/ParticleEmitter), [particle emitters](https://create.roblox.com/docs/effects/particle-emitters), [ParticleFlipbookTextureCompatible](https://create.roblox.com/docs/reference/engine/enums/ParticleFlipbookTextureCompatible), [Trail](https://create.roblox.com/docs/reference/engine/classes/Trail), [UnreliableRemoteEvent](https://create.roblox.com/docs/reference/engine/classes/UnreliableRemoteEvent), [improving performance](https://create.roblox.com/docs/performance-optimization/improve), [Studio MCP](https://create.roblox.com/docs/studio/mcp) | CC BY 4.0 for the prose, MIT for the code samples | Rates, lifetimes, sheets and the contradiction about their size, modes, light values, 1,000 bytes, cost of property changes, pictures of Studio |
| [Rojo, sync details](https://rojo.space/docs/v7/sync-details/) | MPL 2.0 (the program), linked, not copied | JSON files become modules |
| [WCAG 2.2, 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) | W3C document license, linked, not copied | Three flashes, what a flash is, saturated red |
| [Xbox Accessibility Guideline 118](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-118-photosensitivity), from notes | Microsoft's, linked, not copied | The same limit for games |
| Godot: [GPUParticles3D](https://docs.godotengine.org/en/latest/classes/class_gpuparticles3d.html), [2D particles](https://docs.godotengine.org/en/latest/tutorials/2d/particle_systems_2d.html) | CC BY 3.0 | Restart, seed, seeking, `amount_ratio`, visibility box, sheets |
| Unity: [Simulate](https://docs.unity.com/en-us/engine/6000.0/script-reference/unityengine/particlesystem/simulate), [useAutoRandomSeed](https://docs.unity.com/en-us/engine/6000.0/script-reference/unityengine/particlesystem/useautorandomseed); [Texture Sheet Animation](https://docs.unity.com/en-us/engine/current/manual/visual-effects/particle-systems/particle-system-modules/part-sys-tex-sheet-anim-module) and [choosing a system](https://docs.unity.com/en-us/engine/6000.7/manual/visual-effects/particle-systems/choosing-your-particle-system) from notes; [VFX Graph requirements](https://docs.unity3d.com/Packages/com.unity.visualeffectgraph@17.0/manual/System-Requirements.html) | Unity terms, linked, not copied | Freezing with a seed, sheets, which system, compute shaders |
| Epic: [scalability and best practices for Niagara](https://dev.epicgames.com/documentation/en-us/unreal-engine/scalability-and-best-practices-for-niagara), [SeekToDesiredAge](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/Niagara/UNiagaraComponent/SeekToDesiredAge) | Epic's, linked, not copied | Effect types, pool, fixed bounds, sorting, warmup, seeking |
| [Android: materials](https://developer.android.com/games/optimize/materials) | CC BY 4.0 for the prose | Layers of transparency cost on phones |
| [PixiJS](https://pixijs.com/8.x/guides/components/scene-objects/particle-container), [Phaser](https://phaser.io/oss/docs/phaser/concepts/gameobjects/particles), [Playwright Clock](https://playwright.dev/docs/clock) | MIT, MIT, Apache 2.0 (the libraries) | Names of their functions |
| [Clarity in League](https://www.leagueoflegends.com/en-gb/news/dev/clarity-in-league/) by Riot Games, from notes | All rights reserved, ideas only | The real reach, what an effect may hide |
| [Ten tips from Riot's guide](https://www.vfxapprentice.com/blog/10-league-of-legends-vfx-design-tips) by VFX Apprentice, from notes | All rights reserved, ideas only | One main shape, values, top of the light early |
| [VFX as game design tools](https://gamedeveloper.com/design/vfx-as-game-design-tools-the-ludology-of-vfx-in-god-of-war-ragnarok-and-halo-infinite) by A. Gil Herrera, from notes | All rights reserved, ideas only | An effect as a message |
| [vfxskill](https://github.com/adnvli/vfxskill) by adnvli, from notes | MIT | Ideas only: role first, five colors, dark layers, looking at fixed moments. Its numbers and its full-screen flicker were not taken over. No code or wording was used |
| [2D distance functions](https://iquilezles.org/articles/distfunctions2d/) by Inigo Quilez, from notes | None stated, ideas only | Shapes as formulas; the formulas here are my own |
| Mulberry32, a random number generator by Tommy Ettinger | Public domain | The seed in `effect-core.mjs` |

## Deliberate differences

- Three flashes a second without the exception for small areas: nobody knows the player's screen.
- The limits for layers, particles and overdraw are starting values of mine. I found no source with a
  number for phones, and nothing here was measured on one.
- A layer counts as a flash from 1 % of the screen. WCAG's small area is about 2.8 % of a screen of
  1024 x 768; the lower value is on purpose.
- "Dark" in the check means a luminance of at most 0.3, which is WCAG's 3 to 1 for graphics, measured
  from white.
- The sheets are 1024 x 1024 with 4 x 4, although Roblox describes smaller and custom ones too.
- `Drag` is read as halvings a second. The documentation's sentence allows another reading.
- The player for Roblox ran in Lune with stand-ins for the engine, never in Studio. The stage for the
  browser ran in Chrome on a Mac. Nothing was run in Godot, Unity or Unreal.
- The five examples were judged from frozen pictures by Claude, not by players.
- The code in `scripts/` and all pictures it computes are my own.
