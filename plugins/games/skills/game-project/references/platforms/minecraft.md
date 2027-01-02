# Minecraft: data packs, mods, plugins, add-ons

State: Java Edition 26.4.1 (17 December 2026). Four larger versions came out in 2026, so code from
memory is almost certainly outdated. Commands are from the documentation, not yet run on Windows;
there, call `.\gradlew.bat`.

## Say this before building

- **A Java mod or plugin may not be sold.** The [EULA](https://www.minecraft.net/en-us/eula) lets
  authors own what they made from scratch, but not sell it or try to make money from it, and counts
  plugins as mods. Is the goal a sale? Advise an own game, or Bedrock's Marketplace for approved
  partners.
- What remains is a share of advertising. Modrinth passes 75 % to all its authors together.
- **Modrinth does not list projects made entirely or almost entirely by a language model** (rule
  in force since 13 August 2026). Ideas, prompting and testing do not count as the human part. AI
  pictures are banned on the whole project page, icon included. A large AI share must be labeled.
  For a listing, settle now what the person writes, and keep an "AI use" note.
- Other sites have their own AI rules: open them before publishing.
- "Minecraft" may stand only in a secondary title, and the page needs the "not an official
  product" notice ([guidelines](https://www.minecraft.net/en-us/usage-guidelines)).
- No code, art or names of another mod without a license that allows it.

## Smallest kind that can do it

| Wanted | Take | Players install |
|---|---|---|
| Recipes, loot, rules, small mechanics | Data pack: no Java, no build | nothing |
| Rules for one server | Plugin | nothing |
| New blocks, machines, screens | Mod: Fabric **or** NeoForge | mod and loader |
| Phones and consoles | Bedrock add-on: JSON and JavaScript | the add-on |

Judgment: NeoForge for large content mods, Fabric for small ones and the client. An existing
project decides otherwise.

## Version first

1. Fix game, loader, build plugin and Java version, and write them down. Since 26.1 that means Java
   25 and readable original names; Fabric no longer supports its own names (Yarn). Its build plugin
   is `net.fabricmc.fabric-loom`, `modImplementation` became `implementation`, `remapJar` became
   `jar`. Nothing built for 1.21.11 or older runs without at least a rebuild.
2. Look up every game class in the sources of **this** version before you use it.
3. Is your example older? Read the migration primers at `github.com/neoforged/.github`, folder
   `primers`, from its version up to yours. They help with Fabric too.
4. Porting: build files first, until it builds; then names; then behavior. Separate commits.

## Gentlest way in

Data file → official interface → event → access to a private field → mixin. Each mixin carries a
comment why nothing gentler worked. Set `defaultRequire` to 1, so a missed target crashes instead
of doing nothing; a mixin whose target moved still compiles. Never silence a crash with a lower
`require` or a catch-all.

## Rules that save days

- A block exists once in the program. Values per position belong in a block entity; keep block
  states few, since every combination becomes a real one.
- One method makes all changes: it marks for saving, updates and tells the clients. Test: place,
  change, leave and reload the world, break it.
- Check everything first, change afterwards, take the cost last.
- Never edit generated data files; change the generator.
- Each packet from a player is a request: check distance, loaded chunk, rights and rate on the
  server.
- Large rule sets go into classes without Minecraft imports.
- One server tick is 50 ms for everything together. In data packs select entities once, always with
  `type=`, and use `/schedule` rather than a search every tick.

## Proof

| | Fabric | NeoForge |
|---|---|---|
| Server tests (Fabric: unit tests too) | `gradlew build` | `gradlew runGameTestServer` |
| Real client, pictures | `gradlew runClientGameTest` | none documented |
| Dedicated server | `gradlew runServer` | `gradlew runServer` |

- `build` runs **no client tests**. It says nothing about screens or models.
- NeoForge's exit code is the number of failed *required* tests. Optional ones fail silently, and
  no tests at all give 0: count them.
- **Start a dedicated server and join it before every release.** Singleplayer has a server inside
  the client and hides classes that only the client has, and static fields shared by both sides.
- The first start stops until `eula=true` stands in `eula.txt`. The person agrees to that, not you.
- Delete old reports first and read the report file, not the console. Use a fresh test world. Check
  that the simulated player is neither in creative mode nor invulnerable.
- Plant the fault once and see the test fail.
- Start once without each optional mod, and once from the finished jar instead of the project.

## Bedrock add-ons

- The namespace (creator plus pack, never `minecraft:`) cannot be corrected later without losing
  players' things. Settle it before the first release. Never drop an old entity type in an update.
- Microsoft's guide for add-ons that share a world: 25 MB unpacked, 2,500 files (another page says
  3,500); at most 10,000 block permutations; no experimental features, no changed interface files,
  one behavior and one resource pack that name each other.
- In an existing world replace only air, explain first, offer undo.
- A pack with a mistake in its files can load and be ignored. Read the content log; validate with
  Microsoft's Creator Tools.

## Limits for you

Never ask for or use an upload token, never add a jar of unknown origin: in 2023 malware spread
through mod files and stolen tokens. Never publish. Only the person can judge whether it looks
right in the game and is fun.
