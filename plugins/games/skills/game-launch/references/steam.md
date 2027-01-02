# Steam

Read on Valve's pages on 1 January 2027 unless marked otherwise. Open the linked page again before
you state a rule.

## Dates

| What | When | Kind |
|---|---|---|
| App fee, $100 per product | 21 days before release, for the first few titles | [rule](https://partner.steamgames.com/doc/gettingstarted/onboarding) |
| Tax check | may take up to 30 days; tax data is locked meanwhile | Valve's estimate, same page |
| Store page handed in | 7 days before it should go live; review typically 3 to 5 business days | [advice](https://partner.steamgames.com/doc/store/releasing) |
| Store page public | 14 days before release | rule, same page |
| Exact date on the page | 60 days ahead for the personal calendar's page, 3 weeks for its front-page box | [advice](https://partner.steamgames.com/doc/marketing/visibility/personalcalendar) |
| Last change of the date | 14 days before release | [rule](https://partner.steamgames.com/doc/store/release_dates) |
| Build review | 3 to 5 business days is Valve's aim; "taking up to 12 business days" | [Valve, 3 November 2026](https://store.steampowered.com/news/group/4145017/view/696528162820984745), nothing newer found on 1 January 2027 |
| Release build handed in | a month before: a rejected build waits again | experience: 15 days, and 47 for a new account, [reported 19 November 2026](https://howtomarketagame.com/2026/11/19/3-new-steam-tools/) |

- The 12 days are a state, not a rule. Read Valve's [news for
  developers](https://store.steampowered.com/news/group/4145017) for a newer one before you plan;
  an update is announced for early 2027. Demos go through the same review.
- The page is reviewed before the build can be. Both must be approved, and then nothing happens by
  itself: a person presses the button.
- A delay of more than 24 hours inside the last two weeks also takes the game out of the personal
  calendar until release. Moving it forward does no harm.
- The calendar shows Monday to Friday, never demos, and names no minimum of wishlists.
- Publishing the page needs two rights: publishing changes, and managing prices and discounts.

## Next Fest

- February 2027 is [cancelled](https://partner.steamgames.com/doc/marketing/upcoming_events). The
  next one: [14 to 21 June
  2027](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027),
  registration until 25 April 23:59, trailer current on 3 May, demo and page handed in by 10 May for
  the press preview and by 24 May at the latest. Pacific time.
- One participation per game. The release must come after the festival. The page also holds a
  sentence that says otherwise: confirm it on the registration page.
- A prologue or a demo of something already sold does not qualify.

## Demo

- Its own app, tied to the game. The mail to people who wishlisted can be sent once, within two
  weeks after the demo first becomes playable. After that it is gone.
- **After releasing the demo, publish the main game's page again**, otherwise its download button is
  missing. [Demo rules](https://partner.steamgames.com/doc/store/application/demos).
- Its own page is optional and then needs a trailer and five pictures of demo content.

## What fails the build review

From Valve's [list](https://partner.steamgames.com/doc/store/review_process/build):

- build not on the default branch, or its depot missing from a package
- changes saved but not published; debug build; missing runtime libraries
- a listed feature, language or online mode does not work, or reviewers find no one to play with
- cloud saves still set to developers only, never tried on two machines
- achievements without own name, text or icon; "captions" claimed where there are only subtitles
- not started with Steam's Play button for five minutes in the last seven days (since the last
  build, if that is older); any account counts
- runtime libraries neither chosen nor marked as not needed
- third-party account, license or copy protection not named; in-game prompts for a review

## AI and age rating

- The [survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey) asks about AI
  content that ships and that players see, hear or read, translation included. Tools that only make
  the work faster are not its focus. Content made while playing also needs its safeguards described.
- Draft, cut to the truth: "The [icons and the French text] were made with generative AI and then
  edited by hand. Nothing is generated while you play."
- Without a completed survey a game is [hidden in
  Germany](https://partner.steamgames.com/doc/gettingstarted/contentsurvey/germany). Never enter an
  IARC rating from another store there.

## Price, discount, keys

- A currency without a price means no sale there. Prices usually stay for 30 days after release.
- [Launch discount](https://partner.steamgames.com/doc/marketing/discounts): 10 to 40 %, 7 to 14
  days, set before release. No other discount for 30 days after it, after release, or after raising
  a price in any currency.
- Only the four seasonal sales lift the pause between two discounts, and only that one: a game
  released less than 30 days before such a sale cannot be discounted in it. [Themed
  fests](https://partner.steamgames.com/doc/marketing/upcoming_events/themed_sales) and Black Friday
  lift nothing. Other discounts run 1 to 14 days with 10 to 95 %. Enter planned sales under `sales`
  in `launch-plan.json`; the script counts.
- From 20 % people who wishlisted can get a mail.
- [Keys](https://partner.steamgames.com/doc/features/keys): a new developer waits three weeks after
  the app exists; up to 5,000 release keys; about 2,500 before release. Steam's buyers must not get
  a worse deal elsewhere.
- Answer requests for keys through Curator Connect, never by mail to strangers.
