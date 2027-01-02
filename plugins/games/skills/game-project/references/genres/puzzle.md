# Puzzle

Handmade logic puzzles with fixed rules. A solver proves that a level can be solved and finds
shortcuts; it does not measure how hard it feels. Numbers are judgment.

## Players expect

- Unlimited undo by holding a key, instant restart, no clock.
- Every rule visible on the board; what can be moved looks like it.
- A clear sign when the state is lost, or at least never a false hope.
- A way past a hard level: several open at once, or skip.
- Hints in steps: where to look, then the idea, then the move.
- Progress that is never lost.

## Loop

- **Minute:** try, see, undo.
- **Session:** three to six levels and one "aha".
- **Week:** a new rule, side paths, a daily puzzle or an editor.

## Smallest fun version

One rule, ten to twelve levels, a surprise in the fifth: the same rule does something nobody
expected, but all could have known. Without such a level after a week, change the rule; do not
add a second one.

## Build order

1. Rules as a pure function, with undo as a list of earlier states. Movement on the screen plays
   afterwards and never decides.
2. Levels as text files, so that a change shows in a comparison.
3. **The solver, before the fifth level.**
4. Ten levels; then a second rule and the combinations of both.
5. Level choice with branches, hints, sound.
6. Editor, if people should build too. Yours is the text file.

If the next idea comes from physics, stop: results then depend on timing and frame rate, the solver
falls away, and players blame the game.

## Starting values

- **Rhythm per rule:** shown alone, used, twisted, combined, then a calm level.
- Two to four levels open at any time.
- At most 15 actions after the idea is found. If it takes more, the idea is finished and the work
  goes on.
- Build two to three times as many levels as you ship.

| | First version | Demo | Release |
|---|---|---|---|
| Levels | 10–12 | 20–25 | 80–150 |
| Rules | 1 | 2–3 | 5–8, each combined with others |
| Play time | 15–30 min | 45–90 min | 6–12 h |

## Checks

Search breadth first over states, each state once, with an upper limit. The limit has its own
verdict, "not decided": never count it as unsolvable or as solved.

Each line: run → fails when → *planted fault that must turn it red*.

- **Solve every level** → no solution, or not decided → *put a wall in front of the goal*
- **Shortest solution against the intended one in the level file** → shorter by over 20 % → *open a
  wall beside the goal*
- **Solve again without the rule the level teaches** → still solvable → *build a way around*
- **Replay every stored solution in the real game through input** → not won at the end → *change one
  rule by one case*
- **Undo after every move of 1,000 random games** → state differs from before → *leave one switch
  out*
- **Lost state** → not recognized, where the game claims to show it → *leave corners out of the
  detection*
- **Levels open after each possible solving order** → under 2 before the last part → *chain three
  levels*
- **Hold or mash keys during an animation** → a move lost, or two in one → *read input only between
  animations*

Reading the results:

- **Run all solutions again after every change to a rule.** That is the largest gain of step 3: one
  corrected special case can silently break forty levels.
- "Shortest" means moves or pushes: choose one. Two solutions that differ only in order are one.
- To guess the level order, combine three counts: tempting wrong first moves, how deep the first
  move lies that leads away from the goal, and states a limited searcher visits. Research on Sudoku
  points the same way: models of how people solve predict difficulty best.
- Then eight to ten people per level: median time, restarts, share who give up. Over twice the
  median of its neighbors means move it or cut it, not explain it.

## Biggest trap

**You cannot see your own puzzle any more.** After an hour every step looks obvious to its builder,
and the next level grows harder to please the builder. So each level is the *easiest* version that
still shows its idea, the rule of the maker of Patrick's Parabox. Remove walls, boxes and steps
until the idea breaks, then put back the last one.

An agent that designed a level has the same blindness: it may prove solvability, never "clear" or
"satisfying".

Second: two new ideas in one level. Nobody knows which one they failed at.

## Engine

**Browser** by default: a link is the easiest way to get testers, and rules and solver run in Node.

- **Godot** for a game to buy, with more picture and sound, or for consoles later.
- **Unity** when it is first person with rooms to walk through; phones also work in the two above.
- **Roblox** when two people solve it together.

Keep the solver in the same language as the rules. A copy in a faster language proves the copy.
