# Checklist, in order of impact

Work through the groups in this order and stop at what the target cannot have (a static page has
no forms). Each line is a check on the rendered interface, with the usual fix after the arrow.

## 1. Accessibility

- Body text at least 4.5:1 against its background, large text and icons that carry meaning at
  least 3:1, in every theme and state. → Change the token, not the one element.
- Every control reachable and usable by keyboard, in visual order, with a visible focus ring of
  2 to 4px that keeps 3:1 against its surroundings. No `outline: none` without a replacement.
  → `:focus-visible` style on the shared control.
- Actions are `button`, navigation is `a href`. A clickable `div` or `span` → the real element.
- Icon-only controls have an accessible name; decorative icons beside text are hidden from
  assistive technology (`aria-hidden="true"`).
- Images that mean something have alt text; decorative ones `alt=""`.
- Headings in order without skipped levels; a skip link where there is navigation before the
  content.
- Color never carries meaning alone: an error also has an icon or words.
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
- Hover is never the only way to reach something; gate hover effects behind
  `@media (hover: hover) and (pointer: fine)`.
- A press answers within 100ms; an action that takes longer shows progress, an action over a
  second shows what is happening.
- A destructive action asks first or can be undone, and looks different from the main action.
- One main action per view; the others visibly secondary.
- Drag, swipe and pinch always have a button or keyboard alternative.

## 3. Layout and responsiveness

- No horizontal scrolling at 375px; only tables, code and diagrams scroll inside their own box.
- Running text 60 to 75 characters wide on desktop, 35 to 60 on a phone; body text at least 16px
  on phones.
- Spacing from one scale (4 or 8 based): tight inside a group, generous between groups, more
  above a heading than below it.
- Long words, URLs and user content wrap (`overflow-wrap: anywhere` on a child with
  `min-width: 0`); text is wrapped before it is truncated, and truncated text can be read in full.
- Fixed bars leave room for the content under them and respect the safe-area insets.
- Images and embeds reserve their space (`width`/`height` or `aspect-ratio`), so nothing jumps.
- Never disable zoom in the viewport meta tag.

## 4. Type and color

- One type scale; same-role text looks the same everywhere. Weight and size carry hierarchy,
  color does not.
- Line height about 1.5 for body text; headings with `text-wrap: balance`.
- Numbers that line up (prices, tables, timers) use `font-variant-numeric: tabular-nums`.
- Colors come from semantic tokens (surface, text, muted, accent, danger), never raw values in a
  component. Dark mode is designed, not inverted: lighter, less saturated tones, borders that stay
  visible, contrast measured again.
- One icon family with one stroke width and size scale; no emoji as icons. → A drawn icon of the
  same meaning and size; this is polish, not a new look.
- The browser's own parts match: text selection, caret, scrollbars, focus ring, link underline.

## 5. Forms and feedback

- Every input has a visible label; a placeholder only shows an example and ends with "…".
- The right input type and `autocomplete` (email, tel, url, one-time code), so phones show the
  right keyboard and password managers work. Paste is never blocked.
- Validate after the user leaves a field, not while typing; report empty required fields on
  submit. A field's error disappears as soon as the value is valid.
- An error sits next to its field, is linked with `aria-describedby`, and says what is wrong and
  how to fix it. After a failed submit, focus moves to the first error or an error summary, and
  every entered value stays.
- The submit button stays enabled until the request starts, then shows progress.
- Empty states say what will appear and how to add the first item.
- Leaving with unsaved changes asks first, and only when something changed.

## 6. Navigation

- The current place is visibly marked.
- Back returns to the same scroll position, filters and input.
- Every view worth sharing has its own URL.
- Dialogs take focus when they open, keep Tab inside, close on Escape and return focus to the
  control that opened them.

## 7. Motion

See `motion.md`: whether to animate at all, which easing, how long, and reduced motion.

## 8. Copy

See `copy.md`: words in the interface's own language and conventions.

## 9. Performance the user can feel

- A `transition` names its properties, never `transition: all`.
- Below-the-fold images load lazily; fonts use `font-display: swap`.
- Lists of more than a few hundred rows are paginated or virtualized.
- No layout reads inside loops or scroll handlers; high-frequency events are throttled.
