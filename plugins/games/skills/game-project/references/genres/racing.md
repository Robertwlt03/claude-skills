# Racing

Cars, boats, bikes or carts against time or opponents. Numbers are judgment unless a source is
named beside them.

## Players expect

- Control at speed: the car goes where they meant, and a slide can be caught.
- Speed they feel: camera, sound, things passing close by.
- Restart in under a second, without a menu.
- Times to the thousandth, with splits.
- Analog steering and throttle. Keys need their own ramp.
- Opponents who do not visibly cheat.

## Loop

- **Ten seconds:** brake, turn in, slide, exit faster than last time.
- **Session:** a lap, an event, a better time.
- **Week:** the next car or class, a daily stage, a friend's ghost.

## Smallest fun version

One car, one track, the ghost of your own best lap. If nobody wants a second lap against the ghost,
change handling and camera; more cars will not help.

## Build order

1. One car on a flat plane with cones and engine sound.
2. Camera together with handling: every change to one changes the other.
3. All tuning in one data file, with time to 100 km/h and stopping distance printed.
4. One gray track, ordered gates, timing, reset.
5. Ghost: record position and rotation per physics step, never inputs. Engine physics does not
   repeat exactly.
6. Opponents on a line, first without any balancing.
7. Balancing by distance, more cars, a career.

## Starting values

| | Demo | Release |
|---|---|---|
| Cars | one class | 10–20 from 4–5 handling models |
| Tracks | 2–3 | 8–12 with reverse and weather, or 30–60 short stages |

- Physics 100 to 120 steps per second. At 300 km/h a car moves 1.4 m in a 60th of a second,
  straight through a thin gate or wall. Test gates with the swept line from the last position.
- Steering limit: one published example goes from 10° at low to 2° at high speed.
- Camera 5 to 7 m behind, 2 m above; field of view 60 to 70° standing, 80 to 90° at top speed. Make
  the widening adjustable: it makes some people sick.
- 0 to 100 km/h in 3 to 5 s, drift angle 20 to 40°, lap 60 to 120 s, crash penalty under 3 s.
- Opponent speed in a corner is √(grip × radius): 10 m/s² and 50 m give 80 km/h. Braking distance
  is (v₁² − v₂²) ÷ (2 × braking).

**Balancing opponents**, as published for Pure (2009). Each starts with a skill from 0.4 to 0.6 on a
scale of 0 to 1, shifted by the distance to a target point that moves relative to the player:

| Group | Target at the start | Target at the end |
|---|---|---|
| ahead (4) | +500 m | 0 |
| close (3) | 0 | 0 |
| middle (4) | +250 m | −250 m |
| back (4) | 0 | −500 m |

The shift stops growing at 150 m, targets move during the first 80 % of the race, and the
correction fades to zero over the last 20 %. Steering by leaderboard place failed: results
were random and the player often drove alone.

## Checks

A bot drives through the same controls as the player.

Each line: run → fails when → *planted fault that must turn it red*.

- **Every track with every car** → no finish, time outside the band, stuck for 10 s → *put a box
  across the line*
- **Brake 10 % early, on a fixed point, 10 % late** → late costs over 3 s, or early is fastest →
  *set grip to half*
- **Wall contact every 15° at three speeds** → the car flips, or needs over 3 s to drive on → *raise
  wall friction*
- **Cut every corner; drive the lap backwards** → the lap counts → *remove one gate from the order*
- **Same bot at 30, 60, 144, 240 Hz drawing** → lap times differ by over 0.1 s → *move one force
  into the drawing step*
- **50 races, slow, middle and fast bot** → player alone for over 20 s in most races → *switch
  balancing off*
- **Best car against the second best of a class** → over 3 % ahead → *raise the best car's grip by
  half*
- **Ghost of a saved best lap after a track change** → it plays through a wall → *ignore the
  stored track version*

Store track and tuning version with every time, or old records become unbeatable after an update.

## Biggest trap

Tuning in numbers while the camera stays the default. A heavy, numb car is often a camera that
turns with the car: let it follow the direction of travel, with a short delay. Judge both together,
with someone new.

Second: real brands, car shapes and track names need licenses.

## Engine

**Unity** by default: wheel colliders for a first drive. Own wheels come later: one body, four
rays, a grip curve.

- **Unreal** for a realistic look; its template has off-road and time-trial variants.
- **Godot** for a high camera or carts. Its `VehicleBody3D` has known issues by its own manual, no
  gears, and is not meant for realistic driving; write wheels on a `RigidBody3D`.
- **Browser** for one track and a shared ghost.
