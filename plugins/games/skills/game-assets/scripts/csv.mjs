// Reads and writes the license list: comma or semicolon, quotes, line breaks inside quotes.
export const COLUMNS = ["file", "source", "author", "license", "url", "ai_used", "ai_tool",
  "changes", "checked_on", "ok", "ai_input_allowed"];
// Added on 1 January 2027. A list without them is still read, but it cannot pass.
export const NEWER = ["sha256", "style_version", "made_from", "no_sale_in"];

/** The list as it stands: its separator, its column names and its rows of cells with their line. */
export function parseCsv(text) {
  const separator = (/^[^\n]*/.exec(text)[0].match(/;/g) ?? []).length > 4 ? ";" : ",";
  const rows = [];
  let [cells, cell, quoted, line, started] = [[], "", false, 1, 1];
  const closeRow = () => {
    cells.push(cell.trim());
    if (cells.some(Boolean)) rows.push({ line: started, cells });
    [cells, cell] = [[], ""];
  };
  for (let i = 0; i < text.length; i += 1) {
    const sign = text[i];
    if (sign === "\n") line += 1;
    if (quoted) {
      if (sign !== '"') cell += sign;
      else if (text[i + 1] === '"') cell += text[i += 1];
      else quoted = false;
    } else if (sign === '"') quoted = true;
    else if (sign === separator) {
      cells.push(cell.trim());
      cell = "";
    } else if (sign === "\n") {
      closeRow();
      started = line;
    } else cell += sign;
  }
  closeRow();
  if (quoted) throw new Error("a quote is opened and never closed");
  const [head, ...body] = rows;
  const names = head?.cells.map((name) => name.toLowerCase()) ?? [];
  const missing = COLUMNS.filter((name) => !names.includes(name));
  if (missing.length) throw new Error(`the list lacks the columns ${missing.join(", ")}`);
  return { separator, names, rows: body };
}

/** One object per row. Columns that the list does not have stay undefined. */
export function rowsFrom({ names, rows }) {
  return rows.map(({ line, cells }) => ({ line, width: cells.length, wanted: names.length,
    ...Object.fromEntries(names.map((name, i) => [name, cells[i] ?? ""])) }));
}
export const readCsv = (text) => rowsFrom(parseCsv(text));

export function csvText({ separator, names, rows }) {
  const write = (cell) => (new RegExp(`["\n\r${separator}]`).test(cell)
    ? `"${cell.replaceAll('"', '""')}"` : cell);
  return `${[names, ...rows.map(({ cells }) => cells)]
    .map((cells) => cells.map(write).join(separator)).join("\n")}\n`;
}
