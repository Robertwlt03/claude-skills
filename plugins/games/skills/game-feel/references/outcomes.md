# Outcomes, strength, surprise and VR

## What a study found

An experiment with 1,699 players of one action role-playing game (Kao and others, CHI 2024):

- Curiosity was the strongest predictor of enjoyment and the only one of how long people kept
  playing by choice.
- Feedback that depended on success raised curiosity, competence and the sense of causing
  something.
- Feedback that was only amplified lowered all three, possibly by weakening the sense of control.

One game gives a direction, not a law. That new reactions feed curiosity is this skill's
conclusion, not the study's.

## Telling outcomes apart

List the results the game's code already knows, for example miss, blocked, hit, perfect, kill.
Write one line for each first:

| Outcome | Shape or motion | Sound | Time | Strength |
|---|---|---|---|---|
| Miss | swing runs through | dull, short | none | none |
| Blocked | weapon bounces back | hard, high | short stop | light |
| Hit | target recoils | full | stop | medium |
| Perfect | recoil and a mark of its own | full plus a second tone | longer stop | strong |

- Neighbors in the table differ in **at least two** columns, and one of them is shape, motion or
  time. Color and volume alone do not count: some players see or hear neither.
- A miss still answers the press. It is small, not silent, or it reads as a dropped input.
- Blocked is not a weak hit: players who cannot tell them apart keep attacking.
- The effect may not cover the evidence: the recoil, the health bar, the gap they missed by.
- One function takes the outcome and plays its row, instead of one `playHit()` for every branch.

**Check:** trigger each outcome, and compare silent screenshots or a muted clip in grayscale. Can
each one be named? Without a way to look, compare the calls: two outcomes that end in the same
calls with the same values have failed.

## Three strengths

Put light, medium and strong into the tuning table as three sets of the same values (hit stop,
trauma, particles, squash), with one switch between them for testing. Starting point, a judgment:
light is half of medium, strong is one and a half times, with no hit stop above 250 ms.

1. Try the **middle** set first. Move only if the user, or people playing, ask for it.
2. Compare the sets in the busiest scene, where effects add up.
3. The player's switches work on top of these sets.

"Make it twice as strong" gets this answer in the code: outcomes separated first, then the
strong set for the best result, the middle one for a normal hit, a small miss. Name the value
that turns it up further. The flash limit stays.

## New reactions before stronger ones

A repeated effect stops being noticed, and a larger one wears off too. Look for a reaction that
says something **new** about what happened:

- **From the place:** another step sound and dust on wood, in water, on snow.
- **From the state:** the last enemy falls differently; the third hit in a row rises in pitch; a
  coin picked up in the air spins once more.
- **From the near miss:** grass or a scarf moves when the blade passes close by.
- **From the world:** birds leave when something heavy lands.
- **Once only:** the first time a player tries something odd, such as hitting a sign, it answers.

Rules for them:

- Each follows from a cause the player can find out. Pure chance is noise, apart from small
  variation in pitch and choice of sample.
- It changes no outcome, gives no reward and hides no information, or it is a game rule and
  needs the user's yes.
- Add one or two for the action in question and list further ideas under "Not done". A new
  reaction that needs new art or sound files is an idea, not an addition.

**Check:** play the action ten times in three places or states; note each different reaction and
its cause.

## VR

Epic's guide for headsets says to avoid head bobbing, camera shake, motion blur, depth of field
and any change to the field of view. So one test, "does a headset drive the camera?", sits beside
the reduced-motion test, and both block every camera effect.

| On a screen | In the headset |
|---|---|
| Camera shake, view recoil | Shake the **object** that was hit; vibrate the hand that hit it |
| Field-of-view punch | Sound, and particles in the world |
| Full-screen flash | Flash on the target only |
| Freeze of the whole game | Stop target and weapon; head and hands keep tracking |
| Tilt or roll on landing | Dust, a low sound, a short pulse in both hands |

- A weapon that paused in the target catches up with the hand smoothly, without a jump.
- Ask the engine at the time of the effect, not once at the start.

**Check:** with the headset test forced to true, run every effect and log the view's offset and
field of view. Both stay at their base values. Comfort needs a person wearing a headset; say that
it was not tested.
