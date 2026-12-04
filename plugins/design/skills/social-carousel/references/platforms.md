# Platforms

Read in December 2026, from the platforms' help pages and developer documentation where they say
it, otherwise from common practice (marked). Platforms change these often: when a post depends on
a limit, open the platform's current help page and say if it differs.

## Sizes and limits

| Platform | Format | Size to render | Slides | Notes |
|---|---|---|---|---|
| Instagram | Carousel of images | 1080 × 1350 (4:5); 1080 × 1440 (3:4) when the user asks for the tallest | up to 20 | Every slide is cropped to the first slide's ratio, so all slides share one size. Ratios 4:5 to 1.91:1 in the API, 3:4 in the app since 2025. JPEG or PNG. |
| LinkedIn | Document post (PDF) | 1080 × 1350 or 1080 × 1080, one page per slide | up to 300 pages, 100 MB | All pages are fitted to one page size. Upload `carousel.pdf`; the document's title is asked on upload. |
| LinkedIn | Multi-image post | 1080 × 1350 or 1080 × 1080 | 2 to 20 | When the user wants images, not a document; each image gets its own alt text. |
| LinkedIn | Carousel ad | 1080 × 1080 | 2 to 10 cards | JPG, PNG or GIF without animation, 10 MB per card; card text is short (see the ad's own fields). |
| Facebook | Multi-photo post | 1080 × 1350 or 1080 × 1080 | no limit found | Carousel ads: 2 to 10 cards, 1:1 or 4:5 (common practice). |
| Threads | Carousel | 1080 × 1350 | up to 20 | JPEG or PNG, 8 MB; post text 500 characters. |
| X | Multi-image post | 1080 × 1350 (3:4 to 2:1 show uncropped) | up to 4 | 5 MB per photo; a longer carousel does not fit, so say so and offer four slides or a thread. |
| TikTok | Photo post | 1080 × 1920 (9:16, common practice) | up to 35 | JPEG or WebP, at most 1080p. Keep text out of the bottom fifth (caption) and the right edge (buttons). |

Default without a platform: Instagram 4:5, 1080 × 1350; the same PNGs work on Threads, Facebook
and as LinkedIn images, and `carousel.pdf` is the LinkedIn document.

## Text limits

| Platform | Caption or post text | Alt text | Hashtags |
|---|---|---|---|
| Instagram | 2,200 characters, cut after about two lines in the feed | per image, up to 1,000 characters (advanced settings) | 5 per post since December 2025 |
| LinkedIn | 3,000 characters | per image (ALT button); none for a document | a few, optional |
| Threads | 500 characters | per image | one topic tag |
| X | 280 characters without a subscription | per image, up to 1,000 characters | one or two, optional |
| TikTok | caption limit shown in the app | not offered for photo posts | a few |

## Crops and covered areas

- **Instagram profile grid** (press reports, 2025): shows the first slide cropped to 3:4 from the
  center. A 4:5 slide loses about 34 px on each side at 1080 wide, inside the 96 px margin; a 1:1
  slide loses about 135 px on each side, so its headline must stay in the central 810 px.
- **Instagram and LinkedIn feeds**: the slide count, dots and buttons sit outside the image; no
  platform publishes a safe zone for feed carousels, so the 96 px margin is the rule here.
- **TikTok**: caption and buttons lie over the image; keep the bottom 20 % and the right 120 px
  free of text.
- **Links**: not clickable in an Instagram caption or, in common practice, in a LinkedIn document
  page; put the link where the platform makes it clickable (profile, post text) and say where on the
  last slide.
