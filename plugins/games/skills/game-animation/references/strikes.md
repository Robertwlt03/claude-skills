# Swings, combos and grips

Contents: timing · the poses that matter · writing keys · combos · what goes wrong ·
what this cannot do. Read `grips.md` first: it settles how the weapon is held.

## Timing

Frames at 30 fps. Starting values from one author's measurements and common practice; playtest.

| | wind-up | blow | follow | recovery | contact at | whole clip |
|---|---|---|---|---|---|---|
| light | 3–5 | 2–3 | 3–5 | 10–14 | 0.17–0.27 s | 18–27 |
| last hit of a combo | 8–12 | 2–3 | 3–5 | 15–25 | 0.33–0.50 s | 28–45 |
| heavy | 8–18 | 2–4 | 3–6 | 20–30 | 0.33–0.73 s | 33–58 |

Wind-up and blow add up to the contact time, all four to the length. The recovery is the way back to
the guard with a small settle; the player may act before it is over.

- Something visible moves within the first two frames, or the button feels dead.
- An enemy's blow needs a wind-up the player can read: at least 0.45 s, 0.5 s for a boss.
- The next cut may start after about 70 % of the recovery, at the marker `ControlBack`. Fade 0.04
  to 0.1 s.
- Speed: slow into the top of the wind-up, fastest at contact, braking after it. A clip that slows
  down before contact looks like a push.
- Hit-stop is a job for the game at runtime. A pause baked into the clip also stops when you miss.

## The poses that matter

- **Weight:** the hips go back over the rear foot in the wind-up and forward over the front foot in
  the blow, and they sink. Without that the upper body swings on a stand. A named key without `move`
  gets a shift by itself; a heavy blow needs more, so write it. The check `weight` wants 0.3 studs
  of travel, and 0.7 when contact comes after 0.35 s.
- **Step:** a heavy blow steps. Give the front foot another place at `contact`: it lifts near the
  top of the wind-up and stands one frame before the hit. Give the rear foot the same place and
  another turn, and it pivots on its toes; its heel comes up by itself when the weight leaves it.
  In a combo let the hips fall back a little between the cuts, so that each one has a way to go.
- **Order:** hips first, chest about a frame later, the arm last. The solver does this through
  `LEAD`; the check `order` fails when the chest beats the hips or all move at once.
- **Settle:** a key shortly before the guard that goes a little past it, 2 to 4 degrees.
- **Twist in the body:** 35 to 60 degrees between hips and chest at the top of a big wind-up, 10 to
  15 at contact. The body gives the power; an arm alone looks weak.
- **Overhead, wind-up:** hand above the shoulder, forearm up, blade hanging behind the back.
- **Overhead, contact:** hand about 30 degrees below the shoulder, arm almost straight (1.6 to 1.7
  studs from the shoulder on R15), the point still 25 to 30 degrees up and a little to the side.
  A blade that points straight ahead is a dot for whoever stands in front.
- **Overhead, end:** low and to the left with the hips turned along. Straight down, the body hides
  the blade from the camera behind the player. With two hands go down to the right: to the left the
  handle would cross the left arm.
- **In sight from behind:** the check `visible` wants half of the weapon's outer third past the body
  at the top of the wind-up and at contact. Three things bring it out: contact while the weapon
  still points 20 to 30 degrees up, a trunk tilted about 10 degrees away from it, and a target a
  little beside the middle. A thrust goes past the shoulder and a little up, toward the head.
- **Horizontal:** the hand leads and the blade trails the forearm by 30 to 60 degrees. A blade that
  is further round than the forearm forces the wrist to roll over: that is the broken look. At
  contact it still points to the side it comes from, so it is seen from the front.
- **Follow-through** covers a real angle. If it is short, the blade must brake before contact.
- **Thrust:** the point leads, so the edge does not matter. Set `"thrust": True` at `contact`. The
  fist goes back beside the ribs and the blade already points forward, near the line it will run on.
  The front foot lands under the knee, the rear leg ends long, and the hips go on after contact.
  Give it six frames of wind-up or more: with four or five a check refused my example.
