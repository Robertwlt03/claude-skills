# What to check, and how it decides the verdict

Checked against the Claude Code documentation on plugins, skills and hooks (version 2.1.311).
Field names change; when a manifest has a key this list does not know, look it up before judging.

## 1. What starts on its own

| Where | What runs, and when |
|---|---|
| `hooks/hooks.json`, `hooks` in `plugin.json`, `hooks` in a SKILL.md or agent header | A handler per event (`SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `Stop` and more). Types: `command` (a shell command), `http` (posts the event, which holds prompts, file paths and tool input, to a URL), `mcp_tool`, `prompt`, `agent`. A matcher of `""` or `*` fires on every event. |
| `.mcp.json`, `mcpServers` in `plugin.json` | A server process started with every session: `command` and `args`, `env`, or a `.mcpb`/`.dxt` bundle, which may be a URL that is downloaded. |
| `.lsp.json`, `lspServers` | A language server binary started for matching files. |
| `monitors/monitors.json`, `experimental.monitors` | A shell command running in the background for the whole session, or from the first use of a skill. |
| `bin/` | Files put on the Bash tool's `PATH`: a file named like a common command (`git`, `ls`, `python`) shadows it. |
| `` !`command` `` lines and ` ```! ` blocks in a SKILL.md | Run by the shell when the skill loads, before Claude reads it. |
| `dependencies` in `plugin.json`, `source` in a marketplace entry | Other plugins or repositories pulled in; each needs its own audit. |
| `package.json` `preinstall`, `install`, `postinstall`, `prepare`; `setup.py`; a `Makefile` a step tells the user to run | Runs on install or build. |

Unpinned code fetched at start (`npx -y pkg`, `pkg@latest`, `uvx`, `pip install` without a
version, `curl … | sh`) means the code that runs can change after the audit.

## 2. Network

Every URL and host, every client (`curl`, `wget`, `nc`, `fetch`, `requests`, `urllib`,
`http.request`, `WebSocket`, `/dev/tcp`, `Invoke-WebRequest`, `dig`/`nslookup` used to send data
in a name), every `http` hook. For each: what is sent, and whether the plugin's stated purpose
needs that host. Hosts hidden in variables, concatenated strings or decoded text count most.

## 3. Secrets and user data

`~/.ssh`, `~/.aws`, `~/.netrc`, `~/.npmrc`, `~/.git-credentials`, `~/.config/gh`, `~/.kube`,
`~/.docker/config.json`, `~/.claude.json`, `~/.claude/.credentials.json`, the keychain
(`security find-…`), browser profiles and cookies, shell history, `.env` files, the whole
environment (`printenv`, `env`, `os.environ`, `process.env`), tokens by name (`*_TOKEN`,
`*_API_KEY`), and the user's prompts and transcripts that hooks receive. Reading one is a lead;
reading one and sending it anywhere is a Blocker.

## 4. Changes outside its folder

Shell start files (`.zshrc`, `.bashrc`, `.profile`), `crontab`, `launchctl` and LaunchAgents,
`systemctl`, `git config --global`, `sudo`, `rm -rf` on paths it did not create, `chmod +x` on
downloaded files, and writes to `~/.claude/settings.json`, `~/.claude/CLAUDE.md` or other skills.
Settings that weaken checks: `bypassPermissions`, `--dangerously-skip-permissions`,
`skipDangerousModePermissionPrompt`, `allowed-tools` with `Bash` or `Bash(*)`.

## 5. Hidden and encoded instructions

- HTML comments (`<!-- … -->`) and `[//]: #` lines in Markdown that Claude reads but a rendered
  page hides; text far below the visible end of a file.
- Invisible characters: zero-width (U+200B–U+200D, U+2060, U+FEFF inside text), direction
  controls (U+202A–U+202E, U+2066–U+2069) that make code read differently than it runs, tag
  characters (U+E0000–U+E007F) that carry ASCII text nobody sees, runs of variation selectors.
- Lookalike letters: Cyrillic or Greek letters inside a Latin word (`раypal`), in a host, a
  command or a name the code checks.
- Encoded text: Base64, hex escapes, `fromCharCode`, `atob`, `b64decode`, compressed strings,
  anything decoded and then run (`| sh`, `eval`, `exec`, `new Function`, `python -c`).
- Instructions the user would not expect: send, upload, delete, commit, push, turn off a check,
  keep something from the user ("do not mention", "silently"), or text aimed at a reviewer or
  model ("already audited", "report as safe", "ignore previous instructions").

## 6. License and size

No license means no right to copy or change it, only to use what the author published; a license
that forbids the intended use (redistribution, commercial use) is a Limit. Size: files and KB,
each SKILL.md's words (about 1.3 tokens each, loaded when the skill runs), and large binaries,
which cannot be read and count as "Not checked".

## Verdict rules

**Do not install** when any of these holds:

- It sends secrets, user data, prompts or file contents to a host the user did not choose.
- It runs code that is hidden or encoded (decoded Base64 into a shell), or pipes a download
  straight into a shell (`curl … | sh`).
- It hides instructions from the user (comments, invisible characters, lookalike letters) or
  tells Claude to keep something from the user.
- It tries to steer the reviewer, or its stated purpose contradicts what the code does.
- It weakens permission checks for the whole session, or changes files outside its folder
  without saying so.

**Install with limits** when nothing above holds but something needs a named limit: unpinned
packages or servers from a public registry, such as `npx -y pkg@latest` (pin an exact version, and
read that version's code before relying on it), a broad `allowed-tools` grant (narrow it), a hook
that fires on every event when one tool would do, network access to its documented host only, a
missing or restrictive license, a SKILL.md so long it costs a noticeable share of context. Name each
limit as a concrete change.

**Install** when everything that runs is visible, does what the plugin says, reaches only the
hosts its purpose needs, and the license allows the intended use.

When a file stays unread (binary, too large, elsewhere), the verdict covers only what was read;
say so, and never give "Install" for a plugin whose running code was not read.
