# From notes to causes

Contents: one line, sorting, finding the cause, contradictions, how many is enough, file format.

## Split every note

| In the notes | Becomes |
|---|---|
| "fell at the gap 4 times, then put it down" | did: place, count, end |
| "said the jump is broken" | said: a problem at the jump, cause open |
| "wants a double jump" | wish: what could they not reach? If not noted, leave it open |
| "too dark?" in brackets or by the note taker | the note taker's guess: never evidence |
| "nice graphics" | politeness: not used, unless the question was about looks |
| "helped at the door" | everything behind the door no longer counts as found alone |

Translate nothing inside a quote. Shorten by choosing a shorter stretch, not by dropping words.

## Find the cause

Put the events in the order of the game, not of the notes, and go back from each stop to the first
thing that differs from what the game expects:

| Seen | Ask first | Smallest change |
|---|---|---|
| runs past it | was it in view, and brighter than its surroundings? | place or light, no text |
| sees it, does nothing | does it look usable? | one visible reaction when near |
| tries the wrong thing again and again | which signal taught them that? | remove that signal |
| knows what to do, fails | controls, timing, or frame rate on this device? | one value |
| dies and cannot say why | was there a warning, seen and heard? | the warning, not the damage |
| plays well, stops anyway | what was the next goal at that moment? | show one goal, add nothing |
| all take the same option | do they know the others? Rare is not weak | show it, then the numbers |

Several problems behind the first stop may have the same origin. Whoever never found the shield
will call the boss unfair. Repair the early one, then look whether the late one is still there.

Write the cause as something in the game that can be changed: "The lever has the same gray as the
wall", not "players are not careful" and not "onboarding is weak". If the notes show only the
symptom, write the symptom and say "cause open", and let `change` be what you would try first.

## When testers disagree

1. Same build, same device, same place? If not, they did not disagree.
2. Newcomer against expert? Then these are two kinds of player, and the question is for whom the
   game is made.
3. Did against said? Did wins. "Too easy" from someone who died six times is a friendly word.
4. Still open: it goes on the watch list with both voices. Three people who name three things are
   three single observations.

## How many is enough

How likely a problem shows up at least once, if it hits this share of all players:

| Testers | hits 1 in 10 | hits 3 in 10 | hits half |
|---|---|---|---|
| 1 | 10 % | 30 % | 50 % |
| 3 | 27 % | 66 % | 88 % |
| 5 | 41 % | 83 % | 97 % |
| 6 | 47 % | 88 % | 98 % |

So few testers find big faults, and "nobody had trouble" proves little: after five clean runs, up to
45 % of all players could still have that trouble (95 % confidence). Both are calculated for
strangers picked at random, which real testers never quite are.

## `playtest/findings.json`

```json
{
  "notes": "../notes.md",
  "question": "Do people take one more shell although they see the water?",
  "testers": [
    {"id": "A", "lines": "4-8", "version": "0.3", "stranger": true},
    {"id": "B", "lines": "10-13, 21", "version": "0.3", "stranger": false}
  ],
  "causes": [
    {
      "cause": "The water line looks like decoration",
      "status": "cause",
      "blocker": false,
      "couldShow": ["A", "B"],
      "evidence": [
        {"tester": "A", "kind": "did", "line": 6, "quote": "walked into the water twice"},
        {"tester": "B", "kind": "did", "line": 11, "quote": "stood in the wave, surprised"}
      ],
      "against": [],
      "change": "Foam on the edge, one step before it gets deadly",
      "check": "New testers turn back before the edge in the first round"
    }
  ],
  "verdict": "change",
  "verdictVersions": ["0.3"],
  "reason": "Both lost to a danger they did not see."
}
```

- `notes` is relative to this file. With one file per person, give that tester a `file` of their
  own.
- Somebody who stands in several files gets `sources` instead of `lines`:
  `"sources": [{"lines": "4-8"}, {"file": "comments.md", "lines": "12"}]`.
  Evidence from another file than the first names it: `"file": "comments.md"`. There the
  script also checks that the line is by this person, and takes it only as `said`. An event table
  proves what somebody did.
- `lines` are the lines about this person; a line about two people stands in both lists.
- Not noted whether someone is a stranger? Write `false`. Build not noted? Write `"not noted"`.
- What you saw in a recording goes into the notes first, as a line with letter, time and act. Quote
  that line. The user's own recording is no tester and stands in no list.
- `kind` is `did` or `said`. `couldShow` holds everyone who got that far. `against` holds quotes of
  people who got there and did fine, in the form of `evidence`; an empty list means you looked.
  Nobody stands on both sides of one cause: decide by what they did, or split the cause.
- `status` is `cause` or `watch`; `watch` needs neither `change` nor `check`.
- `blocker` is true only if the game left somebody no way on: a crash, a dead end. Giving up after
  losing is not a blocker.
- `verdict` is `continue`, `change`, `stop` or `not enough`. `verdictVersions` names the builds it
  stands on; builds with a repaired label in between may stand together, two different designs not.
- Below 100 people write counts in `cause`, `check` and `reason`: "4 of 5 testers". "Nearly all
  players" and "2 in 3 players" fail.
- No names in any field. If the line holds a name, quote the part beside it.

The script prints `PASS`, `FAIL` or `NOT RUN`, then the counts, and writes `check-result.json` and
`findings-check.log` beside the file. It proves that the words are there. It cannot know whether
they support the cause: that is your second reading.
