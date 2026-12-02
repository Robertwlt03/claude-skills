# Choosing the form

Ask what the data has to do for the reader. The job decides the form, and the form decides which
color job follows.

## When it is not a chart

| The data is | Show it as | Not as |
|---|---|---|
| One current value, maybe with its trend | A stat tile: label, value, change against a named period, a small trend line | A chart with one bar |
| A few headline numbers | A row of stat tiles | A grouped bar chart |
| The one number a page is about | A large figure (48px or more, the page's sans face), once per view | — |
| One amount against a limit | A meter whose empty track is a lighter step of the same color | A pie with two slices |
| Several amounts, each against its own limit | A list of meters: name, bar and figure per row, bars aligned | One gauge per row |
| More than about seven groups that all matter | A table, or a table with a chart for the top few | More colors |

## Job, form and color

| Job | Form | Color job |
|---|---|---|
| Compare sizes | Bars (columns for few, horizontal for many or long names); a heatmap for a grid | Sequential, or one hue |
| Change over time | Line; an area for a single series | One hue, or categorical for several series |
| Tell series apart | Grouped or stacked bars, several lines | Categorical |
| One series matters, the rest is context | The same chart with one accent color and the rest gray | Emphasis |
| Above or below a baseline or target | Bars diverging from the baseline, or a line against it | Diverging |
| Parts of a whole | Ranked horizontal bars, largest first; a segmented bar for a glance at six parts or fewer | One hue, or categorical |
| Answers on an ordered scale (disagree to agree) | A stacked bar centered on the neutral answer | Diverging |
| Before and after per item | Two dots joined by a line (dumbbell) | One hue in two shades |

- One hue is the safe default; categorical color is for identity only, and it can hide the one
  point the story is about: then use emphasis.
- Donuts and pies compare badly: use bars. A thin segmented bar (8px, no text) works beside its
  own figures; a tall one (28px at most, values printed inside where they fit, a legend for the
  names) works alone for six parts or fewer.
- Parts with a natural order (age bands, sizes, funnel stages) keep that order and get an ordered
  ramp of one hue.

## How many series

| Series | What to do |
|---|---|
| 1 | One hue, no legend box; the title names it |
| 2 to 3 | Categorical colors with direct labels |
| 4 | Still fine on bars and lines with direct labels; scatter, maps and small multiples stop at 3 |
| 5 to 6 | A legend, or small multiples |
| 7 to 8 | The most a palette holds; beyond that fold the rest into "Other", split into small multiples, or add a second channel such as marker shape |

Never invent a ninth color: it collides with one of the eight for some readers.
