# The first minutes, measured from the first version

Many new players leave within the first minutes, and without events nobody knows at which step. In
Roblox's own sample game Plant, the largest loss sat between step 1 and step 2. So the funnel is
part of the setup, not something for after the launch.

## Choose the steps

Six to ten steps (a starting value from judgment), each one something the player did that the server
can see. In order:

1. `Joined`: the server added the player.
2. `CanPlay`: the device has loaded and no ad is in front. The loss between 1 and 2 is loading
   time, not design; without this step the two look the same.
3. The first use of the main action, then the first success, the first reward and the first
   spending.
4. Last, the moment that gives a reason to come back, such as a finished first round.

No dialog pages, no "opened the menu", no time spent. Put the first use of the main action as early
as the game allows.

## The module (`assets/template/src/server/Onboarding.luau`)

It logs `Joined` and `CanPlay` by itself. Append the game's own steps to `STEPS`, such as
`PlacedTower`, `WonWave`, `SpentCoins` and `FinishedRound`, and call
`Onboarding.reached(player, "PlacedTower")` where the server has just done the thing, after every
check. Each step counts once per player. In Studio it prints the steps, because Studio sends no
events. `Onboarding.whenPresent(player, start)` runs `start` once the player can see the game. Two
steps alone are no funnel, so the setup is not done before the game's own steps are in.

## Traps

- **A later step completes the earlier ones.** Logging step 5 without 3 and 4 counts those as
  reached and hides the loss. Log every step where it happens.
- **The client never sends a step number.** The sample in Roblox's funnel guide refuses only
  numbers that are too high. Log from the server's own state instead, for example in the handler
  that has just placed the tower.
- **Old players count as new** when the funnel is added to a running game. Compare new players only.
- **Changing a step** mixes old and new numbers. Set the dashboard's date range to start with the
  change.
- Limits: 100 steps and 10 funnels a game; 120 events a minute plus 20 per player online, shared by
  all analytics events of the game.
- The shop and other repeated paths use `LogFunnelStepEvent` with a `funnelSessionId`.

## Starting the player

- Rounds, timers, tutorials and enemies start in `whenPresent`, not on `PlayerAdded`. Until then the
  player waits in a neutral state, without protection that would be worth something in the game.
- `Connected` does not mean that the character, all assets or the streamed world are there. Wait for
  those separately where the code needs them.
- Devices that report nothing become `Connected` after a few minutes at the latest, so nobody waits
  forever, and a loading screen needs no timer of its own.

## Check it

1. In a playtest, play the first minutes and read the console: every step appears once and in order.
2. Turn on "Show Preroll Ad" in the Player Emulator. `CanPlay` must come only after the ad, and
   nothing may have happened to the player before it.
3. Take one `reached` call out, play again, and see that the line is missing. Put it back.

Real numbers exist only in a published game. Until then report: "funnel built, seen in Studio, no
data yet". Later, repair the step with the largest loss first, before building new content.
