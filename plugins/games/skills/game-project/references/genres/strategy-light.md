# Strategy, light

Small board, few units, visible consequences, short matches. Empires with diplomacy are another
genre. Numbers are judgment.

## Players expect

- The exact result of an order before it is given, and what the enemy will do next.
- Undo for moves; restart of the battle in one step.
- Everything relevant on the board, no submenu; attack order numbered.
- At most three clicks per order, and no waiting for the computer's turn.
- Several difficulty levels.

## Loop

- **Minute:** one turn with three to five orders that matter.
- **Session:** a battle of 5 to 15 minutes, or a run of one to two hours.
- **Week:** new squads or factions, difficulty steps, a daily map.

## Smallest fun version

Five maps, three units, four enemies, one thing to protect, no economy. Watch whether people stop
and think before the last order of a turn.

## Build order

1. Rules as pure functions: `legalOrders(state)` and `apply(state, order)`. Preview, undo, computer
   opponent and search all call these two. A second calculation for the preview will drift.
2. Board, move, attack, undo.
3. Three units with different **effects** (push, pull, swap, block), not different numbers.
4. Enemies that announce their action and then do exactly that.
5. Something to protect; loss and restart.
6. The search bot, before the sixth map.
7. Reward choice, map of battles, second squad, difficulty steps.

With real time instead of turns: same order, but orders carry a time stamp, and unit groups come
before unit kinds.

## Starting values

- Whole numbers, health 1 to 10.
- 8 × 8 fields, three to four own units, four to eight turns per battle.
- Chance only where the odds are shown and one bad roll cannot end the battle.
- A turn of the computer under 1 s, its animation under 3 s and skippable.
- Someone 40 % behind can still win.

| | First version | Demo | Release |
|---|---|---|---|
| Maps | 5 | 10–12 | 40–60 |
| Squads or factions | 1 | 1–2 | 8–12 |
| Enemies | 4 | 6–8 | 20–30 |
| Regions | – | 1 | 4–5 |

## Checks

A search bot that looks two to three turns ahead, a greedy one, a random one.

Each line: run → fails when → *planted fault that must turn it red*.

- **Preview against result, for every legal order in 1,000 random states** → any difference → *push
  into a wall deals 1 more than shown*
- **Order, undo, compare the whole state** → any difference, also random numbers and ids → *do not
  undo a status effect*
- **Start positions per map, normal difficulty** → solved without loss in under 60 % or over 90 %;
  any without any solution → *add two enemies*
- **Leader after 30 % of the match** → wins over 80 % → *give a bonus for each unit destroyed*
- **Mirrored match, both sides the same bot** → the first side wins outside 45 to 55 % → *let the
  first side draw two units*
- **Best order against the second best** → far ahead in over 70 % of turns → *let one
  unit kill anything*
- **Bot that only defends** → wins over half its matches → *raise healing above damage*
- **Greedy bot against the search bot** → under 10 points apart → *reduce every unit to "attack the
  nearest"*
- **Turn time in the largest battle, on the weakest device** → over 1 s → *search one turn deeper*

Reading the results:

- **One run per seed proves little.** For 45 to 55 %, play at least 2,500 matches: at 100, chance
  alone moves the result by about 10 points.
- "Leader" needs one written measure, such as sum of health times damage.
- Maps a searching bot calls easy may be hard; their order comes from people.
- An enemy whose target dies, moves or is swapped after the announcement needs a rule, and the board
  has to show the new outcome at once.

## Biggest trap

**The snowball:** decided after ten minutes, over after forty. Find the multiplier first, the thing
that gives the leader more of what made them lead. Then pick one brake: upkeep, limits per base, a
defender's advantage that fades, a second way to win, or simply an earlier end. A visible rubber
band feels like a punishment.

Second: **the clever idea nobody understands.** The makers of Into the Breach dropped unusual
weapons because testers did not understand them, and showed effects with short animations where text
had confused people. Thronefall went the same way: fixed building places, so that only when and in
which order remain.

## Engine

**Godot** by default: boards, panels and turns need little, and the rules run headless for the bot.

- **Browser** for a daily map or quick matches from a link; the search runs in a worker.
- **Unity** for 3D or hundreds of units in real time.
- **Roblox** for short matches between friends; the server applies every order.

Two people on two machines send **orders**, not states, and compare a checksum of the state after
every turn. Keep that possible from step 1, even if nobody plans it: no floating point numbers in
the rules, no order taken from an unsorted collection.
