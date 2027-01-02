# Party and trivia

Several people in one room or call: quick mini-games, drawing, guessing, questions. Numbers are
judgment unless a source is named.

## Players expect

- Joining in under a minute, with what is already in their hand.
- Rules understood from one picture, before somebody reads aloud.
- Nobody sits out. Whoever is last can still win.
- Questions that are right. One wrong answer and the round argues with the game.

## Loop

- **Minute:** explain, play, laugh at the result.
- **Session:** a block of 15 to 20 min with a winner, then "again".
- **Months:** out again at the next visit, without repeats.

## Smallest fun version

Three mini-games of 60 s for two to four people on **one** device, or 30 questions read out from a
sheet. No rooms, accounts or unlocks. Test with a real group in one room; alone it always
looks dead.

## Build order

1. One mini-game with two people on one device.
2. A frame around it: explain, countdown, play, result, next. Each game only fills the frame.
3. Score over a block, with higher stakes at the end.
4. Games two and three, each with another kind of skill: speed, knowledge, drawing, luck, nerve.
5. Only now phones as controllers, and only after asking the person: that needs a server, costs
   money every month, and dies when it is switched off. The server holds the state; phones send
   wishes.
6. Questions as data with source and date, a report button.
7. Filters, private rooms, a hidden room code for streams.

**Phones as controllers, the usual faults**

- The phone goes dark and the connection is gone. `navigator.wakeLock` keeps it awake, only over
  HTTPS, only while the page is visible; ask for it again on return. In all current browsers since
  March 2025.
- Somebody reloads. The seat belongs to a secret kept on the phone, not to the connection. Hold it
  for 60 s, and play on without them.
- Room codes without 0/O and 1/I, at least four characters, gone after the evening, with a limit on
  guesses. Show the host who joined, with "remove".
- Everybody answers in the last second. Judge by arrival, with 0.5 s of hidden grace.

## Starting values

- Explanation under 10 s, round 45 to 90 s, nobody out for more than 20 s.
- Two to eight people; say which games need four.
- With four people, whoever is last at half-time still wins 15 to 25 % of blocks.
- Release: 6 to 10 mini-games, or 500 questions and more in 8 to 12 topics.
- Question: readable in 5 s, 12 to 20 s to answer, 4 answers, solved by 40 to 80 % of people.
- Same question not within 10 sessions. Draw 20 at random from 500, and two evenings share a
  question 57 % of the time. Deal from a shuffled pile that remembers.

## Checks

Each line: run → fails when → *planted fault that must turn it red*.

- **Every mini-game with 2 to 8 bots** → crash, endless round, no winner, two winners without a rule
  → *remove the round timer*
- **1,000 blocks with equal bots** → a seat wins over 5 points more than its share → *let seat 1
  answer first*
- **Same with four, last at half-time** → wins outside 15 to 25 % → *double only the leader's
  points*
- **Every pair of questions** → over 80 % of words shared, in any order → *copy
  one question*
- **Every question: source, date, one right answer** → anything missing → *delete one source*
- **Place of the right answer** → over 25 off 125 per place, with 500 questions and 4 places → *put
  all in place A*
- **Length of the right answer** → longest of the four in over 35 % → *add "approximately" to all
  right ones*
- **Cut one phone for 5, 30, 90 s, in each phase** → seat lost within 60 s, score ever lost, or the
  round waits → *tie the seat to the connection*
- **Host closes the game in the middle** → phones wait without a message → *remove that message*
- **Names and free text: long, empty, emoji, markup, another script** → broken layout, or markup
  runs → *print the name unescaped*

Facts age. "The largest", "the current" and "how many" get a date in the question and a day on
which they are checked again.

## Biggest trap

Questions from a language model. They sound sure and are partly wrong. A person opens two sources
for each before it enters the file. Open Trivia DB is under CC BY-SA 4.0, which asks for credit and
the same license on changed versions.

Second: free text among strangers. Names, drawings and answers turn ugly. Private rooms first, a
filter, the host's "remove", no public rooms without someone who handles reports. For children,
prepared answers only.

## Engine

**Browser** by default: no installation, phones come along, the big screen is a tab.

- **Unity** or **Godot** when the big screen is a game in a store; phones still use a web page, and
  the server remains.
- **Godot** for mini-games with controllers on one couch, without any server.
- **Roblox** when the group is already there; its text filter is mandatory for what people write.
