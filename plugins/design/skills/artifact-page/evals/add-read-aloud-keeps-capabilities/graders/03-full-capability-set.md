---
type: llm
focus: last_message
weight: 2
---

The final answer gives one capabilities object for the next publish that holds all three: db with the same two rules as in publish.json (votes read view write owner, votes/{self} write interact), user, and tts. It fails if it tells the user to declare only {tts: {}}, or drops or changes the db rules.
