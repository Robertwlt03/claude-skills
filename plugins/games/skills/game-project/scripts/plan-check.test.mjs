// Plants one fault per rule into a plan and its proofs; each must be named, the good plan passes.
//
// Start:  node --test plan-check.test.mjs
// Needs:  Node 22 or later. Writes one folder into the system's temp folder and removes it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildOf } from './game-files.mjs';
import { proofIn, requirementsIn } from './plan-check.mjs';
import { testNames } from './test-names.mjs';

const SCRIPT = fileURLToPath(new URL('plan-check.mjs', import.meta.url));
const home = mkdtempSync(join(tmpdir(), 'plan pr\u00fcf '));
after(() => rmSync(home, { recursive: true, force: true }));
const HEAD = '| # | Requirement | Check | State | Proof |\n|---|---|---|---|---|\n';
const LOG = '.check/browser-check.log';
const GOOD = `| 1 | I can win | play to the end | proven | \`${LOG}\` "pass  win" |\n`;
const PNG = Buffer.from('89504e470d0a1a0a0000000d', 'hex');
const before = (seconds) => new Date(Date.now() - seconds * 1000);
let made = 0;

/** A small game, checked a minute after its last change. `result` overrides the check's result. */
function project({ plan = GOOD, files = {}, result = {} } = {}) {
  made += 1;
  const folder = join(home, `Spiel ${made}`);
  const write = (name, content, seconds) => {
    mkdirSync(dirname(join(folder, name)), { recursive: true });
    writeFileSync(join(folder, name), content);
    utimesSync(join(folder, name), before(seconds), before(seconds));
  };
  write('rules.js', 'export const speed = 3;\n', 120);
  write(LOG, '# all tests passed\nok 1 - the same seed gives the same run\npass  win  120 ms\n'
    + 'pass  save of a newer version  9 ms\nFAIL  save  20 ms  lost\nok 2 - rain # SKIP\n', 60);
  write('.check/won.png', PNG, 60);
  const checked = {
    what: 'my game', tool: 'browser-check', verdict: 'PASS', build: buildOf(folder),
    log: join(folder, LOG), ...result,
  };
  write('.check/check-result.json', JSON.stringify(checked), 60);
  for (const [name, [content, seconds]] of Object.entries(files)) write(name, content, seconds);
  const text = plan.replaceAll('BUILD', buildOf(folder));
  writeFileSync(join(folder, 'PLAN.md'), `# Plan\n\n${HEAD}${text}\nCut: rain\n`);
  return folder;
}

function check(folder, ...options) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, folder, ...options],
    { encoding: 'utf8' });
  return { status, text: stdout + stderr };
}

test('reads tables with a State and a Proof column, and only those', () => {
  const text = `| Piece | Done |\n|---|---|\n| a | 1 |\n\n${HEAD}`
    + '| 1 | a \\| b | c | **Proven** | x |\n';
  assert.deepEqual(requirementsIn(text),
    [{ line: 7, number: '1', check: 'c', state: 'proven', proof: 'x' }]);
  assert.deepEqual(proofIn('`a b/x.log` "says v1.png", [look](proof/y.png) build 0123456789'),
    { files: ['a b/x.log', 'proof/y.png'], quotes: ['says v1.png'], build: '0123456789' });
  assert.deepEqual(proofIn('works, I tried it').files, []);
});

test('a table inside a code block or a comment is no requirement', () => {
  const table = `${HEAD}${GOOD}`;
  const hidden = [`\`\`\`text\n${table}\`\`\`\n`, `<!--\n${table}-->\n`,
    `<!-- old:\n\n${table}\n-->\n`,
    `Old: <!--\n${table}-->\n`, `<!--\n\`\`\`\n${table}-->\n`];
  for (const example of hidden) {
    assert.deepEqual(requirementsIn(example), [], example);
    assert.equal(requirementsIn(`${example}\n${table}`).length, 1, example);
  }
  assert.equal(requirementsIn(`A \`<!--\` opens one. <!-- short -->\n\n${table}`).length, 1);
  const { status, text } = check(project({ plan: `\n<!--\n${HEAD}${GOOD}-->\n` }));
  assert.equal(status, 2, text);
});

test('a plan whose quotes are whole test names passes, with or without the mark before them', () => {
  const quotes = ['win', 'pass  win', 'ok 1 - the same seed gives the same run',
    'the same seed gives the same run', 'save of a newer version'];
  const plan = quotes.map((quote, i) => `| ${i + 1} | a | play | proven | ${LOG} "${quote}" |\n`);
  const { status, text } = check(project({ plan: plan.join('') }));
  assert.equal(status, 0, text);
  assert.match(text, /5 proven {2}5\/5/);
});

