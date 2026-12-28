# Photographs

A place, a product or a craft is more believable in photographs than in any drawing. Use the
user's own photographs first. When there are none, find freely licensed stand-ins of the same
kind of thing, and tell the user plainly that they are stand-ins.

A stand-in can be taken for the real place, so on the site of a place people visit the user agrees
first. The three proposals (`choice.md`) may use stand-ins; their line "Costs you: photos you must
take" says so, and the choice is the yes, also to saving those photographs in the project. When the
user cannot be asked, use pictures that cannot be mistaken for the place (material, product, hands),
and list each one in the report.

## When photographs fit

- **Yes:** places people visit (a shop, a farm, a studio, a hall), physical products, crafts and
  the hands doing them, the region a local business belongs to.
- **No:** software (show its real interface instead), abstract services, and mood pictures that
  show nothing of the subject (sky, fog, a forest, a sunset, a plant's shadow).
- One decisive photograph beats five average ones. Search for the subject's own physical thing,
  not its category: "apiary hives in a row" or "honey frame in hands", not "honey" or "nature".

## Where to find them

Wikimedia Commons needs no key. Search first, with two or three plain words (long phrases find
nothing), then ask for license, author and a resized copy of the good titles:

```text
https://commons.wikimedia.org/w/rest.php/v1/search/page?q=<words>&limit=20
https://commons.wikimedia.org/w/api.php?action=query&format=json&titles=<File:A.jpg|File:B.jpg>
  &prop=imageinfo|categories&iiprop=url|size|extmetadata&iiurlwidth=2000
  &iiextmetadatafilter=LicenseShortName|Artist|LicenseUrl
```

(the second is one line, words URL-encoded). Commons rounds the width up to a fixed size, so scale
the file down yourself. When Commons is busy, Openverse searches it and
others: `https://api.openverse.org/v1/images/?q=<words>&license=cc0,pdm,by`, without a key only
about ten searches a day, so choose the words first. Museums and NASA have open collections too.

Keep only files with a license of **CC0, Public domain, CC BY or CC BY-SA**, at least 1600 pixels
wide (2000 for a full-width picture), that are photographs: no paintings, maps, logos, posters, and
nothing in a category of AI-generated files. For a cut-out or a composite take CC0, public domain or
CC BY, because CC BY-SA passes its license on to the result.

## Direct the pictures, do not just find them

- One lead picture dominates its section; the others are clearly smaller and support it.
- All pictures of a page share one light and one color mood. Correct them gently towards each
  other, or drop the one that does not fit.
- Crop on purpose, once for wide and once for phones, and put type into the picture's quiet area.
- Drop every picture that proves nothing. Three strong ones beat nine.

## Cutting out the subject

For a layered first screen (`depth.md`) the subject needs a transparent background:

- **macOS 14 or later** with the Swift command line:
  `swift <this skill's folder>/scripts/cut-out.swift photo.jpg subject.png`. It runs on the
  machine and downloads nothing. The size stays the same, so the layers match.
- **Elsewhere:** `rembg` with a BiRefNet model (`-m birefnet-general`); its default model may not be
  used commercially without a contract. It installs software and downloads a model, so ask first.
- Look at the result on a light, a dark and a colored ground: no halo, no missing fingers or
  stems. Hair, glass and leaves often fail; then choose another picture or another way to depth.
- What goes behind it depends on what moves. When only the word moves, use the original photograph
  in exact register: the cut-out covers its own place, and the light is right by itself. When the
  subject moves, the original would show it twice: put a clean area of the picture, another
  picture or a strongly blurred copy behind it.
- Glass keeps its old background inside. Give the page the photograph's own ground color and fade
  the picture's edges into it instead of cutting the glass out.

## Generated pictures

When a tool for making images is connected (Gemini's Nano Banana, GPT Image, FLUX, Figma, Canva) or
the user wants to paste a prompt into the free Gemini app, generated pictures are good for moods,
materials, textures, invented scenes and the surroundings of a real cut-out product.

- They carry invented brands, examples and drafts well: loaves, jars and rooms look real when the
  prompt names lens, light, ground, empty space and "no text". Hands, forearms and faces often come
  out painted: look at full size and take a photograph instead. Ask for one light and one ground
  across a series, and for blank labels; set the words on them yourself.
- A packshot that stands on the page's color needs its unchanged ground made transparent, with only
  the shadow left. Matching the color is not enough: WebP and AVIF shift it and a pale box shows.
- Say what it costs and wait for a yes before the first paid picture. Never type, print or read a
  key; only check that its variable is set. Upload none of the user's pictures without asking.
- Never generate the user's product, shop, team, customers, results or awards as if photographed.
  In the EU a realistic picture that passes as real must be labeled visibly at the picture.
- Any realistic generated picture gets a short visible note ("Image made with AI") and a line in
  the report with the real photograph that should replace it.

## Weight

Serve AVIF or WebP (the cut-out too; as PNG it is ten times heavier) in `<picture>`, about 400 KB
for the whole first screen and 200 KB on phones. The largest picture is an `<img>` with
`fetchpriority="high"`, not lazy; all others are `loading="lazy"`. Always `width` and `height`.

## Look before you use

Open every candidate at full size and keep it only when:

- it shows the subject sharp, in natural color, and fits the page's light and palette;
- no other business's name, sign, logo or product is readable (crop it out or drop the photo);
- no face appears as the user's staff, customers or guests: hands, backs and people far away are
  fine, a recognizable stranger presented as "our team" is not;
- no landmark or street is passed off as the user's own place;
- it is not a stock cliché of the trade (latte art from above, flour thrown on black).

Write new alt text that says what the photo shows; the file's own title names someone else's
place.

## Use and credit

- Save the resized copy into the project (`assets/photos/`) instead of hot-linking it. On a page
  that may not load images from other hosts (a Claude Artifact), embed a compressed copy as a
  data URI and keep the whole page small.
- Credit every photograph: one line in the footer ("Photographs via Wikimedia Commons") that
  links to a list with each photographer, license, license link and source page. CC BY and CC BY-SA
  require this; mark a photo you cropped or recolored as "adapted". A photo under CC BY-SA keeps
  that license in the list.
- On a real business's page nothing calls a stand-in a stand-in, but the report lists every one,
  with the shot the user should take to replace it ("your hives along the fence, morning light").
  An example or demo page says in its footer that the business is invented and the photographs are
  stand-ins.

## Without the network

When no search is possible, use the drawn stand-ins from `build.md` and say in the report which
photographs would make the page more believable.
