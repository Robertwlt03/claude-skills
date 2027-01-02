# Drawn animation, picture by picture

Contents: before the first picture · a blow · loops · one canvas, one foot line · the check ·
into the engine · what it cannot see.

Numbers marked * are one artist's or studio's practice; the others are my starting values.

## Before the first picture

1. **Count first:** clips × pictures × directions × minutes. Finish one picture and time it. If the
   sum is too large, make the figure smaller; height saves more than dropped pictures.
2. **Fix four things in writing:** canvas size, ground line (the row the feet stand on), pivot on
   that line, directions.
3. **Rough pictures go into the game first,** with hit box and times. Clean lines come when the move
   feels right: retiming is free, redrawing is not.
4. Mirrored directions fail once the weapon must stay in one hand or clothing is uneven.

Main figures come from a person or a bought set. If you draw, view the enlarged strip each time.

## A blow

- **Picture 1 answers the button.** It already differs from idle. A player's wind-up is one picture;
  an enemy's may be long, because there it is the warning.
- **Weight is in the ends, not in the middle.** The fast pictures keep their time; the wind-up and
  the picture held after the strike get longer. Six pictures, in milliseconds*:

  | | times | contact in picture 4 (my choice) | total |
  |---|---|---|---|
  | sword | 100, 50, 50, 50, 100, 50 | after 200 | 400 |
  | spear | 200, 50, 50, 50, 150, 50 | after 300 | 550 |
  | hammer | 250, 50, 50, 50, 300, 100 | after 350 | 800 |

- **Extra pictures go before or after a key pose, never halfway between two**\*: that makes a blow
  soft. First try fewer pictures and longer holds.
- **Smears only on the strike**\*, not on wind-up or return.
- **Control comes back at a picture, not at the end.** From there a new input may break in; the rest
  plays only for a player who does nothing. Open the lock also when the clip is broken off, or the
  figure stays dead after a hit.
- A longer wind-up delays the hit: say both contact times.

## Loops

- The last picture is not the first one again, unlike the last key of a 3D loop: it would be shown
  twice, and the walk limps.
- 8 to 12 pictures a second* suit pixel figures. Fewer need longer times.
- Rate of a walk = ground speed ÷ the speed that fits the drawn feet.
- A slow frame can skip the picture that starts a footstep or a hit: handle that.

## One canvas, one foot line

- One canvas in all clips of a figure, with room for the widest swing.
- The feet may leave the ground line by 1 pixel* at most, except in the air. A twitch is often one
  shifted picture: measure before you redraw.
- Put the pivot on a whole pixel of the ground line. Centered on an odd width it lies between
  two and can jitter.
- **Trimming** moves the figure unless the importer reads the offsets (`spriteSourceSize`). When
  unsure, export without it.

## The check

`S` as in the main file.

```
node S/sprite-check.mjs hero.json --clips idle,walk,attack --loops idle,walk \
    --planted idle,attack --hit attack=4 --control attack=6
node S/sprite-check.mjs frames/ --fps 10 --ms attack=250,50,50,50,300,100
node S/sprite-check.mjs hero.png --grid 48x48 --tags idle=1-4 --tags attack=5-10 --fps 10
```

It reads `<clip>_<number>.png` in a folder, Aseprite's data file, or a plain sheet. Pictures count
from 1, in many engines from 0.

| Check | Finds | Change |
|---|---|---|
| canvas, trim | other sizes, cut borders | export again on one canvas |
| numbers, empty, moves | a picture lost, blank or doubled; a clip that stands still | the export |
| foot-line | the lowest row moves over 1 pixel | shift that picture |
| planted | the feet wander sideways | shift; leave a stepping attack out |
| loop | last picture = first; a seam twice as large as any step | drop it; a picture more |
| times | none, or under one refresh at 60 Hz | set them |
| answer, hit, control | picture 1 equals idle's; numbers out of range | drawing; numbers |

A weapon that swings below the feet moves the lowest row: look, then `--allow foot-line` with the
reason. Missing times end as NOT RUN.

Aseprite's command, from the documentation, not yet run on Windows:

```
aseprite -b hero.aseprite --list-tags --filename-format "{frame}" --sheet hero.png \
    --data hero.json --format json-array
```

## Into the engine

- **Phaser** (source of 4.3.0): `createFromAseprite` takes over tags and times, but only finds
  pictures named `0`, `1`, `2`. Pass another `frameRate` to `play`, and all get equal time. To move
  one picture 3 pixels down without drawing: take 3 empty rows off the bottom of its `frame`, set
  `spriteSourceSize` to that size with `y` 3, and `trimmed` to true, or the offset is ignored.
- **Godot:** in `SpriteFrames` the duration of a picture is relative. Seconds = duration ÷ (FPS ×
  speed). At 10 FPS, 250 ms is 2.5.
- **Unity:** each sprite stands until the next key; give the last one a second key, or it lasts one
  sample. Max Size in the import settings shrinks a wide sheet: compare the texture's size.
- Take the contact from the picture, not from a timer.

## What it cannot see

Whether the figure reads or the arc is right. Look in the game; let somebody else judge.
