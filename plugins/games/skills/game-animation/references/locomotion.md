# Gaits, creatures, jumps, idles and hit reactions

Contents: the table · what people do · what makes it alive · why feet slide · creatures · jump ·
idle · hit reactions · making them. Start, stop, crouch, death and fading between gaits:
`transitions.md`.

## The table

One stride is left plus right. The numbers fit the R15 default character and stand in `S/gait.py`.
They are values that pass the check, not laws.

| | speed (studs/s) | frames (30 fps) | stride (studs) | steps/min | foot on the ground |
|---|---|---|---|---|---|
| walk | 5.5 | 24 | 4.4 | 150 | 55 % |
| jog | 10 | 18 | 6.0 | 200 | 34 % |
| run (Roblox default 16) | 16 | 16 | 8.5 | 225 | 24 % |
| sprint | 26 | 12 | 10.4 | 300 | 18 % |
| creature walk, 2.5 long | 3.0 | 30 | 3.0 | 120 | 62 % |
| creature trot, 2.5 long | 8 | 16 | 4.3 | 225 | 40 % |

- Above 50 % there is always a foot down: a walk. Below, both are in the air for a moment: a run.
  A walk clip played at 16 studs/s is neither.
- Measure the project's real speeds (`WalkSpeed`, sprint value) and make a clip for each. Between
  two clips change over by ground speed; for one clip scale its rate.

## What people do

Measured on people, then converted to the R15 figure, whose hips are 2.19 studs up. With 0.28 m to a
stud that is 0.61 m; a person of 1.72 m has them at about 0.91 m. Equal motion at another size means
speed and time × √(0.61 / 0.91) = 0.82 and length × 0.67. Sources: `SOURCES.md`.

| | people | the same on R15 |
|---|---|---|
| walk | 1.0–1.3 m/s, stride 1.31–1.37 m, foot down 56–58 % | 3.0–3.9 studs/s, stride 3.1–3.3, 113–143 steps/min |
| walk turns into run | near 2.1 m/s | about 6.2 studs/s |
| jog | 2.5–3.6 m/s, 162–171 steps/min, foot down 38–33 % | 7.3–10.6 studs/s, 198–209 steps/min |
| sprint, elite | 9.6–10.6 m/s, 277–283 steps/min, foot down 21–22 % | 28–31 studs/s, 338–345 steps/min |

- So 5.5 studs/s is a hurried walk, 3 to 4 a calm one, and everything from about 6 on should be a
  jog. Roblox's 16 is a fast run, between jog and sprint, where I have no measurement.
- Games sprint with fewer, longer steps than this because they read better; so does the table above.
- The head hardly moves against the world: in walking, running and hopping it nods by no more than
  20 degrees, and its fastest turns stay below about 90 degrees/s.
- In a slow stroll, hips and shoulders turn nearly together. The faster the walk, the more they turn
  against each other: about 100 degrees apart at 1.1 m/s, 140 at 1.5 m/s, where 180 is exactly
  opposite.

## What makes it alive

The check `gait` measures the first five points, `head` the sixth. The numbers of degrees are
starting values, unless the section above gives them.

- Hips and shoulders turn against each other: the hips at least 8 degrees from side to side, the
  shoulders at least 15. A trunk that stays still is the first thing that looks dead.
- They turn against each other: at least 90 degrees apart in the rhythm of the steps.
- The rear leg pushes off long. A knee still bent by more than 35 degrees when the foot leaves the
  ground looks like shuffling.
- From 12 studs/s on, both feet are off the ground for a moment.
- On four legs, hips, chest and head each tip at least 5 degrees up and down.
- The head stays level and looks ahead: a nod of at most 20 degrees in all, and no turn faster than
  180 degrees/s, twice what people do. A head that shakes with the chest looks like a doll.
- The foot rolls: toes up at landing, heel up from half of the stance on.
- A sprint is another motion, not a fast run: more lean, larger arms, and the front thigh comes up
  level as the other foot leaves the ground (`drive`).
