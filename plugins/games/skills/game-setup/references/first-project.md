# Proving the engine with a first project

"Installed" is not "works". Only a log without errors **and** with a line from the very end proves
it.

## Godot: made and started by the script

```text
node "<skill>/scripts/first-project.mjs" godot <new folder>
```

It writes four small files (a scene, a script, a picture, the settings), imports them, starts the
game without a window and reads the log. Three things must hold: no error, the picture was really
imported, and the game printed its line. Godot is known to end with code 0 although a script is
broken, and since 4.5 the import says nothing about a broken script; that is why the game is started
too. The folder may already hold the Git rules. An existing project is refused, because another
Godot version would convert it.

Afterwards the person opens the folder in Godot and presses F5: a dark tile with a green arrow
turns. That shows graphics card and window, which the check without a window cannot. The project
uses the renderer that runs on weak PCs and in the browser.

`FAIL` with "never started": read `.godot/first-project.log`. Without Godot the result is `NOT RUN`.

## Unity and Unreal: read only

Creating a project there needs an account, a license and minutes of waiting, so the person creates
it in the Hub or launcher and builds it once. Note the time before. Then the script reads the log
and looks at one file that this run had to write:

```text
node "<skill>/scripts/first-project.mjs" read unity "<log>" --built "<file>" --started "<time>"
node "<skill>/scripts/first-project.mjs" read unreal "<log>" --built "<file>" --started "<time>"
```

The time looks like `2027-01-15 14:30`.

| Engine | Log on Windows |
|---|---|
| Unity | `%LOCALAPPDATA%\Unity\Editor\Editor.log`, replaced at the next start |
| Unreal | `<project>\Saved\Logs\<project>.log` |

Give the script the full path; it does not fill in `%LOCALAPPDATA%`.

**Why a file?** No list of words knows every failure, and the engine can report success after one.
Good files: for a Unity build `<Game>_Data\globalgamemanagers`, for a packaged Unreal game its
`.pak` or `.utoc` (from general knowledge, not tried). Not the `.exe` of a Unity game: it may be a
copy that keeps an old date. If only the editor was opened, take a file in `Library` or `Saved` that
is written at the start. Know the exit code too? Add `--code <n>`: not 0 is a failure, 0 proves
nothing.

- **PASS:** no known error, the line of the end, and the file is there, not empty and from this run.
  Notes are lines that sound bad; look them up and name them, they decide nothing.
- **NOT RUN:** the line of the end is missing, or no file was named. Not a pass.
- **FAIL:** a known error, each once, or the file is missing, empty or older than the run.
  Errors beat every line of success, for example "Exiting batchmode successfully now!" after a
  failed build. A known harmless one: look it up, tell the person, then `--allow "<its text>"`.
  Never allow a line only to get a pass.
- A log older than a day is named: is it the run you mean?

Each pattern was tested against lines written by hand in the engine's form, not against logs of a
real Unity 6.7 or Unreal 5.9. If a real log is judged wrongly, believe the log.

`read godot <log> --ready "<text>"` works for any game that prints a line of its own once it runs.
That line is then the second proof, and no file is needed.
