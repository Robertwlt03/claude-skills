# Management and factory automation

Two relatives with one base: **management** lives on readable causes and failure people can recover
from, **automation** on a new kind of problem per tier. Decide which one leads. Numbers are judgment
unless a game is named.

## Players expect

- Pause, speeds, and building while paused.
- High refunds, or moving things for free: experimenting is the game.
- A reason for every complaint: click a visitor or machine and read its wish and its problem.
- Overlays per need; made against used, per minute; alerts that jump to the place.
- Automation: copy, paste, blueprints. Both: a sandbox mode.

## Loop

- **Minute:** place, watch, fix the bottleneck.
- **Session:** one goal or one tier.
- **Week:** next map, larger throughput, a project of one's own.

## Smallest fun version

30 to 60 minutes: eight to ten buildings and three goals, or six to eight recipes ending in one
product. One map. The fun is in the chain, not in placing one thing, so test the chain.

## Build order

1. Simulation with its own fixed step, apart from the picture, in a file that runs without one.
2. Grid, placing, removing, turning.
3. Management: one visitor type with three needs, income, running costs, staff, repairs, goals.
   Automation: source, belt, machine, sink; then a recipe with two inputs; then split and merge.
4. The "why" panel, before the second need or recipe.
5. Soak test at ten times the planned size, before art. Saves of a full map belong here as well.
6. Research, paid in products; then distance and power; then more maps.

## Starting values

- **Payback** of a building: 3 to 8 minutes early, 10 to 20 later. Running costs 40 to 60 % of
  income. Start money for one and a half working setups, and one loan as a safety net.
- **Tiers in Factorio**, iron plus copper per science pack: 3, 7, 19.5, 71.7, 83.2. Each of the
  first steps costs 2.3 to 3.7 times the one before, **and** brings a new problem: two inputs, then
  oil.
- **Threat follows growth, not the clock.** In Factorio, time alone brings enemy evolution to about
  7 % after 5 hours and 22 % after 20; pollution and destroyed nests do the rest.
- **One rating with named parts** in the RollerCoaster Tycoon rules (OpenRCT2 guide of 2018): litter
  costs 4 points a piece up to 600, lost guests 7 each after the first 25. Every deduction has a
  cause people can walk to.

| | First version | Demo | Release |
|---|---|---|---|
| Buildings | 8–10 | 15–20 | 80–150 |
| Maps or tiers | 1 | 1–2 | 10–15 maps, or 5–7 tiers with 60–100 recipes |
| Play time | 30–60 min | 1.5–3 h | 25–60 h |

## Checks

Each line: run → fails when → *planted fault that must turn it red*.

- **Items made = items used + shipped + in stock + on belts, every minute** → off by one → *drop an
  item when a belt is removed*
- **Recipe graph** → a product without use, a recipe out of reach, a loop that makes more than it
  takes → *let a machine return its own input*
- **Build, refund, repeat 1,000 times** → money grows → *refund 101 %*
- **Scripted opening per map** → goal 1 outside the planned time ±30 % → *double a price*
- **Three bad openings (all decoration, no staff, one huge building)** → no way back within 15 min →
  *remove the loan*
- **Money against the cheapest useful purchase** → over 20 purchases in reserve for 10 min →
  *multiply income by 10*
- **10 h of simulation at ten times the size** → a step takes longer than its slot, or memory grows
  → *never delete visitors who left*
- **Save in the middle of a full map, load, run 10 min** → differs from the run without saving →
  *leave items on belts out of the save*
- **Same build at 1× and at top speed** → different stock at the same game time → *tie a timer to
  the frame*

Reading the results:

- Order matters in a simulation: if machines update in the order they were built, two equal
  factories differ. Update from a state everyone reads and write to a second one.
- For every visitor who leaves and every machine that stands still, the log names a reason.
  "Unknown" is a failed check.

## Biggest trap

Both kinds fail at the start rather than at the end. shapez 2 held 25 test rounds with over 400
people, mostly about the opening. Test the first two-input recipe and the first month in the red
early.

Second, the **death spiral**: less money, fewer staff, worse rating, fewer guests. Break it at one
place, and show it: a loan, a minimum number of guests, wages that wait.

## Engine

**Godot** for 2D maps and a few thousand moving things; **Unity** for 3D or tens of thousands. In
both, keep the simulation in plain data and draw only what the camera sees: one scene object per
item on a belt ends the project.

- **Browser** for a small factory, with the simulation in a worker.
- **Roblox** for a tycoon among friends; count money and placement on the server.
