# The token file

`brand/brand.tokens.json` follows the Design Tokens Format Module 2025.10 of the W3C Design
Tokens Community Group, the format that token tools such as Style Dictionary and Tokens Studio
read. It is one JSON file:

```json
{
  "$description": "Brand tokens of Example Co; theme.light and theme.dark hold the roles.",
  "color": {
    "$type": "color",
    "brand": {
      "500": { "$value": { "colorSpace": "oklch", "components": [0.6398, 0.1344, 56.92],
                           "hex": "#c8742c" } }
    },
    "neutral": { "…": "eleven steps like brand" }
  },
  "theme": {
    "light": { "$type": "color", "primary": { "$value": "{color.brand.600}" } },
    "dark":  { "$type": "color", "primary": { "$value": "{color.brand.400}" } }
  },
  "font": {
    "$type": "fontFamily",
    "display": { "$value": ["Fraunces", "Georgia", "serif"] },
    "body": { "$value": ["Source Sans 3", "system-ui", "sans-serif"] },
    "mono": { "$value": ["ui-monospace", "Menlo", "Consolas", "monospace"] }
  }
}
```

## Rules of the format

- A token is an object with `$value`; anything else is a group. `$type` on a group applies to
  every token inside it. `$description` may sit on either.
- A color's `$value` is an object: `colorSpace` (here `oklch`, or `srgb`), `components`, and
  `hex` as a fallback. The script reads `hex` first.
- A reference is the path in braces: `"{color.brand.600}"`. Roles are always references, so
  changing a step changes every role that uses it.
- Names never start with `$` and never contain `.`, `{` or `}`.
- Extra data that the format does not define goes under `$extensions` with a reverse-domain key.

## Themes

The two themes are the groups `theme.light` and `theme.dark` with the same role names. The
format's Resolver Module can express themes as separate files chosen by a modifier; split the
file that way only when a tool the project uses needs it: the ramps and fonts in one file, each
theme's roles in its own, and a `brand.resolver.json` whose `theme` modifier has the contexts
`light` and `dark`.

## The CSS

`build` writes `brand/brand.css` from the token file:

- Every ramp step as `--brand-500`, `--neutral-50` …, the fonts as `--font-display`,
  `--font-body`, `--font-mono`, and the light roles as `--color-surface`, `--color-text` … on
  `:root`.
- The dark roles twice: under `@media (prefers-color-scheme: dark)` on
  `:root:not([data-theme="light"])`, and on `:root[data-theme="dark"]`, so a page follows the
  system and a theme switch can still force either theme.
- `color-scheme` set for each theme, so form controls and scrollbars match.

Pages and charts use the roles (`var(--color-primary)`); a chart that needs a sequential scale
takes steps of one ramp in order. Never edit `brand.css` by hand: change the token file and
build again.
