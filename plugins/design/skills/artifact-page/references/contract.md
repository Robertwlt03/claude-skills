# What an artifact page may do

The Artifact tool's own description is the contract and wins where it differs from this summary.
When no Artifact tool is available, this summary is all there is, so follow it for a saved
`.html` file too: that file is published later and has to work then.

## The file

- Write the page content only: no `<!doctype>`, `<html>`, `<head>` or `<body>` of your own, in
  a saved `.html` file too, even though it then opens without them on its own. The
  tool wraps it in a skeleton with a charset, a viewport meta with `viewport-fit=cover`, a light
  `color-scheme`, safe-area padding on `:root` (keep it), `body { margin: 0 }`,
  `img { max-width: 100% }` and `[hidden] { display: none !important }`.
- Start the file with `<title>`, then `<style>`. The title is the page's name in the gallery and
  the browser tab: two to four words that pick this page out among many, the user's own name for
  the thing when they have one, never a category alone and never an explanation after a dash or
  colon. The explanation goes in the publish's one-sentence `description`.
- On the first publish pass one plain word as `icon` (`chart`, `recipe`, `map`); on later
  publishes leave it out.
- At most 16 MB. A dataset over about 100 KB goes beside the page as a `.json` or `.csv` file,
  fetched by relative URL.

## What it may load

- Scripts only from `cdnjs.cloudflare.com` (first choice), `cdn.jsdelivr.net/npm/`, `unpkg.com`,
  `cdn.tailwindcss.com` and `code.jquery.com`, each pinned to an exact version that is at least
  two weeks old (`react/18.3.1/…`, `react@18.3.1`), never a range or `latest`. Use the UMD build
  and place it before the inline script that uses it. Most pages need no library.
- Stylesheets only from `fonts.googleapis.com`. Every other stylesheet, script, image, font and
  data file is inline or a `data:` URI. Anything else is blocked without an error.

## What the viewer's frame refuses

Build around these; they hold for every viewer. When the user asks for one of them, such as a
Print button, build the nearest thing that works and say in the report what was left out and
why.

- `alert()`, `confirm()` and `prompt()` show nothing: build a confirmation step into the page.
- `window.print()` does nothing: no Print or "Save as PDF" button, not even one with a fallback,
  and not even when the user asks for it.
- Downloads the page starts are inert, `<a download>` included: no file through a link. A
  file to save needs the `downloads` capability.
- `mailto:`, `tel:` and app links often do nothing: show the address or number as selectable
  text, and never claim a message was sent.
- No iframes, `<object>` or `<embed>`: link out with a plain `<a href>`; `window.open` mostly
  returns null.
- Forms have nowhere to submit: handle `submit` with `preventDefault()`.
- Clipboard: `navigator.clipboard.writeText` only inside the click handler, its rejection
  caught, with a fallback that selects the text. Reading the clipboard never works.
- Camera, microphone, location and similar device APIs are refused unless the session offers a
  capability for them; otherwise take files through `<input type="file">`. Sound starts only
  from the viewer's click.

## Where state lives

- Browser storage (`localStorage`) is per artifact and per browser, can be empty or throw, and
  never reaches other viewers or Claude: every access sits in `try`, and it holds conveniences
  only, such as a theme, a voice, a remembered tab or a draft.
- State that must last, be shared or be read back by Claude (a tracker, a poll, a sign-up list)
  needs a runtime capability such as `db` or `artifact`. Declare it and follow the type
  definitions the session provides for it.
- Text from data, connectors or other viewers goes in with `textContent`, never as markup.
- Give every form control a stable `id`: the viewer keeps its value across a republish.

## Declaring capabilities

- `capabilities` on a publish is the whole set. A non-empty object replaces what the artifact
  had: anything not named again is revoked. `{}` clears all of them. Leaving the field out keeps
  the stored set unchanged.
- So, before adding one to an existing artifact, find the ones it already has: from the publish
  that created it, or from every `claude.use("…")` in its code. Then declare all of them, each
  with the config it had (a `db` with its `rules`, an `mcp` with its `servers`), together with
  the new one, such as `{db: {}, user: {}, tts: {}}`. When an old config cannot be found, say so
  and ask instead of guessing it.
