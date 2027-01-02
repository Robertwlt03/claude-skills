# Price and tags for Steam

Claude brings the comparison and a range. **The person sets the price.** Read on Valve's pages on 1
January 2027: [pricing](https://partner.steamgames.com/doc/store/pricing),
[tags](https://partner.steamgames.com/doc/store/tags).

## One table for both

Choose 6 to 10 games (judgment) that a buyer would put beside this one: same kind of play, similar
size of team, released in the last three years. Take two that sold badly, or the table only shows
luck. Famous games are no comparison.

```text
| Game | Link | Opened on | Released | Base price | Lowest price seen | Hours | Reviews | Share good | Top 5 tags | Why comparable |
```

- Fill a cell only from a page opened now. Otherwise write `not opened`. Never fill in from memory:
  a remembered price is often a sale price or years old.
- Without web access deliver the empty table with search words and links to look up, the questions
  below and **no** range. Say that the range waits for the table.
- "Hours" comes from what players write in reviews. Number of reviews is no number of sales.

## From the table to a range

1. Sort by base price. The range is the middle half of the games that are really similar. Fewer than
   five filled rows: no range, only the rows.
2. Move inside the range with reasons the person can check: length and replay value, polish against
   the neighbors, online play that needs other buyers, languages.
3. Write three cells: lower, middle, upper, each with what speaks for it and the two games nearest
   to it.
4. Show what stays. Gross price, minus sales tax, refunds, store share and income tax. Take the
   percentages from the person or a page opened today; an unknown one stays `open`.
5. Name what the choice blocks: raising a price costs 30 days without discounts, and Valve asks to
   leave it alone for the first 30 days.

Valve's own advice: play and read reviews of similar games, and do not try to win by being cheaper.

## Regions

- Steam proposes a price per currency from the dollar price, in three ways: exchange rate only,
  purchasing power only, or several factors together. Start with the last one, which is also what
  Valve's lowest price is measured against.
- Then look at the five currencies where the page gets most wishlists. Change one only for a reason
  from the comparison table: what do the neighbors cost there?
- A currency without a price means no sale there. Lowest base price: the step of $0.99 in each
  currency. At $0.99 the largest discount is 50 %, at $1.99 75 %, at $4.99 90 %.
- New prices are reviewed by Valve, usually in one or two business days.

## Tags

Steam uses the first 20 for "More Like This", recommendations and tag pages, and the first 5 tell
what the game is. At least 5 are needed. Rare fitting tags carry more weight than "Action" or
"Indie".

1. Collect the tags of the similar games from the table. Note how many of them carry each.
2. Keep a tag only if a player would meet it in the first hour. A tag for the roadmap is a false
   promise.
3. Order: kind of game, what the player does, view or camera, theme, mood. Most exact first, broad
   words last.
4. Give each tag its reason:

   ```text
   | Place | Tag | What in the build shows it | Similar games that carry it |
   ```

5. Test: open the tag's page. Would this game look out of place there? Then it goes.
6. Put the result as `tags` into `listing.json`. Look again two weeks after the page is public:
   players add tags too, and wrong ones can be removed.

A spelling Steam does not know is not a tag. Take names from Steam's own list in the tag tool; say
"name not checked" if it was not open.
