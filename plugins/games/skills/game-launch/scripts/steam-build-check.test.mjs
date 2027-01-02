import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseVdf, readBuild } from './depot-files.mjs';
import { checkBuild } from './steam-build-check.mjs';

const SCRIPT = fileURLToPath(new URL('./steam-build-check.mjs', import.meta.url));
const EXE = Buffer.from('4d5a900003000000', 'hex');
const OPTIONS = { app: '4711', launch: ['Tide Boat.exe'] };
const VDF = String.raw`"AppBuild" // as in Valve's example, folders end with a backslash
{
  "AppID" "4711"
  "Desc" "build 41"
  "ContentRoot" "..\content\"
  "BuildOutput" "..\output\"
  "Depots"
  {
    "4712"
    {
      "FileMapping" { "LocalPath" "*" "DepotPath" "." "Recursive" "1" }
      "FileExclusion" "*.pdb"
    }
  }
}`;
const GOOD = { 'scripts/app_build_4711.vdf': VDF, 'content/Tide Boat.exe': EXE,
  'content/data/beach.pak': 'sand', 'content/data/game.pdb': 'debug' };

/** Lays out a build folder, changed by `changes` (undefined removes a file), and runs `use`. */
function withBuild(changes, use) {
  const folder = mkdtempSync(path.join(tmpdir(), 'Dampf f\u00fcr \u00d6l-'));
  try {
    for (const [name, content] of Object.entries({ ...GOOD, ...changes })) {
      if (content === undefined) continue;
      mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
      writeFileSync(path.join(folder, name), content);
    }
    return use(path.join(folder, 'scripts', 'app_build_4711.vdf'), folder);
  } finally {
    rmSync(folder, { recursive: true });
  }
}
const check = (changes, options = OPTIONS) =>
  withBuild(changes, (script) => checkBuild(readBuild(script), options).found);
const script = (from, to) => {
  assert.ok(VDF.includes(from), from);
  return { 'scripts/app_build_4711.vdf': VDF.replace(from, () => to) };
};
const messages = (found) => found.failures.map(({ message }) => message).join('\n');

test('a sound build passes and is described', () => {
  const found = check({});
  assert.equal(found.verdict, 'PASS', messages(found));
  assert.match(found.hints.join('\n'), /depot 4712: 2 files, 0\.0 MB, newest from \d{4}-/);
  assert.match(found.hints.join('\n'), /search for keys knows .* no guarantee/);
  assert.equal(found.hints.length, 2, found.hints.join('\n'));
});

