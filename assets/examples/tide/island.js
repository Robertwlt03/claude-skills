// Tidewright: what stands on the map. Every wall, stair, tower and tree, in one still geometry plus the parts that move.
window.ISLAND = (T, map, onTriangle) => {
  "use strict";
  const { Mason, KIND } = window.KIT(T, onTriangle);
  const C = {
    chalk: "#FBF5EC", lime: "#F1E4D6", sand: "#E9CDBB", rose: "#DDAE9C", ochre: "#E3B173", honey: "#EDCB97",
    slate: "#33586A", teal: "#4C8587", ink: "#2C3658", leaf: "#3E6F69", leaf2: "#2F5C5F", glass: "#36406A", red: "#E2492B", white: "#FFFAF2"
  };
  // heights: seabed, highest tide of the level, top of the dikes, first terrace
  const Y = { bed: -.7, high: -.15, dike: 0, quay: .22, floor: -3 };
  const wx = x => (x - map.w / 2) / 100, wz = y => (y - map.h / 2) / 100;
  const place = id => { const [x, y, hw, hd] = map.nodes[id]; return { x: wx(x), z: wz(y), w: hw / 50, d: hd / 50 }; };
  const still = new Mason(), Q = Math.PI / 2;

  // ---- vocabulary ----
  const blind = (x, z, w, d, y, h, color, wide = .15, sides = [0, 1, 2, 3]) => { // a row of blind arches in front of a wall, on some sides
    for (const s of sides) {
      const long = s % 2 ? d : w, off = (s % 2 ? w : d) / 2 - .011, [i, j] = [[0, 1], [1, 0], [0, -1], [-1, 0]][s], n = Math.max(1, Math.round(long / wide));
      still.at(x + i * off, y, z + j * off, s % 2 ? Q : 0, () => still.arcade(long, h, .022, n, long / n * .62, h * .8, color));
    }
  };
  const terrace = (x, z, w, d, y0, y1, color = C.lime, arches = 0) => {
    const h = y1 - y0 - .02, inset = arches ? .056 : .026;
    still.box(x, y0, z, w - inset, h, d - inset, arches ? C.sand : color, .005).box(x, y1 - .02, z, w, .02, d, C.chalk, .005);
    if (arches) blind(x, z, w - .02, d - .02, y0, h, color, arches);
  };
  const parapet = (x, z, w, d, y, sides, color = C.chalk) => { // a low wall on some sides: n e s w
    const t = .026, h = .07;
    if (sides.includes("n")) still.box(x, y, z - d / 2 + t, w - t, h, t, color, .004);
    if (sides.includes("s")) still.box(x, y, z + d / 2 - t, w - t, h, t, color, .004);
    if (sides.includes("e")) still.box(x + w / 2 - t, y, z, t, h, d - t, color, .004);
    if (sides.includes("w")) still.box(x - w / 2 + t, y, z, t, h, d - t, color, .004);
  };
  const dome = (r, h) => [[r * 1.02, 0], ...Array.from({ length: 15 }, (_, i) => { const a = (i + 1) / 15 * Q; return [r * 1.02 * Math.cos(a) ** .82, h * (.86 * Math.sin(a) + .14 * (i + 1) / 15)]; })];
  const spire = (w, h) => [[w * 1.2, 0], [w * 1.2, .018], [w * .96, h * .12], [w * .62, h * .42], [0, h]];
  const FACES = [[0, 0, 1, 0], [1, 1, 0, Q], [2, 0, -1, 0], [3, -1, 0, Q]];

  function belfry(x, y, z, w, h, color, open = .56) { // four walls with one arch each, you see through them
    for (const [, i, j, turn] of FACES) still.at(x + i * (w / 2 - .016), y, z + j * (w / 2 - .016), turn, () => still.arcade(w, h, .032, 1, w * open, h * .8, color));
    still.box(x, y - .012, z, w + .035, .024, w + .035, C.chalk, .005).box(x, y + h, z, w + .05, .024, w + .05, C.chalk, .005);
  }
  function tower(x, y, z, w, h, { color = C.chalk, top = "spire", roof = C.slate, rows = 2, bell = .3, tall = 1 } = {}) {
    still.box(x, y, z, w + .06, .045, w + .06, C.chalk).square(x, y + .04, z, [[w, 0], [w * .92, h - .04]], color);
    for (let i = 1; i <= rows; i++) {
      const k = i / (rows + 1), at = y + h * k, wide = w * (1 - .08 * k);
      still.box(x, at, z, wide + .022, .016, wide + .022, C.chalk, .004);
      still.at(x, 0, z, 0, () => still.windows(wide / 2 + .002, at - h / (rows + 1) * .62, w * .15, Math.min(.15, h / (rows + 1) * .42), C.glass, C.chalk));
    }
    const up = y + h, s = w * .92;
    still.box(x, up - .03, z, s + .04, .03, s + .04, C.chalk, .005);
    if (bell) belfry(x, up + .01, z, s, bell, color);
    const eave = up + (bell ? bell + .034 : 0);
    if (top === "spire") { still.square(x, eave, z, spire(s, w * 2.5 * tall), roof); still.finial(x, eave + w * 2.5 * tall - .04, z, .2, C.honey); return eave + w * 2.5 * tall; }
    if (top === "dome") {
      const r = s * .43, drum = .11;
      still.turned(x, eave, z, [[r, 0], [r, drum]], color, 32).turned(x, eave + drum, z, [[r + .02, 0], [r + .02, .016], [r, .016]], C.chalk, 32);
      still.turned(x, eave + drum + .016, z, dome(r, r * 1.35), roof, 36); still.finial(x, eave + drum + r * 1.35, z, .19, C.honey);
      return eave + drum + r * 1.35;
    }
    parapet(x, z, s + .03, s + .03, eave, "nesw");
    return eave;
  }
  function round(x, y, z, r, h, { color = C.honey, roof = C.teal, top = "cone", rows = 3 } = {}) {
    still.turned(x, y, z, [[r + .03, 0], [r + .03, .04], [r, .05], [r * .93, h - .06], [r + .02, h - .03], [r + .02, h], [0, h]], color, 40);
    for (let i = 0; i < rows; i++) for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + i * .52, yy = y + h * (i + .62) / (rows + .7) - .1, rr = r * (1 - .07 * (yy - y) / h); still.window(x + Math.cos(a) * rr, yy, z - Math.sin(a) * rr, a, r * .26, .13, C.glass); }
    if (top === "cone") still.turned(x, y + h, z, [[r * 1.24, 0], [r * 1.24, .014], [r * .92, r * .42], [r * .5, r * 1.6], [0, r * 3.3]], roof, 40);
    else still.turned(x, y + h, z, dome(r * .98, r * 1.3), roof, 40);
    still.finial(x, y + h + r * (top === "cone" ? 3.3 : 1.3) - .03, z, .18, C.honey);
  }
  function hall(x, y, z, w, d, h, turn, { color = C.honey, roof = C.slate, arches = 0 } = {}) { // long house with a gabled roof along x
    still.at(x, y, z, turn, () => {
      still.box(0, 0, 0, w + .05, .035, d + .05, C.chalk);
      if (arches) for (const s of [-1, 1]) still.at(0, .03, s * (d / 2 - .015), 0, () => still.arcade(w, h - .03, .03, arches, w / arches * .56, h * .74, color));
      still.box(0, .03, 0, w - (arches ? .012 : 0), h - .03, d - (arches ? .1 : 0), arches ? C.sand : color, .004);
      if (!arches) { const n = Math.max(1, Math.round(w / .19)); for (let i = 0; i < n; i++) for (const s of [0, 2]) still.window((i + .5 - n / 2) * w / n, h * .42, (s ? 1 : -1) * (-d / 2 - .001), s ? -Q : Q, .05, h * .36, C.glass, true, C.chalk); }
      still.box(0, h, 0, w + .05, .022, d + .06, C.chalk, .005);
      const rise = d * .52, gable = new T.Shape([[-d / 2 - .02, 0], [d / 2 + .02, 0], [0, rise]].map(p => new T.Vector2(...p)));
      still.at(0, h + .02, 0, Q, () => still.plate(gable, w + .03, roof));
      for (const s of [-1, 1]) still.window(s * (w / 2 + .001), h * .4, 0, s > 0 ? 0 : Math.PI, .07, h * .42, C.glass, true, C.chalk);
    });
  }
  function loggia(x, y, z, w, d, h, turn, n, m, roof) { // open arcade on slender piers
    still.at(x, y, z, turn, () => {
      for (const s of [-1, 1]) {
        still.at(0, 0, s * (d / 2 - .014), 0, () => still.arcade(w, h, .028, n, w / n * .74, h * .82, C.chalk));
        still.at(s * (w / 2 - .014), 0, 0, Q, () => still.arcade(d, h, .028, m, d / m * .74, h * .82, C.chalk));
      }
      still.box(0, h, 0, w + .05, .026, d + .05, C.chalk);
      if (roof) still.turned(0, h + .026, 0, dome(Math.min(w, d) * .4, Math.min(w, d) * .5), roof, 36).finial(0, h + Math.min(w, d) * .5, 0, .17, C.honey);
    });
  }
  const trees = (y, ...list) => list.forEach(([x, z, h], i) => still.cypress(x, y, z, h, i % 2 ? C.leaf2 : C.leaf));

  // ---- the twelve islands: a quay each, then terraces ----
  for (const id of Object.keys(map.nodes)) {
    const { x, z, w, d } = place(id);
    still.box(x, Y.floor, z, w, 3 + Y.bed + .06, d, C.sand).box(x, Y.bed + .06, z, w - .09, Y.quay - Y.bed - .08, d - .09, C.sand, .005);
    blind(x, z, w - .025, d - .025, Y.bed + .06, .66, C.lime, .21);
    still.box(x, .02, z, w - .012, .018, d - .012, C.chalk, .004).box(x, .036, z, w - .03, Y.quay - .056, d - .03, C.lime, .004).box(x, Y.quay - .022, z, w, .022, d, C.chalk, .005);
  }
  const on = (id, build) => build(place(id));
  const down = (x, z, turn, width = .15) => still.stairs(x, Y.quay, z, turn, width, Y.quay - Y.bed, C.chalk, .034, .046);

  on("nw", ({ x, z, w, d }) => { // the old town
    const T1 = .6, T2 = 1.02, T3 = 1.5;
    terrace(x, z, 1.78, 1.6, .2, T1, C.lime, .165); parapet(x, z, 1.78, 1.6, T1, "nesw");
    terrace(x - .1, z - .02, 1.26, 1.14, T1 - .02, T2); blind(x - .1, z - .02, 1.24, 1.12, T1 + .05, .3, C.chalk, .21, [0, 1, 2, 3]); parapet(x - .1, z - .02, 1.26, 1.14, T2, "ew");
    terrace(x - .24, z - .06, .74, .74, T2 - .02, T3, C.lime, .12); parapet(x - .24, z - .06, .74, .74, T3, "nesw");
    terrace(x - .3, z - .1, .42, .42, T3 - .02, T3 + .2);
    tower(x - .3, T3 + .2, z - .1, .235, 1.72, { rows: 6, bell: .3, tall: 1.2 }); tower(x - .02, T3, z + .17, .12, .5, { color: C.ochre, rows: 2, bell: .13, roof: C.teal });
    round(x + .37, T2, z - .42, .1, 1.06, { rows: 5, color: C.ochre }); // joined to the keep by a flying bridge
    still.at(x + .2, T2, z - .36, 0, () => { still.arcade(.24, .5, .1, 1, .16, .42, C.chalk); still.box(0, .5, 0, .28, .02, .13, C.chalk, .004); });
    hall(x + .33, T2, z + .02, .24, .3, .34, Q, { color: C.honey, roof: C.teal }); hall(x + .3, T2, z + .36, .3, .22, .24, 0, { color: C.ochre, roof: C.slate });
    hall(x - .56, T2, z + .4, .22, .2, .42, 0, { color: C.chalk, roof: C.slate });
    still.turned(x + .68, T1, z + .56, [[.15, 0], [.15, .26]], C.honey, 40).turned(x + .68, T1 + .26, z + .56, [[.166, 0], [.166, .016], [.15, .016]], C.chalk, 40).turned(x + .68, T1 + .276, z + .56, dome(.15, .2), C.teal, 40).finial(x + .68, T1 + .46, z + .56, .2, C.honey);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; still.window(x + .68 + Math.cos(a) * .151, T1 + .07, z + .56 - Math.sin(a) * .151, a, .04, .13, C.glass); }
    const fine = [C.chalk, .027, .036];
    still.stairs(x - .3, T2, z + .55, -Q, .16, T2 - T1, ...fine); still.stairs(x + .2, T1, z + .8, -Q, .18, T1 - .22, C.chalk, .036, .02);
    still.stairs(x - .02, T2, z - .59, Q, .16, T2 - T1, ...fine); still.stairs(x + .12, T3, z - .06, 0, .13, T3 - T2, C.chalk, .03, .02);
    still.stairs(x + .53, T2, z + .02, 0, .16, T2 - T1, ...fine);
    trees(T1, [x + .74, z - .64, .62], [x + .74, z - .46, .5], [x + .74, z - .28, .6], [x - .78, z - .66, .56], [x - .6, z - .69, .42], [x - .78, z + .66, .6], [x - .64, z + .68, .44], [x + .5, z - .68, .4]);
    trees(T2, [x - .64, z - .5, .46], [x + .06, z + .46, .36]);
    trees(.22, [x + .96, z + .86, .46], [x + .84, z + .87, .34], [x - .96, z - .86, .4]);
    down(x - .3, z + d / 2 + .07, 0); down(x + .3, z - d / 2 - .07, 0);
  });
  on("north", ({ x, z }) => { // the gate
    terrace(x, z - .06, .84, .72, .2, .46, C.lime, .12); terrace(x, z - .12, .6, .46, .44, .62);
    still.at(x, .62, z - .12, 0, () => { still.arcade(.46, .8, .2, 1, .2, .56, C.honey); still.box(0, .8, 0, .52, .03, .26, C.chalk); });
    for (const s of [-1, 1]) still.turned(x + s * .2, 1.45, z - .12, [[.035, 0], [.035, .1], [.05, .1], [.05, .115], [0, .26]], C.chalk, 16);
    still.turned(x, 1.45, z - .12, [[.09, 0], [.09, .16]], C.honey, 32).turned(x, 1.61, z - .12, [[.105, 0], [.105, .016], [.09, .016]], C.chalk, 32).turned(x, 1.625, z - .12, dome(.09, .14), C.teal, 32).finial(x, 1.74, z - .12, .2, C.honey);
    still.stairs(x, .62, z + .11, -Q, .2, .4, C.chalk, .034, .04);
    trees(.44, [x - .33, z + .18, .5], [x + .33, z + .18, .5]);
  });
  let lamp;
  on("ne", ({ x, z, w, d }) => { // the lighthouse
    terrace(x + .08, z - .06, 1.24, 1.22, .2, .5); terrace(x + .14, z - .12, .9, .9, .48, .8, C.lime, .13); terrace(x + .18, z - .16, .6, .6, .78, 1.04);
    parapet(x + .08, z - .06, 1.24, 1.22, .5, "sw"); parapet(x + .14, z - .12, .9, .9, .8, "sw");
    const X = x + .18, Z = z - .16, y = 1.04, h = 2.75, r = k => .155 - .062 * k ** .8, shaft = Array.from({ length: 19 }, (_, i) => [r(i / 18), i / 18 * h]);
    still.turned(X, y, Z, [[.23, 0], [.23, .05], [.2, .06], [.19, .16], [.17, .18]], C.chalk, 8).turned(X, y, Z, shaft, C.white, 48);
    for (const k of [.3, .62]) still.turned(X, y + h * k, Z, [[r(k), 0], [r(k) + .012, .004], [r(k) + .012, .02], [r(k), .024]], C.honey, 48);
    for (let i = 0; i < 7; i++) { const a = i * 1.15 + .4, k = .1 + i * .115; still.window(X + Math.cos(a) * r(k), y + k * h, Z - Math.sin(a) * r(k), a, .034, .1, C.glass, true, C.chalk); }
    const g = y + h;
    still.turned(X, g - .09, Z, [[.094, 0], [.15, .07], [.165, .075], [.165, .095], [0, .095]], C.chalk, 48);
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; still.turned(X + Math.cos(a) * .155, g, Z + Math.sin(a) * .155, [[.0035, 0], [.0035, .062]], C.ink, 5); }
    still.turned(X, g + .06, Z, [[.151, 0], [.159, 0], [.159, .008], [.151, .008], [.151, 0]], C.ink, 40);
    still.turned(X, g, Z, [[.082, 0], [.082, .05], [.074, .05]], C.white, 32).turned(X, g + .05, Z, [[.05, 0], [.05, .19]], "#FFD98A", 24, KIND.light);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; still.turned(X + Math.cos(a) * .076, g + .05, Z + Math.sin(a) * .076, [[.005, 0], [.005, .19]], C.ink, 6); }
    still.turned(X, g + .24, Z, [[.1, 0], [.1, .014], ...dome(.084, .12).map(([a, b]) => [a, b + .014])], C.slate, 36).finial(X, g + .36, Z, .2, C.honey);
    lamp = new T.Vector3(X, g + .145, Z);
    hall(x - .3, .5, z + .3, .3, .22, .26, 0, { color: C.ochre, roof: C.teal });
    still.stairs(x - .06, .8, z + .2, Math.PI, .16, .3, C.chalk, .034, .03); still.stairs(x + .3, .5, z + .56, -Q, .18, .28, C.chalk);
    trees(.5, [x + .58, z + .42, .56], [x + .46, z + .44, .42], [x - .44, z - .5, .6], [x - .44, z - .34, .44], [x - .44, z - .18, .52]);
    down(x - w / 2 - .08, z + .5, Q);
  });
  on("west", ({ x, z }) => { // the bath house
    terrace(x - .06, z, .92, .96, .2, .46, C.lime, .13); terrace(x - .1, z - .06, .7, .7, .44, .66);
    loggia(x - .1, .66, z - .06, .52, .52, .34, 0, 3, 3); still.turned(x - .1, 1.03, z - .06, [[.2, 0], [.2, .1]], C.honey, 40).turned(x - .1, 1.13, z - .06, [[.215, 0], [.215, .016], [.2, .016]], C.chalk, 40).turned(x - .1, 1.146, z - .06, dome(.2, .27), C.teal, 44).finial(x - .1, 1.4, z - .06, .26, C.honey);
    still.stairs(x + .25, .66, z - .06, 0, .18, .44, C.chalk, .034, .04);
    trees(.46, [x - .42, z + .38, .62], [x - .28, z + .4, .48], [x + .3, z + .38, .54]);
  });
  on("sw", ({ x, z, w, d }) => { // two towers
    terrace(x - .06, z + .04, 1.2, 1.14, .2, .48); terrace(x - .16, z + .1, .84, .8, .46, .78, C.lime, .12);
    parapet(x - .06, z + .04, 1.2, 1.14, .48, "ne"); parapet(x - .16, z + .1, .84, .8, .78, "n");
    tower(x - .38, .78, z + .2, .23, 1.36, { color: C.ochre, rows: 3, bell: .24, roof: C.slate }); tower(x + .06, .78, z + .24, .19, .92, { rows: 2, bell: .2, top: "dome", roof: C.teal });
    still.at(x - .16, .78, z + .22, 0, () => { still.arcade(.28, .52, .07, 1, .15, .4, C.chalk); still.box(0, .52, 0, .28, .02, .1, C.chalk, .004); });
    still.stairs(x + .26, .78, z - .1, 0, .18, .3, C.chalk, .034, .04); still.stairs(x + .1, .48, z - .53, Q, .18, .26, C.chalk, .034, .036);
    trees(.48, [x + .4, z + .5, .58], [x + .4, z + .34, .44], [x - .52, z - .4, .54], [x - .36, z - .42, .4]);
    down(x + w / 2 + .08, z + .5, Q);
  });
  on("south", ({ x, z }) => { // the sundial steps
    for (let i = 0; i < 5; i++) still.turned(x, .2 + i * .05, z, [[.45 - i * .062, 0], [.45 - i * .062, .044], [.444 - i * .062, .05], [0, .05]], i % 2 ? C.lime : C.chalk, 64);
    still.square(x, .45, z, [[.13, 0], [.13, .06], [.08, .07], [.05, 1.12], [0, 1.2]], C.chalk);
    for (let i = 0; i < 4; i++) { const a = Q * i + Q / 2; still.turned(x + Math.cos(a) * .52, .22, z + Math.sin(a) * .5, [[.026, 0], [.026, .02], [.012, .03], [.01, .2], [.02, .21], [.02, .225], [0, .25]], C.chalk, 16); }
  });
  on("se", ({ x, z, w, d }) => { // the terrace garden
    terrace(x + .08, z + .06, 1.26, 1.14, .2, .44); terrace(x + .26, z + .18, .82, .8, .42, .66, C.lime, .12);
    parapet(x + .08, z + .06, 1.26, 1.14, .44, "nw");
    loggia(x + .3, .66, z + .24, .5, .3, .32, 0, 4, 2); still.box(x + .3, 1.0, z + .24, .4, .03, .2, C.chalk);
    tower(x - .28, .44, z + .3, .17, .62, { color: C.honey, rows: 1, bell: .17 });
    still.stairs(x - .15, .66, z + .02, Math.PI, .16, .22, C.chalk, .034, .04); still.stairs(x - .1, .44, z - .51, Q, .18, .22, C.chalk, .034, .036);
    trees(.44, [x + .2, z - .36, .5], [x + .34, z - .36, .6], [x + .48, z - .36, .5], [x + .62, z - .36, .4], [x - .44, z + .5, .4]);
  });
  on("east", ({ x, z }) => { // the customs house
    terrace(x + .04, z, .92, .96, .2, .44);
    hall(x + .12, .44, z, .56, .34, .42, Q, { arches: 4, color: C.chalk, roof: C.teal });
    trees(.44, [x + .38, z + .36, .5], [x - .3, z - .34, .56], [x - .3, z + .34, .44]);
    still.stairs(x - .42, .44, z, Math.PI, .18, .22, C.chalk, .034, .03);
  });
  // the four corners of the pond
  on("a", ({ x, z }) => { terrace(x, z, .68, .68, .2, .34); terrace(x, z, .46, .46, .32, .66, C.lime, .11); tower(x, .66, z, .17, 1.3, { rows: 4, bell: .2, tall: 1.2 }); });
  on("b", ({ x, z }) => { terrace(x, z, .68, .68, .2, .34); still.turned(x, .34, z, [[.24, 0], [.24, .14], [.25, .14], [.25, .16], [0, .16]], C.chalk, 56); round(x, .5, z, .105, .92, { color: C.ochre, roof: C.slate, rows: 4 }); trees(.4, [x + .27, z - .27, .4]); });
  on("c", ({ x, z }) => { terrace(x, z, .68, .68, .2, .34); terrace(x, z, .5, .5, .32, .4); loggia(x, .4, z, .34, .34, .3, 0, 3, 3, C.teal); });
  on("d", ({ x, z }) => { terrace(x, z, .68, .68, .2, .34); terrace(x - .06, z + .06, .42, .42, .32, .56, C.lime, .1); trees(.56, [x - .13, z + .13, .72], [x + .04, z + .12, .54], [x - .12, z - .03, .5]); });

  // ---- dikes: a walk on top, blind arches on both sides, steps up to the quays ----
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  function dike(m, x, z, turn, length, steps = "") {
    m.at(x, 0, z, turn, () => {
      m.box(0, Y.floor, 0, length, -Y.floor - .03, .15, C.sand, .004).box(0, Y.bed - .1, 0, length, .2, .25, C.lime).box(0, -.034, 0, length, .034, .26, C.chalk);
      const n = Math.max(1, Math.round(length / .34));
      for (const s of [-1, 1]) m.at(0, Y.bed + .1, s * .098, 0, () => m.arcade(length, -Y.bed - .13, .045, n, length / n * .7, .44, C.lime));
      if (steps.includes("a")) m.stairs(-length / 2, Y.quay, 0, 0, .18, Y.quay, C.chalk);
      if (steps.includes("b")) m.stairs(length / 2, Y.quay, 0, Math.PI, .18, Y.quay, C.chalk);
    });
  }
  const span = link => { const [from, to] = map.shores(link), a = map.along(link, from), b = map.along(link, to); return { x: wx((a.x + b.x) / 2), z: wz((a.y + b.y) / 2), turn: -a.angle, length: Math.hypot(a.x - b.x, a.y - b.y) / 100 }; };
  const HALF = .19, moving = new Map(); // spot id: the parts that come and go
  for (const link of map.dikes) {
    const { x, z, turn, length } = span(link), spot = map.spots.find(s => s.type === "sluice" && same(s.link, link));
    if (!spot) { dike(still, x, z, turn, length, length > .5 && !link.includes("north") ? "ab" : ""); continue; }
    const side = length / 2 - HALF, off = HALF + side / 2;
    for (const s of [-1, 1]) dike(still, x + Math.cos(turn) * off * s, z - Math.sin(turn) * off * s, turn, side);
    const plug = new Mason(), gate = new Mason();
    plug.at(x, 0, z, turn, () => { plug.box(0, Y.bed - .2, 0, HALF * 2 - .004, -Y.bed + .17, .17, C.sand).box(0, -.034, 0, HALF * 2 - .004, .034, .26, C.honey); for (let i = -1; i < 2; i++) for (const s of [-1, 1]) plug.box(i * .12, Y.bed, s * .095, .03, -Y.bed - .03, .03, C.honey, .004); });
    gate.at(x, 0, z, turn, () => {
      for (const s of [-1, 1]) for (const f of [-1, 1]) gate.box(s * (HALF - .03), Y.bed - .1, f * .085, .034, -Y.bed + .72, .034, C.red, .004);
      for (const s of [-1, 1]) gate.box(s * (HALF - .03), .14, 0, .026, .026, .17, C.red, .003);
      for (const f of [-1, 1]) gate.box(0, .55, f * .085, .5, .03, .04, C.red, .004); gate.box(0, .62, 0, .58, .026, .28, C.red, .005);
      gate.box(0, .12, 0, .28, .4, .022, C.red, .004); for (let i = -1; i < 2; i++) gate.box(i * .08, .13, 0, .012, .38, .036, C.red, .002);
      gate.box(0, Y.bed - .02, 0, HALF * 2, .03, .24, C.chalk);
    });
    moving.set(spot.id, { plug: [plug], open: [gate] });
  }

  // ---- bridges: an aqueduct from the town over the gate to the lighthouse, and one wide arch over the open sea ----
  const deck = (length, y) => { still.box(0, y, 0, length, .02, .15, C.chalk, .004); for (const s of [-1, 1]) still.box(0, y + .02, s * .064, length, .035, .014, C.chalk, .003); };
  for (const link of [["nw", "north"], ["north", "ne"]]) {
    const { x, z, length } = span(link), long = length + .3, n = Math.round(long / .27);
    still.at(x, 0, z, 0, () => { still.arcade(long, .56, .1, n, long / n * .74, .47, C.lime); deck(long, .56); });
  }
  {
    const a = place("nw"), b = place("west"), from = a.z + .78, to = b.z - .46, long = to - from, x = b.x + .1, line = [];
    for (let i = 0; i <= 28; i++) { const t = i / 28; line.push([(t - .5) * long, .5 + .2 * Math.sin(Math.PI * t) - .1 * t]); }
    const under = []; for (let i = 0; i <= 36; i++) { const t = Math.PI * i / 36; under.push([Math.cos(t) * (long / 2 - .27), .1 + Math.sin(t) * .44]); }
    const rise = t => .5 + .2 * Math.sin(Math.PI * t) - .1 * t;
    still.at(x, 0, (from + to) / 2, -Q, () => {
      still.plate(new T.Shape([[-long / 2, .1], ...line, [long / 2, .1], ...under].map(p => new T.Vector2(...p))), .12, C.lime);
      for (const s of [-1, 1]) for (let i = 0; i < 28; i++) { // a railing that follows the curve
        const u = i / 28, v = (i + 1) / 28, m = (u + v) / 2, slope = Math.atan2(rise(v) - rise(u), long / 28);
        still.stack.push(still.m.clone()); still.m.multiply(new T.Matrix4().makeRotationZ(slope).setPosition((m - .5) * long, rise(m), s * .066)); still.box(0, -.008, 0, long / 28 + .003, .045, .016, C.chalk, .003); still.m = still.stack.pop();
      }
    });
  }

  // ---- open channels: a low paved way on the seabed, where a seawall can rise ----
  for (const spot of map.spots.filter(s => s.type === "wall")) {
    const { x, z, turn, length } = span(spot.link), n = Math.round(length / .17), open = [];
    still.at(x, Y.bed, z, turn, () => { for (let i = 0; i < n; i++) still.box((i + .5 - n / 2) * length / n, -.02, 0, length / n - .022, .05, .26, i % 2 ? C.chalk : C.lime, .005); });
    const bays = Math.max(3, Math.round(length / .24)), step = length / bays;
    for (let i = 0; i < bays; i++) { // each bay is its own part, so the wall rises from the middle outward
      const bay = new Mason(), h = -Y.bed + .02;
      bay.at(x, Y.bed, z, turn, () => bay.at((i + .5) * step - length / 2, 0, 0, 0, () => {
        bay.box(0, 0, 0, step - .002, h - .03, .07, C.red, .002).box(0, h - .034, 0, step - .002, .034, .17, C.red, .005).box(0, 0, 0, step - .002, .07, .16, C.red, .004);
        for (const s of [-1, 1]) bay.at(0, .06, s * .055, 0, () => bay.arcade(step - .002, h - .09, .04, 1, step * .66, h * .74, C.red));
      }));
      open.push(bay);
    }
    moving.set(spot.id, { plug: [], open });
  }

  // ---- seabed and garden ----
  const corners = map.ring.map(id => { const p = place(id); return [p.x, p.z]; });
  const bed = new T.Shape(corners.map(([x, z]) => new T.Vector2(x, -z)));
  still.stack.push(still.m.clone()); still.m.makeRotationX(-Q).setPosition(0, (Y.bed + Y.floor) / 2, 0);
  still.plate(bed, Y.bed - Y.floor, "#EBC9B4", KIND.bed); still.m = still.stack.pop();
  const plot = map.things.find(t => t.id === "garden"), gx = wx(plot.x), gz = wz(plot.y);
  still.box(gx, Y.bed - .01, gz, .98, .06, .58, C.chalk).box(gx, Y.bed + .02, gz, .9, .035, .5, "#8E5D62", .003);
  for (const i of [-1, 0, 1]) for (const j of [-1, 1]) { still.box(gx + i * .29, Y.bed + .05, gz + j * .12, .23, .035, .17, i % 2 ? C.leaf : C.teal, .008, KIND.leaf); if (i) still.cypress(gx + i * .29, Y.bed + .05, gz + j * .12, .26, C.leaf2); }
  still.turned(gx, Y.bed + .05, gz, [[.075, 0], [.075, .02], [.02, .03], [.016, .11], [.06, .14], [.06, .15], [0, .15]], C.chalk, 28);

  // ---- a slim boat with one tall sail; its keel is at height 0 ----
  function boat() {
    const m = new Mason(), N = 22, M = 7, half = .36, V = (x, y, z) => new T.Vector3(x, y, z);
    const rib = (i, j, skin = 0) => { // j from one gunwale over the keel to the other
      const u = i / N * 2 - 1, w = (1 - Math.abs(u) ** 2.4) * (u > 0 ? 1 : .94), side = j / M * 2 - 1, a = Math.abs(side), sheer = .115 + .075 * u * u + (u > .8 ? (u - .8) * .2 : 0);
      return V(u * half * (1 + (1 - a) * -.07), .01 + (sheer - .01) * a ** 1.9 * (.98) + (1 - a) * .05 * u ** 4, Math.sign(side) * (.082 - skin) * w * a ** .55);
    };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const p = [rib(i, j), rib(i + 1, j), rib(i + 1, j + 1), rib(i, j + 1)], n = V().subVectors(p[2], p[0]).cross(V().subVectors(p[3], p[1])); if (n.lengthSq() < 1e-12) continue; n.normalize(); if (n.dot(V(0, -.4, j < M / 2 ? -1 : 1)) < 0) n.negate();
      m.quad(...p, n, j === 0 || j === M - 1 ? C.white : C.ink);
    }
    for (let i = 0; i < N; i++) { const low = p => { p.y -= .028; return p; }; m.quad(low(rib(i, 0, .006)), low(rib(i + 1, 0, .006)), low(rib(i + 1, M, .006)), low(rib(i, M, .006)), V(0, 1, 0), C.honey); }
    m.turned(.05, .06, 0, [[.008, 0], [.004, .86]], C.ochre, 8);
    const at = (u, v) => { const x = -.27 + .5 * u * (1 - v) + .34 * v, y = .2 + .74 * v + .05 * u * (1 - v); return V(x, y, .075 * Math.sin(Math.PI * Math.min(1, u * .9 + .05)) * (1 - v * .8) * (v * .7 + .3)); };
    const S = 14, facing = (u, v) => { const e = .01, n = V().subVectors(at(u + e, v), at(u - e, v)).cross(V().subVectors(at(u, v + e), at(u, v - e))); return n.lengthSq() ? n.normalize() : V(0, 0, 1); };
    const bend = (p, q, o) => m.triangle(at(...p), at(...q), at(...o), facing(...p), facing(...q), facing(...o), C.white, KIND.cloth);
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const [u, v, U, W] = [i / S, j / S, (i + 1) / S, Math.min(.995, (j + 1) / S)]; bend([u, v], [U, v], [U, W]); bend([u, v], [U, W], [u, W]); }
    return m.geometry();
  }

  const dikes = map.dikes.map(l => { const s = span(l), along = Math.abs(Math.cos(s.turn)) > .5; return [s.x, s.z, along ? s.length / 2 : .13, along ? .13 : s.length / 2]; });
  return { geometry: still.geometry(), moving, boat, lamp, Y, KIND, corners, quays: Object.keys(map.nodes).map(id => { const p = place(id); return [p.x, p.z, p.w / 2, p.d / 2]; }), dikes, wx, wz };
};
