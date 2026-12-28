---
name: local-business-site
description: Use when a local business needs its complete website, such as "a website for my hair salon with hours and directions" or "our practice needs to be found online". Puts offer, opening hours, address and phone first, marks missing facts instead of inventing them, adds the data local search needs, and keeps it fast and accessible. Not for a landing page or a sign-up page, even for a shop or club, and not for online shops, web apps or restyling.
---

# Website for a local business

People look up a local business on a phone, usually from a map or a search, and want four
answers fast: is it open, where is it, how do I call or book, does it have what I need. This
skill builds the small site that gives those answers from the owner's facts, in a look that could
only belong to this business, marks every fact that is missing instead of inventing it, and tells
search engines the same facts the page shows.

## Ground rules

- **Facts only.** Name, offer, prices, hours, holidays, address, phone, directions, photos and
  every claim come from the user, their files or their existing site. Everything missing becomes
  a typed placeholder (`references/placeholders.md`). Never invent reviews, ratings, quotes,
  awards, founding years, prices, menu items, parking or accessibility features.
- **Visitors' questions first.** The order of `references/page.md`: the call and route actions
  and the hours before any story about the business.
- **A look of its own.** A correct page that could belong to any shop of the trade is not finished.
  The look comes from this business's world and shows its goods large (`references/look.md`).
- **Markup says what the page says.** The JSON-LD holds only facts written in the visible text,
  in the same words and numbers; a missing fact is left out of it, never a placeholder there.
  Name, address and phone read the same in header, body and footer; the title carries the name
  only, and the markup holds the phone in international format.
- **Light and private by default.** HTML and CSS, no framework, no build step; nothing loaded from
  another host (fonts, maps, analytics, widgets) unless the user asks, and then the report says it
  needs consent and a part in the privacy policy.
- **Accessible.** WCAG 2.2 AA as `references/page.md` lists it; contrast computed, not judged.
- **Legal pages: links, not text.** The footer links to the Impressum and the privacy policy; this
  skill does not write them. Existing pages are linked; missing ones get a `LEGAL` placeholder and
  a line in the report.
- **Nothing leaves the machine.** Write the files; publish, upload, deploy, commit or send nothing
  unless the user asks.

## Steps

1. **Collect the facts** from the message, files and any existing site; read
   `references/placeholders.md` now. Ask only when the business's name or kind is unknown;
   everything else missing becomes a placeholder.
2. **Pick the schema.org type** and plan the markup with `references/local-search.md`, including
   the properties of that type (a restaurant's cuisine and reservations, a practice's specialty).
3. **Decide the look** with `references/look.md` and write its block down before any HTML. A brand,
   token file or existing look the user has comes first; the block then fills what it leaves open.
4. **Build the page** with `references/page.md`: default `site/index.html` and `site/styles.css`
   unless the project already has a structure; one page with sections unless the user asks for
   more. Write in the business's language (the user's language if nothing else is given).
   Save the whole page first, with every section, its text and a plain colored field where each
   picture will stand; the owner then has a site whatever happens next. Then make the lead picture
   and put it in, then the others one by one.
5. **Write the JSON-LD, title and description** from the visible text, as
   `references/local-search.md` says.
6. **Check**: `node scripts/check-site.mjs site/index.html`, with the script's path inside this
   skill's folder, and fix every FAIL. Then compute the contrast of every text and control pair
   from `references/page.md`. If the session can show a page, photograph all of
   it at 375 px and 1280 px, go through the list at the end of `references/look.md`, and tab
   through it once.
7. **Report** in the user's language, in the shape below.

## Report

```text
Written: <files>
Look: <the world in one line, the lead picture, and what the look rests on>
Type: <schema.org type and why>
Open placeholders: <n>
| Placeholder | What is missing | Where |
Checked: check-site <OK | what is still failing>, contrast <lowest ratio and pair>, <viewed at
375 and 1280 px | not viewed>
Loads from other hosts: <none | what and why, needs consent and a privacy policy part>
Legal pages: <linked | missing: Impressum and privacy policy are not written by this skill>
Next: <2–4 steps for the owner, such as filling placeholders and matching the business profile>
```

The labels are translated into the user's language.

## Example

❌ A dark hero video, "Seit 1952 – 500 zufriedene Kunden ★★★★★", a Google Maps iframe and
Google Fonts on load, hours only in a JPEG, a contact form, and JSON-LD with an
`aggregateRating` and the phone number `+49 89 000000` that the page never shows.

✅ `site/index.html` for a bakery: name, "Backhaus in Augsburg-Pfersee", buttons **Anrufen**
and **Route**, the hours as a table with Sunday "geschlossen" and the Christmas break above it,
each bread rendered large with crust, flour and shadow on the dark red of the oven's bricks, the offer in the owner's words, the address with a directions link, footer links to Impressum and
privacy policy; a `Bakery` JSON-LD whose name, address, phone and hours match the text,
`[TODO PHOTO: Foto der Theke]` where a photo belongs, check-site OK, lowest contrast 5.1:1.
