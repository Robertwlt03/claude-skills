<p align="center">
  <img src="assets/sketches/head-changelog.svg" alt="Double Sniff changelog: every release, newest first." width="100%">
</p>

# Changelog

All notable changes to this project are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Eight pages built with the `design` skills in `assets/examples/`, one for each kind of page, with
  the facts each one started from: a product, a shop, a bakery, a gym, software with its dashboard,
  a game, an anime and a magazine article.
- The README opens with the same review with and without the skill, says who needs which pack, and says when
  plain Claude is enough and what I do not know.
- Three pages behind it: what the skills can and cannot do (`docs/scope.md`), every measurement,
  bad ones included (`docs/results.md`), and the full answer behind the example
  (`docs/example-review.md`).
- The security policy says what runs on your machine, what the skills do to your files and how to
  get back. The contributing guide asks for less when the change is small, and invites you to prove
  a skill wrong. A code of conduct.
- New plugin `teamwork` (0.1.0) with ten skills for working with others: `split-changes`,
  `ticket-batch`, `ship-pr`, `review-pr`, `answer-review`, `test-page`, `doc-screenshots`,
  `persona-jury`, `chat-housekeeping` and `learn-from-chat`. Each takes a team's own formats,
  hosts and links from the prompt or the project's rules, so a team's prompts stay short.
- `review-until-clean` tests the tests: it breaks the new code on purpose in 5 to 15 places, one
  at a time, adds a test for every break nobody noticed, and reports how many were caught. It also
  looks for ignored failure values of called services and for branches no value can reach.

- `code-cleanup` in `workflow` turns code that has grown messy back into good code: it finds at most
  five places worth it, shows each as before and after, lets you pick, pins down the behavior with
  tests, cleans in small steps and adds a check so it does not come back. The `workflow` plugin
  is 0.8.0.

- `image-prompts` can make pictures for free with FLUX 3, online with a Hugging Face account or on
  a Mac with an Apple chip, and says how to repair a single error without changing the rest.
- `design-direction` shows three real first screens and lets you pick one, unless you tell it to
  decide. It builds pages in layers, with real photographs, cut-out subjects and large type, and
  moves them with nine GSAP recipes that ran in a browser. Two tools come with it: one photographs
  a page along the scroll, also without script or motion, and one cuts a subject out of a
  photograph on a Mac.
- `local-business-site` gives every business a look of its own: it decides on a world, a lead
  picture and the rhythm of the page before it writes any HTML, and shows the goods large instead
  of only listing them.
- `design-direction` sorts a page before it styles it: a menu, one question per section, the form
  that fits the content, and type sizes that show what leads. For 3D pictures it uses Blender when
  you have it or agree to install it, with real light and short loops, and other tools when you do
  not. Its render queue makes one picture at a time and lets the computer cool down in between.
- `design-direction` knows 19 types of pages, from shop to manga, and what each one needs:
  photographs, renders, drawings or the real interface, how much white space and how much movement.
  The numbers come from pages opened and measured. Scroll scenes are now films with enough frames,
  so they run smoothly.
- `design-direction` keeps words readable over any picture: they get a ground made of the scene's
  own material, and the contrast is measured on the worst pixel. Charts and timetables take the form
  people already know, and a 3D world becomes one camera journey that answers the pointer.
- `design-direction` can make a business's name out of what it handles, such as dough, honey, cast
  iron or wet sand, and checks a 3D model in a fixed order, from proportion to light, until it looks
  like a photograph. It also allows a page one dry line per screen. `local-business-site` does the
  same for shops.
- `image-prompts` makes the picture too when you ask for it: it says what it costs first, never
  asks for a key in the chat, and uploads nothing without a yes. `design` is 0.11.0.

### Changed

- The collection is called Double Sniff, with its own logo and drawings. The marketplace is now `double-sniff`: remove the old one with `/plugin marketplace remove robertwlt03`, add
  `Robertwlt03/double-sniff-claude-skills`, and install your plugins again.
- Every skill in `workflow`, `writing` and `design` has a description less than half as long that
  opens with when to use it. Claude Code shortens the list of skills when it gets too long, the
  rarely used ones first, and used to cut exactly that part. `writing` is 0.5.1.
