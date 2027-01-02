// Start: node --test codes-check.test.mjs
// All comments are invented; no person in them exists.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { testFolder } from './test-folder.mjs';

const start = testFolder('codes-check');

const COMMENTS = [
  'person | question | comment',
  'A1 | Stop? | the lever looks like part of the wall',
  'A1 | Else? | again, no idea what to pull',
  'A2 | Stop? | did not see any lever at all',
  'A3 | Stop? | bridge music was lovely',
  'row 9 | Stop? | nothing',
].join('\n');

const sorted = () => ({
  comments: 'comments.md',
  codes: [
    {
      code: 'lever not seen', means: 'does not find or recognize the lever', lines: '2-4',
      line: 4, quote: 'did not see any lever',
    },
    { code: 'music', means: 'speaks of the music', lines: '5', line: 5, quote: 'music was lovely' },
  ],
  noCode: '6',
});

/** Runs once for the stamp, then again with the hand check of a person. */
function checked(codes, options = {}) {
  const { comments = COMMENTS, wrong = [], by = 'person', later = (same) => same } = options;
  const first = start({ 'codes.json': codes, 'comments.md': comments }, 'codes.json');
  const of = /stamp (\w+)/.exec(first.stdout)?.[1];
  later(codes);
  const done = { ...codes, handCheck: { by, of, wrong } };
  writeFileSync(join(first.folder, 'codes.json'), JSON.stringify(done));
  return { ...first.again(), first, text: first.text };
}

function rejects(name, expected, plant) {
  test(`rejects ${name}`, () => {
    const codes = sorted();
    plant(codes);
    const { status, stdout } = checked(codes);
    assert.equal(status, 1, stdout);
    assert.match(stdout, /^FAIL {2}sorted comments/);
    assert.match(stdout, expected);
  });
}

test('passes sorted comments after a hand check and counts people, not comments', () => {
  const { status, stdout, text } = checked(sorted());
  assert.equal(status, 0, stdout);
  assert.match(stdout, /lever not seen: 2 people, 3 comments, line 2, 3, 4/);
  assert.match(text('hand-check.md'), /- 5: A3 .*\n {2}sorted into: music/);
});

test('is NOT RUN until a person has compared the sample', () => {
  for (const by of ['', 'agent']) {
    const { status, stdout, first } = checked(sorted(), { by });
    assert.equal(first.status, 2);
    assert.equal(status, 2, stdout);
    assert.match(stdout, /^NOT RUN .*\nnot run: a person has not compared/);
  }
});

test('asks for a new hand check when the meaning of a code changed', () => {
  const later = (codes) => { codes.codes[1].means = 'likes anything'; };
  const { status, stdout } = checked(sorted(), { later });
  assert.equal(status, 2);
  assert.match(stdout, /changed since the hand check/);
});

rejects('an invented quote', /comments\.md:4 lever not seen: not in the notes: "hated the lever"/,
  (c) => { c.codes[0].quote = 'hated the lever'; });
rejects('a quote from another code', /the quote is from a line outside this code/,
  (c) => { Object.assign(c.codes[0], { line: 5, quote: 'music was lovely' }); });
rejects('a comment that was lost', /in no code and not in "noCode": line 6/,
  (c) => { delete c.noCode; });
rejects('a comment both sorted and set aside', /in a code and in "noCode": line 5/,
  (c) => { c.noCode = '5-6'; });
rejects('a code without a meaning', /does not say what belongs in it/,
  (c) => { delete c.codes[0].means; });
rejects('two codes with one name', /two codes have the same name/,
  (c) => { c.codes[1].code = 'lever not seen'; });
rejects('the title line taken as a comment', /no comment on line 1/,
  (c) => { c.codes[0].lines = '1-4'; });
rejects('lines outside the file', /must look like/, (c) => { c.codes[0].lines = '2-90'; });

test('takes 50 of 200 comments, spread over the file, and allows five wrong ones', () => {
  const many = Array.from({ length: 200 }, (_, i) => `the lever is gray, comment ${i + 1}`);
  const codes = () => ({
    comments: 'comments.md',
    codes: [{ code: 'gray', means: 'color', lines: '1-200', line: 1, quote: 'lever is gray' }],
  });
  const wrong = [1, 5, 9, 13, 17];
  const comments = many.join('\n');
  const good = checked(codes(), { comments, wrong });
  assert.equal(good.status, 0, good.stdout);
  assert.match(good.stdout, /gray: 200 comments/, 'people are unknown without letters');
  assert.match(good.text('hand-check.md'), /\n- 197: /);
  const bad = checked(codes(), { comments, wrong: [...wrong, 21] });
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /6 of 50 were sorted wrong/);
  const outside = checked(codes(), { comments, wrong: [2] });
  assert.match(outside.stdout, /lines outside the sample: 2/);
});

test('a file that cannot be checked is NOT RUN, never a pass', () => {
  for (const broken of ['{', {}, { comments: 'comments.md', codes: [] },
    { ...sorted(), comments: 'gone.md' }]) {
    const files = { 'codes.json': broken, 'comments.md': COMMENTS };
    const { status, stdout } = start(files, 'codes.json');
    assert.equal(status, 2, stdout);
    assert.match(stdout, /^NOT RUN/);
  }
});
