# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [Celeste's player code](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) by Maddy Thorson and Noel Berry | MIT (code only) | The forgiveness values: 100 ms coyote time, up to 200 ms of variable jump height, half gravity at the apex, 4 px corner correction |
| [Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/) by Maddy Thorson | All rights reserved, ideas only | The list of forgiveness techniques |
| "Juicing Your Cameras With Math" by Squirrel Eiserloh, GDC 2016 | Talk, ideas only | Camera shake from trauma: events add trauma, shake grows with its square, smooth noise per axis, rotation over translation |
| "Juice It or Lose It" by Martin Jonasson and Petri Purho (GDC Europe 2012), "The Art of Screenshake" by Jan Willem Nijman (2013) | Talks, ideas only | Layered feedback on every action, recoil and knockback, particles, sound, hit stop |
| *Game Feel* by Steve Swink | Book, ideas only | Response under about 100 ms as the base of feel |
| [Roblox Creator Documentation](https://github.com/Roblox/creator-docs) | CC BY 4.0 (text), MIT (code) | Every Roblox API named: `GuiService.ReducedMotionEnabled`, `BindToRenderStep` after the camera priority, `Highlight` and its limit, `AnimationTrack:AdjustSpeed`, `Sound.PlaybackSpeed`, `HapticEffect`, `UserInputService.JumpRequest`, client and server roles, typical latency |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), success criterion 2.3.1 | W3C | No more than three flashes in any second |
| [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/full-list/) | Ideas only | Switches for flicker and motion, no information by sound alone |
| [game-juice](https://github.com/m4bwav/game-juice) by m4bwav | MIT | Finding the flat spots first, adding feel behind switches, warning against too much |

## Deliberate differences

- Engine-neutral rules with worked-out code for Roblox, which no other game-feel skill found
  covers; browser games, Godot and Unity get short notes.
- Frequency decides strength: frequent actions get light feedback, which keeps the skill from
  adding the same heavy effect everywhere.
