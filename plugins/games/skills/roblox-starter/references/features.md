# Current features and what they replace

Checked 1 January 2027 against `best-practices.json` of 15 December 2026, which has the live status:
use what it marks `stable`; `beta` means read the entry before you build on it. Docs pages are at
`https://create.roblox.com/docs/…`; append `.md` for a page an agent can read.

Contents: what replaces what · beta, announced or dated · settings menu · before the first publish

| Area | Use | Instead of | Notes |
|---|---|---|---|
| Input | Input Action System: `InputContext`, `InputAction`, `InputBinding` (`input/input-action-system`) | `ContextActionService`, which is being retired; raw `UserInputService` checks per device | Contexts live in `ReplicatedStorage`; one action works for keyboard, gamepad and touch. The user sets `Workspace.PlayerScriptsUseInputActionSystem` to `Enabled` in Properties, because scripts cannot; then a context with higher `Priority` and `Sink` can override the default controls. Under Server Authority each player gets a clone. Show the right button prompt with `UserInputService.PreferredInput`, never by guessing from `TouchEnabled` |
| Character | Character Controller Library: `ControllerManager` and Avatar Abilities (`characters/character-controller-library/controllers`) | Changing `WalkSpeed`, `JumpPower` and humanoid states for movement | Recommended for all new games. The user turns it on in Avatar Settings, Movement; the place must be saved first. Abilities of your own (a dash) still need the `AvatarAbilities` Studio beta |
| Joining | Start rounds, timers and tutorials when `Player.Presence` is `Connected` (`reference/engine/classes/Player`) | Starting them on `PlayerAdded` | See `first-minutes.md` |
| Body joints | Find joints by class and pose them through `AnimationConstraint.Transform` (`reference/engine/classes/AnimationConstraint`) | `Motor6D` checks, writing `C0` or `C1` | Every R15 game gets the new joints on 18 February 2027, without a way out. R6 stays |
| Audio | Audio API: `AudioPlayer` wired to `AudioEmitter`, `AudioDeviceOutput`, `AudioListener` (`audio/objects`) | `Sound` objects for new work | Set `Asset`, not the deprecated `AssetId`. 3D sound needs a listener: set `SoundService.DefaultListenerLocation`. `Sound` still works, so leave working `Sound` code alone |
| Haptics | `HapticEffect` (`reference/engine/classes/HapticEffect`) | `HapticService:SetMotor` | Preset types for explosions, collisions and UI |
| Networking | `RemoteEvent` for state, `UnreliableRemoteEvent` for cosmetic and frequent messages | Sending state every frame over reliable remotes | See `remotes.md` |
| Competitive and physics games | Server Authority: `Workspace.AuthorityMode = Server`, gameplay in a shared module bound with `RunService:BindToSimulation`, state in attributes (`projects/server-authority`) | Trusting client physics and movement | Opt-in, never a default; it also turns on streaming, deferred signals, fixed simulation, new replication and the Input Action System player scripts. Scripts mostly cannot set it: the user does, in Properties. Inside the bound function use `time()`, not `os.clock()`; `Tool` is not fully supported |
| World loading | `StreamingEnabled`, which the template sets, with an explicit `ModelStreamingMode` per model | Everything loaded at once; relying on the default mode, which may change | Client code waits for instances (`WaitForChild`). Roblox recommends `ModelStreamingBehavior = Improved` and `StreamingIntegrityMode = PauseOutsideLoadedArea`; neither is the default |
| Chat | `TextChatService`, `TextChatCommand` for commands, `DisplaySystemMessage` for announcements | Legacy chat (removed), `Player.Chatted` | Platform-integrated chat is required from May 2027 (`chat/platform-integrated-chat`): scripts then read message text as an empty string, and chat prefixes are gone. No game goal may need chat, because it depends on the player's age check |
| UI | Native instances with UI Styling (`StyleSheet`, `StyleRule`), flex layout (`UIFlexItem`), `ScreenInsets` for the safe area (`ui/styling`) | Hard-coded colors and sizes per element, `TextScaled` | Add a UI library (Vide, React Lua) only when the user asks |
| Accessibility | `GuiService.PreferredTextSize`, `PreferredTransparency`, `ReducedMotionEnabled` (`production/publishing/accessibility`) | Ignoring the player's settings | Text with `AutomaticSize`, background transparency multiplied by the preference, tweens to zero time under reduced motion |
| Tuning | `ConfigService` for live values and A/B tests, with local defaults in code (`production/configs`) | Constants that need a republish; hand-rolled A/B buckets | Server scripts only. A/B tests run 14 to 60 days and rarely give usable data below 1,000 daily players; until then watch people and read the funnel |
| Analytics | `AnalyticsService` funnel, economy and custom events (`production/analytics/event-types`) | Printing or posting to outside services | From the server, only in published games. `first-minutes.md` has the onboarding funnel |
| Paid random items (eggs, crates, spins, luck boosts, also for currency bought with Robux) | `PolicyService:GetPolicyInfoForPlayerAsync` on the server: a direct purchase instead when `ArePaidRandomItemsRestricted`, trading of paid items only when `IsPaidItemTradingAllowed` | The same shop for everyone | Show the odds of every outcome as numbers, adding up to 100 %, before each purchase |
| Data | See `data.md` | `SetAsync` on every change | |
| Generated text | `TextService:FilterStringAsync` on the server for text players see that a person or a model wrote, then `GetNonChatStringForBroadcastAsync` for text everyone sees or `GetNonChatStringForUserAsync` for one viewer (`ui/text-filtering`) | Showing unfiltered text | On an error show nothing. One submission per player per minute; filter saved text again on join. Applies to NPC dialogue generated by a model too |

