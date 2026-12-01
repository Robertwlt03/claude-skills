---
name: ui-polish
description: Polishes an existing user interface until it feels finished, without redesigning it. It looks at the rendered result at phone and desktop width, in light and dark, with keyboard and reduced motion, then checks it in a fixed order of impact (accessibility, interaction and states, layout, type and color, forms and feedback, navigation, motion, copy, performance), confirms each problem, fixes it at the narrowest level (a token before a component, a component before one instance), proves the fix in the same views, and reports a table of before, after and why. Copy follows the interface's language, so a German UI gets German conventions. Use it when the user asks to polish, finish, tidy or check a page, screen, component or artifact, such as "make this feel finished", "polish the settings page", "check the UI before I ship" or "why does this look off", even when they do not name the skill. Not for building a new interface from scratch, a redesign, or reviewing code for correctness.
---

# UI polish

Polish is the last tenth of the work that users notice first: a focus ring that is there, a
button that answers a press, an error that says what to do. It refines what exists. It never
smuggles in a new look; when the concept itself is wrong, say so in the report and stop there.

## Ground rules

- **The rendered interface is the evidence, not the source.** Open it in a browser or simulator
  when the session has one. When nothing can render it, review the code, mark every finding that
  needs a real look as unverified, and say so in the report's status line.
- **Keep the look, the content and the behavior.** Change only what a finding needs. Factual
  copy and claims change only when the user agrees. Bringing a stray detail into line with the
  rest is polish, not a new look: an emoji or odd icon becomes a drawn icon of the same meaning
  and size, a raw color becomes a token.
- **Confirm before fixing.** Measure the contrast, tab to the control, resize the window,
  trigger the state. A finding you cannot reproduce goes in the report as a question, not a fix.
- **Fix at the narrowest level that covers every case.** A wrong color in five places is one
  token; a missing focus style on every button is one rule in the shared button style.
- **Defaults, not questions.** Detect the stack, the design tokens and the interface's language
  from the project. Ask only when two written sources contradict each other.
- **Nothing leaves the machine.** No commit, push, upload or publish while you polish; the user
  decides when it goes out.

## Steps

1. **Scope and system.** Name the target (a page, a flow, a component). Read the tokens, shared
   components and one neighboring screen, so fixes match what already exists. Name the stack and
   read its section in `references/stacks.md` now, so every check below uses its tools. Read
   `references/checklist.md`, `motion.md` and `copy.md` as well before the first fix: the
   checks are there, not here.
2. **Look.** Render the target at 320, about 768 and 1280 pixels wide and on a phone in
   landscape, in light and dark if it has both, and once at 200% zoom. Then tab through it with
   the keyboard, turn on reduced motion, and try the states it can reach: empty, loading, error,
   success, disabled, offline or slow, permission refused, very long text. Note what you see,
   and what the browser console reports.
3. **Check in order of impact.** Follow `references/checklist.md`. Give every confirmed finding a
   priority: **P0** blocks a task or loses data, **P1** fails a user group or WCAG AA, **P2**
   annoys and has a workaround, **P3** is polish only.
4. **Fix** every P0 and P1, and each P2 or P3 that costs a few lines, with the stack's own tools
   (Tailwind, React, Vue, Svelte, Angular, SwiftUI, Compose, Flutter, React Native and more).
   Motion follows `references/motion.md`, words `references/copy.md`.
5. **Prove it.** Render the same views again, repeat the keyboard path, and run the project's own
   checks and tests. Watch changed motion slowed down (the browser's animation speed at 10%). Then
   read your own diff: no console errors, debug output, dead code or unused styles left, and no
   change that no finding asked for. Fix what this look shows; a second look is allowed only for
   those fixes.
6. **Report** in the user's language, in the shape below.

## Report

```text
<status line: n fixed (P0 a, P1 b, P2 c), m open, what could not be checked>

| Priority | Where | Before | After | Why |
|---|---|---|---|---|
| P1 | settings.html, password field | placeholder as the only label | visible label above | label disappears while typing |

Needs you: <decisions only the user can make, or "nothing">
Checked: <widths, zoom, themes, keyboard, reduced motion, states, console, the project's checks>
```

The answer opens with this block; nothing comes before the status line. One row per finding,
fixed ones first, each cell a few words. Leave out a priority that has no findings. When nothing
needs fixing, the table becomes the line "No findings" and Checked still says what was looked at.
When the concept needs more than polish, say so in one line under the table.

## Example

❌ "Improved accessibility and modernized the design": new colors, a new font, cards around
every section, and the low-contrast hint text still unreadable.

✅ The same page and palette. The hint text moves from 3.1:1 to 5.2:1 through one token, the
clickable `div` becomes a `button` with a visible focus ring, the error says "Enter an email
address with an @", the dropdown opens in 180ms ease-out instead of 400ms ease-in, and the report
lists these four rows plus "Checked: 375 and 1280 px, light and dark, keyboard, reduced motion".
