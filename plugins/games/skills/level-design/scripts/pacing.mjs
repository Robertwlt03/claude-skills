// Reads the beats along the fastest route: is a skill taught before it is tested, and does a rest
// come before each peak? It only warns. Order on paper says nothing about how a level feels.
//
// Start:  not started alone; reach.mjs check uses it when nodes have "intensity", "teaches" or
//         "tests".
// Needs:  the level and the route as reach.mjs has worked them out. Reads and writes no files.

const named = (list) => list.map((node) => node.id).join(", ");

function untaught(level, walked) {
  const warned = new Set();
  return walked.flatMap((node, i) => (node.tests ?? []).flatMap((skill) => {
    const before = walked.slice(0, i + 1).some((stop) => stop.teaches?.includes(skill));
    if (before || warned.has(skill)) return [];
    warned.add(skill);
    const teachers = [...level.nodes.values()].filter((other) => other.teaches?.includes(skill));
    const later = teachers.filter((other) => walked.includes(other));
    const aside = teachers.length ? `only at ${named(teachers)}, beside the fastest route`
      : "nowhere";
    const where = later.length ? `only later, at ${named(later)}` : aside;
    return [`WARNING pacing  ${node.id} tests "${skill}", which is taught ${where}`];
  }));
}

function unrested({ limits }, walked) {
  const warnings = [];
  let last = null; // the peak since which nobody could rest
  for (const node of walked) {
    const peak = node.intensity >= limits.peak;
    if (peak && last) {
      warnings.push(`WARNING pacing  ${node.id} is a peak (${node.intensity}) with no rest `
        + `since the peak at ${last.id}`);
    }
    if (peak) last = node;
    else if (node.rest || node.intensity <= limits.calm) last = null;
  }
  return warnings;
}

/** Warnings and remarks for the output; never a finding. */
export function checkPacing(level, route) {
  const beats = [...level.nodes.values()]
    .filter((node) => node.intensity !== undefined || node.teaches || node.tests);
  if (!beats.length) return [];
  if (!route.length) return ["Pacing was NOT checked: there is no route from start to goal."];
  const walked = [level.nodes.get(level.start), ...route.map((move) => move.to)];
  const aside = beats.filter((node) => !walked.includes(node));
  const skipped = aside.length
    ? [`Pacing was read along the fastest route only, without ${named(aside)}.`] : [];
  return [...untaught(level, walked), ...unrested(level, walked), ...skipped];
}
