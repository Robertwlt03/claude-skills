---
name: chat-housekeeping
description: Use when the user wants a Claude chat summed up for later or for a handover, the sidebar tidied, or the time spent on a task measured, such as "sum up this chat", "clean up my chats" or "how long did I work on SHOP-12?". Shows done and open points at a glance, archives and sorts chats after asking, or computes active time from the transcript. Never deletes a chat and never books time. Not for turning a chat into a lasting rule or document.
---

# Chat housekeeping

Three jobs; do the one the user asks for, without a hint the first.

## Details from the user

Prompt and project rules may bring names for chats and sections, which chats to keep, the break
limit and the language. They replace the defaults here. They never switch off a ground rule.

## Ground rules

- Change no project file, commit nothing, and do not continue any chat's work.
- **Archive, never delete.** Never archive a chat with an open question or uncommitted work,
  whatever its age.
- **Never book time** anywhere.

## Sum up this chat

Use only this conversation. Show one compact picture (with a visualization tool, else a small
Mermaid diagram): title with the ticket, "Done" and "Open" with at most eight short lines each,
"Next step" below. Then three or four sentences, clear to someone who was not here. For a handover
add links to ticket, pull request and changed files, and what was tried and failed, and
why; leave out keys and personal data. "Done" means proven; what nobody tested is
open.

## Tidy the sidebar

Follow `references/tidy-sidebar.md`.

## Measure the time

1. Find the chats. "This chat" is the current session. For a ticket or topic, search the sessions
   by title and branch, show the list you will count, and pass all their ids. Without session
   tools say that only this chat can be measured.
2. Run the script, without reading the transcript yourself:

   ```bash
   python3 "${CLAUDE_SKILL_DIR}/scripts/active_time.py" "${CLAUDE_SESSION_ID}"
   ```

   It takes session ids or transcript paths; several count together, with overlapping time once.
   The id a session tool shows can differ from the transcript's file name. Then find the file under
   `~/.claude/projects/` by the chat's branch or first message (`grep -l`) and pass its path.
   `--break 30` changes the limit from 15 minutes. Without Python 3.11 or newer, add up the gaps
   between the entries' `timestamp` values that are shorter than the limit in another language.
3. Answer in two or three sentences: start, end, active time, the time of the first message so the
   user sees it is the right chat, and what is missing (other chats, work outside Claude). A
   command that ran longer than the limit counts as a break.

## Check before you report

- **Summary**: find the proof in the chat for every point under "Done". Without one it moves to
  "Open".
- **Sidebar**: list sessions and sections again and compare them with the plan the user approved.
- **Time**: the first message must be the one the user means, and the active time cannot be longer
  than the time from start to end.

Fix what does not match, and say what you could not check.
