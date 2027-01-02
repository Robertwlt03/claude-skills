---
name: game-feel
description: Finds where a game's actions feel flat and makes every jump, hit, pickup and button press answer the player, and builds cutscenes and camera moves. It checks frequent actions first for response, forgiveness (coyote time, jump buffer), outcomes the player can tell apart, weight and feedback, and adds what is missing from one tuning table, with switches, reduced motion and at most three flashes a second. A tested core covers hit stop, shake, jump help and camera paths; it judges a recording of the game and fixes floaty or stiff movement and a lagging camera, asking before it changes such rules. Code for Roblox, browser games, Godot and Unity, notes for Unreal. Use it whenever a game should feel better or needs a cutscene, such as "the sword hit feels flat", "jumping feels stiff", "it stays slow after two hits", "add some juice", "fly the camera to the boss" or "make a skippable intro". Not for rules or levels, performance, interfaces outside a game, or how particle effects look and are built.
---

# Game feel

The game answers at once, shows what came of an action with some weight, and forgives timing where
a human cannot be exact.

## Ground rules

- **Look at the game first.** Play it, or read the action's code and what it triggers.
- **Different before bigger.** Miss, hit and perfect hit must be told apart before any effect
  grows. If the game still feels flat then, add a new reaction, not more strength.
- **Feel follows frequency and success.** An action done every second gets light, quick feedback.
  The largest effect belongs to a rare success, never to a miss or a plain button press.
- **Feedback never hides the game:** enemies, aim and the result stay visible. In doubt, less.
- **One place for the numbers.** Every duration, strength and pitch range is a named value in one
  tuning table. The references give starting points, not laws.
- **Everyone can play it.** Shake, flashes and hit stop each have a switch or a strength setting.
  Reduced motion turns shake, view punches and large movement off; small squash and short fades
  stay. Nothing flashes more than three times a second, even if the user asks. Every sound the
  player needs has a visible cue too.
- **In VR the game never moves the view:** no shake, no field-of-view punch, no tilt, no freeze
  of the head or hands.
- **Feel lives on the player's machine.** Effects play with the input, not after a round trip. A
  hit gets the swing and a light contact at once, the full success effect once the server confirms.
- **Keep the look and the rules.** Do not change what an action does (damage, reach, speed,
  acceleration, gravity) or invent a perfect hit, unless the user asks. Forgiveness that changes
  timing windows is the exception, and you name it. When the complaint is about such a rule
  ("floaty", "slides"), propose values with their effect on the levels and wait for the yes.
  Other ideas go under "Not done".
- **Nothing leaves the machine** unless the user asks: no commit, push or publish.

## Steps

1. **Find the actions,** most frequent first: move, jump, attack, get hit, collect, press a menu
   button. `node scripts/feel-scan.mjs <project>` lists moments without feedback and risky lines;
   read each place. Then read what the task needs:
   - always `references/techniques.md`, and the engine's file: `references/roblox.md`,
     `references/godot.md` or `references/unity.md`;
   - `references/outcomes.md` when an action can succeed in degrees, for "more juice", or for VR;
   - `references/movement-and-camera.md` when walking, jump height, stick or camera feel wrong;
   - `references/cutscenes.md` for a cutscene, an intro or any camera move the player does not
     steer, in Roblox with `references/cutscenes-roblox.md`. For that alone, skip steps 2 and 3.
2. **Check each action** and note what is missing:
   - **Response:** is there a visible change within about 100 ms of the press?
   - **Forgiveness:** where timing matters, does the game help (coyote time, jump buffer,
     variable jump height, corner correction, generous hit areas)?
   - **Outcome:** can miss, hit and perfect hit be told apart without sound, and without color?
   - **Weight:** do impacts land (wind-up, hit stop, follow-through)?
   - **Feedback:** what does the player see, hear and feel: motion, varied sound, particles,
     flash, camera, rumble?
3. **Rank the gaps:** frequent actions without response, then forgiveness on the core movement,
   outcomes, weight, missing feedback, new reactions, and last stronger versions of what exists.
4. **Add them** in that order, each in the engine's own way, from the tuning table, behind the
   switches. An action you touch gets all it lacks: a forgiving jump also gets its light
   take-off and landing feedback. Reuse the project's own tween, sound and camera code. Where it
   has none for hit stop, shake, flashes, jump help or scenes, copy the tested core:
   `scripts/feel-core.mjs` for the browser, `scripts/FeelCore.luau` for Roblox. Give the effects
   three strengths: light is half the middle one, strong one and a half times. Ship the middle one;
   timing windows and the flash gap are the same in all three.
5. **Prove it.** Where the game can run, let it record itself and run
   `node scripts/feel-check.mjs <log>`; `references/proof.md` has the format and a recorder per
   engine. `NOT RUN` is no pass; name looser limits. Remove the recorder. Otherwise trace the code
   path once and run the project's checks. Either way:
   - Trigger every effect twice in quick succession: afterwards speed, camera and colors are back,
     and nothing created for the effect is left over.
   - Trigger ten hits in a second: at most three flashes, no freeze over 0.25 s.
   - Press a button during hit stop: the press still counts afterwards.
   - Turn on reduced motion, then each switch: that part is gone and the outcome still readable.
   - No effect runs on the server.
   - A cutscene watched, skipped at once, left or died in ends in the same state, and the camera
     comes back without a jump.
6. **Report** in the user's language, in the shape below. "Traced" is not "played" or "recorded":
   say which. You cannot feel it: name one value to try by hand.

## Report

```text
<status line: n actions improved; played, recorded (the checker's first line) or only traced;
what was not checked>

| Action | Before | Added | Tune in |
|---|---|---|---|
| Sword hit | damage only | hit stop, flash, 3 sounds, small shake | Feel.HitStop, Feel.Shake |

Switches: <where the player turns shake, flashes and hit stop off or down>
Not done: <the next steps worth taking, or "nothing">
```

## Example

❌ The same shake on every step, and a full-screen white flash on every swing, hit or not, five
times a second in a fight.

✅ A miss is a dull swish and nothing else. A hit freezes both fighters for 80 ms, flashes the
target white for a tenth of a second, plays one of three sounds and adds a little shake. The blow
that breaks a shield cracks it in its own way, which no other hit does. All values sit in one
`Feel` table, and Reduce Motion or a headset turns the shake off.
