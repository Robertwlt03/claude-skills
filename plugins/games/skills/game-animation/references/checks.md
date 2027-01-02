# What the checker measures

Contents: how to run it · the checks · one bad key · the limits · what it cannot see.

```
python3 S/check_clip.py cut.json                          one clip
python3 S/check_clip.py c1.json c2.json c3.json --chain   a combo, each end against the next start
python3 S/check_clip.py cut.json --contact 0.15,0.4       contact must fall in this window
python3 S/check_clip.py walk.json run.json --blend        loops that fade into each other
python3 S/check_clip.py start.json --next run.json        its end against the start of the run
python3 S/check_clip.py cut.json --allow edge --json r.json
```

The first line is the verdict, `PASS  check_clip  17/17`. Exit code 1 means a finding that was not
allowed, 2 a file that is no valid clip, or one that would be replaced without `--force`. "Not
applicable" is not a pass: the clip has no blade, no plan or no arms for that check. With
`--contact`, a clip without a contact in its plan fails. Drawn pictures, GLB files and bodies
that fall have checkers of their own: `sprites.md`, `engines.md`, `ragdoll.md`.

| Check | Finds | Change |
|---|---|---|
| data | parts pulled out of their joint, or a stiff limb that slides too far; in code also a broken clip (exit 2 on the command line) | the source; never patch by hand |
| loop | a jump in pose or speed at the seam, each joint compared with itself and its twin on the other side | last key = first key |
| speed | a joint that races, a step twice as large as those beside it, one to three keys that jump out and back; the root like a joint | a key in between, or more frames |
| roll | the sword arm turns over 25° in a frame away from contact | blade direction at that key |
| reversals | the arm rolls back by more than 10° within the swing | wind-up or follow: one of them asks for the other direction |
| wrist | flex over 75°, sideways over 40°, twist over 95°, a snap | grip first, then the blade |
| hinges | elbow or knee the wrong way, sideways, or flipping | hand closer or further, elbow out |
| arm in body | an arm that stays in chest or head | hand further out |
| blade in body | the blade in head, chest or hips | steeper blade, wider path |
| feet | a planted foot that slides or sinks, or stands too short to be measured | stride: speed and frames; rate in game |
| floor | trunk, head or hands under the ground | `move`, above all in a fall |
| legs | legs that go through each other, in one piece or with knees | feet at hip width, less turn |
| neck | a head turned, nodded or tilted further than a neck goes | `head`; turn the chest along |
| tempo | a blow in slow motion, or faster than an eye can follow; a wind-up or way back without end | times in the plan |
| visible | the body hides the striking end of the weapon from the player at wind-up or contact | `strikes.md`, overhead |
| grip | the left hand off the second grip, a handle across its fist, a weapon held upside down | `grips.md` |
| root | the pelvis does not come back or drifts | last key's `move` |
| edge | the blade hits with its flat; in a thrust, the point does not lead | roll of the grip, path before contact |
| contact | contact outside the window, or the tip already braking | times, longer follow-through |
| markers | a hit window open-ended or beside contact; control back too early | `hit`, `free` |
| start | nothing moves in the first 0.07 s | begin the wind-up at once |
| still | a frozen stretch over 0.3 s | let a held pose drift a little |
| next | end and next start differ by more than 5° | solve the combo as one list |
| weight | a strike whose hips hardly travel | `move` at wind-up and contact |
| order | chest before hips, arm before chest, or all at once | more turn in the hips; `LEAD` |
| head | a head that nods or shakes in a gait on two legs | `head`; chest and hips turn less |
| blend | two loops whose feet land at other shares | `transitions.md` |
| gait | a stiff trunk, shoulders that turn with the hips, a bent knee at push-off, a run without flight | `turn`, `ahead`, `stance` |

It also prints when each part of the body turns fastest. A loop is a circle for every check: what
happens at its last keys goes on at its first ones.

## One bad key

- A key counts as a jump when it lies more than 15° (the root: 0.2 studs) off the way between its
  neighbors, and more than 1.7 times as far as they lie off theirs, measured without it. Two or
  three keys may stand off a little more (19° and 23°). Below 30 keys a second the 15° grow with the
  square of the gap, because a real motion bends more there.
