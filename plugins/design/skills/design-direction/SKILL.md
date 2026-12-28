---
name: design-direction
description: Use before building any new landing page, sign-up page, web page, app screen or dashboard, however small, for a bakery, school or club too, and when something looks generic or AI-made, such as "build a landing page for our gym" or "this looks like every AI site". Shows three real first screens to pick from, then builds the chosen one with a clear order and menu, its own tokens, the kind of pictures its page type needs and tested motion, and has it reviewed fresh. Not for a local business's complete website, polishing an existing look or slides.
---

# Design direction

Generated interfaces look alike because nobody decided anything: the defaults decided. This
skill decides on purpose, from the subject and its audience, writes the decision down before the
first component exists, builds it without softening it, and lets a fresh pair of eyes judge it.

## Ground rules

- **What exists wins.** The user's own words come first, then the project's design system,
  brand or DESIGN.md, then your choices. Extend an existing look; replace it only when asked.
  When asked to replace one, the old look is what to move away from, not a draft to polish.
- **One question, with pictures.** The user picks the direction from three real first screens;
  mode, tokens, type and tools you decide yourself. When the user says to decide, or nobody can
  answer, commit alone and go on.
- **Familiar is allowed when asked.** When the user wants the look of their category, build the
  category standard at full craft, with two or three named products as the bar.
- **Clear before striking.** Visitors find what they came for within one menu click and one
  screen. Order, menu and sizes come first; the look serves them.
- **The whole round, unasked.** Sort, get the best pictures, build, look at every screen enlarged,
  fix, look again. The user should not have to ask for better pictures, a menu or a second look.
- **Your first idea is the average.** The first palette, face and layout that come to mind are
  what every model ships for this subject. Treat them as spent and look further.
- **Real content, no invented facts.** Prices, customers, numbers and promises come from the
  user. Demonstration content is authored at full quality and marked as an example; the report
  lists what to replace.
- **Nothing leaves the machine** unless the user asks: no commit, push, deploy or publish.

## Steps

1. **Read what is true.** Tokens, components, brand files, DESIGN.md, neighboring screens, the
   stack, and the facts the user gave. Then read this skill's `references/world.md`,
   `defaults.md` and `tokens.md` now, before any decision. The other references are read at the
   step that names them.
2. **Name the mode** from the surface: **read** (understand), **operate** (get a task done),
   **persuade** (decide and act), **experience** (the work itself is the point). Persuade and
   experience get full commitment; read and operate show ambition as precision and restraint.
   Then name the **type of page** in `references/page-types.md`: its entry says what leads, which
   pictures fit (photo, render, drawing, interface, none), how much moves and what stays out.
3. **Name the subject:** what this thing does that others do not, who uses it and in what real
   scene (where, when, under what light), and the one job of this surface.
4. **Name the rut:** the page this category always ships and its predictable opposite, using
   `references/defaults.md`. Both are off the table unless the user asks for them.
5. **Draft three directions** with `references/world.md`, each from a different material of the
   audience's world, each with its first screen and signature move. Weigh them on two questions
   only: would this audience recognize itself, and does the visitor understand the product at once?
   **Show them** as `references/choice.md` says, with your recommendation, and wait for the answer;
   or commit to the strongest alone when that file says so. Take the one discipline the runner-up
   does better, and write the decision down before building the page, following
   `references/tokens.md`, with faces chosen from `references/fonts.md` and, on persuade and
   experience pages that move, the moment planned with `references/motion.md` (and
   `references/gsap.md` once it uses GSAP):

   ```text
   Direction: <the world, in one line>
   First screen: <what is where, at what scale, and where the main action sits>
   Signature move: <the one thing only this interface does>
   Color: <strategy, then 4 to 6 world colors as roles with text colors, plus states and ring>
   Type: <display, body, and a utility face if needed, with fallbacks>
   Lettering: <the name in which material, or "plain" with the reason>
   Pictures: <the means its page type asks for, the lead picture, its light, and how it is made>
   Structure: <the menu, and the sections in order, each with the form its content takes>
   Layout: <container, spacing and radius scale>
   Motion: <the one moment, its technique, scroll pixels per frame, and where there is none>
   Bar: <two real sites whose level of finish this has to reach>
   Risk: <the honest weak spot of this direction>
   ```

   Test the block: could someone guess this look from the category alone, or from the category plus
   "avoid the usual"? If yes, it is a rut or its opposite; go back to the world.

