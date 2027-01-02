# Visual novel and choice-driven story

Plan in words per playthrough. Branches that rejoin and a story that remembers give the feeling of
choice at a price one person can pay. Numbers are judgment unless a source is named.

## Players expect

- Skip what was read, automatic advance, history, stepping back, many saves with picture and date.
- Text speed, text size, separate volume for voices.
- Choices already tried are marked.
- Keyboard, controller and screen reader all work.

## Loop

- **Minute:** read, react, choose.
- **Session:** a chapter of 30 to 60 minutes that ends on a question.
- **Week:** another route that changes how the first one looks.

## Smallest fun version

One complete scene in **final text** with rough pictures: 15 to 20 minutes, two choices that come
back later, two endings. The text is the game.

## Build order

1. That scene.
2. Characters' sheets: voice, what they want, what they know when.
3. Variables with names from the story (`told_mira_truth`, not `flag_7`).
4. Graph of scenes with the points where routes meet, before the second chapter is written.
5. Saving, skip, history, stepping back.
6. One route from start to end. Then the others.
7. Pictures, music. Voices only when the text is closed.

**Shapes**, named by Sam Kabo Ashwell. *Time cave*: branches never meet, little to remember, most
players miss most of it. *Gauntlet*: one line with short side ways, cheapest to write. *Branch and
bottleneck*: ways part and rejoin, and only remembered facts keep the earlier choice alive. Default
to the third, with 2 to 4 real forks.

| | First version | Demo | Small release | Medium |
|---|---|---|---|---|
| Words in total | 3,000–4,000 | 8,000–12,000 | 40,000 | 100,000 |
| Words read once through | 3,000 | 8,000 | 14,000 | 30,000 |
| Time at 200 words a minute | 15 min | 40 min | 70 min | 2.5 h |
| Full pictures | 0 | 2 | 8–15 | 20–30 |

## Starting values

- **Read share:** words in one playthrough divided by all words. Choice of Games, whose games are
  text only, wants 0.2–0.4 and takes 0.6 as a sign that choices change little. A higher share is a
  decision; write it down.
- A choice every 300–600 words, one per chapter with a later effect, the first within ten minutes.
- 6–10 expressions per character, 10–15 backgrounds for the small release.
- At most three short lines in the box. Measure your testers' reading speed.

## Checks

| Check | Fails when | Prove it once |
|---|---|---|
| Graph | scene never reached, scene without a way on | delete one jump |
| Menus under every condition | no option left | make all options conditional |
| Variables | read before set, set and never read | misspell one |
| 10,000 seeded random runs | non-secret ending under 2 %, unseen line | require 9 points of 8 |
| Words per run | outside 0.6–1.5 of the average | jump past a chapter |
| Text after a choice | same words, no variable read later | give both options one line |
| Longest line in every language, largest text size | runs out of the box | add a 60-letter word |
| Save in a scene, edit the scene, load | wrong line, missing variable | skip one default |
| Pictures and speakers | name without a picture | rename one file |

- **Two walkers, not one.** Choice of Games runs one that tries every option and both sides of every
  condition, and one that plays at random 10,000 times or more. The first reaches places real
  players cannot; the second shows what is merely unlikely.
- Random runs say how often an ending comes up at random, not how often people get it. People choose
  with a plan.
- Let a second reader, or an agent with the character sheets but not your intention, list
  contradictions: who knows what too early, names, days. Whether it moves anyone, people judge.

**In Ren'Py:**

- Use `default` for everything that changes. A variable from `define` is saved only if it was
  assigned anew, so changing something **inside** an object is lost on loading.
- A statement added **before** the saved place does not run for old saves. New facts need a
  `default`.
- `config.auto_choice_delay` picks random options after that many seconds: a cheap random player. It
  must be `None` in the release.
- Commands for lint and tests, and what they miss: [more engines](../more-engines.md).

## Biggest trap

**Routes multiply, and the budget does not.** Three forks that never meet again are eight stories.
One route people recommend is worth more than four thin ones.

Second: hidden points that close a route without a word. Show it in the story. Third: a slow first
twenty minutes about the world. Begin in the scene where something is at stake.

## Engine

**Ren'Py** by default when reading and choosing is the whole game: script as text, with saves,
history, stepping back and a screen reader mode already there.

- **Godot** when a second system carries half of the game; stepping back, skip and history are then
  yours to build. Count weeks for that.
- **Browser** for a short one.