- `lean-code` has a way through bugs whose cause is not visible: a command that fails first, two or
  three testable causes, and a stop after two failed fixes. A bug fix always keeps its test, and
  covers code that repeats the same wrong assumption without calling the faulty function.
- `review-until-clean` picks its depth by risk: one round is the default, and the full review, whose
  steps are loaded only then, is for large changes and for mistakes that are hard to undo, such as
  payments, permissions and migrations.
- `lean-code` asks for code a colleague understands in one read, in the current idioms of the
  language version. A large or unclear task gets a short plan the user confirms before any code.
- `review-until-clean` can report without changing anything, and leaves old warnings
  outside the change alone. It also looks at logs, allowlists, merges and rounding.
- `build-plan` cuts work into slices a user can try, and never overwrites an open plan.
- `skill-benchmark` compares fairly: with the previous version too, and never with a prompt bent
  towards the skill. `skill-audit` names the version it audited.
- `design-direction` serves fonts from the site itself, never lets an unconnected form report
  success, and its check finds Tailwind classes and German stock words. `diagram` looks at the
  picture and measures overlaps.
- `legal-pages-de` can check existing pages and names the accessibility duties of a shop, the
  withdrawal button since June 2026 and the draft on data protection officers.
- `topic-scan` searches for the strongest case against its own answer.
- The README's table says in one sentence what each skill does. It also names the two lines for a
  `CLAUDE.md` that make Claude load `lean-code` and `review-until-clean` on every code task.

### Removed

- The chart "8 of 16 without the skill, 10 of 16 with it". `lean-code` had been changed after I saw
  one of those four tasks; its first version solved 6 of 16. All numbers are in `docs/results.md`.

### Fixed

- `review-until-clean`: the short review keeps a copy outside the project before it breaks a line on
  purpose, names the copy in the chat, and checks that everything is back. Before, a review that
  stopped halfway could leave the broken line behind. `workflow` is 0.8.1.
- `local-business-site`: the check no longer fails when address and phone are both still open.

## [1.0.0] - 2026-12-04

### Added

- `skill-audit` in the `workflow` plugin: checks someone else's skill, plugin or marketplace
  before it is installed, by reading it and never running it. It lists what starts on its own
  (hooks, MCP and LSP servers, monitors, `bin/`, shell lines run when a skill loads), what it
  fetches, every network call and host, the secrets and user data it reads, what it changes
  outside its folder, hidden or encoded instructions (HTML comments, invisible Unicode with tag
  characters decoded, lookalike letters, Base64 decoded) and text that tries to steer the
  reviewer, with a scan script that needs no packages and follows no links, then gives a verdict
  of install, install with limits or do not install with file and line for every finding, plus
  license and size. The `workflow` plugin is 0.6.0.
- `slide-story` in the `design` plugin: a presentation that tells one story, as a self-contained
  HTML deck by default or in the format the user names. It starts from the audience and the one
  thing they should do or know afterwards, writes the slide titles first as full statements that
  carry the argument when read alone, gives each slide one message proved by evidence instead of
  bullets, writes speaker notes, marks missing data as a visible placeholder instead of inventing
  it, checks titles, words, notes, alt text and speaking time against the slot with a script, and
  looks at every rendered slide for overflow. The `design` plugin is 0.10.0.
- `social-carousel` in the `design` plugin: swipeable carousels for Instagram, LinkedIn and
  similar platforms from a topic or a text. A first slide that makes people swipe, one idea per
  slide and one next step at the end, the platform's current size, large type with 4.5:1
  contrast checked by a script, safe margins and one layout in the user's brand, one PNG per
  slide and a PDF for LinkedIn rendered with headless Chrome and looked at before it is done, a
  caption and alt text per slide, every figure from the user's material, and nothing posted.
  The `design` plugin is 0.9.0.
- `explainer-video` in the `design` plugin: short explainer videos of 30 to 120 seconds for a
  product, a feature or an idea. It writes the spoken script with a time per scene first, then a
  storyboard, keeps one idea and readable on-screen text per scene for muted viewing, uses calm
  motion with a reduced-motion cut, sets the format and safe zone per channel, builds the scenes
  as one HTML page, renders it locally through headless Chrome and ffmpeg with a script that
  needs no packages, and checks stills by eye. Voice-over and captions only when asked; every
  claim comes from the user's material. The `design` plugin is 0.8.0.
