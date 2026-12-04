# Voice-over and captions (only when asked)

## Voice

- The user's own recording is best: they read the script; the scene times follow their reading.
- Otherwise the Mac's built-in voices, offline and free: `say -v '?'` lists them; pick one in
  the script's language and let the user hear a sample before the whole video
  (`say -v Anna -r 150 -o scene-02.aiff "…"`). Say that it is a synthetic voice.
- One audio file per scene keeps the timing in step: when a spoken scene runs longer than its
  scene, lengthen the scene (`data-start` and `data-end` of it and every later scene), never
  speed the voice up.
- No voice from a cloud service unless the user asks for that service by name and agrees that
  the script is sent there.

Pad each scene's voice to its scene's length, so every voice starts when its scene does, then
join them and lay them under the video:

```bash
ffmpeg -i scene-02.aiff -af apad=whole_dur=6 scene-02.wav   # 6 = the scene's length in seconds
for f in scene-*.wav; do echo "file '$f'"; done > voice.txt
ffmpeg -f concat -safe 0 -i voice.txt -c:a aac -b:a 160k voice.m4a
ffmpeg -i video.mp4 -i voice.m4a -map 0:v -map 1:a -c:v copy -af apad -c:a aac -shortest \
  video-voice.mp4
```

Name the files with two-digit scene numbers (`scene-02`) so the shell sorts them in order; a
scene without speech gets a silent file (`ffmpeg -f lavfi -i anullsrc=r=22050:cl=mono -t 4
scene-01.wav`).

## Captions

A video with speech needs captions (WCAG 1.2.2). The on-screen text carries the message; the
captions file carries every spoken word:

```text
WEBVTT

00:00:03.000 --> 00:00:06.200
Every month you copy the same numbers
into three different tools.
```

- Times from the scene starts and the measured length of each audio file (`ffprobe`).
- At most two lines of about 40 characters, each cue on screen for at least a second and a
  half, split at a pause in the sentence.
- Delivered as `video.vtt` (web pages) and, where a platform wants it, as `video.srt` with
  commas in the times. Burn captions into the picture only when the user asks, and then keep
  them clear of the on-screen text and the safe zone.
