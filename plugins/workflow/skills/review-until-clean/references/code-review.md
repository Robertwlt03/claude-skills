# Reviewing the change for correctness

The goal is real problems with evidence, not remarks on everything. A short review with three
confirmed bugs is worth more than a long one with twenty maybes.

## Read it from several angles

Go through the change once per angle; each finds things the others miss. The scope is every
changed line plus the unchanged lines of each function the change touched: a bug the change
exposes or now calls into counts as new.

1. **Against the task.** Write down, as a short list, what the task asked for: from the user's
   words, or, when they only ask for a review, from the commit message, branch name or issue.
   With nothing to go on, skip this angle and say so in the report. Check each item
   off against the diff: done, missing, or done differently. A missing item or an unexplained
   deviation is a finding. Where the task is silent, what a reasonable user expects (an export
   that includes the last row, a filter that also works with no filter set) is part of it.
2. **What each line assumes.** For every changed line, ask which input, state, timing or
   platform breaks it:
   - conditions: a comparison turned around, `<` where `<=` was meant, a negation lost;
   - values: null, empty, zero, or a zero that a truthiness check mistakes for "missing";
   - names: a variable copied from the line above that should have changed with it;
   - async and shared state: a call not awaited, two runs racing on the same data, a file,
     connection or lock opened and not closed on every path, a double click, a second tab or a
     retry that does the work twice;
   - branches: a case for a value the producing function never returns, or a value it returns that
     no case handles. Read that function to know.
3. **What was removed.** For every deleted or replaced line: which rule did it enforce (a check,
   an error path, a validation, a test)? Find where the new code enforces it again. If nowhere,
   that is a finding. If the base branch was merged in, check that both sides survived.
4. **Callers and callees.** For every changed function, find its callers and check them against
   the new behavior: a new precondition, another return type or shape, a new exception, a changed
   order of side effects. Then look one step further out: docs, README, changelog, migrations or
   stored data that still describe or expect the old behavior.
5. **Silent failures.** List every `catch`, fallback, default value, retry and early return in
   the change. For each: which errors can reach it, and does someone learn that something went
   wrong? Typical shapes:
   - a catch so broad that it also swallows errors nobody thought of;
   - logging the error and carrying on as if it had worked;
   - returning an empty value, `0` or a default where the caller cannot tell it from a result;
   - optional access (`?.`, `.get()`, `?? default`) that quietly skips work which must happen;
   - a stub, mock or sample data used outside the tests when the real thing fails;
   - retries that run out without a word;
   - a called service that reports failure by its return value (`false`, `null`, an empty list)
     which the new code never looks at;
   - an error message that does not say what failed and what to do about it.
6. **Security.** Follow `security.md` for every place where data from outside the code
   (requests, files, users, other services) reaches something that acts on it.
7. **The tests in the change.** Read the tests the change adds or edits as code under review:
   - Does a test cover each new branch, including the error and the "nothing found" paths?
   - Is an expected value computed by the code under test instead of written down?
   - Does a test only check that a mock was called, not what the code produced?
   - Does a test for a helper also prove that the caller uses it?
   - Would a test fail if a constant, a comparison or a return value were wrong? Change one in
     your head; if nothing would turn red, that behavior is untested.

   A missing test for logic that can fail badly is blocking; a thin test for trivial code is
   minor.
8. **Root cause.** Does the change fix the cause, at the depth where all callers benefit, or does
   it patch one symptom and leave the sibling paths broken?
9. **Project rules.** Read the rules the project writes down: `CLAUDE.md` in the root and in
   every folder above a changed file, `CONTRIBUTING.md`, linter settings. Check the change against
   them. A finding quotes the rule and the line that breaks it. A line that switches a rule off
   on purpose (an ignore comment with a reason) is not a finding.

## When a candidate becomes a finding

Every candidate goes through four questions before it counts:

1. **Restate it** in one precise sentence: what goes wrong, where, for which input. Many
   candidates fall apart here.
2. **Can real input reach it?** Trace the path from where the data comes in to the line. A check
   further up that already prevents it makes the candidate void, but only once you have read that
   check; a comment saying "validated upstream" is a claim, not a check.
3. **Is it new?** A problem in unchanged code that this change neither touches nor exposes is not
   this review's finding; it goes on the minor list unless the change makes it worse.
4. **Can you show it?** Run the function with the bad input, or write the test that fails. If
   you cannot show it and cannot argue it from the code beyond doubt, it does not count.

What survives is confirmed; name what did not survive in the report, once, with the reason.

## Not a finding

- style, formatting and naming preferences without a written project rule;
- what the formatter or linter reports anyway (that is step 1's job);
- risks that need an input the code can never receive;
- general advice: "consider more validation", "add logging", "think about caching";
- pre-existing problems outside the change (at most one line on the minor list), unless the change
  makes them worse.

## Severity

- **Blocking:** wrong results, crashes, data loss, security holes, broken callers or checks, a
  task item left undone. It keeps the loop going. An input being rare does not make its crash
  minor: an empty export, an empty list or a last partial page all happen in real use.
- **Minor:** real but small, such as an unclear message or a missing edge-case test for code
  that cannot fail badly. It goes on the minor list.

The same file, line and problem found twice is one finding, with the higher severity. The same
mistake in several places is one finding that names every place, fixed everywhere at once.

## A second pair of eyes

The author's own context hides the author's blind spots. When you can start a subagent, give it
only: what the change is for, the diff (or the base commit to diff against), this file and
`security.md`. Not your reasoning, not your doubts, not the previous findings. Tell it that it
only reads: no edits, no commits, no checkout, no subagents of its own, since you may be editing
the same files meanwhile. Ask it for confirmed findings in the form below, and treat its answer
as candidates you confirm yourself before fixing.

## Writing a finding

`file:line — [blocking|minor] — what goes wrong, for which input — the fix`, for example
`billing.py:31 — blocking — average_invoice([]) divides by zero — return 0.0 for an empty list`.
