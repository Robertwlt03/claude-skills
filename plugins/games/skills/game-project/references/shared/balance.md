# Balance: numbers that hold after an hour

Contents: [Economy file](#economy-file) · [Goal and guard](#goal-and-guard) · [Simulated
players](#simulated-players) · [Noise](#noise) · [Imprecise hands](#imprecise-hands) ·
[Repairs](#repairs) · [Report](#report)

Values without a source are judgment.

## Economy file

Write the whole economy as text before choosing a price, `design/economy.txt`:

```text
source  mine    ()                 -> ore 6/min        grows: no
source  quest   ()                 -> gold 50          once
convert smelt   ore 3 + coal 1     -> bar 1
sink    sword   bar 5 + gold 40    -> power            once
sink    repair  gold 2             -> durability       repeat
end     power   the player wants this for its own sake
```

A short script in the project reads it together with the real data tables and reports:

- a good nothing uses, a good nothing makes, a chain that never reaches an `end`;
- an endless source that feeds only one-time sinks. It always floods in a long game, and a higher
  one-time price only postpones that;
- a loop that gives back more than it takes, also through selling, crafting and refunds;
- two sources of one good, one with over twice the yield: the other is dead;
- prices in **minutes of play**, per player type. A jump above double needs a reason.

## Goal and guard

Every goal number gets a guard number that must not move, both written down before the change:

| Goal | Guard |
|---|---|
| fewer sudden deaths | win rate of a player who chooses at random |
| runs under 30 minutes | share of runs with at least three real choices |
| more people reach level 5 | time and deaths per level |
| weak item picked more often | win rate of the best item combination |

One developer asked an agent to remove sudden deaths; it removed the danger, and the random player's
wins rose from 23 to 45 %.

Never widen a band to turn a line green.

## Simulated players

- **Same rules as the game.** Call the game's rule code, never a copy. Play one seed in the real
  build and compare the end state.
- **Different heads:** at random, greedy, looks ahead, slow and forgetful, returns after three days.
  If looking ahead beats greedy by under 10 points, choices matter little.
- **No hidden knowledge.** They read what the screen shows. A player that sees the next card makes
  every number worthless.
- **Check the bot first.** The same developer's hardest level seemed to fall from 62 to 25 % wins,
  because the bot typed a word letter by letter. No enemy value had changed.
- **Effects surprise.** In that game, 40 % more enemy health did not lower the win rate: longer
  fights fed healing and combos. 8 % more enemy speed cost 22 points.
- **Look at the tail:** the worst 1 % of runs, the longest gap between purchases, the minute with
  nothing left to buy.
- **Do choices matter?** Replay one seed per option. An option that is always best, or never changes
  the end, is not a choice.

## Noise

Before and after run on **the same seeds**, one change at a time. The margin for a win rate near 50
%, at 95 % confidence:

| Runs | 100 | 400 | 1,000 | 2,500 | 10,000 |
|---|---|---|---|---|---|
| ± points | 10 | 5 | 3 | 2 | 1 |

That is for one rate. For the difference between two separate sets of runs, multiply by 1.4. A
change counts when it lies outside that margin **and** is at least 2 points. No failure in n runs
still allows a true rate of about 3/n: 1,000 clean runs do not exclude 1 run in 400.

Equal seeds compare well only if both versions draw the same numbers. One extra draw shifts all
later ones: one stream per purpose.

## Imprecise hands

A script that clears a jump proves only that a way exists. Play each required action 200 times with
every press shifted by a random amount of up to 50, 100 and 150 ms, early or late:

| Shift | Required path, first try | Within three tries |
|---|---|---|
| 50 ms | nearly always | always |
| 100 ms | about 70 % | nearly always |
| 150 ms | may fail often | more than half |

Starting values for a game for everyone; a hard game sets its own and says so.

## Repairs

- Empty the group "breaks the game" first, then "nobody takes it", then narrow the rest. Strong but
  fair stays as the yardstick.
- When unsure, a new thing enters slightly weak in a game for one, since a weak one harms only
  itself. Against other people slightly strong, or nobody tries it.
- After strengthening a counter, solve the whole table again. In rock, paper, scissors with rock
  wins counting double, the best mix is rock 25, **paper 50**, scissors 25 %: the strengthened
  option is not the one played most.
- Bad luck: at 5 % chance, 36 % of players have nothing after 20 tries and 5 % after 60. Use a
  shuffled bag or a guarantee, and show odds that are true.
- Rarely chosen may mean hard to understand, not weak.
- Players take the dullest safe way if it pays. Let one simulated player seek only profit per
  minute; if it repeats one thing without risk, change the rule, not the number.

## Report

"Balanced" never stands alone. Give command, version, seeds, runs, margin, goal and guard before and
after, and the simulated players. Add: "how hard it feels is not judged".
