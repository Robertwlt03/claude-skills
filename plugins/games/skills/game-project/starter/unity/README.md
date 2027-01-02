# Unity starter

Collect five coins before the time runs out. It is this small on purpose: replace the rules and keep
the borders between the parts.

Written for Unity 6000.7 with the Input System and the Test Framework. It has not been compiled or
run yet, because no Unity was installed where it was written. The first run of the check is its
first test.

1. Create the project with Unity's own tool, then copy `Assets/Game` and `.gitignore` into it. Merge
   the ignore file if there already is one.
2. Open the project once, so that Unity writes the `.meta` files. Commit them together with the
   files they belong to.
3. Choose the menu Tools, Game, Create start scene. It never replaces an existing scene.
4. Press Play twice in a row. WASD, arrow keys or the left stick move, R or Start restarts.

| Folder | Holds | May use |
|---|---|---|
| `Core` | rules, random numbers | plain C#, nothing from Unity |
| `Runtime` | input by name, save file, picture, smoke run | Unity and `Core` |
| `Editor` | the menu command that builds the scene | everything, never in a build |
| `Tests` | Edit Mode for rules and saves, Play Mode for a real key | everything |