## Beta, announced or dated

Announced is not available. Check the status again on the day, tell the user which row applies, and
never plan a release on a Studio beta: published games cannot use it.

| Feature | State on 1 January 2027 | Until then |
|---|---|---|
| 2D: `Camera.ProjectionType = Orthographic`, AnimatedImage, 2D particles, `UIBlur` | Studio beta; Roblox expects release in early 2027 | For a game that ships now: physics on a plane with `PlaneConstraint` and `AlignOrientation` (`physics/2d-physics`), pixel art with `ResamplerMode.Pixelated`, a perspective camera far away with a small `FieldOfView` |
| Play in the browser (Web Play) | Creators only, for their own games in Chrome, since 29 October 2026; WebGPU since 19 November | Test there, but promise no browser link to players. No date is given |
| Ads while a game loads (pre-roll) | Rolling out on phones since 15 December 2026; from 15 February 2027 also in games that need changes for it | Use `Player.Presence` |
| Teleports in Studio | Available since 5 November 2026 in Test and Team Test, `TeleportAsync` only | In Test, `JobId` and `PrivateServerId` are empty |
| Saves deleted on request by key template | Beta, usable | Register the template, see below |
| Branch and merge for places, offline solo play | Announced for 2027 | Leave them out of the plan |

## Settings menu

The template has it: `Settings.luau` (fields, defaults, limits), `SettingsMenu.luau` (the rows),
`Preferences.luau` (what effects ask) and `Mixer.luau` (three faders of the Audio API). The fields
are `volumeMaster`, `volumeMusic`, `volumeEffects`, `shake`, `flashes`, `hitStop`, `reducedMotion`
and `textSize`.

- An effect asks `Preferences.canShake()` or reads `Preferences.get().flashes` each time it plays.
  Shake and large camera movement stay off while Reduce Motion is on, whatever the switch says.
- Every sound goes through a `Wire` into `Mixer.music` or `Mixer.effects`, or its volume control
  does nothing.
- `textSize` covers the template's menu only. Roblox's own `PreferredTextSize` is added to it, and
  new interface text has to follow both.
- The menu is plain on purpose. Move its colors into a `StyleSheet` with the game's first real UI.

## Before the first publish (the user's steps)

- Choose the audience "Playtest" first: only editors and invited testers can join. "Public" comes
  after the tests.
- Fill in the whole Content Ratings Questionnaire; a game without content ratings cannot be played
  normally by anyone. Answering only its first question limits the game to age-checked players of
  16 and over. Retake it when the content changes.
- Register the data-store deletion for players who ask to be forgotten: the template
  `User_{UserId}` for the store `PlayerData` (see `data.md`).
- No links out of the game; in-game external links are gone.
