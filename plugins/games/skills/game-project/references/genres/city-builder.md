# City builder

Placing buildings changes what the next building needs. Factories with belts and exact rates are a
neighbor genre; here people, space and upkeep decide. Numbers are judgment unless sourced.

## Players expect

- Before placing: cost, upkeep, range and effect on neighbors, shown on the ground.
- For every shortage the reason and the place: "no bread: mill has no workers", with a jump to it.
- Pause with full building, two or three speeds, undo of the last placement at full price.
- Overlays for supply, mood and traffic; lists that can be sorted.
- Moving and tearing down without a punishment for trying.

## Loop

- **Minute:** see a need, choose a place, watch the first delivery.
- **Session:** survive one pressure, unlock one building, redo one district; 30 to 60 minutes.
- **Week:** a new map or condition that makes the last layout wrong.

## Smallest fun version

One map, 8 buildings, 3 resources, 1 pressure such as winter, won or lost in 30 to 45 minutes. Two
different layouts must be able to win. No research tree, no second map.

## Build order

1. Grid, placement and the numbers of a city as pure rules, without a picture. One tick computes
   the whole city.
2. The data sheet: cost, upkeep, workers, input, output, range per building.
3. Two or three **test cities** as files, with a script that prints gain and loss per tick for
   each. Run it after every change of a value.
4. Explanation of every shortage. Before more buildings, since people blame the game otherwise.
5. Pressure, loss with a warning, win.
6. Visible residents. They show the numbers; they do not carry them (see the trap).
7. Unlocks, then conditions and maps.

## Starting values

- First building stands after 30 s, first delivery seen within 60 s.
- A new need every 5 to 8 minutes, and never two new ones at once.
- Upkeep takes 60 to 80 % of income in the middle of a game. Below that money stops mattering,
  above it one mistake ends the city.
- Warning at least one full season before a collapse, with one way out that can be afforded at that
  moment.
- Loss of residents slows itself: at most 10 % leave per season. Otherwise fewer workers make less
  food, which makes fewer workers, and the player watches ten minutes of a lost game.
- Release size for one person: 25 to 40 buildings, 4 to 6 conditions, 6 to 10 maps.

## Checks

Bots build through the same placement rules as people: greedy, cautious, random.

| Run | Fails when | Prove the check once |
|---|---|---|
| 1,000 cities per bot | random survives as often as cautious | set upkeep to 0 |
| Every collapse, replayed from the warning | no affordable action saves the city in over 5 % of cases | shorten the warning to one day |
| Stock of each resource over time | above 5 times the dearest wish, or the last useful purchase long before the end | double one source |
| Longest stretch without a needed action, after hour one | over 5 minutes at top speed | remove the seasonal need |
| Best layout of each bot, compared | over 70 % the same buildings in the same order | make one building strictly better |
| Every shortage in a test city | the text names another cause than the one you planted | cut the road, expect "no road" |
| Save, load, 1,000 ticks, against the run without saving | any difference in the city's numbers | leave out goods in transit |
| Three times the planned city | tick or picture over its time budget | give each resident its own path search |

## Biggest trap

**The city that runs itself after two hours.** Once every need is covered, the player waits. More
buildings only move that moment. Better: shorter settlements with an end, each with a condition
that breaks the favorite layout (no river, sick season, two groups that dislike each other).
Dawnfolk, a small roguelite city builder by one developer, sold 10,000 copies in its first five
days in February 2025.

Second: **a path search per resident.** Thousands of them eat the frame time, and lost residents
break the economy. Let goods and workers move as numbers between connected buildings; let a few
hundred visible figures follow one shared direction map per destination. Nobody counts them.

Third: counting on the market. One count (indie games on Steam from $4.99, February 2023 to
November 2025) saw 18 % of 217 city builders pass $100,000, with a median of $3,900. Another saw 2
of 397 reach 1,000 reviews in 2025. Different goal lines, same message: the typical one earns
little.

## Engine

**Unity** by default: many equal objects in 3D, a free camera, and tools for large numbers of them.

- **Godot** wins for 2D or tiles, and for a small 3D town; use its instanced meshes for repeats.
- **Browser** for a flat, short city that people open from a link.
- **Unreal** only if the person already knows it; its strengths lie elsewhere.

In every engine the city must run without a picture, or the 1,000 test cities take days.
