# Sports

Take **one moment** of a sport: the free kick, the putt, the last ten meters. Full teams under full
rules compete with yearly giants. Numbers are judgment unless a source is named beside them.

## Players expect

- A ball they can read: spin, bounce and roll make sense after three shots.
- Skill in the hand. A good shot came from them, not from a dice roll.
- Short matches, a comeback that stays possible, a loud goal.
- A second person on the same couch, or friends online.
- The rules they know. Everything else needs one picture.

## Loop

- **Seconds:** place, aim, strike, watch.
- **Session:** match, rematch, one more.
- **Week:** cup, harder opponent, new court, a friend's record.

## Smallest fun version

One ball, one goal, one shot with angle, power and spin, one opponent, three minutes. First alone
against an empty goal: if people do not go on shooting without points, opponents will not help.

## Build order

1. The ball: flight, bounce, roll, on gray ground. Its curve is **your own formula** with a fixed
   step, so that aim line, bot and replay all use the same one.
2. The shot: input to angle, power, spin. Assistance as one number from 0 to 1 that is visible in
   the settings.
3. Camera. It shows ball **and** target, always.
4. Goal, points, restart, and every way a ball can leave the field.
5. One opponent with a reaction delay and a spread in aiming, never with secret speed.
6. Match, pause, rematch on one button.
7. Two players on one machine, then a cup.
8. Online last, and only after asking the person: a fast ball with two people touching it is the
   hardest network case. Taking turns, as in golf or bowling, is far cheaper.

## Starting values

- Match 3 to 6 min; a scoring chance every 20 to 40 s.
- A calm, well-aimed shot succeeds about 90 %, a rushed one about 40 %.
- 1 against 1 up to 3 against 3. Every further player costs positions, passes and animation.
- Keeper or defender: reaction 0.25 to 0.35 s, error grows with distance and tiredness. Three
  levels through delay and spread.
- After a goal, back in play in under 4 s, celebration can be skipped.
- Input buffer 0.1 to 0.15 s before the ball arrives.
- Release: one sport, 4 to 8 courts that change the ball or the space, 6 to 12 characters with one
  clear difference each, a cup, couch play.

## Checks

Each line: run → fails when → *planted fault that must turn it red*.

- **10,000 shots from a grid of positions** → a spot scores over 95 % against the defender → *freeze
  the keeper's left side*
- **Aim line against the real flight, 1,000 shots** → over half a ball's width at the target → *add
  wind only to the flight*
- **Ball at top speed at post, net, corner, player, 30 to 240 Hz drawing** → passes through, or the
  bounce differs → *use a thin wall without swept test*
- **Ball left alone at every place for 10 s** → it lies somewhere no one can play it → *add a ledge*
- **2,000 matches, equal bots** → one side wins over 53 % → *give one side 10 % more speed*
- **Same, one point behind at half-time** → comebacks outside 25 to 40 % → *give the leader 10 %
  speed*
- **Good bot against middle bot** → the better one wins under 70 or over 95 % → *raise the spread of
  all shots*
- **Goal in the last step, two touches at once, ball on the line** → no decision, goal lost, or two
  points → *test the whistle before the goal*
- **100 matches in a row, rematch by button** → anything but the score differs from a fresh start →
  *keep the tiredness*

Reading the results:

- 10,000 shots on 500 spots are 20 per spot, and one spot then carries 22 points of noise. Shoot
  1,000 more from each of the ten best spots before changing anything.
- People find the spot that always scores quickly, and then no other shot exists. Close it with the
  defender's position, not with worse aim.

## Biggest trap

Real names. Clubs, leagues, players, kits, balls and stadiums belong to someone, and a similar name
in the right colors is no protection. Invent teams from the start, also in test data and in
pictures for the store page.

Second: realism as the goal. Nobody beats the giants there. Exaggerate one thing (the curve, the
bounce, the field) and let everything else be simple.

Third: help nobody sees. If the game bends shots or slows the leader, people notice it and stop
trusting their own hand. Show it as a setting.

## Engine

**Unity** by default: controllers, couch play and physics for everything that is not the ball.

- **Godot** for a view from above or the side, and turn-based sports.
- **Browser** for a single moment with a shared daily challenge, such as one hole of golf.
- **Unreal** when stadium and bodies must look real.
- **Roblox** for loose team games with friends; the server decides about the ball.
