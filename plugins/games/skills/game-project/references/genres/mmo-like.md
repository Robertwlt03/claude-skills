# MMO-like

Do not build a real MMO alone. Find what the person loves about the idea and turn that into a game
that can be finished. Numbers are judgment unless sourced.

## Players expect

From a real one, all at once, from the first evening:

- a world always on, with enough people at every hour;
- months of content, and more every few weeks;
- progress that never gets lost, fair trade, no cheaters, quick support.

The parts can be built. Running them for years is the job, and it has no end date.

**Say it kindly and with a case, not with "impossible".** Dreadmyst, a free online RPG by one
developer, reached 7,904 players at once in January 2026. It had one server, sign-up failed before
the start, and crashes set progress back. Claims about copied assets took it off the store for two
weeks. In late February, under two months after launch, the developer stepped away and it was
removed again.

## Loop

Ask one question first: **"Which evening in an MMO do you think of?"** Each answer has a smaller
game:

| The evening they describe | Smaller idea with the same appeal |
|---|---|
| "My group finally beat the boss" | fights for 2 to 4 friends by invitation, no open world |
| "The world felt full of people" | single player with simulated fellow players |
| "I got rich in the auction house" | trading game against simulated merchants |
| "Logging in each day, slow growth" | browser world with a few turns a day |
| "My house, and friends visiting" | small place, visited through a code |
| "Raising a character for months" | action RPG or idle game with seasons |
| "Building a guild" | Roblox or a Minecraft server: crowd and accounts exist |

Offer two of them with a core sentence each and let the person choose.

## Smallest fun version

For the most common wish, a full world alone: one town, one zone, three roles, **ten simulated
companions** with a mood, a goal of their own and a memory of what you did together, and one fight
that needs a group. 30 minutes. Test: does a tester talk about a companion by name afterwards?

People want this. Erenshor, by one developer, sold about 30,000 copies in its first month from
April 2025. Its simulated players level, trade and change guilds on their own, run by state
machines and decision trees, not by a language model.

## Build order

1. One fight with one companion, fun without any world.
2. Companions that act without the player: level, trade, choose a zone. In fast-forward, no
   picture.
3. Memory and mood from a short list of events, and sentences that use them.
4. The group fight, with each role useful and no role required by name.
5. Town, zone, gear, economy with sinks.
6. A second zone, timed.

Browser world with turns: server-side rules, accounts and a restored backup before the second
feature. Friends by invitation: a test with two clients before the second enemy.

## Starting values

- 20 to 30 hours of content for the first sale, one level every 20 to 40 minutes.
- Every role can do all solo content; a group is faster, never a wall.
- Companions: 10 in the first version, 50 to 100 at release, of which about 10 get a story.
- Effort, full-time: world alone 18 to 36 months, browser world with turns 6 to 12. Erenshor
  planned 18 more months *after* its first release, and 1.0 is now announced for 2027.

## Checks

| Run | Fails when | Prove the check once |
|---|---|---|
| 100 companions, 90 days in fast-forward | one is stuck, or all stand in the same zone | close one gate |
| Gold and goods over those 90 days | the total grows without a limit, or one good is worthless | remove the repair cost |
| Sentences about the past against the event log | it mentions something that did not happen | swap two names |
| Save and load during a companion's journey | place, goal or memory differ | leave out the goal |
| Server version: five times the hoped number of fake players | errors, or answers above one second | use one database lock for all |
| Kill the server during a trade, restart | an item doubled or gone | write in two steps |
| Restore yesterday's backup on another machine | it does not start, or nobody has tried | delete one table |

## Biggest trap

**"We start small and add the MMO later."** Saves, pause and rules on the player's computer do not
grow into a server world; that is a second game. Put "no MMO" on the cut list.

Second: **an empty world shows its emptiness.** Choose a form that is good with 0, 1 and 3 friends.

Third: a language model as companion. It says things you did not check, and online it costs money
per sentence.

If the person still wants the real one: one zone, a closed test for 50 people, one month, a fixed
budget and a written end date.

## Engine

**None for the real one.** The engine follows from the smaller idea:

- world alone: the engine the person knows; otherwise **Unity** for 3D and **Godot** for 2D;
- browser world with turns: **browser** plus a small server and database;
- crowd, chat and accounts from the first day: **Roblox**;
- group fights with friends: **Unity**, or **Godot** for 2D, with one player as host.
