# Free pictures with FLUX 3

Two ways to the same model, FLUX 3 Image Klein by Black Forest Labs: online to try it, on the
user's own Mac without a daily limit. Offer one of the two, not a list of tools.

| | Online | On the Mac |
|---|---|---|
| Needs | A free Hugging Face account | Apple chip, 16 GB memory, about 8 GB free disk, 5 more for repairs |
| Limit | A few pictures a day | None, but heat: without a fan only single pictures |
| Time per picture | Under a minute | 5 to 8 minutes on a MacBook Air M4 |
| The user's own pictures | Only ones already public at an address | Stay on the computer |
| Prompt | Always rewritten by the service | Taken word for word |

Choose online for a first try. Choose the Mac for changing a picture of the user's, for anything
private, when wording must hold, and for a series if it has a fan. On Windows and Linux offer online.

## License, said once before the first picture

The model is free under the FLUX Kommunity License. Pictures may be used commercially only by
people and companies with less than 5 million US dollars in yearly revenue, affiliates included.
Pictures must be reviewed before use and labeled as AI where the law asks for it. A user above the
limit gets FLUX.2 klein 4B instead (Apache 2.0, last section). Licenses change: read the
model page when a job depends on it.

## Online

1. The user adds the official server once and signs in in the browser; no key goes into the chat:

   ```bash
   claude mcp add --transport http flux \
     "https://huggingface.co/mcp?gradio=black-forest-labs/flux-3-image-klein"
   ```

2. After a restart, look for a tool whose name ends in `flux_3_image_klein_infer`. If it is
   missing, say so and offer the Mac; do not look for copies by strangers.
3. Pass `prompt`, `width` and `height` in multiples of 16, and `seed` with `randomize_seed` false
   when the picture may need a second version. Keep the 16 steps.
4. When the daily limit is reached, stop and say when it resets. Never work around it.

## On the Mac

Say what gets installed and how large it is (mflux, free under MIT; the model, 5.3 GB, from
Hugging Face), and wait for a yes. Then `brew install uv` where uv is missing, and
`uv tool install mflux`. The first picture downloads the model.

```bash
mflux-generate-flux3 --model mflux-community/flux-3-image-klein-mflux-q4 \
  --base-model flux3-image-klein --width 1024 --height 1024 --seed 7 --low-ram \
  --prompt "..." --output picture.png
```

To keep a person across scenes, use `mflux-generate-flux3-edit` with the same options and
`--image-paths source.png`. To remove or replace one thing in a picture, use FLUX.2 klein (last
section): in the test FLUX 3 returned the picture with the flaw still in it.

- One picture at a time, started with `nice -n 15`, in the background, with the laptop plugged
  in. Between pictures let the computer cool down.
- A MacBook Air passed 100 °C three minutes into a picture while `pmset -g therm` reported nothing.
  Say that before you start. Slowing down or pausing does not change the picture.
- Stop at once when the user says so: end the script that starts the pictures first, then the
  picture, and look at the process list until both are gone.
- Make the first picture alone and show it before a series starts.

## Prompts that worked

- **Style first, scene second.** Open with one block that names medium, line, shadow, texture and
  palette, and repeat it word for word in every picture of a series.
- **Drawn or painted is decided by a few words.** "Large flat areas of color, thin dark lines, one
  hard-edged shadow per form" stays a drawn animation still. "Dense cross-hatching, film grain,
  heavy black shadows" turns the same scene into a grim painting. Pick one and never mix them.
  Describe such features, never the name of a series.
- **Say what must stay the same** for a returning person in every prompt: age, haircut, marks on the
  face, each piece of clothing with its color.
- **Broken objects come out whole.** No model tested here drew a snapped sword from its
  description. Let the broken end leave the frame or lie in shadow, or plan a repair.

## Check and repair

1. Look at the picture at full size: hands and what they hold, faces, where objects meet, letters,
   things nobody asked for at the edges.
2. Repair one error per run, with FLUX.2 klein. Name it, say what belongs there, then list
   what must stay the same.
3. An edit also shifts brightness and lines elsewhere. Put only the repaired spot back into the
   original, through a soft-edged mask with the tones matched, and compare both at full size:
   a finished file does not mean the error is gone.
4. A new scene from a reference keeps the person but softens the drawing. Repeat the style block.
5. After two failed repairs change the prompt or the framing instead of trying again.

## FLUX.2 klein 4B

Apache 2.0, no revenue limit, about 70 to 100 seconds on the same Mac, the one to use for repairs,
weaker at style and at lettering. The model is another download: say its size and ask first. Same
options with `mflux-generate-flux2` or `mflux-generate-flux2-edit`,
`--model mflux-community/flux2-klein-4b-mflux-q4 --base-model flux2-klein-4b --steps 4`.
