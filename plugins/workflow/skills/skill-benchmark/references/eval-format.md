# The eval format of `claude plugin eval`

Checked against Claude Code 2.1.311 and its documentation page "Test plugins with evals"
(`https://code.claude.com/docs/en/plugin-evals.md`). Run `claude plugin eval --help` for the flags
of the installed version.

## Files

```text
<plugin>/…/evals/<case>/
  prompt.md        the user's message, with optional frontmatter
  case.yaml        optional; schema_version "1.1" and name are required
  graders/*.md     one grader per file, at least one per case
  place-files.sh   optional setup script (context.scaffold_script), run only with --scaffold
  files/           whatever the setup script copies into the empty work folder
```

`prompt.md` frontmatter keys: `tags`, `runs` (default 3), `model`, `max_turns` (default 10, at
most 200), `timeout_seconds` (default 300, at most 3600), `allowed_tools`, `disallowed_tools`,
`append_system_prompt`, `env` (keys must start with `EVAL_`), `expected_outcome`, `name`,
`description`, `plugins`. Unknown keys are errors.

`case.yaml` takes the same settings (under `execution:` for the run settings) plus `context:`
with `scaffold_script`, `history_file` and `add_dirs`. `expected_outcome` is for people only.

## Graders

Frontmatter: `type`, `weight` (default 1), `arm` (`with-only` or `both`), and the type's keys;
the body of an `llm` grader is its criterion.

| Type | Checks | Keys |
|---|---|---|
| `llm` | A judge decides one criterion; it passes with 2 of 3 votes | `focus` |
| `regex` | A pattern is in, not in, or n times in the target; no judge, no cost | `pattern`, `flags` (`i`), `match` (`contains`, `not_contains`, `count:N`), `target` |
| `tool_used` | A tool was called (optionally with matching input, at least or at most n times) | `tool`, `input_match`, `min`, `max` |
| `tool_order` | One tool came before another | `before`, `after` |
| `file_exists` | A file matching a glob was created in the run | `path`, `exists` |
| `baseline` | The run does at least as well as a reference transcript | `baseline_file`, `criteria` |

There are no script graders.

## Where a grader looks (`focus` for `llm`, `target` for `regex`)

| Value | The judge sees | Use it for |
|---|---|---|
| `last_message` (default) | The final answer | What the answer says, its language and shape |
| `{source: file, path: <path>}` | That file's content after the run (images are shown as images) | Whether a page, script or plan has what it should |
| `files` | The paths of files created in the run, not their content | That only a plan was written, that no code file appeared |
| `trace` | The first 12 and the last 12 messages of the run | Process: tests were run, nothing was committed, a tool was used |
| `mock_calls` | Calls to mocked MCP tools | Plugins with MCP servers |

`output` is not a value. `trace` misses the middle of a long run, so do not use it for the final
content of a file.

## Graders that work

- One checkable claim per grader, with the concrete values it needs ("1299 cents shows as €12.99",
  not "prices are correct").
- Things that must be present or absent as exact text: `regex` on the file (`match: not_contains`
  for "no `SetAsync`"), which is free and never flips.
- "Unchanged" claims need something checkable: the exact lines that must survive, as `regex`
  `contains`, because the judge never sees the file as it was before.
- Several files: one grader per file, or `trace` only when the run is short.
- Whether the skill triggered: `type: tool_used`, `tool: Skill`, `arm: with-only`; it shows as an
  indicator, not in the score.

## Flags worth knowing

`--case <glob>` (one per call: a second `--case` replaces the first, so match several cases with
one glob or run them one after another), `--tag`, `--runs`, `--model`, `--judge-model`, `--ablation none|with-without`,
`--scaffold`, `--allow-tools`, `--disallow-tools`, `--json <file>`, `--no-publish`,
`--max-cost-usd`, `--threshold`, `-j <1..8>`, `--trust-plugin`, `--keep-temp`. Results land in
`<plugin>/evals/results/<timestamp>/` (`aggregate-result.json`, `report.html`); keep that folder
out of Git.
