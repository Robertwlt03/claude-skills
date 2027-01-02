<p align="center">
  <img src="assets/sketches/head-changelog.svg" alt="Double Sniff changelog: every release, newest first." width="100%">
</p>

# Changelog

All notable changes to this project are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [2.0.0] - 2027-01-02

### Before you update

The collection has a new name. If you installed version 1, take it out and install the packs again.

- Remove the old marketplace, which also removes its plugins: `/plugin marketplace remove robertwlt03`
- Add the new one: `/plugin marketplace add Robertwlt03/double-sniff-claude-skills`
- Install the packs you want again, such as `/plugin install workflow@double-sniff`. The packs are `workflow`, `teamwork`,
  `writing`, `design` and `games`.
- If your Roblox game uses the player data module of `roblox-starter`, replace it with the new one and shut down all old
  servers. Saved data stays readable.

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

- Five more skills in `games`, written for a whole game's life. `games` is 0.4.0. Nothing in them has run in
  Godot, Unity, Unreal or on Windows yet, and they say so where it matters.
  - `game-project` takes a prototype to a finished game in the browser, Godot, Unity, Unreal or Roblox, with
    notes for smaller engines and 32 genres. One agent builds, a second one plays without seeing the code.
    Starter games for the browser, Godot, Unity and Unreal come with it.
  - `game-setup` checks what a PC is enough for, installs in stages with a yes for each program, and creates a
    game folder with tested Git rules.
  - `game-assets` keeps pictures, sounds and music in one style, measures every file, and blocks a release while
    a file has no approved license.
  - `game-playtest` prepares tests with real people and traces every cause back to a line in the notes.
  - `game-launch` counts back from the release date, checks store pages, and leaves price, contracts and
    publishing to you.
- The skills in `games` now do more of the work and check more of it.
  - `game-feel` finds moments without feedback, judges a recording of the running game, and brings tested code for
    hit stop, shake, a flash limit and jump help. New: a guide to movement and camera, and code for Godot and Unity.
    The Roblox switches are now `Feel.Settings.shake`, `flashes`, `hitStop` and `reducedMotion`.
  - `level-design` finds places players should not reach, counts a jump measured in play, checks the camera in
    doors, warns about pacing, draws the plan and writes a starter level. Level files with doors or low ceilings
    now need `camera`.
  - `game-ui` measures a browser game at every screen size with one command, finds dead labels and windows, tries
    longer texts, warns about a crowded HUD and uneven order, and brings a settings module.
  - `game-slice` opens the game in your Chrome, presses its real keys, tries touch at phone size and keeps a
    picture of each phase. It offers three pitches for a vague wish and protects what you liked when you ask for
    a change. Its sample has sliders for tuning.
  - `game-project` calls something proven only with a fresh proof, can undo a worse change, and makes a moved
    browser prototype play the same run again. One page per engine shows how to prove the check on a new computer.
  - `game-playtest` counts form answers without showing names, compares what testers say with what they did,
    checks sorted comments, repairs leading questions and says where to find testers.
  - `game-launch` checks a Steam build before the upload, blocks discounts Steam does not allow, checks clips, tags
    and events, and helps to find a price range. Steam listings now need `tags`, and `aboutMedia` if the text
    shows pictures.
  - `game-setup` helps to choose an engine, proves Godot with a first project, compares
    the project's engine version with the installed one, and has one command that tests all
    game skills on Windows. Its disk check names the drive it judged.
    A Unity or Unreal log counts only with a file from the same run or a line the game prints itself.
  - `game-assets` makes a first set of pictures and sounds, repairs generated sprites, checks joining tiles, and
    blocks files that changed after approval or are not licensed where the game is sold. Older license lists need
    four new columns; `--seal` adds them. A license the check does not know by name needs its
    link or file and the quoted sentence that allows selling; lists that passed before may block.
    New: sheets with frame data, and sets of 47 tiles.
  - `roblox-starter` writes a tested project from files, tests saves and purchases without Studio, checks everything
    with one command, and shows whether Studio runs the current code. It pins the tool versions it was tried with.
  - `roblox-check` lists every remote with its checks, finds free or repeated rewards, unsafe trades and endless loops, reads
    places saved as XML, audits the place, and explains why a published fix may not be live.
    It follows a failed load through helpers, `xpcall` and retries, and names the loads it cannot follow.
  - `game-model` checks whether models fit together, bend-tests any rig, makes and judges detail levels, bakes maps,
    checks Roblox's limits for avatars and accessories, and finds data maps marked as color.
    When a bake fails, it tries other settings first and only recommends one that passed.
  - `game-animation` makes two-handed strikes, a jog, and clips for start, stop, crouch and death, and lets R6 arms
    reach further. It checks GLB clips from elsewhere for jumps, reversed knees and sliding feet.
    It also checks that the player sees the weapon, that a blow is not in slow motion, and that neck and legs
    stay possible.
  - The checks themselves got harder to fool: a wall across the only way, a wrong number format, an error page, a
    misspelled Steam entry or an end screen that says nothing no longer passes. Undoing a change in `game-project`
    shows every file first and waits for a yes, and a proof there must name a passed test.
    `game-slice` notices when the text at the end cannot be read. `game-launch` also
    finds passwords under short names and Google API keys. `game-playtest` holds back
    every form column until it is classed, and rejects general claims about players from small tests.