- **Backhand:** it easily becomes a flick of the arm. Turn chest and hips as far as in the forehand,
  and lead the hand past the body, not across it.

## Writing keys

`S` as in the main file. Keys are described at the top of `S/strike.py`; copy the nearest example.
A game that ships an example clip, changed or not, names its author in the credits. Tell the user:
"Parts adapted from the vault of fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, CC BY 4.0,
https://creativecommons.org/licenses/by/4.0/, changed."

```python
import sys
from pathlib import Path

sys.path.insert(0, "<S>")
from clip import save
from make_examples import GUARD, LUNGE, STANCE
from strike import nudge, strike_clips, weapon

HELD = weapon(length=4.5, angle=60)
KEYS = [
    {"at": 0, "feet": STANCE, **GUARD},
    {"at": 0.40, "name": "windup", "hips": (-6, -26, 0), "chest": (-14, -40, 0),
     "move": (0.10, -0.30, -0.42), "hand": (0.30, 0.85, -0.05), "blade": (0.40, -0.10, -1)},
    {"at": 0.50, "name": "contact", "feet": LUNGE, "hips": (8, 14, 0), "chest": (18, 0, 0),
     "move": (0, -0.54, 0.28), "hand": (-0.35, -0.70, 1.45), "blade": (-0.15, 0.25, 0.90)},
    {"at": 0.60, "name": "follow", "hips": (10, 32, 0), "chest": (22, 34, 0),
     "move": (0, -0.72, 0.60), "hand": (-0.80, -1.05, 1.10), "blade": (-0.95, -0.20, 0.33)},
    {"at": 1.40, "name": "recover", "feet": STANCE, **GUARD},
]
clip = strike_clips(["smash"], KEYS, HELD)[0]
print(clip["plan"]["solver"])
save(clip, Path("smash.json"))  # refuses to replace a file; force=True allows it
```

- Times sit on whole frames (n / 30); the solver rounds them.
- `strained` in the plan names keys where a wrist or reach went past its comfortable range. Move
  the hand or the blade of that key by 0.1 to 0.3 studs.
- `nudge(KEYS, HELD)` tries small shifts around your keys and returns better ones. It takes
  20 to 60 seconds for one cut. Use it for the last few degrees, not to rescue a wrong pose.
- `HitStart` and `HitEnd` go in one frame before and three after contact; `hit=(-1, 3)` changes it.
- `ControlBack` marks the moment from which the player's next input may break in: 70 % of the way
  from `follow` to the end, `free=0.7`. Pass `free=None` for an enemy. The rest plays only when
  nothing is pressed.

## Combos

Write all cuts as one list and give `strike_clips` one name per cut. It solves them together and
cuts at the keys named `link`, so each end is the start of the next. From a forehand to a backhand
the arm needs nine frames or more to roll over; with less it snaps. Every cut also needs a way home
for the player who stops: play a short fade to the idle from the link pose.

Expect rounds here. I moved the hands of the named keys by chance (0.08 studs) and the blades (0.12
of their length) and counted how many versions pass every check without any repair, 20 each with the
seeds 9 and 4: overhead 38 of 40, horizontal 39, combo 24, thrust 24. In a thrust the point has to
run along its own path at full speed, and a combo asks for three good cuts at once. `python3
S/make_examples.py --vary 20 --seed 9` repeats the count; it takes 15 to 30 minutes. When a version
of yours fails, change one key at a time and solve again, about 20 seconds for a combo. In the
backhand, keep the hand well in front of the chest and to its right.

## What goes wrong

| You see | Usual cause | Change |
|---|---|---|
| Forearm spins | blade further round than the forearm | let the blade trail; other wind-up |
| Elbow jumps | two far poses of the hand, few frames | more frames, or a key between |
| Blade cuts through the back | wind-up too deep | hand further out, blade steeper |
| Soft hit | no follow-through | key 4 further round, 3 frames after contact |
| Whole thing is stiff | hips and chest hardly move | double their turn first |

## What this cannot do

No facial expression, no fingers, no hands that change places on a handle, no throws or grapples
between two characters. R6 has no elbow and no waist: hip and chest turn add up and drag the legs
along, so use half the turn. It gets a readable chop or jab, not a fencer.
