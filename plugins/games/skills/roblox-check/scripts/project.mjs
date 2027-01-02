// Finds the Luau files of a project, in folders and in XML places, and the side each one runs on.
//
// Start:  no program of its own; scan.mjs imports it. Reads files only.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

import { parseFile } from "./luau.mjs";
import { readPlace } from "./place-file.mjs";

const SKIPPED_FOLDER = /^(node_modules|Packages|ServerPackages|DevPackages|\..+)$/;
const READABLE = /\.(?:luau?|rbx[lm]x?)$/;
const CLIENT_SERVICE = /^(ReplicatedStorage|ReplicatedFirst|Starter\w+|Workspace|Lighting)$/;

/** JSON with comments and trailing commas, as Rojo accepts it. Text inside strings stays. */
export function parseJsonc(text) {
  const keepStrings = (pattern) => (whole) => (whole.startsWith('"') ? whole
    : whole.replace(pattern, " "));
  const comment = /"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
  const plain = text.replace(comment, keepStrings(/[\s\S]+/));
  return JSON.parse(plain.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g, keepStrings(/,/)));
}

const shown = (root, path) => relative(root, path).split(sep).join("/");

/** Folder -> service, read from a Rojo project file. */
function rojoFolders(root) {
  const names = readdirSync(root).filter((n) => /\.project\.jsonc?$/.test(n));
  const name = ["default.project.json", "default.project.jsonc"].find((n) => names.includes(n))
    ?? names[0];
  if (!name) return { folders: [], project: null, left: [] };
  const project = parseJsonc(readFileSync(join(root, name), "utf8"));
  const folders = [];
  const walk = (node, service) => {
    for (const [key, child] of Object.entries(node ?? {})) {
      if (key === "$path") folders.push([resolve(root, child.optional ?? child), service]);
      else if (!key.startsWith("$")) walk(child, service ?? key);
    }
  };
  walk(project.tree, null);
  const reasonOf = (path) => {
    if (!existsSync(path)) return `named in ${name}, not there`;
    return path === root || path.startsWith(root + sep) ? "" : "outside this folder";
  };
  const left = folders.map(([path]) => path)
    .filter((path) => !SKIPPED_FOLDER.test(basename(path)) && reasonOf(path))
    .map((path) => `${shown(root, path)} (${reasonOf(path)})`);
  return { folders: folders.sort((a, b) => b[0].length - a[0].length),
    project: { name, project }, left };
}

function sideOf(path, root, folders) {
  const service = folders.find(([f]) => path === f || path.startsWith(f + sep))?.[1];
  const parts = relative(root, path).split(sep).slice(0, -1).join("/");
  return sideIn(path, service, parts);
}

function sideIn(path, service, parts) {
  const visible = service ? CLIENT_SERVICE.test(service)
    : /\b(shared|client|Replicated\w+|Starter\w+)\b/i.test(parts);
  let side = visible ? "shared" : "server";
  if (/\.server\.luau?$/.test(path)) side = "server";
  else if (/\.client\.luau?$/.test(path)) side = "client";
  else if (/^Starter/.test(service ?? "") || /\bclient\b/i.test(parts)) side = "client";
  return { side, visible };
}

/** Linked files and folders are not followed, but go into `links` so that they can be named. */
function listFiles(path, links) {
  if (!statSync(path).isDirectory()) return [path];
  const entries = readdirSync(path, { withFileTypes: true })
    .filter((e) => !SKIPPED_FOLDER.test(e.name));
  links.push(...entries.filter((e) => e.isSymbolicLink()).map((e) => join(path, e.name)));
  return entries
    .filter((e) => !e.isSymbolicLink())
    .flatMap((e) => (e.isDirectory() || READABLE.test(e.name)
      ? listFiles(join(path, e.name), links) : []))
    .filter((f) => !/\.(spec|test)\.luau?$/.test(f));
}

/** The scripts of one XML place or model, named as if the file were a folder. */
function readPlaceFile(path, root) {
  const name = shown(root, path) || basename(path);
  const { scripts, streamingOff } = readPlace(readFileSync(path, "utf8"));
  return { streamingOff: streamingOff ? name : null, files: scripts.map((script) => {
    const { side, visible } = sideIn(script.path, script.service, dirname(script.path));
    return parseFile(`${name}/${script.path}`, script.source, side, visible);
  }) };
}

/**
 * Everything that can be scanned in a folder or a file, and what was left out with the reason.
 * A place beside script files is usually built from them, so it is only read when named itself.
 */
export function readProject(target) {
  const path = resolve(target);
  const single = !statSync(path).isDirectory();
  const root = single ? dirname(path) : path;
  const { folders, project, left } = rojoFolders(root);
  const links = [];
  const found = listFiles(path, links);
  const luau = found.filter((f) => /\.luau?$/.test(f));
  const files = luau.map((f) => {
    const { side, visible } = sideOf(f, root, folders);
    return parseFile(shown(root, f), readFileSync(f, "utf8"), side, visible);
  });
  left.push(...links.map((f) => `${shown(root, f)} (a link)`));
  const streaming = project?.project.tree?.Workspace?.$properties?.StreamingEnabled === false;
  const streamingOff = streaming ? [project.name] : [];
  for (const place of found.filter((f) => !luau.includes(f))) {
    const reason = !place.endsWith("x") ? "binary; in Studio save it as .rbxlx or .rbxmx"
      : place.endsWith(".rbxlx") && luau.length > 0 ? "a place beside script files; scan it by name"
        : "";
    if (reason) {
      left.push(`${shown(root, place)} (${reason})`);
      continue;
    }
    const read = readPlaceFile(place, root);
    files.push(...read.files);
    if (read.streamingOff) streamingOff.push(read.streamingOff);
  }
  return { files, streamingOff, left };
}
