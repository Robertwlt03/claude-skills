# Phone: touch, interruption, storage, builds

Read this as soon as a phone is among the targets. Limits for memory, crashes and frame rate are in
[performance.md](performance.md). Dated facts were read on 1 January 2027; starting values marked
(start) are judgment.

## From the first week

- Install on a real phone from the first prototype, and again at every milestone. Choose a three- to
  four-year-old phone with 4 GB (start), not a new one.
- Decide portrait or landscape by how the phone is held during the verb. Two thumbs in landscape
  hide both lower corners.
- Heavy 3D inside a web view is the weak spot on phones (memory, heat). For a phone-first 3D game,
  choose an engine that builds a real app.

## Touch

- **Touch area at least 48 × 48 dp with 8 dp between** (Google; about 9 mm). Buttons hit blind
  during play: 60 to 80 dp (start).
- **React on touch-down** for anything in play, on release for anything that buys, deletes or
  leaves. Releasing outside the button cancels.
- **Thumbs drift** on glass. A stick appears where the thumb lands and follows it. Fixed buttons get
  a wider invisible edge on the side the thumb drifts to; log misses to find out which.
- **Nothing under the finger matters.** Values, warnings and the aimed target sit above it.
- **Follow fingers by their id.** Test a second finger down, the first one up, and a palm. A touch
  canceled by the system must release the button, otherwise the figure runs on forever.
- Nothing may depend on hover or right click.
- Keep gameplay swipes away from the screen edges: the system uses them for back and home.
- Laptops have touch too. Show the controls of the last input used.
- In a browser: switch off text selection, page scroll, double-tap zoom and the long-press menu on
  the game area.

## Screen

- Draw the world to every edge. Place controls and text inside the **safe area the system reports**,
  and ask again after a rotation, a fold or a split screen. Never store it as numbers.
- Try 4:3, 16:9, 20:9 and a fold in the middle.
- Android draws edge to edge in current targets: the gesture bar lies on top of the game.
- Text at the size the system is set to. Check the largest setting, with German texts.

## Interruption and sound

A phone call, a notification, the lock button and the app switcher are ordinary input. On each:

1. Save at once, before anything else. The system may end the program without another word.
2. Pause rules, timers and sound.
3. Release graphics you can load again; background memory has its own limit from February 2027.
4. On return show the pause screen, not the running fight.

**Sound after an interruption (browser and web view on the iPhone):** the audio context is
interrupted in the background and by calls, and often comes back suspended. `resume()` must run
inside a touch or click; listening for visibility alone is not enough. CrazyGames documents it for
Howler and PlayCanvas and says that Unity handles it itself.

```js
// `audio` is the game's AudioContext. Register once; covers the first sound too.
for (const type of ['touchend', 'click']) {
  addEventListener(type, () => {
    if (audio.state !== 'running') audio.resume().catch(() => {});
  }, { passive: true });
}
```

Also test the mute switch, the player's own music and headphones pulled out mid-play.

## Storage

- Safari deletes everything a web page stored after **seven days of Safari use without a visit**;
  pages added to the home screen are exempt. Offer export, or a store app.
- In an app, save through the system's storage, not the web view's.
- Blocked or full storage must not stop the game. Test both.
- Update test: install the last public version, play, install the new one **over it**, load.
  Removing it first tests nothing.

## Android build

Read the installed versions first. New apps and updates on Google Play must target **Android 16 (API
36)** since 31 August 2026; expect a new step each year.

- Build the **release** version early. Shrinking code removes parts found only by name; Capacitor 9
  switches it on for release builds by default, and then only the release crashes.
- The signing key is made and kept by the person. Never print it, never put it in the repository,
  and ask where the copy is.
- Install and read the log (**from the documentation, not yet run on Windows**):

```text
adb devices
adb install -r game-release.apk
adb logcat -c
adb shell monkey -p <package> 500
adb logcat -d "*:E"
adb shell dumpsys meminfo <package>
```

`meminfo` gives a quick breakdown, not exactly Google's value. Random taps only on a test phone
without accounts: they can leave the game and press anything.

Capacitor 9 needs Node 24, Android Studio 2026.1.4 and at least Android 8 (API 26) on the phone.

## iPhone build

- A build needs macOS with Xcode. Uploads need **Xcode 26 and the iOS 26 SDK** or newer since 28
  April 2026, and iOS 13 or higher as the lowest version since 9 September 2026. Capacitor 9 asks
  for Xcode 27 and iOS 16.
- Without a Mac: a cloud build service. It needs the person's Apple account and certificates, so the
  person sets it up. Look up today's price and free minutes.
- From Windows, a browser game can be opened in Safari on the iPhone over the home network. That is
  a first look.
- Test the signed build on a phone, not only the debug one.

## Device sheet

Hand this to the person at every milestone:

```text
Phone, memory, system: ____    Build: ____    Installed over the old version? y/n
[ ] one hand, standing   [ ] both thumbs   [ ] wrong touches in 5 min: __
[ ] notch and gesture bar hide nothing     [ ] largest system text
[ ] call or alarm in a fight   [ ] lock, wait 10 min, return   [ ] sound is back
[ ] closed from the app switcher: progress kept    [ ] flight mode: starts and plays
[ ] after 20 min: warm / hot, battery from __ to __ %, still smooth? __
```

## False successes

- A narrow desktop window: no drifting thumb, no notch, no call, no full memory.
- An emulator on a fast PC says nothing about speed, heat or touch.
- The debug build runs; the release build was never started. Playwright's WebKit is not Safari.
