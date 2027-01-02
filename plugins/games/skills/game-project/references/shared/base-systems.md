# Base systems: what every game needs before content grows

Contents: [Order](#order) · [Saves](#saves) · [Settings](#settings) · [Input](#input) ·
[Text](#text) · [Sound](#sound) · [Crash reports](#crash-reports) · [Proof](#proof)

Build these while there is one level. Limits without a source are judgment.

## Order

One version number (title screen, save, log and crash report read it), named input, text keys,
saves, settings, sound, log, crash report. Chance comes from a stored seed, with separate streams
for map, loot and looks.

## Saves

```json
{ "version": 3, "game": "1.4.0", "savedAt": "2027-01-10T19:02:11Z", "data": { } }
```

- **"Failed" is not "empty".** Otherwise loading fails, the game starts fresh, and the next autosave
  overwrites everything. Of no file, loaded and unreadable, only the first starts a new game.
  Unreadable tries the backup, then asks, and keeps the broken file.
- **A version newer than the game knows** (second machine, rolled back update): open nothing, write
  nothing, say "update the game".
- **Steps, not jumps:** 1→2, 2→3, each with its own test. Keep unknown fields.
- **Write to a new file in the same folder, flush, read it back, swap, keep the last good one as
  backup.** Some rename calls refuse an existing target; test the second save too.
- **Never two saves at once,** and none while loading.
- Store ids and meaning ("door 4 open"), never list positions, translated names or engine hashes.
- Loading must not repeat rewards: load twice, compare coins.
- **Released saves are test files.** Before each release, play the released build, copy its real
  save to `tests/saves/<version>/`, and load all of them in every test run. A file written by
  today's code under an old number proves nothing.
- Cloud: split often and rarely changed state into small files, one path per account, and keep
  graphics settings out (Steam's own advice). When two machines disagree, show time and progress of
  both and ask.

## Settings

Volume groups, window mode, resolution, frame limit, keys, text size, shake, flashes, language. They
live in their own file: a broken save must not take the volume along, or the reverse. Apply them
before the first picture and sound. Read each value back **in the engine** after a restart; many
sliders only store their number.

## Input

- Code asks for actions ("jump"), never keys. The symbol on screen comes from the device used last.
- A key held from the previous screen must not trigger on the new one. Wait for its release, and
  filter the system's key repeat. One developer found this fault on 5 of 5 screens.
- Lost focus or an unplugged controller releases all keys and pauses.
- Rebinding needs a reset that works without the rebound key.

## Text

Every visible word has a key from the first menu on, also with one language. Leave a third more room
for German. Test with a fake language that lengthens each text and adds accents: what stays plain is
hard-coded, what is cut off needs room, what shows a box lacks a letter in the font.

## Sound

One place plays every sound. Callers only name it ("coin"):

| Rule | Start value |
|---|---|
| voices at once for one sound | 4, the quietest gives way |
| gap between two equal sounds | 50 ms |
| variants of a frequent sound | 4, never the same twice in a row |
| total | the two nearest threats in full, the rest lower |

Each sound belongs to a group with its own control. Xbox guideline 105 names six: music, voice,
active effects, ambience, narration, voice chat; and a mono switch. What matters is also visible.
Check: a hundred coins in one second do not crackle, and the game can be finished at volume zero.

## Crash reports

- **Always:** a local log with version, system, scene and the last 50 events, and a button "open log
  folder".
- **Sending needs a yes.** Off at first start. Ask after a crash and show what is sent. "No" is as
  easy as "yes" and stays no. Germany asks for consent to read or store data on a device unless
  strictly necessary (§ 25 TDDDG). Nothing official was found on crash reports in games: this is the
  cautious reading, not legal advice.
- No account name, e-mail, computer name or path with the user folder in it. Clean the text on the
  device, not on the server.
- One report per fault and session; the frame loop otherwise sends thousands.
- **One switch turns off every online part.** With it the game starts, plays and saves.
- Engine and plugins may send data of their own. List their switches.
- Keep the symbols of every released build.
- Usage numbers are a second, separate question to the player.

## Proof

See each test fail once on a planted fault:

1. Save, quit the process, start, load: same state.
2. Process killed during a save: the old state loads.
3. Save cut in half: backup used, broken file kept, nothing overwritten.
4. Save with version 99: not touched.
5. Every released save loads and can be played on.
6. Each setting survives a restart and is read from the engine.
7. Every action works on every device; a held key passes no screen.
8. With "no", a network log shows no request at all.
9. A planted error is in the local log, with version and without the user name.
