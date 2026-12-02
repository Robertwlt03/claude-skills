# BRAND.md

The guide is for the people and agents who make the brand's next page, post or chart. It is
short (one to two screens), written in the user's language, and says what to do, not what the
brand "stands for".

## Shape

```markdown
# <Brand> brand kit

Use `brand.css` for every page; never copy hex values. To change a color, edit
`brand.tokens.json` and run `node brand/brand-tokens.mjs build brand/brand.tokens.json`.

## Colors
<one sentence on the brand color and where it is used as is>
| Role | Light | Dark | For |            (the roles, with hex values)
<the contrast table from the build output, or its lowest ratios and "all pass">
<notes: moved roles, related hues, light-only uses>
<for an existing project: old value → role, with near-duplicates merged into one>

## Type
<display face and body face, with fallbacks, weights in use, source and license>
<base size 16px or more, line height 1.5 for body text, a short type scale>

## Logo
<the files, which one on which background, clear space, smallest size, don'ts>

## Voice
<three to five rules, each with "we write" and "not" examples>
```

## Type

- At most two faces: a display face for headings and a body face for text; one face for both is
  fine. Add the monospace stack only for code and figures.
- An existing brand font is kept. Otherwise choose faces that fit the brand's world and are free
  to use on the web, such as faces under the SIL Open Font License, and name the license and
  where to get the files.
- Every face gets fallbacks that keep the line length close: a serif after a serif, a sans after
  a sans, ending in the generic family.
- Body text 16px or more with a line height of about 1.5 and lines of 60 to 75 characters;
  headings on a modest scale (about 1.25 per level); weights limited to the ones in use.
- Figures in tables use tabular numbers (`font-variant-numeric: tabular-nums`).

## Logo

Describe only files that exist. For each: the file, what it shows (word mark, sign, both), and
the backgrounds it is for. Then the rules:

- **Clear space**: free space on every side, measured in a part of the logo itself (for
  example the height of its first letter), so it scales with the logo.
- **Smallest size**: the width below which the logo is no longer legible, in pixels for screens
  and millimeters for print; below it, the sign alone or the name in text.
- **Backgrounds**: the dark version on light surfaces and the light version on dark ones; on
  photos only over a calm, even area with enough contrast; a 3:1 minimum against its background.
- **Never**: stretched or squashed, rotated, recolored outside the brand's colors, outlined,
  shadowed, rebuilt from another font, or placed on a busy background.

When there is no logo file, the guide says so and lists what is needed (an SVG of each version
for light and dark backgrounds); it never contains a drawn stand-in. The rules above still go in,
with starting values to confirm once the file exists: clear space the height of the name's first
letter, and a smallest size of 100px wide on screens and 25mm in print for a word mark, 24px for
a sign alone.

## Voice

Voice stays the same everywhere; tone changes with the situation (an error message is calmer
than a launch post). Write three to five rules, each one a behavior that can be checked, with
one sentence as the brand would write it and one as it would not, in the brand's language:

| Rule | We write | Not |
|---|---|---|
| Name the thing, then the benefit | "Fresh rye bread every morning from 6." | "Experience artisanal excellence." |
| Address the reader directly | "You can pick it up tomorrow." | "Customers are able to collect orders." |
| Numbers instead of adjectives | "Ready in 20 minutes." | "Lightning fast." |

- Derive the rules from the brand's own texts when there are any; quote one real sentence as an
  example of what works.
- Adjectives such as "friendly", "innovative" or "professional" are not rules: turn each into
  something a writer can do.
- Add how the brand writes its own name, how it addresses people (in German: du or Sie), and
  words it avoids.
