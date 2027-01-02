# Console-ready: what a PC game keeps open

Read this when a PC game gets its input, saving and menus. It keeps a console version possible; it
does not build one. Order for a small maker (judgment): PC release, then a console only if sales and
genre speak for it, Xbox first. Facts were read on 1 January 2027; values marked (start) are
judgment.

## The hard rule

**Confidential console material never goes into an AI service without the maker's written
permission.** That covers documents, console code, logs and screenshots from a developer portal or
kit. If a file looks like that, stop reading and say so, without quoting it. Work from public pages
only, and keep console code in a folder or repository this assistant does not see. Signing contracts
and applying for access is the person's job.

## From day one

Each line: what to keep open, then the check.

- **Complete controller play:** stick, four directions, confirm, back on every screen. Unplug mouse
  and keyboard and play from start to credits.
- **Controller lost:** pause and say so; any controller may go on. Pull it out in a fight, in a menu
  and while saving.
- **Neutral names:** texts name actions, symbols come from a table per device. Search all texts for
  "click", "press A", "mouse", "gamepad".
- **Text at a distance:** at least 26 px body height at 1080p on a television, 18 px on PC, and it
  grows to 200 %. Measure in a screenshot.
- **Picture edge:** nothing important in the outer 5 % (start).
- **Saves:** one module, in the background, full disk handled. Search for file access elsewhere and
  time the longest frame while saving.
- **Player:** settings and saves hang on a player id, not on "the computer". Switch between two.
- **Platform functions:** achievements, store and friends behind one interface with an empty
  version. Few calls: one solo developer's builds were refused by Xbox mostly for calling its
  service too often.
- **Weak device:** the worst scene holds its budget on a Steam Deck or an old laptop, and the
  picture stays readable at 480p if Switch is a goal.
- **Licenses:** a list of every library and asset that ships. Copyleft libraries rarely fit console
  contracts; find them now.

The same developer was refused by Nintendo for the word "gamepad" instead of "controller".

## The test run

Microsoft publishes why games fail its certification. Shares on console, from version 3.0 of 6
August 2026: **stability 38 %**, not completable or testable 14 %, account rights 11 %, achievements
7 %, saves 3 and 2 %, naming 2 %, after suspend 2 %. Joining and invitations (8, 6 and 2 %) never
concern a game without online play.

On 11 December 2026 the requirements were cut from 40 to 24, and all of them are now tested, on
console and Windows alike. The shares are older than that, so use them as weights, and read the
current list for the rules.

Script these in the PC version and run them before every release:

1. **Random input on every screen**, 10 minutes each (start), loading screens included.
2. **Race through the menus:** open and close every screen as fast as input allows, 200 times.
3. **Pause, lose focus and come back in every state:** menu, loading, fight, dialogue, saving,
   credits.
4. **Reach the end of every mode**, with a fresh save and with an old one. No state without exit.
5. **One test per achievement:** it comes once, at the right moment, also after a restart.
6. **Change the player while suspended.** Nothing of the first one is saved into the second.
7. **Install the version from the store**, not the folder from your build. Names, paths and rights
   differ.
8. **Five window sizes**, windowed and full screen: 1366 × 768, 1440 × 900, 1080p, 1440p, 4K.

"Passed" means no crash, no freeze over 5 seconds (start), no lost save, a clean log.

## C# without a contract

MonoGame's public page on preparing for consoles fits every C# game without a large engine:

- Publish weekly (start) with `PublishAot`, switch on `EnableTrimAnalyzer`, rebuild, clear every
  warning, then play through the whole native build.
- No code generated while running, no reflection, no assemblies loaded by name. That rules out
  Newtonsoft's JSON library and others.
- No direct calls into Windows. Treat saves, settings and achievements as work in the background.

In Unity, build the IL2CPP player early and play through it: missing parts show only there.

## Where the platforms stand

- **Xbox:** concept approval is gone since 2 December 2026. Members of ID@Xbox can activate a retail
  console as a developer kit; nobody outside knows if that can be undone, so never the only one.
  Private tests with up to 10,000 players need no certification.
- **Nintendo:** adults can register without a company, registration and tools are
  free, hardware costs extra. The public FAQ does not mention Switch 2.
- **PlayStation:** not read for this file. Start at the maker's public partner page.
- **Godot:** tools for PS5 and Xbox Series announced on 4 December 2026 for "sometime in 2027",
  free, only for developers licensed by the console's maker. Switch is not supported yet.

Read the maker's public page before giving advice; name the date.

## Say no to

- Online play in the first console version.
- A console version promised on the store page before access is granted.
- "Certified", "compliant" or "approved" in a report. Only the maker of the console can say that.
  Say "console-ready list: 9 of 10 kept, missing: ..." instead.
