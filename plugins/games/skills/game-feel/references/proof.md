# Proof: the scan, the recording, the checker

Contents: scan, what to record, the fields, short moments, a cutscene, recipes, reading the result.

## Scan

`node scripts/feel-scan.mjs <project>` lists moments without feedback and risky lines, with file
and line. They are leads: read each place before you call it a finding. It follows function names in
English and looks three calls deep. It sees no scenes, animation files or editor settings. "NO
LEADS" does not mean that the game feels good. `CANNOT TELL` names moments that send an event
nobody was found to listen to.

## What to record

`node scripts/feel-check.mjs <log> [more logs]` judges what the running game did, not its code. The
game writes one line per frame; the checker picks the lines with `FEEL {` out of any log, so the
console text of the browser, Studio, Godot or Unity will do. Record in the running game:

1. One normal run: press each button once; the same effect twice within 0.1 s; a press **during** a
   hit stop; ten effects within a second (a test key is fine); then two seconds of nothing.
2. The same with `reducedMotion` on, with `shake` off, with `flashes` off and with
   `hitStop` off. Each run starts with its own header line; all of them may stand in one
   file. A headset game adds a run with `"vr": true`.

Record at the game's normal frame rate. A hole of more than 0.1 s makes the run count as not
checked.

## The fields

Header, the first line of a run:

```text
FEEL {"feel":1,"reducedMotion":false,"shake":true,"flashes":true,"hitStop":true}
```

| Header field | Meaning |
|---|---|
| `reducedMotion`, `shake`, `flashes`, `hitStop`, `vr` | the settings of this run, true or false |
| `without` | effects this game does not have, such as `["fov"]`; they are left out by name |
| `limits` | other answer times per action, such as `{"jump":0.15}` with a longer buffer |
| `auto` | actions that repeat by design while a button is held |
| `settle`, `maxFreeze` | seconds until all is at rest (1.5); longest freeze (0.25) |
| `rest` | another resting value of `speed` or `scale`, which some frame must show; the rest is 0 |

A value of the wrong kind (`"0.25"` in quotes) or an unknown field stops the check as `NOT RUN`. A
looser limit is a decision of the user, not a way to turn a failure into a pass: the checker writes
`with looser limits` beside its verdict and names each one; copy that into the report. The flash
limit cannot be changed.

One line per frame:

```text
FEEL {"t":12.35,"press":["attack"],"fx":["hit"],"speed":0,"shake":2,"scale":1,"fov":0,"flash":1}
```

| Frame field | Meaning |
|---|---|
| `t` | real seconds, not slowed by hit stop |
| `press` | actions whose button went down in this frame |
| `answer` | actions whose first **visible** change shows in this frame |
| `ignored` | actions the game refuses on purpose (cooldown, a jump buffer that ran out) |
| `fx` | effects started in this frame |
| `speed` | speed of the game or of the frozen animation; 1 is normal |
| `shake` | what the shake adds to the camera, one number or one per axis |
| `scale` | squash and stretch of the figure; 1 is normal |
| `fov` | degrees added to the normal field of view |
| `flash` | light of the flash from 0 to 1 |
| `lights` | lamps of the room that flicker, from 0 to 1, as a list; they count as flashes too |
| `paused` | `true` while the pause menu is open |

Read the values **back from the engine** (the camera, the track, the node), not from the variable
that should set them, or the recording only repeats the intention. Write `answer` where the
picture changes, not where the press arrives.

## Moments under half a second

Waiting and then taking a picture misses a hit flash or the start of a swing. Give the test a hook
that stops the game clock at fixed times after the press (such as 0, 0.05, 0.1 and 0.2 s), take one
picture at each, and let it run on. Then check that play **resumes**: speed, animation, sound, input
and camera go on, and the next press is answered. Remove the hook afterwards. A still picture shows
pose and readability; speed comes from the recording.

## A cutscene

A run whose header has `scene` is judged by rules of its own. Record half a second before the scene
until a second after it, and do not touch the camera. One run per way out, one with reduced motion;
each of them must be complete. Judge one scene at a time.

```text
FEEL {"feel":1,"without":["lights"],"scene":{"height":5,"end":{"door":"open"},"aspect":[1.78,0.46]}}
FEEL {"t":3,"cam":[0,8,60],"look":[0,0,-1],"lens":70,"subject":false,"flash":0}
FEEL {"t":3.02,"cut":true,"cam":[9,9,30],"look":[-9,-4,-30],"lens":60,"subject":[0,5,0],"flash":0}
```

| Field of `scene` | Meaning |
|---|---|
| `height` | a figure's height in the game's units (Roblox about 5); limits count in body heights |
| `end` | the wanted end state, names and simple values |
| `aspect` | width by height of each screen to check; 16:9 alone without it |
| `up` | `"z"` where the height is the third number; otherwise `"y"` |
| `exits` | the ways out this scene has, when not all of finished, skipped, died, left, failed |
| `limits` | other values for `speed`, `turn`, `zoom`; looser ones are named in the result |

| Frame field | Meaning |
|---|---|
| `cam`, `look`, `lens` | the camera's place, direction and vertical field of view in degrees |
| `subject` | place of what the shot is about; `false` in frames without one |
| `hidden` | `true` when a ray from the camera to the subject hits something else |
| `cut` | `true` in the first frame after an announced cut, also the one back to the game |
| `flash`, `lights` | as above; a scene without one names it in `without` |
| `ended` | the reason, in the one frame in which the cleanup ran |
| `state` | the end state read back from the game; the last frame needs it |
| `top` | the camera's up direction, only for a look straight up or down |

## Recipes

- **Browser:** `createTrace` in `scripts/feel-trace.mjs`; save the console output as a file.
- **Roblox:** `scripts/FeelTrace.luau`, see `roblox.md`; copy the client's Output window. For a
  scene, `cutscenes-roblox.md` has the recorder.
- **Godot, Unity:** the recorders in `godot.md` and `unity.md`, not yet run.

## Reading the result

| Rule | Broken when |
|---|---|
| `answer` | a press has no visible answer within 0.1 s plus one frame |
| `freeze-input` | a press during hit stop has none after it |
| `press-count` | an action happens more often than it was pressed: a held key or a double jump |
| `freeze-length` | a hit stop, with all hits that made it longer, exceeds 0.25 s |
| `rest` | a value is not back 1.5 s after an effect |
| `flashes` | more than three flashes start within one second |
| `reduced-motion`, `headset` | shake or field of view move |
| `shake-switch`, `flash-switch`, `hit-stop-switch` | the effect shows although its switch is off |

For a cutscene, with starting values of this skill:

| Rule | Broken when |
|---|---|
| `scene-subject` | the subject is outside the picture in more than a tenth of a shot's frames |
| `scene-hidden` | it is covered in more than a tenth of them; left out when not recorded |
| `scene-jumps` | place, direction or field of view jump without `cut`, also on the way back |
| `scene-cuts` | an announced cut shows almost the same picture |
| `scene-speed` | over 12 body heights, 90 degrees of turning or 30 degrees of zoom a second |
| `scene-reduced` | the camera moves within a shot although reduced motion is on |
| `scene-flashes` | over three flashes start in a second, by screen or lamps; left out if denied |
| `scene-end` | the last `state` differs from `end`, or the cleanup ran twice |
| `scene-exits` | never broken, but `NOT RUN` until each way out has its recording |

`NOT RUN` names what the recording lacks. Record that and run again; never report it as passed. The
times start where the game noticed the press: the delay of controller and screen comes on top.
