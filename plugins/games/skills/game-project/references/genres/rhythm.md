# Rhythm

The music gives the time, the player answers. Numbers are judgment unless a source is named.

## Players expect

- A hit that feels right at the sound, on their own headphones and screen.
- Calibration within a minute, and a manual value for both offsets.
- The result of each note at once: early, late, how much.
- Restart in under a second, practice of one part, slower speed.
- Colors, note speed and effects they can change or turn off.

## Loop

- **Seconds:** read, hit, hold the chain.
- **Session:** a song, its result, once more.
- **Week:** the next difficulty, a new song, a friend's score.

## Smallest fun version

One input idea, three songs, two difficulties, calibration, results. If an unknown song with gray
shapes is no fun, neither effects nor licensed music will change it.

## Build order

1. **The clock.** Song time comes from the audio, never from adding up frames. See below.
2. One song with a click on every beat, and notes as plain shapes whose place is **calculated**
   from song time in every frame.
3. Judge with the time stamp of the input event, not the time of the frame that noticed it.
4. Calibration with two separate values: sound offset and picture offset. One value for both is
   wrong on every television.
5. Chart format as text: beat, lane, kind, length; plus tempo changes and a version.
6. Chart editor, or import from a tool people know. Before the fourth song.
7. Results, difficulties, then effects.

**The clock per engine**

- **Godot:** the manual gives two ways. `get_playback_position()` plus
  `AudioServer.get_time_since_last_mix()` minus `AudioServer.get_output_latency()` holds for any
  length but jitters: throw away a value below the last one. The system clock from the start of the
  song is smoother and slowly drifts, good for a few minutes.
- **Browser:** `AudioContext.currentTime` minus the start, and `outputLatency` as a first guess for
  the offset. Available in all current browsers since March 2025; older ones need a fallback.
- **Unity:** start with `AudioSource.PlayScheduled`, read `AudioSettings.dspTime`. It moves in
  blocks, so smooth it between two values.

## Starting values

Known windows, each side of the note, in ms:

| Game and setting | Best | Good | Just counted |
|---|---|---|---|
| osu!, easiest (0) | 80 | 140 | 200 |
| osu!, middle (5) | 50 | 100 | 150 |
| osu!, hardest (10) | 20 | 60 | 100 |
| own start, judgment | 45 | 90 | 130 |

- Notes travel 1 to 1.5 s from appearing to the hit line, adjustable.
- Notes per second: easy 1 to 2, normal 2 to 4, hard 4 to 7.
- Songs of 90 to 150 s. Demo 3 to 5, release 15 to 30, each with two to four difficulties.
- One chart costs 5 to 20 hours with testing. Time the second one.
- At most three flashes per second over large areas, also in the wildest part of a song.

## Checks

Each line: run → fails when → *planted fault that must turn it red*.

- **Every note against the beat grid** → over 5 ms off, unless marked → *shift one note by 20 ms*
- **Song time against the played samples after 5 min** → over 5 ms apart → *add 1/60 s per frame,
  drawing at 30 Hz*
- **Pause, resume, lose focus, change the audio device** → offset changes, or the song runs on →
  *keep the system clock running in the pause*
- **Perfect bot, every chart, at 30, 60, 144, 240 Hz** → any hit over 5 ms off its note → *judge
  with frame time*
- **Bot with a spread of 15, 30 and 60 ms** → the three results do not separate → *widen the best
  window to 120 ms*
- **Bot always 40 ms late, then calibrated** → calibration does not find 40 ± 5 ms → *reverse the
  sign*
- **Hands: same lane faster than 120 ms, more notes than fingers, crossed holds** → found below the
  top difficulty → *stack one note more than allowed*
- **Notes per second over the song, by difficulty** → "normal" is denser than "hard" anywhere →
  *swap two files*

The sign of the offset is the classic fault: with the wrong one, calibration doubles the error. The
bot that is always late finds it at once.

**No script and no agent can judge sync.** Before release a person plays on the real thing: cable,
wireless headphones, television, phone speaker. Wireless delay can exceed every window, so offer
calibration again when the audio device changes.

## Biggest trap

Music rights. "Free" often excludes streams, clips, or a soundtrack for sale. For every song get in
writing: use in the game, trailer, streams and clips by others, all countries, no end date, and
changes such as cutting or slowing. One missing line can take the song out of a finished game.

Second: charts made by software alone. They hit the beat and miss the music. Use them as a draft.

## Engine

**Godot** by default: documented audio clock, light 2D, fast restart.

- **Browser** for a link to share; phones add delay and need a tap before any sound.
- **Unity** for phones in the stores.
- **Unreal** when the music drives a large 3D scene.
