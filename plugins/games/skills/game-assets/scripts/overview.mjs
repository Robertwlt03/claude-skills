// Writes one page that shows every picture next to the approved ones, at game size, in gray and as
// a black shape, tiles side by side, joining tiles as a map, and every sound of a group at the same
// loudness, each with one question. The person judges there; the page collects the answers as text,
// with the start of each file's hash. Nothing is uploaded.
//
// Start:  node overview.mjs <style.json> --out <page.html> [--only <pattern>] [--scale 3]
//           [--labels <labels.json>] [--force]
// Needs:  Node 22 or later, no packages, no network. Open the page with a double click.
//         --labels  replaces the page's own words, see LABELS below, for another language
// Writes: the page and nothing else. Exit 0 written, 2 not written.
import { readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { hashOf } from "./hash.mjs";
import { NUMBERS, partOf, testMap } from "./joins.mjs";
import { matches, parseArguments, readText, startIf, writeNew } from "./shared.mjs";
import { inspect, loadStyle } from "./style.mjs";

export const LABELS = { lang: "en", title: "Look and listen", approved: "approved", fresh: "new",
  color: "Color, game size", gray: "Gray", shape: "Shape, 64 and 32 px", ground: "Ground",
  repeated: "Three by three", map: "Test map with every tile of the set",
  keep: "keep", change: "change", drop: "drop", why: "What is wrong?",
  pictureQuestion: "Does it belong to the same world as the approved ones?",
  soundQuestion: "Would you still like it after hearing it fifty times?",
  matched: "played at equal loudness; the game mixes them differently",
  measured: "Measured", copy: "Collect the answers", open: "not answered",
  note: "A script measured these files. Nobody has judged or heard them yet." };

const SAFE = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const text = (value) => String(value).replace(/[&<>"']/g, (sign) => SAFE[sign]);

const PAGE_CSS = `:root{--ground:#808080;color-scheme:light}
*{box-sizing:border-box}
body{margin:0 auto;max-width:72rem;padding:1rem;font:1rem/1.5 system-ui,sans-serif;color:#16130f;
background:#fff}
h1{font-size:1.5rem}h2{font-size:1.15rem;margin:2rem 0 .5rem}
article{border-top:1px solid #767676;padding:1rem 0}h3{font-size:1rem;margin:0;
overflow-wrap:anywhere}
.views{display:flex;flex-wrap:wrap;gap:1rem;margin:.5rem 0}figure{margin:0;max-width:100%}
.stage{display:flex;align-items:end;gap:.75rem;padding:.75rem;background:var(--ground);
overflow:auto;max-width:100%}
figcaption,.small{font-size:.875rem;color:#4a4a4a}img{display:block}
.pixel img{image-rendering:pixelated}.gray img{filter:grayscale(1)}.shape img{filter:brightness(0)}
.tiles{display:grid;line-height:0}
.bad{color:#9c1c0c}fieldset{border:0;padding:0;margin:.5rem 0}label{display:inline-flex;
align-items:center;gap:.4rem;min-height:2.75rem;margin-right:1rem}
input[type=text],textarea{width:100%;max-width:40rem;font:inherit;padding:.5rem}
button{font:inherit;min-height:2.75rem;padding:0 1rem}textarea{display:block;margin-top:.5rem}
:focus-visible{outline:3px solid #0b57d0;outline-offset:2px}`;

const PAGE_JS = `const all=(s,r=document)=>[...r.querySelectorAll(s)];
all("audio").forEach((a)=>{a.volume=Number(a.dataset.volume);
a.addEventListener("play",()=>all("audio").forEach((b)=>{if(b!==a)b.pause()}))});
document.querySelector("#ground").addEventListener("input",(e)=>
document.documentElement.style.setProperty("--ground",e.target.value));
document.querySelector("#copy").addEventListener("click",()=>{
const box=document.querySelector("#answers");
box.value=all("article[data-file]").map((a)=>{const c=a.querySelector("input:checked");
const why=a.querySelector("input[type=text]").value.trim();
return a.dataset.file+" ["+
a.dataset.hash+"]: "+(c?c.value:box.dataset.open)+(why?" ("+why+")":"")}).join("\\n");
box.focus();box.select()});`;

function answers(entry, index, labels, usual) {
  const choices = ["keep", "change", "drop"].map((name) => `<label><input type="radio" `
    + `name="a${index}" value="${name}">${text(labels[name])}</label>`).join("");
  return `<fieldset><legend>${text(entry.group?.question ?? usual)}</legend>${choices}
<label>${text(labels.why)} <input type="text"></label></fieldset>`;
}

/** Pictures edge to edge as the game would lay them; null leaves a hole. */
function mosaic(rows, width, pixel, caption) {
  const cells = rows.flat().map((source) => (source
    ? `<img src="${text(source)}" alt="" width="${width}">` : "<span></span>")).join("");
  return `<figure class="color${pixel ? " pixel" : ""}"><div class="stage"><div class="tiles" `
    + `style="grid-template-columns:repeat(${rows[0].length},${width}px)">${cells}</div></div>`
    + `<figcaption>${text(caption)}</figcaption></figure>`;
}

/** One map per complete set of joining tiles in a group. */
function maps(list, labels, link, scale) {
  const { joins, pixelSize } = list[0].group ?? {};
  if (!joins) return "";
  const sets = Map.groupBy(list.filter(({ file }) => partOf(file, joins)),
    ({ file }) => partOf(file, joins).set);
  const whole = [...sets].filter(([, tiles]) => tiles.length === NUMBERS[joins].length);
  return whole.map(([name, tiles]) => {
    const byNumber = new Map(tiles.map(({ file }) => [partOf(file, joins).number, link(file)]));
    const width = Number.parseInt(tiles[0].values.size ?? "16", 10) * scale;
    return mosaic(testMap(joins).map((row) => row.map((n) => byNumber.get(n))), width, pixelSize,
      `${labels.map}: ${name}`);
  }).join("");
}

function card(entry, index, labels, link, scale) {
  const { file, wrong, values } = entry;
  const state = entry.approved ? labels.approved : labels.fresh;
  const facts = `<p class="small">${text(labels.measured)}: ${text(Object.entries(values)
    .map(([name, value]) => `${name} ${value}`).join(", ") || "-")}</p>`
    + wrong.map((line) => `<p class="small bad">${text(line)}</p>`).join("");
  let show;
  let question = labels.pictureQuestion;
  if (entry.kind === "sounds") {
    question = labels.soundQuestion;
    show = `<audio controls preload="metadata" data-volume="${entry.volume}"
 aria-label="${text(file)}"${entry.group?.loop ? " loop" : ""} src="${text(link(file))}"></audio>`;
  } else {
    const width = Number.parseInt(values.size ?? "64", 10);
    const image = (size) => `<img src="${text(link(file))}" alt="" ${size}>`;
    const view = (name, caption, body) => `<figure class="${name} ${entry.group?.pixelSize
      ? "pixel" : ""}"><div class="stage">${body}</div><figcaption>${text(caption)}</figcaption>`
      + "</figure>";
    // Pixel art grows by whole numbers; a large painted picture is shown at 512 at most.
    const shown = entry.group?.pixelSize ? width * scale : Math.min(width * scale, 512);
    const full = image(`width="${shown}"`);
    const views = [view("color", labels.color, full), view("gray", labels.gray, full),
      view("shape", labels.shape, image('height="64"') + image('height="32"'))];
    if (entry.group?.tiles) {
      // Large textures are shown smaller, so that nine of them fit the page.
      const side = Math.min(width * scale, 220);
      const source = link(file);
      views.push(mosaic(Array.from({ length: 3 }, () => [source, source, source]), side,
        entry.group.pixelSize, labels.repeated));
    }
    show = `<div class="views">${views.join("")}</div>`;
  }
  return `<article ${entry.approved ? ""
    : `data-file="${text(file)}" data-hash="${entry.hash ?? ""}"`}>
<h3>${text(file)} <span class="small">(${text(state)})</span></h3>${show}${facts}${
    entry.approved ? "" : answers(entry, index, labels, question)}</article>`;
}

/** The quietest sound of a group stays as it is, the others come down to it. */
function matchLoudness(entries) {
  const groups = Map.groupBy(entries.filter(({ kind }) => kind === "sounds"), ({ group }) => group);
  for (const list of groups.values()) {
    const quietest = Math.min(...list.map(({ values }) => values.loudest ?? 0));
    for (const entry of list) {
      const above = (entry.values.loudest ?? quietest) - quietest;
      entry.volume = Number((10 ** (-above / 20)).toFixed(3));
    }
  }
}

export function pageOf(entries, labels, link, scale = 3) {
  const groups = Map.groupBy(entries, ({ group, kind }) => group?.match ?? `${kind}: no group`);
  let index = 0;
  const sections = [...groups].map(([name, list]) => {
    const sorted = list.toSorted((a, b) => Number(b.approved) - Number(a.approved));
    const sound = list[0].kind === "sounds" ? `<p class="small">${text(labels.matched)}</p>` : "";
    return `<section><h2>${text(name)}</h2>${sound}${
      maps(sorted, labels, link, scale)}${sorted.map((entry) =>
      card(entry, index += 1, labels, link, scale)).join("\n")}</section>`;
  });
  return `<!doctype html><html lang="${text(labels.lang)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${text(labels.title)}</title>
<style>${PAGE_CSS}</style></head><body><main><h1>${text(labels.title)}</h1>
<p>${text(labels.note)}</p>
<label>${text(labels.ground)} <input id="ground" type="color" value="#808080"></label>
${sections.join("\n")}
<h2>${text(labels.copy)}</h2><button id="copy" type="button">${text(labels.copy)}</button>
<textarea id="answers" rows="8" readonly aria-label="${text(labels.copy)}"
 data-open="${text(labels.open)}"></textarea></main><script>${PAGE_JS}</script></body></html>\n`;
}

function main(args) {
  const { values, flags } = parseArguments(args,
    { withValue: ["out", "only", "scale", "labels"], plain: ["force"] });
  const scale = Number(flags.scale?.[0] ?? 3);
  if (values.length !== 1 || !flags.out || !(scale > 0 && scale <= 16)) {
    throw new Error("usage: node overview.mjs <style.json> --out <page.html> [--only <pattern>]"
      + " [--scale 3] [--labels <labels.json>] [--force]");
  }
  const style = loadStyle(values[0]);
  const labels = { ...LABELS, ...(flags.labels ? JSON.parse(readText(flags.labels[0])) : {}) };
  const result = inspect(style);
  const entries = result.entries.filter((entry) => entry.approved || !flags.only
    || flags.only.some((pattern) => matches(pattern, entry.file)));
  if (!entries.length) throw new Error("no PNG or WAV to show");
  matchLoudness(entries);
  // The answers name the exact file by the start of its hash, for the license list.
  for (const entry of entries) {
    entry.hash = hashOf(readFileSync(join(style.root, entry.file))).slice(0, 12);
  }
  const page = resolve(flags.out[0]);
  const link = (file) => {
    const target = resolve(style.root, file);
    const way = relative(dirname(page), target);
    // On Windows a file on another drive has no relative path.
    return way === target ? pathToFileURL(target).href
      : way.split(/[\\/]/).map(encodeURIComponent).join("/");
  };
  writeNew(page, pageOf(entries, labels, link, scale), flags.force);
  const fresh = entries.filter((entry) => !entry.approved).length;
  console.log(`${page}\n${fresh} file(s) to judge, ${entries.length - fresh} approved beside them, `
    + `${result.notRun.length} not shown because they are neither PNG nor WAV`);
  return 0;
}

startIf(import.meta.url, "overview page", main);
