// Turns a folder into a Git repository with the ignore and large-file rules of one engine, before
// the first commit, and asks Git itself whether the rules work. It never commits or uploads.
//
//   node new-repo.mjs <browser|godot|unity|unreal|plain> <folder> [--force]
//
// --force  replaces a .gitignore and a .gitattributes that are already there
// Exit codes: 0 the rules are in place and work, 1 a rule does not work or Git LFS is not set up,
//             2 nothing was done.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { findProgram, startedDirectly } from './doctor.mjs';

const SOURCE_ART = ['psd', 'psb', 'kra', 'xcf', 'aseprite', 'blend', 'spp', 'zbr'];
const MEDIA = ['png', 'jpg', 'jpeg', 'tga', 'tif', 'tiff', 'exr', 'hdr', 'fbx', 'glb', 'bin',
  'wav', 'ogg', 'mp3', 'flac', 'mp4', 'mov', 'webm', 'dll', 'so', 'dylib', 'lib', 'a'];
const PLAIN_BINARIES = ['ico', 'icns', 'gif', 'webp', 'ttf', 'otf', 'woff', 'woff2', 'pdf', 'zip'];

// Folders are tied to the top with a leading slash. Without it "Build/" or "Temp/" would also
// swallow a code or asset folder of that name further down, without a word.
const ENGINES = {
  plain: {
    marker: null, lfs: [...SOURCE_ART, ...MEDIA], ignore: ['/build/'], ignored: [], kept: [],
  },
  browser: {
    marker: /^package\.json$/,
    lfs: SOURCE_ART,
    lfsNote: 'GitHub Pages does not deliver LFS files, so only source art goes there.',
    ignore: ['node_modules/', '/dist/', '/.vite/', '/test-results/', '/playwright-report/'],
    ignored: ['node_modules/x/index.js', 'dist/index.html'],
    kept: ['package-lock.json', 'src/dist/level.ts', 'public/hero.png'],
  },
  godot: {
    marker: /^project\.godot$/,
    lfs: [...SOURCE_ART, ...MEDIA, 'res', 'scn'],
    ignore: ['/.godot/', '*.translation', '/build/'],
    ignored: ['.godot/imported/hero.ctex', '.godot/export_credentials.cfg', 'build/game.exe'],
    kept: ['art/hero.png.import', 'src/player.gd.uid', 'export_presets.cfg', 'levels/build/a.tscn'],
  },
  unity: {
    marker: /^ProjectSettings$/,
    lfs: [...SOURCE_ART, ...MEDIA, 'cubemap', 'unitypackage'],
    extraLfs: ['LightingData.asset'],
    ignore: ['/[Ll]ibrary/', '/[Tt]emp/', '/[Oo]bj/', '/[Ll]ogs/', '/[Uu]ser[Ss]ettings/',
      '/[Bb]uild/', '/[Bb]uilds/', '/[Mm]emory[Cc]aptures/', '/[Rr]ecordings/', '/*.csproj',
      '/*.sln', '/*.slnx', '/*_BackUpThisFolder_ButDontShipItWithYourGame/',
      '/*_BurstDebugInformation_DoNotShip/'],
    ignored: ['Library/ArtifactDB', 'Temp/x', 'UserSettings/Layouts/x', 'Game.slnx'],
    kept: ['Assets/Build/Placer.cs', 'Assets/Hero.png.meta', 'Packages/manifest.json',
      'Packages/packages-lock.json', 'ProjectSettings/ProjectVersion.txt'],
  },
  unreal: {
    marker: /\.uproject$/,
    lfs: [...SOURCE_ART, ...MEDIA, 'uasset', 'umap'],
    ignore: ['/Binaries/', '/Intermediate/', '/Saved/', '/DerivedDataCache/',
      '/Plugins/**/Intermediate/', '/*.sln', '/*.slnx', '/Packaged/',
      '# Binaries of your own plugins: add them one by one. A bought plugin without source',
      '# needs its Binaries folder, and the editor fails on the next PC without it.'],
    ignored: ['Binaries/Win64/Game.dll', 'Saved/Logs/Game.log', 'Plugins/Mine/Intermediate/x.obj'],
    kept: ['Config/DefaultEngine.ini', 'Content/Maps/Start.umap', 'Source/Game/Game.Build.cs',
      'Plugins/Bought/Binaries/Win64/Bought.dll'],
  },
};
const SECRETS = ['.env', '.env.*', '!.env.example', '*.keystore', '*.jks', '*.p12', '*.pfx', '*.p8',
  'config.vdf'];
