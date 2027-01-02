# Which store picture is better?

Read on the stores' pages on 2 January 2027; open a page again before you state its rule.
(judgment) marks a starting value of this skill, (staff post) a forum post by Roblox's people, maybe
outdated. Paid showings, and children who see them: `picture-ads.md`.

## Order of work

1. **Appearance first.** Settle the look of the game, then make pictures.
2. **Write the truth down:** "In the first minute you ...". The picture shows exactly that. Name
   the place in the game for every thing in it; what has none goes. A picture that promises more
   wins clicks and loses players.
3. **Two or three ideas, not twenty.** Each gives another reason to play: an action, a place, other
   people. Another color of the same picture is too small a difference to measure.
4. **Look at it small,** among pictures of similar games.
5. **Test with people, then with the store's free tool.** Ads come last, only if the person wants to
   spend.
6. **Write it down:** dates, source, impressions, plays, verdict, choice.

## Free: the five-second test

Before the first person looks, write down the question, the answer that counts and the number that
is enough. About twelve strangers, one picture each, five seconds: "What do you do in this game?" If
fewer than nine name the main action, change the picture (judgment).

To choose between two, show both, swap the sides for every second person and ask which they would
open. Ten of twelve must agree before it is more than a coin toss. That is taste, not behavior.
Claude replaces none of the twelve. With children a parent agrees first; note only the answer.

## Free: the stores' own tests

| Where | What it tests | What it counts | Limits |
|---|---|---|---|
| [Roblox home page](https://create.roblox.com/docs/en-us/production/publishing/thumbnails.md) | 2 to 5 active thumbnails | plays of some length per impression, so a false promise loses | sends more people to the picture that wins in each group: a service, not an even test |
| [Google Play](https://support.google.com/googleplay/android-developer/answer/12053285?hl=en) | up to 2 variants against the current page: icon, feature graphic, screenshots; per language also texts | installs or opens | published apps only, ends after 6 months, one thing [for at least a week](https://google.play/business/store-listing-experiments/) |
| [App Store](https://developer.apple.com/app-store/product-page-optimization/) | up to 3 variants: icon, screenshots, preview video | conversion rate | up to 90 days, one test at a time, fixed after the start; icons must already be in the published app, new pictures pass review |

- **Roblox:** under about 1,000 players a day the result may say little (staff post, 2024). Leave a
  test alone for 7 days, and expect an old winner to keep most of the traffic (staff posts, 2025).
  Keep several active afterwards. Numbers per thumbnail are [kept for 30
  days](https://create.roblox.com/docs/en-us/cloud/guides/analytics/metrics.md): write them down
  weekly. "Experiments" tests the game, not pictures.
- **Google Play:** "More data needed" and "draw" are results.
- **Apple** advises 90 % confidence, looser than the script's 95 %.
- **Steam:** the pages read name no such test. Two weeks before against two weeks after is a hint at
  best, see `steam-page.md`.

## Before any test in a store

```text
node <skill>/scripts/picture-test.mjs need --from 2 --to 3 --pictures 2
node <skill>/scripts/picture-test.mjs luck --rate 2 --pictures 20 --impressions 500
```

`<skill>` is this skill's folder. `need` gives the impressions per picture: about 3,800 to tell 2 %
from 3 %, about 420,000 to tell 2.7 % from 2.8 %. Use the game's own rate, not one from a forum.
`luck` shows how high the best of equal pictures climbs by chance: of twenty at 2 % with 500
impressions each, usually to 3.2 %.

Then fix in writing: what counts, impressions per picture, last day, what happens in a tie.

- Same days, source and audience. Home page, search and ads each have their own rates.
- At least one full week, no holiday, no large update.
- One change at a time: not the picture and the title together.
- No stop at the first lead.

## Judge the result

`picture-test.json`, filled only with numbers the person read off:

```json
{
  "source": "Roblox home page", "days": 14, "planned": 4000, "looks": 1,
  "pictures": [
    { "name": "boat", "impressions": 4210, "plays": 88 },
    { "name": "storm", "impressions": 4105, "plays": 139 }
  ]
}
```

`plays` holds what the store counts: clicks, plays or installs, the same for all. `planned`:
impressions per picture, written down before. `looks`: how often somebody checked and could have
stopped. Leave out what nobody knows. `worthFinding`: the gain in percent that would matter, 50 if
not given (judgment). List every picture, also the losers.

`node <skill>/scripts/picture-test.mjs judge picture-test.json`

| Verdict | Say |
|---|---|
| clear | ahead of every other picture by more than luck explains, among these people. Hint "unequal distribution": say "ahead", not "better" |
| not clear | enough data, no winner found. Keep the picture that shows the game best |
| too few | no result. It names the number needed |

**Too few is the normal case for a small game.** Then decide by judgment: the picture more strangers
understood, or the one closest to the first minute. Say "chosen, not measured".

If the new players leave sooner, the picture promises too much.

## Why the picture that got the money proves nothing

Ad systems give more showings to what they expect to work. Google says so for its [own
ads](https://support.google.com/google-ads/answer/112876?hl=en), and that showings can be unequal
even without it. An early lucky click can feed itself. A picture with a few cents spent was **not
tested**, which says nothing bad about it. Look at impressions before rates.
