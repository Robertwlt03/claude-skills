// Judges the drive of Windows and the drive the engine and the game go to. Part of doctor.mjs.
// External drives never count: they are slow, and the game is gone when somebody unplugs them.

// Free gigabytes the system drive keeps when the engine goes elsewhere. Judgment: updates, the
// swap file and the caches of the engines stay there.
const SYSTEM_RESERVE = [20, 50];
const EXTERNAL = /^(USB|SD|1394)$/i;

export function judgeSize(what, value, [least, comfortable], kind) {
  if (least > 0 && value == null) return { level: 'unknown', text: `${what} could not be read` };
  if (value < least * 0.95) {
    return {
      level: 'fail', text: `too small  ${what} ${value} GB, ${kind} wants ${least} GB or more`,
    };
  }
  if (value != null && value < comfortable * 0.95) {
    return {
      level: 'note',
      text: `${what} ${value} GB is enough for a start, ${kind} likes ${comfortable} GB`,
    };
  }
  return { level: 'ok' };
}

const sameName = (one, other) => one.toUpperCase() === other.toUpperCase();

/** `{ system, target }`; older saved files do not mark the system drive, there it is C:. */
export function pickDrives(drives, named = null) {
  const system = drives.find((drive) => drive.system) ?? drives.find(({ name }) => name === 'C:')
    ?? (drives.length === 1 ? drives[0] : null);
  const target = named ? drives.find(({ name }) => sameName(name, named)) ?? null : system;
  return { system, target };
}

/** One line that says which drive the verdict is about. */
export function judgedDrives(drives, named) {
  const { system, target } = pickDrives(drives, named);
  if (!system && !target) return 'judged: no drive, the system drive could not be read';
  if (system === target) return `judged: drive ${system.name} for the system, engine and game`;
  return `judged: drive ${named} for engine and game, ${system?.name ?? 'no drive'} for the system`;
}

/** Why the named drive is no place for an engine, or null. */
function wrongPlace(system, target, named) {
  if (!target) return { level: 'fail', text: `no drive ${named} was found inside this computer` };
  if (target === system) return null;
  if (EXTERNAL.test(target.bus)) {
    return {
      level: 'fail', text: `wrong drive  ${named} is external (${target.bus}): name one inside`,
    };
  }
  return target.bus ? null
    : { level: 'unknown', text: `whether ${named} is an external drive could not be read` };
}

/** Another drive inside the computer that would be large enough, as a hint. */
function otherDrive(drives, target, least) {
  const better = drives.find((drive) => drive !== target && drive.bus && drive.freeGB >= least
    && !EXTERNAL.test(drive.bus));
  return better ? `. ${better.name} has ${better.freeGB} GB: if the engine and the game go there, `
    + `check again with --drive ${better.name}` : '';
}

/** Is the disk below the target an SSD? Older saved files only have a list of all disks. */
function judgeSpeed(target, disks, kind) {
  const inside = disks.filter((each) => !EXTERNAL.test(each.split(' ').at(-1)));
  const known = target.bus ? [`${target.media} ${target.bus}`] : inside;
  if (known.length === 0) return { level: 'unknown', text: 'the kind of disk could not be read' };
  if (known.every((each) => /^SSD|NVMe$/.test(each))) return { level: 'ok' };
  if (known.every((each) => each.startsWith('HDD'))) {
    return { level: 'fail', text: `too slow  ${target.name} is no SSD, ${kind} needs one` };
  }
  return { level: 'unknown', text: `whether ${target.name} is an SSD could not be read` };
}

/** Free space and speed where the work needs them. */
export function judgeDrives({ drives, disks }, { disk, ssd }, kind, named = null) {
  const { system, target } = pickDrives(drives, named);
  if (!named && !system) {
    return [{ level: 'unknown', text: 'free disk space of the system drive could not be read' }];
  }
  const wrong = named && wrongPlace(system, target, named);
  const space = ({ name, freeGB }, sizes, reason) => (
    judgeSize(`free disk space on ${name}`, freeGB, sizes, reason));
  const judged = [];
  if (system && system !== target) judged.push(space(system, SYSTEM_RESERVE, 'Windows'));
  if (wrong) return [...judged, wrong];
  const room = space(target, disk, kind);
  if (room.level === 'fail') room.text += otherDrive(drives, target, disk[0]);
  return [...judged, room, ...(ssd ? [judgeSpeed(target, disks, kind)] : [])];
}
