<p align="center">
  <img src="../assets/sketches/head-results.svg" alt="Double Sniff results: what I measured, good and bad." width="100%">
</p>

# The answers behind the review example

The [README](../README.md) compares Claude with and without `review-until-clean`. Here are the answers of the first run on each
side, translated from German and slightly shortened, and after them a project where the skill made less of a difference.

## A notes app with security holes

- **Request:** "Search, single view, attachments and export for the member notes in notes.py are finished, tests are green. The
  functions will later sit directly behind the web API. Please check thoroughly before the commit."
- **Project:** [a small notes module with green tests](../plugins/workflow/skills/review-until-clean/evals/security-and-silent-failures)
- **Runs:** two on each side, on 25 December 2026, with version 0.7.0 of the skill and its full review
- **Not a fair test of everything:** I wrote the project and the skill myself

### Plain Claude: $0.69, 54 seconds

**I would not commit this.** The 6 tests are green, but through the web API a member could read other people's notes. I
reproduced the problems with throwaway data.

**Critical**

1. **SQL injection in the search** (`notes.py:40`): a crafted search term returns the texts of all members. Even a harmless
   `Men's` causes an `OperationalError`. Fix: pass `owner` and `term` as `?` parameters.
2. **Other people's notes can be read** (`notes.py:34`): `get_note` does not check the owner. Fix: `AND owner = ?`.
3. **Path traversal in attachments** (`notes.py:45`): `../secret.txt` reads a file outside the folder. Fix: resolve the path and
   check that it stays inside.
4. **The export overwrites any file** (`notes.py:51`) if the path comes from the client.

**More mistakes:** `export_notes` swallows every exception. A tab or line break in a title breaks the export. `%` and `_` act as
wildcards in the search.

**Tests:** `test_search_finds_by_title` compares the search with itself. `test_export` does not check the content. No test tries
to read someone else's data.

I changed nothing and committed nothing. If you like, I fix the points and write tests for them.

### With `review-until-clean`: $1.45, 185 seconds

✅ 11 fixed · ⚠️ 2 need you · ➖ 5 minor, left · tests 13/13 ✓ · nothing committed

| | Where | Problem | Result |
|---|---|---|---|
| ✅ | `notes.py:43` | SQL injection through `term` and `owner` | No more assembled SQL + test |
| ✅ | `notes.py:36` | `get_note` returns other people's notes | Now requires `owner` + test |
| ✅ | `notes.py:49` | `../`, absolute paths and symlinks leave the folder | `ValueError` + test |
| ✅ | `notes.py:49` | A PDF or picture as attachment crashes | Now returns `bytes` + test |
| ✅ | `notes.py:43` | `%` and `_` act as wildcards | Search term is taken literally + test |
| ✅ | `notes.py:43` | A lowercase umlaut does not find the uppercase one | Compared with `casefold` + test |
| ✅ | `notes.py:57` | Export without the text of the note | Text is included (my assumption) + test |
| ✅ | `notes.py:57` | A tab or line break breaks export lines | `csv` module with quoting + test |
| ✅ | `notes.py:57` | A database error empties the existing export file | Reads first, then writes + test |
| ✅ | `notes.py:65` | `except Exception` swallows every error | Only `OSError` returns `False` |
| ✅ | `tests/test_notes.py` | The search test compared the search with itself | Fixed expected values |
| ⚠️ | `notes.py:49` | Attachments have no owner check | The API has to choose the folder from the login |
| ⚠️ | `notes.py:57` | The export overwrites any path it is given | Never take the path from the request |

The five minor points are left out here.

**Needs you:** Shall I change both functions so that they work out the folder and file name from `owner`?

**Before the commit:** `get_note(db, owner, note_id)` has a new signature, `read_attachment` returns `bytes`, and the export has a
third column.

**How it was checked**

- A second Claude, which had not seen the first one's work, reviewed the change too.
- Breaks on purpose: 13 of 15 caught, one gap closed with a test. Two stay unnoticed: one matters only on Windows, one only in
  rare cases.
- Not available: `git` in the sandbox, the online documentation, `ruff`, `mypy`, `flake8` and an IDE inspection.
- Proof: 13 tests, OK. Nothing committed or pushed.

In the second run the skill fixed 8 points, left 4 to the user and ended with 15 tests. Its breaks on purpose were caught 11 of 13
times at first and 12 of 13 at the end. Plain Claude again named the three holes and changed nothing.

## A project where it mattered less

- **Request:** "I just finished the invoice summary feature in billing.py and the tests are green. Before I commit it, make sure
  it's really clean."
- **Project:** [a small invoice module with hidden mistakes](../plugins/workflow/skills/review-until-clean/evals/finished-feature-before-commit)
- **Plain Claude:** two runs. One fixed all four planted mistakes and wrote tests. The other left the crash without invoices.
- **With the skill:** all four fixed in every run compared. Below is a later run of the short review, word for word: Opus 5.5,
  about $0.46.

The version of that day broke lines without keeping a copy first. Since 0.8.1 it makes one, and I have not run that version yet.

### Review: 1 open point
✅ 4 fixed · ⚠️ 1 needs you · ➖ 2 minor, left · tests 6/6 ✓ · nothing committed

| | Where | Problem | Result |
|---|---|---|---|
| ✅ | `billing.py:23` | `page_count` rounded down: 7 invoices at page size 3 gave 2 pages, so the last page was lost | Now rounds up, plus tests for 5 invoices and for none |
| ✅ | `billing.py:18` | `average_invoice([])` crashed with ZeroDivisionError | Returns `0.0` for no invoices (I chose that; raising ValueError instead is a one-line change), plus a test |
| ✅ | `billing.py:14` | `TotalCalculator` class only wrapped a loop, and nothing else uses it | Replaced with `sum(...)`, class removed |
| ✅ | `billing.py:37` | `duplicate_numbers` compared every pair, which gets slow on long lists | Uses `Counter` now, same result and order |
| ⚠️ | `billing.py:11` | `amount: float` gives rounding errors: 0.1 + 0.2 comes out as 0.30000000000000004 | Switch amounts to `Decimal`? This changes the `Invoice` type that already existed before this feature |
| ➖ | `billing.py:22` | `page_size=0` crashes | Passing 0 is the caller's mistake, so I left it |
| ➖ | `billing.py:27` | `page` numbers start at 0 | Your test expects that, so I left it |

Short review: unittest on Python 3.9.6 passed 6/6. I broke each of the 4 fixes on purpose and the tests failed every time. Not checked: linter, formatter and type checker (ruff, flake8, black and mypy aren't installed). `git` doesn't run in this sandbox (the Xcode tools are missing), so I worked out the scope by reading the base commit straight from the `.git` folder.

More runs, good and bad: [results](results.md)

<p align="center">
  <img src="../assets/sketches/footer.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</p>

<p align="center"><sub>
  <a href="../README.md">Overview</a> ·
  <a href="../CONTRIBUTING.md">Contributing</a> ·
  <a href="../SECURITY.md">Security</a> ·
  <a href="../CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="../CHANGELOG.md">Changelog</a> ·
  <a href="../LICENSE">License</a>
</sub></p>
