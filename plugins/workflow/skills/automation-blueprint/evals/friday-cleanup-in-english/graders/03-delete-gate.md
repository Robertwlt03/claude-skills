---
type: llm
focus: {source: file, path: BLUEPRINT.md}
weight: 1
---

BLUEPRINT.md keeps dropping databases and deleting files behind a safeguard: a dry run that lists what would be removed, plus either a person's approval or a narrow written rule (only preview_pr_ databases, only when the pull request is confirmed closed more than 7 days ago), and it never lets a database of an open pull request be dropped.