- A short step rolls lower: heel and pelvis rise less, or a slow walk keeps its knees bent. The
  generator does this by itself.

## Why feet slide

1. The rate does not follow the ground. Rate = ground speed / clip speed. A clamp on the rate is a
   slide by design; change to another clip instead of clamping.
2. The clip moves the foot at another speed than it was labeled with. The checker measures this.
3. Too few keys. At 30 keys a second a planted foot swam 0.07 to 0.14 studs in fast gaits, so the
   gaits here are baked at 60.
4. The character's scale. Hips 1.3 times as high make a stride 1.3 times as long at the same
   rate. **On a scaled body the clip's ground speed is its own speed × the scale**, so
   rate = ground speed / (clip speed × scale). `matchSpeed` takes the scale as its last value.
5. The stop. Fade to idle within 0.15 s, or the legs run on the spot.

## Creatures

- **Size decides the rhythm.** For a body `s` times as big: stride × s, time × √s, so speed × √s.
  Build the clip at size 1, scale the model, and play the clip at the rate 1/√s; this goes for
  people too. `for_size(CREATURE_WALK, 3)` returns the rate 0.58 and the speed that fits it, 5.2
  studs/s. That is not the clip's `groundSpeed`: keep 3 there and pass the size, as in
  `matchSpeed("Walk", 5.2, 3)`, which gives 0.58 again. `Model:ScaleTo` is meant to scale the
  shift of the hips as well; check in Studio that the feet touch the ground. A big animal with quick
  steps looks like a toy; a small one with slow steps looks heavy.
- **Order of the feet:** walk is hind left, front left, hind right, front right, a quarter apart.
  Trot is diagonal pairs. Two feet of one side together is a pace and reads as a camel.
- The body is not a plank: hips and chest tip against each other, the shoulder of the lifted front
  leg drops, the head nods with each front step, the tail comes late, each piece a little later than
  the one before. Neck and head turn against the shoulders, so that the eyes stay in front. Let the
  boxes of the trunk overlap and put the joint inside the overlap, or a gap opens when it bends.
- Many legs: move them in two groups that alternate, or in a wave from back to front. Never two
  neighbors at once.
- The generator knows `CREATURE`, a box animal. For another skeleton, add a `Rig` table to
  `S/rigs.py`: part, parent, joint, size. Copy the file into the project first.
- On rough ground, planted feet need code at runtime: `IKControl` in Roblox, foot IK elsewhere.

## Jump

Four to five frames down (fewer make the knees snap), arms start before the legs, then a pose in the
air that keeps drifting; a frozen pose reads as a bug. The game lifts the character, the clip never
does. Make takeoff, air (loop) and landing separate when falls differ in length. The landing sinks
for 2 frames (3 when it sinks more than half a stud) and comes up over 6 to 8, and the player may
already run.

## Idle

Four seconds or longer. The chest breathes 1.5 to 2.5 degrees, weight goes from one leg to the
other, and no two joints turn round at the same time. Armed and unarmed need different ones.

## Hit reactions

No wind-up: the body is thrown within two or three frames (in one it is a jump, for the eye as for
the check), swings past, and settles, 0.2 to 0.4 s in
all. Four directions, named after the side the blow comes from. The head comes late. Play them above
the attack only if a hit should break it. Heavy hits are a stagger with a step, longer.

## Making them

```
python3 S/make_examples.py --out clips --only walk,jog,run,sprint,creature
```

For your own values, `dataclasses.replace(RUN, speed=20, frames=15)` from `S/gait.py`, then
`biped_clip("run-20", gait)`. Speed and frames together set the stride. If it says the leg cannot
reach, take fewer frames or a shorter time on the ground. At the edge (a sprint of 10 frames, very
long strides) the check may fail by a little: look at the clip, then change it or allow the check.
Footsteps are markers named `Footstep`.
