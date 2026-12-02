---
name: legal-pages-de
description: Drafts the legal pages of a German website from the facts the user gives and the services the site really uses, namely the Impressum under § 5 DDG and § 18 MStV, the privacy policy under the GDPR with one part per service, and the note on cookies and consent under § 25 TDDDG. It reads the site's code to find every service it loads, never invents a fact, marks every gap with a typed placeholder, cites the current law instead of the replaced TMG and TTDSG, says plainly that the result is no legal advice, and ends with the open gaps and what a lawyer should check. Use it whenever a German website needs an Impressum, a privacy policy, a cookie banner or a consent note, or such a page should be checked or brought up to date, such as "write the Impressum for my site", "privacy policy for my shop", "do I need a cookie banner" or "schreib mir ein Impressum", even when the user does not name the skill. Not for terms and conditions, contracts, a full data protection audit, or sites outside German law.
---

# Legal pages for a German website

A German website open to the public needs an Impressum, a privacy policy and, depending on what
it stores in the browser, a consent banner. Generators fill these pages with clauses for services
the site never uses and facts nobody checked. This skill writes only what is true for this site:
the facts the user gives, the services its code really loads, and the law in force today.

## Ground rules

- **No legal advice.** The pages are drafts. The answer says so in its first lines, in plain
  words, and ends with the points a lawyer should check. Never claim a page is "rechtssicher".
- **No invented fact.** Names, addresses, register numbers, VAT IDs, phone numbers, providers,
  storage periods, legal forms and the user's own decisions (such as taking part in consumer
  dispute resolution) come from the user or the site's code. Everything missing becomes a typed
  placeholder (`references/placeholders.md`); nothing is guessed to look complete. A provider's
  address written from memory is marked for checking in the report.
- **Only what the site uses.** One part of the privacy policy per service the site really uses.
  No clause for a service it does not use "to be safe": that is untrue and confuses visitors.
- **Current law only.** Cite the law in force as listed in `references/law.md`: the DDG (not the
  TMG, replaced on 14 May 2024), the TDDDG (not the TTDSG), and no link to the EU's online
  dispute resolution platform, which closed in July 2025.
- **The pages are German.** The legal pages are in German unless the user asks for another
  language; a second language is a translation of the German page, not a replacement. The answer
  follows the user's language.
- **Nothing leaves the machine.** The pages are written to files or shown; nothing is published,
  uploaded, committed or sent unless the user asks.

## Steps

1. **Collect the facts.** Read what the user gives (message, fact sheet, old pages). Read
   `references/law.md` now. Who runs the site (person, sole trader, company, club), its address,
   register, VAT ID, profession, staff count, and whether it publishes journalistic or editorial
   content (a blog, news, reports).
2. **Find the services.** If the site's code is there, search it for every request to another
   host and every cookie or storage write, as `references/services.md` describes. A service in
   the code that the user did not name goes into the pages and into the report as "found in the
   code, please confirm". A service the user names that the code does not show is kept and
   marked for checking.
3. **Write the Impressum** with `references/impressum.md`: only the items that apply, each from a
   fact or a placeholder.
4. **Write the privacy policy** with `references/privacy-policy.md`: the fixed parts, then one
   part per service from `references/services.md`, with its purpose, legal basis, recipient,
   transfer outside the EU and storage period.
5. **Decide on consent** with `references/consent.md`: which cookies and accesses need consent,
   whether a banner is needed at all, and what it must do. Write the result into the privacy
   policy and the report.
6. **Check** before reporting:
   - search the pages for the words `TMG`, `Telemediengesetz` and `TTDSG` (not inside a link:
     the official TDDDG address still reads `ttdsg`) and for `ec.europa.eu/consumers/odr`, and
     fix every hit;
   - check every name, number and address against the facts, and count the placeholders;
   - check that every service in the privacy policy is in the facts or the code, and every
     service in the code has its part.
7. **Report** in the user's language, in the shape below.

A question without pages to write ("do I need a banner?", "is a P.O. box enough?") gets a short
answer instead: the answer first, the rule and the law behind it, what would change it, and one
sentence that it is no legal advice, in about 150 words and without the report's shape.

## Report

```text
<No legal advice: one sentence that these are drafts for a lawyer to check>

Written: <files>
Open gaps: <n placeholders>
| Placeholder | What is missing | Where |

Found in the code, please confirm: <services the user did not name, or "none">
For the lawyer: <3–6 concrete points for this site>
```

The labels are translated into the user's language.

## Example

❌ An Impressum citing § 5 TMG with a made-up VAT ID, a link to the EU dispute resolution
platform, and a privacy policy with sections on Google Analytics, Facebook and a newsletter the
site does not have, introduced as "rechtssicher".

✅ An Impressum under § 5 DDG with the GmbH, its address, managing director and register entry,
`[TODO VAT_ID: USt-IdNr. eintragen]` where the VAT ID belongs, and the statement on consumer
dispute resolution; a privacy policy with parts for the host, Google Fonts loaded from Google's
servers, the embedded map and the form service found in the code; a report that says it is no
legal advice, lists one open placeholder and four points for the lawyer.
