# Read-aloud

The `tts` capability reads text aloud in a Claude voice; the platform plays the sound, the page
only hands over text. Never fall back to the browser's own `speechSynthesis`: it ignores the
viewer's choice to turn reading aloud off.

## What the capability promises

Check this against the type definitions the session provides for the current runtime contract
when it offers them; they win over this summary, which describes contract 0.2.

- Declare `capabilities: {tts: {}}` on the publish. A later publish without `capabilities`
  keeps it.
- `const t = await claude.use("tts")` resolves to the namespace, or `null` where the view cannot
  speak: Safari, Firefox, the mobile apps, pop-out windows, a Code tab's Artifacts pane, viewers
  outside the artifact's organization. The text stays on the page either way.
- `t.speak(lines, {language, voice, rate})` must be called straight from the viewer's click, with
  nothing awaited before it. `lines` is a list of `{text, id}`, each text at most 2,000
  characters, at most 100 lines. Markdown marks are dropped; HTML is read as written, so pass
  plain text.
- Voices: `"buttery"` (the default), `"airy"`, `"glassy"`, `"rounded"`; `t.voices()` lists those
  available, the default first. A page cannot read the voice chosen in the Claude app.
- Speed: `rate` from 0.7 to 1.5; `t.setRate?.(r)` changes it during a reading.
- `t.pause()`, `t.resume()`, `t.stop()` return promises that can reject; catch them.
- `t.onState(({state, reason}) => …)`: `"idle"`, `"starting"`, `"speaking"`, `"paused"`; the
  return to idle carries the reason. `t.onLine(({id}) => …)` fires as each line starts.
- Escape that nothing in the page claims stops a reading. Show your own Stop whenever the state is
  not idle.

## Interface

- A "Read all aloud" button for the whole page near the top ("Alles vorlesen" in German), and a
  "Read aloud" button ("Vorlesen") next to every section heading.
- While reading, a bar fixed to the bottom edge (padding includes the safe-area insets): what is
  being read, Pause or Resume, Stop, speed (0.8×, 1×, 1.2×, 1.5×) and voice.
- Mark the section being read, and on a whole-page reading scroll it into view (instantly under
  `prefers-reduced-motion`).
- Leave out what nobody wants to hear: source notes, navigation, code, and tables or lists of
  links. Give each of those `data-no-read`, or put it in an `aside`.
- Remember voice and speed in storage under `artifact-voice` and `artifact-rate`.
- Where `use("tts")` is `null`, show no buttons and one short line saying where read-aloud works.

## Script

`SECTIONS` selects the page's sections; only those with an `id` and an `h2` get a button. `PARTS`
picks the text worth hearing, wherever it sits inside a section; text in `SKIP` (source notes,
navigation, code) is left out, and so is text inside another part, so nothing is read twice.

