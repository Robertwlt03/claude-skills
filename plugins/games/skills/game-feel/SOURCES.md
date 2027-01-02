# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. The sources were read in December 2026
and January 2027.

| Source | License | What this skill draws on |
|---|---|---|
| [Celeste's player code](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) by Maddy Thorson and Noel Berry | MIT (code only) | The forgiveness values: 100 ms coyote time, up to 200 ms of variable jump height, half gravity at the apex, 4 px corner correction; top speed 90 reached at 1000 a second, 0.65 of it in the air, half gravity below a speed of 40 |
| [Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/) by Maddy Thorson | All rights reserved, ideas only | The list of forgiveness techniques |
| "Juicing Your Cameras With Math" by Squirrel Eiserloh, GDC 2016 | Talk, ideas only | Camera shake from trauma: events add trauma, shake grows with its square, smooth noise per axis, rotation over translation |
| "Juice It or Lose It" by Martin Jonasson and Petri Purho (GDC Europe 2012), "The Art of Screenshake" by Jan Willem Nijman (2013) | Talks, ideas only | Layered feedback on every action, recoil and knockback, particles, sound, hit stop |
| *Game Feel* by Steve Swink | Book, ideas only, not read again | Response under about 100 ms as the base of feel |
| [How does juicy game feedback motivate?](https://spiral.imperial.ac.uk/entities/publication/253c32f5-d124-4a23-88b5-9aaaf114608d) by Kao, Ballou, Gerling, Breitsohl and Deterding, CHI 2024; abstract read | Ideas only | 1,699 players, curiosity as the strongest predictor of enjoyment and only one of playtime, feedback tied to success helps, amplification alone does not |
| [What Features Influence Impact Feel?](https://arxiv.org/abs/2208.06155) by Lin, Duan, Wen and Cai, 2022; abstract read | Ideas only | Hit stop, matching sound and camera control as the features whose absence may hurt; a comparison of 16 games, no proof of a cause |
| [The 12 principles of animation in video games](https://www.gamedeveloper.com/production/the-12-principles-of-animation-in-video-games) by Jonathan Cooper, 2019; taken from research notes | Ideas only | Giving control back before an animation ends |
| [Luau source](https://github.com/luau-lang/luau/tree/master/VM/src), `lmathlib.cpp` and `lperf.cpp` | MIT, facts only | `os.clock` counts from a system timer; noise works in 32 bits, is 0 at whole numbers, repeats every 256; the repair for large values sits behind a flag |
| Unreal Engine 5.9 documentation: [XR best practices](https://dev.epicgames.com/documentation/en-us/unreal-engine/xr-best-practices-in-unreal-engine), [camera shakes](https://dev.epicgames.com/documentation/en-us/unreal-engine/camera-shakes-in-unreal-engine), [force feedback](https://dev.epicgames.com/documentation/en-us/unreal-engine/force-feedback-in-unreal-engine), API pages of `ACharacter`, `AActor`, `APlayerController` | Epic's terms, linked, not copied | The Unreal section and the VR rules |
| [Godot class reference](https://github.com/godotengine/godot/tree/master/doc/classes), branches 4.4 to 4.8 and master | CC BY 3.0 | `accessibility_should_reduce_animation` since 4.5 with its -1, on Android since 4.8, `ignore_time_scale`, about 65 s of vibration, `use_xr`; `time_scale` should stay above 0 and does not change sound, `create_timer` and its defaults, `scene_changed` since 4.5, `is_on_floor`, `floor_snap_length`, `ignore_rotation`, noise frequency; `progress_ratio`, `make_current`, and what `seek` leaves out |
| [Unity Input System 1.14](https://docs.unity3d.com/Packages/com.unity.inputsystem@1.14/manual/Gamepad.html), [XRSettings](https://docs.unity3d.com/ScriptReference/XR.XRSettings-isDeviceActive.html) | Unity terms, linked, not copied | `ResetHaptics`, `Gamepad.current` can be null, `isDeviceActive` |
| Unity 6000.3 reference: [timeScale](https://docs.unity.com/en-us/engine/6000.3/script-reference/unityengine/time/timescale), [unscaledDeltaTime](https://docs.unity.com/en-us/engine/6000.3/script-reference/unityengine/time/unscaleddeltatime), [isGrounded](https://docs.unity.com/en-us/engine/6000.3/script-reference/unityengine/charactercontroller/isgrounded), [sceneLoaded](https://docs.unity.com/en-us/engine/6000.3/script-reference/unityengine/scenemanagement/scenemanager/sceneloaded), [RuntimeInitializeOnLoadMethod](https://docs.unity.com/en-us/engine/6000.3/script-reference/unityengine/runtimeinitializeonloadmethodattribute), [play mode without domain reload](https://docs.unity3d.com/6000.3/Documentation/Manual/configurable-enter-play-mode.html) | Unity terms, linked, not copied | What stands still at scale 0, which clock goes on, statics that survive play mode |
| [MDN Web Docs](https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect): `playEffect`, `KeyboardEvent.repeat`; [three.js](https://github.com/mrdoob/three.js) `WebXRManager` | CC BY-SA 2.5; MIT; facts only | Rumble that can be rejected, key repeat, `isPresenting` |
| [Roblox Creator Documentation](https://github.com/Roblox/creator-docs) | CC BY 4.0 (text), MIT (code) | Every Roblox API named: `GuiService.ReducedMotionEnabled`, `BindToRenderStep` after the camera priority, `Highlight` and its limit, `AnimationTrack:AdjustSpeed`, `Sound.PlaybackSpeed`, `HapticEffect`, `VRService.VREnabled`, `UserInputService.JumpRequest`, client and server roles, typical latency; `Camera.Focus` under `Scriptable`, `RequestStreamAroundAsync`, `AddReplicationFocus`, `GetServerTimeNow`, `InputContext`, `PlayerScriptsUseInputActionSystem`, `ForceField` and `TakeDamage`, `TextScaled` and the text size, `ParticleEmitter.Drag`, `LightInfluence` and `Brightness` |
| A cutscene package by another Roblox developer, known from notes; no public page to link | None stated, ideas only, no code or wording taken | Lead time before the start, late joiners, named reasons for the end, remembering old values, steps secured one by one, client messages as requests, checking a camera trace, who knows what, a reaction that ends on a condition, continuity |
| A particle method and a game project's working notes by other Roblox developers, known from notes; no public page to link | None stated, ideas only | Canceling a running camera move before a cut; freezing short moments at fixed times; counting room lights as flashes |
| A rebuild of `Drag` by users of the Roblox developer forum, known from notes | None stated, facts only | Speed × 2^(−Drag × seconds); not measured here |
| [30-degree rule](https://en.wikipedia.org/wiki/30-degree_rule), known from notes | CC BY-SA 4.0, facts only | The change of angle between two shots of one subject |
| [Xbox Accessibility Guideline 104](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/104), archived copy | Microsoft terms, linked, not copied | 40 characters a line, two lines, speaker names, subtitles before the first scene |
| [three.js](https://github.com/mrdoob/three.js/blob/dev/src/extras/core/Curve.js) `Curve`; [Cinemachine 3.1](https://docs.unity3d.com/Packages/com.unity.cinemachine@3.1/manual/concept-timeline.html), Timeline and Spline Dolly; [when a cinematic ends](https://dev.epicgames.com/documentation/en-us/unreal-engine/what-happens-when-my-cinematic-ends-in-unreal-engine), Unreal | MIT; Unity terms; Epic's terms; facts only | `getPointAt` by length; cuts, blends and who takes over at the end; Restore State and Keep State |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), success criterion 2.3.1 | W3C | No more than three flashes in any second |
| [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/full-list/) | Ideas only | Switches for flicker and motion, no information by sound alone |
| [game-juice](https://github.com/m4bwav/game-juice) by m4bwav | MIT | Finding the flat spots first, adding feel behind switches, warning against too much; the idea of a program that lists moments with file and line, seen only in a description |
| Descriptions of [unity-juice-skills](https://github.com/yayapipi/unity-juice-skills), [gamedev-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills), [vibedgames](https://github.com/kyh/vibedgames) and [roblox-ai-skills](https://github.com/SyphoDev-yt/roblox-ai-skills); their code was not opened | MIT for the first, own license for the last, the others not checked; ideas only | A double hit must come to rest, a limit for chained freezes, windows tested just inside and outside at several frame rates, a topic list for movement and camera |

## Deliberate differences

- Engine-neutral rules with worked-out code for Roblox, browser games, Godot and Unity; Unreal gets
  notes.
- The scan gives leads and no score for the amount of effects: a score would reward more effects,
  not better ones.
- Frequency decides strength: frequent actions get light feedback, which keeps the skill from
  adding the same heavy effect everywhere.
- Outcomes are separated and new reactions added before any effect gets stronger. The step from
  "curiosity predicts enjoyment" to "add new reactions" is a judgment of this skill.
- WCAG exempts flashes on small areas; this skill counts every flash, which is stricter.

## Starting values without a source

Hit-stop lengths, jump buffer, squash, pitch range, shake angles, the flash length, the three
strengths (half, one, one and a half) and "differ in two columns" are judgment. The Unreal notes
on a pause timer under global slow motion, `JumpMaxCount` and dedicated servers, and the Unity
notes on `WaitForSeconds` and motors that keep running, come from general knowledge of the
engines and were not run.

Also judgment: the limit of 0.25 s for a chain of freezes and the 0.1 s after it, 1.5 s until
everything is at rest, 0.03 s for one shared flash, the recording's largest gap, all numbers in
`movement-and-camera.md` not marked Celeste, and the limits of the scan. The jump and smoothing
formulas are plain physics and mathematics, derived here and checked by the tests.

All numbers for cutscenes are judgment as well: their lengths, the lead of 0.75 s, the 1.5 s for late
joiners, the way back of 0.4 s, the reading time of subtitles, and every limit of the camera check
(the edge at 0.9, a tenth of the frames, 12 body heights, 90 and 30 degrees a second). The curve is
the published centripetal Catmull-Rom spline, written here from its formula.

## What ran and what did not

- Ran: the core in Node and in Lune with the same cases; the browser module of `techniques.md` in
  Node and once in headless Chrome, where a recording of five runs passed the checker 10 of 10; the
  Roblox modules of `roblox.md` in Lune with stand-ins for the services.
- Ran for cutscenes: path, cut list and cleanup in Node and in Lune with the same cases; the Roblox
  module of `cutscenes-roblox.md` in Lune with stand-ins; the camera check on simulated recordings
  at 30, 60 and 144 frames, each rule with a planted fault. No recording of a real scene yet.
- Did not run: anything in Studio, Godot, Unity or Unreal. The code in `godot.md` and `unity.md` was
  written from the documentation and never compiled.
