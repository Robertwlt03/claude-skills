# Deckbuilder

Runs with a growing deck against visible threats; cards against other people are a different game.
Numbers are judgment unless a game is named.

## Players expect

- The enemy's next action and the exact damage after all bonuses, before they commit.
- Draw, discard and deck piles open at any time; order of triggers visible.
- Skipping a reward, removing cards, choosing a path, a seed to share.
- Quit between fights and continue, instant animations.
- Undo until something random is revealed, never after.

## Loop

- **Minute:** a hand with three to six real choices per turn.
- **Session:** one run of 30 to 60 minutes.
- **Week:** next difficulty level, next character, daily seed.

## Smallest fun version

Ten starter cards, a reward of one from three, eight fights and a boss, eight to ten relics, about
15 minutes. No map, shop or unlocks. If nobody hesitates over the reward, more cards will not help.

## Build order

1. Combat as pure rules: state plus action gives the new state and a list of events. The screen only
   plays the events.
2. Effects as data, from a small set of verbs (damage, block, draw, status). Card text is
   **generated from that data**; hand-written text drifts at the first balance change.
3. Trigger order as one written rule, in one queue.
4. Reward, then the chain of fights with a boss.
5. Headless bots and the pick log. Before relics, or nobody knows what one did.
6. Relics, map, shop with card removal, events.
7. Second character, then unlocks and stacking difficulty.

Separate random streams for shuffling, rewards, map and enemies. Otherwise one extra draw changes
the next shop.

## Starting values

| | First version | Demo | Release |
|---|---|---|---|
| Cards | 30–40 | 70–90 | 250–350 |
| Relics | 8–10 | 30–40 | 120–160 |
| Enemies / bosses | 6 / 1 | 12–15 / 2–3 | 45–60 / 8–10 |

- Reward odds in Slay the Spire, rare / uncommon / common: normal fight 3 / 37 / 60 %, elite 10 / 40
  / 50 %. The rare chance starts 5 points lower, gains 1 per common card rolled and resets after a
  rare. Simulated here, that gives about one rare in 20 normal cards, not one in 33. Measure what
  players get, not what the table says.
- Target growth in Balatro, antes 1 to 8: 300, 800, 2,000, 5,000, 11,000, 20,000, 35,000, 50,000.
  The factor falls from 2.7 to 1.4: the wall stands early, while decks still differ.
- Win rate at base difficulty: a scripted good player 50 to 70 %, a greedy one 10 to 25 %, a random
  one under 1 %. Close together, the cards decide, not the player.
- Difficulty levels change one rule each and stack.

## Checks

At least 5,000 bot runs for card numbers, through the game's own rule code.

Each line: run → fails when → *planted fault that must turn it red*.

- **Pick rate per card, when offered** → under 10 % → *add a card "cost 3, deal 1"*
- **Win rate with the card, within the same act and deck size** → over 10 points above the rest →
  *give a common card five times its damage*
- **Actions per turn** → over 50, or the state repeats with the same energy → *a card that costs 0
  and draws itself*
- **Winning decks grouped by main idea** → one group over 35 % → *double one status effect*
- **Win predicted from the state after act 1** → 90 % certain for most runs → *set act 2 damage to
  0*
- **Card text against the played effect, every card, base and upgraded** → any difference →
  *hard-code one number in the text*
- **Preview against the result, every card with every status** → any difference → *round one of them
  the other way*
- **Save between fights, load, play the same actions** → end states differ → *leave one random
  stream out of the save*

Reading the results:

- **A winning deck holds many cards because the run lasted long.** Raw "win rate with card" makes
  late rewards look strong. Hence the comparison within act and deck size.
- Bots that cannot plan call combo cards weak. Look at people's picks before removing one.
- From people, log what was offered, taken, and taken instead of what. The makers of Slay the Spire
  read few picks as "weak" and frequent presence in winning decks as "too strong".

## Biggest trap

Repairing a weak card by widening what it may touch. In Slay the Spire, a copy card few people took
was allowed to copy more; the data then showed endless damage. Repair the number first. After every
new verb that copies, draws or refunds energy, run the endless-turn check over **all pairs** of
cards.

Second: a new theme over the same energy and block. A rule everybody knows, as poker in Balatro,
explains itself and leaves room for the new part.

## Engine

**Godot** by default: text, panels and tweens are its strength, and the rules run headless.

- **Browser** when people should play from a link, or the whole game is panels and text.
- **Unity** when the person knows it, or phone stores and existing plugins decide.