const LEFTOVERS = ['.DS_Store', 'Thumbs.db', 'Desktop.ini', '.vs/', '.idea/', '*.blend1'];

/** "fbx" becomes "[fF][bB][xX]": Windows treats Wall.FBX and wall.fbx alike, a Linux runner not. */
const anyCase = (ending) => ending
  .replace(/[a-z]/g, (letter) => `[${letter}${letter.toUpperCase()}]`);

export function rulesFor(engine) {
  const { lfs, lfsNote, extraLfs = [], ignore } = ENGINES[engine];
  const lfsRule = (pattern) => `${pattern} filter=lfs diff=lfs merge=lfs -text`;
  const attributes = [
    '# Line endings: the same on every system', '* text=auto eol=lf', '*.bat text eol=crlf',
    '*.cmd text eol=crlf', '', '# Large files: Git LFS. Commit this file before the first asset.',
    ...(lfsNote ? [`# ${lfsNote}`] : []),
    ...lfs.map((ending) => lfsRule(`*.${anyCase(ending)}`)), ...extraLfs.map(lfsRule), '',
    '# Small files that are not text',
    ...[...PLAIN_BINARIES, ...[...SOURCE_ART, ...MEDIA].filter((ending) => !lfs.includes(ending))]
      .map((ending) => `*.${anyCase(ending)} binary`),
  ];
  const ignored = [
    `# Made by the engine and its tools (${engine})`, ...ignore, '',
    '# Keys and passwords', ...SECRETS, '', '# Leftovers of the system and editors', ...LEFTOVERS,
  ];
  return {
    '.gitattributes': `${attributes.join('\n')}\n`, '.gitignore': `${ignored.join('\n')}\n`,
  };
}

const GIT_ENV = Object.fromEntries(Object.entries(process.env)
  .filter(([name]) => !['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE'].includes(name)));

function gitIn(folder, program) {
  return (...args) => {
    const { status, stdout } = spawnSync(program, args, {
      cwd: folder, encoding: 'utf8', env: GIT_ENV,
    });
    return { ok: status === 0, text: (stdout ?? '').trim() };
  };
}

/** Asks Git about sample names. Returns what does not behave as the rules intend. */
export function prove(git, engine) {
  const { lfs, extraLfs = [], ignored, kept } = ENGINES[engine];
  const samples = [`Wall.${lfs[0].toUpperCase()}`, ...lfs.map((ending) => `art/a.${ending}`),
    ...extraLfs.map((name) => `Assets/${name}`)];
  const isIgnored = (name) => git('check-ignore', '-q', '--no-index', name).ok;
  // On Linux names differ by case, on Windows not. Checked the strict way on every system.
  const inLfs = (name) => git('-c', 'core.ignorecase=false', 'check-attr', 'filter', '--', name)
    .text.endsWith(': lfs');
  return {
    total: samples.length + ignored.length + kept.length + 2,
    failures: [
      ...samples.filter((name) => !inLfs(name)).map((name) => `${name} would not go to Git LFS`),
      ...[...ignored, '.env'].filter((name) => !isIgnored(name))
        .map((name) => `${name} would be committed`),
      ...[...kept, '.env.example'].filter(isIgnored).map((name) => `${name} would be left out`),
    ],
  };
}

function nearestExisting(folder) {
  let current = folder;
  while (!existsSync(current)) current = path.dirname(current);
  return current;
}

/** The path as the system spells it: on Windows d:\game and D:\Game are one folder. */
const real = (folder) => realpathSync.native(folder);