const key = `-----BEGIN RSA ${'PRIVATE'} KEY-----`;
const CONTENT = String.raw`..\content\ `.trim(); // a raw text cannot end with a backslash
const FAULTS = {
  'wrong content folder': [script(CONTENT, String.raw`..\old\ `.trim()),
    /content folder ".*" does not exist/],
  'nothing mapped': [script('"LocalPath" "*"', String.raw`"LocalPath" "build\*"`),
    /"LocalPath" "build\/\*" matches no file[^]*depot 4712: is empty/, 2],
  'everything excluded': [script('"*.pdb"', '"*"'), /depot 4712: is empty/],
  'missing depot script': [script('"4712"\n', '"4713" "depot_build_4713.vdf"\n "4712"\n'),
    /depot 4713: its script depot_build_4713.vdf does not exist/],
  'sample app': [script('"4711"', '"480"'), /number of Valve's example/, 2],
  'foreign app': [script('"4711"', '"4710"'), /"AppID" is 4710, your game is 4711/],
  'no number': [script('"4711"', '"my game"'), /must be a number/, 2],
  'sample depot': [script('"4712"', '"1001"'), /depot 1001: take the number/],
  'straight to all players': [script('"Desc"', '"SetLive" "default" "Desc"'), /"SetLive" is/],
  'log in the content folder': [script(String.raw`..\output\ `.trim(),
    String.raw`..\content\log\ `.trim()), /"BuildOutput" lies inside/],
  'debug data': [script('"*.pdb"', '"*.map"'), /data\/game.pdb is debug data/],
  'app id file': [{ 'content/steam_appid.txt': '4711' }, /steam_appid.txt is for development/],
  'Unity debug folder': [{ 'content/Tide_BurstDebugInformation_DoNotShip/a.txt': 'x' },
    /debug data of Unity/],
  'debug library': [{ 'content/vcruntime140_1d.dll': 'x' }, /belongs to a debug build/],
  'history of the project': [{ 'content/.git/config': 'x' }, /part of the workshop/],
  'build script inside': [{ 'content/app_build_1.vdf': 'x' }, /is a build script/],
  'login inside': [{ 'content/config.vdf': 'x' }, /config.vdf can hold keys or a login/],
  'settings with keys': [{ 'content/.env.local': 'x' }, /.env.local can hold keys/],
  'private key': [{ 'content/data/server.pem': key }, /server.pem, line 1, holds a private key/],
  'cloud key': [{ 'content/data/a.json': `{"id":"${'AKIA'}ABCDEFGHIJKLMNOP"}` },
    /an AWS access key/],
  'GitHub token': [{ 'content/a.cfg': `t=${'ghp'}_${'a1'.repeat(18)}` }, /a GitHub token/],
  'payment key': [{ 'content/a.cfg': `t=${'sk'}_live_${'a1'.repeat(12)}` }, /a payment key/],
  'no program': [{ 'content/Tide Boat.exe': 'text' }, /no depot holds a program/],
  'launch option': [{ 'content/Tide Boat.exe': undefined, 'content/bin/Tide Boat.exe': EXE },
    /"Tide Boat.exe" is in no depot, but "bin\/Tide Boat.exe" is/],
  'same depot twice': [script('"Depots"\n  {', '"Depots"\n  { "4712" { "FileMapping"'
    + ' { "LocalPath" "*" "DepotPath" "." "Recursive" "1" } "FileExclusion" "*.pdb" }'),
  /depot 4712 stands in the script twice/],
  'misspelled mapping key': [script('"Recursive" "1"', '"Recursive" "1" "Recursve" "1"'),
    /depot 4712: "Recursve" is misspelled, Valve writes "Recursive"/],
  'misspelled exclusion': [script('"FileExclusion"', '"FileExclusio" "*.txt" "FileExclusion"'),
    /"FileExclusio" is misspelled, Valve writes "FileExclusion"/],
  'misspelled app key': [script('"Desc"', '"SetLiv" "default" "Desc"'), /AppBuild: "SetLiv" is/],
  'key in the wrong place': [script('"FileExclusion"', '"Recursive" "1" "FileExclusion"'),
    /"Recursive" belongs inside "FileMapping"/],
  'key given twice': [script('"Desc"', '"ContentRoot" "old" "Desc"'), /does not exist/, 2],
  'text instead of a block': [script('"FileExclusion"', '"FileMapping" "*" "FileExclusion"'),
    /"FileMapping" needs a block/, 2],
  'odd switch': [script('"Desc"', '"Preview" "yes" "Desc"'), /"Preview" must be "0" or "1"/],
  'mapping without a target': [script('"DepotPath" "."', ''), /has no "DepotPath"/],
  'missing install script': [script('"FileExclusion"',
    '"InstallScript" "setup.vdf" "FileExclusion"'),
  /"InstallScript" "setup.vdf" does not exist/],
  'properties of a missing file': [script('"FileExclusion"', '"FileProperties" { "LocalPath" '
    + '"my.cfg" "Attributes" "userconfig" } "FileExclusion"'), /"my.cfg", which is not in/],
  'password beside the script': [{ 'run_build.bat': 'steamcmd +login builder hunter2 +quit' },
    /run_build.bat, line 1, holds a Steam password/],
};

for (const [name, [changes, expected, count = 1]] of Object.entries(FAULTS)) {
  test(`planted fault: ${name}`, () => {
    const found = check(changes);
    assert.match(messages(found), expected);
    assert.equal(found.failures.length, count, messages(found));
    assert.doesNotMatch(messages(found), /hunter2/);
  });
}

// Made-up values, put together here so that no scanner mistakes this file for a leak.
const fake = (length) => 'aB3'.repeat(length).slice(0, length);
const SHIPPED = {
  'data/google.json': [`{"web":{"client_secret":"${'GOCSPX'}-${fake(28)}"}}`, 'Google client'],
  'a.js': [`const t = "${'github_pat'}_${fake(60)}"`, 'GitHub token'],
  'b.js': [`x="${'glpat'}-${fake(20)}"`, 'GitLab token'],
  'c.bin': [`x ${'npm'}_${fake(36)} x`, 'npm token'],
  'd.bin': [`x ${'xoxb'}-${fake(24)}`, 'Slack token'],
  'e.lua': [`u="https://discord.com/api/${'webhooks'}/12/${fake(40)}"`, 'Discord webhook'],
  'f.py': [`k="${'sk-ant'}-${fake(40)}"`, 'AI service'],
  'g.bin': [`${'SG'}.${fake(20)}.${fake(40)}`, 'mail service key'],
  'h.cfg': [`db=postgres://game:${fake(9)}@db.example.org/x`, 'inside an address'],
  'k.js': [`const key = "${'AI'}za${fake(35)}"`, 'Google API key'],
  'l.json': [`{"steamPw": "${fake(16)}"}`, 'under its name'],
  'i.ini': [`api_key = ${fake(16)}`, 'under its name'],
  'j.dll': [Buffer.from(`x ${'npm'}_${fake(36)} `, 'utf16le'), 'npm token'],
};

test('secrets in the game are found by kind and never printed', () => {
  for (const [name, [content, kind]] of Object.entries(SHIPPED)) {
    const found = check({ [`content/${name}`]: content });
    assert.ok(messages(found).includes(kind), `${name}: ${messages(found) || 'nothing found'}`);
    assert.doesNotMatch(JSON.stringify(found), /aB3/);
  }
});

test('passwords around the build are found in every usual form and never printed', () => {
  const value = fake(7);
  const files = { 'up.bat': `set STEAM_PASSWORD=${value}`, 'b.cmd': `set "PASS=${value}"`,
    'c.ps1': `$env:STEAM_PASSWORD = "${value}"`, 'd.sh': `export STEAM_PASS='${value}'`,
    'e.yml': `env:\n  STEAM_PASSWORD: ${value}`, 'f.json': `{"password": "${value}"}`,
    '.env': `STEAM_TOKEN=${value}`, 'g.sh': `upload --password ${value}`,
    'h.bat': `set STEAM_PW=${value}`, 'i.bat': `set PW=${value}`, 'j.sh': `DB_PWD=${value}`,
    'k.ps1': `$steamPw = "${value}"`, 'l.bat': `set PW_BUILD=${value}`, 'm.sh': `PASS2=${value}`,
    'n.yml': `steam-pw: ${value}` };
  for (const [name, text] of Object.entries(files)) {
    const found = check({ [name]: text });
    assert.match(messages(found), /, line \d, holds a password/, name);
    assert.doesNotMatch(JSON.stringify(found), /aB3/);
  }
});

test('asking for a password, and words in menus, are no faults', () => {
  const found = check({ 'a.bat': 'set /p STEAM_PASSWORD=Type it: ', 'd.sh': 'PASS="$1"\nPWD=/x',
    'b.ps1': `$${'pass'}word = Read-Host -AsSecureString`, 'c.py': `${'to'}ken = os.environ["T"]`,
    'content/data/text.json': '{"password": "Enter the password of room 12, please"}',
    'content/data/a.js': 'if (token === other) { max_tokens = 500; }' });
  assert.equal(found.verdict, 'PASS', messages(found));
});

test('keys Valve does not document are never a pass', () => {
  for (const [from, to] of [['"Desc"', '"Verbosity" "1" "Desc"'],
    ['"FileExclusion"', '"FileProperties" { "LocalPath" "data/beach.pak" "Attributes" "hidden" }'
      + ' "FileExclusion"']]) {
    const found = check(script(from, to));
    assert.equal(found.verdict, 'NOT RUN', messages(found));
    assert.match(found.notRun[0], /not in Valve's documentation/);
  }
  const beside = check({ 'scripts/app_build_4711.vdf': `${VDF}\n"Extra" "1"` });
  assert.match(beside.notRun[0], /"Extra" stands beside "AppBuild"/);
});

test('an install script that is mapped passes, one that is left out does not', () => {
  const add = script('"FileExclusion"', '"InstallScript" "data\\setup.vdf" "FileExclusion"');
  const files = { ...add, 'content/data/setup.vdf': '"InstallScript" { }' };
  const good = check(files);
  assert.equal(good.verdict, 'PASS', messages(good) + good.notRun.join());
  const out = { ...files, 'scripts/app_build_4711.vdf':
    files['scripts/app_build_4711.vdf'].replace('*.pdb', '*.vdf') };
  assert.match(check(out).notRun.join(), /is in no "FileMapping"/);
});

test('a launch option with arguments says so', () => {
  const found = check({}, { app: '4711', launch: ['Tide Boat.exe -windowed'] });
  assert.match(messages(found), /give --launch the program without its arguments/);
});

test('names and values that only look like short passwords or Google keys are no faults', () => {
  const found = check({ 'a.sh': 'PWD=/home/me\nOLDPWD=x\nbypass=yes\nPASS=0\nPASSES=many\n',
    'b.bat': 'set PWM=high\nset COMPASS=north\nset STEAM_PW=%1\nset /p PW=Type it: ',
    'c.ps1': '$pwsh = "seven"\n$pwd = Get-Location\n$steamPw = Read-Host',
    'd.yml': 'render-pass: 2\npwd: ./game\npwd2: C:\\game',
    'content/a.json': '{"pass": "forward_blur_pass_01", "compass": "North12East34West"}',
    'content/b.txt': `${'AI'}zawa Aoi, ${'AI'}za${fake(12)}, x${'AI'}za${fake(35)}` });
  assert.equal(found.verdict, 'PASS', messages(found));
});

test('logins with variables, without a password or as an example are no faults', () => {
  for (const login of ['%USER% %PASS%', 'builder "$STEAM_PASS"', 'builder +run_app_build a.vdf',
    '${{ secrets.USER }} ${{ secrets.PASS }}', '<account> <password>', 'account password']) {
    const found = check({ 'build.yml': `steamcmd +login ${login} +quit` });
    assert.equal(found.verdict, 'PASS', `${login}: ${messages(found)}`);
  }
});

test('depots in files of their own, renamed folders and a later mapping that wins', () => {
  const own = String.raw`"DepotBuild" { "DepotID" "4712"
    "FileMapping" { "LocalPath" ".\*" "DepotPath" "game\" "recursive" "1" }
    "FileMapping" { "LocalPath" "german\*" "DepotPath" "game\data" }
    "FileMapping" { "LocalPath" "german\read.txt" "DepotPath" "liesmich.txt" }
    "FileExclusion" "german\read*" "FileExclusion" "data\game.pdb" }`;
  const app = VDF.replace(/"4712"\n[^]*$/, '"4712" "depot.vdf" } }');
  const files = { 'scripts/app_build_4711.vdf': app, 'scripts/depot.vdf': own,
    'content/german/beach.pak': 'Sand', 'content/german/read.txt': 'x' };
  withBuild(files, (start) => {
    const [depot] = readBuild(start).depots;
    const places = Object.fromEntries(depot.files.map(({ target, name }) => [target, name]));
    assert.equal(places['game/data/beach.pak'], 'german/beach.pak');
    assert.equal(places['game/Tide Boat.exe'], 'Tide Boat.exe');
    assert.equal(places['liesmich.txt'], undefined, 'the exclusion removes it');
    assert.equal(depot.files.length, 3);
  });
  const other = check({ ...files, 'scripts/depot.vdf': own.replace('"4712"', '"4799"') });
  assert.match(messages(other), /depot.vdf names depot 4799/);
});

test('without "Recursive" only the folder itself is taken, and what stays behind is named', () => {
  const found = check(script('"Recursive" "1"', ''));
  assert.match(found.hints.join('\n'), /2 file\(s\) go into no depot/);
  assert.match(found.hints.join('\n'), /"FileExclusion" "\*.pdb" matches nothing/);
});

test('a test branch and a preview are hints', () => {
  const found = check(script('"Desc"', '"SetLive" "friends" "Preview" "1" "Desc"'));
  assert.equal(found.verdict, 'PASS', messages(found));
  assert.match(found.hints.join('\n'), /on branch "friends" at once[^]*uploads nothing/);
});

test('what was not compared never counts as a pass', () => {
  for (const options of [{}, { app: '4711' }, { launch: OPTIONS.launch }]) {
    assert.equal(check({}, options).verdict, 'NOT RUN');
  }
  if (process.platform === 'win32') return;
  const foreign = check(script(CONTENT, String.raw`C:\game\ `.trim()));
  assert.equal(foreign.verdict, 'NOT RUN', messages(foreign));
  assert.match(foreign.notRun.join(), /on a Windows computer/);
});

test('a broken script names its line', () => {
  assert.throws(() => parseVdf('"AppBuild"\n{\n  "AppID" "47\n}'), /line 3: a quotation mark/);
  assert.throws(() => parseVdf('"AppBuild" { "AppID" "1"'), /ends too early/);
  assert.throws(() => parseVdf('"AppBuild" { } }'), /line 1: stray }/);
  assert.throws(() => parseVdf('{ }'), /without a name/);
});

test('the program writes only its log, and never into the content folder', () => {
  withBuild({}, (file, folder) => {
    const start = (...args) => spawnSync(process.execPath, [SCRIPT, ...args],
      { encoding: 'utf8' });
    const args = [file, '--app', '4711', '--launch', 'Tide Boat.exe'];
    const good = start(...args);
    assert.equal(good.status, 0, good.stdout + good.stderr);
    assert.match(good.stdout, /^PASS {2}Steam build files {2}\d+\/\d+\n/);
    const inside = start(...args, '--out', path.join(folder, 'content', 'log'));
    assert.equal(inside.status, 2);
    assert.equal(existsSync(path.join(folder, 'content', 'log')), false);
    writeFileSync(file, 'nothing');
    assert.equal(start(...args).status, 2);
    const old = path.join(folder, 'scripts', 'launch-check', 'steam-build-check');
    assert.equal(existsSync(path.join(old, 'check-result.json')), false, 'an old PASS stays');
    assert.equal(start().status, 2);
  });
});
