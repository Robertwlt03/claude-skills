---
name: game-animation
description: Makes, repairs and checks character animation for games: 3D clips (idle, gaits, start and stop, crouch, jump, one- and two-handed melee swings, hit reactions, death, creatures) for Roblox R6 and R15 and, through GLB, for Unity, Unreal, Godot and the web, and drawn 2D animation (sprite sheets). A solver turns a few poses into a clip without twisted arms or sliding feet; checkers measure clips between their keys (joint limits, pops, loop seam, contact, grip), GLB files and sprites. It also brings recorded clips onto a rig, guides retargeting and root motion, plays clips in Roblox, and lets bodies fall by physics (ragdoll, knock-down, get-up). Use it whenever a character should move or motion looks wrong, such as "make a heavy sword swing for my R15 character", "the feet slide when I sprint", "my sprite's attack feels weak" or "why does my attack animation not play?", even when the user does not name the skill. Not for modeling or skinning, art style, other pictures, camera shake, hit-stop, sound or menus.
---

# Game animation

Raw joint angles look plausible in every key and break between them: the arm turns over, a foot
swims. This skill writes poses, lets a solver find the joints, and measures what the player sees
between the keys. Whether it is good motion, somebody has to see.

## Ground rules

- **Poses, not angles.** Say where hand, blade, hips and feet are at a few moments. Never type
  arm rotations, and never repair a baked clip key by key: change the pose and solve again.
- **Heavy is timing, not slowness.** Never play an attack below 1x to give it weight. Make the
  wind-up and the recovery longer; the blow itself stays two to four frames at 30 fps.
- **The button is answered at once, and control comes back early.** Something moves in the first two
  frames. A player's move has a marked moment after the blow from which new input may break in.
- **Legs follow the ground.** Playback speed is ground speed divided by the speed the clip was
  made for, without a clamp. Roblox's default speed of 16 is a run, not a walk.
- **A pass is a filter, not praise.** Zero findings means "not broken". Look at the pictures, have
  a fresh reviewer or the user judge the motion, and say who did.
- **Limits stay.** Fix the pose, or accept a finding with `--allow` and give the reason. Do not
  edit a limit to get a pass.
- **Important sword fights deserve people.** For the hero's main attacks, say that a recorded or
  hand-made clip will look better, and offer the way in `references/recorded-clips.md`.
- **Nothing leaves the machine** unless the user asks: no upload, publish, commit or push. Ask
  before you install software, download a clip or spend money.

## Steps

`S` is `${CLAUDE_SKILL_DIR}/scripts`; quote the path, it may hold spaces. Python 3.10 (on Windows
`py -3` instead of `python3`) for 3D clips, Node 22.2 for pictures and GLB files, Blender only to
write a GLB and to read recorded files. Write into the user's project, never into this folder.

1. **Find the rig and the use.** R6 or R15, another skeleton, or drawn pictures; ground speeds in
   the project; who sees it and from where. If something exists and is wrong, look at how it is
   played first: priority, weight, speed, loading, in Roblox with `references/roblox-playback.md`.
2. **Choose the way.**
   - Drawn pictures: read `references/sprites.md`, follow it instead of steps 3 to 7, go on at 8.
   - A clip that exists, as a GLB or in Unity, Unreal, Godot or the browser: measure it with
     `S/glb-check.mjs` as in `references/engines.md`, then step 8.
   - Gaits, jumps, hit reactions, light cuts and creatures: the scripts.
   - A hero's main attacks, dances, acting: recorded clips. Say which and why.
   - A body that goes limp (ragdoll death, knock-down and get-up, stumble): read
     `references/ragdoll.md`. Steps 3 to 7 are only for its two get-up clips. A plain death is a
     clip.
3. **Set the timing** before any pose: contact time, total length, hit window, control back. Write
   it down in frames. Take the user's numbers where there are any. With a weapon, write one line
   beside it: weapon and length, where each hand holds, what strikes, what it aims at. Read
   `references/grips.md`; it also covers two hands and the arms of R6.
4. **Write the poses.** Start from the nearest one in `S/make_examples.py` or `S/moves.py`.
   - Swings and combos: read `references/strikes.md`.
   - Weight first: hips back in the wind-up, forward and down in the blow, a step for heavy hits.
   - Gaits, creatures, jump, idle, hits: read `references/locomotion.md`. Start, stop, crouch,
     death, gaits that fade into each other: `references/transitions.md`.
5. **Solve and check.** The scripts print what the solver had to strain. Then run
   `python3 S/check_clip.py clip.json`; a combo with `--chain`, a loop as it is, fading gaits
   with `--blend`. Read `references/checks.md` when something fails: it says which pose to change.
6. **Look.** `python3 S/pose_strip.py clip.json strip.png --view back --black`, then `front` and
   `side`. In black, from the game camera, wind-up and contact must read. The check
   `visible` only tells whether the weapon is in sight.
7. **Hand it to the engine.**
   - Roblox: `S/ClipBuilder.luau` makes a KeyframeSequence for the rig in Studio;
     `S/ClipPlayer.luau` plays it. Read `references/roblox-playback.md` before you wire it up.
   - Others: `blender -b --factory-startup --python-exit-code 1 --python S/blender_clip.py --
     write --clips a.json b.json --out moves.glb`. It reads the file again and compares. It
     holds a figure of boxes; the user's character gets the motion by retargeting:
     `references/engines.md`.
8. **Have it judged.** Give the strip to a fresh reviewer (a subagent if you have one) and ask
   only "what is this character doing, and what looks off?". Without one, look yourself and say so.
   At most three rounds; then show the user.

Before you report, go through your own result once: every clip checked after its last change, the
same grip in game and clip, tracks loaded once, markers named as the code expects. For a limp body:
a recorded fall passed `S/fall-check.mjs`, or the report says that none was recorded.

## Report

```
<clip>: <seconds>, contact at <time>, hit window <from> to <to>, control back at <time>,
        made for <speed>
Checked: <n> passed; <failed or allowed, with the reason>
Looked at by: <reviewer or me>, what was named, what still looks weak
Chosen by me: <timing, grip or speed the user did not give>
Not checked: <playback in the engine, layers, the weapon's own model, ...>
You do: <upload, grip in the Tool, ...>
```

## Example

❌ "Your heavy swing is ready!": eight hand-typed arm rotations, the forearm turning 160 degrees
between two keys, and `AdjustSpeed(0.6)` to make it feel heavy.

✅ (made up) "The overhead cut is ready: 1.33 s, contact at 0.43 s, hit window
0.40 to 0.53 s, control back at 1.07 s. All checks that apply passed. I looked at the strips myself:
wind-up and blow read from behind, the way back is plain. The grip is tilted by 60 degrees, so set
the same in the Tool. Not checked: playback in Studio."
