# A look made for the subject

Most generated pages look alike because nobody chose anything. Choose, from the subject.

## Tokens

- **Colors:** 4 to 6 named tokens: ground, surface, ink, muted ink, one accent, and at most one
  marker color for highlights. Tint the neutrals slightly toward the accent instead of pure gray.
  Semantic colors (good, warning, problem) are separate from the accent.
- **Type:** a display face with character, used for headings only, and a calm body face. Load
  them from Google Fonts with a real fallback stack. A monospace face only for code, commands
  and measurements.
- **Layout:** one sentence above the tokens that says how the page is built, for example
  "contents rail, reading column, sources in the margin".

## Both themes

```css
:root { --ground: …; --ink: …; --accent: … }  /* every token, light values */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) { --ground: …; --ink: …; --accent: …; color-scheme: dark }
}
:root[data-theme="dark"] { --ground: …; --ink: …; --accent: …; color-scheme: dark }
body { background: var(--ground); color: var(--ink) }
```

Give the dark theme its own care: keep contrast at 4.5:1 for body text, and check that the accent
still reads on the dark ground.

## Defaults to avoid

Each is fine when the user asks for it, and a sign of not choosing when nobody did:

- warm cream ground with a serif display and a terracotta accent
- near-black ground with one acid green or orange accent
- a purple-to-blue gradient hero, gradient text, glass and blur as decoration
- the same rounded card with the same shadow around every block
- one word of a headline set in the accent color, and a row of big-number tiles when the numbers
  are not the point of the page
- a small capitalized label above every heading, section numbers on content that is not a
  sequence, emoji as icons, an arrow glued to every link

## Reading pages

A reading column of 60 to 75 characters at about 17px, headings with `text-wrap: balance`, more
space above a heading than below it, a contents list that marks where the reader is, and sources
next to the claims they support. Put the one memorable element in one place, such as the
masthead, and keep the column calm.

## Words

Write plainly, in active voice, as the reader would say it. Buttons name their action ("Read
aloud", "Stop"). An error says what happened and what to do next.
