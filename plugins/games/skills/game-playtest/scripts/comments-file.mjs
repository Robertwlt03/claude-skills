// The file with one comment per line that form-report.mjs writes and the other checks read.
// Not started by itself.
export const COMMENTS_HEAD = 'person | question | comment';

export const isComments = (lines) => lines[0]?.trim() === COMMENTS_HEAD;

/** Who wrote the comment on this line; null if the file is not a comments file. */
export function ownerOf(lines, line) {
  if (!isComments(lines) || line < 2) return null;
  return (lines[line - 1] ?? '').split(' | ')[0].trim();
}
