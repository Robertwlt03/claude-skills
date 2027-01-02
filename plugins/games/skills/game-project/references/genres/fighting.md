# Fighting

Two fighters, one screen, readable exchanges. Numbers are judgment unless a source is named beside
them.

**Say this before starting.** Of 255 small-team fighting games on Steam, released February 2023 to
November 2025, 5.1 % reached an estimated 100,000 dollars, and the median earned 650. Few players
means no opponents online. It must be worth buying for one couch or one person.

## Players expect

- Every press answered in the same number of steps, always.
- A training mode with visible hit areas, step counts, a dummy that records and repeats.
- Losses they can explain.
- Buttons they can change, controllers and arcade sticks, two players on one machine.
- Online: rollback, and the connection shown before they accept.

## Loop

- **Seconds:** guess, commit, punish.
- **Session:** best of three, and at once again.
- **Weeks:** one character understood, then the answer to another one.

## Smallest fun version

One stage, two fighters with six attacks each, best of three, hit areas that can be shown. No
combos beyond two hits. If two friends do not ask for another match, a third fighter will not help.

## Build order

1. **Decide online or not in week one,** with the person. Rollback guesses the other's input,
   corrects later, and replays the steps in between. The whole game must save, load and repeat
   itself exactly; adding that later is a rewrite.
2. Rules at 60 fixed steps per second, separate from drawing, in whole numbers, without engine
   physics. Godot's manual states that its physics is not deterministic, whichever engine is
   chosen.
3. Input as one record per step and player, with a buffer. Replay, bot and network read the same.
4. Gray boxes: walk, jump, block, throw, three attacks.
5. Attack table: startup, active, recovery, advantage on hit and block, damage, height.
6. Training mode, **before** the second fighter.
7. Second fighter, rounds, one opponent for people who are alone.
8. Pictures and sound last. They follow the step counts, never the other way round.

## Starting values

One step is 16.7 ms.

| Attack | Startup | On block |
|---|---|---|
| light | 4–6 steps | about even |
| medium | 7–10 | 2–4 behind |
| heavy | 12–18 | 8 and more behind, can be punished |
| overhead, must be blocked standing | 20 and more | behind |
| throw | 4–6, short reach | cannot be blocked, can be escaped |

- Why 20: seeing, deciding and acting take about 240 ms in a common model, and input delay,
  measured at 60 to 100 ms in Dark Souls 3, comes on top. That is 18 to 21 steps. Online delay adds
  to it.
- Triangle: throw beats block, attack beats throw, block beats attack. If one corner is missing,
  the match becomes waiting.
- Buffer 4 to 6 steps, hit pause 6 to 12, round 60 to 90 s, longest combo 35 % of health.
- A release without online: 4 to 6 fighters. One costs four to eight weeks, mostly drawing or
  animation, so time the second one before promising eight.

## Checks

Most of it is arithmetic on the attack table and needs no picture.

Each line: run → fails when → *planted fault that must turn it red*.

- **Search all chains from every hit** → a chain returns to its start, or takes over 35 % → *halve a
  light attack's recovery*
- **Each attack on hit and on block** → safe and leading in both, with long reach → *set a heavy to
  +3 on block*
- **Recorded match, played twice, state hashed per step** → any step differs → *use one random
  number outside the seed*
- **Go back 8 steps every step, replay** → the hash differs from the straight run → *leave one timer
  out of the save*
- **Same test with sound and effects** → a sound plays twice → *play sound inside the rule step*
- **Both hit in the same step; both on the last point; time runs out** → one side is favored →
  *process player 1 first*
- **Mirror match, 2,000 bot fights** → over 53:47 → *let one side act first*
- **Every pairing, 1,000 bot fights** → beyond 60:40 → *double one fighter's damage*

Reading the results:

- 1,000 fights leave 3 points of noise, 2,000 about 2. Do not tune below that.
- Bots press perfectly. Their table shows broken things, not who is strong among people.
- Cancel, buffer and corner have to be in the chain search. Most endless combos live in the corner.

## Biggest trap

Animation first. A beautiful punch of 14 steps cannot become a 5-step light attack. Gray boxes with
final step counts come first.

Second: the attacks are fine, but a new person loses for an hour without knowing why. Show after
each round what hit them.

## Engine

**Godot** or **Unity** by default, for 2D or 3D pictures on your own rules. Take the one the person
knows; the rules are plain code in both.

- **Browser** works for a couch match with two controllers; the same rule code then runs in tests.
- **Unreal** for a large look and animation tools, still without its physics in the rules.
- **Roblox** for loose arena fights. Exact steps over its network are not a fair promise.
