# Roblox: from a running prototype to a live game

For a game that exists, as files or as a place. Keep its layout. Project setup and security audits
are separate jobs. Facts are from 2026-12-29 to 2027-01-02; open the page again before a limit
decides something.

Contents: stages · the loop for one change · proof in Studio · what one clean run hides · the first
session · live updates · experiments · traps late in production

## Stages and their exits

1. **Loop:** the one action and its reason to repeat, in gray parts. Exit: strangers repeat it
   unasked.
2. **Holds up:** saves with a version, server decides. Exit: the proof list below is clean with two
   players.
3. **One finished piece** in final quality on a cheap real phone. Exit: you know its cost in hours
   and memory.
4. **First session:** every early step sends an event. Exit: the largest drop is found and
   repaired.
5. **Content** as data. Exit: a new item needs no new script.
6. **Live.** Exit: one update went out, and one was taken back in a test game.

Selling waits until people come back. In SKILL.md's stage table, 1 and 2 are "base", 3 and 4
"finished piece", 5 "content", 6 "finish" and "update".

## The loop for one change

1. **List what it touches before the first edit**: instances, scripts that read them, remotes,
   saved fields. With Studio's MCP server: `search_game_tree`, `inspect_instance`, `script_grep`,
   `script_read`. In Roblox's own benchmark, runs that looked at every needed object passed scene
   tasks 13.4 points more often than runs that looked at none (a correlation).
2. **Write the conditions one per line.** "Bounces only off the ground within 5 studs" is three
   tests: ground near, ground far, wall near.
3. Change it where it lives. In files synced by Rojo, edit the file: the next sync overwrites
   `multi_edit`.
4. Prove each condition, then repeat in a fresh session. That benchmark's best model solved 51.7 %
   of tasks once and 39.4 % five times out of five.
5. Before you remove something "unused", find out why it is there and write that beside it.

## Proof in Studio

`start_stop_play` → `user_keyboard_input`, `user_mouse_input`, `character_navigation` → state →
`get_console_output` → `screen_capture` → stop.

- **Read the state, then look.** `execute_luau` in the Server datamodel shows what the server
  believes, in Client what the player sees.
- A test that gives itself coins by Luau has not tested the shop.
- False successes: a clean console although the script never ran (print a build tag at start and
  look for it); a pass in the Edit datamodel; the client's guess that the server later takes back.
- Let a second agent play that knows the goal and not the code; `subagent` has a `playtest` kind.
- `save_place` never publishes. But connected agents can change **every** place the person can
  open: work in a test game.

Proof list, with values before and after:

- [ ] win, lose, start again; compare all values with a fresh server
- [ ] join and leave in the middle of a round; rejoin and compare the save
- [ ] first screen closed by click and by touch, in the game's own camera mode
- [ ] two clients see the same result; one leaves during a trade or shared action
- [ ] die while holding, buying, riding or in a menu
- [ ] every variant twice, each ending by itself
- [ ] each feature by keyboard and mouse, touch, controller: Device Simulator, then a real phone

An agent cannot prove speed and memory on phones, chat by age group or real purchases. Say so.

## What one clean run hides

Tool and mode names are from Roblox's pages; the steps were not run in Studio for this file.

- **First screen.** A first-person camera (`LockFirstPerson`) holds the mouse in the middle, so a
  button can be visible and dead. Click it at its place on the screen, as a player would; a script
  that destroys the window proves nothing. While a visible button has `Modal = true`, the mouse is
  free, except with the right button held. The MCP tools have keyboard and mouse but no touch: use
  the Device Simulator (beta), otherwise list touch as not tried.
- **Force rare states, in Studio only:** a chosen variant, a short time limit, the event now. Read
  the switch on the server behind `RunService:IsStudio()`. Never let a remote set it; that would be
  a cheat menu. The player's own act, the key or the shot, stays real.
- **Every variant twice in a row.** It must end by itself and hand the round back clean; the second
  time shows what the first left behind. A variant that "fails" may only have outlasted your check,
  so look before you repair. List what could not be forced.
- **Two players.** Roblox documents no number of players for
  `start_stop_play`, so do not count on two. Choose **Server & Clients** in the
  test menu with two clients (up to eight), or let a plugin call
  `StudioTestService:ExecuteMultiplayerTestAsync(2)`. `AddPlayers` joins late, `LeaveTest` leaves.
- **Motion needs two readings.** A copy in the right place can still stand frozen: read a joint
  twice, a second apart.
- **Pictures.** Throw the first one after a start away, pass the camera position with each
  `screen_capture`, and name files by session. In one project the first picture was black and a
  covered Studio window gave none.

## The first session

- Log each step from join on with
  `AnalyticsService:LogOnboardingFunnelStepEvent(player, step, name)`.
  It works **only on the server of the published game**, never in Studio.
- Check step numbers that come from a client. A skipped step counts all earlier ones as done and
  hides a gap.
- Start people where the fun is. In one funnel (1,854 new players, November 2026), two dialogue
  steps lost 18 % and 15 %, and "harvest 5 wheat" lost 62 % of those left.
- Repair one drop, then compare. For the Home page, sessions of up to 180 seconds
  count against the game, and players from ads do not count.

## Live updates

- **Publishing changes nothing for servers that run.** They keep the old version until they empty
  or are restarted, so two versions share the same saves for a while.
- So change saved data in two updates: first a version that reads old and new, then, when no old
  server is left, one that writes the new form.
- Creator Hub, Restart Servers: choose only outdated versions and a delay of 1 to 60 minutes.
  `ServerRestartScheduled` fires on affected servers: save, shorten the round, tell the players.
- Numbers and switches for risky features belong in `ConfigService`, with a default in code and
  `pcall` around the first read. A published value arrives in about 15 seconds to 1 minute, but a
  snapshot stays until `Refresh()`: call it between rounds.
- Test and live are two separate games, so test data never reaches real saves. Publish As in the
  Configs widget replaces **all** configs of the target.
- Afterwards compare crash rate, memory and the first steps with the same weekday before. The
  person publishes and restarts; you never do.

## Experiments

From about 1,000 daily players; below that, watch people instead. 14 to 60 days, one change, no
other new content. `GetConfigAsync` ignores experiments: use `GetConfigForPlayerAsync`, and call
`GetValue()` only when the player reaches the place, because that call enrolls them.

## Traps late in production

- Fine alone, broken with six: state kept per server that belongs to a player, or the reverse.
- Reward paid twice after an update: old and new servers both pay; store the claim with the
  payment.
- An event floods the economy: more tries per hour, not a higher reward. Multiply both, or give
  events their own currency.
