# Sources

This skill is written in its own words. Claude does not load this file; it records where the ideas
and numbers come from. Read between 29 December 2026 and 1 January 2027. "From notes" means: read
during the research for this skill and not opened a second time.

| Source | License or date | What this skill draws on |
|---|---|---|
| [Recommendation ITU-R BS.1770](https://www.itu.int/rec/R-REC-BS.1770) | ITU terms, linked, not copied | Loudness: weighting filters, blocks of 400 ms, gates, fourfold oversampling for the true peak. The test compares the filters with its table and uses its 997 Hz reference tone. General knowledge, the text could not be opened; the result was compared with ffmpeg |
| [The CIEDE2000 test data](https://hajim.rochester.edu/ece/sites/gsharma/ciede2000/), Sharma, Wu, Dalal | 2005, facts only | Five of the published color pairs, in the test of the color distance, compared with the published file |
| [PNG specification](https://www.w3.org/TR/png-3/), W3C | W3C terms, facts only | Row filters, color types; general knowledge |
| [IESD mix levels 3.02](https://www.audiogang.org/wp-content/uploads/2015/04/IESD-Mix-Ref-Levels-v03.02.pdf), Game Audio Network Guild | 2015 | -24 LUFS for console and -16 for handheld, plus or minus 2, peak -1 dBTP. From notes |
| [PixelBench](https://arxiv.org/html/2611.20628), Hong and others | November 2026 | Objects 78 to 79 points, characters 67 to 69; direct pixels as good as tools up to 32 px (80.8 and 81.4), worse above 64 px (69.1 and 83.1); editing without looking falls from 88.0 to 77.8, creating from 82.3 to 80.5 |
| [PixelBench](https://arxiv.org/html/2611.02540), Zhang and others, another paper of that name | November 2026 | Models recognize small pixel pictures badly. From notes |
| [Target-distractor similarity](https://eprints.whiterose.ac.uk/id/eprint/234719/1/manuscript_corrected.pdf), Frister and others | 2026, 36 people | Similar brightness disturbs while people take something in; cites the studies on busy backgrounds and on two separating features, which were not read themselves. From notes |
| [Colors of Dead Cells](https://gamedeveloper.com/production/art-design-deep-dive-giving-back-colors-to-cryptic-worlds-in-i-dead-cells-i-) | 2018 | Strongest colors for enemies and shots. From notes |
| [Valorant shaders and clarity](https://www.riotgames.com/en/news/valorant-shaders-and-gameplay-clarity) | 2020 | Hard edge for what decides a hit. From notes |
| [Xbox Accessibility Guidelines 101, 102, 103](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101) | Microsoft terms, linked | Text size, contrast, nothing by sound or color alone. From notes |
| [Xbox Accessibility Guideline 105](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/105) | archive copy of 2 December 2026 | Separate volume controls |
| [Classification of tilesets](https://www.boristhebrave.com/2021/11/14/classification-of-tilesets/), Boris the Brave | 2021 | 47 for the blob, 16 and 6 for corners, 16 for edges. It gives 16 for the blob with turning and mirroring; counting every case gives 14, which the skill uses |
| [GameDev Superpowers](https://github.com/gamedev-superpowers/gamedev-superpowers) | MIT | The gap of 25 L* as a starting value, silhouettes at 64 and 32 px, and the other numbering of neighbors. Ideas only. From notes |
| [GameTileNet](https://arxiv.org/abs/2507.02941) | 2025 | Programs recognize small tiles badly. From notes |
| [LPC style guide](https://lpc.opengameart.org/static/LPC-Style-Guide/build/styleguide.html) | CC BY-SA 3.0 and GPLv3, idea only | A style sheet as one page of decisions. From notes |
| [Godot: multiple resolutions](https://docs.godotengine.org/en/stable/tutorials/rendering/multiple_resolutions.html) and [AudioStreamRandomizer](https://docs.godotengine.org/en/stable/classes/class_audiostreamrandomizer.html) | CC BY 3.0 | 640 x 360; variation off by default |
| [Unity: maxTextureSize](https://docs.unity.com/en-us/engine/current/script-reference/unityeditor/textureimporter/maxtexturesize) | Unity terms, linked | Larger pictures are scaled down at import |
| [Aseprite command line](https://www.aseprite.org/docs/cli/) | linked | Export command and order of options |
| [Ghost 1.0, sound post-mortem](https://javierzumer.com/blog/2017/6/5/ghost-10-sound-design-post-mortem) and [early iteration](https://javierzumer.com/blog/2020/11/28/quick-and-early-iteration-for-game-audio), Javier Zúmer | 2017, 2020 | Rough sounds in the game first, frequent sounds short and most revised, place of the listener. From notes |
| [ibb & obb, sound post-mortem](https://gamedeveloper.com/audio/ibb-obb-sound-design-post-mortem), Tomasz Kaye | 2013 | Four or more variants. From notes |
| [How audio is manipulated in games](https://www.gameaudiolearning.com/knowledgebase/how-audio-is-manipulated-in-games) and [ambiences](https://www.gameaudiolearning.com/knowledgebase/how-to-make-ambiences-for-games), Greg Lester | 2022 | Heel and toe as 25 steps, empty ambience bed. From notes |
| [Rethinking the audio loop](https://gamedeveloper.com/audio/rethinking-the-audio-loop-in-games), Marcelo Martins | 2012, experience | Two rounds are fine, three to five are risky. From notes |
| [Recorded and synthetic effects](https://arxiv.org/html/2605.31082), Garcia and Reiss | 2026, 18 raters, one synthesis engine | What to synthesize and what to record |
| [agent-sprite-forge](https://github.com/0x0funky/agent-sprite-forge) | MIT, described in a comparison of 1 January 2027, no code opened for this skill | Ideas: cleaning generated pictures, true grid, one ground line for a sheet, joining tile sets |
| [game-studio, art-asset-registry](https://github.com/tipoLi5890/game-studio/tree/main/plugins/game-assets/skills/art-asset-registry) | MIT, as above | Ideas: approval tied to a hash, files outdated by a new style, sales regions followed through derived files |
| [Creative Commons BY 4.0](https://creativecommons.org/licenses/by/4.0/), [OFL questions](https://openfontlicense.org/ofl-faq/) | opened 2 January 2027 | What these licenses ask for. MIT, BSD, Apache and GPL from general knowledge, names after the [SPDX list](https://spdx.org/licenses/) |
| [PixiJS Spritesheet](https://pixijs.download/release/docs/assets.Spritesheet.html), [Phaser loader](https://phaser.io/oss/docs/api-documentation/class/loader-loaderplugin) | MIT, opened 2 January 2027 | Form of the frame data: `frames`, `animations`, `meta`; Phaser reads hash and list. Facts only, not run |
| [Godot: using tile sets](https://docs.godotengine.org/en/stable/tutorials/2d/using_tilesets.html) | CC BY 3.0, opened 2 January 2027 | The three terrain modes. Which mode fits which set is an own conclusion |
| [ZzFX](https://github.com/KilledByAPixel/ZzFX) | MIT | Named as a tool, no code taken |
| [Steam content survey](https://partner.steamgames.com/doc/gettingstarted/contentsurvey), [itch.io quality guidelines](https://itch.io/docs/creators/quality-guidelines) | read 1 January 2027 | What the AI notice must cover |
| [Player perceptions of generative AI](https://arxiv.org/abs/2608.11539), Bazzaz and Cooper | 2026 | Lower recommendation rates with an AI notice than for games with procedural content, a correlation; half-honest notices. From notes |
| [Local court Munich, 142 C 9786/25](https://www.gesetze-bayern.de/Content/Document/Y-300-Z-BECKRS-B-2026-N-1513) | 13 February 2026 | No copyright for three prompted logos |
| [Unity Asset Store terms](https://unity.com/legal/as-terms) | 4 December 2024 | AI clause, no automated access |
| [Artists' social levy](https://www.bmas.de/DE/Service/Presse/Pressemitteilungen/2026/kuenstlersozialversicherung-abgabe-steigt-auf-5-prozent-im-jahr-2027.html), German labor ministry | 2026, draft regulation | 4.9 % and 5.0 % |
| [Roblox: audio assets](https://create.roblox.com/docs/audio/assets) and [asset privacy](https://create.roblox.com/docs/projects/assets/privacy) | CC BY 4.0, opened 2 January 2027 | Formats, 20 MB, 7 minutes, 48 kHz, channels, uploads in 30 days, permission for other games and that it cannot be taken back |
| Advice from makers in a game-making community, from research notes, 2 January 2027 | None stated, ideas only | Several reference pictures, shared traits written down before building; whole maps follow a picture worse than a menu or model. Opinions, not measured. The comparison trait by trait is this skill's own |

Generators, each opened on 1 January 2027: [FLUX.2 klein
4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B), [FLUX non-commercial license
2.0](https://bfl.ai/legal/non-commercial-license-terms) of 25 November 2025,
[Z-Image](https://github.com/Tongyi-MAI/Z-Image), [Hunyuan3D 2.1
license](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1/blob/main/LICENSE) of 13 June 2025 (opened
again on 1 January 2027: its territory leaves out the EU, the United Kingdom and South Korea, and
use of outputs there is unlicensed), [nvdiffrast
license](https://github.com/NVlabs/nvdiffrast/blob/main/LICENSE.txt),
[AudioCraft](https://github.com/facebookresearch/audiocraft), [ACE-Step
1.5](https://github.com/ace-step/ACE-Step-1.5), [Stable Audio 3
Medium](https://huggingface.co/stabilityai/stable-audio-3-medium) with the [Stability
license](https://stability.ai/license),
[Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign).

## Own judgment, without a source

- The values in `starter/` and every default limit in the scripts.
- The order of effects when old and new files do not fit, the work split between agent and artist,
  the variants from ten plays a minute, seven sounds per listening round, the points for an order.
- The drawings, tiles, textures and sound recipes of the first set, and the rules for small pixel
  maps and effects in `references/first-set.md`. They were drawn and written with an AI model for
  this skill, looked at enlarged, and heard by nobody.
- The limits of the repair: a grid below 5 pixels or under 85 % agreement counts as uncertain. Both
  come from trials with the drawings of the first set, not from real generator output.
- That pictures drawn from the built-in drawings fall under the license of the skill. This is a
  careful reading, not legal advice, and the author can decide otherwise.
- Half the color distance between two grounds, over a quarter of a side, for blob tiles over 0.12,
  as a bad join.
- Which licenses pass by name, which words count as a ban, and which words in a quoted sentence
  count as a limit.
- The contrast range for a gap of 25 L* is calculated, not measured with people.

## Checked against other programs, on a Mac

- The PNG reader gave the same bytes as Pillow for one picture of 1280 x 640.
- Music loop and wind bed of the first set: -20.0 and -30.0 LUFS here and in ffmpeg.
- Loudness and true peak of one 12 second test sound: -8.3 LUFS and 0.5 dBTP here, -8.3 and 0.6 in
  ffmpeg.
