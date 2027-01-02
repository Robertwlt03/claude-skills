# Browser: package, start the package, update

Read on January 1, 2027. Portal rules change: open the linked page again before every submission.
Uploading, accounts and payments are the person's step. Ask before each one.

## Build and check what ships

1. Without a bundler, copy only what the game loads into `dist/`: no tests, plan file or sources of
   pictures. With Vite: `tsc --noEmit`, then `vite build` with `base: './'`. These commands are from
   the documentation, not yet run on Windows.
2. Check the folder that ships: `browser-check.mjs <project> --site dist`. It serves it from a
   subfolder, tells letter case apart and blocks other servers, as portals do.
3. Pack the *content* of `dist/`, so that `index.html` is at the top of the ZIP. Unpack it into an
   empty folder and run the check once more with `--site <that folder>`.
4. Count files and sizes against the table. Keep the ZIP of every release with its version: you need
   it for old saves and for going back.

| Portal | Size | Rules that change the code |
|---|---|---|
| [itch.io] | 500 MB unpacked, 200 MB a file, 1,000 files | paths to 240 characters, letter case |
| [Poki] | 5 MB first, 8 MB in total | no outside requests, survives blocked storage |
| [CrazyGames] | 50 MB first (20 MB for the phone page), 250 MB, 1,500 files | relative paths |
| [YouTube][yt] | under 30 MiB first, better 15; 250 MiB total | save under 3 MiB, playable in 5 s |
| [Discord] | not found | everything through its proxy, no WebRTC |

[itch.io]: https://itch.io/docs/creators/html5
[Poki]: https://developers.poki.com/guide/web-engine
[CrazyGames]: https://docs.crazygames.com/requirements/technical/
[yt]: https://developers.google.com/youtube/gaming/playables/certification/requirements_stability
[Discord]: https://docs.discord.com/developers/activities/development-guides/networking

- Poki prefers to be the only web portal for a game; Steam and the app stores stay
  allowed, Discord and YouTube count as web. For a game that is already on other portals it offers
  a single payment without a share of the income. So the person decides between Poki
  and the others *before* the first upload anywhere.
- Each portal gets one adapter in `platform/` with the same calls: ready, play starts, play stops,
  show ad, save, load, pause, muted. Without it every portal becomes its own copy of the game.
- During an ad the game and its sound stand still, and a missing ad must not stop the game.

## Size

First find the largest files, then act: load only the first level at the start, sound as compressed
files, pictures as WebP in atlases. For 3D run `gltf-transform inspect` first; the defaults of
`optimize` do not suit every model. KTX2 saves graphics memory rather than download. One game went
from 40 to 6 MB, and the share of visitors who started playing rose from 50 to 72 %.

## Saves on the web

- Safari clears what scripts stored after seven days of use without a visit to the page. Say so to
  the person, and offer the portal's cloud save or an export.
- Another address is another storage: moving the game loses the progress unless it can be exported.
- Before each release, add a save of the version now live to `test/saves/` and to `save.old`.

## Steam from a web game

Electron is the default here, because the tested Chromium is the shipped one. That is a judgment; if
Steam is the main goal from the start, an engine with its own export costs less trouble.

- `contextIsolation` on, `nodeIntegration` off, no remote pages, one narrow preload bridge.
- Needed on a PC: quit button, full screen and window, controller, save file in the user's folder.
- The Steam library loads inside a `try`, so the same build runs without Steam. `steamworks.js` had
  its last release in August 2024, `steamworks-ffi-node` is newer and little proven.
- Valve's overlay expects a game that draws steadily. Start the game *from the library* and press
  Shift+Tab over it; a separate window is not the overlay. Without the overlay it must still work.
- Not tried here: no Electron build was made for this file. Call it open until it ran on Windows.

Phones have their own shared file; the same `dist/` goes into the app, with its files inside.

## Update

1. Raise the version, run the whole check, build, check `dist/`.
2. Open the last released version, play, then put the new one at the same address: progress stays,
   the old files are gone from the cache. File names with a hash, `index.html` never cached.
3. Use no service worker on portals, in Electron or in the app. On your own page it is the usual
   reason why players see the old game.
4. Upload as a draft or to a test branch, play it there, then switch.

Update the engine between releases, never with new content: note the check result and pictures,
raise one package, read its migration notes, run the check, compare the pictures by eye. If it
takes longer than the time you set, go back to the old version and write down why.
