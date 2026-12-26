# Northside Community Music School: design

Mode: persuade. The rut is keys, clefs and a smiling child on cream; its opposite is a black concert poster. Neither is used.

```text
Direction: The tram depot the school lives in: painted brick front, five bays, rails in the yard
First screen: The full-width depot front with the offer painted on it, five bays with one instrument
  each, tracks running from the bays into the booking form at the bottom edge
Signature move: Choosing an instrument sets the points: its bay lights up, its track turns yellow and
  a tram with that instrument on its blind rolls down to the form
Color: Committed. Depot red owns the front; yard aubergine, sky blue, enamel white, lamp yellow
Type: National Park Bold (letters cut like enamel signs) for headings, signs and the blind; Albert Sans for text
Layout: Five equal bays, 1200px wide at most; spacing 4 8 12 16 24 32 48 64 96; radius 6 controls, 0 building
Motion: The tram's run (900ms). Nothing else moves; reduced motion places the tram at once
Bar: London Transport Museum, Wigmore Hall
Risk: The depot is drawn, not photographed, so visitors do not see the real building yet
```

Runner-up: the inside of an instrument case (velvet, latches, luggage tag). Taken from it: every
instrument has its own fitted place. Third: the printed programme of a concert evening.

Scene: a parent on a phone on a weekday afternoon, or an adult at the kitchen table after work. The
page follows the device: depot by day in light mode, bays lit after dusk in dark mode.

## Tokens

They live at the top of the styles in `index.html`, light and dark.

| Role | Light | Dark |
|---|---|---|
| ground / on-ground | #EDF3F6 / #2E1B28 | #1E141B / #EFE6EB |
| sky | #C9E1ED | #2B2436 |
| front / on-front | #B3202C / #FFFFFF | #7E1A24 / #FFF3F2 |
| yard / on-yard | #35222F / #F6EEF2 | #150D13 / #F1E8ED |
| lamp / on-lamp | #FFC93C / #2E1B28 | #FFCF55 / #2E1B28 |
| line (stops, timetable bars) | #B3202C | #E0596A |
| danger on the yard | #FFB4AB | #FFB4AB |

## Rules

- Lamp yellow means chosen, today, next, or the main action. It is never decoration.
- The points and the tram's run appear once, in the booking form.
- Drawings are flat cut shapes in aubergine, red and white, with no outlines or shadows.
- The form never reports success unless the server has answered.
- June and December say "this month" or "next concert", because the exact dates are not known.
- Facts come from `facts.md`. Nothing is added to them.