- A step counts as a pop above 30° (the root: 0.5 studs) when it is twice as fast as those beside
  it.
- A part has to jump against its parent and in the world, though from 30° on it has to stand out
  from its neighbors in one of the two only. A head that looks ahead over a whipping trunk turns
  fast in its joint only, and that is no fault.
- **In the swing**, from 0.1 s before the wind-up mark to the follow-through, only trunk and weapon
  arm may race, and their pops count from 45° on. Head, legs and the free arm get no discount, and a
  jump out and back gets none anywhere.
- What that finds: I turned every joint at every key of 19 example clips (the first and last of
  a clip without a loop left out) by a fixed angle around two axes, 18,062 times for each angle. Of
  the jumps of 50° all but 2 were found, of 30° all but 122 (99.3 %), of 20° 96 %, of 16° 87 %. The
  missed ones sit where the joint is at its fastest anyway. In the idle and in slow gaits hardly
  any is missed, in blows and hits most.
- And a part that turns in one frame of the blow and stays there, every joint and frame of four
  swings: of 90° 346 of 360 were found, of 60° 304, of 45° 208.

## Where the limits come from

They stand in one table, `LIMITS`, in `S/check_clip.py`. Joint ranges follow the human body with
some room for style. The arm limits of 25° a frame and no reversal follow one author's measurements;
the 10° for a reversal is mine, because smaller ones were not visible in the pictures. Foot, start,
still, weight, order, gait and those for jumps are my starting values, and so are second grip, legs,
floor and blend. The 20° for a nodding head is measured on people; its speed is twice theirs. The
limits for jumps lie above everything that the examples and about 200 variants of them do by
themselves. A stiff R6 leg tips over its edge, so its foot may move 0.4 studs.

- **Neck:** 80° to the side, 60° down, 80° up, 50° tilted. 122 people turned theirs by 61° on
  average and 86° at most, and nodded 40° down and 60° up with a spread of 10; the limits for
  nodding stand two spreads above the average. The one for tilting is mine.
- **Tempo:** a blow of 0.05 to 0.25 s, a wind-up up to 1 s, control back within 1.2 s of contact.
  People need 0.16 s for a bat and 0.23 to 0.30 s for a golf club; the blows here take two to five
  frames. The limits are my choice between the two. A boss may wind up longer: allow `tempo`.
- **Visible:** half of the weapon's outer third has to be in sight, from a camera 12.5 studs behind
  the head, level and tilted down by 10° and 20°. A thrust runs straight away from that camera, so
  only the view from 20° counts. Weapons under 1 stud are left out. Camera and limit are my choice.
  In a game seen from the side or from above, allow it and look at the strip from there.
- **Legs:** the middle lines stay 0.6 studs apart, in one piece 0.75. The boxes are 1 wide, and in my
  run the knees pass at 0.67, so some overlap in a stride is normal.

## What it cannot see

- Whether the motion has weight, style or intent. That a weapon is in sight does not make the pose read.
- A planted foot that spins on the spot: nothing measures how a sole twists.
- A single bad key below the limits above, or one that a fast motion hides, see the figures there.
- **A floor that moves** (boat, lift, train): the checker knows only ground that stands still. In
  the game, measure the foot in the floor's own axes at both frames, with
  `floor.CFrame:PointToObjectSpace(foot.Position)`. On a boat under way, a foot that keeps its
  place in the world is the one that slides.
- Blending with other clips, the avatar's clothes and proportions, network delay.
- Fingers, two characters touching, a left hand that lets go on purpose: allow `grip` then.
- A good clip can fail on purpose: a cartoon swing, a kick that strikes within 2 frames, a full spin
  in 0.6 s, a fast punch. Look at it, then allow the check and give the reason.

`python3 S/test_clip.py` tests the solver and has, for each check, a clip that fails and one that
passes. `S/test_blender_clip.py` does the way through Blender, `S/clip.test.luau` and
`S/ragdoll.test.luau` the Luau modules.
