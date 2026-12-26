<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words; its template, scripts and limits are its own. Claude does
not load this file; it records where the ideas come from, for anyone who wants to read further.
All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| coreyhaines31/marketingskills, [carousel frameworks](https://github.com/coreyhaines31/marketingskills/blob/main/skills/social/references/carousel-frameworks.md) of its social skill | MIT | The first slide is the thumbnail and must work alone; one visual template per carousel; an exact count beats a vague promise; cut filler slides; shapes chosen by the material |
| social-media-skills, [instagram-carousel-skill](https://github.com/social-media-skills/instagram-carousel-skill) | MIT | Several hooks to pick from; slide 2 pays off at once because a carousel can be shown again from there; short headlines and bodies; no invented numbers; looking at every rendered slide and at the cover at grid size; alt text per slide; at most five hashtags; nothing posted without a yes |
| Hainrixz, [open-carrusel](https://github.com/Hainrixz/open-carrusel) | MIT | Slides written as HTML and CSS and shot to PNG by a headless browser at the platform's exact size |
| alandaitch, [instagram-carousel-skill](https://github.com/alandaitch/instagram-carousel-skill) | MIT | Brand colors as CSS custom properties with neutral fallbacks; the copy settled before rendering |
| gongnyang, [cardprinter](https://github.com/gongnyang/cardprinter) | MIT | Measured checks instead of trust: contrast, text inside the safe area, minimum type size, no invented numbers |
| Maazsiddiqui01, [linkedin-carousel-generator](https://github.com/Maazsiddiqui01/linkedin-carousel-generator) | MIT | Read for comparison: the LinkedIn path from HTML to PNG and one PDF |
| Meta, [Instagram Platform](https://developers.facebook.com/docs/instagram-platform/content-publishing/) and [Threads](https://developers.facebook.com/docs/threads/posts/) developer documentation | Meta's terms, facts only | Carousel of up to 20 items cropped to the first item's ratio, ratios and widths, caption and alt text limits |
| LinkedIn Help, [documents](https://www.linkedin.com/help/linkedin/answer/97459), [alt text](https://www.linkedin.com/help/linkedin/answer/100983), [post length](https://www.linkedin.com/help/linkedin/answer/86780), [carousel ads](https://www.linkedin.com/help/lms/answer/88137); Microsoft Learn, [multi-image posts](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/multiimage-post-api) | LinkedIn's and Microsoft's terms, facts only | Document posts of up to 300 pages and 100 MB fitted to one page size, multi-image posts of 2 to 20, the 3,000 character post, carousel ad cards |
| X Help, [pictures](https://help.x.com/en/using-x/posting-gifs-and-pictures) and [image descriptions](https://help.x.com/en/using-x/picture-descriptions); TikTok, [photo post API](https://developers.tiktok.com/doc/content-posting-api-reference-photo-post) | the platforms' terms, facts only | Four images and 1,000 character descriptions on X; up to 35 photos on TikTok |
| Press reports on Instagram's 3:4 format ([PetaPixel](https://petapixel.com/2025/05/29/instagram-finally-adds-support-for-34-aspect-ratio-photos), 2025), its profile grid (Kapwing, 2025) and its five-hashtag limit ([Social Media Today](https://www.socialmediatoday.com/news/instagram-implements-new-limits-on-hashtag-use/808309/), 2025) | facts only | What the app does beyond the developer documentation, marked as such in `references/platforms.md` |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), contrast ratio | W3C | The formula in `scripts/contrast.mjs` and the 4.5:1 floor |

Not used: Samin12/instagram-thread-carousel and tenfoldmarc/carousel-suite-skill (no license);
several small carousel skills that post through their authors' own services.

## Deliberate differences

- No posting, scheduling or upload service; the skill hands over files and text.
- No app or framework: one HTML file and the Chrome already on the machine, with a PDF for
  LinkedIn from the same file.
- 4.5:1 for all text, including large headlines, because the slide is shown at a third of its size.
- No growth-hack tone: the hook promises what the slides keep, and a missing fact stays missing.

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
