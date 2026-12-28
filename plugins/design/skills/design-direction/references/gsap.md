# GSAP: files, recipes, traps

Every recipe here ran in Chrome in December 2026 with GSAP 3.15.1: desktop and phone width,
reduced motion, no script, blocked library, and a resize from wide to narrow and back.

## Files

- With a package manager: `npm install gsap@3.15.1 --save-exact`, all plugins included. It adds
  a dependency to the project, so ask before you run it.
- In a single page: jsDelivr with exact version, hash and `crossorigin`, core first, all `defer`,
  all the same version. `https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/<name>.min.js`

| Name | `integrity` |
|---|---|
| gsap | `sha384-3vCAhD+a3BOliP3QqjQINn6ZWiZxoqu0WFxX5ZQZgqekDZuSb1mJBrrLMmu94H8f` |
| ScrollTrigger | `sha384-H2WL1iy/jKQQ7MTHU2hskZKNHTYWWD/KgKE1vCNnaWY8An2ESTh23KN/fTp8XS3j` |
| SplitText | `sha384-e98MX/fxZrUXA/6T+aCptryLfHgR2FpEmWxDbbPloHT0Qg79dEXKdLJ/iwD2lzxs` |
| DrawSVGPlugin | `sha384-fynVx3iMchteqKcx/rkUAX8fWugxllTPhisYGTDw03tf1trspBGOvlurai60MD4A` |

Another version or plugin needs its own hash: compute it, never write one from memory
(`curl -s <url> | openssl dgst -sha384 -binary | openssl base64 -A`). A wrong hash switches the
library off. Never `@latest` or `@3`: GSAP 4 is in beta and will differ. A site that may not send
its visitors to a CDN (many German sites) serves the same files itself. A page that may load
nothing from outside gets the CSS version of its effect.

## Frame

```js
addEventListener("DOMContentLoaded", () => {
  if (!window.gsap || !window.ScrollTrigger || !window.SplitText) return; // page stays complete
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const $ = (selector) => document.querySelector(selector);
  const MOTION = "(prefers-reduced-motion: no-preference)";
  document.fonts.ready.then(() => gsap.matchMedia().add(
    { motion: MOTION, wide: `${MOTION} and (min-width: 800px)
      and (min-aspect-ratio: 11/10)` }, // upright tablets get the stacked version
    ({ conditions: { motion, wide } }) => {
      if (!motion) return;
      const undo = []; // classes and listeners; GSAP takes back its own changes
      // recipes, in the order their sections stand on the page
      return () => undo.forEach((step) => step());
    }));
});
```

The guard names every plugin the page uses. A condition that is true on phones (`motion`) must be
in the list, or nothing runs there. In React, use `useGSAP(fn, { scope })` from `@gsap/react`, and
`contextSafe` for anything started by a click.

## Recipes

**Layered depth** (wide): the far layers lag behind the subject. Build: `depth.md`.

```js
const share = (part) => () => innerHeight * part;
gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".hero", start: "top top",
  end: "bottom top", scrub: true, invalidateOnRefresh: true } })
  .to(".hero__back", { y: share(0.3) }, 0)
  .to(".hero__word", { y: share(0.16) }, 0);
```

**Headline reveal** (all sizes): lines rise out of a mask. For one or two headings.

```js
SplitText.create(".headline", { type: "lines", mask: "lines", linesClass: "line", autoSplit: true,
  onSplit: ({ lines }) => gsap.from(lines, { yPercent: 110, duration: 0.8, stagger: 0.08,
    ease: "power3.out", scrollTrigger: { trigger: ".headline", start: "top 85%", once: true } }) });
```

```css
.line { padding-bottom: .15em } .line-mask { margin-bottom: -.15em } /* else g and j are cut off */
```

**Pinned scene** (wide): one object explained in 3 to 5 steps. On phones the steps are sections.

```js
const scene = $(".scene"), steps = gsap.utils.toArray(".scene__step");
scene.classList.add("is-staged"); // CSS: height 100svh, steps absolute on top of each other
undo.push(() => scene.classList.remove("is-staged"));
const tl = gsap.timeline({ scrollTrigger: { trigger: scene, start: "top top", pin: true,
  end: () => "+=" + innerHeight * steps.length, scrub: 0.5 } });
steps.forEach((step, i) => {
  if (i) tl.to(steps[i - 1], { autoAlpha: 0, y: -30 }).from(step, { autoAlpha: 0, y: 30 }, "<0.3");
  tl.to({}, { duration: 0.8 }); // time to read
});
```

