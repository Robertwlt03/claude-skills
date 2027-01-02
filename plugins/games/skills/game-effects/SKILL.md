---
name: game-effects
description: Designs and builds a game's visual effects (hits, sword slashes, explosions, pickups, dust) so a player reads them at a glance, also on a phone. It starts from what the effect has to say and its outline, gives every layer one job, plans color, brightness and timing, writes the plan as data, and checks it for cost, flashes, cleaning up and a small version for weak devices. It computes particle textures and flipbook sheets by script, shows the effect frozen at fixed moments, and plays it in Roblox or a browser game with ready code; notes for Godot, Unity and Unreal. Use it whenever particles, trails, flipbooks or VFX are wanted or look wrong, such as "my explosion looks cheap", "make a slash effect for my sword", "the fireball lags on phones" or "I need a smoke flipbook", even when the user does not name the skill. Not for whether, when or how strongly the game reacts, hit stop, camera shake or screen flashes, not for icons and other pictures, 3D models or character motion.
---

# Game effects

An effect is a message first: who did what, where, how strongly. Beginners stack glowing layers
until the middle is a white spot. This skill plans the message, then looks at the result frozen.

## Ground rules

- **One sentence first.** What happened, how often a second, seen from how far, what it says.
  Size, brightness and length follow importance; what happens often stays small and short.
- **The outline carries it.** As a black shape it still says hit, cut, blast or gain. One main
  shape; everything else is paler, softer or smaller.
- **Every layer has a job**, written down. No job, no layer.
- **Bright once, early.** The light tops out in the first quarter and then only falls. Layers
  die one after the other, and nothing pops away.
- **Dark behind light.** Added light vanishes on snow and sky and turns white in piles. The main
  shape uses normal blending, with a darker layer behind it.
- **At most three flashes a second** on the whole screen, also when the user asks for more. One
  gate for all effects. Reduced motion drops the flash and halves the travel; the main shape
  stays. Never flash in saturated red.
- **It never lies and never hides.** The edge of an area effect lies on the real area. Enemies,
  target and result stay visible.
- **Rules do not wait for it.** Damage and reward never depend on an effect. The server sends
  what, where and how strong; each client plays it.
- **Keep what is there**: the game's palette, its effect code, its names.
- **Say what you saw.** The preview is not the engine. "Seen in the preview", "seen in the
  engine" and "not seen" are three different things. Nobody but a person can say that it has
  punch, and no check makes a game safe for people with epilepsy.
- **Nothing leaves the project** unasked: no upload of pictures, no publish, commit or push.

## Steps

1. **Look at the game**: engine, camera distance, ground colors, palette, weakest device, existing
   effects and how they are started. Repairing? Freeze or trace the old effect first and name the
   one or two faults; often layers go and nothing new is needed.
2. **Write the sentence and pick the outline.** Read `references/design.md` for every new effect
   or one that "looks cheap": outlines, layers, color, time, and what to take away.
3. **Write the plan as data.** Copy the nearest file from `examples/` (`hit`, `slash`,
   `explosion`, `pickup`, `dust`) into the project and change it. Read
   `references/description.md` for the fields and limits. Use the game's colors. Then:
   `node "${CLAUDE_SKILL_DIR}/scripts/effect-check.mjs" effects/hit.json`
   Fix the plan, not the limit. `allow` needs a reason that belongs to this game.
4. **Look at it frozen**, before any engine work:
   `node "${CLAUDE_SKILL_DIR}/scripts/preview.mjs" effects/hit.json --out hit.html`
   Open `hit.html#strip` in a browser, take one picture and answer the questions in
   `references/design.md`. Change one thing, take the same picture again. Without a browser, say
   that nobody has seen it. Delete the page afterwards, unless the user wants it.
5. **Make the textures**:
   `node "${CLAUDE_SKILL_DIR}/scripts/make-textures.mjs" effects/textures --only spark,streak`
   They are white, so the engine gives the color. Single shapes are 256 x 256; `slash` and
   `smoke` are sheets of 4 x 4 in 1024 x 1024. Check them, and sheets from elsewhere, with
   `effect-check.mjs ... --textures effects/textures`.
6. **Build it in the engine.**
   - Roblox: read `references/roblox.md`; copy `scripts/EffectPlan.luau` and `EffectPlayer.luau`.
     The user uploads the pictures and gives you the ids.
   - Browser: read `references/browser.md`; copy `scripts/effect-core.mjs` and
     `effect-canvas.mjs`.
   - Godot, Unity, Unreal: read `references/engines.md` and carry the plan over by hand.
7. **Hang it on the moment**: at the mark of the animation or the confirmed hit, not on a guessed
   delay. Add the small version, the flash switch and reduced motion to the game's settings.
8. **Check your own result**:
   - `effect-check.mjs` passes for every effect; each `allow` stands in the report.
   - In the strip, the outline at 0.1 s is readable on dark, light and busy ground, and the last
     column is empty. In the small version (`#strip&low`) too.
   - Start it twice within 50 ms and ten times in a second: at most three flashes, a fixed number
     of copies, nothing left over afterwards.
   - The engine was seen frozen or playing, or the report says "not seen in the engine".
   - The phone was measured, or the report says so. The overdraw number is an estimate.

A small request gets a small answer: for "the smoke stays too long" change the two numbers, run
the check, and stop.

## Report

In the user's language:

```text
<effect>: what it says, main shape, layers and their jobs
Changed: files; what was taken away and why
Checked: first line of effect-check; preview seen yes/no; engine seen yes/no; phone measured yes/no
Kept to: three flashes a second, small version, reduced motion; any limit allowed, with its reason
Try by hand: the one or two values that decide how it feels
```

## Example

"My explosion looks cheap."

❌ Two more glowing layers, twice the particles, a brighter core. In the picture at 0.1 s the
middle is white, on sand nothing is visible, and the report says "much more impact now".

✅ The strip shows why: six added layers that all start and end together. Four go. A flash of 0.12 s
stays, the body gets normal blending and runs from yellow to dark red, dark smoke outlives it, a
ring shows the reach. Check passes, seen in the preview on three grounds, not seen in Studio; the
user tries the smoke's lifetime.
