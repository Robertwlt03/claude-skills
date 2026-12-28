# Threads the author can act on

One thread per problem, on its line, in the language the pull request uses:

1. A bold title with its weight: `Question:`, `Minor:`, `Nits:`, or none for a blocker.
   BEFORE MERGE gets no prefix, MEDIUM is `Minor:`, LOW goes into the shared "Nits" thread.
2. What the code does today, in one or two sentences.
3. A concrete example in a code block: input, steps, result.
4. One ask: a suggested fix, or a test that fails today.

- Small points share one "Nits" thread. A clear one-line fix may be a suggestion block,
  but only in the first post of its thread. After someone replied, reply instead of editing.
- Simple words, as an equal. Praise only when it is specific and earned; no grading.
- Name things as the code calls them, never by labels from the chat ("round 2").
- Every claim has a source you opened. A comparison ("like X does") is checked in that code first.
- A wish that belongs to another ticket is "not blocking".
- Post once: after a timeout, read the thread before sending again.

Closing comment: a short opening, then "Before merge" and "Not blocking", each thread with half a
sentence. When threads come after an earlier round, say why they come now.
