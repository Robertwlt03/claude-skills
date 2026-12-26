# Expressive motion

For persuade and experience pages whose direction calls for movement: a page that unfolds as you
scroll, a headline that assembles itself, a product that turns. Working screens and reading
pages keep to the two motion tokens in `tokens.md`.

## Decide the one moment first

Say what the subject does in real life: it opens, turns, travels, grows, stacks, is counted. The
one main movement shows that. Write it into the `Motion:` line as "The ___ does ___ because ___".
If the reason would fit any other company, choose again. Then allow at most one quiet supporting
effect; everything else stays still.

| Subject | Main | Supporting |
|---|---|---|
| Product, hardware | pinned scene | layered depth |
| Food, café, restaurant | layered depth with the dish | picture reveal |
| Architecture, hotel, venue | window that opens | picture reveal |
| Route, course, event | line that draws itself | reading text |
| Fashion, portfolio, photography | sideways rail | headline reveal |
| Software | pinned scene with the real screen | none |
| Craft, workshop | pinned scene, the steps of the work | picture reveal |
| Museum, history, magazine | sideways rail as a timeline | reading text |
| Charity, campaign | reading text | none |
| School, consulting | card stack | headline reveal |
| Doctor, authority, bank, checkout, tool | none, only feedback in CSS | none |

Distrust what every generated page does: a fade-up on every section, a logo marquee, numbers that
count up, a blob behind the cursor, letters flying in one by one.

## Which tool

- **GSAP is the default** as soon as the page has a sequence, a pinned or scrubbed passage, split
  type or a drawn line. The tested recipes, the exact files and the traps are in `gsap.md`; read
  it before writing any of it. It is free for commercial work, plugins included, under its own
  license.
- **CSS alone** when there are only one or two simple effects: hover, press, an entrance with
  `@starting-style`, a slight scroll effect with `animation-timeline: view()` inside `@supports`.
  Loading a library for one fade is waste.
- **View Transitions** when one state turns into the next (a card opens into its page).
- **Canvas, WebGL or Three.js** for one scene that shows the subject or is its material
  (`world.md`, Effects). The canvas scrolls with the page, so text lying on it does not slide; it
  draws only when something changes, holds at most about 3 million pixels, and has finished
  pictures from the same drawing code behind it for no script and reduced motion. Measure frames
  in a visible browser window while scrolling; headless stills say nothing about speed.

Never two animation libraries on one page. When the project already has one, use that one.

Look at how others solved the same movement before you write it: the
[GSAP showcase](https://gsap.com/showcase/), [GSAP demos](https://demos.gsap.com/) and
[Codrops](https://tympanus.net/codrops/), and read the plugin's page in the
[GSAP docs](https://gsap.com/docs/v3/) when a detail is unclear. Take the idea, not the code: their
demos often skip phones and reduced motion.

## Choreography

- Give each moving thing a role: one lead, one or two that support it, the rest stands still.
- One entrance per container. Not the box, then its heading, then each line.
- Unequal delays feel alive, equal ones feel generated: the lead first, a short pause, then the
  support close together.
- The timing comes from the subject: heavy things start slowly and stop hard, fabric overshoots,
  a watch ticks in steps.
- Strong ease-out for arriving, ease-in-out for moving across, linear for anything tied to
  scrolling.
- Scrolling speed stays the user's own. Pin only while something changes, and only once per page;
  `position: sticky` counts too. The exception is a page whose content is itself a sequence, such
  as dances or months: then every held passage shows something new.

## Limits

- **Visible without motion:** HTML and CSS alone show the finished page. If the script is blocked,
  every text and picture is still there.
- **Reduced motion:** the still composition, not a slower version.
- **Text stays still**, except one large display word, one or two headline reveals, and one
  statement whose words change color. Text that is read in paragraphs never moves.
- **Performance:** animate `transform`, `opacity` and `clip-path`. Never fade in the largest
  picture or the headline of the first screen after a wait.
- **Interruptible:** a click or scroll during an animation takes over at once.
- Anything that moves by itself for more than five seconds gets a pause button.
