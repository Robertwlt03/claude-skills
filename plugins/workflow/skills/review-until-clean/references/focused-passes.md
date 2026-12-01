# Three focused passes

One goal per pass. Before each pass, say to yourself what it ignores; a pass that drifts into the
other goals turns shallow again. Each pass asks for concrete answers: lines, triggering
scenarios, examples, priorities.

## 1. Bugs: empty values and boundaries

Look only for values that can be null, missing or empty, and for off-by-one errors. Ignore style,
names and speed.

- Empty and missing: an empty list, string, file or result set; a missing key or field; `None`,
  `null` or `undefined`; zero where a divisor or a count is expected.
- Boundaries: the first and the last element, ranges and slices, `<` against `<=`, inclusive and
  exclusive ends, the last partial page, dates at midnight, at month ends and in other time zones.

For each risk name the line and the exact input or state that triggers it. A boundary that
contradicts the function's name, docstring or the task (a `between(low, high)` documented as
inclusive that leaves out `high`) is a bug, not a question of taste: fix it and say which reading
you chose. A boundary error works for almost every input and fails on one; test that one input. A crash or a wrong result on
an input real data can contain is blocking: fix it and add the test, even if the input is rare.

## 2. Performance: work that repeats

Look only at how often things run. Ignore style and names.

- Work inside loops that could move outside: a lookup, a file read, a query, a parsed value that
  does not change between passes.
- Hidden quadratic work: nested loops over the same data, `in` on a list inside a loop, a string
  built up with `+` in a loop, a query per item (N+1).
- The most likely real bottleneck: name the one place that will cost time first as the data
  grows, not ten small ones.

Give each suggestion an estimated improvement: **fast** (a large, noticeable gain), **medium**
(clear but moderate) or **slow** (small, only on large inputs). The rating stays with the point
also when it goes on the minor list: it is what lets the user decide whether to fix it later. A
performance finding blocks only on a hot path or with a realistic size of data; otherwise it is
minor, and still fixed where the fix costs a line, such as keeping a value instead of computing it
again in every loop pass.

## 3. Maintainability: what confuses the next person

Imagine someone joins the team next month and reads this change. Ignore bugs and speed.

- Which part would confuse them, and why?
- Which names do not say what they hold (`d`, `tmp`, `data`, `process()`)?
- Which assumptions does the code rely on without writing them down: units, order, time zones,
  "never empty", "counts from zero", "this list is sorted"?

**Code that explains itself.** Read each changed function with its comments covered. Where it is
unclear, the fix is a better name, a smaller function or a named constant, not a comment. Remove
comments that repeat the code (`# add one to the counter`), commented-out code, and comments that
no longer match the code. Keep only comments that say why: a reason the code cannot show, a
workaround with its link, a unit or limit the types cannot express. Check what the remaining
comments and docstrings claim (the parameters, the return value, "handles X") against the code,
and drop TODOs the change has done or that describe a state that is over.

**New types.** For a class, record or type the change adds: can it hold a state that makes no
sense (an end before its start, a negative count)? Then check it where it is built, not in every
user. Internals that callers can change from outside are a finding when the type relies on them.

**Current for the versions in use.** Find the versions the project runs on: the language
(`requires-python`, `engines`, the `php` entry in `composer.json`, `.tool-versions`, the CI image)
and each library the change calls (the lock file first, then the manifest). For every language
feature and library API the change uses, read the documentation of exactly that version: the
official reference, its "what's new" and deprecation pages, the library's changelog. When you can
fetch web pages or search, open the official page for that version online, at least for every API
the change adds or that you flag; your memory of an API is often a version behind or ahead. Only
without web access fall back on the installed package's own documentation and source, and say so.
Name the versions and the pages you opened in the report. When the interpreter or package
installed here is not the version the project names, a local run proves nothing about that
version: the docs are the evidence, so read them and name the page.

Name only a source you opened in this review: a page you fetched, `pydoc` or `help()` output, the
installed source, a warning you saw in a run. What you know from memory is a lead, not evidence;
open the page, or write "from memory, not checked against the docs". A source you name but did
not open is a false claim, worse than none.

- An API deprecated or removed in the version in use is blocking: replace it with what the docs
  name instead, and test the replacement.
- An older idiom that the version has a modern form for (`Optional[str]` where `str | None`
  works, a hand-written loop the standard library now covers) is minor, and fixed where it costs
  a line.
- Never use a feature newer than the version in use, however nice: the code has to run where it
  is deployed.

For each issue give one concrete fix: the new name, the extracted helper, the replacement API with
the page it comes from. A one-line comment is the fix only for a "why".
