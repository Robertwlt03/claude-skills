# Design check (read only)

- Light and dark, every language, desktop and 390 px. Restore size, language and theme afterwards.
- The page looks like its siblings in the same app: table layout, place of actions, colors from
  the design system, no information hidden in a dialog.
- When the layout changed: 320, 768 and 1280 px and once 200 % zoom. Nothing is cut off, overlaps
  or scrolls sideways, except tables in their own box.
- Keyboard: visible focus, sensible order, Escape closes a dialog and focus returns to its opener.
  Hover is never the only way.
- States without writing: empty list, error, disabled, very long text. On a test system also a
  failed submit: the message sits at the field, says how to fix it, and the input stays.
