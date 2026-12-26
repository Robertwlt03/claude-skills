---
name: persona-jury
description: Prepares a hard decision (a code plan, an interface, a design) with about ten independent personas in fresh sessions and a jury that weighs their opinions and gives one result with the strongest objection per point. Started by hand, because it costs many tokens.
argument-hint: <the question to decide>
disable-model-invocation: true
---

# Decide with a persona jury

Question from the user: $ARGUMENTS

The user started this by hand, so prepare the briefing and the personas even when the answer looks
obvious to you, and keep your own opinion out of them. When the question seems small for ten
personas, say so in one line and offer five or a direct answer.

## Details from the user

Prompt and project rules may bring sources, fixed options, personas, the design system, languages
and where screenshots come from. They replace the defaults here. They never switch off a ground
rule.

## Ground rules

- **Read only**: no change to code, design files, tickets or documents. Only the run folder is
  written: `decision-<topic>` in the system's temporary directory.
- **Personas start only after the user's go.**
- Each persona sees the briefing and the sources, never another opinion. Roles only, no personal
  names.
- Every claim names its source: file and line, design node, ticket or page.
- For an interface everyone judges the real thing: screenshots of today's page or design. If they
  cannot be made, say so before the go.

## Steps

1. **Briefing.** Read only what the question needs and write `briefing.md`, at most one page: the
   question, today's state with links, two to six decision points, known options worded neutrally,
   constraints, what a good result must achieve, what is out of scope, paths of screenshots. No recommendation: a favorite in the
   briefing makes ten equal opinions.
2. **Personas.** About ten from `references/personas.md`, each with one line: role, what it cares
   about, what it would never accept. Show briefing, personas and one collected question. **Wait
   for the go.**
3. **Opinions.** One fresh session or subagent per persona, side by side, on a cheaper model. Each
   writes `persona-<NN>-<role>.md` as `references/personas.md` says. Restart a failed one once,
   then go on without it and say so.
4. **Jury.** One fresh session on the strongest model reads everything and writes `jury.md`: which
   persona chose what per point; agreement, real conflicts with the evidence that would settle each, claims without a source; one
   decision per point with its reason, the opinions it rests on and the strongest objection; the
   overall answer without contradictions (code: steps, files, tests, order; interface: layout,
   texts, empty, error and loading states); open questions. A majority is no reason: one
   well-founded objection can win.
5. **Check.** Open the source of every decision yourself and mark what does not hold. For an
   interface, build the result as a small static page in the run folder and compare its screenshot
   with today's.

## Report

`Decision point | Decision | Reason | Strongest objection`, then the overall answer, the open
questions and the path of the run folder. Stop there: carrying it into tickets, documents or code
is a new task.
