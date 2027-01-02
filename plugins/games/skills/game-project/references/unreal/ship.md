# Unreal: package, update, upgrade

State: 30 December 2026, for 5.8.4 and 5.9.0. Everything here comes from documentation and reports
and is **not yet run on Windows**. The person types passwords and store logins. You never do, and
you upload nothing.

## Decide early

- **Package in the first week, then weekly**, and start it on a second, weaker PC. Late first
  packages are where gray materials, missing assets and wrong maps come up together.
- **Set the start map and list the maps to cook.** When nothing is marked for cooking, everything
  is cooked. Mark what the game loads by itself as Primary Assets, not whole folders.
- **Quit button:** Shipping has no console, so the game needs its own way out.
- **Switch off plugins you do not use.** Agent plugins get `"TargetAllowList": ["Editor"]`.

## Package

```powershell
node $check package D:\Games\Ember --config Development    # with a log, to test
node $check smoke   D:\Games\Ember --seconds 90
node $check package D:\Games\Ember --config Shipping       # for players
```

If the command fails with a complaint about its options, let the person package once with a
Project Launcher profile. Its log prints the full command; take the options from there.

Then read, in this order:

1. **The game's log** for `missing usage flag` and failed loads. In one project 16 materials were
   gray in the package, and only the log said so. Set the Nanite flag in the material itself.
2. **The list of packed files**, `Saved\Cooked\Windows\<project>\Metadata\ReferencedSet.txt`.
   Search it for every asset the game loads by name.
3. **The picture.** A packaged game may draw at a lower share of the resolution than you think; set
   the screen percentage on purpose before judging sharpness.
4. **The start as a player does it.** The small program at the top only starts the real one in
   `Binaries\Win64`. `smoke` starts the inner one, so double-click the outer one once on a PC
   without Unreal. That also shows a missing runtime library.

Shipping writes no log by default, so `smoke` says NOT RUN there. Test the Development package by
script and play the Shipping package by hand.

## Shader stutter

The graphics card needs a prepared state (PSO) before it draws something for the first time. One
missing one held a picture for 54.1 ms in a published trace; at 60 pictures a second there are 16.7.

1. Only in a package, never in the editor, and **every time** with `-clearPSODriverCache`, as
   `smoke` does. Add `--args "-corelimit=8"` so a strong PC does not flatter the result.
2. `r.PSOPrecache.Validation=2` in the `.ini` writes `PSO PRECACHING MISS` into the log, and `smoke`
   fails on it. Set it to 0 or 1 for players.
3. Keep the loading screen until `FShaderPipelineCache::NumPrecompilesRemaining()` is 0. Epic
   expects under a minute on a middling processor with an empty cache.
4. If misses remain, record them. Cook with `NeedsShaderStableKeys=true`,
   `r.ShaderPipelineCache.Enabled=1` and `r.ShaderPipelineCache.ExcludePrecachePSO=1`, which needs
   `r.PSOPrecache.Validation=2` while recording. Play the package with `-logPSO` once **per quality
   level**, turn the recordings into one `.spc` file with the `ShaderPipelineCacheTools` commandlet,
   put it into `Build\Windows\PipelineCaches` and package again. Use only the `SM6` key files;
   mixing in `SM5` crashed the tool in one report.
5. Same route again with a cleared cache. Compare the numbers and write down PC and build type.

## Every release

- Scan, build, test, package and smoke pass on the commit you release.
- Archive the package, its version, commit and **debug symbols** outside the game. Without the
  symbols of exactly this build a crash report cannot be read.
- A file saved by every released version loads, and a save from a newer version is left alone.
- Crash reports are sent only after the player agreed and can be switched off.
- Three full routes on separate saves: everything read, everything skipped, failed on purpose with
  deaths, menu and closing the program.

## Updates

Upload the full package and let Steam work out the difference. Unreal's own patch files carry a
whole texture when one pixel changed. Send one tiny change through a test branch before launch and
look at the download size; large packed files can make it big.
Chance in construction scripts must come from a seed, or files change without a reason.

## Steam

- `DefaultPlatformService=Steam` and `SteamDevAppId` in `DefaultEngine.ini`; 480 is for tests only.
- The engine writes `steam_appid.txt` itself. It must not go into the upload.
- Shipping checks that the logged-in person owns the game and closes if not. "Closes at once on
  another PC" is often this check or a missing Steam client, not a crash.
- The person uploads, first to a branch with a password, and installs from Steam on another PC.

## Upgrade the engine

- A converted project cannot be opened by an older version. Work on a copy on its own branch.
  Converting in place or skipping the conversion can destroy data if it fails.
- Patch releases: after a day on the branch. A new minor version: only between milestones or for a
  reason you can name, never in the last six months before release (judgment).
- Before the upgrade, bring deprecation warnings to zero. Afterward change `EngineAssociation`,
  build, and fix moved modules and includes first.
- `DefaultBuildSettings` and `IncludeOrderVersion` stand on `Latest` in the starter, so an upgrade
  may bring stricter rules. Set a fixed value if that comes at a bad time.
- Compare before merging: tests, package size, start time, frame time at three fixed spots,
  pictures. One user measured a moving character at 0.14 ms in 5.4 and 0.20 ms in 5.6.