6. **Record it:** the tokens in the project's format (CSS variables, a theme file, Tailwind
   config), or in a single page the token block at the top of its styles. Whenever you build more
   than one file or work in a repository, also write a DESIGN.md beside them now, with the block,
   the tokens and the rules in `references/tokens.md`; step 10 brings it in line with what was
   built.
7. **Build in this order:** the sections and the menu as `references/structure.md` says, with
   plain fields where pictures will stand, the lead picture (`references/render.md` for anything
   rendered, `references/lettering.md` when the name is made of the subject's material), the
   still page, then motion. Follow `references/build.md` and `references/depth.md`, with the
   words written first as `references/copy.md` says: tokens only, every control in the
   direction's vocabulary and all its states, the first screen as a thesis, the subject shown at
   work, real photographs for places and products (the user's own, else stand-ins as
   `references/photos.md` allows), the world's own drawings for the rest, and one detail that
   lives on real data. Before writing the
   file, hold the draft against this list:

   - The headline says what this is and for whom; one hard fact and the main action, named by
     what it does and in working form, are on the first screen. No slogan headline.
   - Every fact comes from the user; anything else is marked as an example.
   - Every form shows an error next to its field in words, a sending state, and a done state
     named like the action ("Reserve a place", then "Place reserved"). A form that is not connected
     yet never reports success: the done state shows only after a real answer from the server. Until
     then the action leads to a phone number or mail address the user gave, and the report names
     the missing connection. On an example page the done state says that nothing was sent.
   - None of these unless the user asked: capitals above headings, meta text joined by ` · `,
     "WORD — fragment" labels, `#111` as black, `#d97757`, hard shadows without blur,
     monospace outside code, gradient text, the same card around every block.
8. **Run the tell check** on what you built:
   `bash <this skill's folder>/scripts/tells.sh <the built HTML and CSS files>`. It lists every
   generated-looking detail it finds by line; fix each hit the user did not ask for and run it
   again until it prints "no hits" or only what the world really needs (say which in the report).
   **Then look once**, at about 375 and 1280 pixels and on a phone held sideways (844x390), light
   and dark, by keyboard. This photographs the page along the scroll and puts the stills on one
   sheet:

   ```bash
   node <this skill's folder>/scripts/scroll-stills.mjs <page> <a folder outside the project> \
     --size 375x812 --dark
   ```

   Open the sheet, then every still at full size, and check them against the ends of
   `references/structure.md` and `references/depth.md`. When the page moves, add three separate
   runs, each into its own folder: `--calm`, then `--no-script`, then `--block cdn.jsdelivr.net`.
   Every text and picture must still be there. Drive the states too: hover, focus, open menus, an
   error, an empty list, an overlong name. Check what the script cannot see (a heading with one word
   set apart, the page ground, identical blocks; see `references/defaults.md`) and fix it together
   with overflow, contrast below 4.5:1, missing focus and tap targets under 44px.
9. **Fresh review.** When the Agent tool is available, start a new subagent. Give it only the
   screenshots first and let it write down what the page is for and what its idea is; a mismatch is
   the first thing to fix. Then give it the request, the direction block, `references/defaults.md`
   and `references/copy.md`, and ask: does the first screen pass the memory test, does every promise
   of the block show in the screenshots, which defaults and generated words are left? Without
   subagents, do the same pass yourself as if seeing the page for the first time. With no
   screenshots at all, the reviewer reads the built files instead, and the report says the review
   was code-only. Fix what it finds in one batch, look once more, and stop.
10. **Update DESIGN.md** to what was built, so it describes the page instead of
    defending the plan.

## Report

The answer opens with this block, its labels in the user's language; nothing comes before it:

```text
<where it is: file, route or link, and how to open it>
Direction: <world> | Signature move: <move> | Mode: <mode>
Why: <one or two sentences tying the world to the audience and the job>
Runner-up: <the second direction in one line, and what was taken from it; who chose>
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
