# Souls-like and weighty melee action

Fairness can be measured: a readable warning, protection longer than the blow, an opening after it.
By How To Market A Game's count, 3 of roughly 340 released on Steam in 2025 reached 1,000 reviews.
Numbers are judgment unless a source is named.

## Players expect

- Lock-on that never jumps to a wrong target, and a camera that survives walls and big bosses.
- Every attack warns with the body.
- Checkpoints that refill healing and bring enemies back; a short way back to the boss.

## Loop

- **Minute:** read, dodge, hit, step back.
- **Session:** a route, a shortcut, a boss.
- **Week:** another build, a second round.

## Smallest fun version

An arena, one weapon, one enemy with three attacks: fast, slow, and one that punishes standing
behind it. It has to be fun ten times in a row.

## Build order

1. Movement, camera, lock-on, beside a wall and in a corner from the first day.
2. One weapon; hits by the blade's swept path between two steps.
3. Hit reaction and hit pause.
4. Dodge, with its protected time as data.
5. One enemy, from noticing to returning home.
6. **Attack table and the timing check.** Then stamina or what replaces it, then healing.
7. Checkpoint, death, return.
8. One boss. A phase changes the list of attacks, not the brain.
9. Upgrades, then the first full area.

| | First version | Demo | Small release |
|---|---|---|---|
| Areas | arena | 1 | 4–6 |
| Enemies / bosses | 1 / 0 | 4–5 / 1 | 15–20 / 6–10 |
| Weapon types | 1 | 2 | 3–5 |
| Play time | 10 min | 45 min | 8–12 h |

Animation is the price: 40 to 60 clips for the player, 8 to 12 per enemy. Masked or armored figures
on one shared skeleton save most.

## Starting values

**Measured by others.** Dark Souls 3, one player's analysis: warning plus strike at least 0.34 s,
strike active 2 to 4 frames, medium roll protected for 0.433 s from its first frame. Elden Ring,
community wiki: 14 protected frames at 30 per second, 13 with heavy load.

| Value | Start |
|---|---|
| Warning, fast / heavy | 0.5–0.6 s / 0.8–1.2 s |
| Strike active | 0.07–0.15 s |
| Opening afterwards | 0.8–1.5 s |
| Dodge: whole / protected | 0.6–0.7 s / 0.35–0.45 s |
| Stamina 100: dodge / hit / return | 20–25 / 15–20 / 40–45 per s after 0.5–0.8 s |
| Hits to kill: normal enemy / player | 3–5 / 3–4 |
| Attackers at the same time | 2 |
| Back at the boss | under 20 s |

**How much error a dodge forgives** is `protected − active`. With 0.43 and 0.10 s a press may vary
by 0.33 s; with 0.35 and 0.15 only by 0.20 s. Write this number beside each attack. Two strikes
starting closer together than this number fit into one dodge; from `dodge length − this number` on,
a second dodge fits. Between the two, no dodge helps.

## Checks

Every attack is a row: warning, active, recovery, reach, turn speed, damage, next attacks.

| Check | Fails when | Prove it once |
|---|---|---|
| Warning and strike against reaction | under 0.34 s together | set one warning to 0.1 s |
| Forgiveness of the dodge | under 0.15 s | stretch one strike to 0.4 s |
| Gap between strikes, combo and group | no dodge fits | forgive 0.2 s, strikes 0.33 s apart |
| Real hit time in the build against the table | over a frame apart | move an animation event |
| Attackers at once | above the limit for one frame | never give the permit back |
| Bots reacting after 0.25 and 0.40 s, 1,000 fights | slow one never wins | halve all warnings |
| Fast blade through a thin target at 30 Hz | no hit | test touch at one moment only |
| Strike through a wall | hit counted | ignore walls |
| Boss after death, flight, both dying | health, phase or door not reset | keep phase 2 |

- **The table is not the game.** Exchanging a clip shifts timings; the fourth row sees it.
- Attack permits are returned on every exit, also interrupted, killed, fallen off. Otherwise enemies
  just stand around after ten minutes.
- Count rules in time, not frames. At 144 Hz a protected "13 frames" is over in 0.09 s.
- Enemies may turn during the warning, not during the strike.

## Biggest trap

**Hard by confusion.** Random delays, camera in the wall, attacks from off screen: testers call it
"hard", so the values stay. Ask after each death what hit them. No answer: the game failed, not the
player.

Second: a whole campaign first. Sell a boss rush or one short place.

## Engine

**Unreal** by default: the third-person template has a Combat variant with combo, simple opponents
and health bars. Lock-on, swept hits, dodge windows and permits are yours.

- **Unity** for a simple look; **Godot** for 2D or few low-poly figures.
- First settle where the clips come from.
