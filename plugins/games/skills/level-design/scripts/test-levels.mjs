// Small levels for the tests: a start and a goal with one link between them.
//
// Start:  not started alone; the *.test.mjs files beside it import it.
// Needs:  nothing. Reads and writes no files.

export const box = (id, x, y, extra = {}) => ({ id, at: [x, y, 0], size: [8, 1, 8], ...extra });

// Start and goal with one link between them; `gap` is measured edge to edge.
export function pair(link, { gap = 0, rise = 0, ...level } = {}) {
  return { engine: "roblox", start: "a", goal: "b",
    nodes: [box("a", 0, 0), box("b", 8 + gap, rise)],
    links: [{ from: "a", to: "b", ...link }], ...level };
}
