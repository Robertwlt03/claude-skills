# Survival and crafting

The best odds here and one of the largest builds: by How To Market A Game's count, 15 of roughly 72
open-world ones released on Steam in 2025 reached 1,000 reviews. A small team needs a closed world,
few materials and progress tied to bosses. Numbers are judgment unless a source is named.

## Players expect

- Parts that snap together, chests, tools in tiers, day and night.
- **The base is never lost through a fault.** A lost boss fight is forgiven, a lost house is not.
- Playing with friends, or an honest "single player".
- Settings for loss at death, raids and hunger.

## Loop

- **Minute:** gather, carry, craft.
- **Session:** a better tool or room, one trip to somewhere new.
- **Week:** next region and boss, a large building without need.

## Smallest fun version

One small island, 8 materials, 20 recipes, a hut, one night, one boss. Test whether people improve
the hut although nothing asks them to.

## Build order

1. Movement, inventory, one tree, one axe.
2. Materials and recipes as data tables, with the recipe check at once.
3. **Saving a changed world**, before building parts exist. Store the seed and the changes, not the
   whole world.
4. Building: grid or snap points, support, removal with refund.
5. One need. Food as a bonus is friendlier than hunger.
6. Night and one enemy that attacks walls.
7. One region complete with its boss. Measure its hours; they are the price of each further one.
8. Second region. Only then the plan for the rest.

**Together or alone is decided on day one**, even if the network comes later: chests, doors,
sleeping and saves are built differently. It is the user's decision.

| | First version | Demo | Early access |
|---|---|---|---|
| Regions | 1 small | 1 | 3–4 |
| Recipes | 20 | 30–40 | 60–120 |
| Enemies / bosses | 1–3 / 1 | 4–5 / 1 | 10–15 / 3–4 |
| Play time | 1 h | 1–2 h | 15–25 h |

Valheim: five people at early access in February 2021, version 1.0 in September 2026.

## Starting values

- A day of 20–30 min, about 30 % of it night.
- First tool within 3 min, shelter within 15, first boss within 2–3 h.
- 5–10 min of gathering per step early, never above 30–40. Walks of 60–90 s between places worth it.
- Materials come back where nobody built and nobody is looking.

**Carrying is the hidden clock.** Calculate each upgrade with its trips:

```text
trips = need / load, rounded up
minutes = need / yield per minute + trips * round trip
60 ore, 10 per minute, load 20, round trip 3 min  ->  6 + 3 * 3 = 15 min, over half of it walking
```

So a chest, a cart or a portal is an upgrade too.

## Checks

| Check | Fails when | Prove it once |
|---|---|---|
| Recipe graph from empty hands | item unreachable, unused, circular | first axe needs iron |
| Craft, take apart, sell, repair | gives back more than it took | refund 110 % |
| Minutes per upgrade, with trips | over twice the step before | multiply one need by 4 |
| 200 seeds | region or boss missing | raise the sea level |
| Save, load, compare with 5,000 parts | one part, chest or support differs | round positions |
| Program killed during saving | neither old nor new save loads | write over the old file |
| A save of every released version | does not load, or items vanish | rename one material |
| Two use one chest in the same tick | item doubled or gone | move on the client |
| Frame time beside that base, built game | over budget | one light per torch |
| Away for 30 minutes | plants or furnaces wrong | count only loaded regions |
| Raid on a closed base | enemies stand still or appear inside | forbid attacking walls |

- Materials and parts have fixed ids. A removed item becomes a replacement on loading, never
  nothing.
- Support is calculated again after loading: the **order** must not matter, or a sound house
  collapses at the next start.
- Keep several older saves by themselves, and show their date. Write to a new file, check it, then
  exchange the two.
- Test building at the border between two loaded regions.
- Regions that are unloaded do not run. Store the time of leaving and calculate the difference on
  return, with a limit.

## Biggest trap

**Width before one finished region.** Materials, recipes and regions are quick rows in a table, and
each brings model, icon, sound, balance and old saves. One region at final quality comes first.

Second: work sold as content. If an upgrade only makes the same gathering faster until the next one
needs more, people stop when they notice. Each tier opens a place, a movement or a way to build.

## Engine

**Unity or Unreal**, by what the team knows.

- **Unreal** for a large natural landscape; placing and streaming come with it, and so does their
  complexity.
- **Unity** for a simple look, a closed island and weaker PCs.
- **Godot** for 2D or a small 3D island. Measure the 5,000 parts before choosing it.
- **Minecraft or Roblox** when the idea is a rule, not a world: building and friends already exist.
