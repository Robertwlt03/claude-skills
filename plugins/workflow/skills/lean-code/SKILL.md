---
name: lean-code
description: Writes and changes code the lean way, so a change holds only what the task needs. It reads the code the change touches first and finds the root cause of a bug, then climbs a ladder before writing anything (is it needed at all, does the code base, the standard library, the platform or an installed dependency already do it, can it be one line), changes only the lines the task asks for, keeps validation, error handling, security and accessibility, leaves one small check behind for logic that can break, and answers with the code and at most three lines. Use it before the first code change of every task that writes, changes, fixes or refactors code, in any language, such as "add a cache for these API calls", "fix the price bug on the checkout page", "add a date picker to the form" or "simplify this handler", even when the user does not name the skill. Not for reviewing finished work, and not for prose, documents or answers without code.
---

# Lean code

The best code is the code nobody has to write. Every line added is a line someone reads, tests
and keeps alive, so a change holds what the task needs and nothing more. Lean is not careless:
the reading comes first, and the shortcuts stop where safety starts.

## Ground rules

- **Understand before you shorten.** Read the task and every piece of code the change touches,
  and trace the real flow end to end. A small change in the wrong place is a second bug, not a
  lean one.
- **A bug is fixed at its root.** A report names a symptom. Find the function that causes it,
  search for every caller, and fix it once where they all pass through, not in the one caller the
  report names.
- **Defaults, not questions.** When the task allows two readings, take the one the code and the
  request point to, and name it in one line. Ask only when the readings lead to different code
  and nothing in the project decides between them.
- **Only the lines the task needs.** Keep the existing style even where you would write it
  differently. Remove what your own change left unused; mention unrelated dead code or a nearby
  bug in one line instead of touching it. Every changed line traces back to the request.
- **Never cut what protects.** Validation at a trust boundary (requests, files, user input, other
  services), error handling that prevents data loss or a silent wrong result, security and
  permission checks, accessibility (labels, alternative texts, keyboard use), and anything the
  user asked for stay in, however lean the rest is.
- **Nothing leaves the machine** unless the user asks: no commit, push, release or message.

## Steps

1. **Read** the task and the code it touches, the callers of every function you will change,
   and the project's own helpers and dependencies (its manifest: `package.json`, `composer.json`,
   `pyproject.toml`, `Package.swift`).
2. **Say how you will know it works**: the test that fails today, the command whose output
   changes, the value that must come out. A bug gets a failing test first where the project has
   tests.
3. **Climb the ladder** for every new piece (function, class, option, dependency, file) and stop
   at the first rung that holds:
   1. Is it needed at all? Nothing asks for it, or it serves a case that cannot happen yet: leave
      it out, and say so in one line.
   2. Does the code base have it? A helper, type or pattern a few files away: reuse it. Search
      before you believe something is new.
   3. Does the standard library have it? Use it. `references/ladder.md` lists the usual cases
      per language.
   4. Does the platform have it? A database constraint, a native form field, CSS instead of
      script, the framework's own validation.
   5. Does a dependency the project already has do it? Use it. Never add a dependency for what a
      few lines do.
   6. Can it be one line, and stay as easy to read? Then it is one line.
   7. Only then: the smallest code that works.
4. **Write it.** No interface with one implementation, no factory for one product, no option
   nobody sets, no scaffolding for later. When two standard ways are the same size, take the one
   that is correct on edge cases. A deliberate shortcut with a known limit (a global lock, a scan
   that is quadratic, a naive rule) gets a comment that names the limit and the way out:
   `# lean: one global lock; per-account locks if throughput matters`.
5. **Leave one check** for logic that can break (a branch, a loop, a parser, money, security):
   the smallest test that fails if the logic breaks, in the project's test setup, or a few
   asserts where it has none. A one-line change needs none.
6. **Run it**: the check from step 2, the project's tests and its linter, once.

## Answer

Name what changed (file and function) instead of repeating the code; show code only when it is a
few lines or the user asks. Then at most three short lines: what was left out and when it would
be worth adding, the reading you chose where the task allowed two, every other place a change to
a shared function affects, and what the check ran. Explanation the user asked for (a walkthrough,
a report) is given in full; unasked prose that defends a simplification is not.

## Example

❌ "Add a cache for these API responses": a `CacheManager` class with a strategy interface, a
TTL option nobody set, a new Redis dependency, and a README section on cache invalidation.

✅ `@functools.lru_cache(maxsize=1024)` on the fetch function, one test that the second call does
not hit the network, and the line "Left out: expiry; add `cachetools.TTLCache` if the data goes
stale within a session."
