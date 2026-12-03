# Evidence: labels, confirmation, contradictions, reviews

## Kinds of claim

| Kind | What it is | How it is written |
|---|---|---|
| Fact | Stated by a source and checkable by others (a price on the pricing page, a release date) | Plain, with source number |
| Figure | A count or amount someone measured (revenue in a filing, users in a report) | With unit, period and source number |
| Estimate | A number someone modeled (market size, forecast, "about 40 %") | "estimate by <who>", the method if given, the range when sources differ |
| Opinion | A judgment ("the leader", "too expensive", "easy to use") | Whose it is, as a quote or close paraphrase |
| Interpretation | Claude's own reading of the findings | Only in "What it means", with the findings it rests on |

Never write "doesn't have", "is the leader" or "has stopped" as fact unless a source says it.
Not observed is "not found on <pages>, as of <date>". Never state a motive ("because they move
upmarket") that nobody said publicly.

## When a claim counts as confirmed

- A primary source states it, or two independent secondary sources agree.
- Otherwise it is marked *unconfirmed*: one secondary source, the user's own memory, or Claude's
  own knowledge.
- Market sizes and forecasts are never confirmed facts, only estimates: give the source, the year
  and the method, and the range if several sources differ.

## Contradictions

List each one with both sides, their sources and dates. Say which is more likely right and why:
the newer one for things that change, the primary over the secondary, the one closer to the data
over the one quoting it. If none is clearly better, say that and what would settle it.

## Numbers

- Never invent or round a number into existence: market share, customer counts, revenue, growth
  and prices come from a source or are "not found".
- Keep the unit, the currency, the period and whether taxes are included.
- Compute with code when a number is derived (a share, a per-user price, a sum), and say it was
  derived and from which sources.

## Reviews and comments

When the scan reads many reviews, comments or answers, count instead of guessing:

1. State the base: how many items, from which platforms, which date range, which ratings; drop
   empty and duplicate items and say how many.
2. Draft five to eight themes, one line each, from a first read; put every item under one main
   theme. "Other" stays small; split it if it grows.
3. Count with code: items per theme, share of the base, and the split by rating or platform when
   it matters. The theme counts add up to the base.
4. Quote one or two short items per theme word for word, in their original language, with their
   source. Remove names, e-mail addresses, phone and order numbers from quotes
   (`[name]`, `[e-mail]`, `[number]`).
5. Name the bias: reviewers lean towards strong opinions and heavy users; complaints in support
   forums lean towards problems.

Write it as "<theme>: <k> of <n> reviews (<share>), e.g. '<quote>' [n]".
