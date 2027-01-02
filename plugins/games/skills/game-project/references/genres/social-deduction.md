# Social deduction

A group talks, a few lie, a vote decides. The talk is the game; the program hands out secrets and
keeps time. Numbers are judgment unless marked "calculated" or sourced.

## Players expect

- A private room with a short code, and a late friend who can join the next round.
- A role card that can be read again, a visible clock, and a result that says who voted for whom.
- Something to do after being voted out, without being able to help the living.
- Mute, block and report within two inputs.

## Loop

- **Minute:** see or hear something, decide whom to tell, watch who reacts.
- **Match:** tasks or night, talk, vote, again; 8 to 15 minutes, then everyone sees the roles.
- **Evening:** five matches with the same people and new roles.

## Smallest fun version

Paper cards, seven people, one evening. If nobody wants a second round, code does not help. Then a
digital private room with one map, one traitor and no special roles.

## Build order

1. Rules as a pure state machine: night, talk, vote, end. Test it with random votes.
2. Secrets on the deciding side. Each client receives only its own role.
3. Private rooms, rejoining, and a rule for leaving: the player counts as dead, without a hint
   about the role.
4. Evidence that does not need talk: who was where, who did a task, a public vote history.
5. Talk: first the group's own call or chat, then your own with mute, block and report.
6. Ghost tasks. Then one special role at a time, each with new odds.

## Starting values

- 6 to 10 players, talk 60 to 120 s, vote 20 s, nobody out of play for more than 3 minutes without
  a ghost task.
- **Village wins with random votes, calculated** (vote first, one victim per night, traitors win
  when they are as many as the rest):

| Players | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|
| 1 traitor | 47 % | 38 % | 54 % | 45 % | 59 % | 51 % |
| 2 traitors | | | 23 % | 16 % | 30 % | 22 % |

- **An even number helps the traitors.** One more villager at seven makes the village weaker. Set
  roles per player count.
- With one traitor among seven, 21 % of players are never the traitor in ten matches (calculated).
  Draw roles with a memory: nobody gets the same special role three times in a row.

## Checks

| Run | Fails when | Prove the check once |
|---|---|---|
| 10,000 matches with random votes, per player count and role set | more than 2 points from your calculated odds | let the night take two victims |
| Everything one client receives, written to a log | it holds something this role may not know yet: a role, a team, a kill target | send the full player list |
| Each special role, 10,000 matches | it proves itself safely in the first round, or never changes a result | let a role reveal a traitor for certain |
| A player leaves in each phase | the match hangs, or the vote waits for them | remove the timeout |
| Vote with a tie, or with nobody | no defined result | delete the tie rule |
| Dead client sends chat, a vote or a kill | a living player receives it, or it counts | skip the filter for the dead |

Real talk shifts all these odds. Log role set, player count and winner from real matches, and read
them only from about 400 matches per set (± 5 points).

## Biggest trap

**It needs a full group at the same minute.** Strangers need a crowd at every hour, so plan for
friends, and test whether five people are still a game. Bots do not fill the seats: people notice
who does not argue.

On Roblox, the talk itself is limited. Read the current rules before the first line of code:

- Chat needs an age check since January 2026, and by default people chat only with their own and
  the neighboring age groups. In a mixed lobby **some players cannot hear the accusation**.
  `TextChatService:GetChatGroupsAsync` helps to form groups that can talk.
- Your own chat wheel is no way out. The updated chat service, switched on by default in February
  2027 and the only way from May, no longer shows custom presets. Quick Words replace them: at most
  four categories of 3 to 12 phrases, each under 25 characters and reviewed by Roblox. "Hostile"
  and "conversational" are reasons for refusal, so do not count on "I think it was Red".
- A game whose main activity is talking counts as a social hangout: from 16, with private spaces
  from 18.

So make step 4 strong enough to judge and vote without chat. Test one full match with chat off for
two of seven.

Third: cheating over an outside call cannot be prevented. Design for friends.

## Engine

**Roblox** when the players are there anyway and the chat limits fit the idea. **Unity** for Steam
with 3D rooms and voice.

- **Browser** wins for people in one room with phones as secret cards: the cheapest honest test.
- **Godot** for a flat 2D version among friends.

Not a first game: network, voice and moderation are most of the work.
