# Sandbox

A box of parts or materials that react with each other, and players who set their own goals.
Hunger, night and danger make it a survival game. Numbers are judgment unless sourced.

## Players expect

- Everything reacts with something; the surprise makes sense afterwards.
- Instant undo, pause, slow motion, copy and paste, and no cost for trying.
- All parts available early. Locked parts feel like a shop in front of the toy.
- Sharing by file, code or picture, and creations that still load after updates.
- A visible limit before the computer gets slow.

## Loop

- **Minute:** "what happens if", place, watch, laugh, change one thing.
- **Session:** one idea of their own, built and broken.
- **Week:** look at other people's creations, take one apart, build a better one.

## Smallest fun version

Ten parts or materials that react with each other, undo, and saving to a file. Ten short prompts
("make it float", "burn the bridge with water") and one example to take apart. Test: does a
stranger build something after the last prompt that you did not think of?

## Build order

1. The reaction table: every pair of materials, including each with itself. Ten make **55 pairs**,
   twenty make 210. Write the result for each, also "nothing, on purpose".
2. Rules from properties (burns, conducts, floats, sticky), not from pairs, so that the eleventh
   part works with ten others at once. The table then lists what the properties produce.
3. Undo and pause. Before more parts.
4. Save format with version number and a list of parts by fixed name, never by position.
5. A budget for parts, sparks and bodies, with a display.
6. Prompts and example creations.
7. Sharing, last, because it changes what you owe (see the trap).

## Starting values

- First funny result within 60 s of the start.
- At least 40 % of the pairs react visibly.
- The limit display turns yellow at 70 % of the measured slowdown point, not at a guessed number of
  parts.
- Undo of 50 steps, each under 0.1 s.
- Release size for one person: 40 to 80 parts, 10 to 15 properties, 30 prompts, 20 examples.

## Checks

| Run | Fails when | Prove the check once |
|---|---|---|
| All pairs, generated from the part list | a pair has no entry, or the game does something else | add a part without a property |
| Random builder for a night, seeded | crash, a value that is not a number, or a count that grows without end | fire that feeds on its own smoke |
| Undo after every random action | state differs from before | skip a spark's side effect |
| Save, load, 10 s of simulation, against the original | visible difference in place or state | leave out the speed of moving parts |
| A creation from **every** released version | it does not load, or parts are missing without a message | rename one part |
| A broken or foreign file: cut off, huge, unknown part, script inside | anything but a clear refusal | remove the size check |
| A creation at the limit | slower than the budget on the weakest PC | raise the limit by half |
| Each prompt by script | it cannot be solved with the unlocked parts | remove one part |

Keep creations from test players as files in the project. They are better test cases than anything
a random builder makes.

## Biggest trap

**Freedom without a first push.** An empty field and forty parts make people leave. The prompts are
not a tutorial to be cut later; they are the door. Show one finished, half-broken creation at the
start and let the player repair or wreck it.

Second: **content from players is a duty.** A shared creation is foreign text, foreign pictures and
foreign data. Before the first public upload:

- Google Play asks for accepted terms, rules, reporting and blocking inside the app, and moderation
  that goes on.
- Steam Workshop keeps an item hidden until its author has accepted the Workshop agreement. The
  game must check this after creating the item and lead the author there; otherwise uploads seem to
  vanish.
- Roblox limits free drawing and writing that others can see to players from 16.

A file people pass on themselves costs you none of this. Start there. Load creations as data, never
as scripts.

Third: numbers that flatter. 18 % of 126 indie games in this group passed $100,000 on Steam
(February 2023 to November 2025, from $4.99), but the median is $3,700.

## Engine

**Godot** for 2D materials and small toys; **Unity** for many 3D bodies and machines.

- **Browser** wins for a falling-sand toy: a link, a typed array, and sharing as a picture or code.
- **Roblox** when friends build together and the reactions stay simple.
- Thousands of reacting cells need a grid of numbers in every engine, not one object per cell.
  Decide that in week one; it cannot be changed later.
