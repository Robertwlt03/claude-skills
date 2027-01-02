# Unreal: which of the big systems

Decide these before the second level and write each answer with its reason into `PLAN.md`. The
default for a small team is **no**. Each system costs weeks to learn and touches saves, tests and
speed. Save format, network play and frameworks from outside are the person's decision: ask.
Unmarked rules are judgment; facts from Epic's pages are marked (Epic).

## Yes or no

- **Enhanced Input:** always.
- **Gameplay Ability System (GAS):** yes with about a dozen abilities that act on each other,
  stacked effects, or abilities predicted over the network. Else one component and a table of
  numbers. Gameplay Tags work without GAS.
- **World Partition:** yes for one large world that does not fit into memory. Else separate maps;
  Epic warns of extra cost in small levels.
- **Common UI:** yes if a controller or console is planned, or menus lie on top of each other. Else
  plain UMG with a C++ parent per screen.
- **Lyra:** yes for an online shooter whose structure you want as it is. Else read it and do not
  build on it.
- **PCG:** yes for scattering and repeated dressing with a graph someone can maintain. Else
  instanced meshes placed by a Python script.
- **State Tree:** yes for enemies with more than three states. Else an enum in C++.
- **Lumen:** yes if light really changes during play and the weakest PC keeps its budget. Else
  baked or simple moving lights.
- **Nanite:** yes for dense, opaque scenery. Without it virtual shadow maps are probably the wrong
  choice too (Epic).
- **Online play:** yes only if it is the idea of the game. In one large agent-built game 64 of 175
  later tasks were about online play alone.
- **Mover, Iris, Mass, Unreal Animation Framework:** no. Mover is Experimental, and its code and
  network format changed in 5.9 (Epic).

Blueprint or C++? Rules, saves and numbers in C++, because it is text that can be compared and
tested. In a 2026 benchmark with ten pairs of tasks, C++ succeeded 30 to 43 percentage points more
often than Blueprint. Blueprint children choose meshes, sounds and values, with at most one wired
event. That is a rule for working with an agent, not a law: Clair Obscur: Expedition 33 was built
about 95 percent in Blueprint, by a team.

## If yes, know this first

**GAS**
- Decide before the first fight is finished. Adding it later rewrites damage, cooldowns and display.
- A player who respawns keeps the component on the `PlayerState`, and that actor's low update rate
  must go up. Monsters carry it themselves.
- Grant start abilities once. Otherwise each respawn doubles them.
- Clamp a value twice: in `PreAttributeChange` and again in `PostGameplayEffectExecute`.
- Gameplay Cues can get lost. They show things, they never decide.
- Never predict death.

**World Partition**
- Defaults are cells of 128 m and a loading range of 256 m (Epic).
- An object in an unloaded cell does not exist. Quests and saves refer to a stable ID, never to the
  actor.
- Spread spawning: 30 enemies at 5 per frame take 6 frames (Epic).

**Common UI**
- Use it from the first menu; changing later touches every screen.
- Its link to Enhanced Input is Beta in 5.9.

**PCG**
- From Python call `ExecuteGraphInstance`; `PCGComponent.Generate` is not available there (Epic).
- Save the result into the level instead of generating during play.
- Check that the graph exists and generates. "The town looks right" proves nothing.

**Lumen**
- Budget at 1080p internal resolution: 8 ms at 30 pictures a second, 4 ms at 60 (Epic).
- "High" aims at 60, "Epic" at 30. Judge daily at High, guarantee Medium on the weakest PC. Low
  turns Lumen off, so look at every level there too.
- Moving objects that count as static is expensive.

**Nanite**
- The material needs its usage flag, or the packaged game draws gray.
- It does not help physics. Build simple collision by hand.

## Speed: decide the frame first

Write down the weakest PC, the target and one budget per thread before the first level. Then:

1. Measure only in a packaged **Test** or Development build, never in the editor. Every number
   names build type, PC and place.
2. `stat unit` first: game thread, render thread or graphics card? Only the slowest one matters.
   `r.ScreenPercentage 20` makes it faster: the card is the limit. `pause` makes it faster: game
   code is.
3. Look for the hidden giant before tuning: a world-sized decal, millions of distant triangles, a
   library that loads everything.
4. Change one thing, measure again.

## Starting point

| Game | Start |
|---|---|
| Puzzle, cards, menus | The starter |
| First person | Template "First Person": Arena Shooter or Survival Horror |
| Action, platforming | Template "Third Person": Combat, Platforming or Side Scroller |
| Top-down | Template "Top Down": Strategy or Twin Stick |
| Driving | Template "Vehicle": Offroad or Time Trial |

Epic does not say which variants exist in C++; look in the New Project window. Keep the starter's
split in each of them: rules, save and tests of your own beside the template's classes.
