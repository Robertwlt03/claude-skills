# Between the clips: speed changes, start, stop, crouch, death

Contents: loops that fade into each other · start and stop · crouch · death.

Examples of all of these: `python3 S/make_examples.py --out clips --only transitions,low,death`.
The times are mine: they pass the checks and were looked at as strips. No game has run them.

## Loops that fade into each other

Walk, jog, run and sprint fade by ground speed. While two of them play at once, their feet have to
do the same thing at the same share of the loop. Otherwise one clip pulls a leg forward while the
other pulls it back, and the legs scissor.

```
python3 S/check_clip.py walk.json jog.json run.json sprint.json --blend
node S/glb-check.mjs hero.glb --loops Walk,Run --blend Walk,Run
```

The check compares when each foot lands, as a share of the loop, and allows 0.06; a quarter of a
step is 0.125. All gaits made here land left at 0 and right at 0.5. If a foreign pair fails, start
one of them shifted by the number the check prints, or cut its loop at the other landing.

Same landings help only when both loops are at the same place. So hand the place over when you
change, and let it run on by each clip's own rate (from Roblox's documentation, not yet run there):

```lua
local share = walk.TimePosition / walk.Length
run:Play(0.2, 1, speed / 16)
run.TimePosition = share * run.Length -- only after Play; Length is 0 until the clip has loaded
walk:Stop(0.2)
```

Change at two different speeds, for example up at 13 and down at 11 studs/s, or a player at the
border flickers between the clips.

## Start and stop

- **Start, 0.3 to 0.4 s:** the trunk falls forward first, within two frames, then the first leg
  swings through and the rear one pushes long. The game moves the character from the first frame on,
  so keep it short.
- **Stop, 0.7 to 0.9 s:** the front foot lands on its heel, 1.5 studs ahead of the hips, the trunk
  leans back by about 20 degrees and the arms fly forward. Then the hips sink 0.85 studs into
  the knee, the chest falls forward, and the front leg pushes the body back up over the rear foot.
  A foot that lands under the body only stands up. The leg sets the limit: with the hips 0.75 studs
  lower it reaches about 1.5 studs ahead. The player may run again at any time: fade out of it,
  never lock it.
- Both meet the run at its first pose. `joined(clip, loop)` in `S/moves.py` leads the last four
  frames there, `front=True` the first four out of it. `--next run.json` compares the two ends.
- Without a stop clip, fade to the idle in 0.15 s. That is better than a slow stop.

## Crouch

- Hips 0.8 studs down, trunk 30 degrees forward in all, face still to the front, one foot ahead of
  the other at hip width, and the whole sole on the ground.
- Going down needs no clip of its own: fade between the two idles in 0.15 to 0.2 s.
- The sneaking walk goes 3.5 studs/s in 26 frames, a foot on the ground for 60 %. It keeps its knees
  bent at push-off; `low=True` in the gait tells the check that this is meant.
- The hitbox is the game's job. A lower pose does not make a character harder to hit.

## Death

Example: `death-back`, 1.17 s, five beats.

1. Hit: the chest is thrown back within 0.1 s, the head comes late.
2. The knees give way; the hips drop straight down, not back.
3. The seat lands at about half of the time. From here on, the body is heavy.
4. The back lands, the arms fall out to the sides, later than the trunk.
5. One small bounce, then still.

- Nothing goes through the floor: the check `floor` looks at trunk, head and hands. The plan says
  `"ends": "down"`, so the root need not come back.
- One clip per direction of the killing blow reads best; front and back come first.
- Hold the last pose: in Roblox the rate goes to 0 shortly before the end. By default the joints
  break at death and no clip is seen, so switch that off first: for players with the new R15 joints
  `StarterPlayer.CharacterBreakJointsOnDeath`, for R6 and NPCs `Humanoid.BreakJointsOnDeath` (from
  the documentation, not yet run). Code that clears all tracks on `Died` has to wait for the clip.
- Or hand over to a ragdoll when the seat lands, and give each part its speed: `ragdoll.md`.
- Nobody waits for it: loot, score and respawn run on the game's clock, not on the clip's.
