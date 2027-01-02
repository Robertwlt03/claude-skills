# Clips in Unity, Unreal, Godot and the browser

Contents: the order · the file before the engine · how the figure moves · what each engine changes ·
the engine's own pose · the same checks on what it shows · another skeleton · the root bone ·
control back.

Nothing here ran in an engine on my side: names come from the documentation read in December 2026.
Read the installed version first, and look up what does not fit.

## The order

1. Check the file (below). 2. Import. 3. List clips, lengths and loops as the engine sees them.
4. Compare its poses with the file. 5. Look at it in the game, from the game's camera, walking.
Stop at the first step that fails; a fault in the file is never repaired in the engine.

## The file before the engine

```
node S/glb-check.mjs hero.glb --clips Idle,Run,Cut --loops Idle,Run --length Cut=1.33 \
    --feet LeftFoot,RightFoot --speed Run=4.5
```

It finds more than one root bone, scaled bones, missing, doubled and renamed clips (`Cut.001`: an
old motion is still in the file), clips in which nothing moves, a late first key, open loops, a root
that wanders off, and prints the ground speed the feet fit. That number is what the rate divides by.
It has no `--allow`: name a fault you accept in the report. It does not see the direction of
walking. Files are checked before they are compressed. FBX it cannot read: export a GLB from the
same scene and check that.

`blender_clip.py write` exports a stand-in of boxes, with R15 part names, one unit per stud: about 5
units tall. An engine that counts in meters needs it scaled, and its speeds with it. Your character
gets the motion by retargeting.

## How the figure moves

The same command looks at every clip 120 times a second, whoever made it:

- **jumps:** a bone that turns by 28 degrees or more in a frame (1/30 s) while its neighbors in time
  do not, or that jumps out and back by 15;
- **knees and elbows:** bent the wrong way, by more than 150 degrees, or sideways;
- **feet:** a foot that slides while it stands, by more than 1.5 % of the figure's size, or sinks.

Name the clips that repeat in `--loops`. One that runs through its seam in full motion is taken as a
loop by itself, and the output says so; `--once Cut` stops that. When the floor seems to run under a
clip that nobody named, its feet are NOT RUN: half a step at the cut looks like a slide.

`--strike Cut=0.43` names a contact, around which trunk and arms may whip. `--blend Walk,Run`
compares the landings of loops that fade into each other. These limits are starting values of mine.

The last two need to know which bone is what. R15, Mixamo and Unreal names are known. For others the
verdict is NOT RUN until you write a map and pass it with `--bones map.json`:

```json
{"hips": "Root_M", "head": "Head_M",
 "leftUpperLeg": "Hip_L", "leftLowerLeg": "Knee_L", "leftFoot": "Ankle_L", "leftToes": "Toes_L",
 "leftUpperArm": "Shoulder_L", "leftLowerArm": "Elbow_L", "leftHand": "Wrist_L"}
```

The right side likewise; `null` for a part the figure does not have; toes may be left out when the
feet carry a mesh. `--bones none` is for a door or a tank. The rest pose must stand upright, because
it tells front from back.

## What each engine changes

- **All:** glTF does not know loops. Set them in the engine for every clip, and look again after a
  new import.
- **Unity:** Humanoid needs at least 15 bones and wants a T-pose; check `Avatar.isValid` and
  `isHuman`. Compression changes curves: compare feet and hands afterwards.
- **Unreal:** a Blender FBX in meters came in with one extra bone at scale 100 (one report, 5.8.4,
  December 22, 2026). Converting a copy to centimeters and naming the armature `Armature` removed
  it. Check that the root's scale is 1.
- **Godot:** a clip name that ends in `-loop` is imported as a loop. `AnimationPlayer.add_animation`
  is gone; clips live in libraries, `locomotion/Run`.
- **three.js:** dots, colons, slashes and brackets vanish from node names and spaces become `_`, so
  `Hand.L` is `HandL`. Two figures from one file need `SkeletonUtils.clone`.

## The engine's own pose

Let the engine write where its bones are, then compare. Take at least five bones (hips, head, both
hands, both feet) and the moments 0.1, 0.3, 0.5, 0.7 and 0.9 of each clip, as a JSON list of
`{"clip", "time", "bones": {name: [x, y, z]}}`, time in seconds. Any unit and axes will do.

