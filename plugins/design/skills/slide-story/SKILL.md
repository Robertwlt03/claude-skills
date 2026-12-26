---
name: slide-story
description: Use when the user needs a presentation, such as "make slides for the board meeting" or "a talk about our project", as an HTML deck by default or as PowerPoint, Google Slides or Marp when named. Writes the story first as full-sentence titles, gives each slide one message with evidence, adds speaker notes, and checks every rendered slide. Also reworks a deck that is a wall of bullets. Not for documents, single graphics or layout fixes alone.
---

# Slide story

A deck is an argument spoken to a room in a fixed time. The audience remembers one thing at
best, so the deck is built backwards from that thing: who is listening, what they should do or
know when it ends, and the shortest chain of claims that gets them there. Slides carry the proof;
the speaker carries the words.

## Ground rules

- **Audience and ask first.** No slide before one sentence says who is listening and what they
  should do or know afterwards. Everything that does not serve that sentence goes, however true.
- **Storyline before slides.** Write all slide titles first. Each title is a full statement (a
  claim with a verb, at most two lines), not a topic: "Tickets fell 38 % after the help center
  went live", not "Support". Read in order, the titles alone must carry the argument.
- **One message per slide, proved by evidence.** The body shows why the title is true: one
  number, a chart, a picture, a quote, a diagram or a short table. A list only when the list is
  the evidence, three short items at most. Everything else goes into the speaker notes.
- **No invented data.** Every number, date, year, quote, name, logo and picture comes from the
  user's material. A missing value becomes a visible placeholder (`[missing: Q3 churn]`) and a
  line in the report, never an estimate dressed as a fact. Sample or illustrative numbers are
  labeled so.
- **It fits the time.** The deck's length is checked against the slot before it is called done.
- **One layout, readable by everyone.** The same title position, type scale and colors on every
  slide; text large enough for the back row, enough contrast, real text instead of text in
  pictures, alt text, a language, and keyboard navigation.
- **Nothing leaves the machine.** The skill never uploads, publishes, sends or commits a deck
  unless the user asks.

## Steps

1. **Brief.** From the request and the user's material: the audience (who, what they know, what
   they care about), the ask (one sentence), the setting (live talk, pre-read, recording), the
   time slot and the format. Ask at most three questions, and only when a missing answer would
   change the storyline; otherwise take the defaults (live talk, 16:9 HTML deck, the language of
   the request) and name them in the report.
2. **Storyline.** Pick the shape, write the titles, run the title-only read and the time budget:
   `references/storyline.md`. When the user is there to answer and the deck has more than ten
   slides, show the titles before building; otherwise go on.
3. **Slides.** Give each title its evidence and its notes, pick charts and pictures only where
   they prove the title, and mark every gap: `references/slides.md`.
4. **Build.** The self-contained HTML deck from `references/deck-template.html`, as
   `references/html-deck.md` describes; another format with the tools at hand, keeping
   steps 2 and 3 unchanged and the format's own notes field for the speaker notes.
5. **Check.** Run `scripts/deck-check.mjs` on the HTML deck (titles in order, words per slide,
   notes, alt text, time against the slot), then look at every slide rendered in a browser and
   fix what is cut, crowded or unreadable: `references/checks.md`. Repeat until both are clean.

## Report

The file first, then in the user's language: the titles alone as a numbered list, the estimated
speaking time against the slot, every placeholder for missing data, the defaults taken, and how
the slides were checked or what could not be checked.

## Example

❌ Twelve slides titled "Agenda", "Background", "Numbers", "Next steps", each with seven bullets
in 16px type, a stock photo of a handshake, a growth chart with an invented Q4, and no notes for
a ten-minute slot.

✅ Six slides for the same slot: the ask on the first ("We need two more support staff by
March"), three slides that each prove one claim with one chart or number from the user's sheet,
one that names the risk, one that repeats the ask with the date; notes of about a minute each;
Q4 shown as `[missing: Q4 tickets]`; and every slide looked at in a browser before the report.
