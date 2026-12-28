# Twenty Kilo

Direction: a barbell hall in hard window light. Everything is black and white; color belongs to the plates, the classes and one action.
First screen: the hall, full screen; the name bottom left at 120 px, one sentence, open or closed now, "First session free".
Signature move: the opening photograph shrinks into its place as the first training picture, without a cut.
Color: ground #08090a, raised #15171a, chalk #f4f5f6, muted #a3a7ad, rule #303439; red #d3201c from the 25 kg plate for the booking buttons and today. Plates in competition colors: red 25, blue 20, yellow 15, green 10, white 5, red 2.5, steel 1.25.
Type: Archivo only, served from `fonts/` (SIL Open Font License). Expanded (125 %) at 800 for names and numbers, as wide and heavy as a loaded bar; normal width for text.
Lettering: plain, the width of the face does the work.
Pictures: one hall made with AI, four free photographs, all graded in one pass to neutral black and white with a dark edge.
Structure: Training, Timetable, The bar, Prices, First visit, then hours and address.
Layout: one left edge (3.35vw), 144 px of air above a section at 1440, no radius beyond 2 px, no shadows.
Motion: the picture settles from 1.06 to 1 in 1.6 s, then follows the smoothed scroll into its frame. Plates slide in 0.35 s, one after another, and leave on the same curve backwards. Filter 0.2 s. Reduced motion: the finished still page.
Bar: Equinox, Aman.
Risk: the hall is generated; a real gym replaces it with its own photograph, same height, same light.

Rules
- Red: booking buttons, today, the line that shows the time, plates. Nothing else.
- Classes: First barbell blue, Kettlebell green, Powerlifting yellow, the colors of the plates.
- No color photograph; a new one goes through the same grade.
- The bar is drawn in millimeters (viewBox units). Plates 25 to 10 kg are 450 mm high and 58, 50, 39 and 35 mm wide.
- The recommended price is the light column. No badge.
- Tokens: the `:root` block in `style.css`.
- The timetable is a week calendar: a column per day, the hours on the left, a class as long as it
  lasts. The quiet hours from 9:00 to 17:00 are folded. On a phone each day is a row.
