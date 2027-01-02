# Vehicles and machines

One machine the player learns to operate, repair and trust: excavator, old car, boat, crane, train.
Lap times are racing; a list of customer jobs around it is a job simulator. Numbers are judgment
unless sourced.

## Players expect

- Every control does something they can see and hear, including the ones they press by mistake.
- Weight: the machine reacts late, leans, sinks in, and sounds different under load.
- Faults that can be understood from symptoms, and a repair done with the hands.
- Keyboard, controller and freely assignable axes; wheels and pedals if it drives on roads.
- A way out when the machine lies on its back, without losing the evening.

## Loop

- **Minute:** operate two or three controls together until it feels natural.
- **Session:** one job of 5 to 15 minutes, one surprise, one repair.
- **Week:** the same machine on harder ground, with a new attachment, and a better driver.

## Smallest fun version

One machine, 5 to 10 working controls, one job, one fault to find. Flat ground with one slope.
Test: do people play on for five minutes after the job is done? If not, the machine is not yet fun,
and a second one will not be either.

## Build order

1. The machine on a test ground: slope, ditch, step, heavy load. No world.
2. Controls as named actions with a state each: engine, gear, hydraulics. Cockpit, sound and
   physics all read this state; none of them keeps its own.
3. Sound of load, before better graphics. It tells more than the picture.
4. Recovery: reset to the last safe place, with its cost shown.
5. Save and load **while moving**.
6. One job, then one fault with its symptoms.
7. World, more jobs, then a second machine that needs a *different* skill.

## Starting values

- Every control answers within 0.1 s with sound or movement, even if the machine follows slowly.
- A fault shows at least two symptoms, never none, and no two faults show the same set.
- First useful work after 2 minutes, without a text wall.
- 2 to 4 inputs at once is mastery; more needs a wheel or a helper option.
- Helpers as single switches: automatic gear, one-stick digging, no faults, stable cargo.
- Release size for one person: 1 to 3 machines, 15 to 25 jobs, 10 to 15 faults; 9 to 18 months of
  full-time work.

## Checks

| Run | Fails when | Prove the check once |
|---|---|---|
| Recorded inputs on the test ground at 30, 60, 144 and 240 pictures per second | end position differs by more than half a meter | move the engine force into the per-picture update |
| The same with half the physics step | the machine behaves differently: other top speed, other slope it climbs | use a damping factor without time |
| 10,000 seeded collisions with load | a speed above twice the possible maximum, or a part below the ground | put two colliders into each other |
| 10 minutes parked, on a slope and with a load | it creeps, shakes, or climbs | halve the solver steps |
| Save at full speed, in a turn, with lifted load; load | part count, speed or joint angle differ | do not save the wheel speed |
| Table of all faults and symptoms | two faults share a set, or one has none | copy one fault |
| Each control, state before and after | nothing seen or heard within 0.1 s | unplug the sound event |
| Every job by a scripted driver | not finished, or stuck without a recovery | put a wall across the road |

In Unity, `WheelCollider.ConfigureVehicleSubsteps` splits the physics step for suspension and
tires. Set it once per vehicle, on any one wheel, before you shorten the step for the whole game.

A scripted driver shows that a job is possible. Whether the machine feels heavy only hands can say.

## Biggest trap

**Realism where nobody looks.** What the player touches must be right: the lever, the sound, the
sinking in. The inside of the gearbox can be three numbers. Before each new detail, ask which
control or symptom shows it. None: leave it out.

Second: **joints in long chains.** Trailer, crane and load shake because light parts pull heavy
ones. Keep mass ratios below about 10 to 1, use few links, and let the rope you see be drawn, not
simulated.

Third: **names and shapes of real makers.** Brand, logo and an exactly copied design need
permission. Invent a maker with its own colors and grille from the first model on; exchanging it
later costs weeks.

The odds are decent for an effort of this size: 18 % of 222 vehicle simulations by indies on Steam
passed $100,000 (February 2023 to November 2025, from $4.99), median $5,800.

## Engine

**Unity** by default: proven vehicle examples, wheel physics and a large store of parts.

- **Unreal** when terrain and look carry the sale and the PC can take it.
- **Godot** for a stylized or 2D machine. Test the worst joint chain in week one.
- **Browser** for one small machine as a toy.
- **Roblox** when friends should drive together; expect simplified physics over the network.
