// Writes down what is on the sheets of video-sheets.mjs: the true time of every tile, the hints
// and what the sheets cannot show. Not started by itself.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { clock } from './video-plan.mjs';

const MAX_LINES = 18;
const LOOK_FIRST = 'STOP: a person looks at every sheet for faces, names and chat'
  + ' before an AI opens one';

export const hundredth = (value) => Math.round(value * 100) / 100;

export const sheetName = (group, sheet) => (
  `${group.name}-${String(sheet + 1).padStart(2, '0')}.png`);

function tilesOf({ sides, pairs, perSheet, layout }) {
  return sides[0].picked.map(({ wanted, frame }, index) => {
    const place = { sheet: Math.floor(index / perSheet) + 1 };
    const slot = index % perSheet;
    if (pairs) {
      return {
        ...place, row: slot + 1, fromEvent: hundredth(pairs[index].offset),
        before: hundredth(frame.time), after: hundredth(sides[1].picked[index].frame.time),
      };
    }
    return {
      ...place, row: Math.floor(slot / layout.columns) + 1, column: (slot % layout.columns) + 1,
      time: hundredth(frame.time), wanted: hundredth(wanted),
    };
  });
}

const signed = (offset) => `${offset < 0 ? '-' : '+'}${Math.abs(offset).toFixed(2)} s`;

function rowsOf(tiles) {
  if (tiles[0].fromEvent !== undefined) {
    return tiles.map(({ row, fromEvent, before, after }) => `  row ${row}: ${signed(fromEvent)}`
      + ` from the event | left, before: ${clock(before)} | right, after: ${clock(after)}`);
  }
  return [...Map.groupBy(tiles, ({ row }) => row)].map(([row, inRow]) => (
    `  row ${row}: ${inRow.map(({ time }) => clock(time)).join(' | ')}`));
}

export function describe(group) {
  const { layout: { width, height, columns, rows, tokens }, title, sheets } = group;
  const tiles = tilesOf(group);
  return Array.from({ length: sheets }, (_, sheet) => {
    const inSheet = tiles.filter((tile) => tile.sheet === sheet + 1);
    return {
      file: sheetName(group, sheet), title, width, height, columns, rows, tokens,
      tiles: inSheet.map(({ sheet: _sheet, ...tile }) => tile),
      lines: rowsOf(inSheet),
    };
  });
}

/** What the sheets do not show, said where the reader of the list cannot miss it. */
export function notesOf(options, groups, recordings, hints) {
  const gap = ({ picked }) => Math.max(0, ...picked.slice(1)
    .map(({ frame }, index) => frame.time - picked[index].frame.time));
  const widest = Math.max(...groups.flatMap(({ sides }) => sides.map(gap)));
  const rates = recordings.map(({ rate }) => rate.toFixed(1)).join(' and ');
  return [
    `unseen between two tiles: up to ${widest.toFixed(2)} s`
      + ` (the recording holds ${rates} pictures a second)`,
    ...groups.filter(({ outside }) => outside > 0).map(({ outside }) => `${outside} distance(s)`
      + ' from the event lie outside one recording and are left out on both sides'),
    ...(new Set(recordings.map(({ width, height }) => `${width}x${height}`)).size > 1
      ? ['the two recordings have different sizes: sizes on the sheet are not comparable'] : []),
    ...(hints?.length
      ? ['a hint is no fault: a pause, a fade or one small moving figure looks the same'] : []),
    'a gray tile is empty; the sound is on no sheet',
    options.whose === 'tester' ? LOOK_FIRST
      : 'an AI that opens a sheet sends it to its service: look for names and chat first',
  ];
}

const hintLine = ({ kind, from, to }) => `hint: ${kind} ${clock(from)} to ${clock(to)}`
  + ` (${(to - from).toFixed(1)} s)`;

export function verdictOf({ failures, notRun }) {
  if (failures.length > 0) return 'FAIL';
  return notRun.length > 0 ? 'NOT RUN' : 'PASS';
}

export function save(options, result) {
  const log = join(options.folder, `${options.mode}.txt`);
  const { sheets, hints, failures, notRun, notes, total } = result;
  const verdict = verdictOf(result);
  const passed = total - failures.length;
  const head = `${verdict}  video sheets (times checked, game not judged)  ${passed}/${total}`;
  writeFileSync(log, `${[head,
    ...failures.map(({ message }) => message), ...notRun.map((what) => `not run: ${what}`),
    '', ...sheets.flatMap(({ file, title, tokens, lines }) => [
      `${file}  ${title}, about ${tokens} tokens`, ...lines]),
    '', ...hints.map(hintLine), ...notes].join('\n')}\n`);
  const saved = {
    tool: 'video-sheets', engine: null, engineVersion: null, verdict, passed,
    minimum: 1, ...result, log,
    sheets: sheets.map(({ lines: _lines, ...sheet }) => sheet),
  };
  writeFileSync(join(options.folder, `${options.mode}.json`),
    `${JSON.stringify(saved, null, 2)}\n`);
  return { head, log };
}

export function linesFor({ failures, notRun, sheets, hints, tokens, notes }) {
  const first = [...failures.map(({ message }) => message),
    ...notRun.map((what) => `not run: ${what}`),
    `${sheets.length} sheet(s), about ${tokens} tokens to look at all of them`];
  const free = MAX_LINES - notes.length - 1;
  const lines = [...first, ...hints.map(hintLine)];
  const shown = lines.length > free
    ? [...lines.slice(0, free), `and ${lines.length - free} more, see the list`] : lines;
  return [...shown, ...notes];
}
