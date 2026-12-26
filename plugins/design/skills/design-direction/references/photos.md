# Photographs

A place, a product or a craft is more believable in photographs than in any drawing. Use the
user's own photographs first. When there are none, find freely licensed stand-ins of the same
kind of thing, and say plainly that they are stand-ins. On the site of a place people visit, a
stand-in can be taken for the real place: use one there only when the user agrees, else leave a
marked gap.

## When photographs fit

- **Yes:** places people visit (a shop, a farm, a studio, a hall), physical products, crafts and
  the hands doing them, the region a local business belongs to.
- **No:** software (show its real interface instead), abstract services, and mood pictures that
  show nothing of the subject (sky, fog, a forest, a sunset, a plant's shadow).
- One decisive photograph beats five average ones. Search for the subject's own physical thing,
  not its category: "apiary hives in a row" or "honey frame in hands", not "honey" or "nature".

## Where to find them

Wikimedia Commons has an open search that needs no key. One request returns candidates with
their license, author and a resized copy:

```text
https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search
  &gsrsearch=filemime:image/jpeg <two or three plain words>&gsrnamespace=6&gsrlimit=10
  &prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1600
  &iiextmetadatafilter=LicenseShortName|Artist|LicenseUrl
```

(one line, words URL-encoded). Keep only files with a license of **CC0, Public domain, CC BY or
CC BY-SA**, at least 1200 pixels wide, that are photographs (not paintings, maps, logos or
posters). Long search phrases find nothing; two or three words do.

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
- Nothing on the page calls a stand-in a stand-in, but the report lists every one, with the shot
  the user should take to replace it ("your hives along the fence, morning light").

## Without the network

When no search is possible, keep the drawn stand-ins from `build.md` and say in the report which
photographs would make the page more believable.
