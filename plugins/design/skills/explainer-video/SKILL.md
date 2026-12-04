---
name: explainer-video
description: Makes a short explainer video (about 30 to 120 seconds) for a product, a feature or an idea, made locally with free tools. It writes the script first in spoken language with a time per scene, then a storyboard (scene, what is shown, on-screen text, motion), keeps one idea per scene and readable on-screen text in every scene because most people watch muted, uses calm motion with a purpose and a calm cut for reduced motion, sets the format per channel (16x9, 9x16, square or 4x5 with safe zones), builds the scenes as one HTML page with CSS and SVG animation, renders it frame by frame with headless Chrome and ffmpeg into an MP4, and checks stills by eye. Adds a voice-over and a captions file only when asked, takes every claim from the user's material and invents none. Use it whenever someone wants an explainer, product, feature, promo or social video, an animated walkthrough, or "a short clip that explains X", even unnamed. Not for editing filmed footage, screen recordings, GIF stickers or talking-head videos.
---

# Explainer video

An explainer video makes one point in the time it takes to make a coffee. Most viewers meet it
muted, on a phone, between other things, and decide in the first seconds whether to stay. So the
words come first, every scene carries its message as text on screen, and motion only ever points
at what matters. Write it as the person who has to say it out loud, then build it as the person
who has to read it on a small screen.

## Ground rules

- **Script before pixels.** The spoken script, with a time per scene, is written and agreed
  first; the storyboard follows it; the page follows the storyboard. A change goes back to the
  first of these it touches.
- **One idea per scene.** A scene says one thing in one short line; a second thing is a second
  scene. 30 to 120 seconds hold four to ten scenes.
- **Readable muted.** Every scene shows its message as on-screen text, large and inside the
  channel's safe zone, on screen long enough to read twice. Sound only ever adds.
- **Calm motion with a purpose.** Each element enters once and then holds still; motion shows a
  sequence, a change or where to look, never decoration. Nothing flashes, nothing spins, no
  endless loops; with reduced motion, moves become fades.
- **Only the user's facts.** Every claim, number, name, price, feature and quote comes from the
  user's material or their answers. A gap is asked about or left out, never filled in; no
  invented customers, testimonials, results or logos.
- **Voice-over only on request.** By default the video is silent and complete as it is. A voice
  and its captions file are added when the user asks for them.
- **Local and free.** Chrome, Node and ffmpeg on the user's machine; no account, no upload, no
  cloud render, nothing downloaded beyond the tools the user agrees to install.
- **Nothing leaves the machine.** The skill never uploads, posts, publishes, commits or pushes a
  video, a page or a script unless the user asks.

## Steps

1. **Brief.** From the user's material and words: the one thing the viewer should understand or
   do afterwards, who watches, the channel or channels, the length, the brand (colors, type,
   logo files if there are any) and whether a voice-over is wanted. Ask at most three short
   questions about what is missing and decides the video; name the defaults for the rest
   (16x9 and 60 seconds, silent, the project's own colors).
2. **Script.** Write the spoken text scene by scene with a time for each, in the user's
   language, short sentences, one idea each, a hook in the first three seconds and one clear
   next step at the end; mark where each fact comes from: `references/script-and-storyboard.md`.
   Show the script and wait for the user's go before step 3, unless they asked to skip that.
3. **Storyboard.** One row per scene: time, what is shown, on-screen text, motion. Check it
   against the reading times and the rules there.
4. **Format.** Pick size, safe zone and length per channel; one main format first, others as
   cuts of the same page: `references/formats.md`.
5. **Build.** Copy `references/template.html` next to the user's files and turn each storyboard
   row into one `<section data-scene>`; motion and text to `references/motion-and-text.md`.
   Keep it in one file with no web fonts or scripts from the internet, so it renders offline.
6. **Check stills.** Render a still at the end of every scene (where all its text is shown) and
   one mid-move, in every format, and look at each:
   `node scripts/render.mjs video.html stills/ --at 3.9,9.9,… --size 1080x1920`. Fix and repeat
   until every check in `references/motion-and-text.md` passes.
7. **Render.** `node scripts/render.mjs video.html video.mp4 [--size …] [--fps 30]`, then the
   calm cut with `--reduced-motion` when the video will autoplay on a page. If Chrome or ffmpeg
   is missing, say which and how to install it (`brew install ffmpeg`). If a sandbox keeps
   Chrome from starting, run the command outside it only where the session lets the user
   approve that, or hand over the exact command; never switch to another renderer unasked.
   Either way the page is delivered and the report below still comes complete.
8. **Check the video.** Duration and size with ffprobe; three frames taken from the MP4 itself
   (start, middle, end) looked at once more.
9. **Voice-over, only if asked:** `references/voice-over.md`.

## Report

The files first (the MP4 per format, the page it was rendered from, the script and storyboard),
then the storyboard as a table in the answer (time, what is shown, on-screen text, motion), so it
can be judged without opening a file. Then at most four short lines: length, format and size,
what the stills check found and fixed, what is still open or was not checked (a render that
could not run, with its exact command), and which facts came from where or are still missing.

## Example

❌ 90 seconds of a logo spinning in, stock phrases ("revolutionary", "trusted by thousands")
nobody gave, small gray captions in the bottom corner where the platform's buttons sit, three
ideas per scene, everything bouncing, rendered by an online service from an upload.

✅ A 45-second 9:16 cut: a three-second hook in the viewer's words, five scenes with one line
each at 8 percent of the frame height inside the safe zone, steps that draw in one after
another and then hold, a fade-only cut for reduced motion, every claim marked with its source in
the script, rendered locally with Chrome and ffmpeg, and stills of every scene checked by eye.
