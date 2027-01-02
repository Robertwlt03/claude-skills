# First-person horror

Suits a very small team: short is accepted, darkness saves art, one good monster is enough. By How
To Market A Game's count, 39 of roughly 1,208 released on Steam in 2025 reached 1,000 reviews.
Numbers are judgment unless a source is named. A game about finding the fault in a normal place has
its own part: "Spot the anomaly".

Contents: players expect · loop · smallest fun version · build order · starting values · spot the
anomaly · checks · biggest trap · engine

## Players expect

- Sound that tells the truth: where something is, how near, behind which wall.
- A weak light, little on screen, some defense, even if it is only hiding.
- Threat that rises and lets go again. No long stretch repeated after death.
- Settings for brightness, head bob, camera shake, flicker, and a warning about content.

## Loop

- **Minute:** hear, decide, move, hide or run.
- **Session:** an errand in a place that changes its rule.
- **Whole game:** the truth about the place. People finish once, then watch others play.

## Smallest fun version

Six dark rooms, three things to fetch, one monster that hears, headphones. Or one room with one
rule. Test only with people who have never seen it: every tester is used up after one session.

## Build order

1. Walking, using things, light.
2. Sound: footsteps by floor, room echo, muffling behind doors. Before the monster, in gray rooms.
3. One chain of errands with an end.
4. Noise as events (place, loudness, source), then the monster: patrol, hear, search, chase, lose.
5. Hiding and losing it.
6. The director (below).
7. Death and checkpoint; then story objects; scripted scares last and few.

| | First version | Demo | Release |
|---|---|---|---|
| Places | 6 rooms | 1 area | 4–8 areas |
| Monsters | 1 | 1 | 1–2 |
| Play time | 10 min | 15–25 min | 1.5–5 h |

## Starting values

- Walk 2–2.5 m/s, sprint 4–4.5 m/s for 5–8 s; monster patrol 1.5–2, chase 4.5–5 m/s.
- Heard at 2 m sneaking, 8 m walking, 18 m running. Three to five places searched after losing you.
- At least 60–90 s of quiet after a chase; checkpoint at most 3–5 minutes back.

**Two minds**, as in Alien: Isolation. A director always knows where the player is and only hints at
a region. The monster has to find the player with its own senses. A menace value rises while it is
near, visible or on the tracker; at the peak the director sends it away. New behavior unlocks by
progress, never because the player died.

**Can a chase be escaped?** Calculate it for every room:

```text
lost lead = distance * (chase / sprint - 1)
20 m, chase 4.8, sprint 4.25   ->  the monster gains 2.6 m, and the sprint lasts 4.7 s
lead left = first lead - lost lead - chase * (seconds to hide - seconds a door costs it)
6 m, hiding takes 0.6 s, one door costs 1 s  ->  6 - 2.6 - 2.9 + 4.8 = 5.3 m
```

Without the door it is 0.5 m. So doors and corners decide, not speed, and hiding places belong no
further apart than one sprint.

## Spot the anomaly

One thing in a normal place is wrong, and the player has to name it. Usual practice and one
project's lessons, not measured:

- **Ask of each variant: what does the player see?** Try it on the raw model first. "Head turned
  backward" is nothing on a figure without a face.
- **Normal things move too.** If only the wrong one breathes or turns, motion gives it away.
- Easy variants first, never the same twice in a row, unseen ones before known ones.
- After two losses hint at the kind ("listen", "look at hands"), never at the one.
- Each sound clue has a sign that can be seen.
- A hidden time limit can speak as a heartbeat instead of a number. It needs a visible twin, and
  whether it is more tense is a question for people.

## Checks

| Check | Fails when | Prove it once |
|---|---|---|
| Menace log of a run | over 80 of 100 for 60 s, or under 10 for 5 min | never send it away |
| Chase from every spawn, formula and bot | lead left under 0 | no door, double the way |
| Monster reaches every room | no path | close one door for it |
| Monster near a hidden player | within 3 m for over 20 s | let it guard the last place |
| It knows only what it sensed | goes to a silent, unseen player | pass it the player's position |
| 1,000 seeds of random objects | needed thing unreachable or behind itself | allow all places |
| Picture at lowest brightness | needed thing not told from its background | turn the lamp off |
| Save in a chase and in hiding | dead on loading, or monster gone | save its place, not its state |
| Time from warning to harm, every variant | shorter than the answer takes (start: 0.7 s) | strike on the frame it stands up |
| Each hint on one sheet, near and far, at phone size | not told from a normal figure | take one hint out |
| Flashes in any one second, screen and room lights together | more than three | a lamp with four bursts |

- The fifth row guards the promise of the genre. Log for each decision what caused it: seen, heard,
  hint. A decision without a cause is cheating, and players feel it.
- Every sound that means danger must have a real source. One false footstep teaches people to ignore
  all of them.
- Sound carries information, so offer captions with direction. That is no luxury here.
- A flickering lamp counts as a flash when it lights the picture. With reduced flashes on, dim it
  slowly instead.
- An agent hears nothing and is afraid of nothing. Report "scary" as open until people played.

## Biggest trap

**The second fright from the same place.** Dying and repeating turns the monster into a timetable.
Kill rarely, threaten often: let it pass close by, take away something, block a way. Checkpoints sit
after the errand, not before the corridor.

Second: a dark game that is simply not visible. Dark means strong contrast around little light. Look
at gray values, not at the developer's monitor at night.

For years of play add friends, changing objects and new places; alone, people play it once.

## Engine

**Unity** by default: small teams, much example code, moderate hardware.

- **Unreal** when light and mood carry the game. Its first-person template has a Survival Horror
  variant with flashlight, sprint and flickering lights. Director, senses and hiding are missing.
- **Godot** for one place and a simple look. Buckshot Roulette was made with it.
- **Roblox** for a round with friends, with its younger audience in mind.
