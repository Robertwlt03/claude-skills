# Expressive motion

For persuade and experience pages whose type (`page-types.md`) and direction call for movement: a
page that unfolds as you scroll, a headline that assembles itself, a product that turns. Working
screens and reading pages keep to the two motion tokens in `tokens.md`.

## Decide the one moment first

Say what the subject does in real life: it opens, turns, travels, grows, stacks, is counted. The
one main movement shows that. Write it into the `Motion:` line as "The ___ does ___ because ___".
If the reason would fit any other company, choose again. Then allow at most one quiet supporting
effect; everything else stays still.

| Subject | Main | Supporting |
|---|---|---|
| Product, hardware | pinned scene | layered depth |
| Food, café, restaurant | one slow picture of the dish | picture reveal |
| Shop | none, only answers to input | none |
| Game | the game's own world at play | layered depth |
| Manga, comic | panels that open like cuts | layered depth in 2D |
| Architecture, hotel, venue | window that opens | picture reveal |
| Route, course, event | line that draws itself | reading text |
| Fashion, portfolio, photography | sideways rail | headline reveal |
| Software | pinned scene with the real screen | none |
| Craft, workshop | slow zoom or cross-fade of the work | picture reveal |
| Museum, history, magazine | sideways rail as a timeline | reading text |
| Charity, campaign | reading text | none |
| Consulting | card stack | headline reveal |
| School, doctor, authority, bank, checkout, tool | none, only feedback in CSS | none |

Distrust what every generated page does: a fade-up on every section, a logo marquee, numbers that
count up, a blob behind the cursor, letters flying in one by one.

## Seamless, not choppy

Choppy scrolling has one usual cause: too few pictures. A sequence of 12 to 18 frames over two or
three screens jumps 100 px and more per frame, and mixing neighbors shows ghosts. Apple's product
pages spend 5 to 9 px of scroll per frame (measured December 2026). So:

- **A scene tied to scrolling is a film:** 4 to 5 seconds, 30 to 60 frames a second, one camera move
  without a cut, over 1.8 to 2.2 screens. Count before you render: scroll distance in pixels divided
  by frames is below 10.
- **Set its time, do not play it.** `currentTime` follows the scroll in a straight line. Encode with
  a keyframe every 1 to 5 frames (`-g 4`), or seeking stutters. The poster stays until it is loaded.
- **Smooth the hand, not the page.** A mouse wheel moves in steps, so let the shown value run after
  the wanted one: `shown += (wanted - shown) * (1 - Math.exp(-dt / 90))`, `dt` in milliseconds, in
  one `requestAnimationFrame` loop that stops when it has arrived. Never slow down the scrolling.
- **One thing becomes the next.** Seamless is one element that turns into the following scene (the
  opening picture shrinks into the first panel), not many separate fades. Words it passes over wait
  until it has left their place, each block for itself, so no empty screen appears. Look at the
  stops in between, on the phone too, not only at both ends.
- **No film affordable?** Then move real layers with `transform`: that is smooth at any speed. A
  short frame sequence is never the cheap way out.
- **The few headlines that arrive** (see Limits) do so by time, not by scroll: once, 24 to 30 px up
  over 0.6 s, opacity over 0.8 s. At most five things move at the same moment.
- **Small answers** (hover, open, select) take 0.15 to 0.3 s and end softly. No bounce on an
  elegant page.

Prove it: scroll through once at a steady speed, once with single wheel steps and once with a
flick, in a visible window. Log the shown value; it must never stand still and then jump.

## One journey

What makes a scene feel like a place instead of a backdrop:

- **One camera, one flight.** The scroll moves a single camera through one world, from the overview
  down to eye level and out again. Change the lens with it: long (12 degrees) for the model seen
  from outside, wide (45 to 50 degrees) when standing inside. Look at the whole way in 15 to 20
  small steps; between two good views the camera likes to pass through a wall.
- **It answers the hand.** The view leans a few degrees toward the pointer, water makes rings, grass
  bends. Not while the visitor has to aim at something in the picture, and not on touch.
- **It lives without them.** Two or three quiet things move by themselves: birds, a beam, lights.
- **An impact has layers, 0 to 900 ms:** the thing itself, a ring or wave on the ground, a few dozen
  small parts that fly and fall, light on what stands around, a sound. Each one small; together they
  carry weight. At most three flashes a second, no screen shake under text.
- **Sound only on request,** with a button that says so. It may be made in the browser.

## Which tool

- **GSAP is the default** as soon as the page has a sequence, a pinned or scrubbed passage, split
  type or a drawn line. The tested recipes, the exact files and the traps are in `gsap.md`; read
  it before writing any of it. It is free for commercial work, plugins included, under its own
  license.
- **CSS alone** when there are only one or two simple effects: hover, press, an entrance with
  `@starting-style`, a slight scroll effect with `animation-timeline: view()` inside `@supports`.
  Loading a library for one fade is waste.
- **View Transitions** when one state turns into the next (a card opens into its page).
- **A rendered loop** (`render.md`) for a first screen that is alive by itself: water, steam, light.
  It looks better than a live scene and costs the visitor's device less.
- **Canvas, WebGL or Three.js** for one scene that shows the subject or is its material
  (`world.md`, Effects). The canvas scrolls with the page, so text lying on it does not slide; it
  draws only when something changes, holds at most about 3 million pixels, and has finished
  pictures from the same drawing code behind it for no script and reduced motion. An idle scene
  drops to about 20 pictures a second, rests after 15 seconds without input, and stops in a hidden
  tab: a page must not heat the visitor's laptop. Measure frames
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
- Anything that moves by itself for more than five seconds gets a pause button; a loop that repeats
  counts too.
