# Judging findings

Every finding is a claim until you proved it:

1. Open the file at the named line and read it.
2. Follow the value: where does it come from, who calls this, can it really happen? Write down the
   input that triggers it, better show it with a run. No input, no finding.
3. Does it belong to this change? If the line is not in the diff, the history names where it came
   from.

Verdicts: **accept**; **reject**, with the reason; **other ticket**; **question**, when the code
does not decide it. Never accept because a reviewer said so, never reject because it is
inconvenient. Before you believe a "clean", check the riskiest changed function yourself.

# Testing the tests

In your worktree, break the new code on purpose in 5 to 15 places, one at a time: `<=` to `<`, a
constant changed by one, a guard removed, an early return, a condition turned around. Run the
related tests after each break and put the line back at once.

- A break no test notices is a gap: name the smallest test that would catch it.
- A break that changes nothing anyone could see is no gap; say why.
- At the end `git diff` in the worktree is empty.
- Skip it for a change without logic, or when no tests can run, and say so.
