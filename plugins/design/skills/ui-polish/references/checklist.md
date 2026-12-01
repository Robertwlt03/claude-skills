# Checklist, in order of impact

Work through the groups in this order and stop at what the target cannot have (a static page has
no forms). Each line is a check on the rendered interface, with the usual fix after the arrow.

## 1. Accessibility

- Body text and placeholders at least 4.5:1 against their background; large text (24px, or
  18.66px bold), icons that carry meaning, input borders, focus rings and chart marks at least
  3:1; in every theme and state. Measure, do not guess: read the computed `color` and the
  background behind it (walk up the parents while it is transparent; on an image or gradient take
  the worst spot), then compute the ratio as below and quote both colors with it in the report,
  such as `#9a9a9a on #ffffff = 2.81:1`. → Change the token, not the one element.

  ```js
  // a color as getComputedStyle gives it ("rgb(154, 154, 154)") or as six-digit hex ("#9a9a9a")
  const rgb = c => c.startsWith("#") ? c.slice(1).match(/../g).map(h => parseInt(h, 16))
    : c.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = color => rgb(color).map(v => v / 255)
    .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return Math.floor((hi + 0.05) / (lo + 0.05) * 100) / 100 };  // rounded down
  ```

  A background with an alpha below 1 is first blended over the one behind it. A color the
  browser reports as `oklch()`, `lab()` or `color()` is converted to sRGB first, for example by
  painting it on a one-pixel canvas and reading the pixel back.
- Every control reachable and usable by keyboard, in visual order, with a visible focus ring of
  2 to 4px that keeps 3:1 against its surroundings. No `outline: none` without a replacement, and
  a ring drawn with `box-shadow` keeps a transparent `outline` beside it, because Windows high
  contrast mode (`forced-colors`) drops shadows. → `:focus-visible` style on the shared control.
- Actions are `button`, navigation is `a href`. A clickable `div` or `span` → the real element.
- Icon-only controls have an accessible name; decorative icons beside text are hidden from
  assistive technology (`aria-hidden="true"`). A visible label is part of the control's
  accessible name, and a link's text makes sense on its own ("Download the invoice", not
  "here").
- Images that mean something have alt text; decorative ones `alt=""`.
- Headings in order without skipped levels; landmarks (`header`, `nav`, `main`); `lang` on
  `html`; a skip link where there is navigation before the content.
- Color never carries meaning alone: an error also has an icon or words, a chart's series also
  differ in shape or label, and a chart has a table or a sentence that says what it shows.
- At 200% zoom and at 320px wide, nothing is cut off, overlaps or needs scrolling in two
  directions.
- Video and audio have captions or a transcript, and their controls work by keyboard.
- Sticky headers, banners and overlays never cover the control that has focus.
- Moving or rotating content can be paused and stops under reduced motion.
- Status changes (saved, three new items) are announced through one polite live region, without
  moving focus.

## 2. Interaction and states

- Every control has its default, hover, focus, pressed, disabled and, where it acts, loading,
  error and success state, each distinguishable in light and dark.
- Targets at least 24 by 24 CSS pixels (the WCAG AA floor), and 44 pixels or points (48dp on
  Android) for anything people tap on a phone, web pages included, with at least 8px between
  neighbors. → Enlarge the hit area, not the icon.
- Hover is never the only way to reach something: a tap and keyboard focus open the same thing
  (a button, or `:focus-within`; `:focus-visible` alone stays closed on a tap). Gate hover
  effects behind `@media (hover: hover) and (pointer: fine)`.
- What looks clickable is clickable, and what is clickable looks it. A checkbox or radio and its
  label form one hit area with no dead gap between them.
- On touch, `touch-action: manipulation` removes the double-tap delay, and the tap highlight is
  set on purpose (`-webkit-tap-highlight-color`) instead of the gray default.
- A press answers within 100ms; an action that takes longer shows progress, an action over a
  second shows what is happening, and a button that is busy keeps its label beside the spinner.
  A skeleton for a wait has the shape of what arrives, so nothing jumps.
- Offline, a slow network and a refused permission each get a state that says so and offers a
  way to try again.
- A destructive action asks first or can be undone, and looks different from the main action.
- One main action per view; the others visibly secondary.
- Drag, swipe and pinch always have a button or keyboard alternative. A gesture that is
  interrupted (`pointercancel`, a second finger, lost pointer capture) cleans up instead of
  sticking; a drag surface sets `touch-action` so the page does not scroll with it.
- Menus, popovers and tooltips are never cut off by a parent with `overflow: hidden` or `auto`:
  → the `popover` attribute, `<dialog>`, or the framework's portal. Layers come from a small
  z-index scale (such as dropdown, sticky, overlay, dialog, toast), not a contest of 9999s.
