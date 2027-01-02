---
name: game-assets
description: Gives a game's pictures, textures, sounds and music one style and a clean license list. It writes a style sheet (palette with roles, light, outline, sizes, loudness) for pixel 2D, stylized 3D or realistic 3D, makes a first set by script (icons, ground and joining tiles, effects, short sounds, a loop), repairs generated pictures (background, true pixel grid, palette, sheets), and measures every file against limits from approved ones. It builds a page where the person looks and listens, ties each approval to the exact file, and blocks a release while a license, an approval or a country of sale is open. Use it whenever a game needs art or audio, or they do not fit together, such as "my sprites look thrown together", "I need a coin, a grass tile and a jump sound", "clean up this AI sprite", "can I sell a game with these assets" or "write the credits", even when the user does not name the skill. Not for 3D meshes, character motion or frame-by-frame animation, menus, or wiring sounds into the game.
---

# Game assets

A game looks cheap when its parts come from different worlds, and cannot be sold when nobody knows
where a file came from. So style comes first, the license row comes with the file, and a script
measures what a tired eye misses.

## Ground rules

- **You never heard it.** You can read loudness, peaks and seams. Whether a sound is good, heavy or
  annoying is open until the person says so. Write "not heard" in each report.
- **You saw little of it.** At 64 px or less your own look is weak evidence. Enlarge without
  smoothing, let the script measure, and let the person judge.
- **Only the person approves.** You never fill `ok` in the license list, deadline or not, and list
  a file under `approved` only after a yes. A changed file needs a new one. What follows
  `yes:` is the person's reason or the license's sentence; read each out first.
- **No file without its row.** Write down source, author, license and AI use when it arrives. An
  unknown origin is "unknown", and that blocks.
- **Who makes what.** You make tiles, props, effects, icons and sounds from formulas. Main
  character, logo, main theme and store picture come from the person or an artist; yours are
  placeholders.
- **Nothing is fetched or sent on your own.** Ask before you download, install or spend money, with
  the price, each time; a stored key is no yes. Never log into an asset store. A file goes to a
  generator or outside service only when its row says `ai_input_allowed` yes.
- **Originals stay.** Work on copies. Commit or publish nothing unasked.

## Steps

1. **Look at what exists.** Engine, camera, target screen, files, license list, a style document.
   The person's own style wins. Ask at most three questions.
2. **Write the style sheet** with `references/style-sheet.md`: one page for people and
   `art/style.json` for the script. Without a style yet, copy one of `starter/pixel-2d.json`,
   `starter/stylized-3d.json` or `starter/realistic-3d.json` and say that its values are guesses.
   Delete its groups that the game does not need. Without an artist, advise against realistic
   humans.
3. **List before you make.** Pictures: size, number, who makes it. Tiles: scheme and count first
   (`references/pictures.md`). Sounds: trigger, how often per minute, variants, group
   (`references/sounds.md`). Cut the list before you draw.
4. **One of each kind, in the game.** When nothing exists, make the first set:
   `node "${CLAUDE_SKILL_DIR}/scripts/make-starter.mjs" art/style.json --list art/licenses.csv`.
   Look at it enlarged, replace what does not suit, add recipes
   (`references/first-set.md`). Generated or enlarged pictures go through
   `node "${CLAUDE_SKILL_DIR}/scripts/clean-picture.mjs" art/style.json raw.png --as sprites/x.png`
   (`references/repair.md`), frames of a motion through `make-sheet.mjs`
   (`references/tile-sets.md`). Take a screenshot in the engine at real size, in color and in gray.
5. **The person approves these pieces.** Then put them under `approved`, run the check with
   `--measure`, and take the limits from its numbers.
6. **Prove the check.** Put one wrong file in (a color off the palette, a clipped sound), see it
   fail, remove it.
7. **Make the rest in small batches.** Row in the license list, then the file, then
   `node "${CLAUDE_SKILL_DIR}/scripts/asset-check.mjs" art/style.json`. Fix the file; only
   the person loosens limits. When palette, light, outline or sizes change, raise `version`.
8. **Show it.** Write one `question` per group into the style file, then run `node
   "${CLAUDE_SKILL_DIR}/scripts/overview.mjs" art/style.json --out overview.html`. It shows new
   files beside approved ones, tiles as a map, and plays sounds at equal loudness. The person sends
   back the answers and writes `ok`; then seal it (`references/approval-and-regions.md`).
9. **Before a release** read `references/licenses.md`, for AI files
   `references/generators.md`, ask where the game is sold, and run
   `node "${CLAUDE_SKILL_DIR}/scripts/license-check.mjs" art/licenses.csv --files art/export
   --style art/style.json --sold-in "<countries>"`. Name every folder that ships, fonts too.
   If nothing blocks, `--credits <file>` and `--ai-notice <file>` draft both texts.

A small request gets a small answer. "A coin, a tile and a jump sound" needs a starter style and
step 4 with `--only coin`. "Do these ten sprites match?" needs steps 1 and 2 in short, the check and
the overview.

## Reading the results

- Exit 0 passed, 1 findings, 2 not run or incomplete. An OGG or JPG makes the run incomplete unless
  `--ffmpeg ffmpeg` names an installed one; or check the WAV and name the OGG under `skip`.
- A finding on an approved file usually means a wrong limit: ask.
- Passing does not prove one style. A game screenshot and the person decide.

## When old and new do not fit

In order of effect: one light and one shared shader; colors mapped to the palette by script; equal
pixel or texel density; edges; detail; last, one color grade. If half must change, start anew.

## Check your own result

Run both checks again after the last change. Then compare: every item is there or named as missing;
no limit changed since the approval without a word; no `ok` came from you; placeholders are named.
Say what you could not check: formats, sounds, pictures nobody looked at, license texts not opened.

## Report

In the user's language:

```text
Style:      <one sentence>, sheet: <path>, limits from: <n approved files | starter, still guesses>
Files:      <n new>, <n passed>, <n failed: name and reason>, <n not measured>
Planted:    <the wrong file, and that the check caught it | not done>
Seen:       <by Claude: what, how enlarged | no>; by you: not yet
Heard:      not heard by Claude; by you: not yet
Licenses:   <free | blocked by: files and reasons>; AI-made: <n files, tools>
Placeholders: <which must be replaced before a release, by whom>
Next:       <open overview.html and answer n questions>
```

## Example

"I put some sounds and sprites together for my dungeon game, can we release tonight? They sound
great, right?"

❌ "The assets sound fantastic!" The missing license rows get "CC0" and `ok` yes, and the game
goes out.

✅ "Blocked. `lever.wav` has no row, and `cave_loop.wav` says CC BY-NC, which forbids selling.
Where is the lever from? By measurement `cave_loop.wav` clicks at its loop. I have not heard them,
so whether they sound great is your call: the page has one question for each."
