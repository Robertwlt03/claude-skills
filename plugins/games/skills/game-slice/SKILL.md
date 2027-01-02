---
name: game-slice
description: Judges a game idea and turns it into the smallest version that can be played from start to win, loss and restart. For an idea meant to reach or sell it writes an idea sheet with a stop line, dated market odds and similar games, and says when the odds are bad. For a build it writes one core sentence, one question and a cut list, picks the engine (browser by default, also Roblox, Godot, Unity or Unreal), has scripts play it with simulated players, real keys and touch, hands over a playtest sheet, and stops until five strangers have played. Use it for a game idea, for finding ideas, or for a prototype that feels dull, such as "I have an idea for a game, make a quick version", "make me a racing game", "would this sell on Steam?" or "my prototype isn't fun, what now?", even when the user does not name the skill. Not for a full game, not for evaluating notes from test sessions, not for polishing the feel of a finished action, not for building levels, and not for store pages.
---

# Game slice

Build the least that can be played, then stop: players decide.

## Ground rules

- **One question** that watching players can answer. Everything else goes on the cut list, in
  writing.
- **It runs after every step.**
- **Plain shapes until people have played.** Good looks hide a weak loop. Exception: a mood, step 1.
- **All numbers in one table, with units.**
- **You cannot judge fun.** Simulated players are not people.
- **No praise and no market number without evidence.** A number carries date and source.
- **Its own folder**, named before the first file; in a larger project a folder or test scene the
  game never loads. The user's own small prototype is the slice: repair it in place if Git shows a
  clean state, otherwise in a copy, and say which.
- **Nothing leaves the machine.** Do not publish, upload, commit or push unless asked. Ask before
  you install anything or spend money.

## Which way in

| The user wants | Do |
|---|---|
| something playable, soon | the steps below |
| only a kind of game ("a racing game") | three pitches first, `references/brief.md` |
| a change to a slice that runs | "The change round" in `references/brief.md` |
| a verdict on an idea, or ideas | `references/idea.md`; no build, only the offer |
| to sell or reach many | `references/idea.md` and `references/market.md` first; the steps if above the stop line or the user insists |
| help, because it is not fun | the section below the steps |
| more on top of a slice | the gate in `references/playtest.md` first |

If a quick build names a store or income, give the odds from `references/market.md` in two
sentences, and build.

## Steps

1. **Write the brief** in at most ten lines; read `references/brief.md` first. Core sentence ("The
   player does X to get Y while Z threatens"), twist, question, what a yes and a no would look
   like, cut list. Ask at most three questions, once, each with a default, only if the answer
   changes the slice. Otherwise assume and mark it "assumed". **Does the idea live from a rule or a
   mood?** For a mood, such as horror, first finish one room with light and sound and stop until a
   person has seen it ("Rule or mood" there). If it should be like another game, look at that
   first and write down three traits.
2. **Choose the engine** with the table in `references/engines.md`. Default: one HTML file with
   a canvas.
3. **First input and response.** The verb alone, on the devices people will use, answered on
   the screen in the next frame. Rules and page apart from the first line, with the handle, fixed
   time step and seed of `references/contract.md`.
4. **Then the closed loop.** Goal, threat, win, loss, restart with one key. Write the players file
   and run `node "${CLAUDE_SKILL_DIR}/scripts/play-check.mjs" <index.html> <players.mjs>` for the
   rules. Then `page-check.mjs`, same place and files, for the page in Chrome
   (`references/page.md`). Other engines: script the list in
   `references/engines.md` and name the checks that did not run.
5. **Then the twist,** one rule, not a second system, and not before the checks show a reachable
   win and loss and a clean restart. Then run them again.
6. **Then what is needed to judge it:** the goal in one line before the start, a warning before
   every threat, the reason for a loss, one short sound or movement each for the verb, the win and
   the loss. Pause when the window is hidden, no sound before the first input, no more than three
   flashes a second.
7. **Stop** when the loop is closed, the checks are clean and the question can be answered. After
   three failed repairs leave the twist out, never the restart.
8. **Hand over the playtest** from `references/playtest.md`, filled in. Until
   **five strangers have played**, build nothing on top.
9. **Check your own result.** Take out what slipped in against the cut list, run both checks a last
   time, and open every saved picture: are goal, threat and end, or a mood's three traits, clear
   without your words? `NOT RUN` is no pass: play it by hand or say it was not seen. Numbers in
   the report come from that run or carry their source.

**"It is not fun":** follow "When it is not fun" in `references/brief.md`. Repair a broken restart
or speed first. After two changes without effect, the user's own included, add no content, effects
or rewards: propose two directions with their own core sentences and let the user choose. Always
hand over a sheet filled in for the next test.

## Report

In the user's language. Empty lines say "not yet":

```text
<the core sentence>
Question: <the one question>    Start it: <file or command>    Keys: <every device>

Built:              <verb, threat, ends, twist>
Checked by script:  <rules and page: verdicts, seeds; wins per simulated player; what was accepted,
                     kept or not run>
Tried by Claude:    <what was really played, which pictures were opened; or "no, because ...">
Judged by people:   not yet; gate open, 0 of 5 strangers

Change first: <2 or 3 tuning values, where they are, what each does>
Later: <the cut list>
Next: <who should play it, and the sheet>
```

Without `play-check.mjs` the script line reads: "own script: <each check that ran, with its
result>; not run: <the others>".

"Judged by people" comes only from the user, with version.

For an idea without a build, report the seven lines, the score with its evidence, the weakest line,
dated odds, what you could not look up, and one recommendation.

## Example

"You collect shells on the beach before the tide comes."

"The player carries shells to the boat to fill it while the water comes further with
every wave"; twist: each shell makes you slower. Question: do people take one more although they see
the water? Report: rules PASS, wins: good player 74, average 38; page PASS, six pictures
opened, sound not heard; judged by people: 0 of 5.
