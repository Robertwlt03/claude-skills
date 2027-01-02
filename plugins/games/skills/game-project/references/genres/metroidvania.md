# Metroidvania

One linked map, and abilities that turn remembered dead ends into ways. By How To Market A Game's
count, 3 of roughly 269 released on Steam in 2025 reached 1,000 reviews: keep it small and odd.
Numbers are judgment unless a source is named.

## Players expect

- A map that fills in, marks doors seen and not opened, and takes pins.
- Abilities that change moving **and** fighting, not colored keys.
- Short ways back after death, fast travel before the middle of the game.
- Breaking the intended order is rewarded, never punished with a stuck save.

## Loop

- **Minute:** room, threat, exit, a thing out of reach.
- **Session:** an area, its boss, its ability, old places reopening.
- **Whole game:** the map closes, secrets, a second ending.

## Smallest fun version

12 to 15 rooms, one ability that opens three places already seen, one boss, a map screen. Test: with
the ability, do people turn around without being told?

## Build order

1. Controller, frozen before rooms are built.
2. **World as data** (below) and the solver, with empty rooms.
3. Room change, doors, the way back through the same door.
4. Save points and room state: what returns, what stays dead, what stays open.
5. Map screen from the same data.
6. Melee and three enemies, one ability, one boss. Play the whole 15 rooms with plain shapes.
7. Upgrades, shop, fast travel.
8. Further areas one by one, each finished before the next. Secrets last.

```text
room cave_03   exits: left->cave_02, right->hall_01 needs dash, drop->pit_01 one-way
room pit_01    exits: up->cave_02 needs walljump   item: dash   save: no
```

This example is a soft lock: you fall in, take the dash, and cannot climb out.

| | First version | Demo | First release |
|---|---|---|---|
| Rooms | 12–15 | 25–40 | 100–250 |
| Abilities | 1 | 2 | 4–6 |
| Enemies / bosses | 3 / 1 | 6–8 / 1–2 | 20–30 / 5–8 |
| Play time | 20 min | 45 min | 5–10 h |

Silksong takes 40–45 h: not your plan.

## Starting values

- Every new ability opens at least three known places, one within two minutes of walking.
- At most three minutes without something new; a save point every 5 to 8 rooms and before each boss;
  back at the boss in under 30 s.
- A gate is seen before its key, with a look that belongs to its ability everywhere.

## Checks

A search over states: room, abilities, and permanent events such as opened shortcuts. Run it
**twice**:

- **Strict:** only what the game teaches. Must reach every item, boss and ending.
- **Generous:** every trick the controller allows, such as the longest measured jump or a hit used
  as a boost. From **every** state either run reaches, a way using only taught moves must lead to a
  save point and the end. Tricks reach soft locks the strict run never sees.

| Check | Fails when | Prove it once |
|---|---|---|
| Strict search | item, boss or ending not reached | put the dash behind a dash door |
| Generous search | a state without a way on | remove the ladder from a one-way pit |
| Doors in pairs | A leads to B, B not back, not marked one-way | rename one exit |
| Gates in the real rooms | passed without the ability | lower one ledge by a tile |
| Uses per ability | fewer than three gates | delete two |
| Longest walk without anything new | over 3 min | move a shortcut |
| Save and load in every room | position, doors or enemies differ | forget one door flag |
| Map screen against data | a room is missing or misplaced | shift one room |

- The fourth row is the one people skip. The solver proves the **plan**; only a bot with the real
  controller, pushing against each gate without the ability, proves the rooms.
- Saving inside a soft lock turns a nuisance into a lost game. Keep an older automatic save and a
  menu way back to the last save point.
- Kill the boss and quit in the same second; die with the boss at zero health. Ability, door and
  event must be saved together or not at all.
- Permanent events use fixed ids, never room names or positions: rooms keep getting renamed and
  moved.
- The solver stays affordable because abilities are never lost. An ability that can be taken away
  multiplies the states; add one only for a good reason.

## Biggest trap

**The map grows faster than its reasons.** Rooms are cheap with an agent, so there are 200 before
the third ability exists, and each later change to an ability reopens all of them. Build in closed
loops: one area with its ability, its return ways and its checks, then the next.

Hollow Knight began with a partly random map and dropped it for a planned one. Remembering places is
the genre. A shuffled item mode is cheap later, because the solver already exists.

## Engine

**Godot** by default: tile maps, scenes as text, and world data a script outside the engine can
read.

- **Unity** when the team knows it, or for 3D.
- Hand-drawn 2D animation costs more than any engine choice. Silhouettes, few frames and darkness
  save months.
