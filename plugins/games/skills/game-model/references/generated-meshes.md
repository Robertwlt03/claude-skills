# Generated and downloaded meshes

Contents: when it is the better way · licenses · asking a generator · cleaning up · what to
record. Licenses were read on 2026-12-29. **Read the license again on the day you use a tool:**
terms change, and this page is no legal advice.

## When it is the better way

| Wanted | Best way |
|---|---|
| Crate, weapon, house, kit, voxel piece | code |
| Common thing without a style of its own (barrel, tree, food) | a free library |
| Rock, stump, statue, background shape | a generator, then reduce |
| Realistic animal or person | a library, an artist, or a generator plus a new clean mesh |
| Thing that moves and bends | code or a new mesh over the generated one |

## Licenses

### Libraries

| Source | License | Note |
|---|---|---|
| Poly Haven, ambientCG, Kenney | CC0 | no credit needed; download by hand, do not scrape |
| Quaternius | CC0 or QAL, differs per kit | look into the license file of the download |
| Marketplaces | differs per item | "free" is not a license; no license named means no use |

### Generators

| Tool | What to know |
|---|---|
| Hunyuan3D, open weights | The license does **not apply in the EU, the United Kingdom and South Korea**. It also forbids using the output there. Not usable for a game that is made or sold there |
| Roblox Cube, open weights | Research only. The generator inside Studio is another product with its own terms; treat its meshes as meant for Roblox unless Roblox says otherwise |
| TRELLIS.2 | Its own code is MIT, but it loads parts with other terms: `nvdiffrast` allows only research or evaluation, and the background remover RMBG-2.0 is for non-commercial use. Commercial use needs replacements or licenses. Linux, 24 GB graphics memory |
| Meshy, free plan | Output under CC BY 4.0: commercial use is allowed **with credit** in the game |
| Tripo, free plan | Their pages have contradicted each other. Treat it as not allowed until their terms say yes |
| SPAR3D (Stability AI) | Community license: free below one million dollars of yearly revenue, with conditions. Read them |
| SAM 3D Objects (Meta) | Own SAM License; read it. Linux, 32 GB graphics memory |

Three questions for any other tool: May I sell a game with the output? Does that hold in my
country and in the countries where I sell? Do the parts it loads have other terms? A "no" or "not
stated" means: not for a game that ships.

A picture you feed in has rights too. A photo or a drawing by someone else, or a known character,
does not become free by going through a generator. A picture sent to a web service leaves the
machine, so ask the user first.

Steam asks for it: its content survey wants AI-made content described that ships with the game and
that players see or hear (`partner.steamgames.com/doc/gettingstarted/contentsurvey`, read on
2026-12-29). Keep the record below for that, and look up what other stores ask.

Do not quote a price from this page or from memory. Open the tool's price page with the user, and
let the user pay.

## Asking a generator

One object, a neutral pose, plain background, all parts visible, no thin or see-through parts. Ask
for the lowest triangle count it offers; a mesh made small is better than one made small later.
Decide what you will accept before you look. Judge by the time to an accepted model, not by the
time to the first mesh.

## Cleaning up

What arrives is often 100,000 to a million triangles, with light painted into the colors, broken
UVs, a random size, an invented back and thin parts melted together. Decide first:

| Case | Decision |
|---|---|
| Rock, stump, statue seen from afar | reduce |
| Crate, machine, weapon | use it as a picture and build it with code |
| Creature that moves | new mesh over it |
| Thin or see-through parts | build those parts new |
| Kit pieces that must join | code |

Then, in this order:

1. Record the license (below). Stop here if it does not allow the use.
2. Open the file and run `check_model.py` on it as it is. Its findings are the list of
   work. All checks took 10 seconds for 1.3 million triangles and 7 for two flat areas with 314,000
   together; time grows in step with the number. Above two million, reduce a copy to a tenth
   first and check that. Run the preview after reducing: it needs about 3 seconds per 10,000
   triangles.
3. Set size, front and origin; apply rotation and scale.
4. Merge double points, delete loose and inner pieces, close holes, make normals point outward.
5. Reduce: flat areas first (`dissolve_limit`), then the Decimate modifier with
   `ratio = wanted ÷ present triangles`. Keep more in the outline, the face and the joints.
6. New UVs. Recolor from the palette, or bake the old colors onto the new mesh. Remove painted
   light.
7. Delete leftover color layers; they multiply with every later color.
8. Give it the bevels, shading and colors of the rest of the game, so it does not look foreign.
9. The same checks, preview and reviewer as any other model.

Voxel remeshing loses what is thinner than two cells. Decimating smears a picture that was made
for the old UVs. After two failed tries at cleaning, build it new; that is usually faster.

## What to record

One entry per mesh from outside, in the project's credits file:

```text
Name:     Mossy rock 02
From:     <tool or library, version, plan, link>
Date:     2026-12-29
Input:    <prompt or picture, and who owns it>
License:  <name, link, saved copy of the text>
Credit:   <exact line the game must show, or "none">
Changes:  reduced to 1,200 triangles, recolored
```

---

Parts adapted from the notes "Mesh Gates for Generated Models - Symmetry, Seating and Caps", "AI 3D
Model Generation Outside Roblox", "Retopology and Decimation", "Roblox Generative AI - Cube Mesh and
Texture Generation" and "Evaluating AI Tools - A Practical Rubric" of the fwjelaa vault, © 2026
fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened,
reworded, licenses read at their sources. Not reviewed or endorsed by fwjelaa.
