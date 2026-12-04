---
name: automation-blueprint
description: Plans how a recurring workflow gets automated before anything is built, in a one-page BLUEPRINT.md the user approves. It maps today's steps with their inputs, outputs, owners and minutes, asks which steps can be cut before any is automated, does the math on frequency and time saved against the cost to build and keep it running, weighs the lightest option first (a checklist, a script run by hand, a scheduled job, a Claude Code hook, skill or scheduled task, a no-code tool), and names the trigger, the limits, the human checkpoints, the failure handling and what must never run unattended (sending, paying, deleting, publishing). Use it whenever someone wants a repeated chore automated or asks whether it is worth it, such as "automate my weekly report", "should I automate this?", "turn this Friday cleanup into a routine" or "how could Claude do this every morning", even when the user does not name the skill. Not for building the automation, not for one-off tasks, and not for planning a software feature.
---

# Automation blueprint

Automating a chore that should not exist, or automating it heavier than it needs, costs more
than doing it by hand: the build, the upkeep, and the day it does the wrong thing with nobody
watching. So the blueprint first finds out whether the work is needed, then picks the lightest
option that removes the real pain, and only then designs how it runs. It ends in one page the
user approves before anyone builds it.

## Ground rules

- **Plan, do not build.** Reading files, notes and the project is fine. Writing the script,
  editing a crontab, adding a hook, scheduling a task, creating an account or connecting to the
  systems involved is not. The blueprint is the deliverable; building waits for the user's yes.
- **Read before you ask.** Take what the user's message, notes and project already say. Ask at
  most one round of up to three questions, only for what changes the verdict (how often it runs,
  how long it takes, what breaks when it goes wrong), each with options and a recommendation.
  Decide the rest yourself and write it down as an assumption. When the user says to decide
  alone, ask nothing.
- **Cut before you automate.** For every step ask whether it has to happen at all, whether a
  setting in a tool already in use does it, and whether it can be done less often or merged.
  Automating a step that could be cut is waste.
- **Lightest option first.** Climb the ladder in `references/options.md` and stop at the first
  rung that removes the pain. A heavier rung needs a reason the lighter one cannot meet.
- **Numbers, not feelings.** Minutes per run, runs per year, hours to build, hours of upkeep per
  year. If the user gave no numbers, estimate them and mark them as estimates.
- **Never unattended without a gate.** A step that sends something to other people, pays or
  moves money, deletes, or publishes runs only after a person approves what it is about to do, or
  within a narrow written limit the user approves (which names, which ages, which amounts), after
  a dry run that lists the effect. Say which in the blueprint for every such step.
- **Nothing leaves the machine** unless the user asks: no commit, push, message or upload.

## Steps

1. **Map today.** Write each step with who or what does it, its input, its output and its
   minutes, how often the whole thing runs, and where it goes wrong (misses, typos, a step done
   on the wrong item). Read the user's notes and scripts for this; ask only what is missing and
   matters.
2. **Cut.** Go through the steps with the questions under "Cut before you automate". Mark each
   cut, simplify or keep, with a reason. Sometimes the verdict ends here.
3. **Do the math.** Hours a year today against hours to build plus upkeep for each option,
   using "The math" in `references/options.md`. Count the cost of an error as well as the time:
   a chore that is quick but often forgotten or done wrong can be worth automating anyway.
4. **Pick the option.** Climb the ladder, name the lightest option that fits and one heavier
   one, and say why the lighter rungs fall short. Check what the option can really do against
   `references/options.md` (a hook reacts to Claude's own actions and is no calendar; a cloud
   task cannot reach the user's computer or an internal host on its own).
5. **Design the run.** Trigger, steps marked automatic or by a person, checkpoints, the steps
   that never run unattended and what holds each, limits, access, what happens when it fails or
   does not run at all, the owner and the off switch. `references/failure-and-gates.md` has the
   patterns.
6. **Write BLUEPRINT.md** following `references/blueprint-template.md`, in the project's root or
   the folder the user works in unless they name another place, in the user's language. Keep it
   to one page.
7. **Check it** before you hand it over, and fix what fails:
   - Every step of today's map is cut, kept by hand or covered by the design.
   - The verdict follows from the numbers, or the blueprint says what else justifies it.
   - Every step that sends, pays, deletes or publishes has its gate or limit written next to it.
   - A failed run and a missed run are both noticed by a named person.
   - What the option can do matches its real abilities, and the access it needs is listed.
   - It fits on one page, with no placeholder left.
8. **Report** in the user's language, in the shape below, and ask for approval.

## Report

```text
<path to BLUEPRINT.md>: <verdict in one line>
Saves about <hours a year>, costs about <hours to build> plus <upkeep>; pays off after <time>.
Never unattended: <the gated steps, or "nothing in this workflow sends, pays, deletes or publishes">
Assumptions to check: <the ones that would change the verdict, or "none">
```

Then one line asking the user to approve or change it, and that nothing is built until then.

## Example

❌ "Automate my weekly reminder mails" answered with a Python script that reads the CSV and
sends the mails over SMTP every Monday at 8, scheduled in the same turn: nobody asked whether
the accounting tool already sends reminders, a paid invoice can still get a reminder, and a
wrong filter mails every customer at once.

✅ A BLUEPRINT.md that maps the four steps (45 minutes a week, about 38 hours a year), finds that
the accounting tool can send reminders itself but not with the user's wording, picks a script
that drafts the mails and the log entry for review, keeps sending behind the user's click after
checking the list, names Monday 8:00 as the trigger with a note to the user when the export is
missing, and ends by asking for approval.
