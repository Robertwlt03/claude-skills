# Tokens

Tokens are the direction in a form code can follow. Every color, size and duration in a
component comes from one of them.

## Color

Name colors by role, and give each its text color ("on" color), so text on it is always
readable:

| Role | Used for | Needs |
|---|---|---|
| ground, on-ground | the page | body text on it at 4.5:1 or more |
| surface, on-surface | panels, cards, inputs | a visible step from the ground |
| muted | secondary text, hints | 4.5:1 on ground and surface |
| accent, on-accent | the main action, the current place, the signature move | 3:1 against its surroundings |
| rule | borders and dividers | visible in both themes |
| danger, warning, success, each with its on color | states only | never the accent |
| ring | keyboard focus | 3:1 against what it surrounds |

- Choose a strategy before the colors: **restrained** (tinted neutrals and one accent, usual for
  read and operate), **committed** (one saturated color owns 30 to 60 percent of the page),
  **full** (three or four named colors with roles) or **drenched** (the page is the color).
  Persuade and experience pages may take the bolder ones; color then owns whole regions, not
  accents scattered over a neutral ground.
- Light or dark is never a default: write one sentence about the real scene (who, where, under
  what light) and let it decide.
- Take the colors from the world, not from the product category. Warm, family, craft and bookish
  subjects come out as cream, paper and lamplight on every model: treat that palette as spent and
  start from the world's saturated materials (its paint, cloth, tiles, signs).
- In a restrained or committed palette, spend roughly 60 / 30 / 10: ground, the second color, the
  loud one. The loud tenth is what people remember.
- Tint the neutrals slightly toward the world's color instead of pure gray.
- Design dark mode as its own palette: lighter, less saturated tones of the same hues, a ground
  that is not pure black, borders that stay visible. Measure contrast again; never invert.
- In CSS, every token gets its light value on `:root` and its dark value under
  `@media (prefers-color-scheme: dark)` (and under `[data-theme="dark"]` when the page has a
  theme switch). Components use only `var(--…)`.

## Type

- **A display face** with the world's character, for headings and the signature move only.
- **A body face** that is calm at 16 to 18px, with good figures for numbers.
- **A utility face** (monospace) only for code, data and measurements, never as decoration.
- Make the roles clearly different; two similar sans-serifs read as a mistake.
- Load fonts from where the project already does (Google Fonts, self-hosted), always with a real
  fallback stack, and with `font-display: swap`.
- Choose faces like objects from the subject's world. Working screens are well served by system
  stacks and workhorse faces; persuade and experience pages want a face with a point of view.
- These faces are what generated pages reach for: Inter, Roboto, Poppins, Open Sans, Space
  Grotesk, Space Mono, IBM Plex, DM Sans, DM Serif, Outfit, Plus Jakarta Sans, Instrument Sans,
  Syne, Fraunces, Playfair Display, Cormorant, Lora, Crimson and Newsreader. Using one needs a
  reason no other face could meet; "books want a serif" or "tech wants a mono" is not one.
- One scale with a fixed ratio, about 1.2 for working screens and 1.25 to 1.333 for reading and
  persuading pages, for example 13, 16, 20, 25, 31, 39. Body line height about 1.5, headings 1.1
  to 1.2, display text at most about 6rem, unless the page type's entry (`page-types.md`) says
  otherwise; only the one display word of a layered first screen (`depth.md`) is far larger.
- Running text 65 to 75 characters wide, never past 80; letter spacing never tighter than
  -0.04em; `text-wrap: balance` on headings and `pretty` on paragraphs.

## Space, shape, depth

- Spacing from one scale based on 4 or 8 (4, 8, 12, 16, 24, 32, 48, 64). Tight inside a group,
  generous between groups.
- Radius by role, not one value for everything: controls, panels and the page frame may differ,
  and some worlds want none.
- Shadows from a scale of two or three steps with a real offset and soft blur, only where
  something sits above something else.

## Motion

Name two durations and two easings and use nothing else: a short one (about 150ms) for presses
and hovers and a longer one (about 250ms) for panels and dialogs; ease-out
(`cubic-bezier(0.23, 1, 0.32, 1)`) for things arriving, ease-in-out for things moving. Under
reduced motion, keep opacity and color changes and drop movement.

## DESIGN.md

In a project, write the direction block, the token values and three to five rules a newcomer
must keep (where the signature move may appear, which roles the accent plays, what never gets a
shadow). Keep it under a page: it is read before every change.
