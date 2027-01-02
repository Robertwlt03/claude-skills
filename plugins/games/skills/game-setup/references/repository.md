# The folder of a game

`new-repo.mjs` writes the rules and proves them. This page says why they look like that, what it
does not decide, and what to do with a repository that already exists.

## Order

1. Short folder outside OneDrive, Dropbox and the desktop, such as `D:\g\name`.
2. `new-repo.mjs <engine> <folder>`. An engine may have created its project there before, as long as
   nothing is committed or staged. If it wrote a `.gitignore` or `.gitattributes` (Godot offers
   that), the script stops: read them, then run it with `--force`. Files with the person's own rules
   are not replaced without a yes; carry their rules over by hand.
3. First commit: only the two rule files. The person decides who commits; give them the commands.
4. Create or add the project, look at `git status`, then assets.

LFS rules only work for files added **after** them. Later moves rewrite the history of everyone who
has a copy.

## What the rules take care of

- **Git LFS missing is silent.** Without the filter, `git add` stores the whole file, prints nothing
  and ends with 0. The script checks the filter, not only the program.
- **`Wall.FBX` is not `*.fbx`.** Git on Windows ignores the case, a Linux build server does not: it
  would then deliver a text pointer instead of the model. The patterns take both.
- **Ignore rules start with a slash.** Plain `Build/` also swallows `Assets/Build/` with the code in
  it. That is why the project must lie at the top of the repository.
- **One line ending everywhere,** so a Windows PC and a Mac do not rewrite each other's files.

| Engine | Must be committed, often forgotten | Stays out |
|---|---|---|
| Browser | lock file | `node_modules/`, `dist/` |
| Godot | `*.import`, `*.uid`, `export_presets.cfg` | `.godot/`, `*.translation` |
| Unity | every `.meta`, `Packages/`, `ProjectSettings/` | `Library/`, `Temp/`, `UserSettings/` |
| Unreal | `Config/`, `Content/`, `Source/`, `.uproject` | `Binaries/`, `Intermediate/`, `Saved/` |

- **Godot's** `.godot/` also holds the export passwords.
- **Unreal plugins:** a bought plugin without source needs its `Binaries` folder. GitHub's template
  for Unreal leaves out these folders and every `.dll` and `.lib`, so such a project opens only on
  the PC it was made on. Here they stay in; add your own plugins' `Binaries` to the ignore file.
- **Godot before 4.1** wrote export passwords into `export_presets.cfg`. Look into it once before
  committing an older project.
- **Browser:** GitHub Pages does not deliver LFS files. So pictures and sounds of the game are
  normal files, and only source art (`.psd`, `.blend`) goes to LFS.
- **Keys** (`.env`, `*.keystore`, `*.p8`, `*.pfx`, SteamCMD's `config.vdf`) are ignored. Their
  backup belongs in a password manager: an Android signing key that is lost cannot be copied back
  from the repository.

## Large files on GitHub

Read on 1 January 2027: accounts on GitHub Free and Pro have 10 GiB of LFS storage and 10 GiB of LFS
downloads a month, and a file may have 2 GB. **Every version counts in full:** a 500 MB file with
one changed byte uses 1 GB. Over the storage limit without a payment method, pushes are blocked;
over the download limit, LFS is switched off until the next month. Downloads by a build server count
too, so let it keep the files between runs.

A repository that grows by gigabytes a week belongs somewhere else, for example in Unity Version
Control, Diversion or Perforce. Look up today's prices, and ask before moving.

A build server needs LFS switched on. For GitHub's checkout step that is `lfs: true`; without it the
build is green and the textures are pointers.

## A repository that already has commits

The script refuses, on purpose. Look first:

```text
git lfs ls-files
git count-objects -vH
git check-attr filter -- <one real asset>
```

- Small repository: add the missing ignore rules by hand, take generated folders out with
  `git rm -r --cached <folder>` (the files stay on the disk), and leave the history alone.
- Big files in the history: `git lfs migrate` rewrites it, and every copy must be cloned again.
  Needs a full backup and a clear yes.

## A backup is something else

The repository does not hold source art that was never added, keys, or save files. Three copies: the
PC, an external disk, one place outside the home. On Windows `robocopy D:\art E:\backup\art /E /XO`
only adds; `/MIR` also deletes in the copy. Fetch one file back as a test.
