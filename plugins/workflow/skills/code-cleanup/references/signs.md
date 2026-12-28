# Signs of code worth cleaning

Ask of every sign: what does it cost, and who pays? If the answer is "nobody", leave it.

## The structure

- **One rule in several places.** The same price, permission or format worked out twice, perhaps
  already differently. This is the most expensive kind, because fixes land in one copy only.
- **Layers that only pass on.** Imagine the class or file deleted. If the complexity vanishes, it
  was a layer for nothing; if it would spread into all callers, it earns its place.
- **Many small parts with wide openings.** Good parts hide much behind little: a caller needs to
  know one or two functions, not the order of six.
- **Special cases in other people's code.** An `if` for one customer or type inside a general
  flow. Often another shape of the data removes the whole branch.
- **Logic in the wrong layer.** Business rules in templates, database queries in views, formatting
  in the model.
- **Half-finished moves.** Old and new way side by side, two libraries for one job.
- **Files that grew past reading,** where unrelated changes keep meeting.

## Typical for generated code

- Comments that repeat the line, headings made of comment lines, notes about the edit itself
  ("now uses the new helper").
- Checks for states that cannot happen, `try` around code that cannot fail, errors swallowed with
  a log line and an empty result.
- `any`, casts and optional fields that hide what the data really is.
- A helper that exists already under another name, a wrapper with one caller, options nobody sets.
- Names that could stand anywhere: `data`, `result`, `handleProcess`, `Manager`, `utils2`.
- Tests that check the mocks, or build the expected value with the function under test.
- Code in another style than the file around it.

## The order of a cleanup

1. Delete what nothing uses.
2. Merge what exists twice and behaves the same. Where copies differ, ask which behavior is right;
   without an answer, merge only the identical ones and report the other.
3. Move logic to where it belongs.
4. Make parts simpler inside, now that fewer callers depend on them.
5. Rename last, in a step of its own, so the diff stays readable.

## Not a reason to clean

Another taste in formatting, an older but supported idiom in calm code, a pattern used
consistently everywhere, long but plain code that reads from top to bottom, two pieces that look
alike by chance and change for different reasons.
