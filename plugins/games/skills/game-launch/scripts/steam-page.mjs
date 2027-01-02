// The parts of a Steam page that no other store has: media in the long text, tags, and what the
// screenshots show. store-check.mjs calls this.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readMedia } from './media.mjs';

// Valve's pages of 1 January 2027, see SOURCES.md. Megabytes are counted as 1,000,000 bytes,
// the stricter reading: Valve does not say which it means.
const MB = 1_000_000;
const LIMITS = { picture: 5 * MB, together: 15 * MB, width: 4096, seconds: 12 };
const PICTURES = new Set(['png', 'jpeg', 'gif', 'webp']);
const SHOWS = ['gameplay', 'menu', 'concept art', 'cinematic'];
const inMB = (bytes) => (bytes / MB).toFixed(2);

function checkOne(found, name, bytes) {
  const media = readMedia(bytes);
  if (!found.expect(media, `${name} is no PNG, JPG, GIF, WEBP, MP4 or WEBM, or breaks off`)) {
    return 0;
  }
  const { type, width, seconds } = media;
  const picture = PICTURES.has(type);
  found.expect(!picture || bytes.length < LIMITS.picture,
    `${name} has ${inMB(bytes.length)} MB, a picture or GIF must stay under 5`);
  found.expect(!(width > LIMITS.width), `${name} is ${width} wide, allowed are ${LIMITS.width}`);
  found.expect(!(seconds > LIMITS.seconds),
    `${name} runs ${seconds?.toFixed(2)} seconds, allowed are ${LIMITS.seconds}`);
  if (seconds === undefined) found.notRun.push(`${name}: its length could not be read`);
  return picture ? bytes.length : 0;
}

function checkDescriptionMedia(found, folder, { about = '', aboutMedia = [] }) {
  const shown = [...String(about).matchAll(/\[(?:img|video)\b/gi)].length;
  found.expect(shown <= aboutMedia.length, `steam: about shows ${shown} picture(s) or clip(s), `
    + `"aboutMedia" lists ${aboutMedia.length}: list them all`);
  let together = 0;
  for (const entry of aboutMedia) {
    const file = path.resolve(folder, entry);
    const name = `steam: aboutMedia: ${entry}`;
    if (!found.expect(existsSync(file), `${name} does not exist`)) continue;
    together += checkOne(found, name, readFileSync(file));
  }
  found.expect(together < LIMITS.together, `steam: aboutMedia: pictures and GIFs have `
    + `${inMB(together)} MB together, they must stay under 15`);
}

function checkTags(found, { tags = [] }) {
  const names = tags.map((tag) => String(tag).trim().toLowerCase());
  const different = new Set(names.filter(Boolean)).size;
  found.expect(different >= 5, `steam: ${different} tag(s), Steam wants at least 5`);
  found.expect(different === names.length, 'steam: a tag is empty or listed twice');
  if (names.length > 20) {
    found.hints.push(`steam: ${names.length} tags, only the first 20 count`);
  }
}

/** Needs the long form of a screenshot entry; without it the contents stay unchecked. */
function checkScreenshots(found, { images }) {
  const shots = [images?.screenshots ?? []].flat();
  if (shots.length === 0) return;
  if (!shots.every((shot) => typeof shot === 'object' && shot !== null)) {
    found.hints.push('steam: screenshots: not said what each shows, so 5 of gameplay and 4 for '
      + 'all ages were not counted');
    return;
  }
  const unknown = shots.find(({ shows }) => !SHOWS.includes(shows));
  found.expect(!unknown,
    `steam: screenshots: ${unknown?.file} needs "shows": ${SHOWS.join(', ')}`);
  const play = shots.filter(({ shows }) => shows === 'gameplay').length;
  found.expect(play >= 5, `steam: screenshots: ${play} show gameplay, Steam wants 5`);
  const forAll = shots.filter(({ allAges }) => allAges === true).length;
  if (forAll < 4) {
    found.hints.push(`steam: screenshots: ${forAll} marked for all ages, Steam advises 4: with `
      + 'fewer the game is shown in fewer places');
  }
  if (shots.slice(0, 4).some(({ shows }) => shows !== 'gameplay')) {
    found.hints.push('steam: screenshots: the first four should all show play (judgment)');
  }
}

export function checkSteamPage(found, folder, entry) {
  checkDescriptionMedia(found, folder, entry);
  checkTags(found, entry);
  checkScreenshots(found, entry);
}
