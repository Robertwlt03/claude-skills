<p align="center">
  <img src="../../../../assets/sketches/head-sources.svg" alt="Double Sniff: the sources behind this skill." width="100%">
</p>

# Sources

This skill is written in its own words; its examples, tables and defaults are its own. Claude
does not load this file; it records where the ideas come from, for anyone who wants to read
further. All sources were read in December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| OpenAI, [image prompting guide](https://developers.openai.com/api/docs/guides/image-prompting) and [cookbook](https://developers.openai.com/cookbook/examples/multimodal/image-gen-models-prompting-guide) | OpenAI's terms, ideas only | A structured brief in sentences, exact text in quotes with place and typography, spelling hard words, "no other text", numbered reference images with roles, repeating what must stay in every edit, `size` limits |
| Google, [Gemini image generation](https://aistudio.google.com/docs/image-generation) and [Imagen prompt guide](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/image/img-gen-prompt-guide) | Google's terms; ideas only | Scenes described rather than keyword lists, the wanted state instead of a negative prompt, `aspect_ratio` and `image_size`, reference images, short text in images, SynthID |
| Black Forest Labs, [FLUX.2 prompting guide](https://docs.bfl.ai/guides/prompting_guide_flux2), [hex colors](https://docs.bfl.ai/guides/usecases_t2i_hex_color_prompting) and [JSON prompts](https://docs.bfl.ai/guides/usecases_t2i_json_prompting) | No license stated; ideas only | Word order subject, action, style, context; early words weigh more; no negative prompt; `color #hex` on named objects; reference images by number; seed |
| [Midjourney documentation](https://docs.midjourney.com) (parameter list) | Midjourney's terms, ideas only; the site refused automated reading, so parameters were checked against search excerpts | `--ar`, `--no`, `--seed`, `--sref`, text in double quotes, parameters at the end |
| Stability AI, [Stable Diffusion 3.5 API reference](https://docs.stability.ai/api-reference/generate/stable-diffusion-35) | Stability's terms, ideas only | `negative_prompt` works on concepts, `seed`, `cfg_scale`, `aspect_ratio`; holding a series by fixing seed and settings |
| Adobe, [Firefly text to image](https://helpx.adobe.com/firefly/how-to/generate-image-with-text.html) | Adobe's terms, ideas only | Short descriptive phrases, style and structure references |
| [Ideogram documentation](https://docs.ideogram.ai) | Ideogram's terms, ideas only | Quoted text rendered literally, fonts described rather than named, turning off prompt rewriting for exact wording |
| smixs, [visual-skills](https://github.com/smixs/visual-skills) (`image` skill) | CC BY 4.0 | Read for comparison: a prompt-only skill for image models; this skill takes the idea of writing prompts without generating |
| secondsky, [claude-skills](https://github.com/secondsky/claude-skills) (`nano-banana-prompts`) | MIT | Read for comparison: a short core template with details in reference files |
| NikiforovAll, [claude-code-rules](https://github.com/NikiforovAll/claude-code-rules) (`nano-banana-prompting`) | Apache-2.0 | Read for comparison: writing the prompt apart from generating the image |
| YouMind-OpenLab, [awesome-nano-banana-pro-prompts](https://github.com/YouMind-OpenLab/awesome-nano-banana-pro-prompts) | CC BY 4.0 (LICENSE file) | Not used: a collection of example prompts, many naming real people and brands |
| Google, [Gemini image guide](https://aistudio.google.com/docs/image-generation) and [prices](https://aistudio.google.com/docs/pricing), read in December 2026 | Google's terms, ideas only | Transparent pictures, splitting into layers, up to 14 references, prices per picture |
| Black Forest Labs, [FLUX 3 Image Klein](https://huggingface.co/black-forest-labs/flux-3-image-klein) and its [license](https://huggingface.co/black-forest-labs/flux-3-image-klein-base/blob/main/LICENSE.md) | FLUX Kommunity License 1.0; ideas only | The free way online, its inputs and limits, who may use the pictures commercially |
| filipstrand, [mflux](https://github.com/filipstrand/mflux), and its [converted models](https://huggingface.co/mflux-community) | MIT; each model keeps its own license | The commands for pictures on a Mac |
| [European Commission on Article 50 of the AI Act](https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act) | – | When a generated picture needs a visible label |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/), non-text content, and the W3C [alt decision tree](https://www.w3.org/WAI/tutorials/images/decision-tree/) | W3C | Alt text that says what an image shows and why, and `alt=""` for decoration |

## Deliberate differences

- One tool-neutral brief first, worded per generator afterwards, instead of one template per
  model; parameter values are marked as version-dependent and checked against current docs.
- No artist, real-person or brand names in any prompt, even where a generator would accept them;
  the skill says what it replaced.
- One free model in two ways instead of a list of tools, chosen after own tests in December 2026
  with the same prompts (drawing, photograph, poster, repair, new scene) on a MacBook Air M4 with
  16 GB. Times and memory in `references/free-pictures.md` come from those tests.
- An alt text for every image, and a shared style block repeated word for word for a series.

<p align="center">
  <img src="../../../../assets/sketches/footer.svg" alt="Double Sniff. Copyright 2026 Robert Walter. Free and open source, AGPL-3.0-or-later. Not affiliated with Anthropic." width="100%">
</p>

<p align="center"><sub>
  <a href="../../../../README.md">Overview</a> ·
  <a href="../../../../CONTRIBUTING.md">Contributing</a> ·
  <a href="../../../../SECURITY.md">Security</a> ·
  <a href="../../../../CODE_OF_CONDUCT.md">Code of conduct</a> ·
  <a href="../../../../CHANGELOG.md">Changelog</a> ·
  <a href="../../../../LICENSE">License</a>
</sub></p>
