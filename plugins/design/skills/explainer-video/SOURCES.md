<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words, and its template and scripts are its own. Claude does
not load this file; it records where the ideas come from, for anyone who wants to read further.
All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [HyperFrames](https://github.com/heygen-com/hyperframes) (HeyGen) | Apache-2.0 | The idea of a page that is never played but sought frame by frame, and its rule of no clock, no chance and no network while rendering; none of its code, and no GSAP |
| [timecut and timesnap](https://github.com/tungs/timecut) by Steve Tung | BSD-3-Clause | Capturing a web page frame by frame in headless Chrome and handing the frames to ffmpeg; this skill seeks the page's own animations instead of overriding its timers |
| [Remotion](https://github.com/remotion-dev/remotion) and its [agent skills](https://github.com/remotion-dev/skills) | Remotion License (free only for individuals, non-profits and companies of up to three people); the skills repository has no license file | Not used: its license does not fit every user of this skill, and React with a bundler is heavier than one HTML page |
| [Motion Canvas](https://github.com/motion-canvas/motion-canvas), [Revideo](https://github.com/midrender/revideo), [editly](https://github.com/mifi/editly), [Manim](https://github.com/ManimCommunity/manim) | MIT | Not used: each needs a build tool, native modules or a Python stack for what CSS and SVG already do; looked at for the scene-by-scene structure |
| [slack-gif-creator](https://github.com/anthropics/skills/tree/main/skills/slack-gif-creator) (Anthropic) | Apache-2.0 | Partly: that a short animation is planned frame by frame for its channel's size and limits; nothing else, as it makes GIF stickers, not videos |
| [ffmpeg](https://ffmpeg.org/) as built by Homebrew | GPL-3.0-or-later (the build with libx264) | The encoder: PNG frames from stdin (`image2pipe`), H.264 in `yuv420p` with `+faststart`; audio padding and joining for the voice-over |
| [Chrome DevTools Protocol](https://chromedevtools.github.io/devtools-protocol/) | BSD-3-Clause (the protocol definition) | `Page.captureScreenshot`, `Emulation.setDeviceMetricsOverride` and `Emulation.setEmulatedMedia` for the reduced-motion cut |
| [Node.js globals](https://nodejs.org/api/globals.html) | MIT | The built-in `WebSocket` client (stable since Node 22.4), so the script needs no package |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/): 1.2.2, 1.4.3, 2.2.2, 2.3.1 | W3C | Captions for speech, text contrast, a pause control for video that plays by itself, no more than three flashes a second |
| [YouTube Shorts help](https://support.google.com/youtube/answer/15424877) and [LinkedIn video help](https://www.linkedin.com/help/linkedin/answer/a548372) | Platform documentation | The 3-minute limit of Shorts; LinkedIn's lengths and aspect ratios |
| Meta's ad guidance for 9:16 placements and TikTok's safe-zone templates, as reported by secondary sources | Platform documentation | Partly: the free top and bottom of tall formats as rough shares; the official pages could not be read, so the skill tells Claude to check the current ones when a number matters |
| BBC subtitle guidelines, as reported by secondary sources | BBC | Partly: about 160–180 words a minute for reading and lines of under 40 characters for captions; the page itself could not be read |

## Deliberate differences

- No video framework at all: one HTML page with CSS and SVG animation, Chrome and ffmpeg the user
  likely has or can install with one command, and a script with no packages.
- Delays count from each scene's start, so a scene can move or change length without touching
  the timing of any other.
- Frames go straight into ffmpeg's stdin; no folder of thousands of images.
- The reduced-motion cut is rendered from the same page by emulating the media feature, not
  built as a second video.
- The script comes before the storyboard, and the storyboard before any pixel; the reading-time
  rule (0.3 s per word plus 1 s, never under 2 s) and the share of each part of the script are
  this skill's own rules of thumb.
- Voice-over is optional and local (the Mac's `say` or the user's own recording); no cloud voice
  unless the user names one.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../../../assets/sketches/footer-dark.svg">
  <img src="../../../../assets/sketches/footer-light.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</picture>

<p align="center"><sub>
  <a href="../../../../README.md">Overview</a> ·
  <a href="../../../../CONTRIBUTING.md">Contributing</a> ·
  <a href="../../../../SECURITY.md">Security</a> ·
  <a href="../../../../CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="../../../../CHANGELOG.md">Changelog</a> ·
  <a href="../../../../LICENSE">License</a>
</sub></p>
