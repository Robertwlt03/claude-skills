# Licenses

Not legal advice. Tables were read on 1 January 2027; when they are older than three months, open
the links in `SOURCES.md` again before you rely on a row. For ordered
work see `artist-order.md`, for AI tools and notices `generators.md`.

## licenses.csv

Start from `starter/licenses.csv`. One row per file, paths from the project folder.

| Column | Content |
|---|---|
| `file` | path; `art/pack/**` for a whole pack by one author, never for AI files; `code:game`, `text:store page`, `marketing:header` for things without a file |
| `source` | `own`, or name of the pack, library or generator |
| `author`, `license` | name; short name of the license such as `CC0`, `CC-BY-4.0`, `own work` |
| `url` | link to the file's page or license; `contract: <file name>` for ordered work |
| `ai_used`, `ai_tool` | `yes` or `no`; tool with version |
| `changes` | what was changed by hand; CC BY asks for it |
| `checked_on`, `ok` | date as 2026-12-31; `yes` from the **person**, or `yes: ...` with a reason or proof, see below |
| `ai_input_allowed` | may a generator or an AI service see this file? Open counts as no |
| `sha256`, `style_version` | fingerprint of the approved file, and `version` of `style.json` on that day; `--seal` fills both |
| `made_from` | files this one was made from, joined by ` \| `; each needs its own row, also when it does not ship |
| `no_sale_in` | countries the license leaves out, such as `EU GB KR`, or `none` after you read it |

A plain `yes` is enough only for licenses the check knows by name:

| Name in `license` | Asks for |
|---|---|
| `own work`, with source `own` | nothing |
| `CC0`, `0BSD`, `Unlicense` | nothing |
| `CC-BY-4.0`, other versions alike | author, link and license in the credits, and what was changed |
| `MIT`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, `Zlib` | license text and copyright line |
| `Apache-2.0` | license text and NOTICE file, changed files marked |
| `OFL-1.1` (fonts) | license text; the font is never sold alone |
| `CC-BY-SA`, `CC-BY-ND`, `GPL`, `LGPL`, `AGPL` with version | conditions on changes: always a reason |

**Every other text needs proof**, store licenses and contracts included: where the license text
stands and the sentence in it that allows selling, word for word.

```text
yes: legal/shop.txt "You may use the assets in commercial games."
```

- A link works too, but the script does not open links: the report says so, and you open it. A
  `.txt`, `.md` or `.html` file is compared, and the sentence is read there to its end. A missing
  file blocks.
- The person names the license text; you may look up the sentence, never make one up or shorten it.
- A quote with a ban, a limit or a condition blocks: "not", "only", "up to", "requires", "private",
  a sum of money. When the license has no sentence without one, the person asks the author for a
  written permission, which then is the file.
- The script understands English sentences. For another language ask the author for an English one.
- In a CSV, a cell with quotes stands in quotes, and the inner ones are doubled; a table program
  does that by itself.
- An unknown license of a file under `made_from` needs the proof in the row of that file.

Nothing heals a ban in the `license` cell: "not for sale", "commercial use prohibited", "personal
projects", "private", "student", "trial", "free" or "unknown" block in any case. Read every reason
and quote in the report out to the person before the release. No word list is complete, so the
script does not replace reading the license.

The check blocks a release on: a file without a row, an empty `ok`, a license as above, a missing
link, an open AI question, a file that
changed after its approval, an approval from an older style, a country where the license ends.

How an approval is tied to its file, and how countries of sale are checked, stands in
`approval-and-regions.md`.

**It reads the list, not the truth.** Open the page behind every `url` once. Typical traps:

- The license of a library holds **per file**. Freesound mixes CC0, CC BY and non-commercial.
- "Free download" is no license. Nor is a license on GitHub that covers only the code.
- A right to use is not a right to feed an AI. The Unity Asset Store terms (4 December 2024) cover
  training and input into AI programs, and forbid automated access to the store. The person buys and
  downloads; you work with names and sizes until the terms are clear.
- Most store licenses allow assets inside a game, not as loose files. Never put bought raw files
  into a public repository.
- Music can be licensed and still be claimed in videos of streamers. Ask in writing whether the
  piece is registered with a content recognition system or a collecting society.
