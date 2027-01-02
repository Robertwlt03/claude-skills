# Languages and subtitles

Contents: longer words, subtitles.

## Longer words

Short words grow the most. The average growth from English into European languages, as IBM's table
at the W3C gives it, as total length against the English one:

| English characters | Up to 10 | 11 to 20 | 21 to 30 | 31 to 50 | 51 to 70 | Over 70 |
|---|---|---|---|---|---|---|
| Total length | 200 to 300 % | 180 to 200 % | 160 to 180 % | 140 to 160 % | 131 to 140 % | 130 % |

So "text made 30 % longer" proves paragraphs and passes buttons that break. Test buttons and tabs at
**twice** the length, with one long word that cannot wrap ("Benachrichtigungen"), and with the
real German as soon as it exists.

- `ui-measure.mjs`, `uiDump(name, { stretch: true })` and, in Roblox, `{ stretch = true }` lengthen
  every text by the lower end of this table, with accents, measure, and put it back. That
  finds boxes that are too small before a translation exists. It does not replace the real one.
- Order of repair: let the box grow, wrap to two lines, shorten the wording in that language, and
  only then a smaller size, never under the limit for that screen.
- No sentence glued together from parts: word order and plurals differ. One key per whole sentence,
  named places for values.
- Text in pictures is not translated. Names of players and brands are switched off from it.
- The font must have the letters: German umlauts, Polish and Turkish ones, a real font for Japanese. An
  empty box in a screenshot is a finding.
- Numbers, dates and button names come from the language too, not only the sentences.
- Check every screen once in the longest language, with the largest text, on the smallest screen,
  all at the same time.

## Subtitles

They are interface as well: the same sizes, a plate behind them, the speaker's name, and no HUD
element on top of them in a fight. Put them into the slot table.
