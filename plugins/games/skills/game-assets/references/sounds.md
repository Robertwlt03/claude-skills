# Sounds and music

## The list comes first

`art/sounds.csv`, one row per event of the game, before any file exists:

`event, what the player must learn from it, per_minute, loop, variants, group, place, seen_too,
state`

- **Events from the code**, not from imagination: search for hits, pickups, buttons, state changes.
  Then list what is silent today.
- **`per_minute` decides the work.** The sound heard most is the shortest, plainest and most revised
  one. From about ten times a minute it needs four variants or more.
- **Name the three sounds that may be big.** If everything is rich, nothing stands out.
- **`seen_too`**: what is shown at the same moment. A game must be playable without sound, and sound
  alone may never carry a warning.
- **`group`** is one volume control: music, speech, important effects, ambience, and, if they exist,
  narration and voice chat. A sound without a control is a fault.

Ask first where the listener sits. In a tilted or side view a listener at the camera makes
everything equally flat; between camera and figure is the usual repair.

## From nothing to a file

1. A rough sound for every event, in the game, the same day. Only there you learn whether it must be
   longer, loop or follow a speed.
2. Revise in the order of `per_minute`.
3. Variation by splitting: five heels and five toes are 25 steps. Then small changes of pitch and
   volume in the engine. In Godot's `AudioStreamRandomizer` direct repeats are avoided by default,
   but pitch and volume variation are off until you set them.

**By formula or recorded?** In one study 18 professionals found recordings more believable overall.
Synthesis held up best for lasers, hits, air and rockets, and worst for liquids, sizzling and drops.
So: interface, energy, wind, hum and retro by formula; water, food, cloth, animals and bodies from a
recording. A phone in a quiet room is enough for steps, wood and cloth. Record five variants and ten
seconds of the empty room.

**As an agent** start with the sounds of `make-starter.mjs` and add own ones as recipes
(`first-set.md`), so that every sound is numbers and a seed. In a script of your own start and end
at zero with a ramp of 2 to 5 ms, mono, 48 kHz, 16 bit, peak below -1 dBTP. ZzFX (MIT) describes an
effect in one line of numbers. A square wave has flat tops on purpose; the check then adds a note,
not a finding.

## Loudness

| Where | Whole game, LUFS integrated |
|---|---|
| Console | -24, plus or minus 2, peak at most -1 dBTP (recommendation of 2015) |
| Phone, handheld | -16, plus or minus 2, in the same paper |
| PC, browser | no binding value found; -24 to -18 is judgment |

These hold for the **running game**, measured over at least half an hour of play, not for single
files. A file limit only makes files equal among themselves. Report the two separately, and write
"whole game not measured" when nobody recorded a session.

- Short effects have no useful integrated value. Compare their loudest 400 ms.
- A file of 100 ms reads quieter than one of 400 ms at the same level. Compare like with like.
- A mono file measured alone reads 3 LU lower than it does when both speakers play it.
- Set speech first, then player actions, warnings, impacts, ambience, and music last. Cut bass from
  interface and small sounds before you turn anything up.

Measuring a recorded session or an OGG needs ffmpeg (the first line ran on a Mac and agreed with
this skill's script on one test sound; both lines are not yet run on Windows):

```sh
ffmpeg -hide_banner -nostats -i session.wav -af ebur128=peak=true:framelog=quiet -f null -
ffmpeg -i theme.ogg theme.wav
```

## Loops and music

- Export loops from the exact first to the exact last sample of the bar, with the reverb tail of the
  end laid over the beginning. MP3 adds silence at both ends, so a loop needs WAV or OGG.
- An ambience bed holds nothing you can point at. Birds, dogs and doors are single sounds at random
  times; in the bed they give the loop away.
- Compare the length of a piece with the time players spend there. Two rounds are fine; from the
  third on something changes: silence, a version without the melody, another start. One composer's
  experience, not a measurement.
- Layers need equal length, tempo and start. Plan the way **back** to calm, and test a fight that
  starts and ends every two seconds.

## Uploading to Roblox

From Roblox's own page, read on 2027-01-02; look again before a large batch.

- One track as MP3, OGG, WAV or FLAC, **under 20 MB and under 7 minutes**, at most 48 kHz; mono,
  stereo, 3.0 or 5.1. 100 uploads in 30 days, 2,000 with a verified ID.
- **An uploaded sound is not free for every game.** In a published game of the same owner it
  works; for a group's or somebody else's game, the sound's owner has to give permission. That
  cannot be taken back, so the person does it.
- Test right after the upload, in the game that will use it. Without permission it stays silent and
  the Output window shows a message.
- Only the person uploads, and only what they have the rights to.

## Listening

Only the person can do this. Give at most seven sounds at a time, one question each: "Which of the
three hits is the heaviest?" works, "Do you like it?" does not. The overview page plays them at
equal loudness, because the louder one always seems better. Ask for laptop speakers and headphones.
Then once more in the game, after ten minutes of play: sounds that tire do it there.
