// Reads Steam's build scripts (VDF) and works out which local files end up in which depot.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const TOKEN = /\/\/[^\n]*|"([^"\n]*)"|([{}])|\[\$[^\]\n]*]|(")|([^\s{}"]+)/g;

/**
 * A VDF text as a list of [key, value], where a value is a text or such a list again. Backslashes
 * stay as they are, because Valve's own examples end folders with one before the closing quote.
 */
export function parseVdf(text) {
  const root = [];
  const open = [root];
  let key;
  for (const match of text.replace(/^\uFEFF/, '').matchAll(TOKEN)) {
    const [, quoted, brace, stray, bare] = match;
    const line = () => text.slice(0, match.index).split('\n').length;
    if (stray) throw new Error(`line ${line()}: a quotation mark is not closed`);
    const word = quoted ?? bare;
    if (brace === '{') {
      if (key === undefined) throw new Error(`line ${line()}: { without a name before it`);
      const list = [];
      open.at(-1).push([key, list]);
      open.push(list);
      key = undefined;
    } else if (brace === '}') {
      if (key !== undefined || open.length === 1) throw new Error(`line ${line()}: stray }`);
      open.pop();
    } else if (word !== undefined && key === undefined) {
      key = word;
    } else if (word !== undefined) {
      open.at(-1).push([key, word]);
      key = undefined;
    }
  }
  if (key !== undefined || open.length > 1) {
    throw new Error('the file ends too early, } is missing');
  }
  return root;
}

/** Every value of a key. Steam does not tell upper from lower case in keys. */
export const all = (list, key) => (Array.isArray(list) ? list : [])
  .filter(([name]) => name.toLowerCase() === key.toLowerCase()).map(([, value]) => value);
export const first = (list, key) => all(list, key)[0];
const textIn = (list, key) => {
  const value = first(list, key);
  return typeof value === 'string' ? value : '';
};

const slashes = (text) => text.replaceAll(/[\\/]+/g, '/');
const WINDOWS_PATH = /^[a-z]:[\\/]/i;

/** A folder named in a script. Undefined if it belongs to another kind of computer. */
export function folderFrom(base, text) {
  if (process.platform !== 'win32' && WINDOWS_PATH.test(text)) return undefined;
  return path.resolve(base, slashes(text));
}

/** All files below a folder with size and day, as paths with forward slashes. */
export function filesBelow(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .filter((file) => existsSync(file))
    .map((file) => ({ file, stat: statSync(file) }))
    .filter(({ stat }) => stat.isFile())
    .map(({ file, stat }) => ({ file, name: slashes(path.relative(folder, file)),
      size: stat.size, changed: stat.mtimeMs }));
}

