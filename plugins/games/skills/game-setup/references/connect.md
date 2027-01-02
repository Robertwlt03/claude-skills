# Connecting the agent and the editor

Read on 1 January 2027 on the makers' pages, **not yet run on Windows**. Ports are presets and can
be changed in the editor, so read the real one there.

## First: is a connection needed?

Files and commands come first. They need no add-on, and a script can be read and run again. A
connection to the open editor helps when the agent must see or change what only the editor knows.

| Engine | Without a connection | With the open editor | Port |
|---|---|---|---|
| Browser | everything | not needed | the dev server's, Vite: 5173 |
| Godot | everything, with `--headless` | language server, built in | 6005, debugger 6006 |
| Unity | build and test, Unity CLI | `unity command`, same CLI | see `unity status` |
| Unreal | C++, build, tests | Unreal MCP, built in, experimental | 8000 |
| Blender | Python scripts with `--background` | add-on of Blender Lab | 9876 |

## The yes before any add-on

Say this before something is installed or switched on, then wait:

- name, maker, license, where it comes from, and what it may do: **an editor connection can run code
  with all rights of this account**;
- whether it sends usage data, and how that is switched off;
- how it is removed again.

Take the maker's own connection where there is one. One connection per engine. Register it for this
project only (`claude mcp add` without `--scope user`). Never make it reachable from the network,
and open no port in the firewall for it: the editor and the agent are on the same PC.

## Per engine

- **Godot:** the language server runs while the editor has the project open. Set the port under
  Editor Settings, Network, Language Server. Godot itself has no MCP server. The community add-on
  `godot-ai` (MIT, ports 8642 and 9500 in new installations) sends usage data until the person
  switches it off; offer it only for work that really needs the open editor.
- **Unity:** `unity pipeline install` adds a package to the project, so commit first. Unity 6.0 or
  later. `unity status` shows port, project and version. Its old server inside the AI Assistant
  package is deprecated. Unity's terms allow agents through the Unity CLI or an interface Unity
  names; so do not install another connection without showing the person that passage.
- **Unreal 5.9:** the server starts with the editor. The tools come from the plugin **All Toolsets**
  (Edit, Plugins; restart). Editor Preferences, Agentic Workflows, Model Context Protocol, Generate
  Client Config writes `.mcp.json`; start `claude` in that folder, after the editor. It has no
  sign-in, so any program on this PC can use it.
- **Blender:** the official add-on and a well-known community one use the same port. Only one of
  them may be switched on. It has no sign-in either.
- **Roblox Studio:** built in, and it uses no port, so the check below says nothing about it. Its
  own list of MCP servers shows a green light with the number of connected programs.

## Prove it

Editor open, project open, then

```text
node "<skill>/scripts/doctor.mjs" --port 6005
```

An answer only shows that **some** program listens. The proof is one harmless question whose answer
only the open project knows: the name of the open scene, or the number of objects in it. Compare it
with what the person sees on the screen. Only then let the agent change something, and the first
change is one object that the person can undo.

## No answer?

One step at a time, and check after each:

1. Is the editor open, with this project, past the loading bar?
2. Is the plugin on, and was the editor restarted after that?
3. Is the number in the editor's settings the one that was asked?
4. Does another program hold the port? `Get-NetTCPConnection -LocalPort 8000` shows its process
   number. Do not end that program; give the editor another port.
5. Port answers, the agent has no tools: `claude mcp list` shows the state. "Pending approval" means
   start `claude` in the project folder and agree. Start a new session after every change.
6. Unreal with no tools: All Toolsets is off.
7. A second editor is open: it took the port first. Close one.
8. Claude runs in WSL and the editor on Windows: for WSL, `127.0.0.1` may be another computer. Start
   Claude on Windows.

Still nothing after two rounds: work with files and commands, and say that the connection is open.
