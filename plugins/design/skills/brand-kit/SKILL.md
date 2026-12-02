---
name: brand-kit
description: Writes a brand's basics down once, so every later page, document and chart can use them. It turns one brand color (or the colors a project already uses) into tokens for light and dark (the brand ramp, tints, neutrals, success, warning, danger and info) and checks every text and control pair against the WCAG contrast ratio with a script, then picks typefaces with fallbacks, states how the logo is used, and puts the voice into a few rules. It delivers a token file in the W3C Design Tokens format, CSS custom properties built from it, and a short guide, BRAND.md. Use it whenever a brand, a company or a project needs its colors, fonts, logo rules or tone written down, such as "make a brand kit from our color", "set up our brand colors with a dark mode", "write down our brand so all pages look the same" or "Markenfarben und Schriften festlegen", even when the user does not name the skill. Not for designing the look of one page or app, not for drawing a logo, and not for auditing a finished page.
---

# Brand kit

A brand kit is the short list of decisions that make everything a brand puts out look and sound
like the same sender: its colors, its typefaces, how its logo appears, and how it talks. This
skill writes those decisions down once, in files that later work reads instead of guessing:
`brand/brand.tokens.json`, `brand/brand.css`, `brand/BRAND.md`, and the script that rebuilds
the CSS, `brand/brand-tokens.mjs`.

## Ground rules

- **What exists wins.** A brand color, logo, font or token file the user or the project already
  has is the starting point; invent only what is missing, and say what you invented.
- **Defaults, not questions.** Decide the rest yourself and name your choices. Ask only when
  there is no brand color anywhere (not in the request, the project's styles, or a logo file).
- **Colors are computed, never judged by eye.** Every ramp comes from the script and every pair
  a role implies passes its contrast check before the kit is done.
- **The brand color stays as given.** It sits in its ramp unchanged; when it fails a role, such
  as a button with white text, the role takes another step, never a changed brand color.
- **Real assets only.** Never draw, trace or redesign a logo; the guide describes the files that
  exist and lists what is missing.
- **Files in the project, nothing further.** Write the kit's four files; commit, push, publish
  or send nothing unless the user asks.

## Steps

1. **Collect what exists**: the brand color, logo files (SVG first), fonts, and colors already
   in styles, a Tailwind config or a token file. For an existing project, follow "Taking colors
   from a project" in `references/color.md`.
2. **Start the token file** from the brand color:
   `node scripts/brand-tokens.mjs init "#rrggbb" > brand/brand.tokens.json`, with the script's
   path inside this skill's folder. Read
   `references/token-file.md` for its shape. A color the project already uses for a role (its
   text color, say) becomes its own token under `color`, and the role points at it.
3. **Choose the typefaces**: a display face and a body face at most, each with fallbacks, plus
   a monospace stack, following `references/guide.md`. Put them in the `font` group.
4. **Check and build**: `node scripts/brand-tokens.mjs build brand/brand.tokens.json`. It prints
   every pair in both themes and writes `brand/brand.css` only when all pass, with a copy of
   the script beside it, so the kit can be rebuilt without this skill. Fix a failing pair
   as `references/color.md` says, by moving the role to another step, and build again.
5. **Write BRAND.md** from `references/guide.md`: colors with the check table, which old values
   of the project map to which role, type, logo use with clear space and smallest size (even
   before a logo file exists), and three to five voice rules with examples in the brand's own
   language.
6. **Look once**: render a small sample (a heading, body text, a button, a link, an alert) with
   `brand.css` in both themes, if the session can show a page, and fix what looks wrong.
7. **Report** in the user's language, in the shape below.

## Report

```text
Brand kit in brand/: brand.tokens.json, brand.css, BRAND.md, brand-tokens.mjs
Brand color: <hex> at <ramp step>; primary <hex> in light, <hex> in dark (<why, if moved>)
Contrast: <n> pairs checked in both themes, all pass (lowest <ratio> for <pair>)
Type: <display face> / <body face>, <source and license>
Logo: <files described | missing: what the guide asks for>
Invented: <what was not given and was chosen, in one line>
```

## Example

❌ A palette of five hex values picked by eye, the brand orange used for button text at 2.9:1,
dark mode made by inverting the colors, a logo redrawn as an SVG, and a voice section that says
"friendly, professional, innovative".

✅ A token file whose brand ramp keeps `#c8742c` at step 500 and makes step 600 (`#a25500`)
the light button color, because light text on the brand color reaches only 3.5:1; 46 pairs
checked in both themes; two typefaces with fallbacks; a logo section that names `logo.svg` with
its clear space and smallest size; and four voice rules, each with a sentence as the brand would
write it and one as it would not.
