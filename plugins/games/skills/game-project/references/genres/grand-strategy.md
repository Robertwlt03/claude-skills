# Grand strategy and 4X

Explore, expand, trade and fight over a map against several computer powers. Battles on small
boards are a smaller genre of their own. Numbers are judgment unless sourced.

## Players expect

- Undo until something hidden is revealed, and a warning before ending a turn with open orders.
- Every number opens into its parts: "income 14 = 9 fields + 6 trade − 1 army".
- Opponents with visible reasons: what they want, why they are angry, what would calm them.
- Forecast before a battle, and the computer's turn short or skippable.
- Saving at any time, several saves, autosave each turn.

## Loop

- **Turn:** 2 to 4 real decisions, the rest automatic.
- **Session:** 60 to 90 minutes, one phase: first contact, one war, one alliance.
- **Week:** another side, start or opponent, which asks for another plan.

## Smallest fun version

40 fields, 3 sides, 60 turns, one way to win, played to the end in 60 to 90 minutes. First on
paper: three friends show in one evening whether the alliances matter. No research tree.

## Build order

1. Rules as pure data: state plus orders gives the next state. The same orders from the same seed
   always give the same result.
2. **Computer against computer without a picture, in week two**, even if both move at random. Every
   later rule is tested there.
3. Map and orders on screen, with the breakdown of each number.
4. A simple opponent that scores each possible order, and writes its three best reasons to a log.
5. The end: a win that comes early for a clear leader.
6. Diplomacy with few verbs: peace, pact, demand, war.
7. Only then research, events and more sides.

## Starting values

- Contact with another side by turn 10 to 15; the first decision with a loser by turn 5.
- Computer's turn under 2 s for all sides together on the weakest PC you support.
- The leader at half time wins at most 75 % of the games. Above that the second half is empty.
- Orders per turn must not grow with the empire: by turn 50, at most twice as many as in turn 10.
- Release size for one person, a board-game-sized one: 80 to 150 fields, 4 to 6 sides, 12 to 18
  months of full-time work. A full-size 4X is a matter of years for a team.

## Checks

500 computer games per night give a win rate with about ± 4 points.

| Run | Fails when | Prove the check once |
|---|---|---|
| Win rate per side and per start field | over 8 points from its fair share | double one side's income |
| Same seed, same orders, run twice | states differ after any turn | iterate an unordered set |
| Save at turn 25, load, play to 75 | differs from the run without saving | leave the opponent's plan out of the save |
| Turns in which only one order is sensible | over 30 % | make one unit strictly best |
| Win predicted from the state at half time | the leader wins over 75 % | remove the upkeep for armies |
| Wars longer than 20 turns with no field changing hands | over 10 % of wars | raise defense by half |
| Games with no end by the last turn | any | block the win rule |
| Opponent's log against its order | the order is not its best-scored one | shuffle the list |
| Time of the computer's turn at turn 60 | over the limit | search all pairs of fields |

- Opponents that only play each other drift into their own habits. Keep three old versions, and one
  simple "rush" script, as fixed opponents. A new version that beats itself but loses to the rush
  is worse.
- Equal win rates between computer players say nothing about people. Record the orders of each real
  match and replay them after a rule change.

## Biggest trap

**The late game becomes administration.** The winner is known, and forty cities want orders. Repair
in this order: end the game once a lead is safe, merge provinces into one order, hand routine to
governors. More content for the late game makes it worse.

Second: **the opponent is half of the work, and no screenshot shows it.** An opponent with extra
income is fine when the screen says so; one that acts without a visible reason feels broken even
when it plays well. Show its reason in one sentence, taken from the log.

Third: the price. On Steam, 7.9 % of 303 indie 4X and grand strategy games passed $100,000
(February 2023 to November 2025, from $4.99); in a separate count of grand strategy it was 16 % of
152. Long work with weak odds needs a small version first.

## Engine

**Godot** by default: tables, panels, a 2D map and rules that run without a picture.

- **Unity** when the map is 3D with thousands of units, or the person writes C# anyway.
- **Browser** wins for slow turns between friends over days; the server then holds the state.
- **Unreal** does not earn its weight here.

If script speed limits the opponent, measure first. Usually the search is too wide, not the
language too slow.
