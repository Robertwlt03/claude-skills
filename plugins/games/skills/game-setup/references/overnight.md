# Jobs that run overnight

Renders, light baking, large builds, many test runs. **Windows commands are from the documentation,
not yet run on Windows.** Numbers without a source are starting values from judgment.

## Before the night

1. **Try one percent.** Ten frames, one map, one asset. Note time per piece, memory and temperature,
   and calculate the night from that. A job that needs 14 hours is cut today, not at 3 o'clock.
2. **Look at the first result** with the person. A night with the wrong camera is a lost night.
3. **Make pieces.** One frame, asset or map per step. Write to a name ending in `.tmp` and rename it
   when it is complete; at the start, skip what exists. Then a crash costs one piece, and "start
   again" is the whole repair.
4. **Free disk:** pieces times size, and 20 GB more.
5. **Save and close the editors.** They hold graphics memory and lock files. A job that needs one
   open gets the rules under "When the editor closes".

## The job does not hang on the chat

- A command in the foreground ends after ten minutes at most (two without a longer limit). In the
  background of an open chat there is no limit. In an unattended run background commands end after
  30 minutes, with `claude -p "<text>"` after 10, and two hours is the most Claude can ask for.
- So start the night as its own process: Windows Task Scheduler or a window the person opened. One
  command that runs the pieces, writes a log and ends with a summary of at most 30 lines.
- Do not ask for the state every few minutes. That costs tokens all night and changes nothing.
- An unattended agent only with a fixed list, a time limit, narrow permissions and its own branch.
  No upload, no push, no purchase, no installation.

## Staying awake, and back again

Note the present value first, or the PC never sleeps again:

```powershell
powercfg /query SCHEME_CURRENT SUB_SLEEP               # note the sleep value for mains power
powercfg /change standby-timeout-ac 0                  # minutes; 0 switches sleep off
powercfg /requests                                     # who keeps the PC awake right now
powercfg /change standby-timeout-ac 30                 # in the morning: the old value
```

The screen may go off. The person pauses Windows updates for the night in the settings and switches
them on again; a restart in the middle is the most common end of such a job.

## Heat and noise

- Free air, clean filters. A laptop stands on a hard surface, never on a bed or in a cupboard.
- Less power often costs little time. `nvidia-smi -q -d POWER` shows the allowed range,
  `nvidia-smi -pl <watts>` sets a limit inside it (administrator, not on every card). Try 80 % of
  the normal value with the one-percent job and measure both. NVIDIA does not say whether it
  survives a restart, so read it afterwards and set it back.
- Strange smell, switching off, or a card above its own limit (`nvidia-smi -q -d TEMPERATURE`):
  stop. A person looks at the PC; no second attempt at night.

## A watchdog

A small script beside the job, not inside it. Every minute one line: time, pieces done, free disk,
temperature. It stops **only the job it was given**, by its process number, when

- less than 20 GB are free,
- no new piece appeared for 20 minutes, or three times as long as one piece takes, or
- the card stays above its limit for several readings.

Prove it before the night: let it watch a job that does nothing, with a limit of one minute.

## When the editor closes

An engine editor can crash, update or lose its connection at night. An agent that goes on writing
then builds on code nobody has run. In one project three parts were written that way.

1. **Ask it before every piece**, with one harmless question, such as which project is open. No
   answer twice: write down the time, the last piece that ran and its version.
2. **Start it again only if the person allowed that the evening before**, once, and without deleting
   a recovery file. Otherwise it stays closed.
3. **At most one piece is written and never run.** Mark it with these words. Then do only what does
   not need the editor and does not build on that piece: texts, data, tests of pure rules.
4. Nothing of that kind left? Stop. An early end is a good result; a pile of untested code is not.
5. When it is back, run the unrun piece first.

## In the morning

**First the decisions nobody was asked about**, the dearest mistake on top:

| Assumed | Why | Price if wrong | How to take it back |
|---|---|---|---|
| saves keep one slot | nothing said in the plan | every save must be converted | before the first players: one file |

Then what was proven, what is written and never run, and what was not started.

Read the summary, not the log. Then check the result, because "finished" only means the process
ended:

- Number of pieces against the plan; the missing ones by name.
- File sizes: a file far smaller than its neighbors is broken or black.
- Three samples looked at: first, middle, last.
- Settings back: sleep, power limit, updates. Say that this was done, or that it is still open.
