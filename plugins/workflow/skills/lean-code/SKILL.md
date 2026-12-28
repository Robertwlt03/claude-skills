---
name: lean-code
description: Use before the first code change of every task in any language, a new feature as well as a bug that looks like a one-line fix, such as "add a cache for these API calls" or "the total is wrong, can you fix it?". Finds the root cause, reuses what the project, the standard library or the platform already has, changes only the lines the task needs, keeps validation, security and accessibility, and leaves one test. Not for reviewing finished work or for prose.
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
  report names. Then look for code that makes the same wrong assumption without calling that
  function, such as a second place that does the conversion or comparison by hand. It is the same
  bug, so fix it too.
- **Defaults, not questions.** When the task allows two readings, take the one the code and the
  request point to, and name it in one line. Ask only when the readings lead to different code
  and nothing in the project decides between them.
- **Only the lines the task needs.** Keep the existing style even where you would write it
  differently. Remove what your own change left unused; mention unrelated dead code or a nearby
  bug in one line instead of touching it. Every changed line traces back to the request.
- **Easy to read beats few characters.** A colleague understands the code in one read: names that
  say what a thing holds, early returns instead of nesting, one idea per line, no clever
  one-liners. Use the current idioms of the language version the project names, such as types,
  enums, `match` or `readonly` in PHP, where they make the code shorter or clearer. A comment gives
  a reason the code cannot show.
- **Effort fits the task.** Read the files you need in one go, do not read them again, and stop
  when the check passes.
- **Never cut what protects.** Validation at a trust boundary (requests, files, user input, other
  services), error handling that prevents data loss or a silent wrong result, security and
  permission checks, accessibility (labels, alternative texts, keyboard use), and anything the
  user asked for stay in, however lean the rest is.
- **Nothing leaves the machine** unless the user asks: no commit, push, release or message.

## Steps

1. **Read** the task and the code it touches, the callers of every function you will change,
   and the project's own helpers and dependencies (its manifest: `package.json`, `composer.json`,
   `pyproject.toml`, `Package.swift`).
   When the task spans many files or leaves open what should come out, write a short plan first
   (what must be true afterwards, every place it touches, the simplest way), let the user confirm
   it, and only then write code. A clear, small task needs no written plan.
2. **Say how you will know it works**: the test that fails today, the command whose output
   changes, the value that must come out. A bug gets a failing test first where the project has
   tests.

   **When the cause is not visible in the code you read**, first get one command that fails with
   exactly the reported symptom. Write down two or three possible causes, each with what you would
   see if it were true, and test the likeliest, one change or log line at a time. After two fixes
   that did not work, undo them and question what both assumed. If you cannot reproduce it, say
   what you tried and what you need instead of shipping a guess. Remove every log line you added.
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
   nobody sets, no scaffolding for later, no new class or helper that is used once and reads as
   well in place. When two standard ways are the same size, take the one
   that is correct on edge cases. A deliberate shortcut with a known limit (a global lock, a scan
   that is quadratic, a naive rule) gets a comment that names the limit and the way out:
   `# lean: one global lock; per-account locks if throughput matters`.
5. **Leave one check** for logic that can break (a branch, a loop, a parser, money, security):
   the smallest test that fails if the logic breaks, in the project's test setup, or a few
   asserts where it has none. A one-line change without a bug behind it needs none;
   a bug fix keeps the failing test from step 2.
6. **Run it**: the check from step 2, then the project's whole test suite and its linter. Name every
   failing test, also one you did not cause, and everything you could not run.

## Answer

Name what changed (file and function) instead of repeating the code; show code only when it is a
few lines or the user asks. Then at most four short lines: what was left out and when it would
be worth adding, the reading you chose where the task allowed two, every other place a change to
a shared function affects, and what the check ran. Explanation the user asked for (a walkthrough,
a report) is given in full; unasked prose that defends a simplification is not.

## Example

❌ "Add a cache for these API responses": a `CacheManager` class with a strategy interface, a
TTL option nobody set, a new Redis dependency, and a README section on cache invalidation.

✅ `@functools.lru_cache(maxsize=1024)` on the fetch function, one test that the second call does
not hit the network, and the line "Left out: expiry; add `cachetools.TTLCache` if the data goes
stale within a session."
