# Small open area

One island, valley or district to roam freely, not a large world. Numbers are judgment unless a
source is named beside them.

## Players expect

- What they can see, they can reach.
- A landmark always in view, so a map is a help and not a crutch.
- Curiosity rewarded. In A Short Hike, fishing, boating and a ball game sit off the main path.
- Movement that is fun without a goal.
- No list of thirty equal tasks, and an end they can reach.

## Loop

- **Minute:** see something, get there, find something.
- **Session:** a new ability or piece of knowledge opens places already seen.
- **Whole game:** the picture of the area becomes complete, and the ending gives it meaning.

## Smallest fun version

200 × 200 m, one hill, one movement ability, five finds, ten minutes. No quests. Ask each tester
afterwards to draw the place from memory: what is missing did not work.

## Build order

1. Movement on gray ground with slopes, until people play without a goal.
2. Gray terrain with one landmark. Walk it at real speed before decorating anything.
3. Five places by hand, each of another kind: view, puzzle, person, toy, secret.
4. One collectible that improves movement, so finding things changes how the player explores.
5. Characters and small tasks as data with states, able to finish in any order.
6. Save: position, found places, task states, opened ways.
7. Signs or a map, only for what people failed to find.
8. Loading in pieces, only when a measurement asks for it. A square kilometer often needs none.

People take the opposite of the obvious route. The maker of A Short Hike names exactly this as a
case the design had to survive. So nothing important may depend on one order.

## Starting values

| | Demo | Release |
|---|---|---|
| Area | a third of it | 0.25–1 km² |
| Places | 8–15 | 25–50 |
| Characters | 3–5 | 8–15 |
| Length | 20–30 min | 2–6 h |

- Distance is time times speed. At 6 m/s, something new every 30 to 40 s means 180 to 240 m; a
  small island needs 60 to 120 m. That spacing is a habit of the trade without a solid source, and
  quiet stretches before a big view are allowed.
- Crossing the area takes 2 to 5 min. A faster way to move (gliding, boat) shrinks the world, so
  decide it **before** the size.
- Three goals visible from every viewpoint, at least five kinds of finds, no kind over a third.
- One biome, with zones made by height and color. Fog or water as the border, never an invisible
  wall.

For time: A Short Hike was begun in December 2018, came out in April 2019 and reached Steam that
July. One person did most of it, with some help. A first project takes longer.

## Checks

Each line: run → fails when → *planted fault that must turn it red*.

- **Walk test on a 5 m grid, with the real character** → under 0.5 m in 10 s, or below the ground →
  *cut a hole into the terrain*
- **Every place from the start, with and without each ability** → unreachable, or reachable too
  early without the game coping → *raise one ledge*
- **1,000 random reachable points: time to the next place** → over 40 s in more than 5 % → *delete
  all places but one*
- **Same points: rays to every landmark** → none visible and no sign nearby → *lower the tower*
- **All tasks in 200 random orders** → a task cannot end, a person says something outdated → *let
  two tasks need the same item*
- **Quit and load at 20 places, also in the air and in water** → position, finds or tasks differ →
  *leave one place out of the save*
- **Camera turn at the highest viewpoint, packaged build** → 99th percentile over the frame budget →
  *ten times the trees*
- **First walk over every cell border** → a hitch over 50 ms → *load everything at one border*

Reading the results:

- Use the character for the walk test, not the navigation mesh. The mesh calls places reachable
  where the real body gets stuck.
- Log the paths of people as a picture on the map. Places nobody found need a clearer view, and
  empty areas get cut, not filled.

## Biggest trap

Making the map first. Generated terrain is done in an evening and then asks for months of content;
people cross emptiness and stop. Fix the number of places, multiply by the spacing, and only then
draw the border. If in doubt, halve the area and keep the places.

Second: icons for everything. People then walk to icons and stop looking. Try without a map first.

## Engine

**Unreal** by default: terrain, scattering and light for wide views come along. An area under 1 km²
rarely needs World Partition; measure first.

- **Unity** for a stylized look or modest machines. A Short Hike was made with it.
- **Godot** for a small, simple-looking island, also in 2D from above.
- **Roblox** when roaming together is the point.
- **Browser** for one scene of a few minutes.
