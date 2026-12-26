# Code that should not exist

The best outcome of this step is a smaller diff. Read the change once with a single question:
which lines could go, and what would the code look like without them?

## The ladder

For every new piece of code (function, class, option, dependency, layer), climb until a rung
holds. The higher the rung, the less code there is to read, test and keep alive.

1. **Is it needed at all?** Nobody asked for it, nothing calls it, or it serves a case that
   cannot happen yet. Delete it; later can add it when later arrives.
2. **Does the codebase already have it?** A helper, a type or a pattern a few files away. Reuse
   it. Search before you believe something is new: rebuilding what exists is the most common
   kind of extra code.
3. **Does the standard library have it?** Sorting, counting, grouping, date and path handling,
   parsing, formatting, `sum`, `max` with a key, sets and counters.
4. **Does the platform have it?** A database constraint instead of a check in code, a native form
   field instead of a widget, CSS instead of script, the framework's own validation.
5. **Does a dependency the project already has do it?** Use it. Never add a new dependency for a
   few lines of work.
6. **Can it be one line?** Then it is one line.
7. **Only then** the smallest code that works.

## Signs to look for

- An interface, base class or factory with one implementation; a strategy with one strategy.
- A class with one method and no state worth keeping; a wrapper that only forwards.
- Options, flags and parameters no caller sets; configuration for values that never change.
- Hand-written loops that rebuild `sum`, `any`, `max`, `sorted`, `join`, `Counter` and friends.
- Caching, retrying or batching around something that is neither slow nor able to fail.
- Checks for states that trusted code inside the same module can never produce.
- Dead code: unused functions, imports, parameters, branches, commented-out code.
- A copy of an existing helper with slight changes; two functions that differ in one value.
- A fix patched into every caller instead of once in the shared function they all use.

- A cast, `any` or optional field that hides what the data really is.
- A special case for one caller inside a general flow, or a business rule in a view or a query in
  a template: logic in the wrong layer.
- A half-finished move: the old and the new way side by side.
- Code in another style than the file around it.

Then ask once: is there another shape of the data or the flow that makes a whole branch
unnecessary? If it stays inside the change, use it. If it reaches further, propose it in the
report and leave the code.

## Never cut

Some code looks like extra and is not. Keep:

- validation of input at a trust boundary (requests, files, user input, other services);
- error handling that prevents data loss or a silent wrong result;
- security measures and permission checks;
- accessibility: labels, alternative texts, keyboard use;
- anything the user explicitly asked for;
- the one small test that guards a non-trivial piece of logic;
- clarity: a shorter form that is harder to read (nested conditional expressions, a dense chain
  in one line) is not a cut. Fewer lines count only while the code stays as easy to follow.

## Writing a finding

One line each: `file:line — what to cut — what replaces it`, for example
`billing.py:12 — TotalCalculator, a class with one method — sum(i.amount for i in invoices)`.
It blocks when the extra code is in the change and the replacement is clearly simpler; a matter
of taste goes on the minor list.
