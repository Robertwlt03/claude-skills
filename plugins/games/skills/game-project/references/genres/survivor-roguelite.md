# Survivor-like and action roguelite

Swarm, automatic attack, choose one of three, a power curve on a clock. Numbers are judgment unless
a game is named.

## Players expect

- Control with one hand; movement is the skill, attacks run by themselves.
- A magnet for pickups, weapons that evolve, owned items visible while choosing.
- An unlock from nearly every early run, and a damage table at the end.
- Damage numbers and effect strength adjustable.

## Loop

- **Minute:** move through gaps, collect, choose.
- **Session:** one run of 15 to 30 minutes.
- **Week:** characters, evolutions, harder tiers, a weekly seed.

## Smallest fun version

One character, six weapons, six passives, five enemies, one map, ten minutes. No permanent upgrades:
they hide whether the run itself is fun.

## Build order

1. Movement and one automatic weapon.
2. The swarm **at its final number**, with plain shapes, on the weakest device you promise. Pool
   enemies, shots, pickups and damage numbers; look up neighbors in a grid, not all against all.
   This decides engine, art style and cap.
3. Pickups and the choice. Merge pickups beyond a limit into one that carries their value.
4. Wave table as data: time, enemy, least number alive, interval.
5. The remaining weapons, each asking for a different movement: stay close, keep away, circle, line
   them up. Six weapons that all reward circling are one weapon.
6. Elites, boss, evolutions; then permanent upgrades; then characters and maps.

## Starting values

- **Experience to the next level** in Vampire Survivors: `10 × level − 5` up to level 20, `13 ×
  level − 6.5` up to 40, then `16 × level − 8`, plus 600 once at level 20 and 2,400 at 40.
- **Enemy cap:** Brotato stops at 100 and removes a random normal enemy when another one spawns,
  without loot. Write down what your cap does: remove, wait, or strengthen. Silent waiting makes the
  hardest minute easy.
- **Waves** in Brotato: 20 of them, 20 s for the first, 5 s more each up to 60 s, the last 90 s.
  That is 17.5 minutes of fighting.
- **Shop price** in Brotato: `base + wave + 0.1 × base × wave`. A thing with base 20 costs 23, 50
  and 77 in waves 1, 10 and 19, so income has to more than triple.
- **Pacing:** first level within 15 s, five to eight levels in three minutes, first evolution after
  30 to 50 % of the run, a boss or event every three to five minutes.

| | First version | Demo | Release |
|---|---|---|---|
| Characters | 1 | 3–4 | 15–25 |
| Weapons | 6 | 12–15 | 30–50 |
| Maps | 1 | 1–2 | 5 or more |

## Checks

Three movement bots: stands still, circles, flees the nearest enemy and fetches pickups.

Each line: run → fails when → *planted fault that must turn it red*.

- **Damage per second against enemy health spawned per second, per minute** → the curves cross once
  and never again → *delete the last third of the wave table*
- **Bot that stands still** → lives past 3 minutes → *give the first weapon a full circle of range*
- **Win share per weapon at equal level** → outside ±25 % of the middle weapon → *double one
  weapon's area*
- **Good bot with no permanent upgrades** → can never win → *multiply late enemy health by 3*
- **Longest time at full health in the last third** → over 2 minutes → *let armor reach 100 %*
- **Frame time in the built game, at the cap, with the strongest build** → over 16 ms, or growing
  during 10 minutes → *never return damage numbers to the pool*
- **Seconds in which effects cover the player or an enemy shot** → over 1 s in a row → *draw effects
  above everything*
- **Same seed at 30 and 144 Hz** → kills or level differ → *fire once per frame*
- **Restart after the longest run** → any value differs from a fresh start → *keep one weapon
  multiplier*

Reading the results:

- Cap armor, cooldown, area and number of shots as four separate limits. Their product breaks runs
  and frame rate.
- If several levels arrive in one frame, each needs its own choice. Test it with a pickup worth ten
  levels.
- The choice opens while a key is held: a press already down must neither choose nor keep walking.

## Biggest trap

The last third plays itself. Power grows by multiplying, the wave table by adding, and testers
praise the explosion at first. Do not answer with more health, which only makes it long. Add enemies
that ask something new: shots, zones, something that must be reached in time.

Second: the twist cannot be seen. It belongs on the screen in the first minute.

## Engine

**Godot** by default for 2D. With thousands of enemies, draw them in batches and keep their state in
arrays rather than one node each; measure in step 2, before content exists.

- **Unity** for 3D swarms, or far more units than that test allows.
- **Browser** for a few hundred enemies and a link to share; test on a middling phone.
- **Roblox** only with a small swarm, since every enemy has to reach every player.
