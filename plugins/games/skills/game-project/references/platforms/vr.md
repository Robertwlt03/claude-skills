# VR as a layer on top of the engine

VR is no engine of its own. Work with the engine's files and add this one. Read on 2026-12-30 and
2027-01-01; nothing here was tried on a headset by this skill.

## Decide first

- **Build VR only if the idea needs hands, height or presence.** Movement, menus and scale differ
  from the ground up, so "VR later" is a second game. Decide before the first prototype.
- The market is small, and a headset and testers are needed. Unity has the most tools for agents;
  Godot works through OpenXR.
- For Quest, Meta publishes its own [agent skills](https://github.com/meta-quest/agentic-tools)
  (Apache-2.0, 56 on 1 January 2027) for building, testing and the store. Suggest them; the person
  decides about installing.

## Comfort rules, before content

1. **The camera never moves without the player's input.** No cutscene camera, no head bob, no roll,
   no shake. Show a hit with light, sound or the thing that was hit.
2. Steady horizon. No sudden stop at a wall: fade or slow down first.
3. Offer teleport **and** stick movement, both reachable before the first step. Default by genre:
   in a 2026 study with 45 people, teleport was first choice of 64 % in an exploration game,
   walking by stick of 58 % in an action game, and teleport caused less nausea. Nine people had
   already left because they felt sick, so real players tolerate less.
4. Snap turn of 30 or 45 degrees as the default, smooth turning as an option.
5. Stick movement at constant speed without acceleration, with an edge vignette that can be
   changed.
6. Playable seated, with either hand, by short and tall people. Dropped things come back into
   reach.
7. Teleport costs orientation: give landmarks and a sound from the new direction.
8. Natural stops and a save for a break after 30 minutes. Leaving never costs progress.

Any effect library from a flat game gets a VR switch that turns off shake, zoom, hit stop of the
camera and motion blur.

## Budget

| | Value |
|---|---|
| Quest store, minimum | 60 rendered frames a second, display at 72 Hz or more |
| With Application SpaceWarp | half the display rate allowed |
| Aim | 90 Hz; a steady 72 beats an unsteady 90 |
| Steam Frame Verified, VR | 72 frames at 1728 x 1728 |
| Quest 3, 3S draw calls | 200 to 300 with a busy simulation, 400 to 600 medium |
| Quest 3, 3S triangles | 1.3 to 1.8 million |
| Quest 2, Pro | 80 to 200 draw calls busy, 0.75 to 1 million triangles |

- Draw calls and triangles are Meta's ranges of October 2024.
- Older articles name 90 for Steam Frame; the rule was lowered. Open the page before release.
- Transparent layers and full-screen effects fail first.
- Measure on the device, one change at a time, after some minutes of play, because heat lowers the
  speed.

## Order of work

1. One room, one hand action, one thing to do with it. Gray shapes at true size.
2. On the headset the same day. Scale and reach are wrong in every first version.
3. Movement and comfort menu, before the second room.
4. Frame rate in the worst planned scene, before art.
5. People who do not play games. Only then content.

Treat grabbing as a value from 0 to 1 with a threshold per object, let a near miss catch, and
answer with sound where vibration is missing. When tracking drops out, keep the last hand position
for a moment instead of letting go.

## Proof without a headset

- **Meta XR Simulator with Meta XR Operator (Unity):** the agent sets head and hands, presses
  controls and takes pictures in Play mode. It is experimental: list its tools first. Some tools
  behave differently on the device.
- **Record and replay in the simulator:** a good regression test, with one trap. **A replay that
  ended is no pass.** It gives no verdict. Your script sets a time limit, checks the exit code,
  searches the log for errors, and reads a result line that the game prints itself.
- Remove the `session_capture` block from `persistent_data.json` afterwards, or every later start
  replays the recording.
- Plant one fault, such as a door that no longer opens, and see the replay check fail.

Script these for every build:

- [ ] both ways to move and to turn work; comfort choices survive a restart
- [ ] headset off and on pauses and returns; recenter works
- [ ] one controller off gives a message, not a stuck game
- [ ] the rig moves only with input: compare its position in every frame of a run without input
- [ ] no shake with the VR switch on

## Only people on a device can judge

Nausea, scale, reach, readability, weight of things, heat, battery. At least five people before a
release (a judgment), some of them not gamers: one puzzle game found its controls too hard only
when relatives tried it. Note time to the first success, and ask "how do you feel?" before, after
and ten minutes later. Stop at the first sign of sickness.

In the report, "tested in the simulator" and "tested on a headset by n people" are two lines.
Without the second the verdict on comfort is "not judged", never "comfortable".
