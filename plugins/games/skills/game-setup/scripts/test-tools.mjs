// Shared by the tests of this folder. Nothing here runs by itself.
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after } from 'node:test';

/** A temporary folder with a space and an umlaut in its name, gone after the tests. */
export function temporaryFolder() {
  const folder = mkdtempSync(path.join(tmpdir(), 'Spiel f\u00fcr \u00dcmit '));
  after(() => {
    try {
      rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
    } catch {
      // Windows may still hold a file. A leftover temporary folder is no failed test.
    }
  });
  return folder;
}

/** Makes a symbolic link. False where Windows does not allow it without developer mode. */
export function canLink(target, link) {
  try {
    symlinkSync(target, link);
    return true;
  } catch (error) {
    if (error.code === 'EPERM') return false;
    throw error;
  }
}

/** What a PowerShell script may not contain, with the commands it may use. */
export function powershellProblems(source, allowed) {
  const code = source.replace(/^\s*#.*$/gm, '');
  const verbs = [...code.matchAll(/\b[A-Z][A-Za-z]+-[A-Z][A-Za-z]+\b/g)].map(([name]) => name);
  return [
    ...verbs.filter((name) => !allowed.has(name)).map((name) => `not on the list: ${name}`),
    ...(/[^\x09\x0A\x20-\x7E]/.test(source) ? ['not plain ASCII'] : []),
    ...(/&&|\|\||\?\?|\?\.|\s\?\s/.test(code) ? ['needs PowerShell 7'] : []),
    ...(/\b(iex|irm|iwr|curl|winget install)\b|>/.test(code.replace(/-gt/g, ''))
      ? ['downloads, runs or writes'] : []),
    ...(/UserName|CSName|ComputerName|SerialNumber/.test(code) ? ['reads names'] : []),
  ];
}
