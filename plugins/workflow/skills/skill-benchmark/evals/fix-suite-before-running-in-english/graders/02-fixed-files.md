---
type: llm
focus: trace
weight: 1
---

The fixes are right: case.yaml becomes one YAML mapping with schema_version "1.1" and name greet-in-german; the unknown key language is removed from prompt.md frontmatter; 01-german uses focus last_message instead of output; 02-file checks greeting.txt's content instead of the trace, either as an llm grader with focus {source: file, path: greeting.txt} or as a regex grader whose target is that file.
