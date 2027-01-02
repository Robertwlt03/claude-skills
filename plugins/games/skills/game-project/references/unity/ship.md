# Unity: package, start, update, upgrade

State: 1 January 2027, Unity 6000.7. Every `unity` command is from the documentation, not yet run on
Windows.

## What the person does once

Signing in (`unity auth login`), the license, accepting terms, the Steam profile, signing keys and
their passwords, payments and uploads. Never type a password or put one on a command line: the build
reads `UNITY_ANDROID_KEYSTORE_PASSWORD` and `UNITY_ANDROID_KEY_ALIAS_PASSWORD`, which the person
sets.

Make the first Windows build in the first week, the first phone build in the second.

## Build

```text
unity build <project> --list-profiles
node "<skill>/scripts/unity-check.mjs" <project> --build <file> --profile <name>
```

`<file>` is for example `D:\Builds\1.2.0\Game.exe`. Without a profile use `--target
StandaloneWindows64`. The check wants: the tool ends with 0, no errors in the log, a new output, and
Unity's remote control for agents not in the project's defines. It builds over an existing file only
with `--force`; use a new folder per version.

- **One process per platform.** Switching the target inside a batch script has no effect until the
  scripts are reloaded, which cannot happen while it runs.
- **Mono for trying, IL2CPP for release.** IL2CPP needs Visual Studio with the C++ tools, a Windows
  SDK and the editor's IL2CPP module. It also removes code nobody seems to call: whatever is reached
  by reflection or by name needs `[Preserve]` or an entry in `link.xml`. So test the release build,
  not only the development build.
- **Remote control stays out.** Both runtime switches of the Pipeline package stay off in release
  builds. Removing the package before a release build is the sure way.
- **Ship the whole folder.** Since 6.7 the files `vcruntime140.dll`, `vcruntime140_1.dll` and
  `msvcp140.dll` lie next to `UnityPlayer.dll`. An installer with a hand-made list forgets them, and
  the game does not start on a clean PC.
- **Archive, never ship, the folder ending in `BackUpThisFolder_ButDontShipItWithYourGame`.**
  Without it crash reports of that version cannot be read. Keep one per release.

## Start the finished program

```text
node "<skill>/scripts/unity-check.mjs" <project> --player <folder>/Game.exe
```

It starts the program twice for 60 seconds, because the second start reads what the first one saved.
It needs the starter's `SmokeRun.cs`, which saves once at the end and writes `SMOKE PASS` only if
the rules moved and no error was logged. Without it the result is "not run".

The smoke run proves that the game starts, not that it can be played. After it, play the build with
real input to a win and a loss. Then the cases a build machine never shows: a Windows account with
an umlaut in its name, no network, a second screen, and a PC without the developer tools. Last, test
the version that was uploaded, downloaded again from the store.

## Steam

- Build Profiles, Add, Steam creates profiles for Windows, macOS and Linux and defines
  `UNITY_STEAM`. The person does it: it needs a sign-in and accepted terms.
- Library: `com.unity.steamworks-api` for new projects, 64-bit desktop only. It expects one exact
  version of Valve's SDK, downloaded by the person. Fallback: Steamworks.NET.
- Put it behind one interface of your own (achievement, cloud, overlay) with an empty version, so
  that tests and other stores run without Steam.

## Android

- An app bundle: `--target Android --android-export-type aab`, IL2CPP and ARM64.
  `--android-debug-key` is for trying only.
- SDK, NDK and JDK come from the editor's Android module. Do not mix in those of Android Studio.
- The player does not support emulators. Without a real phone, speed and touch are "not checked".
- Old native plug-ins can fail Google's rule for 16 KB memory pages although Unity itself passes.
  The bundle explorer of the Play Console shows it.
- A lost signing key can end updates. Back it up outside the PC on day one.

## iPhone and web

- Windows can only export the Xcode project. Building and signing needs a Mac with Xcode or Unity's
  cloud build. The shortest way: same commit, same editor version on the Mac. 6.7 needs iOS 16 or
  newer.
- Web: plan with WebGL 2. Leaving the page must not lose the save, so write early and test a reload.

## Update a released game

1. Load every old test save in the new version before anything else.
2. Company name and product name never change after release: they are part of the save path.
3. Raise the version number for each upload; archive symbols and commit with it.
4. Run the check on the version players have, then on the new one, and compare pictures and frame
   times at the same places.

## Upgrade Unity itself

During production take patch releases of the same LTS only, and read the known issues first:
6000.7.1f1 lists one where Addressables can lose mesh data with Optimize Mesh Data switched on.

For more than a patch, ask the person, then:

1. Commit, new branch, green check on the old version, pictures of each scene.
2. `unity projects audit` and the upgrade page of every version in between.
3. Open once in the new version. In batch mode the API updater runs only with `-accept-apiupdate`,
   and it rewrites scripts: read that diff.
4. Check, compare pictures, load old saves, build every platform.
5. For 6.7 look at these first: UI Toolkit themes (they now win over built-in styles), native
   plug-ins, diagnostic data in each build profile, the package policy.

If a needed package does not support 6.7 yet, stay on the version you have. The way back is the
commit, never the older editor.
