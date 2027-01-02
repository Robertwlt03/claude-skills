// Which engine version a game project was made with, and whether that one is installed.
// Only reads. Part of doctor.mjs; start it with: node doctor.mjs --project <folder>
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** Compares "5.3.1" with "5.3"; missing parts count as 0. */
export function compareVersions(one, other) {
  const [a, b] = [one, other].map((text) => text.split('.').map((part) => parseInt(part, 10) || 0));
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference) return Math.sign(difference);
  }
  return 0;
}

const text = (file) => {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return '';
  }
};

function unrealVersion(file) {
  try {
    const { EngineAssociation: version } = JSON.parse(text(file).replace(/^\uFEFF/, ''));
    return /^\d+\.\d+$/.test(version) ? version : null; // self-built engines leave an id here
  } catch {
    return null;
  }
}

/** `{ work, version }` of the project in this folder; `version` is null if it cannot be read. */
export function readProject(folder) {
  const godot = path.join(folder, 'project.godot');
  if (existsSync(godot)) {
    const features = text(godot).match(/^config\/features=PackedStringArray\((.*)\)/m)?.[1] ?? '';
    return { work: 'godot', version: features.match(/"(\d+\.\d+)"/)?.[1] ?? null };
  }
  const unity = path.join(folder, 'ProjectSettings');
  if (existsSync(unity)) {
    const version = text(path.join(unity, 'ProjectVersion.txt'))
      .match(/^m_EditorVersion: (\d+\.\d+\.\d+)/m)?.[1];
    return { work: 'unity', version: version ?? null };
  }
  const names = existsSync(folder) ? readdirSync(folder) : [];
  const unreal = names.find((name) => name.endsWith('.uproject'));
  if (unreal) return { work: 'unreal', version: unrealVersion(path.join(folder, unreal)) };
  throw new Error(`no Godot, Unity or Unreal project at the top of ${folder}`);
}

const short = (version) => version.split('.').slice(0, 2).join('.');

/** Compares the project with the installed versions of its engine. */
export function judgeProject({ work, version }, installed) {
  if (!version) {
    return { level: 'unknown', text: `the project does not say which ${work} version made it` };
  }
  if (installed.length === 0) {
    return { level: 'fail', text: `the project needs ${work} ${version}, none was found` };
  }
  const same = installed.filter((each) => short(each) === short(version));
  if (same.some((each) => compareVersions(each, version) === 0 || version === short(version))) {
    return { level: 'ok' };
  }
  const found = installed.join(', ');
  if (same.length > 0) {
    return {
      level: 'note',
      text: `the project was made with ${work} ${version}, installed is ${found}: close, but `
        + 'install the exact one before a release',
    };
  }
  const isNewer = installed.some((each) => compareVersions(each, version) > 0);
  const danger = isNewer ? 'opening it there converts it, and there is no way back without a copy'
    : 'an older engine cannot open it safely';
  return {
    level: 'fail',
    text: `wrong version  the project was made with ${work} ${version}, installed is ${found}: `
      + danger,
  };
}
