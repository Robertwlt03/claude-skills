# The parts of an image prompt

Fill every slot on purpose. In the written prompt, the most important slot comes first: most
generators weigh early words more than late ones.

| Slot | Decide | Example wording |
|---|---|---|
| Subject | Who or what, how many, doing what; concrete nouns and verbs | `a greenkeeper mowing stripes into a fairway` |
| Setting | Where and when: place, season, time of day, weather | `on an empty course just after sunrise, light mist` |
| Composition | Where the subject sits, what stays free, foreground and background | `subject in the lower third, open sky in the upper half for a headline` |
| Framing | Shot size and angle | `wide shot, eye level` / `close-up from above` / `three-quarter view` |
| Camera or medium | Lens and depth of field for photos; the medium for everything else | `35 mm, shallow depth of field` / `gouache on rough paper` / `flat vector illustration` |
| Light | Source, direction, quality, color temperature | `soft low side light, long shadows, warm` |
| Style | Era, technique, texture, finish; never a living person's name | `mid-century travel poster, flat color fields, slight grain` |
| Color | A palette of three to five, as hex values tied to objects where a brand is given | `walls in #F4EDE4, the door in #1A5FB4` |
| Aspect ratio | From where the image is shown | see below |
| Text | The exact words in double quotes, where they sit, their typography; or none | `the sign reads "Open Saturdays" in bold rounded sans serif` |
| Keep out | What the tool tends to add that this image must not have | text, logos, watermarks, extra people, a second sun |

## Aspect ratio by place

| Place | Ratio |
|---|---|
| Blog or article header, slide, video thumbnail | 16:9 |
| Wide web hero, banner | 21:9 or 3:1 |
| Feed post | 4:5 (portrait) or 1:1 |
| Story, reel, phone wallpaper | 9:16 |
| Product shot, avatar, icon-like tile | 1:1 |
| Print portrait (A-sizes approximated), poster | 2:3 or 3:4 |

Where the tool takes pixel sizes instead of a ratio, pick the size that matches the ratio within
the tool's limits (`references/generators.md`).

## Replacing names with descriptions

| Instead of | Write |
|---|---|
| A living artist, illustrator or photographer | Medium, technique, era, palette, mood: `loose watercolor washes, ink outlines, pastel palette, whimsical` |
| A real person (celebrity, politician, the user's colleague) | A described, fictional person: age range, build, hair, clothing, expression |
| A brand, logo or product design | A generic object: `white leather sneakers without logos`, `an unbranded soda can` |
| A film, game or character the user does not own | The genre and its visual traits: `1980s science-fiction film still, neon rim light, haze` |
| Quality filler (`8k`, `masterpiece`, `trending`, `award-winning`) | Nothing, or what it was meant to bring: `sharp focus on the face, fine detail in the fabric` |

Movements and artists dead for long (Impressionism, Bauhaus, ukiyo-e, Vermeer) may be named.
When the user owns the rights (their own photos, their own brand), reference images or names of
their assets are fine; say that the skill relied on that.

## Alt text

- One or two sentences: what the image shows that matters for the page, then why it is there if
  that is not obvious. No "image of" or "picture showing".
- In the page's language, under about 150 characters where possible.
- Text the image shows is quoted in the alt text.
- A purely decorative image gets `alt=""`, and the report says it was treated as decorative.
