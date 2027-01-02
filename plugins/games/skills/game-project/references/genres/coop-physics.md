# Co-op with friends and physics comedy

Months instead of years can be enough: Peak grew from a one-month jam in February 2025 to release in
June, and to over ten million copies by mid-August. An exception, not a forecast. The risk moves
from content to the network. Numbers are judgment unless a source is named. Read
[online](../shared/online.md) too.

## Players expect

- With a friend in under a minute, by invitation.
- Voices that fade with distance and sound different through walls.
- Something to do after dying.
- Nobody loses progress when one person leaves. A low price, since four people must buy.

## Loop

- **Minute:** a shared task goes wrong, laughter, rescue.
- **Session:** a run of 15 to 30 minutes towards a goal, then "one more".
- **Week:** another map, another danger, hats. Peak changes its mountain every 24 hours.

## Smallest fun version

One map, one heavy thing that needs two people, one cliff or monster, voice. Play it with four
friends and count laughs and "again".

## Build order

1. **Two computers, two moving figures, the real connection, in the first week.** Never later.
2. Voice by distance, with a mute per person.
3. Carrying one thing together. Decide here who calculates it.
4. One danger, one goal with a clock, quota or summit.
5. Falling, death, watching, coming back.
6. Lobby, invitation, leaving, the host leaving.
7. Changing maps; then more things and dangers; hats last.

| | First version | Demo | Early access |
|---|---|---|---|
| Places | 1 | 1–2 | 3–5 |
| Dangers | 1 | 3–5 | 8–15 |
| One run | 5 min | 10–15 min | 20–30 min |

Each danger is one sentence a player can shout: "don't look at it", "don't talk", "don't run". It
runs on the host only.

## Starting values

- Four players, six at most. 20–30 updates per second, display 100 ms behind, playable at 150 ms and
  2 % loss. Voice up to 15–20 m. A heavy load slows by up to half.
- Ragdolls may differ per computer. Only what somebody can carry, stand on or die from must agree.

**Who calculates a thing?**

| Way | Good | Price |
|---|---|---|
| host calculates all | one truth, simple | the carrier feels the delay |
| the carrier calculates it | feels direct | handing over and two carriers at once need rules |
| everyone, pulled towards the host | smooth | much own work; never for what decides |

Start with the first, give a thing carried by **one** person to its carrier, and let the host keep
what two carry. In Unity's Netcode, copies that do not decide are moved, not simulated, so clients
get no collision events between them. R.E.P.O.'s makers struggled long with smooth physics on
clients.

Estimate the traffic before adding junk:

```text
30 moving things * 20 per second * 32 bytes = 19 kB/s to each client
three clients = 58 kB/s, about 0.5 Mbit/s of the host's upload, plus voice and overhead
```

Things at rest send nothing.

## Checks

One host and three clients as separate programs, with 150 ms delay and 2 % loss. First measure that
the delay is really there.

| Check | Fails when | Prove it once |
|---|---|---|
| Place of every shared thing, all computers | 0.5 m apart for 1 s | skip one's updates |
| Two grab one thing in the same tick | both have it, or nobody can | decide on the client |
| Carrier's program is killed | the thing stays locked | do not free it on leaving |
| Host's program is killed | no message, progress gone | save only at the end |
| Joining in mid-run | doors, loads or dead players differ | send only changes |
| 500 maps by seed | goal unreachable, too little to find | block one bridge |
| Needed thing falls out of the world | run cannot be finished | push it off the edge |
| One alive but helpless | no end and no way on | drop the last rope |
| Host's upload in the loudest moment | above the budget | wake all things |

- Testing on one computer shows none of this. The first test over two homes belongs in month one.
- Let the slowest laptop host.
- Never record voices without consent.

## Biggest trap

**Built alone, network "later".** Carrying, falling and doors all change when they have to agree on
four computers, and the whole game is rebuilt. If the network is not running in week one, plan a
game for one.

Second: the tenth game about collecting scrap for a quota. What sells is a new verb for several
people, such as climbing on one rope or steering one car together. Third: player numbers fall fast
after the first weeks. Accept no costs that need the peak to last.

## Engine

**Unity** by default: Peak and R.E.P.O. were made with it.

- **Unreal** when the team knows its network model.
- **Godot** for few things and simple physics. Steam invitations need an add-on: check its license
  and version first.
- **Roblox** when friends should join by link; accounts and servers exist.
- **Browser** only for a small 2D one without fast shared physics.
