---
name: local-business-site
description: Builds a small, fast website for a local business (a shop, practice, craftsman, restaurant, café or club) from the facts the user gives. What visitors look for comes first (the offer, opening hours with holidays, the address with directions, phone and booking), every missing fact is a visible typed placeholder instead of an invented one, and local search is covered with schema.org LocalBusiness or a fitting subtype as JSON-LD that matches the visible text, a title and description, and one name, address and phone everywhere. It works on a phone, meets WCAG 2.2 AA, loads no fonts, maps or tracking from other hosts by default, links the legal pages without writing them, and a script checks it. Use it whenever a local business needs a website or one-page site, or its site should show hours, address and phone properly, such as "build a website for my bakery" or "a page for our dental practice", even when the user does not name the skill. Not for online shops, web apps, the Impressum or privacy policy.
---

# Website for a local business

People look up a local business on a phone, usually from a map or a search, and want four
answers fast: is it open, where is it, how do I call or book, does it have what I need. This
skill builds the small site that gives those answers from the owner's facts, marks every fact
that is missing instead of inventing it, and tells search engines the same facts the page shows.

## Ground rules

- **Facts only.** Name, offer, prices, hours, holidays, address, phone, directions, photos and
  every claim come from the user, their files or their existing site. Everything missing becomes
  a typed placeholder (`references/placeholders.md`). Never invent reviews, ratings, quotes,
  awards, founding years, prices, menu items, parking or accessibility features.
- **Visitors' questions first.** The order of `references/page.md`: the call and route actions
  and the hours before any story about the business.
- **Markup says what the page says.** The JSON-LD holds only facts written in the visible text,
  in the same words and numbers; a missing fact is left out of it, never a placeholder there.
  Name, address and phone read the same in header, body, footer, title and markup.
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
3. **Build the page** with `references/page.md`: default `site/index.html` and `site/styles.css`
   unless the project already has a structure; one page with sections unless the user asks for
   more. Write in the business's language (the user's language if nothing else is given), and
   take the colors and type from the user's brand or a project token file if there is one.
4. **Write the JSON-LD, title and description** from the visible text, as
   `references/local-search.md` says.
5. **Check**: `node scripts/check-site.mjs site/index.html`, with the script's path inside this
   skill's folder, and fix every FAIL. Then compute the contrast of every text and control pair
   from `references/page.md`. If the session can show a page, look at it at 375 px and 1280 px
   and tab through it once.
6. **Report** in the user's language, in the shape below.

## Report

```text
Written: <files>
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
the offer in the owner's words, the address with a directions link, footer links to Impressum and
privacy policy; a `Bakery` JSON-LD whose name, address, phone and hours match the text,
`[TODO PHOTO: Foto der Theke]` where a photo belongs, check-site OK, lowest contrast 5.1:1.
