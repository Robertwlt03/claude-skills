# Idle and incremental

The game is a curve a script can check. Numbers are judgment unless a source is named.

## Players expect

- A first purchase within seconds, and a visible jump of the rate.
- Income per second, next goal, and the gain in percent or payback time on every button.
- Buy ×1, ×10, max; short numbers.
- Progress while away, no punishment for absence, a new system before the old one gets dull.

## Loop

- **Minute:** earn, buy, see the rate jump.
- **Session:** reach the next unlock.
- **Week:** only in the endless form: give up progress for a lasting gain.

**Decide first:** *finite* (three to eight hours, visible tree, real ending, paid once) or *endless*
(layers for months, usually free). The finite one suits one person; the endless one promises
updates.

## Smallest fun version

Twenty minutes with 15 to 20 upgrades, one of which changes what the player does, not just how much.

## Build order

1. One resource, one action, three generators.
2. Rules as a function of state and elapsed time; the screen only reads.
3. **The simulator, before the fourth generator.** It calls the same rules.
4. Upgrades with visible jumps; then the tree.
5. Saving and time away. Both touch the clock, so build them together.
6. The second system that changes decisions.
7. Reset for a lasting gain, only in the endless form.

## Starting values

- **Price** of the next one: `base × r^owned`, with r from 1.07 to 1.15. AdVenture Capitalist's
  lemonade stand uses 1.07, Cookie Clicker 1.15 for every building. At 1.07 the price doubles about
  every 10 purchases, at 1.15 about every 5.
- **×2 at 25 owned** means different things: by then the price has grown 5-fold at 1.07 and 33-fold
  at 1.15.
- **Payback** of the first seven Cookie Clicker buildings, price divided by output: 150, 100, 138,
  255, 500, 1,000, 2,564 s. This rise makes the long game; upgrades pull it down again.
- **Reset:** worth it at about +50 to +200 % of the lasting currency, says one talk. To double it,
  lifetime earnings must grow about 8-fold under a cube root, 4-fold under a square root. Show the
  exact gain before the click.

| | First version | Demo | Release |
|---|---|---|---|
| Finite | 15–20 upgrades, 20 min | 30–40, 30–60 min | 100–200 nodes, 4–6 h |
| Endless | the same | first reset reachable | 10–20 generators, 200+ upgrades, 2–3 layers |

## Checks

Two bots: one always buys the shortest payback, one looks in once an hour.

Each line: run → fails when → *planted fault that must turn it red*.

- **Time between purchases that raise income by 5 % or more** → over 30 s in the first 10 min, over
  5 min later, any gap over 15 min (finite) → *multiply all later prices by 20*
- **Upgrades the good bot never buys** → any → *add one: +0.1 %, 1,000-fold price*
- **Generator ten minutes after its unlock** → under 1 % of income → *divide its output by 50*
- **One step of 8 h against 28,800 steps of 1 s, nothing bought** → differ by more than 1 % → *apply
  a multiplier twice while away*
- **Clock set one day ahead, then back** → income below zero, counted twice, or the game frozen →
  *subtract times without a limit*
- **Reset, then compare with a new game** → anything left but what should stay → *keep one upgrade*
- **Largest number, after 10× the planned play time** → infinite, NaN, or buying one changes nothing
  → *start at 1e308*
- **Bot that never clicks after minute 10** → the next unlock never comes → *cut generator output to
  0*

Reading the results:

- **Numbers lose small amounts long before they overflow:** above about 9 × 10^15, adding 1
  changes nothing. Check and pay a price with the same rounding.
- Offline, a changed clock cannot be proven. Clamp negative time to zero; accept the rest, unless
  there are rankings.
- A hidden tab or a locked phone slows or stops timers. Count from stored time, never ticks.
- If generators make generators, one long step is not the sum of short ones: use the closed formula.
- Bot minutes assume perfect attention: report them as a lower limit, never as play time.

## Biggest trap

The wall in front of the next system. The curve looks smooth on a logarithmic chart while a person
waits 40 minutes with nothing to decide. Read the **longest gap**, not the average. Put a decision
inside the gap; cheaper prices only move the wall.

Second: a short limit on time away. Egg, Inc. stops at two hours; the same speaker calls it a
mistake that largely made him quit. Start with at least one night, 8 to 12 hours.

## Engine

**Browser** by default: numbers and buttons are what it does best, and the rules run in Node without
a page.

- **Godot** when the finite form is a paid download with much motion on the screen.
- **Unity** for phones with ads and purchases.
- **Roblox** when showing off to others is the point; the server counts income.

Beyond 10^308, choose a big-number type in step 1; later it touches every formula and save.
