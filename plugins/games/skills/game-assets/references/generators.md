# Generators and AI notices

Not legal advice. Read on 1 January 2027; when older than three months, open the links in
`SOURCES.md` again.

## Generators

What may be used is not yet what should ship. In one study, Steam games with an AI notice got fewer
recommendations than games with classic procedural content; why is not proven. In February 2026 a
Munich court refused copyright for three logos made by prompts, because no human hand had shaped
them enough. So a generated logo or hero may be free for others to copy. Use generators for ideas
and placeholders, and replace these before the release.

| Tool | What its text says | Verdict |
|---|---|---|
| FLUX.2 klein 4B (pictures) | Apache 2.0, commercial use named | usable |
| FLUX.2 dev, klein 9B | non-commercial license for the model, although outputs may be sold | a game for sale needs their paid license |
| Z-Image (pictures) | repository under Apache 2.0 | usable; read the card of the exact weights |
| Hunyuan3D 2.1 (meshes) | does not apply in the EU, the United Kingdom and South Korea | not there |
| Anything built on nvdiffrast | non-commercial use only | no |
| MusicGen (music) | code MIT, weights CC BY-NC 4.0 | no |
| ACE-Step 1.5 (music) | MIT; asks to check originality and to name the AI | usable; its training data is not named |
| Stable Audio 3 (sound) | own community license, under 1 million USD revenue a year, registration for commercial use | usable; trained partly on CC BY recordings |
| Qwen3-TTS (voices) | Apache 2.0, ten languages, German among them | usable; never a real person's voice without written consent |

The trap behind most rows: code and weights have different licenses. Read the one of the weights.

## Notices

- **Steam** asks about AI content that ships and reaches players: art, sound, story, translation.
  Content generated while playing also needs a description of the safeguards. Tools that only save
  time are not the point of the question.
- **itch.io** asks for the tag when a page contains generated material, and enforces it for asset,
  soundtrack, comic, book and physical game pages.
- `--ai-notice` drafts the text from the list. It knows only what the list knows, so add the
  `code:`, `text:` and `marketing:` rows. An incomplete notice costs more trust than an honest one.
  Count generated pictures that were reworked by hand as AI-made.