```gdscript
player.play(clip)                      # Godot
player.seek(time, true)
var spot := skeleton.get_bone_global_pose(skeleton.find_bone(bone)).origin
```

```csharp
animator.applyRootMotion = false;      // Unity, in play mode; the state is named like the clip
animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
animator.Play(clip.name, 0, time / clip.length);
animator.Update(0f);
Vector3 spot = bone.position;
```

```python
pose = unreal.AnimPoseExtensions.get_anim_pose_at_time(  # Unreal, editor Python
    sequence, time, unreal.AnimPoseEvaluationOptions())
spot = unreal.AnimPoseExtensions.get_bone_pose(
    pose, bone, unreal.AnimPoseSpaces.WORLD).translation
```

```js
mixer.stopAllAction();                 // three.js
mixer.clipAction(clip).play();
mixer.setTime(time);
model.updateMatrixWorld(true);
const spot = bone.getWorldPosition(new THREE.Vector3()).toArray();
```

`node S/glb-check.mjs hero.glb --compare engine.json` fails when a distance between two bones is off
by more than 2 % of the figure's size. Before you trust it, spoil one hand in the list: it must
fail. It does not see a mirrored or turned figure, and only fits the same skeleton, not a retargeted
one. Unreal's call reads the asset, not the Animation Blueprint.

## The same checks on what it shows

Blending, layers and corrections of the feet happen only in the running game. Write down every frame
there, at least 50 a second, and let the checker read it:

```
node S/glb-check.mjs hero.glb --bones map.json --engine frames.json --axes unity
```

A JSON list of `{"clip", "time", "bones": {name: [x, y, z, qx, qy, qz, qw]}}`, place and turn of the
bones in the map, in the world, plus one row `{"rest": true, "bones": …}` of the figure in its rest
pose on the same floor. Axes: `y-up` (Godot, three.js, Roblox), `unity`, `unreal`. With places alone
only jumps are measured; without toes the feet are NOT RUN. For a character that moves through the
world, name the clip in `--travel`. The conversion is tested with made-up lists, not with an engine.

## Another skeleton

- **Rest poses decide.** Arms that stand too high by the same angle in every clip come from an
  A-pose mapped to a T-pose: correct the rest pose once, never the clips.
- **Godot:** map both skeletons to `SkeletonProfileHumanoid` on import. It expects a T-pose that
  faces +Z and no transform on the skeleton's node. Overwrite Axis on; Fix Silhouette on for an
  A-pose, off for a T-pose; Normalize Position Tracks makes feet slide less between heights.
- **Unity:** both models Humanoid, each with its own valid Avatar. Generic clips do not move to
  other skeletons.
- **Unreal:** an IK Rig per skeleton, one IK Retargeter. The 5.9 guide shows it in Python:
  `auto_map_chains(unreal.AutoMapChainType.FUZZY, True)`, then `auto_align_all_bones(...)` for the
  target. Read the mapped chains afterwards; fuzzy finds something for odd names as well.
- **three.js:** `SkeletonUtils.retargetClip`, with your own `names` from target to source bone and
  `hip` set to the source's hip bone; its default is the name `hip`.
- Afterwards measure again: feet against the ground, hands against the weapon. Ground speed grows
  with the length of the legs.

## The root bone

- Export one skeleton with **one** root bone. Helpers for IK and controls stay in the work file.
- Either the code moves the character or the clip does, never both: then it runs twice as far or
  snaps back at the end. Default: code moves, clips stay in place. Take motion from the clip for
  lunges, climbing and finishers.
- Motion from the clip needs a root on the ground, above the hips, that carries the way; hips alone
  take their sway along. Godot: root motion track in the `AnimationTree`, then
  `get_root_motion_position()` each frame. Unity: `motionNodeName` names the bone for Generic rigs.

## Control back

Every move of the player has a moment from which new input may break in, before the clip ends. Store
it in the clip (Animation Event, Notify, method track, marker `ControlBack`) and close the lock also
when the clip is broken off. Enemies do not need one.
