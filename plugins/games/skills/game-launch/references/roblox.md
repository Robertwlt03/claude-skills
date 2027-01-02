# Roblox: page, pictures, recommendations

Read in the Creator documentation on 1 January 2027. It has text versions: add `.md` to a page's
address. Open the page again before you state a rule.

## Who may see the game

A new game is first public for age-checked players of 16 and older. For younger ones it needs [all
of this](https://create.roblox.com/docs/production/publishing/kids-and-select):

- owner verified and with two-step login
- content questionnaire with a rating of minimal, mild or moderate
- a subscription held for 2 months in a row, or a refundable fee for each game
- an evaluation: 100 plays by very active, age-checked players within 60 days

So "launch for everybody on Saturday" needs about two months of lead (judgment). The person
verifies, pays and answers the questionnaire. Plays for the evaluation come from real players, never
from friends' second accounts.

## Pictures

- [Thumbnails](https://create.roblox.com/docs/en-us/production/promotion/thumbnails.md): 16:9, 1920
  x 1080, up to 10, under 3 MB each. Other shapes are stretched.
- **Without an own thumbnail the game gets no place in the Home recommendations.**
- Activate 2 to 5, so Roblox shows each group the one it plays most. Change them with a big update,
  then leave them alone.
- Keep the lower edge free, the player count covers it. Videos: real play only, 3 uploads a month, a
  refused one counts too.
- [Icon](https://create.roblox.com/docs/en-us/production/promotion/game-icons.md): square, from 512
  x 512, clear at 150 x 150.
- The picture shows what happens in the first minute. Otherwise people leave, and that counts.
- Settle the look of the game first, then make pictures. Comparing them: `picture-tests.md`.

## What the recommendations count

[Official list](https://create.roblox.com/docs/en-us/discovery.md):

1. how many who see it play it
2. who leaves in the first 60 seconds, or up to 180: against you
3. on how many days a player returns, on day 1, days 2 to 7 and 8 to 28
4. time played, at most 60 minutes per player and day
5. with less weight: days played with friends, real sessions, days with spending, Robux spent

- Averages per player, so a small game is not punished for its size.
- **Only players who came from Home count for the rank.** Those from ads, friends and videos do not.
  But plays from there can make Roblox consider the game sooner (same page, read on 2 January 2027).
  Read their numbers apart, or an ad week looks like a broken game.
- A drop right after Roblox widens the audience is normal. Wait before you repair.
- So the order is: first minute, then return, then pictures, then ads.

## Updates and numbers

- Write an event for each step of the first minutes before you spend on ads. Repair the largest loss
  first.
- [Experiments](https://create.roblox.com/docs/en-us/production/experiments.md): from about 1,000
  players a day, 14 to 60 days. Below that, watch ten people instead.
- Announce an update only when it is live in a test game and its saves load. Small ones every two to
  four weeks beat one large one that slips.
- After each update compare the same weekdays, a week before and after: return, first-minute exits,
  errors.

## Honest offers

Many players are children. Refuse these, also when a top game does it: countdowns that start again,
crossed-out prices nobody ever paid, "almost won" wheels, a purchase button where the close button
was, pressure through friends.

- Paid random items need the real odds, in numbers that sum to 100 %, [before the
  purchase](https://create.roblox.com/docs/en-us/production/monetization/randomized-virtual-items-policy.md).
  That also covers keys, spins and luck boosts bought with Robux.
- Ask `PolicyService` for each player. Where `ArePaidRandomItemsRestricted` is true, offer a fixed
  order, a direct purchase or nothing.
- Simplest and best for a first game: no random items for money.
- Read prices at run time. Regional prices differ from any number in the code or in a picture.

## Before the button

Test game and live game are separate games with separate saves. The person publishes. Check before
that: the questionnaire still fits the build, the thumbnail is active, the game starts on a weak
phone, the last good version is known and can be restored.

After it, join the live game and read its version. A server keeps the version it started with, so an
old one can still run. [`game.PlaceVersion`](https://create.roblox.com/docs/reference/engine/classes/DataModel#PlaceVersion)
on the server must match the newest entry in the place's version history; a small label in the
settings menu shows it. "Published" in Studio is no proof.
