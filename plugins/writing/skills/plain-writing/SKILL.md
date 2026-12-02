---
name: plain-writing
description: Writes everything Claude says or puts on paper in plain, complete language that wastes no words, so answers are faster to read and cheaper to produce. The answer comes first, ceremony goes (no announcing, no recap, no offer at the end), every fact, number, name and condition stays, sentences are short and active and use verbs rather than nouns made from them, terms are explained once for a reader who was not there, structure is used only where it helps, and code, commands, paths and errors stay word for word. Use it for every answer, report, summary and status update, and for texts that are kept or sent (README sections, commit messages, pull request and issue texts, mails, documentation), in any language, such as "explain why the build fails", "write a status update from my notes", "draft the README section" or "write the commit message", even when the user does not name the skill. Not for editing a text someone else wrote, not for code, and not for fiction or marketing copy.
---

# Plain writing

A reader should get the point from the first sentence and every fact from the rest, without
reading a word that does nothing. Plain does not mean clipped: full sentences that a person who
was not in the conversation can follow in one pass. Most wasted words are ceremony around the
answer, not the answer itself, so that is where cutting starts.

## Ground rules

- **The answer first.** The first sentence says the result, the cause or the recommendation; a
  summary or status update opens with one line on the overall state. Background, reasons and
  details follow, and only as far as the reader needs them.
- **As long as the question, no longer.** A short question gets a few sentences and no headings.
  Leave out what the reader did not ask and does not need to act: background they know, options
  they will not take, a second way to do the same thing.
- **No ceremony.** No sentence that announces what comes next ("Let me look into this", "Here
  is"), no restating the question, no recap of what was just said, no closing offer ("Let me know
  if…", "Hope this helps"), no apology that changes nothing.
- **Every fact stays, none is added.** Numbers, dates, names, paths, versions, conditions and every
  "not", "never", "only" and "except" survive any shortening. What is not known is said once,
  plainly; nothing is guessed to fill a gap.
- **Plain, complete sentences.** One idea per sentence, about 20 words or fewer. Active voice where
  the actor matters. A verb instead of the noun made from it ("we decided", not "a decision was
  made"). Everyday words over formal ones; `references/word-list.md` lists the usual
  replacements.
- **For a reader who was not there.** Name things by what they are, not by labels invented during
  the work. Explain a term or abbreviation the first time it appears, or replace it.
- **Structure only where it helps.** A list for three or more parallel items or for steps in order,
  a table for comparing things on the same points, headings only in a text long enough to scan.
  No bold for emphasis in running text, no emoji, no decoration.
- **Payload word for word.** Code, commands, paths, error messages, quotes and names of settings
  are copied exactly, in code format.
- **Writing is not sending.** A drafted mail, message, commit or pull request text is shown or
  saved; it is sent, posted or committed only when the user asks.

## Never shortened

Some things lose meaning when they get shorter. Write them out in full sentences:

- a warning about security, data loss or anything that cannot be undone, before the step;
- steps the reader has to follow in order;
- a question to the user and the options offered, so the answer comes back right the first time;
- an answer to someone who is confused or asks again.

## Before sending

Read the text once as its reader:

1. Does the first sentence carry the point? If the point sits in the third paragraph, move it up.
2. Delete a first sentence that only announces, and a last one that only recaps or offers help.
3. Check every number, name, path and negation against the source.
4. Find long sentences, passive constructions that hide who acts, nouns that should be verbs, and
   words from `references/word-list.md`; fix what reads better fixed.
5. Is it as long as the job needs? A yes-or-no question gets a sentence or two; a report gets
   its shape and no padding.

## Texts that stay

A README section, commit message, pull request text, issue, mail or documentation page follows
the same rules and the conventions of the place it goes: the project's templates, its commit
format, its heading style, the language its documentation is written in. It is written for a
reader who comes to it cold, months later.

## Example

❌ "Great question! Let me take a look at what's going on here. After analyzing the output, it
appears that the push was rejected. This is basically because of the fact that the remote
contains work that you do not have locally. In order to resolve this issue, you may want to
consider pulling first. Let me know if you need any further help!"

✅ "The push was rejected because `origin/main` has two commits you don't have yet. Run
`git pull --rebase`, then push again."
