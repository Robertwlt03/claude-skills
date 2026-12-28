# The page

## Order: what visitors came for

Most visitors arrive from a map or a search on a phone and want one of four things: is it open,
where is it, how do I call or book, does it offer what I need. The page answers them in this order:

1. **Header**: the name (as text or the supplied logo with the name as its `alt`), and at phone
   width nothing else that pushes the content down. No hamburger menu for a one-page site; three
   to five links named like the sections, on phones in one row that scrolls sideways.
2. **Hero, first screen at 375 px**: one line on what the business is and where ("Backhaus in
   Augsburg-Pfersee"), today's status when a small script works it out from the hours in the
   shop's own time zone (without the script the hours stand there instead, never a fixed "open
   now" that goes stale), and the two main actions as large links: **Anrufen** (`tel:`) and
   **Route** (directions link), or **Tisch reservieren** / **Termin buchen** when a booking way
   exists. One primary action, one secondary.
3. **Opening hours**: a table, one row per weekday, closed days written as "geschlossen" (never
   an empty cell); holidays and breaks with dates in a notice above the table. Times always with
   minutes (`8:00–12:00`, not `8–12 Uhr`), as in the markup.
4. **Offer**: what it sells or does, in the owner's words: short groups, prices only as given.
5. **Address and directions**: the postal address in `<address>`, a directions link, how to get
   there as given (parking, transport, step-free entrance), and a static map only on request.
6. **Contact**: phone, e-mail, booking; the same order and wording as in the hero.
7. **Footer**: name, address and phone again (written exactly as above), links to the Impressum and
   the privacy policy, and nothing else.

A practice adds what patients need (insurance accepted, how to get an appointment, emergency
number as given); a restaurant adds the menu (an HTML list, not a PDF) and reservations; a club
adds training times, where, and how to join; a craftsman adds the area served and how to get a
quote. All from facts; missing ones are placeholders.

## Maps without tracking

An embedded map from a map service loads its scripts, fonts and cookies before any consent and
sends the visitor's IP address to that service. By default:

- Link to directions instead: `https://www.openstreetmap.org/directions?to=<lat>,<lon>` when the
  coordinates are given, or a map search for the address:
  `https://www.google.com/maps/search/?api=1&query=<encoded address>`; label the link with where
  it goes ("Route in Google Maps", "Karte bei OpenStreetMap").
- When the user asks for a map on the page, use a static image they supply or the click-to-load
  pattern: a button that says which service loads and what that means, and the `<iframe>` (with a
  `title`) only after the click. Record it for the privacy policy in the report.

## No heavy dependencies, no tracking

- Plain HTML and one CSS file (or a `<style>` block), no framework, no build step, no JavaScript
  unless a feature needs it (today's status, the one moment of the look), and then a few lines
  inline. Without the script every fact is still there.
- Fonts: the system font stack, or a font file the user supplies or that is self-hosted under an
  open license (`font-display: swap`, WOFF2, one or two weights). Never a font loaded from a font
  service's servers: in Germany a court held in 2022 that this passes the visitor's IP address
  without a legal basis.
- No analytics, pixels, chat widgets, cookie banners, social feeds or embedded videos by default.
  A site that sets no cookies and loads nothing from other hosts needs no consent banner. If the
  user asks for one of these, add it and say in the report that it needs a consent step and a
  part in the privacy policy.
- Images: photographs only as supplied, and pictures of the goods made as `look.md` says; resized to at most twice their display width, WebP or AVIF with
  a JPEG fallback where needed, `width` and `height` set, `loading="lazy"` below the first screen,
  `fetchpriority="high"` on the hero image. Below 300 KB for the whole first screen is a fair aim.

## Accessibility: WCAG 2.2 AA

- `<html lang>` set to the page's language; `<title>` set; landmarks (`header`, `main`, `footer`,
  `nav` for the anchor links); one `h1`, headings in order; a skip link to the main content.
- The hours as a real `<table>` with a `<caption>` and `<th scope="row">` for the days; the address
  in `<address>`; phone numbers as `tel:` links whose text is the number itself or "Anrufen" with
  the number next to it.
- **Contrast (1.4.3, 1.4.11)**: 4.5:1 for text, 3:1 for large text (24 px, or 18.66 px bold),
  controls and focus rings, computed, not judged by eye. Ratio = (L1 + 0.05) / (L2 + 0.05) with
  the relative luminance L of each color: channel c = value / 255, linear
  `c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ^ 2.4`, L = 0.2126 R + 0.7152 G + 0.0722 B.
  Write the computed ratio of every pair into the report or a comment beside the tokens.
- **Target size (2.5.8)**: at least 24 × 24 CSS px; make the call and route buttons 44 px high.
  Links inside a sentence are exempt, but links that stand alone (the phone in the contact list,
  Impressum and privacy policy in the footer) need padding or line height to reach 24 px.
- **Focus (2.4.7, 2.4.11)**: a visible focus ring on every link and button
  (`:focus-visible`, 2 px, 3:1 against its background), never hidden behind a sticky header
  (`scroll-padding-top` when the header sticks, or no sticky header at all).
- **Reflow (1.4.10) and text spacing (1.4.12)**: no horizontal scrolling at 320 px; layout in
  `rem` and `ch`, no fixed heights on text boxes; text resizes to 200 %.
- **Consistent help (3.2.6)**: phone and e-mail sit in the same place in the footer on every page.
- Links say where they go ("Route zum Backhaus in Google Maps", not "hier"); a link that opens
  another site or app says so when it is not obvious.
- Images: an `alt` that says what the photo shows for the visitor; decorative ones `alt=""`.
- Motion: none needed; anything that moves respects `prefers-reduced-motion`.
- Both themes only if wanted: a light page that passes contrast is enough; if a dark theme is
  added through `prefers-color-scheme`, check its pairs too.

## Look

`look.md` decides it. Whatever the look, the text keeps a generous line height (1.5 for body), a
readable measure (about 65 characters) and spacing on a 4 px base, and the call and route buttons
are the most visible controls on the first screen.
Avoid the marks of a generated page: cream background with terracotta for every trade, rows of
identical rounded cards, small capital labels above every heading, arrows on every button, and
numbered markers on content that is not a sequence.
