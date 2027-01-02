---
name: level-design
description: Plans, builds and checks a level, map or room in gray shapes before any decoration, for Roblox, Godot, Unity, Unreal and browser games. It plans in a short text first, reads speed, jump and gravity from the project, calculates or measures what the character can jump, checks the plan with a script (impossible, tight or trivial gaps, doors too narrow for body or camera, empty stretches, hidden landmarks, keys behind their own lock, walls players get over), draws it as a picture, builds it without overwriting handwork, measures the built level again and walks the route with real key presses. Use it whenever a level, map, arena, obby, hub, dungeon or room is planned, built, fixed or judged, such as "build me an obby with ten stages", "nobody can make the jump in stage 3", "players get onto the roof" or "my map feels empty and players get lost", even when the user does not name the skill. Not for how a jump feels, not for modeling single props or characters, and not for final art and lighting.
---

# Level design

A level that looks finished can still have a jump nobody makes, a door the camera gets stuck in, or
a key behind its own lock. Numbers show that before and after building. So plan in numbers, build in
gray, measure what was built, and only then let decoration in.

## Ground rules

- **Read the movement, never guess it.** Size, speed, jump and gravity come from the project. What
  you cannot read comes from the engine's defaults, and you say which values those are.
  In Roblox, read the jump mode too: jump power 50 lifts 6.4 studs, the jump height setting 7.2.
- **Words, numbers, gray, decoration**, in that order. In gray: route and goal first, then landmarks
  and the view from the spawn, then encounters. Decoration never changes collisions.
- **Handwork is untouchable.** Build into your own folder, tag what you make, look before you
  replace, and never delete or move something the user made. If it stands in the way, say so and
  ask. The build script notices edits only in the properties it watches (`references/roblox.md`),
  so ask before you replace a chunk somebody has worked in.
- **A path counts only if it ends at the goal.** Engines report paths that stop halfway as success.
- **"Possible" is not "fun".** Scripts and bots prove that a level can be done. Say that people
  still have to play it.
- **Nothing leaves the project.** Do not publish, upload, commit or push unless the user asks. Ask
  before you install software or spend money.

## Steps

1. **Read the project**: engine, movement values and every script, upgrade or item that changes
   them, camera, the existing level and its naming. `references/sizes.md` says where the values
   stand per engine. Read the row for the genre in `references/genres.md`.
2. **Write the plan in words** before any position: goals, elements, beats, questions, sequence
   (`references/genres.md`). Each obstacle is met before its solution. Ask only when the answer
   changes the layout. For a repair of a single spot, one sentence is enough.
3. **Start the level file**: `node "${CLAUDE_SKILL_DIR}/scripts/starter.mjs" <engine> <level.json>
   speed=… jumpSpeed=… gravity=…` writes a small one that works. `reach.mjs table <level.json>`
   prints the jump table; choose the gaps from it. If the game runs here, measure the jump
   (`references/proof.md`): the measured one counts.
4. **Write the level file** (format in `references/sizes.md`) and run
   `node "${CLAUDE_SKILL_DIR}/scripts/reach.mjs" check <level.json>` until no finding is open.
   A finding you mean stays with its reason under `accept`. For an existing level, write the file
   from the built positions, not from memory. A floor that takes long to cross is an open area: list
   what is worth walking to under `places`, and a landmark under `views`. Doors need the `camera`
   values. Places nobody may enter get `offLimits`, tried with the `strongest` character; beats get
   `intensity` (`references/level-extras.md`). Rework the plan, not the character: changing the jump
   for one gap changes every other gap. Then draw it for the person with
   `node "${CLAUDE_SKILL_DIR}/scripts/plan.mjs" <level.json> --out <plan.svg>`.
5. **Build in gray.** Roblox: `GrayboxKit.luau` and `GrayboxBuild.luau`, one chunk per room, dry
   run first (`references/roblox.md`, also for trigger zones). Godot, Unity, Unreal: the builders in
   `scripts/engines/`, not yet run in an engine, so try them on two boxes first
   (`references/engines.md`). If the project
   already has a way of building, use it.
6. **Measure what was built.** Roblox: `GrayboxCheck.luau`. Elsewhere, read the scene back into
   `built.json` and run the check with `--built built.json`. Pieces it lists as not measured are
   open points. Then look from the spawn's camera: can you see where to go?
7. **Prove the route**: a full path from spawn to goal, then a bot with the real controls, at
   0.03, 0.1 and 0.2 seconds of delay. Roblox: `Walker.luau`; others: `references/proof.md`. In an
   open area also the grid walk described there. Close one door on purpose and make sure the check
   fails, then open it again.
8. **Dress it only after that**, when the user wants it: no collisions, collision print before and
   after identical, budget measured from the spawn and the busiest place
   (`references/roblox.md`).
9. **Check your own result**: every number in the report comes from a run, every changed file or
   chunk is listed, and everything you could not run here (Studio, a playtest, a phone) is named
   with the exact call the user can run.

A small request gets a small answer. For "is this jump possible?", do steps 1 and 3 and answer
with the gap, the reach and the share. For one broken jump, change that spot and check the whole
route again; report other broken spots and change them only when asked. For "players get in there",
enter that place, the walls and everything to climb on, and close the route the check names.

## Report

In the user's language:

```text
Movement: speed, jump height, gravity, where each was read; calculated or measured; defaults marked
Route: places in order, seconds, jumps; tightest jump with its share of the reach
Changed: chunks or files; what was kept because a person had edited it
Picture: path of the plan, if drawn
Checked: plan, built level, path, bot, each with its result, or "not run" and why
Accepted: findings left on purpose, with the reason
Open: what only people can judge, and the calls the user still has to run
```

State the level as "planned", "built and measured" or "walked by a bot", whichever is true.

## Example

"Nobody can make the jump in stage 3."

❌ Set `JumpPower` to 60, tell the user it works now. Every other gap of the obby is now easy, the
walls can be jumped over, and the number was a guess.

✅ Read the values: walk 16, jump mode power, 50. Reach on the level is 8.2 studs. The gap is
7.9 and the landing 2.5 higher, where only 7.3 can be reached, so the jump is impossible. Move the
platform to a gap of 5, which is 69 % of the reach, run the whole route again, and report: plan
checked, 0 findings; not walked in Studio, here is the call.
