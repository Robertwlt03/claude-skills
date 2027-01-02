# Events: few, and fitting

Festivals and themed sales help when their visitors already want this kind of game. Lists age within
weeks, so none is copied here.

1. **Search** on the day: Steam's
   [calendar](https://partner.steamgames.com/doc/marketing/upcoming_events), then the words of the
   game's theme, kind and region with "festival" or "showcase" and the year. Look where the similar
   games took part.
2. **Open the organizer's own page** and read it. A list, a post or a search result is no source.
3. **Sort out** with five questions. One "no" is enough:
   - Is the game mainly about the theme? Steam refuses a fest to a game that only has a side mode.
   - Will the build that is asked for be ready at the deadline, a store's review included?
   - Is it worth the cost in money and hours? Paying for mere display seldom is (judgment).
   - Does its rule on AI fit what `licenses.csv` says? Not stated: the person asks the organizer.
   - Does it leave the one Next Fest and the release alone?
4. **Keep at most three**, one of them large. Write each into `events` in `launch-plan.json` with
   link and day of reading. The script refuses one without a source, past its deadline or that does
   not take the game at that time. After 30 days it wants the page read again.
5. A discount in a themed fest is an ordinary sale: enter it under `sales` too, or the pause of 30
   days breaks the next one.

The person registers, accepts terms and pays. Afterwards note wishlists and hours per event.