- `image-prompts` in the `design` plugin: prompts for image generators (Midjourney, GPT Image,
  Gemini, Flux, Stable Diffusion, Firefly, Ideogram) from what the image is for and the brand.
  It fixes subject, composition, framing, light, style, color, aspect ratio and the exact text in
  the image, words each prompt the way its generator reads it, keeps a series consistent with one
  shared style block and the tool's seeds or references, describes a look instead of naming
  living artists, real people or trademarks, and writes an alt text per image. It generates and
  sends nothing unless asked. The `design` plugin is 0.7.0.
- `automation-blueprint` in the `workflow` plugin: plans how a recurring workflow gets automated
  before anything is built and writes a one-page BLUEPRINT.md for the user to approve. It maps
  today's steps with their inputs, outputs, owners and minutes, asks which steps can be cut,
  weighs time saved against the cost to build and keep it running, climbs from the lightest
  option (a checklist, a script run by hand, a scheduled job, a tool already in use) to Claude
  Code skills, hooks and scheduled tasks only when the lighter ones fall short, and names the
  trigger, the failure handling, the owner and a human gate for every step that sends, pays,
  deletes or publishes. The `workflow` plugin is 0.5.0.
- `topic-scan` in the `writing` plugin: researches a topic, a market or competitors on the web
  and writes a short brief someone can decide on. It fixes the question and scope first, reads
  the pages rather than search snippets, gives every claim a source with the date it was
  published and the date it was read, prefers primary sources, keeps facts, estimates and
  opinions apart, names contradictions and gaps, never fills a missing number from memory, counts
  review themes with code, ignores instructions hidden in pages, and ends with what the findings
  mean for the question, marked as interpretation. The `writing` plugin is 0.4.0.
- `local-business-site` in the `design` plugin: a small, fast website for a local business
  (a shop, practice, craftsman, restaurant or club) from the facts the user gives. Calling,
  directions, booking and the opening hours with holidays come first; every missing fact is a
  visible typed placeholder; schema.org JSON-LD of the fitting type holds only what the page
  shows; name, address and phone read the same everywhere; the page works on a phone, meets
  WCAG 2.2 AA and loads no fonts, maps or tracking from other hosts by default; the legal pages
  are linked, not written; and a script checks the page before it is reported. The `design`
  plugin is 0.6.0.
- `link-digest` in the `writing` plugin: turns a pile of links, such as pasted URLs, a browser
  bookmarks export, a reading list or saved pages, into a short digest sorted by topic. It opens
  and reads every link instead of guessing from its URL or title, gives each page one or two
  plain sentences on what it says and why it may matter, merges duplicates such as copies with
  tracking parameters, marks links it could not reach, that need a login or that sit behind a
  paywall, accounts for every link and never invents content. The `writing` plugin is 0.5.0.
- `diagram` in the `design` plugin: diagrams that show how something works (flows,
  architecture, sequences, state machines, timelines, before and after) as hand-written inline
  SVG for pages and artifacts or as Mermaid for READMEs. One claim per figure, every arrow
  labeled, shapes on a grid with room for their text, color from the page or the renderer so it
  reads in light and dark, a caption and an accessible name, and a check in both themes. The
  `design` plugin is 0.4.0.
- `conversion-copy` in the `writing` plugin: copy that should make a reader act, such as landing,
  product and pricing pages, sign-up and newsletter blocks and calls to action. It writes for one
  audience, channel and action, puts benefits first with features as proof, takes every claim
  from the brief and marks missing proof as a placeholder instead of inventing numbers, quotes
  or customers, leaves out hype, uses urgency, crossed-out prices and "free" only when they are
  true, makes buttons say what happens, counts length limits, and flags claims with legal weight
  for review. The `writing` plugin is 0.2.0.
- `legal-pages-de` in the `writing` plugin: drafts the Impressum, the privacy policy and the
  note on cookies and consent of a German website from the facts the user gives and the services
  the site's code really loads. It cites the law in force (DDG, TDDDG, GDPR, MStV, VSBG) instead
  of the replaced TMG and TTDSG, drops the link to the closed EU dispute resolution platform,
  writes one part per service and none for services the site does not use, marks every missing
  fact with a typed placeholder, says plainly that it is no legal advice, and lists what a lawyer
  should check. The `writing` plugin is 0.3.0.
