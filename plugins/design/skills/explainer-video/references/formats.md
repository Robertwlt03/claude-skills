# Formats per channel

Pixel sizes for `--size`; the template's safe zone switches to the tall values on its own when
the frame is taller than 3:4. Platforms change their limits and overlays: when a number matters
for a post, check the platform's current help page and say that it was checked.

| Channel | Size | Shape | Length that works | Safe zone (keep text inside) |
|---|---|---|---|---|
| Website, YouTube, presentations | 1920x1080 | 16:9 | 60–120 s | 5–7 % from every edge |
| YouTube Shorts, Instagram Reels, TikTok | 1080x1920 | 9:16 | 20–60 s | About 14 % free at the top, 25–35 % at the bottom, 6–8 % at the sides |
| LinkedIn or Instagram feed | 1080x1350 | 4:5 | 30–60 s | 6 % from every edge |
| Square feeds, messengers | 1080x1080 | 1:1 | 30–60 s | 6 % from every edge |

- One main format first, rendered and checked; other channels are cuts of the same page with
  another `--size`, each checked by its own stills, because text wraps differently.
- Text sizes in `vmin` follow the frame, so the layout holds across formats; a scene that only
  fits in one shape gets a per-format rule (`@media (max-aspect-ratio: 3/4)`).
- On tall formats the platform puts names, captions and buttons over the bottom third and the
  right edge: the message never sits there.
- 30 frames per second is enough for this kind of motion; 60 only when the user asks.
- The MP4 is H.264 with `yuv420p` and `+faststart`, which every platform and browser plays.
- YouTube Shorts takes up to 3 minutes and LinkedIn from 3 seconds to 15 minutes (their help
  pages, December 2026); shorter than the limit is almost always better for an explainer.

## On a web page

```html
<video src='video.mp4' poster='poster.png' controls muted playsinline preload='metadata'></video>
```

`controls` gives the viewer pause and stop. A video that plays by itself for more than five
seconds needs a visible pause control and, for people who ask for reduced motion, the calm cut
or no autoplay at all; pick the file in script with
`matchMedia("(prefers-reduced-motion: reduce)")`. The poster is a still from the render.
