---
name: game-feel
description: Finds where a game's actions feel flat and adds feel to them, so every jump, hit, pickup and button press answers the player. It lists the actions by how often they happen, checks each for response, feedback (motion, sound, camera, particles, haptics), weight and forgiveness (coyote time, jump buffering, variable jump height), and adds the missing parts in order of impact from one place of tuning values, with switches for shake and flashes, the player's reduced-motion setting respected and no more than three flashes a second. It works in any engine and has worked-out code for Roblox in Luau, plus notes for browser games, Godot and Unity. Use it whenever a game or a game mechanic should feel better, such as "the sword hit feels flat", "jumping feels stiff", "add some juice" or "make the coin pickup feel good", even when the user does not name the skill. Not for designing a game's rules or levels, not for performance work, and not for interfaces outside a game.
---

# Game feel

Game feel is what an action feels like in the hands: the jump that leaves the ground the moment
the button goes down, the hit that stops for a heartbeat, the coin that rings and pops. It comes
from three things: the game answers at once, it shows and sounds the result with some weight,
and it forgives the player's timing where a human cannot be exact. A game can be correct and
still feel dead; this skill finds those spots and fixes them.

## Ground rules

- **Look at the game first.** Play it, or read the code of the action and what it triggers, before
  you add anything. Name what the action does now, frame by frame where it matters.
- **Feel follows frequency.** An action the player does every second gets light, quick feedback;
  a rare one (a boss kill, a level up) may get a big moment. The same shake on every footstep is
  noise, and noise hides the feedback that matters.
- **Feedback never hides the game.** Shake, flashes and particles must not cover enemies, aim or
  the information the player acts on. When in doubt, less.
- **One place for the numbers.** Every duration, strength and pitch range is a named value in one
  tuning table or module, so it can be adjusted without hunting through code. The values in
  `references/techniques.md` are starting points, not laws.
- **Everyone can play it.** Shake, flashes and hit stop have a switch or a strength setting; the
  player's reduced-motion setting turns movement down; nothing flashes more than three times a
  second; every sound the player needs has a visible cue too.
- **Feel lives on the player's machine.** Effects play the moment the input happens, on the
  client, not after a round trip to a server; the server decides outcomes and tells the other
  players.
- **Keep the look and the rules.** Do not change what an action does (damage, reach, speed,
  acceleration, gravity) unless the user asks; forgiveness that changes timing windows is the
  exception, and you name it. Other tuning ideas go under "Not done" as suggestions.
- **Nothing leaves the machine** unless the user asks: no commit, push or publish.

## Steps

1. **Find the actions.** List what the player does, most frequent first: move, jump, attack, get
   hit, collect, press a menu button. Read the engine's section in `references/techniques.md`
   (and `references/roblox.md` for Roblox) now.
2. **Check each action** against four questions, and note what is missing:
   - **Response:** does it start on the press, with no delay the player can feel (under about
     100 ms from input to visible change)?
   - **Feedback:** what does the player see, hear and feel: motion (squash, recoil, knockback),
     sound (with slight pitch variation), particles, a flash, camera (shake, a short field-of-view
     punch), controller rumble? Rare and strong actions have more layers than frequent ones.
   - **Weight:** do impacts land (hit stop, anticipation before, follow-through after)?
   - **Forgiveness:** where timing matters, does the game help (coyote time, jump buffering,
     variable jump height, corner correction, a generous hit box)?
3. **Rank the gaps** by impact: the most frequent action with no response or feedback first, then
   forgiveness on the core movement, then weight on impacts, then the extras.
4. **Add them** in that order, each in the engine's own way, from the tuning table, behind the
   switches, with the reduced-motion setting respected. An action you touch gets all it lacks,
   not only the part the user named: a jump made forgiving also gets its light take-off and
   landing feedback. Reuse what the project already has (its
   tween library, its sound module, its camera script) before writing new helpers.
5. **Prove it.** Play the action, or where nothing can run, trace the code path once and run the
   project's checks. Look for effects that stack up (shake that keeps building, highlights or
   particles never cleaned up), flashes faster than three a second, and effects that run on the
   server.
6. **Report** in the user's language, in the shape below.

## Report

```text
<status line: n actions improved, what could not be played or checked>

| Action | Before | Added | Tune in |
|---|---|---|---|
| Sword hit | damage only | 80 ms hit stop, white flash, 3-pitch hit sound, small shake | Feel.HitStop, Feel.Shake |

Switches: <where the player turns shake, flashes and hit stop off or down>
Not done: <the next steps worth taking, or "nothing">
```

## Example

❌ A screen shake of the same strength on every step, a full-screen white flash on every hit
that blinks five times a second in a fight, and a jump that ignores a press made 50 ms before
landing.

✅ The sword hit freezes both fighters for 80 ms, flashes the target white for a tenth of a
second, plays one of three hit sounds at a slightly different pitch and adds a little trauma to
the camera; jumps now work up to 100 ms after leaving a ledge and remember a press up to 100 ms
before landing; all values sit in one `Feel` table, and the player's Reduce Motion setting turns
the shake off.
