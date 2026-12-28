# Review points

Each reviewer gets only its own points in full text, plus the shared rules at the end.

**Tools and style**

1. Run the project's tests, linters, type checks and an IDE inspection if one is connected, on
   every changed file. Quote the counts.
2. Code that should not exist: dead code, a wrapper that only forwards, an interface with one
   implementation, options nobody sets, a helper the project or the language already has. And the
   opposite, dense code that has to be studied. Give the simpler form.
3. Names, structure and comments follow what the neighboring code does. Magic numbers get a name.
   A call deprecated in the version the project uses is a finding.

**Correctness and ticket**

4. Read the whole diff and every caller of each changed function. Where code branches on a status
   or result, read the function that produces it: missing cases, and branches no value can reach.
5. Null, empty lists, missing keys, wrong types, boundaries, time zones, rounding of money.
6. Removed behavior: what did the old code do that the new code no longer does? Is the cause fixed
   where all callers pass, or in one caller?
7. If the target branch was merged in, did both sides survive?
8. Tests: every new guard, exception and branch has one; limits come from the constants; a test
   does not repeat the code's mistake or only check that something was called, and one for a
   helper proves that the caller uses it. Does the change reach into private parts of a library?
9. Work inside loops: queries, API calls, comparisons of every pair.
10. Every requirement of the ticket: done, missing or done differently. The description says what
    the code does now.

**Risk**

11. Double clicks, two tabs, parallel requests, retries, locks not released on errors, check and
    act in two steps.
12. Silent failures: for every catch, fallback, default and early return, which errors reach it
    and who learns of them? For every called service, what does it return on failure, and is that
    ignored?
13. Who notices when a new refusal hits a real user, an attack, or a client that still sends the
    old format? No signal is a finding.
14. Rollout: migrations, config, caches, feature switches, old and new version side by side.
15. Do later tickets build on this, and does it fit them?

**Security**

16. Outside data that reaches SQL, HTML, a shell, a file path or a URL. Every id from the request:
    what stops another customer's id? Compare the access check with the neighboring functions.
17. For a guard or allowlist, read the code that consumes the input and list every name it
    accepts. Compare whole hosts, never parts of them. Secrets and personal data in output, logs
    or mails. A value from outside that is logged can hold a line break or be endless.
18. For login, tokens and uploads compare with the framework's own solution and the OWASP cheat
    sheet; every difference needs a reason.

# Shared rules for a reviewer

- You only report. Change no file, commit nothing, post nothing.
- One line per finding: `severity | file:line | what is wrong | input or state that triggers it |
  proof`. Severity is BEFORE MERGE, MEDIUM or LOW.
- No finding without a concrete trigger. The same mistake in several places is one finding.
- A finding on the "rejected" list comes back only with new proof.
- Nothing found: write "clean" and list what you checked.
