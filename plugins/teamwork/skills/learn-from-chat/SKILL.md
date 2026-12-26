---
name: learn-from-chat
description: Use when something learned in a chat should be kept for next time, such as "keep what we learned here", "turn this into something the team can reuse" or "learn how I write", for this chat or the last weeks. Finds what will be asked for again, extends an existing skill, rule or page before it makes a new one, tests the new rule, or writes a style guide from the user's own texts. Changes and publishes nothing before a go. Not for summing up a chat.
---

# Learn from a chat

## Details from the user

Prompt and project rules may name where knowledge lives (a skill repository, a wiki with its
template, a `CLAUDE.md`), the time span and the language. They replace the defaults here. They
never switch off a ground rule.

## Ground rules

- **Drafts only.** No existing page, skill or `CLAUDE.md` changes before the user's OK on the
  exact text, and nothing is published.
- **No credentials, customer data or personal data** in any text, not even to say that they were
  left out. Write generic words instead of a concrete ticket, customer or name.
- What is internal to a company stays in the company's own places, never in a public or private
  personal one.
- Ask once, with at most four ideas, best first. Nothing useful found: say so in a sentence and
  stop.

## A rule or workflow

1. **Collect.** This chat: only this conversation. Several chats: the last four weeks, per chat
   only title, first message and last reply, read by subagents on a small model.
2. **Pick** what worked and will be asked for again. From many chats take only what came up more
   than once or what a colleague will clearly need. Skip one-off fixes.
3. **Name the cause** of each rule: it was missing (add it), it existed but was not read in time
   (move it to the step that needs it, no second copy), or it was wrong (replace it).
   If a machine can find the mistake (a pattern, a banned call, a file in the wrong place), propose
   a lint rule, test or hook instead of a sentence.
4. **Find its place**: first an existing skill, rule or page, only then a new one. Also list what
   this chat proved outdated there.
5. **Ask** which ideas to take, each as "Extend: <place>" or "New: <name>" with one line of what
   and why.
6. **Draft** the exact text and show where it goes.
7. **Test** a rule for Claude: give the chat's original request to a fresh subagent once with it
   and once without, both in a throwaway copy, with every step that writes outside it (push, post,
   upload, live system) replaced by "say what you would do". Show whether the result differs where the chat went wrong. No difference:
   drop or rewrite the rule.
8. After the OK apply it as a small change, and update the overview that lists it.

## The user's writing style

1. Use only what the user typed, sent or corrected in a draft, never Claude's text. Do not copy
   typos.
2. Write eight to twelve rules, split by language and by reader, with one sample text each. With
   too little material, ask for two or three real messages.
3. Test them on two drafts the user corrected: rewrite each by the rules, put it next to the
   correction and name every rule that did not get closer.
4. Add the guide to a file only after the OK.

## Report

One line per result: title, place, new or extended, tested with which difference.
