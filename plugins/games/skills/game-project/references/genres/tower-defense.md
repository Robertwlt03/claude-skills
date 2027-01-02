# Tower defense

Few towers with sharp roles, full information, one new idea per level. Numbers are judgment unless a
game or article is named beside them.

## Players expect

- The next wave before it starts: kinds, numbers, entrance, route, also for flyers.
- Range circle before paying; upgrade and sell; damage done per tower.
- Commands while paused, slow and fast speeds, calling a wave early for a bonus.
- The whole field on one screen; icons that work without color.

## Loop

- **Minute:** read the wave, place, watch.
- **Session:** one to three levels of 8 to 15 minutes.
- **Week:** stars, hero levels, challenges, endless mode.

## Smallest fun version

One map, four towers, five enemies, ten waves. The question: does the person build something
different the second time?

## Build order

1. Path and one enemy, in a simulation with a fixed step. Enemies store **distance along the path**;
   position follows from it. "First in line" is then one comparison.
2. One tower, money, lives, loss, restart.
3. Four roles: single target, area, slow, and block or pierce armor.
4. Waves as data, with the preview drawn from the **same data**.
5. Coverage and wave checks (below), before the second map.
6. Upgrades with one branch, selling, speeds, pause.
7. Hero or ability, then the levels, then what stays between levels.

If people place walls on the path, every placement needs a check that a way remains, also for
enemies already inside. Decide that before step 1.

## Starting values

- **Total health per wave** +12 to 18 %. Over ten waves that is 2.8 to 4.4 times the first one, over
  twenty 8.6 to 23 times. Income plus upgrades must grow alike: put both curves in one table.
- **Income** pays for one meaningful purchase per wave. Selling returns 70 to 80 %.
- **Upgrade:** 1 to 1.5 times the tower's price for 80 to 100 % more effect.
- **First lost life** for an average player after about 60 % of the level.
- **Speeds** in Defender's Quest: ¼, ½, 1, 2, 4.
- **New ideas** in Kingdom Rush: armor in level 1, fast enemies in 2, healers in 3, a split path in
  4, flyers and the first boss in 6.

| | First version | Demo | Release |
|---|---|---|---|
| Levels | 1 | 3–4 | 12–20 |
| Towers | 4 | 4–5 | 8–15 with branches |
| Enemies / bosses | 5 / 0 | 8–10 / 1 | 25–50 / 4–6 |

## Checks

Each line: run → fails when → *planted fault that must turn it red*.

- **Health the defense can remove per wave (damage per second × time in range × hit share) against
  health sent** → from wave 5 on, it can remove less than is sent, or over 1.7 times as much →
  *halve one wave*
- **Bot that builds only one tower type, per type** → wins any level after the third → *double area
  damage*
- **Level without each tower type in turn** → cannot be won by any bot → *add an enemy only one
  tower can hit*
- **Same inputs by game time, at 1× and 4×, at 30 and 144 Hz** → lives, money or time of death
  differ → *move enemies per frame*
- **Path length inside the range, for every place** → best over 1.5 times the average, unplanned →
  *put a place inside a U-turn*
- **Enemy that leaks** → the preview did not show it → *spawn children on death, unmarked*
- **Build and sell 1,000 times, also during an upgrade** → money grows → *refund every
  upgrade twice*
- **Call all waves at once** → crash, a wave skipped, or the win shown with enemies alive → *count
  waves, not living enemies*
- **Level after the last wave** → neither won nor lost within 2 min → *let an enemy stand still on
  the path*

Reading the results:

- **Slows multiply.** Two of 50 % must not stop an enemy forever. Write down one rule (the strongest
  counts, or a floor of 30 % speed) and test five at once.
- Shots that fly to a target already dead waste damage. Show it in the tower's statistics.
- A bot that finds no win does not prove that none exists. Keep a played win per level as a replay,
  and run it after every change of values.

## Biggest trap

Armor as lock and key. If only one tower answers an enemy, the player did not decide but guess.
Every threat needs at least two answers, one good and one poor, and appears in small numbers a wave
before it matters.

Second: the level is decided in wave 5 and ends in wave 20. Save the state at 30 % and let the same
bot finish it with 20 seeds: if it nearly always ends the same way, shorten the level or open a
second entrance.

## Engine

**Godot** by default for a game to buy and keep.

- **Roblox** when several defend together. The server decides on money, placement and damage;
  clients draw enemies from path and distance.
- **Browser** for short sessions from a link.
- **Unity** for 3D with very many enemies, or phones with a service behind them.
