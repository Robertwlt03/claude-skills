import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { isFromGame, report, verdictOf } from './report.mjs';

const base = {
  what: 'rules', tool: 't', engine: 'e', engineVersion: '1', passed: 3, total: 3, log: 'x.log',
};

test('a clean run passes, anything less does not', () => {
  assert.equal(verdictOf(base), 'PASS');
  assert.equal(verdictOf({ ...base, passed: 2 }), 'FAIL');
  assert.equal(verdictOf({ ...base, minimum: 4 }), 'FAIL');
  assert.equal(verdictOf({ ...base, passed: 0, total: 0 }), 'FAIL');
  assert.equal(verdictOf({ ...base, notRun: ['no window'] }), 'NOT RUN');
  assert.equal(verdictOf({ ...base, notRun: ['x'], failures: [{ message: 'y' }] }), 'FAIL');
});

test('a build or a scan is no run of the game', () => {
  assert.ok(isFromGame({ tool: 'unreal-check', what: 'unreal smoke' }));
  for (const what of ['unreal scan', 'unreal build', 'unreal package', 'unreal log']) {
    assert.ok(!isFromGame({ tool: 'unreal-check', what }), what);
  }
  assert.ok(!isFromGame({ tool: 'unity-check', what: 'Unity build' }));
  assert.ok(!isFromGame({ tool: 'plan-check', what: 'PLAN.md' }));
});

test('prints at most twenty lines and saves the full list', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'pr\u00fcf ung-'));
  const lines = [];
  t.mock.method(console, 'log', (text) => lines.push(...text.split('\n')));
  const failures = Array.from({ length: 30 }, (_, i) => (
    { file: 'a.gd', line: i + 1, message: 'm' }));
  try {
    assert.equal(report({ ...base, passed: 0, total: 30, failures }, folder), 1);
    assert.equal(lines.length, 20);
    assert.equal(lines[1], 'a.gd:1 m');
    assert.equal(lines[18], 'and 13 more, see the log');
    const saved = JSON.parse(readFileSync(join(folder, 'check-result.json'), 'utf8'));
    assert.equal(saved.failures.length, 30);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
