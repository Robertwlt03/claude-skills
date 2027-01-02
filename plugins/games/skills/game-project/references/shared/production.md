# Production: how much, in which order, and what goes

Contents: [Page between stages](#page-between-stages) · [Price of a piece](#price-of-a-piece) · [Cut
order](#cut-order) · [A delay needs a cut](#a-delay-needs-a-cut) · [Content](#content) ·
[Improvement round](#improvement-round) · [Clean-up day](#clean-up-day) · [Rhythm](#rhythm)

Factors and limits without a source are starting values until the project has its own hours.

## Page between stages

Between two stages stands a written page with yes or no. No new ideas on it. Written one day,
decided the next; alone, that night replaces the second person.

```text
From <stage> to <stage>, <date>, build <version>
Shown by the build: <exit condition, with proof>
Not shown:          <what is missing>
Hours planned / used / left:
Decision:           yes | no, back to <what> | stop
```

The user decides; you fill in the facts. "Almost" is a no with a short list. Do not open the next
stage's work while the answer is missing.

Typical false yes: placeholder sound, played only in the editor, or only by its builder.

## Price of a piece

A piece is one level, enemy, card set or quest at final quality: art, sound, text in every language,
balance, test.

1. Build the first one. It teaches, so its time is no estimate.
2. Build a **second one of a different kind** and log the hours. This is the price.
3. Calculate, with the user's hours per week:

```text
content  = pieces left × price × 1.5          (repairs, throwing away)
total    = content ÷ 0.6                      (menus, tests, builds, release: 40 % of the whole)
```

Example: 8 levels × 5 h × 1.5 = 60 h, ÷ 0.6 = 100 h. At 10 hours a week that is ten weeks.

- Log an agent's time and the person's time apart. Code gets cheaper with an agent; choosing,
  looking, tuning and testing with people shrink much less, and they set the date.
- In one logged three-person project, development was 2,000 of 6,350 hours. Estimates forget
  settings, translation, store functions and release.
- Never give a date without hours per week and price. Say which of the two is a guess.

## Cut order

1. One sentence: what the game is about.
2. Per feature: does the sentence become false without it? If not, it goes to "later".
3. Cut whole systems before halving all of them. Half a crafting system still needs its menu, save
   and tests.
4. Cut pieces from the middle of the game, not from the start or the end.
5. Never cut: restart, saves, settings, readable text, the last test of the package.

Usual order for one person: online play, open world, voices, cutscenes, crafting, a second currency,
extra modes, extra languages.

Three lists in `PLAN.md`: must ship, first update, never (with its reason, or the idea returns).
Something cut also leaves code, menus, texts and store page: search for its name.

## A delay needs a cut

A date moves only together with something leaving the list. An entry without the second half is not
complete:

```text
Moved: <old date> to <new date>   Reason: <measured, not felt>
Out:   <piece or system>, saves <hours>
```

Look for a cut when content is over 25 % above its hours at the half, or two stages were late. If
the user adds something large, show what has to leave for it, and let them choose.

## Content

- **New content needs no new code.** Pieces are data files with a checked format and a scene that
  opens one piece directly.
- A check walks through all of them: required fields, missing text, sound or picture, ids used
  twice, a start and a reachable end. Also: **every value has behavior behind it.** A perk that only
  has a description passes every format check.
- Tools that jump to a level come with the level. A game started through them does not save, or
  tests destroy real progress.
- Mark each piece as peak, build-up or background (one producer: 5, 20 and 75 %). Background only
  has to go unnoticed: give it a limit in hours.
- Number variants are not content. If a new enemy is beaten like an old one, it is a repaint.
- Fixed order per piece: rough, played, corrected, then art and sound. Art on an unplayed level is
  the most expensive way to find a bad level.

## Improvement round

Proven means it works, not that it plays well. When the check passes:

1. Keep the build: `best-build.mjs keep`. It names what it does not cover, such as notes and
   `.csproj` files. A clean commit covers everything.
2. Take the **earliest** place where the player agent hesitated. It hides the later ones.
3. Note the numbers of two routes through the game: the one with the hesitation and another one.
   Seconds to the next goal, tries and deaths are enough.
4. Change one thing. Play both routes again with the same seeds.
5. Keep it only if the first route got better and the other did not get worse. Otherwise
   undo: `best-build.mjs back` shows every file it would replace or take out. Files added since
   `keep` may be the user's own work, so show the list and ask. After a yes the same call with
   `--yes`, then the check again.

```text
Best build: <id>, 21/21, replay win-replay.json, route A 41 s, route B 38 s
Tried: jump 3 to 4 m: A 41 to 30 s, B 38 to 55 s, 2 deaths. Undone.
```

After two rounds without gain the idea about the cause is wrong, not the number: read the player's
report again. Simulated routes show hesitation and dead ends. Whether it is more fun, people say.

## Clean-up day

One day in ten working days, without new features. Agents add more readily than they merge:

- the same rule in two places; files nobody loads; switches with one value;
- errors that are caught and forgotten. Each gets handled, logged, or a reason;
- tests that check exact wording, and tests that never failed;
- placeholders, test keys and jump tools in the release build.

Before deleting "unused" code, search scenes, data files and text references: engines load by name.

Run the replays before and after. The game must play the same; otherwise it was not a clean-up.

## Rhythm

- One package per week, built by one command, started outside the editor.
- The user plays it for 15 minutes and writes down three problems. Repair the earliest first.
- One task per session, `STATUS.md` at the end. Freeze the engine version when content is complete.
  Upgrade before that, on a copy, with all replays and old saves.
- Backups sit on a second device or service, large files included. Restore one once.