/** Why this folder is the wrong place, or null. */
function obstacle(folder, engine, program, force) {
  const start = nearestExisting(folder);
  const git = gitIn(start, program);
  const top = git('rev-parse', '--show-toplevel');
  if (top.ok && (start !== folder || real(top.text) !== real(folder))) {
    return `the folder lies inside another repository (${top.text})`;
  }
  if (!existsSync(folder)) return null;
  if (!top.ok && existsSync(path.join(folder, '.git'))) {
    return 'there is a .git here that Git cannot read or does not trust: '
      + 'look at "git status" there';
  }
  if (top.ok && git('rev-parse', '--verify', '-q', 'HEAD').ok) {
    return 'the repository already has commits: moving its big files to LFS rewrites the history, '
      + 'which needs a decision and a backup';
  }
  if (top.ok && git('ls-files').text) {
    return 'files are already staged, and rules do not change those: take them out with '
      + '"git rm -r -q --cached ." (they stay on the disk), then start again';
  }
  const names = readdirSync(folder);
  const { marker } = ENGINES[engine];
  const inside = (name) => {
    try {
      return readdirSync(path.join(folder, name));
    } catch {
      return [];
    }
  };
  if (marker && !names.some((name) => marker.test(name))) {
    const child = names
      .find((name) => name !== '.git' && inside(name).some((each) => marker.test(each)));
    if (child) return `the project lies in ${child}: the rules belong there, next to its files`;
  }
  const there = ['.gitignore', '.gitattributes'].filter((name) => names.includes(name));
  if (there.length > 0 && !force) {
    return `already there: ${there.join(' and ')} (--force replaces them)`;
  }
  return null;
}

function placeNotes(folder) {
  const notes = [];
  if (/onedrive|dropbox|icloud|google drive/i.test(folder)) {
    notes.push('note: a sync folder locks files while the engine writes, choose another place');
  }
  if (/[^\x21-\x7E]/.test(folder)) {
    notes.push('note: spaces or special characters in the path break some build tools');
  }
  if (process.platform === 'win32' && folder.length > 40) {
    notes.push('note: long path, engines nest deep: a short one such as D:\\g\\name is safer');
  }
  return notes;
}

function say(verdict, engine, counts, rest) {
  console.log([`${verdict}  repository rules for ${engine}  ${counts}`, ...rest,
    'log: none, this check writes no log'].join('\n'));
  return { PASS: 0, FAIL: 1, 'NOT RUN': 2 }[verdict];
}

function main(args) {
  const force = args.includes('--force');
  const [engine, target, ...more] = args.filter((each) => each !== '--force');
  if (!Object.hasOwn(ENGINES, engine ?? '') || !target || more.length > 0) {
    return say('NOT RUN', engine ?? '?', '0/0',
      [`usage: new-repo.mjs <${Object.keys(ENGINES).join('|')}> <folder> [--force]`]);
  }
  const program = findProgram('git');
  if (!program) return say('NOT RUN', engine, '0/0', ['git was not found on PATH']);
  const folder = path.resolve(target);
  const reason = obstacle(folder, engine, program, force);
  if (reason) return say('NOT RUN', engine, '0/0', [reason, 'nothing was changed']);

  mkdirSync(folder, { recursive: true });
  const git = gitIn(folder, program);
  if (!existsSync(path.join(folder, '.git')) && !git('init', '-q', '-b', 'main').ok) {
    return say('FAIL', engine, '0/1', ['git init failed']);
  }
  for (const [name, text] of Object.entries(rulesFor(engine))) {
    writeFileSync(path.join(folder, name), text);
  }
  const { total, failures } = prove(git, engine);
  const lfsReady = git('lfs', 'version').ok && git('config', '--get', 'filter.lfs.clean').ok;
  if (!lfsReady) {
    failures.push('Git LFS is not set up: Git would commit big files whole, without a warning. '
      + 'Install it, run "git lfs install", then this check again with --force');
  }
  const passed = total + 1 - failures.length;
  return say(failures.length > 0 ? 'FAIL' : 'PASS', engine, `${passed}/${total + 1}`, [
    ...failures.slice(0, 12), ...placeNotes(folder),
    `written: .gitattributes, .gitignore in ${folder}`, 'not committed: that is the next step',
  ]);
}

if (startedDirectly(import.meta.url)) process.exitCode = main(process.argv.slice(2));
