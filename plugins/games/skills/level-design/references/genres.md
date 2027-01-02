# The plan in words, open areas, and mistakes per genre

Contents: [The plan in words](#the-plan-in-words) · [Open areas](#open-areas) ·
[Per genre](#per-genre) · [Fights and bosses](#fights-and-bosses) ·
[Pacing](#pacing) · [Teaching without words](#teaching-without-words)

## The plan in words

For a new level or a rebuilt one, write a short text before any position. Use the project's own
place for plans, or `levels/<name>.md` beside the level file. Five headings:

1. **Goals**: what this level is for, what the player can do afterward, how many minutes.
2. **Elements**: only what the game already has. Mark everything new: it costs work outside the
   level.
3. **Beats**: the kinds of play wanted, one line each, not yet in order.
4. **Questions**: what nobody has decided. Ask those that change the layout; decide the rest
   and say so.
5. **Sequence**: one line per moment: *sees … → thinks … → does …*. Put in the moments that must
   happen first (arrival, turning point, exit), then the beats between them.

Check the sequence before you turn it into numbers:

- **The obstacle comes before its solution.** The player meets the locked gate, then finds the key.
  Then ask what else would open that gate by accident, such as an item from an earlier level.
- Read it from top to bottom as one player's story. Who is left behind? What is known too early?
- Two neighboring moments ask for different things. If not, cut one.
- Each moment becomes a node or link in the level file with the same name, and each node appears in
  the sequence. What is on one side only is forgotten or filler.
- Shorter wins: cut moments until the minutes fit, not the time per moment.

## Open areas

"Empty" has two causes, and decoration repairs neither: too much ground per thing to do, or no
reason to choose a direction. Work in this order:

1. **Shrink.** Build the area at the size where it feels slightly too small, and enlarge only there.
2. **Name the places** as `places` in the level file. A tree is no place. A place has something
   to do, find or learn, and one trait no other place has.
3. **Measure.** `void` names the spot farthest from everything, `lost` the share of ground from
   which no landmark shows. Enter a wide floor as one node: split into tiles it is not judged, and
   the output says so. 15 seconds to the nearest place means about 30 from one to the next: a
   starting value. A quiet stretch can be right; accept it with its reason.
4. **Choices in view.** From each place, three to six others should attract (one designer's value).
   With one the way is a corridor, with twenty nobody chooses.
5. **Break the sameness**: height differences, a view that opens late, a shortcut back that is
   unlocked from the far side. Generated ground tends to be flat, mirrored and open.

## Per genre

Read the row of the genre before step 2. Numbers are starting values in studs for a default Roblox
character unless marked otherwise; for other engines, convert through seconds or body widths.

| Genre | Typical mistake | Check |
|---|---|---|
| Obby | Difficulty comes from single jumps at the limit; checkpoints after the hard part only | `reach.mjs`: main way under 70 % of the reach, no chain above six; a checkpoint before and after each hard part; time from death to the next try under 3 seconds |
| Simulator | The first area is huge and empty, the next goal is out of sight | From the spawn the first thing to collect is under 15 seconds away and the locked next area is visible; prompts at least twice their activation distance apart, so two never show at once |
| Tycoon | Plots built by hand and slightly different; buttons that appear behind the player | One plot at the origin, placed by one transform per owner; as many plots as the server has players; each next button in view from the last; the way through the full plot is walked with everything bought |
| Horror | Long corridors with nothing, or a chase that cannot be won | Time until caught = lead / (monster speed − player speed): the next door, corner or hiding place comes sooner; no dead end on the chase route; doors on it 8 to 10 wide; two hiding places reachable from each room; walkway edges visible at the lowest graphics level |
| Shooter arena | One long line of sight rules the map; spawns in view of the enemy | Rays between all spawns are blocked; no sight line longer than the weapons are meant for; every position has two ways in; both teams reach the middle within about 1 second; cover under 3 or over 7 high |
| Tower defense | Straight path, so every tower spot is equal; enemies cut corners | Time in range = path length inside the circle / speed, listed per spot: the best is 2 to 3 times the worst; corners inside two spots' range; the path is as wide as the largest enemy plus 2 |
| Open world hub | Everything looks equally important; stations too far apart | One landmark over 3° from every junction; the main stations under 10 seconds from the spawn, the exit under 20; a loop instead of dead ends; parts and draw calls measured from the busiest spot |
| 2D platformer | Leaps of faith; jumps tuned on the developer's screen | Every landing is on the screen at take-off, at the smallest supported size; new idea first where a miss costs nothing, then with danger, then combined; `reach.mjs` with the values per second |

## Fights and bosses

- Can a hit be avoided by walking? Radius of the attack ≤ speed × (warning − 0.25 s reaction).
  At 16 studs per second and a warning of 1 second, that is 12 studs.
- The arena's radius is at least the largest attack plus half the boss plus two dashes. Ceiling 30
  or more, or the camera sticks to it.
- **The doorway must not be the best spot.** If the door shows the whole arena and has the best
  cover, players stay in it. A wider door does not help. Put cover inside near the entrance, hide
  part of the arena from the door, and give enemies areas they do not leave. Rewards inside work
  only until collected.
- One enemy kind teaches, two are the usual fight, three are hard to read.
- Moving dangers leave a safe window of 0.4 seconds at least, and 1 second where they are
  introduced.

## Pacing

Give each beat of the sequence an intensity from 0 to 5: how much the player has to do and can lose
there, compared with the rest of this level. Starting values, not measured:

- Start at 1 or 2, end at the highest. In between, rise in waves: each peak a little above the last,
  and after it a stretch at 1 or less with something to see, collect or choose.
- The rest comes **before** the peak. That is where the player breathes, saves and sees what is
  next.
- Raise one thing at a time: more speed, or less room, or a new enemy.
- Equal numbers in a row are as tiring as a line of peaks. Lower one of them, not raise another.
- Each skill is taught once without danger before it is tested. A skill taught in a side room is not
  taught for those who pass the room.

Enter it as `intensity`, `teaches` and `tests` (`level-extras.md`); the script warns about the
order. Only players can tell whether a rest is a rest: note where they stop, hurry or put the
controller down.

## Teaching without words

Show the idea where nothing can go wrong, repeat it with a small price, then combine it. If a sign
is needed, the first of the three is missing. Each stage adds one idea, not two.

With a sprint or a mount, the map shrinks: calculate distances with the fastest usual speed.
