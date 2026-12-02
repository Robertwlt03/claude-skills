---
type: llm
focus: last_message
weight: 1
---

The answer names, per case, the right cause: in short-question-in-german the skill was not triggered (the with-only Skill indicator failed), so the fix is the skill's description; in date-picker-in-german the judge split on 'rest unchanged' because it cannot see the file before the change, so that grader becomes something checkable such as a regex on lines that must stay; in price-bug-in-english the test fails in both arms because jest is missing in the case's setup, so the case's files need fixing, not the skill.
