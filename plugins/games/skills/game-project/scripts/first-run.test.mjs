// Checks that every command in the texts names the skill's folder, and a script that exists. Then
// keeps the pages "first-run.md" true: each planted change still fits its starter, and the lines a
// page promises are still the ones its check prints.
//
// Start:  node --test first-run.test.mjs
// Needs:  Node 22 or later. Reads only; starts no engine.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const PAGES = {
  browser: ['21/21', 'should go ', 'no Chrome or Edge found', 'the browser did not answer in time'],
  godot: ['25/25', 'the tests never reached CHECKS DONE',
    'no tests: neither tests/run.tscn nor gdUnit4 nor GUT is there', ' hung and was stopped after '],
  unity: ['17/17', ': no test ran', 'without a result', 'the project is open in an editor',
    'the time limit ran out'],
  unreal: ['3/3', 'the report has no list of tests',
    'the report is clean but the editor ended with code'],
};

for (const [engine, [total, ...lines]] of Object.entries(PAGES)) {
  test(`${engine}: the page is complete and fits starter and check`, () => {
    const page = read(`references/${engine}/first-run.md`);
    const script = read(`scripts/${engine}-check.mjs`);
    for (const part of ['| passes |', '| fails |', '| misspelled', total, 'NOT RUN',
      'Seen for real so far', 'Check proven: <date>', 'Windows 11']) {
      assert.ok(page.includes(part), `${engine}/first-run.md lacks ${part}`);
    }
    for (const line of lines) {
      assert.ok(script.includes(line), `${engine}-check.mjs no longer says "${line}"`);
      const words = line.trim().replace(/^: /, '');
      assert.ok(page.replace(/\s+/g, ' ').includes(words), `the page lacks "${words}"`);
    }
    const changes = [...page.matchAll(/in `([^`]+)`: `([^`]+)` (?:becomes|is deleted)/g)];
    assert.ok(changes.length > 0, `${engine}/first-run.md plants no fault`);
    for (const [, file, from] of changes) {
      const count = read(`starter/${engine}/${file}`).split(from).length - 1;
      assert.equal(count, 1, `${from} stands ${count} times in ${file}`);
    }
  });
}

test('a command starts from any folder: each names the skill and an existing script', () => {
  const root = new URL('../references/', import.meta.url);
  const pages = readdirSync(root, { recursive: true }).filter((name) => name.endsWith('.md'))
    .map((name) => [`references/${name.replaceAll('\\', '/')}`, '<skill>']);
  let count = 0;
  for (const [page, folder] of [['SKILL.md', '${CLAUDE_SKILL_DIR}'], ...pages]) {
    for (const [found, start, script] of read(page).matchAll(
      /\bnode (?!--|<|\$)(\S*?)scripts\/([\w-]+\.mjs)/g,
    )) {
      count += 1;
      assert.equal(start, `"${folder}/`, `${page}: ${found}`);
      assert.ok(existsSync(new URL(script, import.meta.url)), `${page}: ${script} is missing`);
    }
  }
  assert.ok(count >= 10, `only ${count} commands found`);
});

test('the numbers of tests are those of the starters', () => {
  const unity = ['EditMode/RulesTests', 'EditMode/SaveTests', 'EditMode/PlayTwiceTests',
    'PlayMode/RealInputTests'].map((name) => read(`starter/unity/Assets/Game/Tests/${name}.cs`));
  const tests = unity.join('\n').match(/\[(?:Unity)?Test]/g).length;
  const values = [...unity.join('\n').matchAll(/\[Values\(([^)]*)\)]/g)]
    .reduce((sum, [, list]) => sum + list.split(',').length - 1, 0);
  assert.equal(tests + values, 17);
  const unreal = read('starter/unreal/Source/Ember/Tests/EmberTests.cpp');
  assert.equal(unreal.match(/^IMPLEMENT_SIMPLE_AUTOMATION_TEST/gm).length, 3);
  assert.match(read('starter/godot/README.md'), /--minimum 22/);
});
