# Job simulator

Work with the hands, first person: clean, scan, repair, sort, cook. If the player mostly reads
tables and gives orders, take the management genre. Numbers are judgment unless a source is named.

## Players expect

- One act that feels good the fiftieth time, with sound and visible progress.
- No punishment for being slow. PowerWash Simulator has no time limits by design.
- A way to find the last speck. That game has a button that highlights leftover dirt, and bars for
  the whole job and the single object.
- Money that turns into a visible change: a tool, a shelf, a bigger room.
- Helpers who take over what has become dull.
- Items that stay exactly where they were put, also after loading.

## Loop

- **Seconds:** one act, one reaction.
- **Session:** a working day or one job, then the shop.
- **Week:** license, staff, second room, a job nobody has seen yet.

## Smallest fun version

One room, one act, five customers or one dirty object, three upgrades, ten minutes. If the act
bores after ten minutes, change the act. Money and staff only hide it.

## Build order

1. The act alone, with final sound. Play it for ten minutes before anything else exists.
2. Pick up, carry, place, stack. Use a grid or sockets; free physics stacks tremble and fall
   through floors after loading.
3. One customer or order as a list of tasks: enter, look, take, queue, pay, leave.
4. Money, day, shop, and a table with every price.
5. Save. Every item with place, owner and state, before there are 500 of them.
6. Staff on the **same task system** as customers, with a job list. Two systems mean every fault
   twice.
7. Expansion, events, decoration, then two players.

## Starting values

| | Demo | Early release | Full release |
|---|---|---|---|
| Products, or jobs | 10–15, or 2–3 | 40–80, or 12–20 | double |
| Upgrades | 6–10 | 20–40 | 60 |
| Staff roles | 1 | 3–4 | 5–6 |
| Hours | 1–1.5 | 10–20 | 20–40 |

- For size: PowerWash Simulator has 38 career jobs, a few bonus jobs and four nozzles.
- One act takes 1 to 5 s. A day lasts 8 to 12 min and ends when the player says so.
- First upgrade within 5 min, then one every 8 to 15 min. First helper after 60 to 90 min.
- Price per step times 1.15 to 1.3. Over 20 steps that is a factor of 16 or of 190, so decide with
  the income curve beside it.
- A helper works at 50 to 70 % of the player's speed. At 100 % the player has no job left.

## Checks

Each line: run → fails when → *planted fault that must turn it red*.

- **Economy bot, 30 days: greedy, careful, random** → broke without a way out, or over 20 min
  between upgrades → *double the rent*
- **Every product: buy, return, sell at every discount and stack size** → money grows without work →
  *set one discount below the purchase price*
- **100 customers in the largest shop, furniture placed at random** → anyone stuck for over 30 s, a
  door blocked → *put a shelf in the doorway*
- **Furniture placed by the player** → entrance, till and storage are no longer connected and the
  game allows it → *switch that check off, then wall the till in*
- **500 items, save, load** → count, place or owner differs, or an item moves in the first 5 s →
  *save one item inside a shelf*
- **Save while carrying an item, and in the middle of a payment** → item or money doubles or is lost
  → *skip the carried item when saving*
- **Clicks per earned unit, by hour** → it does not fall after the first helper → *give the helper
  no tasks*
- **Every job to 100 % by a bot with the normal tools, automatic completion off** → a speck nobody
  can reach → *paint dirt behind a wall*

For cleaning, count what is left in the same texture the player sees, and complete the object by
itself at 98 to 99 %. Nobody enjoys the last pixel.

Test the day's end with a customer at the till, one on the way in, and the door locked.

## Biggest trap

Shop parts from the same store packs as a hundred other games. The picture then says "another
supermarket". Own light, colors, signs and one unusual object cost little. Title and first picture
must name the job.

Second: automation that plays the game. Each helper removes one dull act and must open a new one:
ordering, arranging, a harder customer. Write that pair down before building the helper.

## Engine

**Unity** by default: first-person starter assets, physics and navigation are at hand, and
PowerWash Simulator was built on it.

- **Godot** for a small place with few customers, or when the person knows it.
- **Unreal** when light and surfaces are the appeal.
- **Roblox** when friends should work side by side; then saves and trades belong on the server.
- **Browser** when the act works from a fixed camera: pack, sort, cook.
