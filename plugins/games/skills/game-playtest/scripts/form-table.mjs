// Reads a table of answers or events.
// Not started by itself.
import { plain, Unusable } from './check-output.mjs';

/** Finds the separator in the first line, outside of quotes. */
function separatorOf(text) {
  const titles = text.replace(/"(?:[^"]|"")*"/g, '').split(/\r?\n/, 1)[0];
  const count = (mark) => titles.split(mark).length;
  return [',', ';', '\t'].reduce((best, mark) => (count(mark) > count(best) ? mark : best));
}

/** Splits the text into rows of cells; quoted cells may hold separators and line breaks. */
function cellsOf(text, separator) {
  const cell = new RegExp(`("(?:[^"]|"")*"|[^"${separator}\\r\\n][^${separator}\\r\\n]*|)`
    + `(${separator}|\\r?\\n|\\r|$)`, 'y');
  const rows = [[]];
  while (cell.lastIndex < text.length) {
    const match = cell.exec(text);
    if (!match) throw new Unusable(`row ${rows.length} of the table has a broken quote`);
    const [, value, end] = match;
    const quoted = value.startsWith('"');
    const inner = quoted ? value.slice(1, -1).replaceAll('""', '"') : value;
    rows.at(-1).push(plain(inner));
    if (end === '') return rows;
    if (end !== separator) rows.push([]);
  }
  // a separator at the very end still opens one empty cell
  if (text.endsWith(separator)) rows.at(-1).push('');
  return rows;
}

/** Returns the titles and the rows as maps; `row` counts like a spreadsheet, titles first. */
export function parseTable(text, file) {
  const [head, ...body] = cellsOf(text, separatorOf(text));
  const seen = new Map();
  const titles = head.map((title) => {
    seen.set(title, (seen.get(title) ?? 0) + 1);
    return seen.get(title) > 1 ? `${title} (${seen.get(title)})` : title;
  });
  const rows = body
    .map((cells, index) => ({ row: index + 2, cells }))
    .filter(({ cells }) => cells.some((cell) => cell !== ''));
  const broken = rows.find(({ cells }) => cells.length !== titles.length);
  if (broken) {
    throw new Unusable(`${file} row ${broken.row} has ${broken.cells.length} cells,`
      + ` the titles have ${titles.length}`);
  }
  if (rows.length === 0) throw new Unusable(`${file} holds no rows`);
  return {
    titles,
    rows: rows.map(({ row, cells }) => ({
      row, cells: new Map(cells.map((value, index) => [titles[index], value])),
    })),
  };
}