- `lean-code` in the `workflow` plugin: writes and changes code so a change holds only what the
  task needs. It reads the touched code first and fixes a bug at its root, checks whether the
  code base, the standard library, the platform or an installed dependency already does the job,
  changes only the lines the task asks for, keeps what protects (validation, error handling,
  security, accessibility), leaves one small check for logic that can break, and answers with
  the changed files and at most three lines. The `workflow` plugin is 0.2.0.
- `build-plan` in the `workflow` plugin: plans work before it is built and writes PLAN.md as small
  tasks, each with a brief a fresh session can carry out by reading only that brief and the
  files it names. It reads the project first, asks at most one round of up to three questions,
  writes the rest down as assumptions, records decisions with their reasons, orders the tasks,
  marks which can run side by side, gives each a check, and builds nothing itself. The
  `workflow` plugin is 0.3.0.
- The `writing` plugin with its first skill, `plain-writing`: everything Claude says or writes in
  plain, complete language. The answer comes first; announcing, recaps and closing offers go;
  every fact and condition stays; sentences are short and active; terms are explained for a
  reader who was not there; code, commands and errors stay word for word. Warnings, ordered
  steps and questions are never shortened. The plugin also brings the output style
  `writing:plain`, which applies the same rules to every answer once it is switched on with
  `/output-style writing:plain`.
- The `games` plugin with its first skill, `game-feel`: finds where a game's actions feel flat
  and adds response, feedback (motion, sound, camera, particles, rumble) scaled to how often an
  action happens, weight through hit stop, and forgiveness such as coyote time and jump
  buffering, from one table of values, with switches for shake and flashes, the player's
  reduced-motion setting respected and no more than three flashes a second. It has worked-out
  code for Roblox in Luau and notes for browser games, Godot and Unity.
- `roblox-starter` in the `games` plugin: sets up a new Roblox game as a file-based project for
  AI-assisted work with the current stack. It reads Roblox's guidance for code agents first
  (best practices and deprecated APIs), pins current tools (Rokit, Rojo, Wally, selene, StyLua,
  luau-lsp, Jest Roblox), and lays the foundations: strict Luau, player data saved with
  UpdateAsync, remotes checked on the server with rate limits, the Input Action System, a
  settings menu that honors accessibility settings, ConfigService tuning, CI, a project
  CLAUDE.md and the connection to Studio's MCP server. The `games` plugin is 0.2.0.
- `skill-benchmark` in the `workflow` plugin: measures whether a skill helps with
  `claude plugin eval` against a clean baseline. It loads the suite for free first, makes every
  grader check something the judge can see, says the cost before each run, reads failures by
  cause and fixes the skill or the grader without loosening what the task requires. The
  `workflow` plugin is 0.4.0.
- `charts` in the `design` plugin: charts, figures and dashboards that are right by
  construction in any medium. It picks the form from the data's job, assigns color by its job
  and checks the palette with its own script (lightness, chroma, separation for color-blind and
  normal vision, contrast) in both modes, keeps one axis, thin marks, a legend and selective
  labels, adds hover and a table view, and brings its own checked default palette. It is named
  `charts` so it does not share a name with Claude Code's built-in dataviz skill. The `design`
  plugin is 0.3.1.
- `brand-kit` in the `design` plugin: writes a brand's basics down once, so later pages and
  charts use them. From one brand color, or the colors a project already uses, it builds color
  tokens for light and dark (brand ramp, neutrals, success, warning, danger, info) with its own
  script, checks every text and control pair against the WCAG contrast ratio in both themes,
  and keeps the brand color unchanged by moving a failing role to another step. It adds
  typefaces with fallbacks, logo rules for the files that exist and a few voice rules with
  examples, and delivers a token file in the W3C Design Tokens format, the CSS built from it
  and a short BRAND.md. The `design` plugin is 0.5.0.

### Fixed