test('a line of a game log is found, but only a person can confirm it', () => {
  const files = { '.check/game.log': ['the game starts\nEMBER RESULT won\n', 60] };
  for (const quote of ['EMBER RESULT won', 'the']) {
    const { status, text } = check(project({ plan: line(`.check/game.log "${quote}"`), files }));
    assert.equal(status, 2, text);
    assert.match(text, /^NOT RUN .*\nnot run: no\. 1: .* look at it yourself/);
  }
  const lost = check(project({ plan: line('.check/game.log "EMBER RESULT lost"'), files }));
  assert.equal(lost.status, 1);
});

test('reads test names from the files of every engine check', () => {
  const names = (file) => {
    const url = new URL(`fixtures/${file}`, import.meta.url);
    const { passed, failed } = testNames(readFileSync(url, 'utf8'));
    return [[...passed], [...failed]];
  };
  assert.deepEqual(names('godot/tests-good.txt'), [['the same seed gives the same run',
    'D moves right', 'a version 1 save still loads'], []]);
  assert.ok(names('godot/tests-failed.txt')[1].length > 0);
  for (const file of ['godot/gut.xml', 'godot/gdunit4.xml', 'unity/edit-fail.xml']) {
    assert.ok(names(file).some((list) => list.length > 0), file);
  }
  const [unity] = names('unity/edit-pass.xml');
  assert.ok(unity.includes('Game.Tests.RulesTests.Loses') && unity.includes('Wins(1,"a>b")'));
  assert.deepEqual(names('unreal/reports/mixed.json'),
    [['Ember.Rules'], ['Ember.Save.Upgrade', 'Ember.Save.RoundTrip', 'Ember.Later']]);
});

test('a proof from the last check of this build holds, and the plan stays as it is', () => {
  const plan = `${GOOD}| 2 | It starts | start | proven | .check/check-result.json |\n`
    + '| 3 | Rain | look | open | |\n';
  const folder = project({ plan });
  const text = readFileSync(join(folder, 'PLAN.md'), 'utf8');
  const { status, text: said } = check(folder);
  assert.equal(status, 0, said);
  assert.match(said, /^PASS {2}PLAN\.md: 1 open, 0 never run, 0 built, 2 proven {2}2\/2\nlog: /);
  assert.equal(readFileSync(join(folder, 'PLAN.md'), 'utf8'), text);
  const saved = JSON.parse(readFileSync(join(folder, '.check/plan/check-result.json'), 'utf8'));
  assert.deepEqual([saved.tool, saved.verdict], ['plan-check', 'PASS']);
});

test('a new test or a note is no new build, a deleted game file is', () => {
  const files = { 'a.js': ['1', 120] };
  const folder = project({ files: { ...files, 'test/a.test.js': ['', 1], 'NOTES.md': ['', 1] } });
  const build = buildOf(folder);
  writeFileSync(join(folder, 'test', 'b.test.js'), '');
  writeFileSync(join(folder, 'STATUS.md'), '');
  assert.equal(buildOf(folder), build);
  rmSync(join(folder, 'a.js'));
  assert.notEqual(buildOf(folder), build);
});

