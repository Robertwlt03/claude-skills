# Godot: package, update, upgrade

State: 30 December 2026, Godot 4.8. Everything here comes from the documentation and is **not yet
run on Windows**. The person enters passwords, certificates and store logins. Never upload.

## Before the first public build

- **Fix the save folder.** By default `user://` follows the project's name, so renaming the game
  loses every save. Set `application/config/use_custom_user_dir` and `custom_user_dir_name` once,
  then never change them.
- **Choose the renderer on day one.** Web runs only with Compatibility, and light set up for
  Forward+ does not carry over.
- **Fix the version.** Start on the current release, take patch releases, and take a minor release
  only between milestones, on a branch.

## Package for Windows

1. The export templates must match the editor exactly, including the patch number.
2. Let the person create the first preset in the editor. Afterward edit `export_presets.cfg` as
   text and commit it. Passwords lie in `.godot/export_credentials.cfg`, which is never committed.
3. Add `*.json, *.csv, *.txt` to `include_filter` if the game reads such files. They are missing
   otherwise, without a warning. Put `tests/*, reports/*` into `exclude_filter`.
4. Create the output folder, then export. Its path is relative to the project:

```powershell
godot_console --headless --path C:\Games\mygame --export-release "Windows Desktop" `
  build/win/mygame.exe
node "<skill>/scripts/godot-check.mjs" C:\Games\mygame `
  --game C:\Games\mygame\build\win\mygame.exe
```

5. The **shader baker** shortens the first start, mostly with Direct3D 12. It does not work with
   `--headless`. With the baker switched on, run the same export without that option, on a Windows
   PC with a graphics card.

Signing matters for downloads from a website. Values come from the environment variables
`GODOT_WINDOWS_CODESIGN_IDENTITY_TYPE`, `_IDENTITY` and `_PASSWORD`, which the person sets.

## The exported program is another program

Test it, not the editor run:

- **Capitals.** The pack tells `Main.gd` from `main.gd`; Windows and macOS do not. The check
  compares every `res://` path with the real file.
- **Content count.** Let the game print how many levels, enemies and items it loaded, in the editor
  and in the export. The numbers must be equal.
- **Writing** works only to `user://`, never to `res://`.
- Play it to the end, restart, save, quit, start again, load.
- Delete the driver's shader cache once. Your own PC no longer shows the first-time stutter.

**Stutter.** In the debugger, the pipeline counters Mesh and Surface must not rise during play.
Put one hidden copy of every effect into the scene before it starts, and use one MSAA level for all
viewports. Change graphics options only behind a loading screen. 2D is never prepared ahead, so
draw each 2D effect once while loading.

## Steam

- Use the GodotSteam addon with Godot's **normal** export templates; its own templates are for its
  own engine build. Ship its library and `steam_api64.dll`. Do not upload `steam_appid.txt`.
- Put all Steam calls into one autoload with a fallback, so the game and its tests run without
  Steam.
- Keep the pack beside the program, not inside it: Steam works out the small update itself.
- Steam Deck runs the Linux export. Make sure Steam starts that one and not the Windows version.

## Web

GDScript and Compatibility only. The default build uses one thread and runs on more hosts; threads
and native addons need special headers from the server. Its default sound playback has no effects
and no reverb. Sound starts after a click or key. Saves lie in the browser's storage, which a
private window throws away: say so, and offer an export of the save. itch.io does not compress
files on the way, so measure the real download.

## Android and iPhone

- Google Play takes an AAB, which needs the Gradle build: "Project > Setup Android Build" since
  4.8, with OpenJDK 17. Turn off "Export With Debug". The password of keystore and key must be the
  same. Back the key up in two places.
- Updates must support 16 KB memory pages from 1 February 2027. Check the finished file, above all
  for native addons: `zipalign -v -c -P 16 4 game.apk`.
- An iPhone export works only on a Mac with Xcode.

## Update

1. Stored test saves of every released version load in the new build.
2. Raise the version number and tag it. Keep the exact template version with the tag.
3. Run the check with `--game`, then play ten minutes as a returning and as a new player.
4. A store makes small downloads by itself. Godot's own patch packs (`--export-patch`) help where
   no store does.

## Upgrade the engine

On a branch, never in the last weeks before a release:

1. Record the check result, the content count, a picture series and the frame time of a fixed
   scene.
2. Read the official upgrade page of **every** version in between. Check each addon for a release.
3. Open once, run "Upgrade Project Files", and commit that alone. 4.6 changed the scene format, so
   the difference is large and expected.
4. Repeat step 1 and compare. Look hard at glow, fog, physics and text width.
5. Keep the old editor and templates until the new build is out.

## Consoles

On 4 December 2026 the Godot Foundation received W4's console code. It is meant to be free for
developers the maker has licensed, with PlayStation 5 and Xbox Series first. Until it is out, a
port goes through a specialist firm. Keep the door open: everything playable by controller, no
native addon without need, GDScript, no date announced before the maker has accepted the build.