/** `*` also crosses folders: Valve's example "*.pdb" means "everywhere". */
function pattern(text) {
  const plain = slashes(text).replace(/^\.\//, '').replaceAll(/[.+^${}()|[\]\\]/g, String.raw`\$&`);
  return new RegExp(`^${plain.replaceAll('*', '.*').replaceAll('?', '.')}$`, 'i');
}

function mapFiles(files, mapping) {
  const local = slashes(textIn(mapping, 'LocalPath')).replace(/^\.\//, '');
  const target = slashes(textIn(mapping, 'DepotPath')).replace(/^\.?\/?/, '');
  const cut = local.lastIndexOf('/') + 1;
  const folder = local.slice(0, cut).toLowerCase();
  const wanted = pattern(local.slice(cut));
  const deep = textIn(mapping, 'recursive') === '1';
  const hits = files.filter(({ name }) => {
    const rest = name.slice(cut);
    const inside = name.toLowerCase().startsWith(folder) && (deep || !rest.includes('/'));
    return inside && wanted.test(path.posix.basename(rest));
  });
  const into = target && !target.endsWith('/') ? `${target}/` : target;
  const renamed = !/[*?]/.test(local) && path.posix.extname(target) !== '';
  return { local, hits: hits.map((file) => ({ ...file,
    target: renamed ? target : into + file.name.slice(cut) })) };
}

/** One depot: its files after mapping and exclusion, and what matched nothing. */
function fillDepot(depot, files) {
  const mappings = all(depot.list, 'FileMapping').map((mapping) => mapFiles(files, mapping));
  const excluded = all(depot.list, 'FileExclusion').map(String)
    .map((text) => ({ text, wanted: pattern(text), used: false }));
  const kept = new Map(); // a later mapping replaces an earlier one at the same place
  for (const hit of mappings.flatMap(({ hits }) => hits)) {
    const out = excluded.filter(({ wanted }) => wanted.test(hit.name));
    for (const one of out) one.used = true;
    if (out.length === 0) kept.set(hit.target.toLowerCase(), hit);
  }
  return { files: [...kept.values()],
    touched: new Set(mappings.flatMap(({ hits }) => hits.map(({ file }) => file))),
    emptyMappings: mappings.filter(({ hits }) => hits.length === 0).map(({ local }) => local),
    unusedExclusions: excluded.filter(({ used }) => !used).map(({ text }) => text) };
}

/** What stands in a file beside its one section: nobody knows whether Steam reads it. */
const besides = (parsed, section, file) => parsed
  .filter((entry, at) => at !== parsed.findIndex(([key]) => key.toLowerCase()
    === section.toLowerCase()))
  .map(([key]) => `${file}: "${key}" stands beside "${section}", its effect is unknown`);

/** The script of one depot, which stands in the app's script or in a file of its own. */
function readDepot(app, id, value) {
  if (Array.isArray(value)) return { id, list: value, base: app.base, script: app.script };
  const script = folderFrom(app.base, value);
  if (!script) return { id, foreign: value };
  if (!existsSync(script)) return { id, problem: `its script ${value} does not exist` };
  const parsed = parseVdf(readFileSync(script, 'utf8'));
  const list = first(parsed, 'DepotBuild') ?? first(parsed, 'DepotBuildConfig');
  if (!Array.isArray(list)) return { id, problem: `${value} holds no "DepotBuild"` };
  app.unread.push(...besides(parsed, 'DepotBuild', value));
  const own = textIn(list, 'DepotID');
  if (own && own !== id) return { id, problem: `${value} names depot ${own}` };
  return { id, list, base: path.dirname(script), script };
}

/** Reads an app build script and everything it names. Changes nothing. */
export function readBuild(file) {
  const script = path.resolve(file);
  const parsed = parseVdf(readFileSync(script, 'utf8'));
  const list = first(parsed, 'AppBuild');
  if (!Array.isArray(list)) throw new Error(`${file} holds no "AppBuild"`);
  const app = { script, base: path.dirname(script), list, id: textIn(list, 'AppID'),
    setLive: textIn(list, 'SetLive'), preview: textIn(list, 'Preview') === '1',
    output: textIn(list, 'BuildOutput'), local: textIn(list, 'Local'),
    unread: besides(parsed, 'AppBuild', path.basename(file)) };
  const cache = new Map();
  const filesIn = (root) => {
    if (!cache.has(root)) cache.set(root, filesBelow(root));
    return cache.get(root);
  };
  const sections = all(list, 'Depots').filter(Array.isArray).flat();
  const depots = sections.map(([id, value]) => {
    const depot = readDepot(app, id, value);
    if (depot.problem || depot.foreign) return depot;
    const own = textIn(depot.list, 'ContentRoot');
    const root = own ? folderFrom(depot.base, own) : folderFrom(app.base,
      textIn(list, 'ContentRoot') || '.');
    const text = own || textIn(list, 'ContentRoot');
    if (!root) return { ...depot, foreign: text };
    if (!existsSync(root) || !statSync(root).isDirectory()) {
      return { ...depot, problem: `its content folder "${text}" does not exist (${root})` };
    }
    return { ...depot, root, all: filesIn(root), ...fillDepot(depot, filesIn(root)) };
  });
  return { ...app, depots };
}
