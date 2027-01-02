# Publishing

Read this before a game is made public, when a game was limited or moderated, and when it sells
random items, shows ads, uses AI or lets players write. Roblox changes these rules every few
months. The state here is from 2026-12-30: open the linked page again before you call something
allowed or forbidden. This is not legal advice.

Contents: getting published · questionnaire · paid random items and trading · text and chat · AI ·
ads · children and personal data · icon, thumbnails, text · is the fix live? · what only the user
can check

## Getting published

[Publish games and places](https://create.roblox.com/docs/production/publishing/publish-games-and-places)

- New games are private. The first release goes only to age-checked players of 16 and over. It needs
  an account in good standing that is at least two days old, an age check, and at least the first
  question of the content questionnaire.
- For all ages: verified account, two-step verification, the complete questionnaire with a result
  of Minimal, Mild or Moderate, and a fee of 1,000 Robux or a Plus or Premium membership for two
  months in a row. Then a review with 100 plays by engaged players within 60 days. The pages differ
  on when the fee is paid back (25 engaged players over 60 days, or 90 days), so plan it as spent.
- Accounts for children (5 to 8) see Minimal and Mild; those for 9 to 15 also Moderate.

## Questionnaire

[Content ratings](https://create.roblox.com/docs/production/promotion/content-ratings)

- Without content ratings nobody can play. Answers that do not fit the game lead to moderation.
- After every update ask again: new blood, fear, gambling looks, sale of random items, AI, free
  drawing, private rooms?
- Some answers raise the age no matter how harmless the rest is: free drawing or building of
  pictures that others see (16+), social hangouts (16+, with private rooms 18+), content from other
  games (13+), long conversations with an AI or an AI that remembers earlier sessions (18+).
- A title or description that says "hangout" already makes the game one.

Compare the answers with the code, and list what the user has to answer with "yes". Only the user
fills it in.

## Paid random items and trading

[Paid random items](https://create.roblox.com/docs/production/monetization/paid-random-items)

It counts as paid if Robux are involved anywhere: bought coins that open an egg, luck boosts,
paid rerolls, paid steps that end in a random reward.

- Show the chance of **every** result as a number, together 100 %, **before** the purchase. An
  icon with "i" alone is not enough; the button needs a word such as "Details". If one-time items
  change the chances, the display changes with them. Nobody may end up with nothing.
- Ask `PolicyService:GetPolicyInfoForPlayerAsync(player)` in a `pcall` on the server.
  `ArePaidRandomItemsRestricted` → do not offer it, or sell the item directly. If the call fails,
  treat the player as restricted. Check it again in the function that opens the item: a hidden
  button protects nothing.
- `IsPaidItemTradingAllowed` works the same way for trading bought items.
- The displayed chances and the ones in the code have to come from the same table.
- They have their own question in the questionnaire and can raise the age rating.

## Text and chat

[Text filtering](https://create.roblox.com/docs/ui/text-filtering) ·
[Chat guidelines](https://create.roblox.com/docs/chat/guidelines)

- Every text by a player that others can see (signs, pet names, boat names, notes to a trade) goes
  through `TextService:FilterStringAsync` on the server, and is then read with
  `GetNonChatStringForBroadcastAsync` or `GetNonChatStringForUserAsync`. If that fails, show
  nothing, never the original.
- Saved text is filtered again when it is loaded; store the original only on the server.
- At most one such text per player in 60 seconds, enforced on the server. Conversations belong only
  in `TextChatService`. Roblox limits the text features of games whose signs are used as chat, for
  at least 24 hours and until an update is out.
- With [platform chat](https://create.roblox.com/docs/chat/platform-integrated-chat),
  `Player.Chatted` and `OnIncomingMessage` see empty text. It is required for all games
  from May 2027. Commands move to `TextChatCommand`.
- Chat depends on age and age check: no goal of the game may need it.

## AI

[Games with generative AI](https://create.roblox.com/docs/generative-AI)

- As soon as players can trigger a model, the questionnaire needs a "yes", and players need a
  visible note at the start and while they use it.
- What a model of another company says is the creator's responsibility: filter it like text by a
  player. My advice on top: a limit per player and an off switch.

## Ads

[Rewarded video](https://create.roblox.com/docs/production/promotion/rewarded-video-ads)

- The reward is a developer product granted in the receipt handler, never Robux and never random.
- Ask for an available ad right before offering it. Protect the player while the ad runs, and
  pause what they could lose.
- `AreAdsAllowed` from PolicyService decides per player. Public game, identity check, two-step
  verification and 2,000 different visitors a month are required.

## Children and personal data

[Kids and Select](https://create.roblox.com/docs/production/publishing/kids-and-select) ·
[Right to be forgotten](https://create.roblox.com/docs/cloud-services/data-stores/right-to-be-forgotten) ·
[Community Standards](https://about.roblox.com/community-standards)

- Advice, not a rule by Roblox: save the user id and progress, nothing else. No names, no chat, no
  location, no free text about a person. Do not send player data to own
  servers without a reason the user can name.
- No links to outside pages, and no asking for contact outside Roblox.
- Requests to delete a player's data have to reach all stores: see "Limits" in `saves.md`.

## Icon, thumbnails, text

[Thumbnails](https://create.roblox.com/docs/production/publishing/thumbnails) ·
[Icons](https://create.roblox.com/docs/production/publishing/experience-icons)

- Icon square, at least 512 × 512, still readable at 150 × 150. Thumbnails 16:9, 1920 × 1080, under
  3 MB, up to 10; keep the bottom edge free, because the player count covers it.
- Without an own thumbnail the game gets no place in the home page's recommendations
  ([Discovery](https://create.roblox.com/docs/discovery)).
- Show only what is in the game. For a broad audience: no blood, no weapon pointed at the viewer,
  no gambling, no horror faces. No promises of Robux.
- Videos: three uploads a month, rejected ones count too; no voice-over.

## Is the fix live?

Read on 2027-01-01: [release updates](https://create.roblox.com/docs/projects/update-games) ·
[`PlaceVersion`](https://create.roblox.com/docs/reference/engine/classes/DataModel#PlaceVersion) ·
[version history](https://create.roblox.com/docs/projects/version-history) ·
[error report](https://create.roblox.com/docs/production/analytics/error-report)

Publishing does not change a running server. It keeps the version it started with until it empties
or is restarted, so for hours old and new servers run side by side. "I fixed it and it still
happens" is therefore first a question about the version, and only then about the code.

1. **Saved or published?** Only publishing reaches players. Restoring an old version does
   not publish it either.
2. **Which version does the server run?** `game.PlaceVersion` on the server: compare it with the
   number in Version History. It is 0 in a place that was never published. One line in a server
   script settles later reports: `print("version", game.PlaceVersion, "server", game.JobId)`.
3. **Every place?** A game with several places has a version for each; restart is chosen per place.
4. **Restart**: Creator Hub → the game → Configurations → Server management → Restart Servers, with
   "Restart only servers with outdated versions". A delay of 1 to 60 minutes lets rounds end.
   Meanwhile players still reach old servers through invites, teleports and profiles. Only the user
   presses this; it moves real players.
5. **Did it help?** In the error report, pick the place, turn on "Show version" and filter
   "New errors since". The performance dashboard can be broken down by place version. Compare the new version
   with the old one, not today with yesterday.

If the format of saved data changes, old servers can write the old format over the new one: read the
version stored in the save, and restart outdated servers right after publishing. A money hole stays
open until the last old server is gone; what was won through it stays in the saves.

## What only the user can check

The answers in the questionnaire, the account's status, the fee, the prices in Creator Hub, the
rights to music, meshes and pictures, and the settings for private servers and access to places.
List them as open points, and never fill them in, pay or publish on your own.