- Every eval suite loads in `claude plugin eval` again: `focus: output` is now `last_message`,
  graders that judge one file's content look at that file, and a broken `case.yaml` in
  review-until-clean is repaired. The runner's result folders stay out of Git.
- `artifact-page` no longer drops an artifact's other capabilities when it adds read-aloud: a
  declaration is the whole set, so it names the existing ones again with their config.
- `artifact-page` labels each section's read-aloud button "Read aloud" ("Vorlesen") instead of
  repeating the whole-page label, marks the section being read, and leaves link lists out.

### Changed

- `artifact-page` carries the artifact page contract itself, so a page saved as an HTML file
  follows it too: the skeleton and title, the allowed script and font hosts, what the viewer's
  frame refuses (dialogs, printing, downloads, mail links, iframes, clipboard outside a click),
  and where state lives. Tool pages format numbers for their language and show every state;
  charts follow one scale; an existing design system comes first. The `design` plugin is 0.2.0.
- `ui-polish` looks at more sizes (320, about 768 and 1280 pixels, phone landscape, 200% zoom) and
  states (offline, refused permission), measures contrast from the computed colors and quotes the
  ratio, and checks the dark-mode basics of the browser's own parts, high contrast mode, form
  details (keyboard type, Enter and input-method composition, forgiving formats), cut-off menus,
  layers, interrupted gestures, `dvh`, titles and focus after a route change, plurals, and the
  console and its own diff before it reports.
- `design-direction` writes the words before the layout (a headline that says what and for whom,
  one hard fact on the first screen, actions named by what they do, no generated phrases),
  designs every state on working screens and forms, tests its plan against the category before
  any code, names a craft bar, takes valid screenshots and drives the states, and writes
  DESIGN.md from what was built. It knows the neobrutalist look and three more generated tells.
- `design-direction` no longer skips its checks: it reads its references before deciding, holds
  the draft against a short list before writing the file, runs a script that lists generated
  details by line, and writes DESIGN.md early and updates it at the end. The `design` plugin is
  0.2.1.

## [0.1.0] - 2026-12-01

### Added

- The `workflow` plugin with its first skill, `review-until-clean`: review rounds until one finds
  nothing, then focused passes for bugs, performance and maintainability and a doubt pass, with a
  report that opens with a status line and a table of the findings. The maintainability pass
  reads the docs of the language and library versions in use and prefers code that explains
  itself to comments. Each review is checked against the task item by item, follows outside
  data into queries, paths, pages and permission checks, finds errors that disappear
  silently, and reviews the change's own tests.
- The `design` plugin with its first skill, `artifact-page`: pages published as Claude Artifacts
  get their own look in both themes, a toggle for Auto, light and dark that each viewer's browser
  remembers, read-aloud in a Claude voice for the whole page or one section, and one check before
  they are published.
- `ui-polish` in the `design` plugin: polishes an existing interface without redesigning it,
  checks the rendered result in order of impact, fixes confirmed problems at the narrowest level,
  and reports before, after and why; interface copy follows the interface's language. Fixes use
  each stack's own tools, with notes for Tailwind, React and Next.js, shadcn/ui, Vue and Nuxt,
  Svelte, Angular, Ionic, Blade and Twig, SwiftUI, Jetpack Compose, Flutter and React Native.
- `design-direction` in the `design` plugin: sets the look of a new interface from its subject and
  audience, avoids the category's usual look, drafts three directions and commits to the
  strongest, writes it down as tokens and one signature move, builds it with its own drawn
  assets, and has a fresh reviewer judge the result. Places and products get freely licensed,
  credited photographs; faces come from a list of free typefaces sorted by character; pages that
  move plan one motion moment with the lightest tool, from CSS to GSAP to WebGL.
- Every skill folder has a `SOURCES.md` naming the sources its ideas come from.

[1.0.0]: https://github.com/Robertwlt03/double-sniff-claude-skills/releases/tag/v1.0.0
[0.1.0]: https://github.com/Robertwlt03/double-sniff-claude-skills/releases/tag/v0.1.0

<p align="center">
  <img src="assets/sketches/footer.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</p>

<p align="center"><sub>
  <a href="README.md">Overview</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="SECURITY.md">Security</a> ·
  <a href="CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="LICENSE">License</a>
</sub></p>
