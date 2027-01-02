// Checks an HTML deck built from deck-template.html: lists the titles in order for the title-only
// read, counts on-screen and spoken words per slide, finds missing notes, alt text and language,
// lists placeholders for missing data, and estimates the speaking time against the slot.
//
// Start:  node deck-check.mjs deck.html [--minutes 10] [--words 30]
// Needs:  Node 18 or later. Exit 0 when nothing fails, 1 on a problem, 2 on bad input.
//
// It reads the template's structure (section.slide, one h1 or h2, aside.notes) with patterns,
// not a full HTML parser, so a deck in another structure needs its own check. Chart text inside
// an <svg> is not counted as on-screen words; table cells are.

import { existsSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const WORDS_PER_MINUTE = 130; // speaking pace for notes read aloud
const MINUTES_PER_SLIDE = 1.5; // live talk, used when a slide has no notes
const SLOT_SHARE = 0.8; // the rest of the slot is left for questions, delays and the start
const TOPIC_WORDS = 4; // a shorter title is most likely a topic, not a statement

const text = (html) => html
  .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&[a-z#0-9]+;/gi, " ")
  .replace(/\s+/g, " ")
  .trim();
const words = (html) => text(html).split(" ").filter(Boolean).length;
const SOURCE = /<([a-z]+)\b[^>]*class="[^"]*\bsource\b[^>]*>[\s\S]*?<\/\1>/gi;
const firstMatch = (html, pattern) => html.match(pattern)?.[0] ?? "";

export function check(html, { minutes = 0, words: limit = 30 } = {}) {
  const problems = [];
  if (!/<html\b[^>]*\blang="[^"]+"/i.test(html)) problems.push("deck: <html> has no lang");
  const sections = html.match(/<section\b[^>]*class="[^"]*\bslide\b[^"]*"[\s\S]*?<\/section>/gi);
  if (!sections) return { slides: [], problems: ["deck: no <section class=\"slide\"> found"] };

  const slides = sections.map((section, i) => {
    const place = `slide ${i + 1}`;
    const heading = firstMatch(section, /<h[12]\b[\s\S]*?<\/h[12]>/i);
    const notes = firstMatch(section, /<aside\b[^>]*class="[^"]*\bnotes\b[\s\S]*?<\/aside>/i);
    const sources = section.match(SOURCE) ?? [];
    const body = [heading, notes, ...sources]
      .reduce((rest, part) => rest.replace(part, " "), section);
    const slide = {
      title: text(heading),
      bodyWords: words(body),
      notesWords: words(notes),
      missing: [...section.matchAll(/\[missing:[^\]]*]/gi)].map((match) => match[0]),
    };
    if (!slide.title) problems.push(`${place}: no h1 or h2 title`);
    else if (slide.title.split(" ").length < TOPIC_WORDS) {
      problems.push(`${place}: "${slide.title}" reads like a topic; write the claim`);
    }
    if (slide.bodyWords > limit) {
      problems.push(`${place}: ${slide.bodyWords} words on screen, more than ${limit}`);
    }
    if (!slide.notesWords) problems.push(`${place}: no speaker notes`);
    if (/<img\b(?![^>]*\balt=)[^>]*>/i.test(section)) {
      problems.push(`${place}: an <img> has no alt`);
    }
    if (/<svg\b(?![^>]*\b(?:aria-label|aria-labelledby|aria-hidden)=)[^>]*>/i.test(section)) {
      problems.push(`${place}: an <svg> has no accessible name`);
    }
    return slide;
  });

  const spoken = slides.reduce((sum, slide) =>
    sum + (slide.notesWords ? slide.notesWords / WORDS_PER_MINUTE : MINUTES_PER_SLIDE), 0);
  if (minutes && spoken > minutes * SLOT_SHARE) {
    problems.push(`deck: about ${spoken.toFixed(1)} min spoken, more than ${SLOT_SHARE * 100} % of `
      + `the ${minutes}-minute slot; cut a claim`);
  }
  return { slides, spoken, problems };
}

function main(args) {
  const file = args.find((arg, i) => !arg.startsWith("--") && !args[i - 1]?.startsWith("--"));
  const option = (name) => Number(args[args.indexOf(name) + 1]);
  const settings = {
    minutes: args.includes("--minutes") ? option("--minutes") : 0,
    words: args.includes("--words") ? option("--words") : 30,
  };
  if (!file || Number.isNaN(settings.minutes) || Number.isNaN(settings.words)) {
    console.error("Start: node deck-check.mjs deck.html [--minutes 10] [--words 30]");
    return 2;
  }
  const { slides, spoken, problems } = check(readFileSync(file, "utf8"), settings);
  slides.forEach((slide, i) => console.log(`${i + 1}. ${slide.title}`
    + `  (${slide.bodyWords} on screen, ${slide.notesWords} in notes)`));
  if (slides.length) {
    console.log(`\nAbout ${spoken.toFixed(1)} min spoken in ${slides.length} slides.`);
  }
  const missing = slides.flatMap((slide) => slide.missing);
  if (missing.length) console.log(`Placeholders: ${missing.join(", ")}`);
  problems.forEach((problem) => console.log(`PROBLEM ${problem}`));
  return problems.length ? 1 : 0;
}

// Real paths, because the folder of the skill may be reached through a link.
const started = process.argv[1];
const self = realpathSync(fileURLToPath(import.meta.url));
if (started && existsSync(started) && realpathSync(started) === self) {
  process.exitCode = main(process.argv.slice(2));
}
