// Compares Steam's build scripts with what Valve documents: names of keys, repeated entries, and
// files the scripts point to. Read on 2 January 2027 at
// https://partner.steamgames.com/doc/sdk/uploading
import { existsSync } from 'node:fs';
import path from 'node:path';
import { all, first, folderFrom } from './depot-files.mjs';

const BLOCKS = new Set(['depots', 'filemapping', 'fileproperties']);
const REPEATED = new Set(['filemapping', 'fileexclusion', 'fileproperties', 'installscript']);
const KEYS = {
  AppBuild: ['AppID', 'Desc', 'Preview', 'Local', 'SetLive', 'ContentRoot', 'BuildOutput',
    'Depots'],
  DepotBuild: ['DepotID', 'ContentRoot', 'FileMapping', 'FileExclusion', 'InstallScript',
    'FileProperties'],
  FileMapping: ['LocalPath', 'DepotPath', 'Recursive'],
  FileProperties: ['LocalPath', 'Attributes'],
};
const ATTRIBUTES = new Set(['userconfig', 'versionedconfig']);

/** How many letters have to change to turn one word into the other. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, at) => at);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const swap = row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      next.push(Math.min(swap, row[j] + 1, next[j - 1] + 1));
    }
    row = next;
  }
  return row.at(-1);
}

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

function checkName(found, where, section, key) {
  if (KEYS[section].some((known) => same(known, key))) return;
  const meant = KEYS[section].find((known) => distance(known.toLowerCase(), key.toLowerCase()) < 3);
  const home = Object.keys(KEYS).find((name) => KEYS[name].some((known) => same(known, key)));
  if (meant) {
    found.expect(false, `${where}: "${key}" is misspelled, Valve writes "${meant}"`);
  } else if (home) {
    found.expect(false, `${where}: "${key}" belongs inside "${home}"`);
  } else {
    found.notRun.push(`${where}: "${key}" is not in Valve's documentation, its effect is unknown`);
  }
}

/** Names, repetitions and shape of one section's entries. */
function checkSection(found, where, section, list) {
  const seen = new Set();
  for (const [key, value] of list) {
    const name = key.toLowerCase();
    checkName(found, where, section, key);
    found.expect(!seen.has(name) || REPEATED.has(name),
      `${where}: "${key}" stands there twice, only one can count`);
    seen.add(name);
    const known = KEYS[section].some((one) => same(one, key));
    found.expect(!known || Array.isArray(value) === BLOCKS.has(name),
      `${where}: "${key}" needs ${BLOCKS.has(name) ? 'a block in { }' : 'a text, not a block'}`);
  }
}

function checkSwitch(found, where, list, key) {
  for (const value of all(list, key)) {
    found.expect(['0', '1'].includes(value), `${where}: "${key}" must be "0" or "1"`);
  }
}

function checkMapping(found, where, mapping) {
  checkSection(found, where, 'FileMapping', mapping);
  checkSwitch(found, where, mapping, 'Recursive');
  for (const key of ['LocalPath', 'DepotPath']) {
    found.expect(first(mapping, key), `${where}: a "FileMapping" has no "${key}"`);
  }
}

function checkProperties(found, where, properties, files) {
  checkSection(found, where, 'FileProperties', properties);
  const local = String(first(properties, 'LocalPath') ?? '');
  found.expect(isShipped(files, local),
    `${where}: "FileProperties" names "${local}", which is not in the depot`);
  const attributes = String(first(properties, 'Attributes') ?? '');
  if (!ATTRIBUTES.has(attributes.toLowerCase())) {
    found.notRun.push(`${where}: "Attributes" "${attributes}" is not in Valve's documentation`);
  }
}

const plain = (text) => path.posix.normalize(text.replaceAll(/[\\/]+/g, '/')).toLowerCase();
const isShipped = (files, local) => files.some(({ name }) => plain(name) === plain(local));

/** The path counts from the content folder, as in Valve's example. */
function checkInstallScript(found, where, local, { root, files }) {
  const file = folderFrom(root, local);
  if (!found.expect(file && existsSync(file), `${where}: "InstallScript" "${local}" does not `
    + 'exist in the content folder')) return;
  if (!isShipped(files, local)) {
    found.notRun.push(`${where}: "InstallScript" "${local}" is in no "FileMapping"; Valve's page `
      + 'does not say that Steam takes it along');
  }
}

function checkDepotScript(found, depot) {
  const where = `depot ${depot.id}`;
  checkSection(found, where, 'DepotBuild', depot.list);
  const blocks = (key) => all(depot.list, key).filter(Array.isArray);
  for (const mapping of blocks('FileMapping')) checkMapping(found, where, mapping);
  if (!depot.root) return; // without its folder no file can be compared
  for (const one of blocks('FileProperties')) checkProperties(found, where, one, depot.files);
  for (const local of all(depot.list, 'InstallScript')) {
    checkInstallScript(found, where, String(local), depot);
  }
}

export function checkScripts(found, build) {
  checkSection(found, 'AppBuild', 'AppBuild', build.list);
  checkSwitch(found, 'AppBuild', build.list, 'Preview');
  for (const text of build.unread) found.notRun.push(text);
  const ids = build.depots.map(({ id }) => id);
  const twice = new Set(ids.filter((id, at) => ids.indexOf(id) !== at));
  found.expect(twice.size === 0, `depot ${[...twice].join(', ')} stands in the script twice`);
  for (const depot of build.depots.filter(({ list }) => list)) checkDepotScript(found, depot);
}
