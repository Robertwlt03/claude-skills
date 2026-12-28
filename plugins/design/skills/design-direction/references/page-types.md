# Which page needs which means

The kind of page decides what leads, before taste does. A shop with clay models looks like a toy, a
manga page with photographs looks like an ad, a tool with a hero looks like a brochure. Name the
type, follow its entry, and leave out what no entry asks for.

## The types

What leads the first screen, which pictures, how it moves.

**Selling a thing**
- **Hardware, one product:** the object, very large, its name, one claim. Photoreal render or studio
  photo. One scene that follows the scroll.
- **Food, drink, cosmetics:** the product in use, then the goods. One photo in use, packshots in
  one light. State changes only.
- **Fashion, furniture:** the goods, or one large photo. Photos on people and in real rooms, one
  ratio (2:3 or 5:6). State changes, a second photo on hover.

**Places and services**
- **Bakery, restaurant, café:** the food or the hands at work, open or closed now. Close photos in
  one daylight, text column about 360 px beside them. Nothing pinned.
- **Hotel, travel:** the place almost without words, "Reserve" always in view. Wide photo or quiet
  film, headings only about 30 px, 100 to 260 px between parts. Slow cross-fades, 0.6 to 1.2 s.
- **Gym, studio, club:** the room or the body at work, then times and price. Hard light on black,
  the loudest type of all (64 to 104 px, line height 0.9 to 1.0). At most three things move.
- **Practice, school, authority:** the task (book, call, find). A photo of the real rooms, an
  authority needs none. Text 17 to 19 px, column up to 630 px. Color changes only.
- **Craft, architecture:** finished work, large, about 15 to 60 words a screen. Photos of work and
  joints. Slow zoom or cross-fade.

**Software and reading**
- **Software:** one sentence and the real interface, cropped large. The interface at work moves, the
  page does not.
- **Dashboard, tool:** the data, no hero. Rows 32 to 36 px, text 14, labels 12, key numbers 20 to 40
  with tabular figures. Answers to input, 0.1 to 0.25 s. Charts everyone has read before: bars for
  time, a ring or bars for shares, a line for a trend. A chart that needs a sentence to explain it
  is the wrong chart; the idea of the page goes into what is marked, not into a new form.
- **Documentation:** title, purpose, search. Three columns, 65 to 80 characters a line. Feedback
  only.
- **Magazine, long read:** headline and one picture. A serif of 18 to 20 px, column 560 to 680 px,
  pictures up to 1300 px. A picture may stay while text passes over it.
- **Museum, culture:** the work or the place, opening times, one ticket button. Photos close enough
  to see brushwork, tiny titles.

**Play, story, stage**
- **Game, realistic:** key art or film, one picture per idea, 20 to 30 words a screen. Render at the
  game's own quality or film; never a rough live scene.
- **Game, stylized or puzzle:** one place from the game's own world, about 10 words, something to
  play with. 3D in the game's style, with designed form, palette and light. The visitor is inside
  the world, not in front of it (`motion.md`, One journey).
- **Game, drawn or pixel:** the drawn world, then play. Its own art; pixels move in whole pixels.
- **Manga, anime, comic:** one strong drawing, the title as lettering. Ink, tone, one or two accent
  colors; never 3D, photos or soft shadows. Panels that open like cuts, one signature movement.
- **Music, event:** name, date, place, ticket; the line-up as type, size shows rank. Almost still.
- **Portfolio, agency:** the work or a person, no pitch. Extreme scale (over 80 px beside 11 to 14).
  0.75 to 1.6 s with strong curves, one work turning into the next.

**Times, prices, plans** take the form people know from paper: a week is a calendar with a visible
column per day and the hours at the side, an entry as long as it lasts; on a phone each day is a
row. Entries floating without lines make the reader rebuild the grid in their head.

Two types on one page (software with a dashboard, a gym with a shop) keep one look; each section
follows its own entry.

## When 3D is right

Only when the answer to one of these is yes: is the subject itself three-dimensional software or a
game, does turning it answer a question, or can no camera get the picture (a cutaway, an exploded
view)? Then it has to pass this:

- Beside a photograph of the same kind of thing, a stranger does not say "clay", "toy" or "plastic".
- At full size there is grain, wear, a reflection with a shape in it, and a shadow that touches.
- Proportions come from measurements of a real one.

Clay comes from a gray-white material, soft light from everywhere and rounded basic shapes. If it
fails twice, change the means, not the lamp: take a photograph, or draw it.

## Restraint, in numbers

Measured on pages people name as elegant (Apple, Linear, Things, HAY, Aesop, Aman and others,
December 2026):

- **30 to 65 words on the first screen**, about 35 on the screens after it. Documentation and
  working tools are the exception.
- **128 to 160 px of air** above a section on a wide screen, 72 to 96 on a phone. Shops and tools
  take less: 48 to 96.
- **One idea, one picture, one action per screen.** One accent color. No badges, star ratings,
  icon grids or trust strips unless the user has them and asks.
- **One type family in two weights** is enough; a second only when the subject has a voice (a
  serif for reading, lettering for a comic). Large sizes at line height 1.0 to 1.1 with slightly
  tighter letters, text at 1.4 to 1.6.
- **One picture ratio per list**, one light, one ground. Products stand on the page's own color
  with a real shadow, not in cards.
- **Details on request.** Facts most visitors skip go behind a click, never off the page.

Restraint is not emptiness: the one picture that stays has to be excellent, and the price, the
time and the way to act are still one click away (`structure.md`).

## What each type gets wrong when generated

- **Hardware:** a clay model on a gradient, three feature cards, every block fading up alike.
- **Shops:** a slogan where the goods belong, mixed light, unreadable labels, discounts everywhere.
- **Places:** pictures of nowhere, opening hours in the footer, a booking button that only scrolls.
- **Software:** a fake interface of gray bars, a purple glow, three cards with icons.
- **Tools:** a hero, giant cards with one number, a color per card, numbers that count up, no
  empty, loading or error state.
- **Magazine:** lines across the whole width, a stock photo beside the subject, fading paragraphs.
- **Practices:** stock smiles, healing promises. **Hotels:** gold on black, room cards in threes.
- **Games:** the genre's stock fantasy scene, no picture of play, an idea told instead of shown.
- **Manga:** glossy digital shading, equal rectangles as panels, one line width, a rounded web font
  in the balloons, Japanese characters as decoration.
- **Events:** the date below the fold. **Portfolios:** a sentence about passion before any work.

## Check

Say the type aloud and cover the logo. Does the first screen look like the best page of that type,
or like the same page in other colors? Would its audience call it childish, or cold? Is there a
means on the page that its entry does not name? Then it needs a reason in the direction block.
