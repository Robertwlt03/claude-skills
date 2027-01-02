# Grips: before the first key

Contents: one line first · how each weapon is carried · the fist · two hands · arms in one piece.

## One line first

Write this down before any pose, and show it to the user with the timing:

> Great hammer, 4.2 studs, head up; right hand high on the handle, left hand 0.75 studs below it,
> both thumbs toward the head; the face strikes; target: the chest of a player 4 studs away.

Look at the model for it: which end is the head, along which axis the handle runs. A weapon held
upside down comes from skipping this line.

## How each weapon is carried

Name the class with `weapon(kind="hammer")`. The check `grip` then reads how far the blade or head
points up in the first pose. The ranges are my judgment.

| Class | hands | points up in the guard | usual blow |
|---|---|---|---|
| sword | 1 | 10 to 85 degrees | cut, thrust |
| dagger | 1 | -20 to 85 | thrust, short cut |
| greatsword | 2, left at the pommel | 15 to 85 | cut from the shoulder |
| hammer | 2, left at the end | 15 to 85 | from above |
| polearm | 2, left in front | 10 to 85 | thrust, wide cut |
| spear | 1 or 2, left in front | -15 to 60 | thrust |

## The fist

- A relaxed fist holds a blade 60 to 65 degrees off the forearm and reaches about 22 to 80.
  A Tool with an unset `Grip` holds it at 90, which no wrist can bring into line for a cut.
- `CFrame.Angles(math.rad(30), 0, 0)` as `Tool.Grip` gives 60 degrees when the blade runs along the
  handle's +Y and the edge looks to −Z. Other models need other axes: look at yours.
- Turn the weapon in the hand before you bend the wrist. The solver tries rolls from −45 to 60
  degrees and stores the best in the clip (`weapon`). A whole combo shares one roll.
- The game has to hold the weapon in the same grip while the clip plays, and put the old grip back.
- An edge 15 to 30 degrees off the path is fine when it shows the flat of the blade to the camera.

## Two hands

```python
from hands import second_grip
HELD = weapon(length=4.2, kind="hammer", second=second_grip(R15, -0.75))
```

`at` counts from the right palm along the handle: above 0 toward the tip, below 0 toward the end.
`underhand=True` turns the left palm up, as in front on a polearm. You pose the right hand as
always. At each frame the left arm is solved onto its place, with the elbow on one smooth way
through the whole clip. `great-overhead` and `polearm-thrust` in `S/moves.py` are worked examples.

- **The left arm is the short one.** Keep both hands in front of the breastbone, 1 to 1.6 studs
  ahead of the shoulders, and turn the chest with the weapon. `strained` says "left hand 0.72 short
  of the second grip" when a pose asks for more: bring the right hand toward the middle.
- **Hands 0.7 to 0.9 studs apart** work on R15. Closer, the fists touch; further, one arm is
  stretched all the time.
- **Over the head** the hands come to the height of the face, no higher, and the head of the weapon
  hangs back.
- **In a thrust** the chest stays turned, 55 to 60 degrees from hips and chest together, and step
  and arms push. If the chest turns with the blow, the point leaves its line.
- Give the blow five frames from the top with a long handle. In four, the left hand rolled too fast.

The check fails when the left palm is more than 0.15 studs off its place in any frame, or when the
handle runs more than 35 degrees across the left fist. In the game the left hand only follows the
clip: a weapon with another handle length needs its own clip, or `IKControl` on the left hand
(from the documentation, not tried).

## Arms in one piece

An R6 arm cannot bend, so it gains reach by sliding in its joint, along itself: back in the wind-up,
out at contact. The solver does it by itself, by at most 0.45 studs; a leg slides level under the
hip by at most 0.30. With more, a gap opens at the shoulder. `strike.fist()` is the bare
fist as a weapon. The clip keeps the slides as `shifts`, and `ClipBuilder` writes them into the
poses.

The jab in `S/moves.py` puts the fist 2.7 studs ahead of the torso at contact, 3.1 ahead of where
the character stands. Most of that is the body: right foot and right shoulder in front, 36 degrees
turned in the guard and 60 at contact. At that turn 2.9 is the end with a slide of 0.45; 3.3 would
need about 0.9, and the arm would hang free of its shoulder.

Legs in one piece cannot step around each other. The check `legs` wants their middle lines 0.75
studs apart, so keep the feet at hip width, 1 stud, and turn hips and chest less than on R15: the
body drags the legs along.
