# What the PC is enough for

`doctor.mjs --for <work>` applies this table. It is read from the PC, not from what the person
remembers or what stands on the box.

## The table

Gigabytes: least / comfortable. **Starting values from judgment**, not measurements. Only two
figures have a maker behind them: Epic recommends 32 GB memory and 8 GB graphics memory for Unreal,
and Unity names 8 GB memory as the least for Unity 6.7 and more for larger projects.

| Work | Memory | Graphics memory | Free disk |
|---|---|---|---|
| Browser games | 8 / 16 | any | 20 / 100 |
| Godot | 8 / 16 | any / 4 | 20 / 100 |
| Unity, 3D | 16 / 32 | 4 / 8 | 100 / 250 |
| Unreal | 32 / 64 | 8 / 12 | 250 / 500, SSD |
| Blender with rendering | 16 / 32 | 4 / 8 | 20 / 100 |

- Two things at once add up: the Unreal editor, a compiler and a local picture model do not share
  12 GB of graphics memory. Close the editor before a render.
- Below "least" is no ban. Say what will hurt (long waits, crashes when memory runs out, small
  textures) and offer the smaller way: 2D instead of 3D, Godot instead of Unreal, ready-made assets
  instead of local picture models, rendering overnight in pieces.
- A strong PC proves nothing about the players' PCs. Write the card of this PC next to every frame
  rate that is measured here.

## Reading it right

- **Graphics memory.** `Win32_VideoController.AdapterRAM` is a 32-bit number, so a 16 GB card shows
  about 4 GB. Agents and guides read exactly this field. Right are `nvidia-smi` or the driver's
  64-bit value in the registry, which `first-step.ps1` takes.
- **Two graphics chips.** Many processors bring a small one. The large one counts, but a program
  may start on the small one: if Blender or a game is strangely slow, look there first.
- **Old cards in the registry.** The driver list keeps cards that were taken out. The script only
  takes sizes of cards Windows reports now.
- **Memory.** Windows subtracts what the graphics chip borrows. The script adds up the memory
  modules; a virtual machine may not show any.
- **Disk.** The system drive counts, usually C:, because engines go there unless the person chooses
  otherwise. If engine and game go to another drive, ask which, and add `--drive D:`: then that one
  needs the space of the table, and C: keeps at least 20 GB (judgment). External drives are refused,
  although Windows calls most of them fixed ones. The line `judged:` names the drive.
- **Apple computers** share one memory between processor and graphics. The script then judges the
  memory only.

## Local picture and mesh models

Not part of this setup. Before anyone downloads gigabytes, three questions: does the model fit in
the graphics memory, does its license allow a game that is sold, and does the license apply in the
person's country? The license of Hunyuan3D 2.1, for example, excludes the European Union.

## machine.json

Output of `doctor.mjs --json`. Other tools may read it to pick a way that fits this PC.

```json
{
  "format": "machine/1",
  "checkedOn": "2027-01-15",
  "system": "windows",
  "systemVersion": "Microsoft Windows 11 Pro build 26200",
  "cpu": { "name": "AMD Ryzen 7", "cores": 8, "threads": 16 },
  "ramGB": 32,
  "gpus": [{ "name": "NVIDIA GeForce RTX 4070", "vramGB": 12 }],
  "drives": [{ "name": "C:", "system": true, "bus": "NVMe", "media": "SSD", "fileSystem": "NTFS",
    "sizeGB": 1862, "freeGB": 610 }],
  "disks": ["SSD NVMe"],
  "longPaths": true,
  "examinedFor": ["godot"],
  "programs": { "git": { "version": "2.56.1" } },
  "check": { "verdict": "PASS", "passed": 7, "total": 7, "failures": [], "notRun": [] }
}
```

- An empty or missing value means "could not be read", not zero.
- It is a snapshot. Free disk and versions are only worth something on the day of the check; run it
  again instead of trusting an old file.
- It holds no names, paths or serial numbers, and it still belongs to the person: do not commit it
  to a public repository without asking.
