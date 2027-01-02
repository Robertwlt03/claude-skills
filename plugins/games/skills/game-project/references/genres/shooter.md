# Single-player shooter, first and third person

Who may attack now, and when it is quiet, matters more than clever enemies. Numbers are judgment
unless a source is named. Against other people is a different project: read
[online](../shared/online.md) before promising it.

## Players expect

- The shot leaves on the press. The hit is seen and heard at once, and a miss looks different.
- Field of view, mouse and stick sensitivity, head bob and shake in the settings.
- Enemies stand out from the background; ammunition is readable without looking for it.

## Loop

- **Minute:** see, choose, shoot, move.
- **Session:** fight, breath, fight; a new enemy mixed with known ones.
- **Week:** higher difficulty by other mixes, score, a wave mode, own maps.

## Smallest fun version

One arena, two weapons, three enemy roles (rusher, shooter, heavy), three waves. If shooting a dummy
bores after a minute, no level will save it.

## Build order

1. Move and look, with settings for both.
2. One weapon with instant hits and complete feedback. Projectiles later.
3. Dummy, then one enemy.
4. Health, ammunition, pickups.
5. **Encounter spawner with attack permits.** Then the three roles.
6. Second and third weapon, each the best answer to one role.
7. One level with a lock, a key and three fights.
8. Boss, difficulty, score.

Third person adds aiming past the body and a camera that avoids walls. First person is cheaper.

| | First version | Demo | Small release |
|---|---|---|---|
| Levels | arena | 2–3 | 15–25 of 8–15 min |
| Weapons | 2 | 3 | 6–9 |
| Enemies / bosses | 3 / 0 | 4–5 / 0–1 | 10–15 / 2–4 |
| Play time | 10 min | 30 min | 4–8 h |

## Starting values

- **Sourced, Half-Life 2's code:** walk 150, normal 190, sprint 320 units; sprint empties in 8 s and
  refills in 8 s after a pause of 0.5 s.
- **Sourced, Left 4 Dead:** rise until measured stress peaks, hold for 3–5 s, let it fade, then
  30–45 s of calm or until the team moved on.
- Speed 5–6 m/s tactical, 9–14 m/s arcade. Horizontal view 90–100° with a slider; third person
  70–80°, camera 2–3 m, 1.2–1.5 m when aiming.
- Normal enemy falls in 0.4–1 s of hits, a heavy in 3–6 s. Warning before a shot 0.4–0.6 s; the
  first shot misses on purpose.
- Three to eight active enemies, of them two shooting and one or two in melee. Fights of 30–120 s,
  20–40 s of rest.

**Permits**, as DOOM (2016) used them: each kind of attack has a limited number, set by difficulty.
An enemy asks before attacking, gives back afterwards, and one in a better place may take it over.
Accuracy falls as the player moves faster, which rewards moving.

Calculate danger before testing it:

```text
damage per second = permits * shots per second * damage * accuracy
2 * 4 * 5 * 0.5 = 20   ->  100 health last 5 s standing in the open
ammunition needed = enemy health in the fight / (damage per shot * 0.6) * 1.3
```

## Checks

| Check | Fails when | Prove it once |
|---|---|---|
| Permits in use, every frame | over the limit, or held by a dead enemy | keep them on death |
| Bot with 60 % hits, ammunition at doors | zero, no fallback | empty all boxes before a fight |
| Time to kill, weapons against enemies | a weapon best nowhere | halve one's damage |
| Enemy without path or sight of the player | over 15 s | put a box in a door |
| Spawn place | in view, or nearer than 6 m | allow every point |
| Same weapon at 30 and 240 Hz, ten seconds | shots or damage differ | fire once per frame |
| Screen center against real hit, 1 to 50 m, beside a wall | differ | shoot from the barrel |
| Shot, reload, weapon change at once | ammunition doubled or lost | remove the lock |
| Rest between fights | under 15 s, or 90 s with nothing to find | trigger two fights at once |

- A bot that aims perfectly hides missing ammunition, bad warnings and unfair spawns. Give it human
  hits and a delay of at least 0.25 s.
- At 30 pictures per second a weapon set to 11 shots fires 10 if its timer restarts at each shot.
  Carry the rest of the time over, or fast weapons weaken on slow PCs.
- Permits also end when the player leaves the area, loads, or finishes an enemy by a special move.

## Biggest trap

**More health instead of more roles.** Doubling health makes a dull fight dull for longer. Ask which
role is missing: who drives the player out of cover, who punishes standing still, who must be killed
first?

Second: a level built as corridors before the arena is fun.

## Engine

**Unity or Unreal**, whichever is installed or known.

- **Unreal** for a modern look: the first-person template has an Arena Shooter variant with pickups,
  bullet types, opponents and ammunition display. Lyra is for online games built its way.
- **Unity** for a strong simple style, quick changes and weaker PCs. DUSK was made with it.
- **Godot** for a small retro one. **Browser** for an arena by link.
- **Roblox** for rounds with others; the server checks every hit.
