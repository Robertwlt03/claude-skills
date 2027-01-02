<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words. Its code was written for it, but parts of the scripts follow
methods and numbers from the notes named below. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026 and
January 2027.

Parts adapted from the notes "Arm Twist and Grip Roll", "Blade Grip and Wrist Limits", "Locomotion
and Melee Reference Numbers", "Locomotion Readability", "Human Swing Biomechanics", "R15 Run Cycle
Key Poses", "Locomotion Clip Lessons", "Weapon Swing Design", "Animating Creatures and Monsters",
"Free Mocap and Mixamo Licensing", "Publishing Animations", "Animation Quality Standard", "Combat
Animation Craft", "Elbow Poles Swivel and Joint Limits", "Two-Bone IK Math", "Procedural Gait and
Footstep Planning", "Procedural Death Knockdown and Hit Reactions", "Arm QA Metrics Reference", "R15
Rig Anatomy", "Retargeting", "How the Animator Really Behaves", "Keyframes Easing and
Interpolation", "Playback Priorities and Blending", "Animation Data Hygiene", "Held Weapons on
Motor6D", "Arm Baker Internals", "Animation Data from Blender to Roblox" and "The Default Animate
Script" of the fwjelaa vault, © 2026 fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used
under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes:
shortened, reworded, checked against the official documentation where it covers the point. Not
reviewed or endorsed by fwjelaa.

