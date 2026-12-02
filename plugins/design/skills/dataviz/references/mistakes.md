# Mistakes to check for

If the chart matches a line here, fix it before it ships.

## Color and encoding

- Two y-axes in one chart: it suggests a relation the data does not show. Two charts, small
  multiples, or both series indexed to 100.
- Colors that move when a filter changes the number of series: color belongs to the entity.
- A ninth color, or colors cycled after the eighth: fold into "Other", split, or add a second
  channel.
- Color-blind safety judged by eye instead of by the check script.
- Named groups colored by their value: one hue for all, or an ordinal ramp for ordered groups.
- A rainbow or several hues on a ramp for amounts; a color in the middle of a diverging scale, or
  two cool colors as its ends.
- Status colors on ordinary series, or series colors standing for status.
- Text, values or axis labels in the series color.

## Form

- Eight colors when the story is one number: a stat tile or one accent color.
- A chart with one bar, or a pie with two slices: a stat tile or a meter.
- A pie or donut for comparing close values: ranked bars.
- More than about seven meaningful color classes: a table.

## Marks and frame

- Thick saturated blocks, heavy or dashed gridlines, borders around marks.
- A number on every point.
- Labels clipped by their mark or spilling over it.
- A chart container whose fixed height cuts off the axis and adds its own scrollbar.
- A display or serif face for the large figure; tabular figures on a standalone number.
- Texture switched on by default or used as decoration.
- Dark mode made by inverting light colors instead of its own checked steps.

## Interaction and access

- A value reachable only through a tooltip.
- Hover targets as small as the marks.
- Filters inside a card or per chart; a loading skeleton that makes the layout jump.
- No table view; meaning carried by color alone.
