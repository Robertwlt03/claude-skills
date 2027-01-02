# Performance: set a budget, measure, change one thing

Read this before the first real content goes in (for the budget) and whenever something stutters,
heats up or runs out of memory. Commands: the engine's file or documentation. Numbers
marked (start) are judgment.

## Budget first

1. **Name the weakest device that must work**, by model, in the project's notes. "Any PC" is not a
   device. For a PC game, a Steam Deck or an old laptop; for phones, one with 4 GB and one with 6
   GB. The developer's machine is never the yardstick.
2. **Write the budget as a table**, at most six lines: milliseconds per frame, memory, loading time,
   download size, and the one or two counts this game will hit (enemies, lights, draw calls).
3. **Build a worst scene and keep it.** The planned maximum times ten (start) for the thing the game
   has many of, started by one command. Run it weekly. One documented agent-built game had to
   rebuild its core twice because enemy numbers grew sixteenfold.
4. **Leave a reserve of a quarter** (start) for what comes late.

## Measure so that it counts

- **Release build**, outside the editor, window visible and in front. Write down device, build,
  resolution, settings and refresh rate with every result.
- **Same run each time:** a stored replay or scripted route through the worst scene, 60 seconds or
  more, after 10 seconds of warm-up that are reported separately.
- **Report four numbers:** median, 95th and 99th percentile, and the longest frame with its time and
  place. An average hides every stutter.
- **Once with a cold start.** Delete the game's shader cache, and the driver's where the engine
  allows, because the second run hides exactly the stutter that buyers see first.
- **Twenty minutes on a phone** before the value counts: heat lowers the clock.
- **Memory three times:** after the start, after an hour, and after ten changes of level. A level
  change often holds both levels at once; an almost empty scene between them lowers the peak.
- **Frame limiter and vertical sync off** for measuring, on again for judging.

## Find the cause

1. Halve the resolution. Much faster: the graphics card is the limit. Unchanged: the processor.
2. Switch off whole groups (enemies, effects, shadows, interface, sound) one at a time.
3. Only then open the profiler, at the longest frame, not at an average one.
4. **Change one thing, run the same route, compare, keep or undo.** Without a measured gain beyond
   the spread of three equal runs, undo it: speed tricks make code harder to read.

| You see | Look first at |
|---|---|
| single long frames at a steady beat | memory clean-up; objects made each frame |
| a long frame when something appears first | shaders or pictures loaded on first use |
| slower the longer it runs | things never removed; listeners added twice |
| slower with many equal things | one script each instead of one manager |
| slow only while saving | writing on the main thread |

## Frame rate must not change the rules

Test at 30, 60, 144 and 240 Hz, with a stepped clock as well as with a real display.

- **Compare the rules:** same seed, same inputs by time, same state after 60 seconds. Jump height,
  reload time and distance are the values that usually drift.
- **Compare effects by count.** A documented rain effect made 613 drops in three seconds at 60 Hz
  and 2,506 at 240 Hz, because it rolled the dice once per frame. Spawn per second.
- **Hold a key across a change of screen.** In the same game, a held key took a reward, bought an
  item and chose a path on the first frame of each screen. Ask for a fresh press, and ignore the
  system's key repeat.
- **Stop the clock for five seconds** (dragged window, sleep, breakpoint). Nothing may tunnel,
  explode or pay out five seconds of income twice.

A test suite on a fixed 60 Hz clock finds none of this.

## Google's limits for Android games

Read on 1 January 2027; look them up again before a release. Above them Google Play may show the
game less; for slow sessions that is only announced.

| Value | Limit |
|---|---|
| crashes the player notices, share of daily players | 1.09 % overall, 8 % on one phone model |
| freezes the player notices | 0.47 % overall, 8 % on one phone model |
| slow session, games only | over 25 % of frames take 50 ms or more |

From **15 February 2027** memory counts too: memory not backed by a file, swap included. Each size
class is judged by the 90th percentile of a day over seven days, on Android 13 and newer:

| Phone memory | 4 GB | 6 GB | 8 GB | 12 GB | 16 GB |
|---|---|---|---|---|---|
| game in the foreground | 2.25 GB | 2.75 GB | 3.50 GB | 4.00 GB | 5.00 GB |
| game in the background | 2.00 GB | 2.50 GB | 2.75 GB | 3.20 GB | 3.50 GB |

- Pictures held in the background: 200 MB, on Android 16 and newer. Release them when the game
  leaves the screen.
- Crashes count per player and day. One crash in three sessions is 100 % there and 33 % in tools
  that count sessions.
- Frame rate is watched only after the first minute.

## False successes

- 60 frames in a test whose clock was replaced, or in a browser without a graphics card.
- Smooth on the second start; the caches were warm.
- "Optimized" without a value from before.

Report: device, build, route, the four numbers before and after, and which devices nobody tried.
