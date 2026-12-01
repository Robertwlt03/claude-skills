# Expressive motion

For persuade and experience pages whose direction calls for movement: a page that unfolds as you
scroll, a headline that assembles itself, a product that turns. Working screens and reading
pages keep to the two motion tokens in `tokens.md`.

## Decide the one moment first

Motion is part of the direction, written in its `Motion:` line before any code: which one
moment carries the page (the first screen arriving, the signature move coming alive, one
scroll-driven passage), and what stays still. One orchestrated moment beats a fade on every
section. Ask of each animation what it explains; "it looks good" on something seen often means
remove it.

## Use the lightest tool that does the job

1. **CSS first.** Transitions and keyframes on `transform`, `opacity`, `clip-path` and `filter`.
   An entrance with `@starting-style` needs no script.
2. **Scroll-driven CSS.** `animation-timeline: view()` or `scroll()` ties a keyframe animation to
   scrolling without JavaScript. Browser support is still growing: wrap it in
   `@supports (animation-timeline: view())`, so other browsers show the finished state.
3. **View Transitions.** `document.startViewTransition()` and `view-transition-name` morph one
   state into the next (a card opening into its page, a filter rearranging a grid). Feature-detect
   it and change state directly when it is missing.
4. **GSAP** (free, including ScrollTrigger and SplitText) when a sequence needs a timeline,
   pinning, scrubbing or text split into lines and letters. One library for the whole page.
5. **Lottie** for a short illustrated animation that a designer made; never for an icon that
   CSS can move.
6. **Canvas, WebGL or Three.js** for one scene or shader, only on technical subjects (software,
   games, hardware, a lab), and only when it shows the subject itself.

Load libraries from the CDN the page allows, pinned to an exact version, or from the project's
package manager. Never two animation libraries on one page.

## Motion that works

- **Type in motion:** split headlines into lines or words and let them arrive in a short
  stagger (40 to 80ms apart, 400 to 700ms each, ease-out). The finished headline is real text,
  readable at once without the motion.
- **Scroll passages:** pin a section only while something in it changes; release it before the
  reader feels trapped. Keep scrolling speed the user's own: no scroll hijacking.
- **Depth:** small parallax (a few percent) between two layers, never on text.
- **Easing:** strong ease-out for arriving, ease-in-out for moving across, linear only for
  constant motion; springs for things that follow the pointer.

## Limits

- **Visible without motion:** content never waits at opacity 0 for an observer or a script. The
  first still frame is complete.
- **Reduced motion:** under `prefers-reduced-motion: reduce`, replace movement with an instant
  change or a short opacity fade, stop scroll-driven effects, pause loops and scenes. In GSAP,
  `gsap.matchMedia()` sets both variants.
- **Performance:** animate only `transform` and `opacity` where possible, cap a WebGL scene to the
  visible area and pause it off-screen, and keep the page responsive while it plays.
- **Interruptible:** a click or scroll during an animation takes over at once; nothing blocks
  input until it finishes.
