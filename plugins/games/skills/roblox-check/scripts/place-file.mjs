// Reads the scripts out of a place or model saved as XML (.rbxlx, .rbxmx), so that a game without
// script files on disk can be scanned as well. Binary files (.rbxl, .rbxm) are refused by name.
//
// Start:  no program of its own; project.mjs imports it. Reads only.

const TOKEN = new RegExp("<Item\\s[^>]*?class=\"(\\w+)\"[^>]*>|(</Item>)"
  + "|<(?:string|ProtectedString|token|bool) name=\"(Name|Source|RunContext|StreamingEnabled)\">"
  + "((?:<!\\[CDATA\\[[^]*?\\]\\]>|[^<])*)<|<!\\[CDATA\\[[^]*?\\]\\]>", "g");
const ENTITIES = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const CLIENT_CONTEXT = "2"; // Enum.RunContext.Client
const SKIPPED = /^(?:Packages|ServerPackages|DevPackages|_Index)$/;

const plain = (text) => text.replace(/<!\[CDATA\[([^]*?)]]>|&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi,
  (whole, kept, decimal, hex, name) => kept ?? (decimal || hex
    ? String.fromCodePoint(decimal ? Number(decimal) : Number.parseInt(hex, 16))
    : ENTITIES[name] ?? whole));

/** All items with class, parent and the few values needed here. */
function itemsOf(xml) {
  const items = [];
  let open = null;
  for (const [, className, closes, property, value] of xml.matchAll(TOKEN)) {
    if (className) {
      open = { className, parent: open, Name: className };
      items.push(open);
    } else if (closes) {
      if (!open) throw new Error("more items end than begin");
      open = open.parent;
    } else if (property && open) {
      open[property] = plain(value);
    }
  }
  if (items.length === 0) throw new Error("no items in it; is it really saved as XML?");
  if (open) throw new Error("the file ends in the middle");
  return items;
}

function ending(item) {
  if (item.className === "ModuleScript") return ".luau";
  const client = item.className === "LocalScript" || item.RunContext === CLIENT_CONTEXT;
  return client ? ".client.luau" : ".server.luau";
}

/** The scripts, each with a path such as ServerScriptService/Shop.server.luau, and streaming. */
export function readPlace(xml) {
  const items = itemsOf(xml);
  const pathOf = (item) => (item.parent ? [...pathOf(item.parent), item.Name] : [item.Name]);
  const scripts = items.filter((i) => /^(?:Module|Local)?Script$/.test(i.className))
    .map((item) => ({ parts: pathOf(item), ending: ending(item), source: item.Source ?? "" }))
    .filter(({ parts }) => !parts.some((p) => SKIPPED.test(p))
      && !/\.(?:spec|test)$/.test(parts.at(-1)))
    .map(({ parts, ending: end, source }) => ({ path: parts.join("/") + end, source,
      service: parts.length > 1 ? parts[0] : null }));
  const workspace = items.find((i) => i.className === "Workspace");
  return { scripts, streamingOff: workspace?.StreamingEnabled === "false" };
}
