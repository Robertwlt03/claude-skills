# Invitations and sheets

Contents: who to invite, invitation, rules in the room, prototype, demo, beta, two versions,
questions, leading questions, complaints nobody can repeat, trap list.

## Who to invite

- Pick people by what they play: name two games the right tester likes. "Gamers" is no group.
  Nobody in reach? Places and a post are in `find-testers.md`.
- Invite six to have five; somebody does not come.
- Two different kinds of players (never played this genre, knows it well): a group of its own each.
- Keep a list of letters and dates of who has seen which build. Nobody shows you the first minutes
  twice. A new build of a later part may go to old testers, and is marked so.
- Developers can read a level of plain boxes. Ordinary players often cannot, so tell them it is one.

## Invitation

Short, and it promises nothing about the game:

```text
I am making a game and want to see where it is unclear. It takes [15] minutes, at [place or link],
on [device]. You play, I watch and take notes without your name. It is unfinished; I am testing the
game, not you. You can stop at any moment. [Only if true: I record ... and delete it on ...;
single pictures without face, name or voice are read by an AI service.]
Two questions first: which games did you play last? Do you get motion sick from games?
```

Do not write what the game teaches or what is special about it. Whoever has read it cannot find it.

## In the room

- Say: "I will not help, and I will not answer until the end." Then do it.
- A question back is the only help: "What do you think it does?"
- After about a minute without progress, step in, note place and time, and mark everything after it
  as "helped". A tester helped at step 2 says nothing about step 2.
- Note the act and the time first, your explanation later and in brackets: "1:40 walks past the
  lever twice (too dark?)".
- Stand behind them. Your face tells them when they are right.
- Remote: let them share the screen and talk, and stay muted. A test without a viewer needs a
  recording or events; a form alone tells you what they remember.
- If a fault and its fix are both obvious, repair it before the next person and give the build a
  new number. Anything that needs thought waits until the round is over.

## Prototype: five minutes of play

```text
Build __  Tester __ (letter)  Stranger y/n  Plays usually __  Device __
Question: __          Yes if: __          No if: __
First deliberate use of [verb]: __ s       First [goal]: __ s       Helped at: __
Time | place | did | said
Rounds started without being asked: __     Ended by: tester / me / crash
```

The line that counts is the rounds nobody asked for.

## Demo: ten minutes, or until they stop

As above, and for each thing the demo teaches, four steps. The first "no" is where the repair goes:

```text
[thing]:  knew the goal y/n | found the object y/n | had the right idea y/n | could carry it out y/n
```

"No" at finding is light and placement, at the idea a missing hint or misleading signal, at carrying
out the controls. Also note: text skipped, menu opened and why, sound turned down, the minute they
stop by themselves. At the end, before any question: "What would you do next?"

## Beta: assignments, not "please play"

"Play and tell me" brings the same first hour from everyone. Hand out assignments and mix exact with
loose ones:

- a build: only one weapon; the strangest pair of skills
- a habit: attack everyone, read nothing, never use the map, collect everything
- an ending: the condition that must lead to it, played backwards from there
- a machine: weakest PC, controller only, window at another size, colors for weak color vision
- time: a save from the last build; paused overnight; back after a week

Each returns: build, assignment, minutes, where stopped and why, save file or log if they agree.
One place for reports. Finding faults and judging the game are two results: keep two lists.

## Two versions of one moment

For an opening, a cutscene, a boss, a sign: does the new version do it better?

- **One difference.** If camera and text both changed, no answer tells you which one worked.
- New people for each version, or half see A first and half B. Who saw one knows what happens in
  the other, so only the first viewing counts for "was it clear".
- Call them A and B. Do not say which one is new or yours.
- **One open question** right after it: "What just happened?" Then silence. Write the words down.
- Before the test, write what an answer must contain: who, what, where to next.
- Three results per person: understood, not understood, **cannot be judged** (looked away, sound
  off, game hung, knew it already). The third is counted by itself, never added to a side.
- With 5 to 8 people per version, a lead such as 4 to 3 is no winner. Say "no difference seen".

## Questions afterwards

Ask five at most, word for word, the open ones first:

1. "Tell a friend what this game is."
2. "Which moment do you remember?"
3. "What did you expect that did not happen?"
4. "Why did you lose the last time?" Compare with what you saw or the log. If the two differ, the
   threat cannot be read.
5. "What did [symbol, color, sound] mean?"

Never ask "Did you like it?" or "Would you buy it?" in a room: politeness answers. A price question
belongs in the large form, see `numbers.md`.

## Leading questions

A question leads if it holds the answer, a judgment or a word the tester has not used. Go through
the user's own questions and show each bad one beside its repair:

| Wrong | What it gives away | Neutral |
|---|---|---|
| "How much fun was it?" | that it was fun | "Which moment do you remember?" |
| "Was the boss too hard?" | the direction | "Tell me about the fight with the boss." |
| "Did you find the hidden lever?" | that there is one | "How did you get the door open?" |
| "Did you like the new dash?" | that it is new, and yours | "How did you move around?" |
| "Why didn't you read the sign?" | that it was a mistake | "What did you look at in this room?" |
| "Were the controls and the camera okay?" | two things, one answer | ask for one: "How was steering?" |
| "Wouldn't a map help?" | your solution | "How did you know where to go?" |
| "Would you recommend it to friends?" | that you hope so | "Who do you know who would play this? Why them?" |

In a form the same holds for the answers offered: as many bad as good ones, "I did not get there"
and "I don't know" in every list, and no question about a place before the open ones.
A yes or no question is right only where the game knows the answer, so the two can be compared.

## A complaint nobody can repeat

"It broke once" stays on a list of its own until it is explained. Do not repair a guess, and do not
drop it because it works for you. Ask three things, in this order:

```text
Unexplained: __        Tester, build, device, time: __
Saw: __                Heard: __                Expected: __
Just before that: __   Tried to repeat it: __ times, how: __        Status: unexplained
```

Heard is asked for because a missing sound is rarely reported by itself. "Cannot repeat" is the
state of the search, not proof that nothing happened. A second report with the same "just before"
moves it to the causes. It closes when it was repeated and fixed, never because time passed.

## What spoils a test

| Trap | Do |
|---|---|
| old save, or unlocked content on the device | clean profile for every tester, try it yourself |
| two testers watch each other | one at a time; the second has learned already |
| explaining the story while it loads | say only the sentence above |
| keyboard unknown to the tester | ask for the usual device, note it |
| sound off | say beforehand if the game needs it |
| notes written in the evening | five minutes free after each person |
| a fix in the middle of a comparison | keep both builds fixed until the last person |
