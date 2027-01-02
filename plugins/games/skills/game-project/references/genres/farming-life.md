# Farming and life simulation

Time and energy are the real currency; people and seasons carry the long run. Numbers are
judgment.

## Players expect

- No hard failure: a bad day costs something, never the farm.
- Own character and farm, seasons, festivals, friendship or romance.
- Tools that visibly save time; a clock with day and season.
- The target tile highlighted, stacking into chests with one button, a calendar, a gift log.
- Full controller support.

## Loop

- **Minute:** water, harvest, talk.
- **Session:** two to four days, ending at sleep.
- **Week:** a season goal, a building, a scene with someone.

## Smallest fun version

Seven short days of four minutes, four crops, three villagers, one tool upgrade: half an hour. On
day four, does the person already have a plan for tomorrow?

## Build order

1. Walking, tile grid, tools. Settle tile size, camera distance and character height now; every
   picture depends on them.
2. Plant, water, sleep, grow, sell. **The day change is one function** that moves the whole world
   one day on, without a screen; everything that repeats hangs on it.
3. Save at sleep. Saving in the middle of a day also stores positions, held items and schedules:
   decide now.
4. Shop, energy, first tool upgrade.
5. Three villagers with schedules as data; then gifts and scenes.
6. A second activity for the rest of the day, fishing or a mine.
7. Seasons, machines, festivals, in that order.

## Starting values

- **Day length:** 12 to 15 minutes, with a slower setting. The clock stands still in menus and
  conversations.
- **Money per day** of a crop: `(harvests × price − seed) / days of growth`. Early crops return 1.3
  to 2 times the seed in four to six days, later ones 2 to 4 times with more work or capital.
- **First tool upgrade** after three to five days; it removes at least a third of a daily chore.
- **Processing** raises the value 1.5 to 3 times and costs waiting.
- **Friendship:** a small scene every one to two weeks of game time. Work backward from there to
  points per talk and gift.

| | First version | Demo | Early version on sale | Release |
|---|---|---|---|---|
| Crops | 4 | 8–10 | 20–25 | 35–45 |
| Villagers | 3 | 8 | 15–20 | 25–30 |
| Seasons | 1 | 1 | 4 | 4, with festivals |
| Hours | 0.5 | 1.5–3 | 25–40 | 50+ |

Count lines of dialogue before promising villagers: 25 unique ones per villager and season make
3,000 for 30 villagers and four seasons, before any scene.

## Checks

A bot that plays whole years through the day function: crops only, second activity only, mixed.

Each line: run → fails when → *planted fault that must turn it red*.

- **Money per day per strategy, after season 1** → one earns over twice the mixed one → *triple one
  fish price*
- **Every schedule for every weekday, season and weather** → someone is stuck, or arrives over 30
  game minutes late → *put a fence on a path*
- **The same on a map full of player buildings** → someone is stuck → *allow building on the village
  path*
- **Every item for a gift, recipe or quest with a deadline** → cannot be had before it → *move a
  fish wanted in fall to winter*
- **Share of the day spent watering, measured per season** → over 40 % early, or not falling →
  *let the tool upgrade change nothing*
- **Every seed on sale, every day** → cannot ripen this season, and nothing warns → *remove the
  warning from one seed*
- **Save, load, sleep against sleep without loading** → the next morning differs → *forget the
  weather in the save*
- **Repeated line per villager** → the same line on two days in a row → *give one villager a single
  line*
- **Inventory full at harvest, gift, reward** → an item disappears → *ignore the return value of
  "add"*

Reading the results:

- **Random choices belong to the day, not to the moment.** Draw weather, shop and fish from a seed
  made of save and day; otherwise people reload until it suits them.
- Test the seams: first day of year two, a birthday on a festival, sleeping at the last minute.
- Store crops as kind, day planted and days watered, never as "picture 3".

## Biggest trap

Chores grow with the farm and nothing removes them: what was calm on day 5 is work on day 50. Every
size of farm needs its relief before it is reached: wider tools, sprinklers, animals that feed
themselves, a helper.

Second: **the systems are finished and the village is empty.** Systems are expected; characters and
art set you apart. Finish one villager completely (schedule, lines for a season, two scenes) and
time it before you announce a number.

## Engine

**Godot** by default: tile maps, 2D light and small teams fit well.

- **Unity** for a 3D farm, or when consoles are fixed from the start and the person knows it.
- **Browser** for a small garden that lives in a tab.
- **Roblox** when friends should visit each other's farms. Then plants grow by server time, and the
  shared day replaces sleep.
