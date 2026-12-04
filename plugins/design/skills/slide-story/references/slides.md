# Slides

Each slide is a title that claims something and a body that proves it. The audience reads the
title, checks the evidence and looks back at the speaker; anything that makes them read longer
competes with the speaker.

## Evidence for a title

| The title claims | Show |
|---|---|
| A size, a change or a result | One large number with its unit, period and source ("38 % fewer tickets, May to Sept") |
| A trend, a comparison or a share | One chart, the part that proves the claim highlighted and labeled on the mark |
| How something works or in which order | A diagram of the real steps, every arrow labeled |
| What something looks like | A real screenshot or photo from the user, cropped to the part that matters |
| What people say | One short quote with who said it, from the user's material |
| Options side by side | A table of at most four rows and three columns, the deciding row marked |
| A few equal steps | A list of at most three short items, when the list is itself the evidence |

On-screen text besides the title stays under about 30 words; a pre-read may carry up to about 60.
What the speaker says goes into the notes, not on the slide.
The brief's own words ("audience: management", "the ask") never appear on a slide.

## Charts

- One chart per slide, of the kind the claim needs: a line for a trend, bars for a comparison, a
  single number when there is only one.
- The title states the finding; the axis titles state what and in which unit; the data source
  sits small under the chart.
- Labels sit on the marks instead of in a legend; the series that proves the title gets the one
  accent color, the rest stays neutral.
- No 3D, no pie with more than three slices, no second y-axis; the value axis of bars starts
  at zero.
- Built from the user's numbers only. Inline SVG in the HTML deck, the format's native chart
  elsewhere; a data table or a sentence in the notes gives the same numbers to screen readers.

## Pictures

- Only a picture that proves or shows the title: a product screenshot, the real site, the
  team's own photo. No stock photos of handshakes, light bulbs or people pointing at screens.
- Only pictures the user supplied or pointed to, used with their rights. No generated images
  presented as real, no made-up logos of customers.
- Every picture gets alt text that says what it proves, not what it is ("Checkout now fits on
  one screen", not "screenshot").

## Speaker notes

- What the speaker says, in spoken language: an opening line, the explanation of the evidence,
  the bridge to the next slide. About 100 to 200 words per slide for a live talk.
- Where the details go that left the slide: the full number, the method, the caveat.
- The source of every number on the slide, as `Source: <file or document>, <where in it>`.
- In the HTML deck an `<aside class="notes">` per slide; in other formats the format's notes
  field, never a text box on the slide.

## When data is missing

- Show a visible placeholder in place of the value, `[missing: <what, period>]`, styled so it
  cannot be mistaken for real data, and keep the slide's claim honest about it.
- If the claim depends on the missing value, weaken the title to what the known data supports or
  drop the slide.
- List every placeholder in the report with what the user has to supply.
- A plan or date the material states as a condition ("if we start in October, they are ready
  by mid-November") is usable as that condition; it is not missing.
- Numbers derived from the user's data (a share, a change in percent) are fine; say in the notes
  how they were computed.
