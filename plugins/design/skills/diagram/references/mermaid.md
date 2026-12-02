# Mermaid

For Markdown that renders ` ```mermaid ` blocks, such as READMEs on GitHub and GitLab and many
documentation sites. The same rules as for SVG apply: one claim, labeled arrows, only the parts
the claim needs.

## Pick the diagram type

| Kind | Mermaid | Notes |
|---|---|---|
| Flow, architecture | `flowchart LR` or `flowchart TD` | `subgraph` for a boundary; `-->|label|` for labeled edges |
| Sequence | `sequenceDiagram` | `participant` lines first, in reading order; `->>` for calls, `-->>` for replies; `autonumber` when order is the point |
| State | `stateDiagram-v2` | `[*]` for start and end; `A --> B: event` |
| Timeline | `timeline` or `gantt` | `gantt` when durations overlap and dates matter |
| Data model | `erDiagram` | Cardinality on every relation |

Newer types (`architecture-beta`, `block`, C4) may not render on every host yet; check the host's
Mermaid version first (on GitHub, a block containing only `info` shows it) or use `flowchart`.

## Themes in light and dark

- Set no theme. GitHub, and many other hosts, pick Mermaid's light or dark theme from the reader's
  setting; an `%%{init: {"theme": …}}%%` line or `themeVariables` overrides that and usually
  leaves one of the two modes unreadable.
- No `style` or `classDef` with fill or text colors. To stress the one element the claim is
  about, change its stroke only (`classDef focus stroke-width:3px`), or a stroke color that reaches
  3:1 on white and near-black, such as `#2f7ed8` or `#d9480f`, plus a label that says why.
- Line styles carry meaning only with a label: `-.->|async|` for a dashed edge.

## Accessible

Give every diagram a title and a description right after the type line:

```mermaid
flowchart LR
  accTitle: Login
  accDescr: The browser sends the login to the API, which checks the code with the identity provider.
  browser[Browser] -->|POST /login| api[API]
  api -->|code| idp[Identity provider]
  idp -->|token| api
```

Mermaid turns them into the SVG's `<title>` and `<desc>`. The sentence before or after the block
in the Markdown states the same claim for readers who never see the picture.

## Syntax that renders

- Node ids are short words; the visible text goes in brackets: `api[Orders API]`.
- Quote labels that contain brackets, parentheses, colons, `#` or `;`:
  `a["POST /orders (JSON)"]`. A double quote inside a label is written `#quot;`, a line break
  `<br>`.
- `end` as a node name breaks a flowchart; write `End` or `finish[End]`.
- An unknown word or misspelled keyword stops the whole diagram from rendering, and a misspelled
  config key is silently ignored, so render before it ships: with the Mermaid CLI (`mmdc -i
  file.mmd -o out.svg`) or the host's preview if one is available, otherwise read the block
  against this list line by line and say in the report that it was not rendered.
- Keep `%%` comments on their own lines and free of `{` and `}`.
