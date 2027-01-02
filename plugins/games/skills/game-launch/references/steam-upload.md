# Uploading a build to Steam

Read on Valve's pages on 1 January 2027:
[uploading](https://partner.steamgames.com/doc/sdk/uploading),
[builds](https://partner.steamgames.com/doc/store/application/builds),
[depots](https://partner.steamgames.com/doc/store/application/depots),
[packages](https://partner.steamgames.com/doc/store/application/packages). The commands are from the
documentation, not yet run. Claude writes the scripts and checks the files. **The person logs in,
uploads and sets a build live.**

## Words

- **Depot**: a box of files. One is enough for a game on one system. Separate depots for Windows,
  macOS and Linux, one more for shared files. One per language only if it is large.
- **Build**: one uploaded state of all depots. **Branch**: what points to a build. Players get the
  branch "default".
- **Package**: what a buyer owns. A depot that is missing there reaches nobody. Valve's reviewers
  use the Developer Comp package, so both packages need the same depots.

## Order

1. **Person, in Steamworks:** create the depots, one launch option per system, add the depots to the
   store package and to Developer Comp, choose runtime libraries or "none needed". Then **publish**
   these changes: saved is not published.
2. **Person:** an account only for uploads, with the two rights "Edit App Metadata" and "Publish App
   Changes To Steam" and nothing else, Steam Guard on.
3. **Claude:** write the script below with the numbers from the person. Never invent a depot number.
4. **Claude:** export a release build into an empty folder, then check it:

   ```text
   node "<this skill's folder>/scripts/steam-build-check.mjs" <app_build.vdf> --app <App ID> --launch "<program>"
   ```

   `--launch` is the launch option as it stands in Steamworks, once per system.
5. **Person:** a trial with `"Preview" "1"`. It uploads nothing and writes a list of files into the
   output folder. Compare it with the log of the check; Steam's list decides.
6. **Person:** set `"Preview"` to `"0"`, upload, and set the build live on a test branch with a
   password. Set the password first: until then the branch is open.
7. **Person, with a second computer:** install from Steam, start with the Play button, play for five
   minutes, save, close, go on. Without a second computer, a second Windows user is a weak
   substitute: say so.
8. **Person:** set the same build live on "default", in the browser. After release this reaches
   everyone at once and asks for a confirmation by phone. Changing the account's phone or mail
   blocks it for three days, so not in release week.
9. Note the build number, and the one before it: to go back, set the older build live.

## The script

`scripts/app_build_<App ID>.vdf` in the SDK's `tools/ContentBuilder`, with the game in `content`:

```text
"AppBuild"
{
  "AppID" "<App ID>"
  "Desc" "0.9.1, 41"
  "Preview" "1"
  "SetLive" ""
  "ContentRoot" "..\content\"
  "BuildOutput" "..\output\"
  "Depots"
  {
    "<depot number>"
    {
      "FileMapping" { "LocalPath" "*" "DepotPath" "." "Recursive" "1" }
      "FileExclusion" "*.pdb"
      "FileExclusion" "*steam_appid.txt"
      "FileExclusion" "*DoNotShip*"
      "FileExclusion" "*DontShipItWithYourGame*"
    }
  }
}
```

The person's command, in the folder `tools\ContentBuilder\builder`:

```text
.\steamcmd.exe +login <build account> +run_app_build ..\scripts\app_build_<App ID>.vdf +quit
```

- No password in the command or in a file. It asks once; afterwards the login is kept in
  `config\config.vdf`, which is as good as a password. Claude never opens that file.
- `SetLive` stays empty or names a test branch. Steam refuses "default" there.
- Without `Recursive`, subfolders are left out and the game starts without its data.
- Keep the debug data you leave out, per build: a crash report is unreadable without it.
- An automatic upload from a build server is the person's to set up, login included.

## What the check does and does not see

It fails on a missing or empty folder, a mapping that finds nothing, an empty depot, a depot listed
twice, misspelled, repeated or misplaced keys, a missing install script, debug files and debug
libraries, `steam_appid.txt`, Valve's example numbers, a `SetLive` to all players, and a launch
option that is in no depot, upper and lower case included. Give `--launch` without arguments such as
`-windowed`. A key Valve's page does not document gives NOT RUN: look it up, or take it out.

It also looks for passwords and keys, in the game and in the scripts around it, and prints kind,
file and line, never the value. **That search is no guarantee.** Repeat the sentence to the person,
and say that a key that has shipped once must be replaced, not only deleted.
Some Google keys are meant to ship, for example for Firebase. The check still fails: the person
decides, and limits such a key at Google to this game.

Its picture of Steam's file rules follows Valve's examples. It does not see Steamworks, the
packages, or the inside of archives such as `.pck`.

## When it goes wrong

The reason stands in the `.log` files of the output folder, seldom in the window.

| Message or sign | Look at |
|---|---|
| `Failed 'DepotBuild for ...' - status = 6` | rights of the account, wrong App ID, `ContentRoot` or `LocalPath` without files |
| `Failed to get application info for app` | App ID, unpublished changes, account does not own the app |
| `Account Login Denied` | code from Steam's mail, `set_steam_guard_code <code>`; the person types it |
| `Invalid content configuration` on start | no build live on this branch, launch option wrong, depot not in the package |
| macOS or Linux installs nothing | depot of that system missing in the package |
| Players still get the old version | build is live on another branch |
| Starts for you only | runtime library not chosen, or `steam_appid.txt` hid a wrong launch option |

On macOS the launch option names the `.app`, not the file inside it. The copy protection Valve
offers (DRM wrapper) is, in [its own words](https://partner.steamgames.com/doc/features/drm), "not
an anti-piracy solution"; each build would have to be wrapped again. Leave it out unless the person
wants it.
