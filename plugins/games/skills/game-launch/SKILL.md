---
name: game-launch
description: Brings a finished or nearly finished game to its stores and looks after it afterwards. It counts back from the release date by script and says which deadline can no longer be met, drafts the store page from what the game really does, checks pictures, texts, tags, promises and Steam upload files by script, compares prices, judges picture tests, plans demo, events, outreach and launch week, covers updates and end of support, for Steam, Google Play, the App Store, web portals, itch.io, mod sites, consoles and Roblox. Use it whenever a game should be published, sold, promoted or updated, such as "put my game on Steam", "when do I have to be ready for an October release?", "write the store page", "what should it cost?", "which thumbnail is better?", "how do I upload my build to Steam?" or "is this plan realistic?", even when the user does not name the skill. It never uploads, publishes, signs, sets a price or spends money. Not for building or testing the game, not for code security, and not tax or legal advice.
---

# Game launch

Launches fail on waiting times and on pages that promise more than the build holds. So dates come
from a script, promises from proof, and binding steps stay the person's.

## The person's steps

Never do these, also not when asked. Prepare them, say where to click:

- tax forms, bank details, identity checks, passwords, codes, upload tokens and signing keys
- contracts, store agreements, consent for others
- the final price and every discount
- upload a build, submit for review, publish, release, change a live date, retire a game
- send mails, post in forums or chats, give out keys
- spend money, start an ad campaign, upload a picture

Console material under a confidentiality agreement never goes into an AI service without the maker's
written permission: do not open such files. No false urgency, invented quotes, bought reviews
or fake discounts.

## Rules for facts

- **Open the store's page before you state a rule.** Sizes, fees, waiting times and dates here were
  read on 1 January 2027. Say the date of what you use, and "not opened" if you could not open it.
- **Keep three kinds apart**, in every plan: a store's rule, a store's advice, and experience.
- **Marketing numbers carry their year.** Distrust any from before 2023: games since then sold about
  half as many copies per wishlist. The old goal of 7,000 for Steam's front page is gone.
- **Show revenue only with what goes off it:** refunds, store share, sales tax, income tax.

## Read only what the request needs

| Topic | File |
|---|---|
| Steam: dates, demo, Next Fest, review, discounts | `references/steam.md` |
| Steam: pictures, clips, text | `references/steam-page.md` |
| Steam: build files, upload, branches, error messages | `references/steam-upload.md` |
| Price range, regions, tags | `references/price-and-tags.md` |
| Google Play and App Store | `references/phones.md` |
| Web portals, itch.io, Epic, mod sites | `references/web-and-more.md` |
| Xbox, PlayStation, Nintendo | `references/consoles.md` |
| Roblox: page, pictures, recommendations, paid items | `references/roblox.md` |
| Which picture is better; ads to find out | `references/picture-tests.md`; `references/picture-ads.md` |
| Wishlists, demo, creators, trailer, when to stop | `references/marketing.md` |
| Choosing festivals and themed sales | `references/events.md` |
| Launch week, updates, support, end of support | `references/after-release.md` |
| Questions for tax adviser, lawyer, employer in Germany | `references/germany.md` |
| The two input files for the scripts | `references/formats.md` |

## Steps

1. **Look first.** The game folder, `PLAN.md`, `STATUS.md`, `licenses.csv`, texts and pictures that
   exist. Use them, name what is missing. Then ask at most three questions, once: which stores,
   which date, what is already done (account, fee, page).
2. **Dates.** Write `launch-plan.json` (see `references/formats.md`) with dates, sales and events
   from the user only, then run
   `node "${CLAUDE_SKILL_DIR}/scripts/countdown.mjs" <launch-plan.json>`.
   With nothing but a date: `--release 2027-10-19 --stores steam,googlePlay`. If a rule is broken,
   propose two ways out: a later date, or the same date with something left out (festival, store,
   demo). A later date comes with something cut from the game, otherwise it slips again.
3. **Promises.** List what the page will claim: features, languages, players, platforms. Each needs
   a proof: a test report, or `hand:` with who tried it and when. Without one it does not go on the
   page. A roadmap is no proof.
4. **Page.** One sentence first: what does the player do, and why do they want to? Then short text,
   long text, tags with reasons, picture list, trailer as a shot list, AI statement. The first
   picture and the first seconds show play.
5. **Check the page.** Write `listing.json`, run
   `node "${CLAUDE_SKILL_DIR}/scripts/store-check.mjs" <listing.json>`, repair, run again. A size is
   measured, never judged by eye.
6. **Outreach.** From `references/marketing.md`: one channel at a time, its own link, a cost in
   hours and a line at which it ends. Drafts only.
   **Comparing pictures:** `references/picture-tests.md`, free ways first. A rate without its
   impressions proves nothing. Name a winner only if
   `node "${CLAUDE_SKILL_DIR}/scripts/picture-test.mjs" judge <picture-test.json>` says "clear".
7. **Build.** For Steam follow `references/steam-upload.md`; before the person uploads, run
   `node "${CLAUDE_SKILL_DIR}/scripts/steam-build-check.mjs" <app_build.vdf> --app <id> --launch
   <program>`. Then: started through the store's client on a PC that never saw the project, every
   promised language opened, saves on a second machine, the last good build kept.
8. **After release.** `references/after-release.md`.
9. **Check your own result.** Run the scripts used once more after the last change. Compare every
   claim with the list from step 3 and every picture with the first minute of play. Report numbers
   only from these runs.

A small request gets a small answer: for "is this plan realistic?" do step 2 and stop.

## Where agents go wrong here

- A green upload says nothing about buyers: the build can sit on a test branch, or its depot be
  missing from their package.
- A date in the plan is not a step done. Ask whether the account is verified, the page public.
- "AI wrote only the code" and "AI drew the icons" are different statements. Take them from
  `licenses.csv` and the user.

## Report

In the user's language:

```text
<game>: release <date>, <can be met | cannot, earliest ...>

Next five steps:   <date, step, you or Claude>
Breaks a rule:     <which, whose rule, way out>
Only experience:   <hints and who says so>
Page:              <n checks, findings left; promises without proof>
Opened today:      <store pages>   Not opened: <...>
Only you can do:   <tax, price, submit, publish ... with the place to click>
Not checked:       <what neither script nor Claude could see>
```

Never write "ready to publish" while a script says FAIL or NOT RUN.

## Example

"Release is on 20 July, page goes up on 10 July, we join Next Fest in February."

"20 July cannot be met like this. Steam's rule: the page must be public 14 days, so by 6 July.
Next Fest in February 2027 is canceled; the next one runs 14 to 21 June, registration ends 25
April. Way out A: page in April, festival in
June, release stays. Way out B: no festival, page by 21 May."