| Source | License | What this skill draws on |
|---|---|---|
| The fwjelaa vault, notes named above | CC BY 4.0 | One roll direction per cut, the weapon turned in the hand before the wrist, the reach of a fist, timing of light and heavy blows, order of the body parts, checks between the keys at 60 steps a second, stride and cadence, creature gaits, how the engine blends between keys |
| [Roblox Creator Documentation](https://create.roblox.com/docs): Animator, AnimationTrack, AnimationPriority, KeyframeSequence, Keyframe, Pose, PoseEasingStyle, KeyframeSequenceProvider, AnimationConstraint, animation editor, asset permissions | CC BY 4.0 (text), MIT (code) | Priorities, loading and replication, markers, stopping, the temporary preview, upload rights, how a pose acts on a joint |
| DevForum topics [4346165](https://devforum.roblox.com/t/4346165), [4698594](https://devforum.roblox.com/t/4698594), [4743196](https://devforum.roblox.com/t/4743196), [4837616](https://devforum.roblox.com/t/4837616) | Facts only | The reported limit of 64 animation tracks, which the documentation does not mention |
| Roblox's best practices for code agents | Roblox's terms, facts only | The new avatar joints from February 18, 2027 and what breaks |
| [Slynyrd, Pixelblog 56](https://www.slynyrd.com/blog/2025/5/23/pixelblog-56-top-down-character-attack-animation), 2025 | No open license, facts only | Times per picture of sword, spear and hammer; smears only on the strike |
| [GameDev Superpowers, sprite sheet lesson](https://github.com/gamedev-superpowers/gamedev-superpowers/blob/HEAD/skills/gamedev/lessons/sprite-sheet-animation.md), read December 2026 | MIT | 8 to 12 pictures a second, feet within 1 pixel |
| [How Dead Cells uses 3D for 2D animation](https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-), Thomas Vasseur, 2018 | Facts only | Extra pictures before or after a key pose, never between |
| [The 12 principles of animation in video games](https://www.gamedeveloper.com/production/the-12-principles-of-animation-in-video-games), Jonathan Cooper, 2019 | Facts only | The frame that gives control back; short wind-ups for players, long ones for enemies |
| [Aseprite command line](https://www.aseprite.org/docs/cli/) | Facts only | Export with tags, times and names, what `--trim` does |
| Phaser 4.3.0 source: [AnimationManager.js](https://raw.githubusercontent.com/phaserjs/phaser/v4.3.0/src/animations/AnimationManager.js), [Animation.js](https://raw.githubusercontent.com/phaserjs/phaser/v4.3.0/src/animations/Animation.js), [JSONArray.js](https://raw.githubusercontent.com/phaserjs/phaser/v4.3.0/src/textures/parsers/JSONArray.js) | MIT | How tags, times, names and offsets are read, when a picture's own time counts |
| three.js r188 source: [PropertyBinding.js](https://raw.githubusercontent.com/mrdoob/three.js/r188/src/animation/PropertyBinding.js), [SkeletonUtils.js](https://raw.githubusercontent.com/mrdoob/three.js/r188/examples/jsm/utils/SkeletonUtils.js) | MIT | Names that lose characters, options of `retargetClip`, `clone` |
| Godot documentation: [retargeting](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/retargeting_3d_skeletons.html), [AnimationTree](https://docs.godotengine.org/en/stable/tutorials/animation/animation_tree.html), [SpriteFrames](https://docs.godotengine.org/en/stable/classes/class_spriteframes.html) | CC BY 3.0, facts only | Rest pose, options of the import, root motion, relative durations |
| Unity documentation: [Humanoid characters, 6.3](https://docs.unity.com/en-us/engine/6000.3/manual/assets-and-media/asset-types/models/creating-dccassets/using-humanoid-chars), [ModelImporter](https://docs.unity.com/en-us/engine/current/script-reference/unityeditor/modelimporter) | Facts only | 15 bones and T-pose, `motionNodeName` |
| Unreal documentation: [AnimPoseExtensions, 5.8](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/AnimPoseExtensions?application_version=5.8), [IK retargeter by Python, 5.9](https://dev.epicgames.com/documentation/unreal-engine/using-python-to-create-and-edit-ik-retargeter-assets-in-unreal-engine) | Facts only | Reading a pose, mapping chains |
| [Unreal forum, 2886290](https://forums.unrealengine.com/t/blender-to-ue-5-8-extra-root-bone-at-scale-100-is-renaming-the-armature-enough/2886290), December 22, 2026 | Facts only | The extra bone at scale 100; one person's measurement |
| [Fab page of the Game Animation Sample](https://www.fab.com/listings/880e319a-a59e-4ed2-b268-b32dac7fa016) and the [open question about coding agents](https://forums.unrealengine.com/t/using-noai-fab-content-game-animation-sample-mutable-sample-with-an-ai-coding-assistant-during-game-development/2887463) | Facts only | Why it is kept out |
| [glTF 2.0 specification](https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/Specification.adoc) | Facts only | How keys are read, what stands before the first one; loops are not part of the format |
| [Blender Python API](https://docs.blender.org/api/current/) | Documentation CC BY-SA 4.0, facts only | Every call used, tried in Blender 5.3.1 |
| License pages of [Quaternius](https://quaternius.com/faq.html), [KayKit](https://kaylousberg.itch.io), the Bandai Namco and Ubisoft La Forge motion data, and [Adobe's community FAQ on Mixamo](https://community.adobe.com/questions-696/mixamo-faq-licensing-royalties-ownership-eula-and-tos-589400) | Facts only | What recorded clips may be used for |
| [Sun and others 2018](https://doi.org/10.7717/peerj.5517), PeerJ 6:e5517 | CC BY 4.0 | Stride and time on the ground of ten men walking at 1.0 and 1.3 m/s. The steps a minute are computed from speed and stride, because the unit of that column looks wrong |
| [Patoz and others 2022](https://doi.org/10.3389/fphys.2022.1044363), Frontiers in Physiology | CC BY, facts only | Contact and flight of 115 runners at 9, 11 and 13 km/h |
| [Murphy and others 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8580521/) | CC BY-NC-ND 4.0, facts only | Steps, contact and flight of 38 elite sprinters |
| [Pozzo and others 1990](https://doi.org/10.1007/BF00230842), abstract | Facts only | The head turns by at most 20 degrees up and down while walking, running and hopping |
| [Grossman and others 1988](https://pubmed.ncbi.nlm.nih.gov/3261215/), abstract | Facts only | Fastest turns of the head, mostly below 90 degrees a second |
| [van Dieen and others 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7877281/) | CC BY-NC-ND 3.0, facts only | How far hips and shoulders turn apart at three walking speeds |
| [Kram and others 1997](https://doi.org/10.1242/jeb.200.4.821), abstract | Facts only | The speed at which a walk turns into a run, as a Froude number of about 0.5 |
| [Zarate-Tejero and others 2023](https://doi.org/10.3390/life13020461), Life 13:461 | CC BY | How far 122 people nod: 39.9 degrees down (spread 9.8), 60.5 up (spread 10.3) |
| [The same group 2023](https://doi.org/10.1177/20406223231170158), rotation | CC BY-NC, facts only | How far 122 people turn the head: about 61 degrees on average, 79 to the right and 86 to the left at most |
| [Lee and Schmidt, Motor Learning and Performance, excerpt](https://us.humankinetics.com/blogs/excerpt/applying-the-principles-baseball-batting) | Facts only | A bat swing takes about 160 ms; the book cites Hubbard and Seng 1954 |
| [Cheetham, timing of the golf swing](https://www.mytpi.com/articles/biomechanics/measuring-the-timing-of-the-golf-swing-from-video) | Facts only | Downswing of professionals 0.233 to 0.296 s, backswing 0.85 s on average |
| Roblox Creator Documentation, read January 2, 2027: [AnimationConstraint](https://create.roblox.com/docs/reference/engine/classes/AnimationConstraint), [BallSocketConstraint](https://create.roblox.com/docs/reference/engine/classes/BallSocketConstraint), [Humanoid](https://create.roblox.com/docs/reference/engine/classes/Humanoid), [HumanoidStateType](https://create.roblox.com/docs/reference/engine/enums/HumanoidStateType), [StarterPlayer](https://create.roblox.com/docs/reference/engine/classes/StarterPlayer), [network ownership](https://create.roblox.com/docs/physics/network-ownership), [RunService](https://create.roblox.com/docs/reference/engine/classes/RunService), [IKControl](https://create.roblox.com/docs/reference/engine/classes/IKControl), [Workspace](https://create.roblox.com/docs/reference/engine/classes/Workspace), [WorldRoot](https://create.roblox.com/docs/reference/engine/classes/WorldRoot) | CC BY 4.0 (text), MIT (code) | How joints are switched, who owns a body, the order of animation and physics in a frame, what ends an IKControl |
| Roblox's announcements on the new joints: [4298561](https://devforum.roblox.com/t/4298561), [4656414](https://devforum.roblox.com/t/4656414), [5011479](https://devforum.roblox.com/t/5011479) | Facts only | Limp by switching off or weakening the joints, root and waist led, stutters for others as a known issue; in the replies a developer's report about `UseFixedSimulation` |
| "make-ragdoll" package by FWJ STUDIOS, read January 2027 | None stated, ideas only | Stumble before fall and lost balance that adds up, counted reasons, a number per knock-down, the get-up blended on every client, a new owner after welding. No code, table or wording taken |
| "cutscene" package by FWJ STUDIOS, read January 2027 | None stated, ideas only | Several characters started in one frame, contact measured on a moving floor |
| Unity manual, [ragdoll stability](https://docs.unity.com/en-us/engine/current/manual/physics-section/physics-overview/ragdoll/ragdoll-stability), 6000.7 | Facts only | Limits of 5 to 15 degrees or 0, masses 2 to 1, preprocessing |
| Godot documentation, [ragdoll system](https://docs.godotengine.org/en/stable/tutorials/physics/ragdoll_system.html) | CC BY 3.0, facts only | Cone and hinge instead of pins, `influence` |
| Unreal documentation, [pose snapshot](https://dev.epicgames.com/documentation/en-us/unreal-engine/animation-pose-snapshot-in-unreal-engine), 5.9 | Facts only | Getting up from a stored pose, bones missing at a lower detail level |
| Roblox Creator Documentation, units: 1 stud = 0.28 m | CC BY 4.0 (text) | The conversion from people to studs |

What the scripts take over, and from where:

- `strike.py` follows "Arm Baker Internals": the directions an elbow likes and how they are mixed,
  the cost factor 1.4 for leaving them, the limits of the wrist, the range of the elbow, and the two
  stages of listing arm poses on a grid and then taking the cheapest path through them.
- `ClipBuilder.luau` follows "Animation Data from Blender to Roblox" in how it nests poses under
  their parents and puts markers on the nearest keyframe.
- `roblox-playback.md` takes what it says about the `End` keyframe and the rates of the default
  script from "The Default Animate Script".

The two-bone solve and the scaling of gaits by size (Froude number) are general knowledge of
kinematics.

## Deliberate differences

- The solver and the checker are plain Python without Blender or packages, so they run and are
  tested anywhere. Blender only writes and reads files.
- The arm is solved at the few keys for the whole swing at once, not frame by frame. Between the
  keys, joint angles run along curves, so an elbow cannot flip there.
- An arm that rolls back is a finding from 10 degrees on, not from none: smaller ones could not be
  seen in the pictures.
- The numbers measured on people are converted to the R15 figure by its hip height (Froude number).
  The hip height of a person, 0.53 of the body's, is a usual value and not from those papers. The
  gaits here still sprint with fewer steps than people, as a choice.
- The left hand on a second grip, the slide of arms and legs in one piece, the ranges in which each
  class of weapon is carried, and the recipes for start, stop, crouch and death are my own work and
  judgment. The limit of the slide comes from the boxes of the rig.
- The camera of `view.py`, its tilts and the half of the striking end that has to be in sight are my
  choice, and so are the limits for the length of a blow, which lie between the swings measured on
  people and the two to five frames that the blows here take.
- `motion.mjs` measures foreign clips with the rules of `check_clip.py`, written anew. Both look at
  the same examples on their way through Blender and agree; its limits are starting values too.
- Every check has at least one clip that must fail and one that must pass, and a check that does not
  apply is listed, so nobody reads it as passed.
- Gaits are baked at 60 keys a second, because planted feet swam at 30.
- Joints are found by class and by part name, so one builder serves R6, old R15 rigs and the new
  avatar joints.
- `sprite-check.mjs` and `glb-check.mjs` are new work. Their limits are starting values of mine; the
  1 pixel for feet is from the lesson named above. I ran both against planted faults. The ground
  speed that `glb-check.mjs` measures was compared with five gaits of known speed from this skill:
  5.5, 16, 26, 3 and 8 studs a second came out as 5.5, 15.2, 26.5, 2.9 and 7.5.
- With `--compare` the engine's poses are compared by distances between bones, so no conversion of
  axes or units can be wrong. The price is that a mirrored figure is not seen. `--engine` needs the
  axes; its conversions were tested with lists made for that, not with an engine.
- `Ragdoll.luau` and `fall-check.mjs` are my own design. The server alone switches the joints and no
  client is asked for anything, so there is no remote. Speed is carried over from two measured
  places, because it is not documented whether the engine keeps it. The decisions run in Lune; the
  engine half ran there against stand-ins only, not in Studio. Every limit is a starting value.
- The direction after lying on the back is the direction of the feet. Turning to the head, as on the
  belly, would spin the body by half a turn.
- The code for the engines is written from documentation and has not run in them.
- `ControlBack` at 70 % of the way back follows the note on when the next cut may start.
- The notes also describe finished animation packs. Those were neither opened nor used.
- Licenses I could not read at their source are marked as not verified instead of repeated.

<p align="center">
  <img src="../../../../assets/sketches/footer.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</p>

<p align="center"><sub>
  <a href="../../../../README.md">Overview</a> ·
  <a href="../../../../CONTRIBUTING.md">Contributing</a> ·
  <a href="../../../../SECURITY.md">Security</a> ·
  <a href="../../../../CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="../../../../CHANGELOG.md">Changelog</a> ·
  <a href="../../../../LICENSE">License</a>
</sub></p>
