# Sources

This skill is written in its own words. Claude does not load this file; it records where the
ideas come from, for anyone who wants to read further. All sources were read in December 2026;
the documentation again on 30 December 2026.

| Source | License | What this skill draws on |
|---|---|---|
| [Roblox Creator documentation](https://create.roblox.com/docs), security: client-server boundary, defensive design, network ownership, access control, third-party vulnerabilities, server-side detection, server authority | CC BY 4.0 for the prose, MIT for the code samples | What a client controls, checks for remotes, `math.isfinite`, prompts and detectors, sandboxing, steps before a penalty, what server authority turns on |
| Same, data and purchases: player data and purchasing, best practices, limits, `MarketplaceService` | same | Session lock, retries, receipts, limits, when `SetAsync` is right |
| Same, performance: identify, improve, design, MicroProfiler, instance streaming | same | Tools, memory formula, streaming settings, usual causes |
| Same, publishing: publish games and places, content ratings, paid random items, ads, rewarded video, AI, text filtering, temporary text limits, chat, PolicyService, thumbnails, icons | same | All rules in `publishing.md` |
| [Best practices for code agents](https://create.roblox.com/docs/best-practices.json) and [deprecated APIs](https://create.roblox.com/docs/reference/engine/deprecated.md) | same | Dates of changes, the list of old names in `scan.mjs` |
| [ProfileStore](https://github.com/MadStudioRoblox/ProfileStore) | Apache-2.0 | Named as an existing module, no code taken |
| Same, added in the second version: [teleport between places](https://create.roblox.com/docs/projects/teleport), [`Player:GetJoinData`](https://create.roblox.com/docs/reference/engine/classes/Player#GetJoinData), [`TeleportService`](https://create.roblox.com/docs/reference/engine/classes/TeleportService), [access control](https://create.roblox.com/docs/scripting/security/access-control), [device trust](https://create.roblox.com/docs/scripting/security/device-trust), [identify performance issues](https://create.roblox.com/docs/performance-optimization/identify), [data store limits](https://create.roblox.com/docs/cloud-services/data-stores/error-codes-and-limits), [discovery](https://create.roblox.com/docs/discovery) | same | The 48 hours and the two sources in the join data, secure teleports, trust levels, crash rate of 2 to 3 %, storage limit, own thumbnail |
| [Real world building and scripting optimization for Roblox](https://devforum.roblox.com/t/3127146), MrChickenRocket, 20 August 2024 | Author's rights, numbers with link | The phone budget in `performance.md`; one person's numbers |
| [Shear the Sheep pre-ads audit](https://github.com/HydraStomper/roblox-dev-vault-public), 11 November 2026, in the "Roblox Dev Vault" by HydraStomper | CC BY 4.0 for the notes | The cases "play again in the middle of a run", "run id in the teleport data", "tutorial reward without the tutorial" and the guessed phone; retold in own words, no code |
| Roblox announcements: [Web Play public beta](https://devforum.roblox.com/t/5011667), 1 December 2026; [Device Trust API](https://devforum.roblox.com/t/4961129), 27 October 2026 | Linked, not copied | Dates, missing features in the browser |
| Same, added in the third version, read on 1 January 2027: [release game updates](https://create.roblox.com/docs/projects/update-games), [`DataModel.PlaceVersion`](https://create.roblox.com/docs/reference/engine/classes/DataModel#PlaceVersion), [version history](https://create.roblox.com/docs/projects/version-history), [error report](https://create.roblox.com/docs/production/analytics/error-report), [performance dashboard](https://create.roblox.com/docs/production/analytics/performance), [`Player`](https://create.roblox.com/docs/reference/engine/classes/Player), [improve performance](https://create.roblox.com/docs/performance-optimization/improve) | same as the first row | "Is the fix live?", the order for live-only bugs, names that change, what `audit-place.luau` counts |
| [Lune](https://github.com/lune-org/lune) | MPL-2.0 | Runs `audit-file.luau`; called, not copied |
| [gelo](https://github.com/G3LO1/gelo), [roblox-suite](https://github.com/nonlooped/roblox-suite), [roblox-brain](https://github.com/TabooHarmony/roblox-brain), descriptions only, 1 January 2027 | MIT | Ideas: list every remote with its checks, audit the place as well as the code, a confidence for each finding, proof of the running version. Own words and own code |
| Same, added in the fourth version, read on 2 January 2027: [`Humanoid`](https://create.roblox.com/docs/reference/engine/classes/Humanoid), [`StarterPlayer`](https://create.roblox.com/docs/reference/engine/classes/StarterPlayer), [`AnimationConstraint`](https://create.roblox.com/docs/reference/engine/classes/AnimationConstraint), [network ownership](https://create.roblox.com/docs/physics/network-ownership), [`GuiButton.Modal`](https://create.roblox.com/docs/reference/engine/classes/GuiButton#Modal), [`CameraMode`](https://create.roblox.com/docs/reference/engine/enums/CameraMode), [audio assets](https://create.roblox.com/docs/audio/assets), [asset privacy](https://create.roblox.com/docs/projects/assets/privacy) | same as the first row | Bodies that fall apart or are flung, get-ups that jump for others, the held mouse, silent sounds |
| "make-ragdoll" package by FWJ STUDIOS, read January 2027 | None stated, ideas only | That welding loses the owner of an NPC too, and that every client has to blend a get-up; own words |
| "Porcelain Line" package by FWJ STUDIOS, read January 2027 | None stated, ideas only | The held mouse and the silent sound as symptoms of their own; own words |
| Vault notes, see below | CC BY 4.0 | Symptom pairs, kinds of duplicates, patterns in a key's versions, values for fuzzing, rules of thumb |

Parts adapted from the notes "Symptom Index", "Skill - Roblox Anti-Exploit Review", "Skill - Roblox DataStore Safety", "Skill - Roblox Secure Remotes", "Skill - Roblox Debugging", "Skill - Roblox Performance Audit", "Skill - Roblox Monetization Compliance", "Economy Exploits - Dupes Races and Purchase Abuse", "False Positives Lag and Fair Enforcement", "Threat Modeling a Roblox Game", "Testing Your Own Remotes - Fuzzing and Abuse Tests", "Debugging DataStore Problems", "Debugging Race Conditions and Yield Order", "Debugging Live Servers", "Hunting Memory Leaks Step by Step", "Network Bandwidth Budgets and Measuring Them", "Mobile and Low-End Optimization", "Trading Systems Without Duplication", "Thumbnail Specs, Rules and Upload - Sizes, Count and Policy" of the fwjelaa vault, © 2026 fwjelaa (FWJ STUDIOS), https://www.youtube.com/@fwjelaa, used under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), provided without warranty. Changes: shortened, reworded, checked against the official documentation. Not reviewed or endorsed by fwjelaa.

## Deliberate differences

- The scan comes before the reading, but nothing from it reaches the report unread. It has few
  rules with few false alarms, instead of a long list nobody works through.
- `evals/awkward.mjs` holds 56 awkward faults with correct twins. First runs, before the rules
  were improved with the group: 3 of 30 for the old scanner, then 5 of 10, 2 of 8 and 1 of 8 for the
  newer ones on code they had not seen. All but one are found now, which says nothing about the next
  game. So the list of remotes, and not the scan, is what the reading starts from.
- For a failed load the scan does not look for wordings. It reads the code into a tree and runs it
  with the load failing (`syntax.mjs`, `loads.mjs`), because each rewording had slipped through.
- A condition the scan cannot follow counts as a condition: few false alarms, more misses.
- The place audit has starting values and no score. A "ready" from a counter would be false safety.
- Its first fixture has twelve planted faults and look-alikes that are right; the test counts both.
- The scan prints suspects and no PASS or FAIL: an empty list would read as a seal of approval.
- Forged teleport data is described as replayed or foreign data, because Roblox documents a check
  of sender, player and age. The audit it comes from had called it a trust problem in general.
- Every game with progress gets the advice to use a session lock, not only games with trading.
- Nothing is changed unless the user asks. The notes' checklists fix while they read.
- No code for attacking a running game: a small set of values for the user's own handlers is enough.
- Numbers from the notes that Roblox does not confirm are called starting values.
- The code in `scripts/` and the session lock in `saves.md` are my own and contain nothing copied
  from the notes.
