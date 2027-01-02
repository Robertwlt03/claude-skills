# First minutes, lessons and surprises

Read this when the opening is built or repaired, and before any enemy, quest, place or surprise is
added. Numbers marked (start) are judgment: begin there, then let sessions with people correct them.

Contents: order of work · lesson table · starting values · opening film · sheets · surprise list ·
what a script checks · false successes

## Order of work

1. **Play to minute ten and list every rule a new player needs.** Most openings teach rules that
   matter in hour two and skip the one that kills in minute three.
2. **Strike what experimenting explains.** In a test with over 45,000 players and eight tutorial
   designs, tutorials raised play time by up to 29 % in the most complex of three games and not
   significantly in the two simpler ones (CHI 2012). Teaching is a cost; spend it where trying
   things out does not reveal the rule.
3. **Fill in the lesson table** for what is left, one new rule at a time.
4. **Build the opening last, from finished pieces.** An opening built first teaches a game that no
   longer exists by release.
5. **Rerun the checks below, then watch people.** Never report an opening as "clear" from a script.

## Lesson table

Keep it as data beside the levels (JSON or the engine's own resource), so a script can read it.

| Column | Content | Fault it exposes |
|---|---|---|
| `rule` | one sentence, one rule | two lessons in one |
| `needed_by` | minute it first decides something | taught long before it is used |
| `place` | room or moment where it is needed first | taught in a menu |
| `shown_by` | what the player sees without words | only text |
| `text` | at most 8 words, or empty | walls of text |
| `proof` | the event that shows it was understood | "message was shown" taken for learned |
| `hint_after` | failures before a hint appears | hints for people who need none |

- The limit of eight words on screen at once comes from the designer of Plants vs. Zombies. Hints
  only for those making the mistake, and messages that do not stop play, are his rules too.
- `proof` must need the rule. "Pressed jump" proves nothing if the player presses everything;
  "landed on the ledge that only a double jump reaches" does.
- Teach at most two minutes before the first use (start). Ask for it again ten minutes later in
  another shape; that second time is the real test.
- A text names the button the player holds now, and follows a change of device or key.
- Skip, replay and "show hints again" live in the settings. A returning player is not a new one.

## Starting values

| From "New game" | Within (start) |
|---|---|
| first input that does something | 10 s |
| first success | 60 s |
| first choice with two sensible answers | 3 min |
| first surprise in the player's own hands | 5 min |
| time without control, all of the first 5 minutes together | 20 s |
| of that, a film before the player's first own action | 10 s, better none |
| steps from program start to play | 3 |

Logos, consent questions and shader warm-up count too. Measure from the click on the program, on a
slow machine, with no cache.

## An opening film

- **Play first, film later.** People came for the game they saw in the picture, not for a long
  scene. Let them act, then show the story after the first success.
- **Skippable from its first frame**, on every device. Skipping gives the same items, doors and
  goal as watching, and the goal can still be read afterwards.
- **Shown once, but not lost.** Write "seen" only when it ended or the player skipped it. After a
  loading failure or a lost connection, offer it again. The menu can replay it.
- Test four ways: watch, skip at once, skip in the middle, break the loading. The world is the same
  after all four, and only the last one offers the film again.

## Sheets

Fill in the sheet before building the piece. An empty line or a copy of an older sheet means the
piece is a repaint: change it or drop it.

```text
ENEMY   asks:            <move? aim? wait? choose a target?>
        beaten by:       <the answer; not the same as an existing enemy's>
        warns with:      <shape, sound, seconds: 0.4 common, 0.7 heavy (start)>
        opening after:   <seconds>
        changes another: <what it does to the question of enemy X>

QUEST   who wants what, why now:
        player does:     <verbs; "go to" is not one>
        turns when:      <what is different in the middle>
        can end:         <two ways>
        visible after:   <what in the world stays changed>

PLACE   who was here, what happened, what is left:  <one sentence>
        told by:         <three to five things, one contradicting expectation>
        seen from afar:  <landmark>
        only here:       <one thing found nowhere else>

SURPRISE expected:       <what the player believes by now>
        broken by:       <what happens instead>
        new afterwards:  <what the player can do or must think about from now on>
```

- **Enemy order:** alone, with terrain, with one known enemy, under a limit. Use the pairs of the
  enemies you have before drawing another: six give 15 pairs.
- **Two quests with the same verbs in the same order are one quest.**
- **Place:** ask someone who did not build it what happened there. Two of three should name the
  event; details may differ.
- **A surprise that changes nothing afterwards is a cutscene.** Keep it short or cut it.

## Surprise list

One line per 15 minutes for the first three hours, then one per hour (start): new verb, reversed
rule, place, character, secret, change of scale. Never the same kind twice in a row. A gap in the
list is the spot where testers will say "and then it went on like that".

Keep about a third out of the trailer and the store page, and mark those lines `hidden`, so that
store texts are not written from them by accident.

For a game played more than once: what differs in the first five minutes of the second run? If the
answer is "nothing", shorten the opening for that run.

## What a script checks

- Every row has a place, a proof event and a hint, and each event is really sent somewhere in code.
- Longest text on screen during play, in words, in every language that ships.
- Seconds without control in the first five minutes, from a played run.
- A run that ignores every text still gets through, or fails where a hint then appears.
- A run with skip gets every ability and item the lessons would have given.
- The four ways through the opening film end in the same state.
- Time and place of every death in the opening, with its cause in words.

Prove the checker once: remove one proof event, watch it fail, put it back.

## False successes

- The lesson event fires because a bot or a person pressed everything.
- The builder agent "understands" the opening: it wrote it. A player without the code must try.
- Testers who have seen any earlier version are no longer first-time players. Note it per person.
- "Too little explained" and "too many hints" can both be true: the lesson sits in the wrong place.
  Move it before you add or remove one.
- Automatic difficulty hides a bad lesson: people get through and still do not know the rule.
