# The first set and own recipes

`make-starter.mjs` reads `style.json` and fills every group it knows, in the style's palette, size,
outline and loudness. Then it measures its own files. The same seed gives the same files with the
same Node version; `--seed 2` varies tiles, textures, sounds and the loop.

| Folder in the style | What it makes |
|---|---|
| `sprites`, `icons`, `items` | coin, heart, key, potion, gem, sword, chest; hero and slime only as pixel art for cells of 16 to 23 px |
| `tiles` with `tiles` and `pixelSize` | grass, stone |
| a group with `joins` | joining tiles: 16 with grass on earth (`corners`) or a way in grass (`edges`), 47 with grass on earth (`blob`) |
| `textures` with `tiles` | painted grass; earth with pebbles for `*_basecolor` |
| `backgrounds`, `effects`, `palette` | hills; glow, ring and spark in white to tint; the palette as one picture |
| `sfx` | pickup, jump, three hits, four steps, click: chip sounds for pixel art, soft ones otherwise |
| `ambience`, `music` | a wind bed of 12 s; eight bars of about 19 s that loop |

`--only coin --only hit` makes single things, `--dry` lists the names. An unknown folder is named as
"no recipe" and makes the run incomplete. Rename a group or draw the thing yourself.

## What it is good for

- **Yes:** a playable prototype from the first hour, a yardstick for later files, interface icons of
  a small game, sounds that get replaced one after another.
- **No:** the face of the game. Every game made with this set starts with the same coin. The figures
  are stand-ins, the earth is a flat photo-like surface without height, the loop has a beat and no
  theme.
- No meshes, no moving figures, no voices, no water, animals or cloth.

Say this to the person in one sentence. Nobody has heard the sounds, you included: the numbers only
say that they start at once, do not clip, and are equally loud.

**License.** The author gives this set free under CC0 1.0, also for games that are sold. `--list`
writes that into each row. Things you draw or calculate from **own** recipes are not part of the
set; change their rows to the real origin.

## Own pixel maps

Write them into `art/recipes.json`, not into the script, and pass `--recipes art/recipes.json`:

```json
{
  "pictures": { "torch": ["..yy..", ".ywwy.", ".yooy.", "..tt..", "..tm..", "..tm.."] },
  "sounds": {
    "laser": [{ "wave": "square", "from": 1400, "to": 300, "seconds": 0.2, "decay": 0.08 }]
  }
}
```

One letter is one pixel, `.` is clear, all rows have one length. The outline comes from the style,
so leave it out and keep one pixel free on each side: 14 letters for a cell of 16. Letters stand for
roles; the nearest palette color takes their place:

| Dark to light | Warm | Cool |
|---|---|---|
| `k` ink, `n` `s` `g` grays, `w` white | `m` `t` `p` browns to skin, `y` gold, `d` `r` reds | `f` `l` `e` greens, `u` `b` blues |

What makes a small thing look intended:

1. One light from the top left: a few pixels of `w`, the base color, its dark partner at the lower
   right (`y` and `p`, `r` and `d`, `l` and `f`, `b` and `u`, `t` and `m`).
2. Two or three tones for each material, in patches. A single pixel of another tone is noise, except
   a glint or an eye.
3. Stairs along a slope change evenly: 1, 1, 2, 2, 3. A jump from 1 to 4 looks like a dent.
4. Mirror a figure only in the outline, and shade one side.
5. Make it, enlarge it eight times, name the thing without its file name, then change it.

## Own sounds

A sound is a list of voices that add up:

| Field | Meaning |
|---|---|
| `wave` | `sine`, `triangle`, `square`, `bell`, or `noise` |
| `from`, `to` | pitch in hertz at the start and the end |
| `cut`, `cutTo` | for `noise`: how bright it begins and ends, in hertz |
| `at`, `seconds` | when the voice starts and how long it lasts |
| `attack`, `decay` | seconds to full strength; seconds in which it falls to a third |
| `level` | strength against the other voices |

Recipes that carry most effects:

- **Good things rise, bad things fall.** Two or three notes up for a reward, one sliding down for a
  loss.
- **A hit is two sounds:** noise that closes from about 5000 to 500 Hz in a tenth of a second, and a
  sine that drops from 190 to 50 Hz under it. Heavier means lower and longer, not louder.
- **A button** is under 60 ms. Anything longer trails behind a fast player.
- **A phone plays little below 200 Hz.** Give a low sound a second voice above it.
- **Variants** differ in pitch by a few percent and in noise; `hit` gets three and `step` four.
