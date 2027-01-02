# Clips made by people

Contents: when · where, and what the license allows · bringing one in · the 180-degree test ·
making it fit.

Everything here ends on R15. For other skeletons use the engine's retargeting, `engines.md`.

## When

Take recorded or hand-made clips for the main sword fights, acting, dances and anything the camera
sees up close. A person's weight shift is worth more than any solver. Use computed clips for gaits
at exact speeds, many small variations, creatures, and to fill gaps.

## Where, and what the license allows

Read in December 2026. Licenses change, so open the page again and save the license text, the date
and the address beside the clip.

| Source | What I found | State |
|---|---|---|
| Mixamo (Adobe) | Free, no royalties, games for sale included. The raw files must not be passed on, so not in an asset pack, a template or a public repository | from Adobe's community FAQ; the official help page did not open for me |
| Quaternius, Universal Animation Library | CC0: any use, no credit needed. Other kits by the same author can carry a license named QAL: read each kit | read at the source |
| KayKit Character Animations | CC0 | read at the source |
| CMU motion capture library | Said to allow products for sale but not the sale of the data | **not verified**: the site did not answer |
| Rokoko motion library | I found shop terms only, no license for the free clips | **not verified**: read it at the download |
| Bandai Namco research motion data | CC BY-NC 4.0: not for a commercial game | read at the source |
| Ubisoft La Forge (LaFAN1) | CC BY-NC-ND 4.0: not for a commercial game, and no changed versions | read at the source |
| Epic Game Animation Sample | For Unreal only, and its page says "Allows usage with AI: No". Whether a coding agent may work beside it was asked in December 2026 without an answer | keep it out of such projects |

A Roblox experience that earns Robux is commercial. Clips from other games, from videos or from
"free animation packs" without a named author are off the table.

Studio can also record: Animation Capture takes body motion from an `.mp4` or `.mov` onto an R15
rig. The beta feature Live Animation Creator must be on (File, Beta Features); the video shows one
person in one steady shot of less than 15 seconds. Use a video of the user or one they may use, then
clean the result.

## Bringing one in

The user downloads the file; ask before you do it. Then:

```
blender -b --factory-startup --python-exit-code 1 --python S/blender_clip.py -- \
    read --file slash.fbx --out slash.json --name slash --in-place
python3 S/check_clip.py slash.json
python3 S/pose_strip.py slash.json slash.png --view back
```

- It reads FBX, GLB and BVH and puts the motion on R15: directions of the limbs, not raw angles, so
  other proportions still fit. Bone names in the usual form are known; for others pass `--map` with
  a JSON object from part to bone, such as `{"RightHand": "hand.R"}`. It only needs the odd ones.
  Missing bones are named.
- A library file holds many motions. Name one with `--motion`; the error lists the names.
- `--in-place` takes the way out of the clip, because in most games the code moves the character.
  Leave it off for a lunge you want to keep, and move the character by code to match.
- Fingers, toes and face are dropped.
- For a GLB that stays on its own skeleton, `glb-check.mjs` finds jumps, reversed knees and sliding
  feet without this step: `engines.md`.
- Recorded clips have no plan and no weapon, so the checker lists edge, contact, reversals and feet
  as "not applicable". For a cut, find the three moments in a strip and add them to the JSON in
  seconds: `"plan": {"windup": 0.2, "contact": 0.3, "follow": 0.4}`, and a `weapon` as in a solved
  clip. For a gait add `"speed"` in studs a second and `"plants": {"Left": [[0.1, 0.4]]}`, the
  times a foot stands. Then these checks count too.
- A clip read this way is no loop and has the priority Action. Set `loop` and `priority` in the
  JSON.

## The 180-degree test

Files disagree on where the front is. The reader measures it from the hips and prints "source turned
by … degrees". Look at one frame from the front all the same: the chest must face −Z. In the game,
play the clip while walking forward. A clip pasted in by another importer that faces backward is
turned at the root, never at each joint.

## Making it fit

1. **Trim** the wait at the start: contact of a light blow by about 0.25 s, or it feels late.
2. **Loop:** cut at the same foot landing, then close the gap.
3. **Speed:** the clip has a ground speed of its own. Measure it from the planted foot and use it as
   `groundSpeed`; do not guess 16.
4. **Grip:** actors hold a stick, not your sword. Look at the blade in a strip and correct
   `Tool.Grip`.
5. Findings on recorded clips are hints. People do bend past these limits. Look before you change.
