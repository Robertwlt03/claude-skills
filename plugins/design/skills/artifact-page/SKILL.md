---
name: artifact-page
description: Builds or reworks a Claude Artifact, an HTML page published on claude.ai, so it works for every viewer. Every artifact gets a toggle for Auto, light and dark that each viewer's browser remembers; pages meant to be read also get read-aloud in a Claude voice, for the whole page or one section. It gives the page its own look from color and type tokens for both themes, makes it work at phone width, and checks it once. Use it for every artifact the user asks for, small tools, calculators and games included, and also when no Artifact tool is available and the page is saved as an HTML file instead; and whenever an existing artifact changes, such as "make this an artifact", "build me a small calculator as an artifact", "summarize this as a page I can share" or "add dark mode to my artifact", even when they do not name the skill. Not for documents edited through a docs connector, slide decks, or pages that belong in a codebase.
---

# Artifact page

A Claude Artifact is an HTML page the Artifact tool publishes privately on claude.ai. What such a
page may load and do, and how its `capabilities` are declared, is in `references/contract.md`;
read it before writing the page. Where the Artifact tool's own description differs, the tool
wins. This skill adds what the contract leaves open: a page that looks made for its subject, a
theme toggle, read-aloud, and one honest check.

## Ground rules

- **Defaults, not questions.** Pick the treatment, palette, type and wording yourself and say in
  one sentence what you chose. Ask only when the request names two incompatible things.
- **The page speaks the user's language.** Copy, button labels and read-aloud all follow the
  language the user wrote in, unless they name another.
- **Publishing a private artifact is the task; nothing goes further.** Never change who can open
  it, and never send the link anywhere. When no Artifact tool is available, write the page as an
  `.html` file, name the `capabilities` it needs, and say that it still has to be published.
- **Real content only.** No placeholder text. Every number or claim on the page comes from the
  user's material, and the page says where it came from when that matters.

## Steps

1. **Read the request.** Decide what the page is for: read (a summary, guide, report), operate
   (a tool, calculator, tracker) or look at (a showcase). A reading page gets read-aloud; a tool
   or game gets it only when asked. A tool opens in a working state: example values filled in
   and its result showing, so the first view shows what it does. A page that must keep what
   people enter for others or for later needs a capability for it (`references/contract.md`).
2. **Plan tokens first**, as the top of the page's `<style>`: 4 to 6 named colors, a display and
   a body face, and a one-line layout comment. Follow `references/look.md`; a design system the
   user or the project already has comes first. Every color is a token with a light value on
   bare `:root` and dark values in the two dark blocks; `body` sets its background from a
   token.
3. **Add the theme toggle.** Follow `references/theme-toggle.md`: three states, an early script
   so the page never flashes the wrong theme, and the storage key `artifact-theme`.
4. **Add read-aloud** to a reading page. Follow `references/read-aloud.md`, and declare `tts` on
   the publish that adds it. The declaration is the whole set: on an artifact that already has
   capabilities, name them all again with their config, or adding `tts` revokes them.
5. **Build the page** from the tokens. Layout with grid or flex and `gap`, a side gutter of
   `max(16px, env(safe-area-inset-left, 0px))` and its right twin, nothing wider than the screen
   at 400px except tables and code in their own `overflow-x: auto` box, visible keyboard focus,
   and `prefers-reduced-motion` respected. Everything meant to be read is visible without
   scrolling or waiting: nothing starts at `opacity: 0` for an observer to reveal.
6. **Check once, then publish.** Run each inline script through a syntax check
   (`node --check` on the extracted script) and look at the rendered page once, where the session
   offers a way: the Artifact tool's preview or check where it has one, otherwise a browser at
   phone and desktop width, light and dark. Fix what that one look shows, then publish. No loop
   of screenshots. A page that stores data gets one read of what it stored after the publish.
7. **Report** in the user's language, in the shape below.

## Updating an existing artifact

Keep its content, structure and look. Add the theme toggle and, on a reading page, read-aloud
where they are missing, even when the user asked only for something else such as dark mode: both
belong on every artifact. Fix what breaks the rules above, and change nothing else unless asked.
Publish to the same artifact, so the link stays the same. Leaving out `capabilities` keeps the
declared ones; when step 4 adds `tts`, name the existing ones again.

## Report

```text
<link or file path>, titled "<the page's title>"
<one sentence: what the page shows and the look you chose>
Capabilities: <the full set to declare, such as {tts: {}} | none>
Theme: Auto / light / dark toggle, remembered per viewer in this browser
Read-aloud: <on, per section and whole page | not added, with the reason>
Left out: <what was asked for that an artifact cannot do, such as printing, and why | nothing>
Checked: <script syntax, the one look: widths and themes> | not checked: <what and why>
```

Then one line on where read-aloud works: the Claude desktop app's main window and claude.ai in
Chrome or Edge; not in Safari, Firefox, the mobile apps, pop-out windows or a Code tab's
Artifacts pane. Mention once that each artifact keeps its own choice of theme, voice and speed,
because every artifact has its own browser storage.

## Example

❌ A page in Inter on a purple gradient with four identical cards, dark mode only through
`prefers-color-scheme`, and a "Listen" button that calls `speechSynthesis`, the browser's own
voice, which the platform's read-aloud setting cannot turn off.

✅ A summary page with its own palette in both themes, a three-way toggle that remembers "light"
after a reload, and a "Read aloud" button on each section heading that speaks it in German
through the `tts` capability. The report names the link, the look, and that read-aloud works in
the desktop app's main window but not in the Code tab's pane.