- New skill `game-effects` in `games`: plans hits, slashes, explosions, pickups and dust as data, computes their textures,
  checks cost, flashes and cleaning up, shows them frozen at fixed moments, and plays them in Roblox and browser games.
  Notes for Godot, Unity and Unreal. Nothing in it has run in Roblox Studio or in those engines yet.
- More in the other `games` skills. The Roblox parts ran only in tests without Studio.
  - `game-animation` lets bodies fall by physics in Roblox: death, a knock-down with getting up, and a stumble, with a
    recorder and a check for the recorded fall. Corrected: joints at death on R15, ending an `IKControl`, and contact on a
    moving floor.
  - `game-feel` builds cutscenes and camera moves that end in the same state after finish, skip, death or an error, and
    checks a recorded camera. Flickering room lights now count as flashes.
  - `game-playtest` turns a recording of your game into picture sheets with the true time of every picture, and puts two
    recordings side by side at the same event. A tester's recording needs covered areas or a person who checked it. It
    now says plainly that every picture an AI opens is sent to the AI service, and asks testers for that.
  - `game-launch` compares store pictures: how many views a test needs, a verdict of clear, not clear or too few, free
    ways before ads, and rules for ads that children see.
  - `game-project` has a new plan state, `never run`: the plan check does not pass while such a line exists, and fails at the
    second one. The first screen is tried with a real pointer and touch. New rules for horror games and opening films.
  - `game-slice` asks whether an idea lives from a rule or a mood, and builds one finished room first for a mood.
  - `roblox-check` knows five more symptoms, such as an NPC that flies away after welding. `level-design` has trigger zones
    that do not flicker at their edge. `game-assets` works from several reference pictures and names Roblox's upload
    limits for sounds. `game-setup` says what to do when the editor closes overnight.
- What the `games` skills make or copy into your game is now free to use, also in a game you sell with closed source:
  `plugins/games/FREE-FILES.md`. The skills themselves stay under the AGPL. Parts of the 3D kit, the example models and
  the example clips come from somebody else and ask you to name the author.
- Six new skills in `games`, each with its own checks.
  - `game-slice` turns an idea into the smallest game you can play from start to restart, and a
    script plays it with five simulated players.
  - `level-design` calculates every jump from the game's own movement, builds the level in gray
    shapes and measures what was built.
  - `game-model` builds 3D models with Blender scripts and measures them before and after export.
    A longsword, a cabin and a dog with a skeleton come as examples.
  - `game-animation` makes walks, runs and sword strikes from a few poses and measures the motion
    between them.
  - `game-ui` builds a game's interface for a small phone first and measures it on seven screens.
  - `roblox-check` reads a Roblox game for security holes, lost data, slow spots and publishing
    rules, requests that work at the wrong time, and data that can be forged.
- `game-feel` tells a miss, a hit and a perfect hit apart before any effect grows, keeps the camera still in VR and
  has notes for Unreal. Its Roblox camera shake no longer goes still on a computer that has run for days.
- `roblox-starter` is refreshed to January 2027: corrected paths and permissions, a way to move an existing place to
  files, and a dated table of what is still beta.

### Changed

- The collection is called Double Sniff, with its own logo and drawings. The marketplace is now
  `double-sniff`.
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
- The check scripts of `explainer-video`, `local-business-site`, `slide-story` and `skill-audit` did
  nothing and still reported success when their folder was reached through a symbolic link. They now
  run there as anywhere else. The palette check of `charts` also starts under another name, and no
  longer when a different script imports it. `design` is 0.11.1, `workflow` is 0.8.2.
- `roblox-starter`: player data is locked while a server uses it, so changing servers or
  rejoining during the last save no longer loses progress. Leaving while the data loads no longer
  brings back an old state, and purchases are stored together with the data and granted once.
  If your game uses the old module, replace it with the new one and shut down all old servers;
  saved data stays readable.
- `roblox-starter`: current rules for content ratings, text filtering, 3D sound and deleting a
  player's data, and current tool versions.
- `game-feel`: the camera shake no longer turns the player's view, overlapping hits no longer
  freeze an animation for good, and flashes stay at three a second at most. Shake by rotation works
  in Godot. All of this ran in a simulation, not yet in Roblox Studio.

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

[2.0.0]: https://github.com/Robertwlt03/double-sniff-claude-skills/releases/tag/v2.0.0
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
