# Clips in Roblox

Contents: from file to asset · playing · it does not play · grip · upper body · the new joints ·
what the engine does between keys.

## From file to asset

1. Bring both into Studio: `ClipBuilder.luau` as a ModuleScript, the JSON as the `Value` of a
   StringValue in ServerStorage. Paste them, or let Rojo sync them (a `.txt` file becomes a
   StringValue). In the command bar, decode the JSON and call `ClipBuilder.build(clip, rig)`, as the
   header shows. It needs a rig with the clip's part names. Delete the StringValue afterwards.
2. `ClipBuilder.preview(sequence)` returns an ID that works only in this Studio session. Look at it
   on a character before anything is uploaded.
3. Uploading is the user's step: right-click the sequence, Save to Roblox. The clip must belong to
   the owner of the experience (the user or the group), or be shared with it in the Creator
   Dashboard under the asset's permissions. A clip of somebody else does not play.
4. The ID goes into one table, next to priority and speed.

## Playing

`S/ClipPlayer.luau` does this:

- Load each clip once per character. Every `LoadAnimation` makes a new track, and one per click
  piles up. Since 2026 developers report the warning "AnimationTrack limit of 64 tracks exceeded,
  new animations will not be played" and characters that then stop moving. One reply says that the
  64 count tracks playing at the same time; others name 256. All of it is from the DevForum. The
  documentation gives no number, so do not plan with one.
- On the player's own character play on that client; the engine shows it to everyone. NPC clips load
  and play on the server. The Animator must be made by the server and be in the Workspace.
- Clear up when the character goes: `moves:destroy()` on `Humanoid.Died` (with a
  death clip: when the body goes, or it stops that clip too), and on `Destroying` of the
  script for a respawn without a death. A script in StarterCharacterScripts starts anew each time.
- Set `Priority` and `Looped` in code. Priority, from high to low: Action4, Action3, Action2,
  Action, Movement, Idle, Core. It counts per joint, so an attack takes the arms and leaves the legs
  to the run if the attack does not key them.
- Hit windows come from markers, and close through `Stopped` as well: a clip that is broken off
  never reaches its second marker. `Stopped` fires when it stops, `Ended` after the fade.
- Lock the input when an attack starts and open the lock at the marker `ControlBack`
  (`moves:onMarker`) and on the track's `Stopped`: a broken-off clip never reaches the marker, and
  the character would stay locked.
- A client's hitbox is a wish. The server checks distance, timing and cooldown before it counts.
- `Length` is 0 until the clip has loaded. Never time a hit with it right after loading.
- The first play waits for the download: `ContentProvider:PreloadAsync` with the Animation objects.
- **Several characters in one scene:** load every track, wait until each `Length` is above 0, then
  call `Play` for all in the same frame. Markers may start sound and light; what counts (damage, a
  door, the end of the scene) hangs on the scene's own clock, because a marker can be missed.

**Replacing a default animation** (walk, idle) means a new ID in the character's `Animate` script.
It waits for a last keyframe named `End` to start an idle over; `ClipBuilder` names it so. By one
author's reading, the script plays walk and run at rates of its own, so measure the feet again.

## It does not play, or looks wrong

| You see | Look at |
|---|---|
| Nothing moves, no error | owner of the asset; part names of the rig; R6 clip on R15 or the reverse |
| "Failed to load" | upload rights, moderation, wrong ID (a model's ID instead of the animation's) |
| Plays once, then stays in the last pose | the old track still plays with weight; stop it |
| Attack is invisible while walking | priority Core or Movement; set Action |
| Nothing new plays after minutes of fighting | tracks loaded or left playing on every click; see the limit above |
| Legs freeze during an attack | the attack keys the legs; play an upper-body copy |
| Walks on after stopping | loop never stopped; the default Animate script plays as well |
| Right arm sticks out | the default `toolnone` clip holds it; your idle must key that arm at a higher priority |
| Character faces backward | the source looked to +Z; see the 180-degree test in `recorded-clips.md` |
| Only you see it | track played on a script-made local Animator, or an NPC clip on the client |
| Far enemies stutter | `PreferLodEnabled` lowers their rate; turn it off for a boss |

## Grip

The clip stores the grip it was solved for in `weapon`. Set the matching `Tool.Grip` when the clip
starts and put the old one back in the same `Stopped` handler that closes the hit window.

## Upper body while walking

`ClipBuilder.upperBody(clip)` drops legs and hips; on R6 the whole Torso, because it carries the
legs. For another body name the parts to drop, as its header shows. Play it alone when the character
moves, the full clip when it stands. Playing both fires every marker twice. A cut without hips loses
weight, so give the chest more turn in a copy meant for walking.

## The new joints

From **February 18, 2027** every R15 avatar uses `AnimationConstraint` instead of `Motor6D`, with no
way to opt out. R6 and rigs saved in the place keep theirs.

- Clips go by part names and keep working. Nothing needs a new export.
- Code breaks: `IsA("Motor6D")` finds no joints, and writing `C0`, `C1`, `Part0` or `Part1` is an
  error (reading works). Search the project for these.
- Turning a joint by code: `joint.Transform = offset * joint.Transform` in `PreSimulation` on the
  client, not while `Animator.EvaluationThrottled` is true.
- With `Workspace.UseFixedSimulation` on, a developer reports that this has no effect; I found no
  answer from Roblox (January 2, 2027). The class page names `PreSimulation`, the announcement of
  December 2026 `RunService:BindToSimulation()`. Turn one joint by 45 degrees and look.
- Never move the `RigAttachment`s. Aim with `IKControl`. To end it, fade `Weight` to 0, then set
  `Enabled` to false: at weight 0, `SmoothTime` and the pole can still change the pose (documented).
- A limp body, a knock-down, a stumble: `ragdoll.md`.
- Test with a fresh avatar and with an R6 rig.

## Between keys

- Bake evenly spaced keys with Linear easing, as these scripts do. By one author's measurement the
  engine then blends straight between two rotations; with uneven keys or other easing it takes
  another path, and a wide turn drifts off the solved pose.
- `Cubic` easing is the old, reversed one. If you need it, take `CubicV2`.
- A loop needs its first pose again as its last key, or it jumps.
- Marker names must match the code letter by letter. They sit on keyframes, not between them.
- `CurveAnimation` is left out here: I could not test it.
