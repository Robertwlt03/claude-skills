# Hidden object, point and click

Two relatives: find things in a rich picture, or solve a story by looking, taking and combining.
Numbers are judgment unless sourced.

## Players expect

- Every click answers, also the wrong one: a sound, a small movement, a line of text.
- Zoom and move without delay; found things stay marked; progress saved at once.
- Hints that never shame or cost. No clock, or one that can be switched off.
- Adventure: a key that shows everything clickable, skippable text, a log of what was said.
- The listed name means the thing in the picture, in every language.

## Loop

- **Minute:** scan, find, small joy, next. Or: look, take, try, hear why not.
- **Session:** one scene or one chapter, 15 to 40 minutes.
- **Week:** short games end, and that is fine. The next pack brings people back.

## Smallest fun version

- **Hidden object:** one large drawn scene with 25 things. Three strangers; note seconds per find.
- **Adventure:** three rooms, six puzzles, one twist, all in gray boxes and plain text.

## Build order

1. Scene data: each object with name key, layer, clickable outline and "found" state. Outlines come
   from the picture's own transparency, not from hand-drawn boxes.
2. Click, zoom, move, hint, save.
3. Measure the first scene, then fix the drawing method: page size, line width, separate layers.
4. Time the **second** scene from empty page to passed check. Scenes times hours is the plan.
5. Adventure: the puzzle graph as a text file before any room is drawn. Each puzzle lists what it
   needs and what it gives.
6. Answers to wrong combinations, written per item and not per pair.
7. Sound and small animation last.

## Starting values

- Target at least 24 × 24 CSS pixels at normal zoom on the smallest screen you support: on a phone
  with scale 3 that is 72 × 72 in a screenshot. It is the minimum in the web guidelines (WCAG 2.2,
  2.5.8); for fingers plan for about twice that.
- Half of the finds within 10 to 40 s; the slowest tenth under 3 minutes without a hint.
- Hint offered, not forced, after 60 s without a find. Adventure: three steps, from "where" over
  "what" to the answer.
- At most three open puzzles at a time, each with a visible obstacle before its solution.
- Release size for one person: 8 to 15 scenes with 25 to 60 things each, in 2 to 6 months; an
  adventure of 3 to 4 hours takes 9 to 24.

## Checks

| Run | Fails when | Prove the check once |
|---|---|---|
| Each object: render the scene with and without it, count changed pixels at normal zoom | under 60 % of its area visible, or under 24 × 24 CSS pixels | push one behind a cupboard |
| Changed pixels against their surroundings | color and brightness nearly the same all around | paint one in the wall's color |
| Click the middle and four edge points of each object at three zoom levels | another object answers | swap two layers |
| Listed objects against the picture's layers | name without object, or two objects fit one name | add a second red cup |
| Puzzle graph from start to end | a loop, a needed item that can be lost, or an item without use | let the key need its own door |
| All items on all targets | silence, or the same sentence for over a third | delete one answer |
| Walkthrough as real clicks, also with the order of free puzzles shuffled | it stops | rename one room |
| Name list in every language | missing, or longer than its field | the longest German compound |

- **The pixel check finds impossible objects, not boring or unfair ones.** For that, log seconds
  per object from five people. Found in 2 s by everyone: move it. Found by nobody: redraw it.
- For the adventure, ask each tester at every stop "what are you trying to do now?" Silence means
  the goal is missing, not the hint.

## Biggest trap

**The drawing hours decide, and the price is low.** A Building Full of Cats costs a few dollars; a
third-party estimate gives about 78,000 copies since July 2022. That is an outlier, not a plan.
Multiply the time of the second scene, and cut before you start the third.

Second: **generated pictures contain things nobody placed.** A half cup in the background looks
like a target, and the click says nothing. Give every findable thing its own layer, look through
the background at full size, and make stray objects findable or gone. Tell the store about
generated pictures where it asks.

Third, adventure: puzzles only the author understands. If three of five testers need the last hint
step, change the puzzle, not the hint. On Steam, 9.1 % of 893 indie games tagged point and click
passed $100,000 (February 2023 to November 2025, from $4.99), with a median of $2,300.

## Engine

**Godot** by default: layers, zoom, text and export to PC and phones in one project.

- **Browser** wins for one free scene as advertising, or a game that lives on a link.
- **Unity** when phone stores with purchases are the main goal and the person knows it.
- An adventure that is mostly dialogue fits a text-first engine such as **Ren'Py** better.