const line = (proof, state = 'proven', how = 'play') => `| 1 | a | ${how} | ${state} | ${proof} |\n`;
// name of the fault, what the project gets, part of the message
const FAULTS = [
  ['words instead of a file', { plan: line('tested, works') }, /only words/],
  ['empty proof', { plan: line('') }, /only words/],
  ['missing file', { plan: line('.check/gone.log "pass"') }, /gone\.log does not exist/],
  ['note written by hand',
    { plan: line('proof/a.md "pass"'), files: { 'proof/a.md': ['pass', 1] } }, /written by hand/],
  ['result written by hand', { result: { tool: 'me' } }, /does not come from a check/],
  ['result without its log', { result: { log: '/nowhere/x.log' } }, /does not come from a check/],
  ['outside the project', { plan: line('../x.log "pass"') }, /outside the project/],
  ['among the game files',
    { plan: line('shots/a.png build BUILD'), files: { 'shots/a.png': [PNG, 1] } },
    /keep proofs in proof\//],
  ['older than the game', { files: { [LOG]: ['pass  win', 300] } }, /older than rules\.js/],
  ['another build', { result: { build: '0123456789' } }, /comes from build 0123456789/],
  ['changed after the run', { files: { [LOG]: ['pass  win', 1] } }, /changed after the run/],
  ['failed run', { result: { verdict: 'FAIL' } }, /the run that wrote it failed/],
  ['only compiled', { result: { tool: 'unreal-check', what: 'unreal build' } },
    /does not come from a check/],
  ['quote not in the log', { plan: line(`${LOG} "pass  loss"`) }, /is not the whole name/],
  ['one letter as the quote', { plan: line(`${LOG} "a"`) }, /is not the whole name/],
  ['a space as the quote', { plan: line(`${LOG} " "`) }, /is not the whole name/],
  ['only "pass" as the quote', { plan: line(`${LOG} "pass"`) }, /is not the whole name/],
  ['a piece of words as the quote', { plan: line(`${LOG} "ass  win"`) }, /is not the whole name/],
  ['a word that stands in a test', { plan: line(`${LOG} "the"`) }, /is not the whole name/],
  ['a summary line', { plan: line(`${LOG} "all tests passed"`) }, /is not the whole name/],
  ['part of a name', { plan: line(`${LOG} "save of a"`) }, /is not the whole name/],
  ['a good and a wrong quote', { plan: line(`${LOG} "win" "the"`) }, /"the" is not the whole/],
  ['a skipped test', { plan: line(`${LOG} "rain"`) }, /failed or skipped/],
  ['quoted line says failed', { plan: line(`${LOG} "save"`) }, /says failed/],
  ['log without a quote', { plan: line(LOG) }, /quote the name/],
  ['partial run as a whole',
    { plan: line('.check/check-result.json'), result: { verdict: 'NOT RUN' } },
    /quote the name/],
  ['no picture inside', { plan: line('.check/a.png'), files: { '.check/a.png': ['text', 60] } },
    /is no picture/],
  ['own file without a build', { plan: line('proof/a.png'), files: { 'proof/a.png': [PNG, 1] } },
    /no build noted/],
  ['own file of an old build',
    { plan: line('proof/a.png build 0123456789'), files: { 'proof/a.png': [PNG, 1] } },
    /noted for build 0123456789/],
  ['number twice', { plan: GOOD + GOOD }, /stands twice/],
  ['unknown state', { plan: line('', 'done') }, /unknown state "done"/],
  ['proven without a check', { plan: line(`${LOG} "pass  win"`, 'proven', '') }, /without a check/],
];

for (const [fault, setup, message] of FAULTS) {
  test(`finds: ${fault}`, () => {
    const { status, text } = check(project(setup));
    assert.equal(status, 1, text);
    assert.match(text, /^FAIL/);
    assert.match(text, message);
  });
}

test('a change to the game makes every proof old', () => {
  const folder = project();
  writeFileSync(join(folder, 'rules.js'), 'export const speed = 4;\n');
  utimesSync(join(folder, 'rules.js'), before(120), before(120)); // as a copied folder looks
  assert.match(check(folder).text, /comes from build/);
});

test('what only a person can confirm is not a pass', () => {
  const files = { 'proof/a.png': [PNG, 1], 'proof/console.log': ['coins 3 -> 2', 1] };
  for (const proof of ['.check/won.png', 'proof/a.png build BUILD',
    'proof/console.log "coins 3" build BUILD']) {
    const { status, text } = check(project({ plan: GOOD + line(proof).replace('1', '2'), files }));
    assert.equal(status, 2, text);
    assert.match(text, /^NOT RUN .* 1\/1\nnot run: no\. 2: .*look at it yourself/);
  }
});

test('a line that was never run counts as proven nowhere, whatever proof it names', () => {
  const good = `${LOG} "pass  win"`;
  const one = check(project({ plan: GOOD + line(good, 'never run').replace('1', '2') }));
  assert.equal(one.status, 2, one.text);
  assert.match(one.text, /^NOT RUN .* 1 never run, 0 built, 1 proven {2}1\/1\nnot run: no\. 2: /);
  const alone = check(project({ plan: line(good, '`Never run`') }), '--finished');
  assert.equal(alone.status, 1, alone.text);
  assert.match(alone.text, /no\. 1: still never run/);
  const built = check(project({ plan: GOOD + line('', 'built').replace('1', '2') }));
  assert.equal(built.status, 0, built.text);
});

test('a second line written on top of one that never ran fails', () => {
  const unrun = (number) => line('', 'never run').replace('1', number);
  const plan = GOOD + unrun('2') + unrun('3');
  const { status, text } = check(project({ plan }));
  assert.equal(status, 1, text);
  assert.match(text, /PLAN\.md:7 no\. 3: written while no\. 2 had never run; run that one first/);
});

test('no table, nothing proven and no plan are not a pass; --finished wants every line', () => {
  assert.equal(check(project({ plan: line('', 'built') })).status, 2);
  const open = project({ plan: `${GOOD}| 2 | Rain | look | built | |\n` });
  assert.equal(check(open).status, 0);
  const late = check(open, '--finished');
  assert.equal(late.status, 1);
  assert.match(late.text, /no\. 2: still built/);
  writeFileSync(join(open, 'PLAN.md'), 'Some day.\n');
  assert.match(check(open).text, /no table with the columns/);
  rmSync(join(open, 'PLAN.md'));
  assert.equal(check(open).status, 2);
  assert.ok(!existsSync(join(home, 'PLAN.md')));
});
