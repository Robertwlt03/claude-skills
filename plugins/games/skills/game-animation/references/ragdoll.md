# Bodies that fall by physics

Contents: clip or physics · three kinds · switching · getting up · Roblox · what goes wrong ·
check it · not documented · other engines.

A ragdoll is a figure whose joints go limp, so physics moves it. Roblox facts come from its
documentation and announcements, January 2, 2027; numbers are starting values to tune.

## Clip or physics

A death clip reads better and costs less for ordinary hits on flat ground: `transitions.md`.
Physics pays off for blasts, falls, slopes and hits from any side. Both work too: play the clip
until the seat lands, then switch. Loot and respawn never wait for the body.

## Three kinds

| Kind | What goes limp | Ends |
|---|---|---|
| Death | everything | time limit or respawn |
| Knock-down | everything | get-up clip |
| Stumble | trunk, neck, arms for 0.6 s; the clip keeps the legs | by itself |

Light hits add up and wear off; enough in a row throw the character down.

## Switching, in this order

1. Note how fast each part moves, from its last two places.
2. Stop control and clips.
3. Let the joints go.
4. Give each part its speed back, then the push: an impulse, most on the struck part, capped.
5. Wait for rest: hips slow for 0.35 s, at least 1.2 s, at most 6 s. A body
   that rocks on an edge never rests.

Count the reasons that keep a body down one by one (caught, asleep), or the first who lets go lifts
a body that somebody else still holds. Give every knock-down a running number; work
that finishes late compares it and stops.

## Getting up without a jump

1. Note the lying pose. Chest up or down picks one of two clips, which you make: from lying to
   standing.
2. Put the root upright over the hips, on the floor, where there is room. On its back the body will
   look along its feet, on its belly along its head.
3. Write the lying pose into the joints, measured from the new root: nothing moves on screen.
4. Blend into the clip in 0.4 to 0.6 s. Clear the joints before each evaluation, or a joint the clip
   leaves alone blends with its own last frame.
5. Give input back at the end; ignore hits for a second.

**Every other client does 3 and 4 itself**, because joint poses are not sent over the network.

## Roblox

**R15 with the new joints** (every avatar from February 18, 2027). An `AnimationConstraint` leads
each joint, a `BallSocketConstraint` holds and limits it. Do not swap joints anymore.
`S/Ragdoll.luau` does all of the above; its header shows the calls.

- **Limp:** `Enabled = false` on the `AnimationConstraint`, except at the root.
- **Half limp:** `IsKinematic = false` and a low `AngularStrength`. Strength, `MaxForce` and
  `MaxTorque` do nothing while `IsKinematic` is true.
- **Death:** `StarterPlayer.CharacterBreakJointsOnDeath` off for players,
  `Humanoid.BreakJointsOnDeath` for NPCs, or the body falls apart. Look at `ClassicDeath` too: with
  it off, characters go limp without a script.
- `ChangeState(Physics)` runs where the body is owned and never ends by itself.
- **Owner:** keep an NPC with the server, `SetNetworkOwner(nil)`. Anchoring and letting go loses
  that, welding too by one author's report: set it again. Take no speed or place from a client.
- **Collisions:** the Humanoid turns the limbs' `CanCollide` off, so they sink. Set it before each
  step, in a collision group that does not collide with itself.
- **Clean up:** a limit and a lifetime for NPC bodies, oldest first.

**R6 and rigs with `Motor6D`:** the script refuses them. Usual practice: when the character appears,
add a `BallSocketConstraint` per joint, attachments from `C0` and `C1`, limits on; switch
`Motor6D.Enabled`. Leave `RootJoint` alone.

## What goes wrong

| You see | Try first |
|---|---|
| Falls apart | the switches for death |
| Flies off | overlapping limbs, the cap, a changed owner |
| Trembles | wider limits, closer masses, a clip still playing |
| Drops straight down in a run | speed not taken over |
| Knee bends forward | axes of the two attachments |
| Jumps on getting up | root not at the hips; for others only: no blend there |
| Stutters for others only | limp and led joints mixed, a known issue: keep root and waist led |

## Check it

Record with `S/FallTrace.luau` on the server and on a second client, then run
`node S/fall-check.mjs fall.json`. It measures whether the body fell at all, gaps in joints, top
speed, time to rest, lowest point, speed lost at the switch, jumps on getting up, and what was not
put back. Try running, stairs, a wall, a doorway, a hit during the get-up, death while down; ten
times each. Then look.

## Not documented: measure it

- Do parts keep their speed when the joints go? `carry` in the check, the script's transfer off.
- Does the blend work with `Workspace.UseFixedSimulation` on? See `roblox-playback.md`.
- Who owns a dead player's body? `GetNetworkOwner()` on the server, before and after.
- Does a switched-off neck kill? Knock down with `RequiresNeck` on; the script turns it off.
- Built-in limits, `MaxForce`, `MaxTorque`: read them from a fresh avatar.
- `ClassicDeath` against the other switch: try all four cases.

## Other engines

From their documentation, not run.

- **Godot:** `PhysicalBoneSimulator3D`. Change the default pin joints to cone and hinge; `influence`
  blends back.
- **Unity:** limits of 5 to 15 degrees or exactly 0, neighbors' masses at most 2 to 1,
  `Enable Preprocessing` off when joints fly apart.
- **Unreal:** `Save Pose Snapshot`, then blend into the get-up montage. Bones missing at a lower
  detail level take the reference pose.
- **Browser:** three.js has no physics; take the clip.