**Picture reveal** (all sizes): never on the largest picture of the first screen. A strip stays
visible, so the picture is never missing. One timeline per `.shot`.

```js
gsap.timeline({ defaults: { duration: 1.1, ease: "power3.inOut" },
  scrollTrigger: { trigger: shot, start: "top 80%", once: true } })
  .fromTo(shot, { clipPath: "inset(0% 0% 85% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)" })
  .from(shot.firstElementChild, { scale: 1.2 }, 0);
```

**Sideways rail** (wide): things with a real order, up to about 8. Without it: `overflow-x: auto`.

```js
const rail = $(".rail"), track = $(".rail__track"); // track: position relative, width max-content
const distance = () => Math.max(0, track.scrollWidth - innerWidth);
if (distance()) rail.classList.add("is-pinned"); // CSS: overflow clip, height 100svh
const { scrollTrigger: st } = gsap.to(track, { x: () => -distance(), ease: "none", scrollTrigger: {
  trigger: rail, start: "top top", end: () => "+=" + distance(), pin: true, scrub: true,
  invalidateOnRefresh: true } });
const show = ({ target }) => { // keyboard focus brings its item into view; a click must not
  if (!distance() || !target.matches(":focus-visible")) return;
  const at = Math.min(target.closest(".rail__item").offsetLeft, distance()) / distance();
  scrollTo({ top: st.start + at * (st.end - st.start) });
};
track.addEventListener("focusin", show);
undo.push(() => {
  track.removeEventListener("focusin", show);
  rail.classList.remove("is-pinned");
});
```

**Reading text** (all sizes): one statement of up to 40 words. `muted` is a real color value that
keeps 4.5:1 contrast.

```js
SplitText.create(".claim", { type: "words", aria: "none",
  onSplit: ({ words }) => gsap.from(words, { color: muted, stagger: 0.1, ease: "none",
    scrollTrigger: { trigger: ".claim", start: "top 75%", end: "bottom 45%", scrub: true } }) });
```

**Line that draws itself** (all sizes, DrawSVGPlugin): routes, plans, signatures; strokes only.

```js
gsap.from(".route path", { drawSVG: 0, ease: "none",
  scrollTrigger: { trigger: ".route", start: "top 70%", end: "bottom 60%", scrub: 0.5 } });
```

**Window that opens** (wide): from a framed picture into the place. Needs a picture of 2000 pixels.

```js
gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".portal", start: "top top",
  end: "+=100%", pin: true, scrub: true } })
  .fromTo(".portal__frame", { clipPath: "inset(18% 30% 18% 30% round 24px)" },
    { clipPath: "inset(0% 0% 0% 0% round 0px)" })
  .fromTo(".portal__picture", { scale: 1.15 }, { scale: 1 }, 0);
```

**Card stack** (wide): 3 to 5 equal chapters, none taller than the window. CSS: each card
`position: sticky; top: 5rem`.

```js
cards.slice(0, -1).forEach((card, i) => gsap.to(card.firstElementChild, { scale: 0.93, ease: "none",
  scrollTrigger: { trigger: cards[i + 1], start: "top bottom", end: "top 80px", scrub: true } }));
```

## Traps

- A ScrollTrigger belongs on a tween or on the whole timeline, never on a tween inside one.
- Animate the children of a pinned element, never the element itself. No `transform` on its parents,
  no `overflow: hidden` above a sticky one.
- Create triggers from the top of the page to the bottom; every pin moves what comes after it.
- Give every picture `width` and `height`, or the positions are wrong. Call
  `ScrollTrigger.refresh()` after content was added.
- Values that depend on size are functions, with `invalidateOnRefresh: true`.
- No CSS `transition` on a property GSAP moves, no `scroll-behavior: smooth` on `html`.
- SplitText: animate inside `onSplit` and return the tween. Links inside a split text are lost to
  screen readers, so split plain text only. Headings get their name back by themselves; a
  paragraph needs `aria: "none"` and `type: "words"`, so its words stay readable.
- `from()` with `opacity: 0` hides content until it runs. Below the first screen move, clip or
  scale instead.
- `markers: true` never reaches the finished page.
