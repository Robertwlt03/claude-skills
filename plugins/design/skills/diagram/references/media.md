# Choosing the medium

Where the diagram will be read decides how it is made. Ask only if the place is unknown and the
project gives no hint; otherwise take the row that fits and say so.

| Read in | Medium | Theme comes from |
|---|---|---|
| An HTML page or a Claude Artifact | Inline `<svg>` written by hand (`svg.md`) | `currentColor` and the page's tokens |
| An artifact made from a type with its own diagram rules | What the type's instructions say | The type |
| A README or other Markdown on GitHub or GitLab, or docs built with Mermaid support | A ` ```mermaid ` block (`mermaid.md`) | The renderer's light and dark themes |
| Markdown whose renderer has no Mermaid (many package registries, plain viewers) | A committed SVG file shown with `<picture>` (below), or a text diagram | The file itself |
| A terminal, a commit message, a code comment | A text diagram in a fenced `text` block, plain ASCII arrows | Nothing to theme |
| Slides or a document tool | That tool's own shapes, or an SVG file | The tool |

Mermaid is the default for Markdown because the source stays readable and editable in the diff;
inline SVG is the default for pages because it needs no library and follows the page's theme.

## Standalone SVG files

An SVG file shown through `<img>` or `<picture>` is a separate document: it sees neither the page's
CSS nor its text color, `currentColor` falls back to black, it runs no script and loads nothing
external. So it carries its colors itself, either way:

- **One file with both themes**: a `<style>` inside the file with the light colors and an
  `@media (prefers-color-scheme: dark)` block with the dark ones. This follows the reader's system
  setting, which can differ from a theme chosen on the site.
- **Two files**, one per theme, switched by the page:

```html
<picture>
  <source media='(prefers-color-scheme: dark)' srcset='docs/flow-dark.svg'>
  <img src='docs/flow-light.svg' alt='The claim of the diagram, in one sentence.'>
</picture>
```

The `alt` text states the claim. Fonts are a generic family (`system-ui, sans-serif`), since an
image cannot load web fonts.
