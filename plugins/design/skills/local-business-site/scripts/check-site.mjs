// Checks a local business page before it is reported: the JSON-LD parses and holds no
// placeholder, its name, address, phone and opening times are written in the visible text, the
// phone link dials the same number, the page has a language, title, description and viewport,
// images and frames are described, nothing loads from another host (the page's own stylesheets
// included), and every open placeholder is listed.
//
// Start:  node check-site.mjs site/index.html
// Needs:  Node 18 or later. Exit 0 when nothing fails, 1 when something does, 2 on bad input.

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The page is written in UTF-8, so only the entities people still type by hand are decoded.
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–",
  mdash: "—" };
const PLACEHOLDER = /\[TODO ([A-Z_]+)/g; // references/placeholders.md
const TITLE_LIMIT = 60; // longer titles are usually cut in search results

const JSON_LD = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
const OTHER_HOST = /(?:@import\s+(?:url\()?|url\()\s*["']?(?:https?:)?\/\/([^/"')\s]+)/gi; // in CSS

const decode = (text) => text
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
  .replace(/&([a-z]+);/gi, (entity, name) => ENTITIES[name] ?? entity);

const squash = (text) => text.replace(/\s+/g, " ").trim();

/** The body without scripts, styles and tags; each tag becomes `gap`. */
function stripTags(html, gap) {
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  return decode(body.replace(/<!--[\s\S]*?-->/g, gap)
    .replace(/<(script|style|template)[\s\S]*?<\/\1>/gi, gap).replace(/<[^>]+>/g, gap));
}

/** What a visitor reads, as one line. */
export const visibleText = (html) => squash(stripTags(html, " "));

/** Every object in the page's JSON-LD blocks, @graph and nested arrays flattened. */
export function jsonLdNodes(html) {
  const nodes = [];
  for (const [, json] of html.matchAll(JSON_LD)) {
    const walk = (value) => {
      if (Array.isArray(value)) return value.forEach(walk);
      if (value?.["@graph"]) return walk(value["@graph"]);
      if (value && typeof value === "object") nodes.push(value);
    };
    walk(JSON.parse(json));
  }
  return nodes;
}

const digits = (text) => String(text).replace(/\D/g, "");

/**
 * A number shown as 089 1234567 matches +49 89 1234567: the national 0 stands for the code. A
 * number never runs over a line break, so digits in the next cell or item stay apart.
 */
export function phoneShown(telephone, text) {
  const wanted = digits(telephone);
  const shown = text.match(/\+?\d[\d \t\u00a0/().-]{5,}\d/g) ?? [];
  return shown.some((run) => {
    const got = digits(run);
    return got === wanted || (run.trim().startsWith("0") && wanted.endsWith(got.slice(1)));
  });
}

/** 07:00 is also accepted as 7:00 or 7.00 in the visible text. */
export function timeShown(time, text) {
  const [hours, minutes] = String(time).split(":");
  return new RegExp(`(^|\\D)0?${Number(hours)}[:.]${minutes}(\\D|$)`).test(text);
}

/** `styles`: the text of the page's own stylesheets, searched for fonts from other hosts. */
export function check(html, styles = "") {
  const problems = [];
  const text = visibleText(html);
  let nodes = [];
  try {
    nodes = jsonLdNodes(html);
  } catch (error) {
    problems.push(`JSON-LD does not parse: ${error.message}`);
  }
  const business = nodes.find((node) => node.address || node.telephone);
  const bothOpen = text.includes("[TODO ADDRESS") && text.includes("[TODO PHONE");
  if (!business && !bothOpen) problems.push("no JSON-LD node with the business's address or telephone");
  if ([...html.matchAll(JSON_LD)].some(([, json]) => json.includes("[TODO"))) {
    problems.push("JSON-LD holds a placeholder: leave the property out instead");
  }
  if (business) {
    const address = business.address ?? {};
    const shownValues = { name: business.name, streetAddress: address.streetAddress,
      postalCode: address.postalCode, addressLocality: address.addressLocality };
    for (const [key, value] of Object.entries(shownValues)) {
      if (value && !text.includes(squash(String(value)))) {
        problems.push(`${key} "${value}" is in the JSON-LD but not in the visible text`);
      }
    }
    if (business.telephone) {
      if (!phoneShown(business.telephone, stripTags(html, "\n"))) {
        problems.push(`telephone ${business.telephone} is not in the visible text`);
      }
      const links = [...html.matchAll(/href=["']tel:([^"']+)["']/gi)].map(([, number]) => number);
      if (!links.some((number) => digits(number) === digits(business.telephone))) {
        problems.push(`no tel: link dials ${business.telephone}`);
      }
    }
    const hours = [business.openingHoursSpecification, business.specialOpeningHoursSpecification]
      .flat().filter(Boolean);
    for (const { opens, closes } of hours) {
      if (opens === "00:00" && ["00:00", "23:59"].includes(closes)) continue; // closed, or 24 h
      for (const time of [opens, closes].filter(Boolean)) {
        if (!timeShown(time, text)) {
          problems.push(`opening time ${time} is not in the visible text`);
        }
      }
    }
  }

  const title = squash(decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ""));
  if (!title) problems.push("no <title>");
  else if (title.length > TITLE_LIMIT) {
    problems.push(`title has ${title.length} characters, over ${TITLE_LIMIT}`);
  }
  const description = html.match(/<meta[^>]*name=["']description["'][^>]*>/i)?.[0] ?? "";
  if (!/\scontent=["'][^"'\s]/i.test(description)) problems.push("no meta description");
  const hrefs = [...html.matchAll(/\shref=["']([^"']*)/gi)].map(([, href]) => href);
  if ([title, description, ...hrefs].some((value) => value.includes("[TODO"))) {
    problems.push("a placeholder in the title, the description or a link: leave it out instead");
  }
  if (!/<html[^>]*\slang=["'][a-z]/i.test(html)) problems.push("<html> has no lang");
  if (!/<meta[^>]*name=["']viewport["']/i.test(html)) problems.push("no meta viewport");
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\salt=/i.test(tag)) problems.push(`image without alt: ${tag}`);
    if (!/\swidth=/i.test(tag) || !/\sheight=/i.test(tag)) {
      problems.push(`image without width and height: ${tag}`);
    }
  }
  for (const [tag] of html.matchAll(/<iframe\b[^>]*>/gi)) {
    if (!/\stitle=/i.test(tag)) problems.push(`frame without title: ${tag}`);
  }
  const loads = /<(?:script|link|img|iframe)\b[^>]*\s(?:src|href)=["'](?:https?:)?\/\/([^/"']+)/gi;
  for (const [tag, host] of html.matchAll(loads)) {
    if (!/rel=["'](?:canonical|alternate)/i.test(tag)) {
      problems.push(`loads from another host: ${host}`);
    }
  }
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(([, s]) => s).join("\n");
  for (const [, host] of (css + styles).matchAll(OTHER_HOST)) {
    problems.push(`CSS loads from another host: ${host}`);
  }

  const placeholders = [...text.matchAll(PLACEHOLDER)].map(([, type]) => type);
  return { problems, placeholders };
}

// Real paths, because the folder of the skill may be reached through a link.
const started = process.argv[1];
const self = realpathSync(fileURLToPath(import.meta.url));
if (started && existsSync(started) && realpathSync(started) === self) {
  const [file] = process.argv.slice(2);
  if (!file) {
    console.error("usage: node check-site.mjs <page.html>");
    process.exit(2);
  }
  const html = readFileSync(file, "utf8");
  const sheets = [...html.matchAll(/<link[^>]*rel=["']stylesheet["'][^>]*>/gi)]
    .map(([tag]) => tag.match(/href=["']([^"'?#]+)/i)?.[1])
    .filter((href) => href && !/^(?:https?:)?\/\//i.test(href))
    .map((href) => join(dirname(file), href)).filter((path) => existsSync(path));
  const styles = sheets.map((path) => readFileSync(path, "utf8")).join("\n");
  const { problems, placeholders } = check(html, styles);
  for (const problem of problems) console.log(`FAIL  ${problem}`);
  const tally = new Map();
  for (const type of placeholders) tally.set(type, (tally.get(type) ?? 0) + 1);
  const counts = [...tally].map(([type, n]) => `${type} ×${n}`).join(", ");
  console.log(`Open placeholders: ${placeholders.length}${counts ? ` (${counts})` : ""}`);
  console.log(problems.length ? `${problems.length} problem(s)` : "OK");
  process.exit(problems.length ? 1 : 0);
}
