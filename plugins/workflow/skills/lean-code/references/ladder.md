# What already exists

The rungs "standard library" and "platform" hold far more often than a first draft assumes. These
are the cases that come up again and again; check the version the project uses before relying
on one.

## Python

| Instead of writing | Use |
|---|---|
| a cache class or a memo dict | `functools.cache`, `functools.lru_cache(maxsize=…)` |
| counting in a dict | `collections.Counter` |
| grouping into lists | `collections.defaultdict(list)`, `itertools.groupby` on sorted data |
| a loop for a total, a maximum, a check | `sum`, `max(…, key=…)`, `any`, `all` |
| a data class with `__init__` and `__eq__` | `@dataclass` (`frozen=True` for values) |
| string paths and `os.path` joins | `pathlib.Path` |
| date parsing by hand | `datetime.fromisoformat`, `zoneinfo.ZoneInfo` |
| a CSV or JSON reader | `csv.DictReader`, `json` |
| a retry loop around a call that cannot fail | nothing |

## JavaScript and TypeScript

| Instead of writing | Use |
|---|---|
| a date or number formatter | `Intl.DateTimeFormat`, `Intl.NumberFormat`, `Intl.RelativeTimeFormat` |
| plural rules | `Intl.PluralRules` |
| a deep copy helper | `structuredClone` |
| grouping by a key | `Object.groupBy`, `Map.groupBy` (newer runtimes) |
| query-string parsing | `URLSearchParams`, `new URL(…)` |
| a unique list | `[...new Set(items)]` |
| an id generator | `crypto.randomUUID()` |
| a cancellable request | `AbortController`, `AbortSignal.timeout(ms)` |
| a library for one array or date helper | the built-in method, or three lines |

## Browser, HTML and CSS

| Instead of writing | Use |
|---|---|
| a date, color or range picker | `<input type="date">`, `type="color"`, `type="range"` |
| a modal with focus handling | `<dialog>` with `showModal()` |
| a popover or menu positioned by script | the `popover` attribute |
| an accordion | `<details>` and `<summary>` |
| form checks in script | `required`, `type="email"`, `pattern`, `min`, `max` |
| a script for hover, sticky or smooth scrolling | CSS `:hover`, `position: sticky`, `scroll-behavior` |
| a parent selector in script | CSS `:has()` |
| a scroll listener for lazy images | `loading="lazy"` |
| a script that hides or shows by screen size | a media or container query |

## Databases and SQL

| Instead of writing | Use |
|---|---|
| a uniqueness check before insert | a `UNIQUE` constraint |
| an "exists, else insert" in two queries | `INSERT … ON CONFLICT` (or the database's upsert) |
| a value check in application code | `CHECK`, `NOT NULL`, a foreign key |
| totals computed in a loop | `GROUP BY` with `SUM`, `COUNT` |

## PHP

| Instead of writing | Use |
|---|---|
| filtering and mapping loops | `array_filter`, `array_map`, `array_column` |
| a loop that looks for one match | `array_find`, `array_any`, `array_all` (8.4 or later) |
| the first or last element by hand | `array_first`, `array_last` (8.5 or later) |
| `strpos(...) !== false` | `str_contains`, `str_starts_with` (8.0 or later) |
| `if` chains and `switch` that pick a value | `match` (8.0 or later) |
| properties set in the constructor | promoted `readonly` properties (8.1 or later) |
| a comparison that puts `10` before `9` | `strnatcmp`, or `sort` with `SORT_NATURAL` |
| input checks by hand | `filter_var` with `FILTER_VALIDATE_EMAIL`, `FILTER_VALIDATE_INT` |
| a constant list of states | an `enum` (PHP 8.1 or later) |
| null checks in a chain | `?->` and `??` |
| the framework's job by hand | its validator, its collections, its migrations |

## Swift

| Instead of writing | Use |
|---|---|
| a formatter | `.formatted()` on numbers, dates and measurements |
| grouping | `Dictionary(grouping:by:)` |
| file and folder walking | `FileManager.enumerator(at:…)` |
| JSON mapping by hand | `Codable` |
| a custom control for a standard job | the SwiftUI control (`DatePicker`, `Toggle`, `Picker`) |

## When the ladder stops

The smallest code is right only when it is still clear. A dense one-liner, nested conditional
expressions or a clever trick that needs a comment to be read is not lean: write the plain
version. And the cases in "Never cut" in `SKILL.md` stay in whatever the ladder says.
