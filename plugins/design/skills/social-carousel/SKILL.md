---
name: social-carousel
description: Makes swipeable carousels for Instagram, LinkedIn and similar platforms from a topic or a text, rendered as images and checked by eye. It settles the audience, the one takeaway and the one next step, writes a first slide that makes people swipe, one idea per later slide and a last slide with a single clear action, draws the slides in HTML and CSS at the platform's current size with large type, 4.5 to 1 contrast, safe margins and one layout, in the user's brand when there is one, renders a PNG per slide and a PDF for LinkedIn with headless Chrome, looks at every image and fixes what it sees, and writes a caption and alt text per slide. Every number, name and quote comes from the user's material, and nothing is posted. Use it whenever a carousel, swipe post, slide post or LinkedIn document post is wanted such as "turn this blog post into an Instagram carousel", even when the user does not name the skill. Not for slide decks for talks, single images, video or ad campaigns as a whole.
---

# Social carousel

A carousel is read on a phone, in a feed, by someone who can leave at any slide. It works when the
first slide makes a promise the reader wants kept, each later slide keeps one part of it, the last
slide says what to do next, and every slide is legible at a third of its size. Make it as the
person who will post it under their own name: nothing on it they could not back up.

## Ground rules

- **Facts only from the material.** Numbers, names, quotes, dates, results and customers come
  from the user's text, notes or sources. Where a slide needs one that is missing, write it
  without, or put a visible `[source needed]` and name it in the report. Never estimate or invent.
- **One idea per slide, one action at the end.** A slide that holds two ideas becomes two; a
  slide that holds none is cut.
- **The platform's size and limits**, from `references/platforms.md`; all slides of one carousel
  share one size.
- **Legible on a phone.** The minimum type sizes, 4.5:1 contrast for every text and the safe
  margin in `references/layout.md`, checked, not assumed.
- **The user's brand first.** Colors, fonts, logo and voice from a brand file, guidelines, style
  sheet or site the user points to; without one, the restrained defaults of the template, named
  in the report. Never the look of a brand the user does not own.
- **Seen before it is done.** Every slide is rendered and looked at; what is cut off, overlaps or
  falls back to the wrong font is fixed and rendered again.
- **Nothing leaves the machine.** The skill never posts, schedules, uploads, publishes, commits
  or pushes unless the user asks; it hands over files and text.

## Steps

1. **Read the material and the ask**: the platform (default Instagram 4:5), the language, the
   account and brand, and any slide count the user wants. Settle the audience, the one takeaway,
   the next step and what the material backs: `references/story.md`. Ask only if the material
   is missing entirely; otherwise decide and name the defaults.
2. **Write the slides as text first**: shape, hook (pick from three to five), one idea per slide,
   last slide, then the caption and an alt text per slide, all to `references/story.md` and the
   limits in `references/platforms.md`. Mark every fact the material does not back.
3. **Set up the look**: size from `references/platforms.md`; brand tokens or the defaults; check
   every text and background pair with `node scripts/contrast.mjs` and change the failing ones.
4. **Build `slides.html`** from the template in `references/layout.md`, keeping its structure
   (ids `s1` … `sN`, one slide per page in print).
5. **Render** into the hand-over folder:
   `node scripts/render.mjs slides.html <width> <height> <folder>`, which writes `slide-01.png` …
   and `carousel.pdf` there. If the browser cannot run, make the PNGs and the PDF another way,
   as `references/layout.md` says; a carousel without images is not done.
6. **Check by eye**: read every PNG and go through the check in `references/layout.md`; then the
   slides as a row. Fix and render again until a pass finds nothing.
7. **Hand over** in one folder: `slides.html`, the PNGs, `carousel.pdf` when LinkedIn is the
   platform, and `post.md` with the caption, the hashtags and the alt text per slide.

## Report

In the user's language: the folder and its files first, then at most five short lines: the
platform and size, the hook and the runners-up, the brand or the defaults used, how the slides
were checked (contrast values, what the visual pass fixed), and every `[source needed]` or limit
that could not be confirmed. Say that nothing was posted.

## Example

❌ Twelve slides from a blog post, the first titled "Onboarding" over the logo, three tips
crammed on slide 4 in 28 px gray type on a photo, "73 % of new hires leave in 90 days" taken
from nowhere, "Follow, like, share and visit our site!" at the end, and no image ever opened.

✅ Seven slides at 1080 × 1350: "Your new hire's first week, in 5 checks" as the hook, one check
per slide in 44 px body on the brand's cream with its navy ink (12.6:1), the figure the post did
not back left out and named in the report, "Save this for the next start date" as the only
action, every PNG read and one clipped headline fixed, and a caption with five alt texts in
`post.md`.
