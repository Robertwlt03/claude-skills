# Typefaces by character

Choose a face like an object from the subject's world: what would its sign, label, ticket or
cover be set in? The lists below are sorted by character, not by industry, so they widen the
choice instead of prescribing one. Every face here is free for commercial use. All of them were
checked in November 2026.

## Where they come from

- **Google Fonts** (SIL Open Font License): on a public site, download the files and serve them
  from the site itself, because loading them from Google sends every visitor's IP address there,
  which a German court found unlawful without consent (Munich Regional Court, 2022). The css2 API only in a
  Claude Artifact, where it is the only font host allowed, or when the project already loads fonts
  that way; then the report says so.
- **Fontshare** (ITF Free Font License, free for personal and commercial use; the license ships
  with the download): serve the downloaded files from the site itself as well; in an
  Artifact, embed the font file as a data URI.
- Files beside the page are also the faster choice: a slow font host holds back the first picture
  for seconds. Chrome loads them from disk on a double-click too; where another browser refuses,
  embed them.
- A paid or "personal use only" face (common in font showcases on social media) goes in only
  when the user owns a license; otherwise name it as an option in the report and use a free face
  with the same character.

## Display faces

| Character | Google Fonts | Fontshare |
|---|---|---|
| Condensed, poster, signage | Big Shoulders Display, League Gothic, Anton, Antonio, Bebas Neue, Saira Extra Condensed, Barlow Condensed | Panchang (wide, for contrast) |
| Bold grotesque with a voice | Bricolage Grotesque, Schibsted Grotesk, Familjen Grotesk, Host Grotesk, Funnel Display, Archivo (variable width) | Clash Display, Cabinet Grotesk, General Sans |
| Classic and high-contrast serif | Bodoni Moda, Libre Caslon Display, Gloock, Young Serif, Instrument Serif, Abril Fatface | Zodiak, Gambetta, Boska, Erode |
| Loud, playful, rounded | Climate Crisis, Rubik Mono One, Bagel Fat One, Shrikhand, Dela Gothic One, Unbounded, Tilt Warp, Ultra | Chillax |
| Signs, neon, retro tech | Bungee, Monoton, Righteous, Bruno Ace | – |
| Hand, brush, marker | Permanent Marker, East Sea Dokdo, Rock Salt, Caveat, Kalam | – |

## Text faces

| Character | Google Fonts | Fontshare |
|---|---|---|
| Neutral and calm | Figtree, Onest, Geist, Hanken Grotesk, Public Sans | Satoshi, Switzer, General Sans |
| Bookish and warm | Literata, Source Serif 4, Petrona, Spectral | Sentient |
| Sturdy slab | Zilla Slab | – |

## Seen in font showcases, and the free face with that character

Most faces in font showcases on social media are paid or free for personal use only. When a
user names one and has no license, use the free face with the same character and name the
original in the report.

| Showcased face (license) | Character | Free face to use |
|---|---|---|
| Pionare (paid) | futuristic, extended | Unbounded, Panchang |
| Chaerin (paid) | modern condensed sans | Big Shoulders Display, Antonio |
| Garside, Ivar Display Condensed (paid) | high-contrast display serif | Bodoni Moda, Gloock (neither is condensed; set them tighter rather than faking a condensed cut) |
| Ghellis (personal use only) | elegant script | Pinyon Script, Italiana |
| Meloki, Leafy Joy, Spanik (paid or personal only) | playful, rounded, bouncy | Bagel Fat One, Shrikhand, Chillax |
| Pixelr (paid) | pixel | Pixelify Sans, Silkscreen |
| Megazoid, ABC Paloma (paid) | bold geometric display | Dela Gothic One, Rubik Mono One |
| Larish Alte (paid) | blackletter-inspired | UnifrakturMaguntia |

Bruno Ace, East Sea Dokdo, League Gothic, Bodoni Moda and Anton, common in "cinematic" lists,
are already free on Google Fonts.

## Numbers, code, measurements

JetBrains Mono, Martian Mono, Geist Mono, Red Hat Mono, Spline Sans Mono (all Google Fonts).

## Pairing

- One display face with a point of view, one calm text face; a monospace only for data.
- Contrast the roles: condensed display with a wide or neutral text face, a high-contrast serif
  with a plain grotesque, a loud rounded display with a quiet sans.
- Load only the weights the page uses, with `font-display: swap` and a fallback stack of the same
  kind (a condensed face falls back to `Impact, "Arial Narrow", sans-serif`, a serif to
  `Georgia, serif`).
- A face from `tokens.md`'s list of reflex choices still needs its own reason, even when it would
  fit a row here.