- Dialogs, drawers and sheets set `overscroll-behavior: contain`, so the page behind does not
  scroll.

## 3. Layout and responsiveness

- No horizontal scrolling at 375px; only tables, code and diagrams scroll inside their own box.
- Running text 60 to 75 characters wide on desktop, 35 to 60 on a phone; body text at least 16px
  on phones.
- Spacing from one scale (4 or 8 based): tight inside a group, generous between groups, more
  above a heading than below it.
- Long words, URLs and user content wrap (`overflow-wrap: anywhere` on a child with
  `min-width: 0`); text is wrapped before it is truncated, and truncated text can be read in full.
- Fixed bars leave room for the content under them and respect the safe-area insets; anchor
  targets set `scroll-margin-top`, so a sticky header does not cover them.
- A full-height area on phones uses `100dvh`, not `100vh`, which hides content under the
  browser's bars.
- On a page with `dir="rtl"`, spacing and alignment use logical properties (`margin-inline-start`,
  `text-align: start`).
- Images and embeds reserve their space (`width`/`height` or `aspect-ratio`), so nothing jumps.
- Never disable zoom in the viewport meta tag.

## 4. Type and color

- One type scale; same-role text looks the same everywhere. Weight and size carry hierarchy,
  color does not.
- Line height about 1.5 for body text; headings with `text-wrap: balance`, paragraphs with
  `text-wrap: pretty`.
- Icons sit on the text's optical center, nudged by a pixel where the box is off. A rounded box
  inside another has the smaller radius (inner = outer minus the gap). Radii and shadows each
  come from one small scale.
- Numbers that line up (prices, tables, timers) use `font-variant-numeric: tabular-nums`.
- Colors come from semantic tokens (surface, text, muted, accent, danger), never raw values in a
  component. Dark mode is designed, not inverted: lighter, less saturated tones, borders that stay
  visible, contrast measured again.
- One icon family with one stroke width and size scale; no emoji as icons. → A drawn icon of the
  same meaning and size; this is polish, not a new look.
- The browser's own parts match: text selection, caret, scrollbars, focus ring, link underline.
  A dark theme sets `color-scheme: dark` on the root, so inputs and scrollbars follow it, gives a
  native `<select>` explicit background and text colors, and sets
  `<meta name="theme-color">` for the browser's bar.

## 5. Forms and feedback

- Every input has a visible label; a placeholder only shows an example and ends with "…".
- The right input type, `inputmode` and `autocomplete` (email, tel, url, one-time code), so
  phones show the right keyboard and password managers work; `spellcheck="false"` on email
  addresses, codes and user names. Inputs are at least 16px on phones, or iOS zooms in. Paste is
  never blocked. Values are trimmed, and spaces in an IBAN, card or phone number are accepted.
- Enter submits a single-line form; in a text area, Ctrl or ⌘ + Enter does. Neither fires while
  an input method is composing a word (`event.isComposing`), or Japanese, Chinese and Korean
  input breaks.
- Required and optional fields are marked one consistent way; related options sit in a
  `fieldset` with a `legend`; a password field can show its value; read-only looks different
  from disabled. Autofocus only on desktop, and only where one input is the point of the page.
- Validate after the user leaves a field, not while typing; report empty required fields on
  submit. A field's error disappears as soon as the value is valid.
- An error sits next to its field, is linked with `aria-describedby`, and says what is wrong and
  how to fix it. After a failed submit, focus moves to the first error or an error summary, and
  every entered value stays.
- The submit button stays enabled until the request starts, then shows progress.
- An error stays until it is fixed. A toast is only for news that may be missed: 3 to 5 seconds,
  longer when it holds an action, and its timer pauses while the tab is hidden or the pointer
  rests on it.
- Empty states say what will appear and how to add the first item.
- Leaving with unsaved changes asks first, and only when something changed.

## 6. Navigation

- The current place is visibly marked.
- Back returns to the same scroll position, filters and input.
- Every view worth sharing has its own URL, and the `<title>` names the current view.
- After a route change in a single-page app, focus moves to the new view's heading or main
  content, or the change is announced.
- Dialogs take focus when they open, keep Tab inside, close on Escape and with a visible close
  control, and return focus to the control that opened them.

## 7. Motion

See `motion.md`: whether to animate at all, which easing, how long, and reduced motion.

## 8. Copy

See `copy.md`: words in the interface's own language and conventions.

## 9. Performance the user can feel

- A `transition` names its properties, never `transition: all`.
- Below-the-fold images load lazily; fonts use `font-display: swap`.
- A long list that scrolls or renders slowly is paginated or virtualized; measure it, since rich
  rows can be slow from about 50.
- No layout reads inside loops or scroll handlers; high-frequency events are throttled.
