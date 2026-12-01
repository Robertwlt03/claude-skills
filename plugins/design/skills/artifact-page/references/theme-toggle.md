# Theme toggle

Three states. **Auto** follows the viewer: the theme claude.ai sets on the page, otherwise the
operating system. **Light** and **dark** override it for this page and are kept in this
browser's storage. Labels follow the page's language (Auto, Hell, Dunkel in German).

The host may set `data-theme` on the root element itself. Remember that value at load, so Auto
can hand the page back to it.

## Markup, near the top of the page

```html
<div class="theme" role="group" aria-label="Color scheme" id="theme">
  <button type="button" data-v="auto">Auto</button>
  <button type="button" data-v="light">Light</button>
  <button type="button" data-v="dark">Dark</button>
</div>
```

## Style

```css
.theme { display: inline-flex; gap: 2px; padding: 3px; border: 1px solid var(--rule);
  border-radius: 999px; background: var(--surface) }
.theme button { background: transparent; color: var(--muted); border: 0; border-radius: 999px;
  padding: 7px 12px; cursor: pointer }
.theme button:hover { color: var(--ink) }
.theme button[aria-pressed="true"] { background: var(--ink); color: var(--ground) }
```

## Script: the first part right after the `<style>`, before any content

It runs before the page paints, so a saved choice never flashes the other theme first.

```html
<script>
const THEME_KEY = "artifact-theme", root = document.documentElement;
const hostTheme = root.getAttribute("data-theme");
function applyTheme(v) {
  if (v === "light" || v === "dark") root.setAttribute("data-theme", v);
  else if (hostTheme) root.setAttribute("data-theme", hostTheme);
  else root.removeAttribute("data-theme");
  document.querySelectorAll("#theme button")
    .forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === (v || "auto"))));
}
let savedTheme = null;
try { savedTheme = localStorage.getItem(THEME_KEY) } catch (e) {}
applyTheme(savedTheme);
</script>
```

## Script: the second part, in the page's script at the end

```js
document.querySelectorAll("#theme button").forEach(b => b.addEventListener("click", () => {
  applyTheme(b.dataset.v);
  try {
    if (b.dataset.v === "auto") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, b.dataset.v);
  } catch (e) {}
}));
applyTheme(savedTheme);  // now the buttons exist: mark the pressed one
```

Storage can be missing or throw (private windows, blocked site data), so every access sits in
`try`; the page then simply starts on Auto. Every artifact has its own storage, so the choice
holds for this artifact only; the shared key keeps the behavior the same on every page.

The host's theme is read once, when the page loads. If the viewer changes Claude's theme while the
page is open, Auto follows it after the next reload; a saved light or dark choice is applied again
on every load.
