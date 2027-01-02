# Ren'Py, Defold, GameMaker, MonoGame, Love2D

For a project that already uses one of them, or has one of the reasons below. Otherwise stay with
the larger engines: more examples, more tools. Versions as of 2026-12-31. Commands are from the
documentation, not yet run on Windows; read the installed version first and look up anything newer.

| Engine | State | Wins when |
|---|---|---|
| Ren'Py | 8.6.2, 27 November 2026 | The game is reading and choosing |
| Defold | 1.14.2 | Tiny web or phone download; consoles without an engine fee |
| GameMaker | 2026 | You want a 2D editor and know this one |
| MonoGame | 3.8.6, 26 October 2026 | C# programmer, 2D, consoles including Switch 2 |
| Love2D | 11.5, 3 December 2023 | Cards, slots or menus in 2D, all in Lua text |

Rules apart from drawing, real input, a loss, a clean restart and the shipped program are tested
here too. None of these has a check script in this skill, so write the result yourself, say "own
checks", and list what did not run.

## Ren'Py

Run from the Ren'Py folder; `<game>` is the project path.

```powershell
.\lib\py3-windows-x86_64\python.exe renpy.py "<game>" lint --error-code --all-problems
.\lib\py3-windows-x86_64\python.exe renpy.py "<game>" test --report-detailed --report-skipped
.\lib\py3-windows-x86_64\python.exe renpy.py launcher distribute "<game>" --destination "<dir>"
.\lib\py3-windows-x86_64\python.exe renpy.py launcher web_build "<game>" --destination "<dir>"
```

- **Lint without `--error-code` is no check**: that option is what makes an error end with code 1.
  Without `--all-problems` you see only the first ten.
- `test` ends with 0 or 1, but skipped tests do not fail. One leftover `only True` switches off all
  others, so read the skipped list and compare the number of tests with last time.
- `assert label` only looks back to the previous test statement. Advance text with `advance`;
  `click` depends on where the mouse is. Picture comparison needs an existing reference, and
  `--overwrite-screenshots` replaces it: never use that in a check.
- Lint does not find an ending nobody can reach. Write one test per ending.
- `rmpersistent` deletes unlocks and settings. Use it on a test copy with its own `--savedir`.
- Old saves: renaming a label or a variable can break them. Load a save of the last release before
  every release.

## Defold

```powershell
java -jar bob.jar --platform x86_64-win32 --bundle-output dist resolve distclean build bundle
```

- Needs OpenJDK 25 and the `bob.jar` of exactly the project's engine version.
- **A bundle proves that files were packed, not that a script runs.** Lua errors appear when the
  line is reached. Start the result, play through every screen, and search the log for script
  errors. `--variant headless` builds one without graphics for rule tests; its exit code is not
  documented, so let your test print a result line and fail if it is missing.
- Swarms: no script per enemy. One manager updates them in batches over several frames,
  `go.animate` moves them, and garbage collection runs in a frame without a batch (Void Scrappers,
  2022).
- Read the manuals at `defold.com/llms/manuals.md` instead of answering from memory.
- Console support comes only after the console maker's approval.

## GameMaker

- Free for non-commercial use only. Selling needs Professional ($99.99 once); console export needs
  the Enterprise subscription. On 1 January 2027 the price page also asks for Professional for
  commercial use of the new runtime (GMRT): **open it again before the first sale**.
- Use only command-line tools the maker links itself; similar names on package sites are by others.
- The code files are text, the project files around them are fragile. The editor creates assets,
  the agent changes code, and the project is opened after every agent change.
- A test run that "passes" may only mean the game kept running. Print a result line from the game.
- Saving and loading with `buffer_save_async` and `buffer_load_async` from the first day: consoles
  require it. No engine update in mid-project.

## MonoGame

- `dotnet build` and `dotnet test` cover the whole loop, if the rules live in a library without
  graphics types.
- New projects take the code-first Content Builder; older copies of its template need a refresh.
  The returned storage interface is a preview, so keep saves behind your own small interface.
- For consoles, before you write much: no code generated while running, no reflection in hot places
  or in the JSON library, no file access outside one module, nothing that blocks a frame while
  saving. Publish once with `PublishAot`; its warnings are the list of work.
- Menus, level tools and scene changes are yours to build. Count that time first.

## Love2D

- Slotbound, a first game made alone with an agent, used it and sold over 200,000 copies in a week
  in November 2026 by its maker's own account; one outside estimate said 29,000 to 59,000. The
  engine is no obstacle; the income is no forecast.
- Worth taking: a test suite over the whole game that grows with each repair, and a tool that
  captures the real screen and checks the layout in it.
- His first ten days after release are a test list: crashes on certain Intel processors, Windows
  Security blocking the program, hotkeys broken by Asian text input, lag late in endless mode,
  faked leaderboard entries.
- Keep the rules in files that never touch `love.*`, so they run without a window. Pin the version
  in `conf.lua`.
- Write one small packing script, and start the result on a computer without Love2D.

## Others, in one line

Ink is a dialogue language to use **inside** an engine, not an engine. Twine and PICO-8 are for
learning and jams. For any other engine this skill has nothing to add: say so, and work from its
documentation.
