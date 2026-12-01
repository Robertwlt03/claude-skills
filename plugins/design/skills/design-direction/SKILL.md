---
name: design-direction
description: Use before building any new web page, landing page, website, app screen, dashboard or tool interface, in any language and however small, and when a look is to be replaced or something looks generic, templated or AI-made, such as "build a landing page for our gym", "kannst du mir eine landingpage bauen", "we need a page for our club where people can sign up", "design the dashboard our team uses" or "this looks like every AI site", even when the user does not name the skill. It sets the visual direction first, so the result looks made for its subject instead of generated. It decides what the surface is for, names the look its category always ships, drafts three directions from the audience's own world and commits to the strongest, writes it down as tokens and one signature move, builds it with full commitment and its own drawn assets, and has the result judged by a fresh reviewer before it reports. Not for polishing an interface that already has its look, and not for slide decks.
---

# Design direction

Generated interfaces look alike because nobody decided anything: the defaults decided. This
skill decides on purpose, from the subject and its audience, writes the decision down before the
first component exists, builds it without softening it, and lets a fresh pair of eyes judge it.

## Ground rules

- **What exists wins.** The user's own words come first, then the project's design system,
  brand or DESIGN.md, then your choices. Extend an existing look; replace it only when asked.
  When asked to replace one, the old look is what to move away from, not a draft to polish.
- **Defaults, not questions.** Decide the mode, the direction and the tokens yourself and say in
  a few lines what you chose and why. Ask only when the request names two incompatible things.
- **Familiar is allowed when asked.** When the user wants the look of their category, build the
  category standard at full craft, with two or three named products as the bar.
- **Your first idea is the average.** The first palette, face and layout that come to mind are
  what every model ships for this subject. Treat them as spent and look further.
- **Real content, no invented facts.** Prices, customers, numbers and promises come from the
  user. Demonstration content is authored at full quality and marked as an example; the report
  lists what to replace.
- **Nothing leaves the machine** unless the user asks: no commit, push, deploy or publish.

## Steps

1. **Read what is true.** Tokens, components, brand files, DESIGN.md, neighboring screens, the
   stack, and the facts the user gave.
2. **Name the mode** from the surface: **read** (understand), **operate** (get a task done),
   **persuade** (decide and act), **experience** (the work itself is the point). Persuade and
   experience get full commitment; read and operate show ambition as precision and restraint.
3. **Name the subject:** what this thing does that others do not, who uses it and in what real
   scene (where, when, under what light), and the one job of this surface.
4. **Name the rut:** the page this category always ships and its predictable opposite, using
   `references/defaults.md`. Both are off the table unless the user asks for them.
5. **Draft three directions** with `references/world.md`, each from a different material of the
   audience's world, each with its first screen and signature move. Weigh them on two questions
   only: would this audience recognize itself, and does the visitor understand the product at
   once? Commit to the strongest, take the one discipline the runner-up does better, and write the
   decision down before any code, following `references/tokens.md`, with faces chosen from
   `references/fonts.md` and, on persuade and experience pages that move, the moment planned with
   `references/motion.md`:

   ```text
   Direction: <the world, in one line>
   First screen: <what is where, at what scale, and where the main action sits>
   Signature move: <the one thing only this interface does>
   Color: <strategy, then 4 to 6 world colors as roles with text colors, plus states and ring>
   Type: <display, body, and a utility face if needed, with fallbacks>
   Layout: <one sentence, plus the spacing and radius scale>
   Motion: <the one orchestrated moment, and where there is none>
   Bar: <two real sites whose level of finish this has to reach>
   Risk: <the honest weak spot of this direction>
   ```

   Before any code, test the block: could someone guess this look from the category alone, or
   from the category plus "avoid the usual"? If yes, it is a rut or its opposite; go back to the
   world.

6. **Record the tokens** in the project's format (CSS variables, a theme file, Tailwind config);
   in a single page, the token block at the top of its styles. DESIGN.md comes after the review
   (step 10), from what was built.
7. **Build with full commitment**, following `references/build.md`, with the words written first
   as `references/copy.md` says: tokens only, every control in the direction's vocabulary and all
   its states, the first screen as a thesis, the subject shown at work, real
   photographs for places and products (`references/photos.md`: the user's own, else licensed and
   credited stand-ins), the world's own drawings for the rest, and one detail that lives on real
   data.
8. **Look once**, at about 375 and 1280 pixels, light and dark, by keyboard (without a browser
   tool, take headless screenshots). Let entrance motion finish (or turn it off) before each
   capture, open every image, and take it again when it is blank or half loaded. Drive the states
   too: hover, focus, open menus, an error, an empty list, an overlong name. Then, with or
   without screenshots, go through the search list in `references/defaults.md` and the first
   screen rules in `references/copy.md` against the built source, item by item (search the file
   for each one), and check that every form shows its error, sending and done states. Fix every
   hit together with overflow, contrast below 4.5:1, missing focus and tap targets under 44px.
9. **Fresh review.** When subagents are available, give a new one only the request, the direction
   block, the screenshot paths, `references/defaults.md` and `references/copy.md`, and ask: does
   the first screen pass the memory test, does every promise of the block show in the
   screenshots, which defaults and generated words are left? Without subagents, do the same pass
   yourself as if seeing the page for the first time. With no screenshots at all, the reviewer
   reads the built files instead, and the report says the review was code-only. Fix what it
   finds in one batch, look once more, and stop.
10. **Write DESIGN.md** in a project, as `references/tokens.md` says. Written from the result, it
    describes the page instead of defending the plan.

## Report

The answer opens with this block, its labels in the user's language; nothing comes before it:

```text
<where it is: file, route or link, and how to open it>
Direction: <world> | Signature move: <move> | Mode: <mode>
Why: <one or two sentences tying the world to the audience and the job>
Runner-up: <the second direction in one line, and what was taken from it>
Tokens: <where they live (DESIGN.md, theme file)>
Replace before launch: <example content, stand-in photographs with the shot to take, or "nothing">
Review: <what the fresh review found and what was fixed> | not checked: <what and why>
Risk: <the honest weak spot>
```

## Example

❌ A public pool's site with a blue gradient hero, a photo of a smiling swimmer, rounded white
cards for "Opening hours", "Prices" and "Courses", and a wave emoji.

✅ The pool's world is its lane rope, the tiled depth markings on the pool edge and the
timetable board at the entrance. Tile white with lane-rope red and deep pool green as the
committed color, a display face cut like painted depth numerals, a signature move that shows
today's lanes like the board, with the lanes reserved for clubs blocked out live, and a button
that reads "Book a lane". The fresh review found the course list still in default cards; it now
runs as lanes too. The report names the drawn stand-ins to replace with photographs.
