# Online: five questions, two clients, one way out

Read this before the first line of network code, and at every release of an online game. The network
model and every outside service are **the person's decision**: propose, give the cost, wait. Values
marked (start) are judgment.

## Five questions

Ask them in this order and stop as soon as the game can do without the next. The default is a game
without a server of its own.

1. **Is the game worth playing alone?** If not, every quiet evening is a broken game. A small game
   has few players, and then nobody finds an opponent.
2. **Would sharing be enough?** A daily seed, a ghost, a friend's score or a level code needs no
   connection during play.
3. **Friends or strangers?** Two to four friends by invitation: one player hosts, the store's or a
   rented relay carries the traffic. Strangers bring matchmaking, cheating, reports and child
   safety, and need crowds at every hour.
4. **Is anything at stake?** Ranking, trade or money needs a server that decides, and someone who
   runs it for years.
5. **Who pays and who gets up at night?** Write down the monthly cost at 100 and at 1,000 players at
   once, from today's price page, and what happens on the day the service closes.

Adding it later means rebuilding state, saves and pause. If the answer is "maybe one day", build
single player and keep two habits: wishes instead of results, and the thin module.

## Who decides

| Model | Good for | Know before |
|---|---|---|
| a player hosts | friends | the host can cheat; the round ends when the host leaves |
| everyone owns their things | relaxed play | everyone can cheat a little |
| your server decides | ranking, trade | cost, updates, attacks, for years |
| only inputs travel | fighting, strategy | state must repeat exactly; decide in week one |

- **Steam's relay** hides IP addresses and encrypts. Players without Steam need a service of yours
  that issues credentials, and Valve does not promise to keep it open to them.
- **Steam leaderboards** let the game client write any score unless the board is set to trusted, and
  then only a server can write. Without a server: friends first, reset by week, refuse impossible
  values, no reward of value.
- Read service prices and free limits on the day and quote the date, never from memory.

## What changes in the code

- **Clients send wishes, never results:** "fire towards", not "hit for 50". The deciding side checks
  sender, moment, distance, cost and frequency of each message.
- **One thin module of your own** between game and service: `host`, `join`, `leave`, `send`,
  `save_score`. The service's name appears nowhere else.
- **Version in the handshake.** An old game meeting a new one gets a clear sentence, not a crash.
- **Random numbers and clocks come from the deciding side.** Names and chat are foreign text.
- On Android the export needs the internet permission.

## The two-client test

Start the host and two clients as separate processes on one PC, each with its own profile folder,
name, log and bot. Bots use real input. For a Godot project (arguments after `--` are the project's
own; adapt them), in PowerShell, **from the documentation, not yet run on Windows**:

```powershell
$g = $env:GODOT
Start-Process $g -ArgumentList '--headless','--path','.','--','--server','--port=7777' `
  -RedirectStandardOutput server.log -RedirectStandardError server.err.log
1..2 | % { Start-Process $g -RedirectStandardOutput "client$_.log" `
  -RedirectStandardError "client$_.err.log" -ArgumentList `
  '--path','.','--','--join=127.0.0.1:7777',"--bot=$_","--profile=test$_" }
```

Unity's Multiplayer Play Mode 2.0 (Unity 6000.3 or newer) runs up to four players in the editor.
Other engines: two exported programs.

Each case ends with every side writing a **checksum of the shared state**; different sums are a
failure, whatever the screens show.

| Case | Must hold |
|---|---|
| join in the middle of a round | same state within seconds (start: 5) |
| leave in a fight, come back | nothing lost or doubled |
| host closes the window | clear message, progress kept, back to the menu |
| two take one item in the same moment | exactly one has it |
| 200 ms round trip, 5 % loss (start) | playable, same checksum |
| 500 ms round trip and 10 % loss | ugly is fine; wrong state is not |
| 60 seconds without network | reconnect or a clean end |
| old version joins new version | refused with a reason |
| a client sends nonsense or 100 requests a second | refused, logged |
| 30 minutes with bots | memory flat, sums equal |

Epic recommends the 500 ms and 10 % for testing. Delay comes from the engine's own simulator where
it has one, otherwise from a tool such as clumsy on Windows. **Prove first that it works:** measure
the round trip with and without it.

Two computers, two accounts and two home connections are still needed for invitations, relay and
voice. Say so in the report.

## Exit plan

Services end: Unity closed its game server hosting to new servers on 1 April 2026. Steam
asks for at least 90 days' notice before a free-to-play game is retired.

Write one page per service before the first release:

- What still works without it? The game starts and single player runs: **test every release with the
  network switched off and with the service's address blocked**, which is not the same.
- Replacement: direct connection by address or local network, even if hidden in the settings.
- Who can export accounts and scores, and when was that last tried?
- What do players get at the end: the server program, or a last offline version?
- The store page says which part needs a connection.

## False successes

- Everything works at 0 ms on one computer with one account.
- Both clients share one save folder.
- The bots stand still, so nothing could drift apart.
