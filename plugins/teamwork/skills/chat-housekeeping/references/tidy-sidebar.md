# Tidy the sidebar

Skip this chat, pinned and running ones, and runs of scheduled tasks. Never read whole
transcripts: the last user message and the last reply are enough. Give the reading to subagents on
a small model; they return one line per chat. Without session tools, say so and explain what you
would do.

1. List sessions and sections, and class each chat with a reason of at most twelve words:
   - **DONE**: result delivered, nothing uncommitted, and the user confirmed the task is finished.
     A chat that led others stays open until all of them are done.
   - **OPEN**: a pending question or approval, untested or uncommitted work, an unanswered
     message.
   - **UNSURE**: everything else.
2. Show the plan before you change anything: what gets archived, moved and renamed. Ask about the
   UNSURE ones in the same single question. For a dry run, stop here.
3. After the yes: archive; file open chats into existing sections, new ones only when none fits;
   name them by ticket and topic, without a word the section already says; delete sections without
   an active chat (a section's count may include archived ones).
4. Report `Section | Chat | Open point | Next step` and the counts archived, open, sections.
