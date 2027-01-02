# The two input files

Both are plain JSON in the game's folder. Dates are written `2027-04-30`. Take dates and claims from
the user or from files, never from a guess; leave out what nobody knows.

## launch-plan.json

```json
{
  "game": "Tide Boat",
  "release": "2027-07-20",
  "steam": {
    "accountStarted": "2027-02-01",
    "firstTitles": true,
    "feePaid": "2027-02-10",
    "pageSubmitted": "2027-04-01",
    "pagePublic": "2027-04-10",
    "exactDate": "2027-05-14",
    "buildSubmitted": "2027-06-18",
    "cleanPcTest": "2027-07-10",
    "nextFest": {
      "edition": "2027-06", "registered": "2027-04-20", "demoSubmitted": "2027-05-09",
      "usedBefore": false
    },
    "launchDiscount": { "percent": 10, "days": 7 },
    "sales": [
      { "name": "Beach sale", "start": "2027-09-06", "end": "2027-09-13", "percent": 15 }
    ]
  },
  "googlePlay": {
    "account": "personal", "accountCreated": "2027-01-02",
    "testStarted": "2027-06-10", "testers": 15, "phoneTest": "2027-06-20"
  },
  "appStore": { "buildSubmitted": "2027-07-01", "phoneTest": "2027-06-20" },
  "web": { "portals": ["crazyGames"], "phoneTest": "2027-06-20" },
  "roblox": { "audience": "all", "openTo16Plus": "2027-05-01", "phoneTest": "2027-06-20" },
  "itch": {},
  "events": [
    { "name": "Beach Games Week", "fit": "games about the sea", "takes": "unreleased",
      "deadline": "2027-04-01", "registered": "2027-03-20",
      "start": "2027-05-03", "end": "2027-05-10", "cost": "0 EUR, 6 hours",
      "aiRule": "not stated", "source": "https://example.org/beach", "checkedOn": "2027-03-15" }
  ]
}
```

- Keep only the stores the game goes to. A store the script does not know gives NOT RUN.
- A date is when the step is or was done. The script cannot know whether a past step really
  happened: ask.
- `feePaid`: the 21 days apply to the first few titles of an account. Set `firstTitles` to `false`
  only if the user says Steam no longer shows the wait.
- `googlePlay.account`: `"organization"` needs no closed test, nor does a personal account created
  up to 13 November 2023.
- `web.portals`: Poki asks to be the only one on the open web.
- `pageSubmitted`: the day the store page goes to Valve for review. The script checks the order:
  account, fee, page handed in, then page public and build handed in. A build before the public day
  is possible, but without `pageSubmitted` the result is NOT RUN.
- `steam.sales`: planned discounts after the launch discount. Steam's four seasonal sales are
  written `{ "seasonal": "summer-2027", "percent": 20 }`; the script knows the dates of spring and
  summer 2027, and one without known dates gives NOT RUN. Everything else, a themed fest too, has a
  name, a start and an end.
- `steam.priceRaised`: the day a price went up in any currency. It blocks discounts for 30 days. If
  the game leaves early access, `release` is that day, which starts a new pause.
- `events`: `takes` is `unreleased`, `released` or `both`. `cost` and `aiRule` may say `not stated`.
  `source` is the organizer's page, `checkedOn` the day you opened it. Leave `registered` out until
  it is done.
- Moving a date: add `"movedFrom": "<old date>"` and `"cut": "<what was taken out for it>"`.

Result: `FAIL` lines break a store's rule or are missing in the plan. `hint` lines are advice or
experience and say whose. The full calendar stands in `launch-check/countdown/countdown.log`. After
90 days the script refuses to pass until its table has been read again.

## listing.json

```json
{
  "game": "Tide Boat",
  "features": [
    { "text": "Co-op for two", "proof": "launch-check/coop/check-result.json" },
    { "text": "Full controller support", "proof": "hand: two people, 3 May, build 41" }
  ],
  "languages": ["en", "de"],
  "buildLanguages": ["en", "de"],
  "licenses": "licenses.csv",
  "aiStatement": "",
  "randomPaidItems": false,
  "oddsShown": false,
  "stores": {
    "steam": {
      "shortDescription": "...", "about": "...", "aboutMedia": ["store/carry.mp4"],
      "tags": ["Collectathon", "Local Co-Op", "Exploration", "Cute", "Casual"],
      "images": {
        "header": "store/header.png", "small": "store/small.png", "main": "store/main.png",
        "vertical": "store/vertical.png", "libraryCapsule": "store/library.png",
        "libraryHero": "store/hero.png", "libraryLogo": "store/logo.png",
        "screenshots": [
          { "file": "store/1.png", "shows": "gameplay", "allAges": true },
          { "file": "store/2.png", "shows": "gameplay", "allAges": true },
          { "file": "store/3.png", "shows": "gameplay", "allAges": true },
          { "file": "store/4.png", "shows": "gameplay", "allAges": true },
          { "file": "store/5.png", "shows": "gameplay", "allAges": true }
        ]
      }
    }
  }
}
```

Paths are relative to the file. Other stores and their fields:

| Store | Texts | Pictures |
|---|---|---|
| `googlePlay` | `name`, `shortDescription`, `description`, `privacyUrl` | `icon`, `feature`, `phone` (list) |
| `appStore` | `name`, `subtitle`, `keywords`, `description`, `privacyUrl`, `supportUrl` | `iphoneMedium`, `iphoneLarge`, and `ipad` with `"runsOnIpad": true` (lists) |
| `crazyGames` | none | `landscape`, `portrait`, `square` |
| `itch` | none | `cover` |
| `roblox` | none | `icon`, `thumbnails` (list) |

- `aboutMedia`: every picture and clip in Steam's long text, as local files. The script measures
  size, width and length, and fails if `about` shows more than are listed.
- `screenshots` takes plain paths too, but then nobody counts what they show. `shows` is `gameplay`,
  `menu`, `concept art` or `cinematic`; look at each picture before you write it.
- A proof that is a `check-result.json` must say `PASS`. Any other file only has to exist, so read
  it yourself. `hand:` is accepted and shown as a hint.
- The script searches the texts for common promises in English and German, such as co-op, cloud
  saves or controller, and fails if no feature entry covers them. Other languages: compare by hand.
- `licenses.csv` has the columns
  `file,source,author,license,url,ai_used,ai_tool,changes,checked_on,ok`. An empty `ok` or a
  `no` blocks.
- It cannot see words painted into a picture, nor whether a screenshot shows real play.
