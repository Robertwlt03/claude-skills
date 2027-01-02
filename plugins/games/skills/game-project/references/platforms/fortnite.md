# Fortnite islands with UEFN and Verse

State: UEFN 44.10 (December 2026). Nothing here was run in UEFN by this skill. Open the linked rule
before a date or a rate decides something.

## Say this before building

- **Who gets paid:** people of 18 and over in the developer program. 40 % of eligible net revenue
  goes into a pool for all islands.
- **Item sales:** 100 % of the V-Bucks value until 31 January 2027, then 50 %, which Epic equals to
  about 37 % of what players spent. Calculate with the 50 %.
- **Own hero look means no payout.** Islands that replace the players' outfits get no engagement
  payout. Exception: temporary, by a fixed rule, the same for everyone in a role. Islands from
  before 2 December 2026 have until 31 March 2027, and lose that early if they add more outfits.
- New players who come by the creator's link are not credited in the EU.
- A new island is empty. It has to be fun **alone**; other players are a bonus.

If the goal is a game to sell, this is the wrong place. Say so once.

## Order of work

1. Title of a few words and a sketch of the thumbnail, before the first device. Nobody wants to
   click it? Change the idea.
2. Blocks only: spawn, core action within the first minute, round end, next round.
3. Saved data, designed once (below), before the first public release.
4. Private version with a second person: leave, rejoin, join late, new round.
5. Release by the person. Epic tests a new island for up to two weeks; read weeks, not days.
6. Bounce tells where to look: gone before 2 minutes, the picture promised something else or entry
   is broken; before 5, the opening; before 10, the core loop.

## Saved data cannot be taken back

- After release structs and plain types stay as they are. Only a **class** may gain fields, each
  with a default. So: one class per player with a version number, from the start.
- A new field must also be added to the function that copies the record, or it resets at each save.
- 256 KB per player and map. Epic's page allows four such maps; plan with one.
- Check `Player.IsActive[]` before each access and again after every wait.
- Never save before loading and restoring has finished: the empty state replaces the good one.
- **Rolling the island back resets the saved data of everyone who plays it, without a notice.**
  Repair by publishing a corrected version forward. Warn the person.
- A player whose data fails to load cannot join: test old saves in a private version.

## Verse: what goes wrong

- Names come from the digest files of the installed version, never from memory.
- A function without an effect specifier cannot be called inside `if`.
- A failed condition undoes what it did. `if (not X.TeleportTo[...])` never teleports anyone.
- A runtime error is not a failure: neither `if` nor `or` catches it, and the code stops.
- An event is not a queue. Start the one who waits before the one who signals.
- `race` cancels the losers, `rush` does not. `spawn` outlives its function.
- **An unset device reference does nothing and says nothing.** Print one line per device at start
  that proves the link; compiled is not connected.
- `<predicts>` gives an answer without waiting for the server. Rewards and damage stay in
  `dictate:`. No strings, arrays or maps in predicted fields, and it is off with Enable Physics
  (Beta).

## Working in the open editor

There is no compiler beside the editor: UEFN has to be open on the Windows PC. Turn on the MCP
server under Editor Preferences, Agentic Workflows, Model Context Protocol, generate the client
file, and start the agent beside its `.mcp.json`.

- Let the agent list and describe its tools first. They change with each version.
- **A write can report success and still be lost.** Read the value back at once, again after two
  seconds, then save, and confirm that nothing is unsaved.
- An asset that is not loaded reads as empty. Load it before you call it unset.
- Python tools use X, Y, Z; UEFN uses left, up, forward. Check one rotated object by eye first.
- After a push, print a version tag at start and check it, or you test the old code.
- A call that timed out may still be running: ask for the state, do not send it twice.

## Budget

The published island may use 300 MiB. Only a cook renews the number (Push Changes, Refresh
Session); Live Edit does not. Many copies of one thing are cheap, many kinds are expensive.

## Selling to players

Prices 50 to 5,000 V-Bucks in steps of 50. Germany and the rest of the EU restrict direct calls to
buy: ask `RestrictDirectPromptsToPurchase` per player and write no commands such as "Buy now". Ask
`RestrictPaidRandomItems` before random items. Stop sales at least 20 days before the island is
taken down for good.

## Only a person can do this

Play with a second real player, judge the fun, answer the age rating and the outfit question,
confirm the memory calculation, accept Epic's terms on AI services, and publish. Report these as
open.

Open again: [payout and outfits][1], [item sales][2], [saved data][3].

[1]: https://dev.epicgames.com/documentation/en-us/fortnite/engagement-payout-in-fortnite-creative
[2]: https://dev.epicgames.com/documentation/fortnite/in-island-transactions-overview-in-fortnite
[3]: https://dev.epicgames.com/documentation/en-us/uefn/using-persistable-data-in-verse
