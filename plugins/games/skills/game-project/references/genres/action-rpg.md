# Action RPG

Crowds fall, loot drops, a build grows. Slow duels with one enemy at a time are a different genre.
Numbers are judgment unless a source is named beside them.

**Settle the form first.** The large form, a campaign with loot, eats content: dozens of enemy
types per act. The form a small team finishes is run-based. Halls of Torment, made in Godot by a
small studio, has 30-minute runs and 11 characters, and passed one million sales in October 2024.
Propose it; the person decides.

## Players expect

- Many enemies falling fast, with their own hero readable in the middle.
- Rarity told by color **and** shape or sound.
- Choices that change how they play, not only how high the number is.
- New item against worn item in one view, with the real difference.
- Cheap rebuilding, and a long hunt for rare things.

## Loop

- **Seconds:** move, hit, collect.
- **Session:** a run or a zone, then equip, choose, boss.
- **Week:** harder tier, another character, a build idea seen elsewhere.

## Smallest fun version

One arena, a ten-minute run, one character, 12 upgrades, four enemy roles, one boss. Two people
must end with different builds.

## Build order

1. Movement and one attack against 30 enemies, with the camera at its final height.
2. The damage formula in one function and one data file, its order written down: base, sum of
   "increased", product of "more", resistance, rounding.
3. Measure 300 enemies now. Move them through one shared flow field or grid, not one path each, and
   draw them instanced. Adding that later means writing enemies again.
4. Drops, pickup, upgrades, each with a seed.
5. Item text generated from the same data as the effect.
6. Roles: melee, ranged, charger, supporter. Elites are a normal enemy plus one property.
7. Boss, tiers, second character. Inventory only if the form needs one.

## Starting values

| | First version | Run-based release | Campaign, larger teams |
|---|---|---|---|
| Characters | 1 | 6–10 | 3–5 |
| Maps | 1 | 3–6 | 3 acts |
| Enemies / bosses | 4 / 1 | 30–40 / 5–8 | 40–60 / 10–15 |
| Upgrades or skills | 12 | 60–100 | 60 and an item generator |
| Hours | 0.2 | 20 and more | 10–15 |

- A normal enemy dies in 0.2 to 1 s, an elite in 5 to 10 s, a boss in 60 to 180 s.
- Groups of 5 to 12, 50 to 150 enemies visible, hero at 5 to 7 m/s.
- Camera pitch 45 to 60°, 12 to 18 m away, field of view 35 to 50°.
- A useful drop every 5 to 10 min, a build-changing one every 1 to 2 h; at most three or four
  properties per item.
- Bonuses of one kind add up, and few multiply. Six bonuses of 50 % give ×4 added and ×11.4
  multiplied. Each new "more" needs a reason.

## Checks

Each line: run → fails when → *planted fault that must turn it red*.

- **100,000 drops per tier** → shares off the table, an impossible item, or the build-changing one
  outside its time → *swap two weights*
- **All pairs of skills, then the best pairs with every third** → over three times the median damage
  → *give one skill ten times its damage*
- **Bot runs per character, same tier** → wins outside 20 to 60 % → *halve one character's health*
- **Time to kill per enemy and minute of the run** → normal enemies above 1 s for over a minute →
  *ten times the health from minute 6*
- **300 enemies with the heaviest effects, on the weakest target machine** → over 16.6 ms at the
  99th percentile → *switch instancing off*
- **Every item text against the computed effect** → any difference → *change one number in the text*
- **Highest tier, best build** → a number overflows, turns negative or `NaN` → *let resistance pass
  100 %*
- **Save with an item whose property was removed** → crash, or the item vanishes silently → *remove
  the fallback for unknown properties*

Reading the results:

- An item with a chance of 1 in 1,000 appears about 100 times in 100,000 drops, give or take 20.
- A bot that takes the biggest number cannot judge an odd item. Log what people take and leave.
- Bad luck counts: report the slowest 5 % of players for each rare drop, not the average.

## Biggest trap

Loot before combat. Drops hide for weeks that hitting things is dull. Turn off all rewards and
play five minutes; if it is empty, go back to step 1.

Second: effects that cover the danger. Enemy shots are drawn above the player's own effects, in a
color nothing else uses. Check it in a screenshot of the fullest minute.

## Engine

**Unity** or **Unreal** by default. Unity for run-based games with crowds, through instancing.
Unreal for a heavy look and its top-down template; its ability system pays off with many skills or
online play, not with 12 upgrades.

- **Godot** is proven for the run-based form in 2D or simple 3D, with `MultiMesh`.
- **Roblox** for groups of friends; damage and drops are then decided on the server.
