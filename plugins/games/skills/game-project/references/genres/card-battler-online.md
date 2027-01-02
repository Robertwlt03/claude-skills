# Card battler against other people

Two people with built decks, short matches. A single-player run with a growing deck is another
genre. Numbers are judgment unless sourced.

## Players expect

- Card text that is exact, and a visible order when several effects happen at once.
- A turn clock, a way back after a lost connection, a log of the last turns.
- To see why they lost, and never that money was the reason.
- A starter deck that can win.
- Matches against friends, and something to do when nobody is there.

## Loop

- **Turn:** read the other side, one real choice from turn 2 on, commit.
- **Match:** 5 to 8 minutes, then one card swapped.
- **Week:** a new deck idea, tried against the decks people really play.

## Smallest fun version

Two fixed decks of 15 cards on paper, two people, ten matches. Ask after each which card felt
unfair. Then the same decks against a bot, then a link to a friend. No collection, no ranking.

## Build order

1. Rules as a pure function: state plus action gives new state and events. Chance comes from a seed
   held by the deciding side.
2. Effects as data, card text generated from them, one written rule for the order of effects.
3. A bot that plays every legal action, then a better one. Before the 20th card.
4. All decks against all decks as a nightly run.
5. **Stored decks:** a player fights the deck of another, played by the bot. This is the mode that
   always has opponents.
6. Friend code and reconnecting. Each client receives a *view* of the match, never the match.
7. A campaign with special rules. Open matchmaking only if the numbers later ask for it.

## Starting values

- 60 cards at the start, decks of 15 to 20, hand of 4, turn of 45 s with a visible last 10 s.
- The first player wins 48 to 52 %. Repair with a card or a resource for the second player, not
  with new cards.
- No deck wins over 55 % against the field, and each has an opponent it loses to.
- A decided match ends: two turns after one side passes 90 %, most are over.
- New cards in groups of 8 to 12, at most four times a year for one person.

## Checks

| Run | Fails when | Prove the check once |
|---|---|---|
| All decks against all, 2,000 matches per pair, sides swapped | a deck over 55 % against all others together, or the first player outside 48 to 52 % | give one card twice its value |
| Share of decks with each card, among decks that may hold it | under 5 or over 60 % | a card that is strictly better |
| Everything a client receives, in a log | a card of the other hand, the order of a deck, or the seed | send the whole state |
| Random legal actions, one million | a match over 50 turns, over 100 effects in a turn, or an exception | two cards that trigger each other |
| Illegal actions: wrong turn, foreign card, sent twice | accepted | skip the server check |
| Cut the connection at each step, return | another state, a lost turn without notice, a hanging match | drop one event |
| Every match replayed from seed and actions | another end | use the clock in a rule |
| Service address blocked | campaign and stored decks do not start | move the card list to the server |

- **Noise:** 2,000 matches give about ± 2 points. Eight decks make 28 pairs, so one or two will be
  further off by luck alone. Run those again with new seeds first.
- **The bot is part of the result.** A bot that plays a control deck badly calls it weak. Compare
  the same table with two bots of different strength; trust only what both show.

## Biggest trap

**It needs opponents at every hour, for years.** Large names stop too: Teppen closed on 30 March
2026, and Shadowverse on 30 June 2026 after ten years, leaving only its successor. So the game must
be complete with campaign and stored decks; live matches are the extra between friends. Test what
remains without the server.

Second: **random packs for money.** Laws differ by country, many players are minors, and every
balance change takes away something paid for. Sell the game or fixed sets.

Third: cards that take away turns, hands or resources. Bots do not mind, people quit. Limit them to
one per deck and ask people, not the win rate.

A count of card battlers (14 % of 425 indie games on Steam over $100,000, February 2023 to November
2025, from $4.99) includes all games with that tag and proves nothing for live matches.

## Engine

**Browser** when friends should join from a link: the rules run unchanged on the page, in the bot
and on a small server. **Godot** when it is sold as a program for PC and phones.

- **Unity** when the person knows it or phone stores with purchases are the goal.
- **Roblox** if the audience is there; then the platform also brings players and trading rules.
- Keep the rules free of engine code in every case: the server, the bot and the replay need them.