```js
const SECTIONS = "main section", MAX_LINE = 1800, MAX_LINES = 100;
const PARTS = "h2, h3, h4, p, li, tr, blockquote", SKIP = "aside, nav, pre, .src, [data-no-read]";
const LANG = "en";  // write the page's own language here, such as "de"
const say = { // translate into the page's language
  where: "Read-aloud works in the Claude desktop app's main window "
    + "and on claude.ai in Chrome or Edge.",
  off: "Read-aloud is off for this artifact; turn it on in the artifact's Permissions menu.",
  na: "Read-aloud isn't available right now.",
  busy: "Claude is using the microphone right now. Try again in a moment.",
  rate: "A lot was read aloud just now. Try again in a few minutes.",
  again: "Click Read aloud once more.", fail: "Read-aloud stopped. Start it again.",
  cut: "This page is long: read-aloud stops after its first part.",
  sectionButton: "Read aloud", pause: "Pause", resume: "Resume",
  section: heading => "Read aloud: " + heading,
};
const sections = [...document.querySelectorAll(SECTIONS)]
  .filter(s => s.id && s.querySelector("h2"));
const [readAll, readNote, player, nowReading, pauseBtn, stopBtn, rateSel, voiceSel] =
  ["readAll", "readNote", "player", "nowReading", "pauseBtn", "stopBtn", "rateSel", "voiceSel"]
    .map(id => document.getElementById(id));
const store = {
  get: k => { try { return localStorage.getItem(k) } catch (e) { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} },
};
let tts = null, follow = false;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");

// One sentence per part. In a table cell every piece is its own sentence, so a status chip and
// the note beside it ("Active", "Kept on purpose") are never read as one word.
function partsOf(section) {
  const text = el => !el.matches("td") ? el.textContent
    : [...el.childNodes].map(n => n.textContent.trim()).filter(Boolean).join(". ");
  return [...section.querySelectorAll(PARTS)]
    .filter(el => !el.closest(SKIP) && !el.parentElement.closest(PARTS))
    .map(el => {
      const t = (el.matches("tr") ? [...el.cells].map(text).join(". ") : text(el))
        .replace(/\s+/g, " ").trim();
      return /[.!?:]$/.test(t) ? t : t + ".";
    });
}
// Sentences packed into lines under the platform's 2,000 characters, tagged with the section's
// id. A sentence longer than a line is split at a space, so no text is ever dropped.
function linesOf(section) {
  const lines = []; let line = "";
  const flush = () => { if (line) lines.push({ text: line, id: section.id }); line = "" };
  for (const part of partsOf(section)) {
    for (let sentence of part.match(/[^.!?]+[.!?]*/g) ?? [part]) {
      sentence = sentence.trim();
      if (!sentence) continue;
      while (sentence.length > MAX_LINE) {
        flush();
        const cut = sentence.lastIndexOf(" ", MAX_LINE);
        const end = cut > 0 ? cut : MAX_LINE;
        lines.push({ text: sentence.slice(0, end), id: section.id });
        sentence = sentence.slice(end).trim();
      }
      if (line.length + sentence.length + 1 > MAX_LINE) flush();
      line = line ? line + " " + sentence : sentence;
    }
  }
  flush();
  return lines;
}

function note(msg) { readNote.textContent = msg; readNote.hidden = !msg }
function turnOff(msg) {
  document.querySelectorAll(".read-btn").forEach(b => b.hidden = true);
  player.hidden = true; note(msg);
}
// The platform takes at most 100 lines per reading, about 180,000 characters; a longer page
// is read up to there, and the note says so.
function start(lines, scroll) {
  note(lines.length > MAX_LINES ? say.cut : ""); follow = scroll;
  const options = { language: LANG, voice: voiceSel.value, rate: Number(rateSel.value) };
  tts.speak(lines.slice(0, MAX_LINES), options).catch(e => {
    if (e.code === "stopped") return;
    if (e.code === "not_granted") return turnOff(say.off);
    note({ no_gesture: say.again, busy: say.busy, rate_limited: say.rate }[e.code] || say.fail);
  });
}

(async () => {
  tts = window.claude?.use ? await window.claude.use("tts").catch(() => null) : null;
  if (!tts) return note(say.where);
  if (!sections.length) return;  // nothing with a heading to read: no buttons at all
  const voices = await tts.voices().catch(() => ["buttery", "airy", "glassy", "rounded"]);
  voices.forEach(v => voiceSel.add(new Option(v[0].toUpperCase() + v.slice(1), v)));
  const savedVoice = store.get("artifact-voice"), savedRate = store.get("artifact-rate");
  voiceSel.value = voices.includes(savedVoice) ? savedVoice : voices[0];
  rateSel.value = ["0.8", "1", "1.2", "1.5"].includes(savedRate) ? savedRate : "1";
  tts.setRate?.(Number(rateSel.value));
  voiceSel.onchange = () => store.set("artifact-voice", voiceSel.value);
  rateSel.onchange = () => {
    store.set("artifact-rate", rateSel.value);
    tts.setRate?.(Number(rateSel.value));
  };

  readAll.hidden = false;
  readAll.onclick = () => start(sections.flatMap(linesOf), true);
  for (const s of sections) {           // a button beside every section heading
    const b = readAll.cloneNode(true); b.removeAttribute("id");
    (b.querySelector("span") ?? b).textContent = say.sectionButton;
    b.setAttribute("aria-label", say.section(s.querySelector("h2").textContent));
    b.onclick = () => start(linesOf(s), false);
    s.querySelector("h2").after(b);
  }
  pauseBtn.onclick = () => (pauseBtn.dataset.paused ? tts.resume() : tts.pause()).catch(() => {});
  stopBtn.onclick = () => tts.stop().catch(() => {});
  tts.onLine(({ id }) => {
    const section = sections.find(s => s.id === id);
    sections.forEach(s => s.classList.toggle("reading", s === section));
    nowReading.textContent = section?.querySelector("h2").textContent ?? "";
    if (follow) section?.scrollIntoView({ behavior: reduce.matches ? "auto" : "smooth" });
  });
  tts.onState(({ state, reason }) => {
    player.hidden = state === "idle";
    const paused = state === "paused";
    pauseBtn.textContent = paused ? say.resume : say.pause;
    paused ? pauseBtn.dataset.paused = "1" : delete pauseBtn.dataset.paused;
    if (state !== "idle") return;
    sections.forEach(s => s.classList.remove("reading"));
    if (reason === "not_granted") turnOff(say.off);
    else if (reason === "unavailable") turnOff(say.na);
    else if (reason === "rate_limited") note(say.rate);
    else if (reason === "upstream_error") note(say.fail);
  });
})();
```

The script looks up elements with these ids: `readAll` (a `.read-btn` holding a speaker icon and
a `<span>` with its label, `hidden` at first), `readNote` (`aria-live="polite"`, `hidden`), and
the bar `player` (`hidden`) holding `nowReading`, `pauseBtn`, `stopBtn`, `rateSel` and
`voiceSel`, each control with a label. A rule such as `.read-btn { display: inline-flex }` beats
the `hidden` attribute, so the page also needs `[hidden] { display: none !important }`; the
Artifact tool adds it when it publishes, an `.html` file saved instead does not.

The marked section and the bar's selects need their own style from the tokens:

```css
section.reading { background: color-mix(in srgb, var(--accent) 10%, var(--ground)) }
section[id] { scroll-margin-block: 1rem 6rem }  /* clear of the bar while it reads */
#player select { background: var(--surface); color: var(--ink) }
```

## Check before publishing

Run the extracted script through `node --check`, and in a browser call `sections.flatMap(linesOf)`
once: no line over 2,000 characters, at most 100 lines, no words run together, nothing read that
the reader would skip. The sound itself can only be heard in a view that offers `tts`.
