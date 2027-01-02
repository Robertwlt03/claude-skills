# Web portals, itch.io, Epic, mod sites

Read on 1 January 2027 unless marked. Open the page again before you state a rule.

## Decide one thing first

**Poki or the others.** Poki asks that the same game is on [no other web
portal](https://developers.poki.com/guide/working-with-poki); Steam, app stores and consoles stay
free. The player it brings is shared half and half, your own visitors are yours. So a game on
CrazyGames is out for Poki. Order that costs least (judgment): itch.io for feedback, then one
portal, then Steam or phones if players come back.

## CrazyGames

[Requirements](https://docs.crazygames.com/requirements/intro/):

- First download up to 50 MB, everything up to 250 MB and 1,500 files; without their SDK 50 MB in
  all.
- PEGI 12 at most, no outside ads, no outside login.
- A first, limited launch earns nothing and measures the game. Ads come with the full launch, which
  needs the SDK, a mute setting and a start straight in play.
- [Covers](https://docs.crazygames.com/requirements/game-covers/): 1920 x 1080, 800 x 1200 and 800 x
  800, only the title as text, no border. Video 15 to 20 seconds, silent, its first frame is the
  cover.

## Poki

- Hand-picked. No fixed size limit; players tend to leave after 10 seconds of loading, so aim for
  under 5 MB before the first input (judgment).
- All requests to other servers are blocked: fonts, libraries and statistics must be in the package
  ([quality rules](https://developers.poki.com/guide/requirements-quality)).
- Playable with an ad blocker, and when the browser refuses storage.

## Every portal

- Put the portal's calls behind one small module of your own, or each portal becomes a fork.
- Test the finished ZIP from a subfolder on a server that tells upper from lower case. Windows hides
  both faults: absolute paths and `Player.png` against `player.png`.
- Cold cache, slow line, a phone, sound off and on, ad blocker on. Then win, lose and restart.

## itch.io

- [HTML5 package](https://itch.io/docs/creators/html5): `index.html` inside, up to 1,000 files, 500
  MB in all, 200 MB per file, paths up to 240 characters.
- [Cover](https://itch.io/docs/creators/getting-started): shape 315 x 250, better 630 x 500. Three
  to five pictures.
- Finish the page before the first publishing: that moment puts it under "most recent", once.
- Output of generative AI has to be marked in the [disclosure
  section](https://itch.io/docs/creators/quality-guidelines). For asset and music pages it is
  enforced strictly. Near-identical pages or much automatic content can drop a page from search.
- Uploading with its command line tool is publishing: prepare the command, the person runs it. Its
  trial mode lists the files first:
  `butler push <folder> <name>/<game>:windows --dry-run` (from the documentation, not yet run on
  Windows).

## Epic, Microsoft Store, GOG

- Take them after the Steam version is stable, each has its own build, rating and support.
- Ratings there come from IARC. Never copy that rating to Steam.
- Epic asks for its own achievements if the game has them in another PC store (not opened, check
  first).
- A cheaper price elsewhere can break Steam's rule on keys: compare before setting one.

## Mod sites

Check this **before** the page and before more code. If the project breaks the site's rule, stop and
say so; do not rephrase the disclosure until it fits.

| Site | AI rule | State |
|---|---|---|
| [Modrinth](https://support.modrinth.com/en/articles/16551575-disclosure-and-usage-of-ai) | Code made entirely by a model is not listed publicly; ideas, prompts and testing do not count as human work. No AI pictures anywhere on the page, icon included. Substantial AI code, assets, design or page text must be marked | since 13 August 2026 |
| Nexus Mods | No ban. Every upload states AI use; "AI-assisted" needs a public account of how and where. Old pages had to follow by 2 January 2027 | [report](https://www.notebookcheck.net/Nexus-Mods-rejects-outright-AI-mods-ban-reaffirms-commitment-to-Pro-human-creativity-giving-modders-60-days-to-disclose-AI-use.1443328.0.html), rules since 3 November 2026 |
| [CurseForge](https://support.curseforge.com/en/support/solutions/articles/9000197279-moderation-policies) | AI-made or changed showcase pictures that could mislead need a visible note. No general rule on code found | page of 22 October 2026 |
| Bethesda's paid creations | No generative AI in items for sale | not opened, read the program's terms |

- Say honestly who wrote what. The commit history is the evidence, so do not tidy it away.
- The upload token stays with the person, also in an automatic release job they set up.
- A mod uses someone else's game. Whether it may be sold is in that game's license, not in the
  site's rules. For Minecraft open the EULA first: selling Java mods is reportedly not allowed.
