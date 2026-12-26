// Tidewright: the map as a model you could hold: carved islands, moss, painted houses, real water.
window.MODEL = async (canvas, map) => {
  "use strict";
  const T = await import("three");
  const { STEP, PAD, noise } = window.TIDE;
  // The outlines of the title, traced once from Bowlby One (SIL Open Font License).
  const LETTERS = "214 -294 19 -292 19 -264 19 -229 20 -220 21 -216 22 -214 83 -213 86 -212 88 -209 91 -181 88 -20 88 -1 94 5 165 5 205 5 208 4 209 2 208 -131 209 -216 279 -216 280 -217 281 -221 280 -289 280 -292 277 -294 274 -294|295 -308 295 -282 296 -256 296 -255 415 -255 416 -256 415 -309|298 -234 298 -233 296 -78 295 -52 295 -1 295 0 297 0 311 1 332 0 340 0 412 0 415 -1 416 -5 417 -31 415 -233 413 -234 371 -234|610 -304 609 -303 609 -252 608 -232 609 -225 611 -218 606 -215 586 -228 575 -234 565 -238 554 -241 543 -242 522 -241 511 -239 503 -236 493 -230 486 -225 477 -215 468 -202 462 -191 456 -177 451 -162 448 -148 445 -123 445 -104 446 -80 448 -69 451 -59 455 -49 464 -33 471 -24 482 -14 493 -6 502 -1 513 3 527 6 548 6 555 5 569 2 579 -2 593 -10 612 -25 613 -25 627 1 725 1 726 0 725 -304|590 -172 595 -171 598 -169 603 -164 608 -155 613 -138 615 -125 615 -117 615 -96 613 -82 611 -75 607 -66 604 -61 600 -58 593 -54 588 -55 584 -57 578 -63 574 -69 571 -75 568 -84 567 -94 566 -100 567 -127 569 -139 572 -149 577 -161 580 -166 585 -170 587 -171|863 -242 850 -240 835 -236 823 -232 810 -227 794 -218 783 -210 771 -199 759 -184 750 -167 745 -153 742 -139 741 -123 741 -100 746 -76 751 -62 757 -51 761 -45 770 -34 781 -24 794 -15 807 -8 824 -2 851 5 858 5 875 7 880 5 897 6 905 5 926 0 961 -11 975 -16 985 -22 994 -29 1000 -35 1006 -42 1012 -56 1017 -69 1019 -81 1020 -86 1019 -87 948 -87 923 -87 908 -86 903 -85 901 -74 897 -65 895 -61 891 -56 887 -54 882 -52 876 -55 872 -58 868 -65 865 -72 863 -79 862 -88 861 -102 860 -107 860 -113 861 -114 1020 -114 1021 -114 1021 -115 1021 -127 1020 -137 1016 -155 1014 -163 1010 -172 1003 -184 995 -195 986 -204 975 -213 957 -224 948 -228 927 -236 912 -239 894 -241 878 -242|884 -187 889 -187 894 -186 898 -183 902 -179 906 -170 908 -165 913 -143 913 -142 909 -140 889 -139 861 -139 861 -140 863 -153 865 -161 869 -171 876 -182 880 -185|1037 -234 1050 -155 1067 -50 1076 -2 1077 0 1208 0 1209 -6 1225 -109 1226 -112 1241 -1 1365 -1 1376 -44 1390 -106 1417 -232 1418 -234 1417 -234 1290 -234 1289 -229 1287 -216 1274 -139 1259 -232 1194 -232 1184 -171 1179 -140 1178 -137 1170 -211 1167 -234|1627 -242 1614 -239 1598 -233 1583 -224 1578 -220 1572 -214 1566 -205 1560 -192 1555 -177 1549 -177 1549 -178 1539 -234 1436 -234 1435 -37 1436 -1 1436 0 1573 0 1574 -1 1574 -57 1575 -75 1578 -92 1580 -99 1584 -108 1588 -115 1593 -120 1599 -125 1605 -128 1614 -131 1623 -133 1633 -134 1645 -133 1646 -134 1646 -241 1645 -242|1677 -308 1677 -282 1677 -256 1678 -255 1797 -255 1797 -256 1797 -309|1680 -234 1679 -233 1677 -78 1676 -52 1676 -1 1677 0 1679 0 1693 1 1714 0 1722 0 1794 0 1796 -1 1797 -5 1798 -31 1796 -233 1795 -234 1753 -234|1924 -242 1913 -240 1901 -237 1890 -233 1877 -226 1867 -219 1857 -210 1850 -201 1845 -194 1839 -183 1835 -174 1832 -164 1829 -151 1827 -126 1828 -114 1831 -100 1835 -89 1841 -78 1850 -65 1859 -56 1866 -50 1877 -43 1892 -36 1902 -33 1918 -30 1934 -29 1962 -31 1975 -34 1988 -39 1994 -44 2000 -51 2001 -48 2002 -37 2002 -25 2003 -21 2002 -13 2000 0 1998 7 1994 15 1989 18 1982 20 1978 19 1975 17 1972 14 1968 6 1967 2 1966 -7 1965 -8 1830 -7 1829 -7 1830 -4 1833 9 1839 26 1847 40 1857 52 1870 62 1882 70 1899 77 1918 83 1937 87 1951 89 1987 89 2007 87 2033 81 2038 79 2053 74 2068 66 2085 54 2098 41 2106 30 2111 19 2115 5 2117 -4 2118 -17 2118 -29 2118 -52 2118 -234 2018 -234 2017 -233 2017 -220 2014 -212 2010 -215 1998 -225 1988 -231 1974 -237 1963 -240 1948 -242|1979 -190 1984 -190 1990 -188 1995 -184 1999 -178 2002 -170 2004 -162 2006 -149 2007 -135 2006 -117 2004 -110 2005 -109 2004 -107 2000 -95 1996 -87 1993 -82 1990 -80 1985 -78 1980 -78 1975 -80 1971 -83 1967 -88 1962 -98 1959 -107 1957 -121 1957 -146 1959 -160 1962 -171 1964 -176 1970 -185 1973 -187|2180 -307 2146 -307 2146 -306 2146 -1 2146 0 2256 0 2258 -1 2257 -116 2258 -132 2260 -143 2263 -150 2267 -154 2271 -156 2278 -157 2282 -156 2285 -155 2290 -149 2293 -144 2294 -138 2296 -122 2295 -100 2295 -48 2295 -1 2296 0 2405 0 2406 -1 2406 -130 2406 -150 2406 -159 2403 -174 2398 -189 2394 -199 2386 -214 2380 -220 2373 -226 2362 -233 2351 -238 2344 -240 2334 -242 2321 -242 2311 -240 2292 -233 2275 -223 2266 -216 2259 -209 2259 -307|2457 -296 2457 -233 2456 -232 2435 -232 2435 -231 2435 -178 2435 -177 2457 -177 2458 -176 2458 -54 2460 -37 2465 -23 2469 -17 2473 -13 2478 -9 2489 -3 2498 0 2616 0 2617 -1 2617 -10 2616 -73 2605 -73 2593 -74 2587 -75 2583 -77 2580 -82 2579 -85 2579 -176 2580 -177 2610 -177 2611 -231 2610 -232 2609 -232 2579 -232 2578 -233 2578 -296 2576 -297";
  const C = { cliff: "#B9772F", sand: "#F0BE4A", moss: "#7DA03A", leaf: "#3F7A45", leaf2: "#2C6350", bark: "#5B2C33", bed: "#EDB39C", wall: "#F7F1E4", roof: "#8E2F3F", red: "#D8402B", soil: "#5A2A32", weed: "#4A5B34", stone: "#BDB5A4", sea: "#0E6A5C", deep: "#07473F", shallow: "#3DB39A", foam: "#F4FBF4" };
  const SEA = -.05, LOW = -.42, EBB = LOW - .07, WORLD = { x: -13, z: -13, w: 26, h: 24 };
  const px = x => (x - map.w / 2) / 100, pz = y => (y - map.h / 2) / 100;

  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.06;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, .1, 200);
  scene.background = new T.Color(C.deep);
  const sky = new T.HemisphereLight("#DDF3FF", "#7A5B4A", 1.55), sun = new T.DirectionalLight("#FFE2B0", 3.3);
  sun.position.set(-9, 10, 3.5); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 5; sun.shadow.normalBias = .025;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 12, bottom: -11, near: 1, far: 40 });
  scene.add(sky, sun);

  // ---- materials ----
  const picture = (size, draw) => { const c = Object.assign(document.createElement("canvas"), { width: size, height: size }); draw(c.getContext("2d"), size); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const grain = picture(256, (g, n) => { const d = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = 120 + 90 * noise(i % n / 5, Math.floor(i / n) / 5) + 45 * Math.random(); d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0); });
  const ripples = picture(512, (g, n) => { const d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 128 + 80 * Math.sin((y / n * 9 + .22 * Math.sin(x / n * Math.PI * 4) + .1 * Math.sin(x / n * Math.PI * 8 + 1)) * Math.PI * 2) + 40 * Math.random(); d.data.set([v, v, v, 255], (y * n + x) * 4); } g.putImageData(d, 0, 0); });
  ripples.repeat.set(.5, .5); grain.repeat.set(1.4, 1.4);
  const paint = (color, more = {}) => new T.MeshStandardMaterial({ color, roughness: .82, bumpMap: grain, bumpScale: .7, ...more });
  const M = Object.fromEntries(["cliff", "sand", "moss", "leaf", "leaf2", "bark", "wall", "roof", "red", "soil", "weed", "stone"].map(k => [k, paint(C[k])]));
  M.window = new T.MeshStandardMaterial({ color: "#5B2C33", emissive: "#FFC65C", emissiveIntensity: 0 });
  M.lamp = new T.MeshStandardMaterial({ color: "#FFE9A8", emissive: "#FFC65C", emissiveIntensity: .7 });
  const mesh = (geometry, material, x = 0, y = 0, z = 0, into = scene) => { const m = new T.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; into.add(m); return m; };
  const group = (x, y, z, into = scene) => { const g = new T.Group(); g.position.set(x, y, z); into.add(g); return g; };

  // ---- solid shapes from outlines on the map, lying flat, from height a to height b ----
  const flat = (points, holes = []) => { const s = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z))); s.holes = holes.map(h => new T.Path(h.map(([x, z]) => new T.Vector2(x, -z)))); return s; };
  function solid(shape, a, b, material, round = .035, into = scene) {
    const g = new T.ExtrudeGeometry(shape, { depth: b - a - round * 2, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelOffset: -round, bevelSegments: 3, curveSegments: 6 });
    g.rotateX(-Math.PI / 2);
    return mesh(g, material, 0, a + round, 0, into);
  }
  const smooth = points => new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(px(x), 0, pz(y))), true).getPoints(70).slice(0, -1).map(p => [p.x, p.z]);
  const shrink = (points, k, dx = 0, dz = 0) => { const n = points.length, cx = points.reduce((s, p) => s + p[0], 0) / n, cz = points.reduce((s, p) => s + p[1], 0) / n; return points.map(([x, z]) => [cx + (x - cx) * k + dx, cz + (z - cz) * k + dz]); };
  function strip(link, from, to, wide) { // a piece of a link as an outline
    const left = [], right = [];
    for (let i = 0; i <= 24; i++) {
      const p = map.along(link, from + (to - from) * i / 24), nx = -Math.sin(p.angle) * wide / 2, ny = Math.cos(p.angle) * wide / 2;
      left.push([px(p.x + nx), pz(p.y + ny)]); right.unshift([px(p.x - nx), pz(p.y - ny)]);
    }
    return flat([...left, ...right]);
  }

  // ---- what stands on the islands ----
  const ball = new T.IcosahedronGeometry(1, 3), box = new T.BoxGeometry(1, 1, 1);
  function tree(x, y, z, s, into = scene) {
    const g = group(x, y, z, into);
    mesh(new T.CylinderGeometry(.03, .045, .26, 8), M.bark, 0, .12, 0, g);
    [[0, .38, 0, .19], [.1, .3, .06, .13], [-.1, .32, -.03, .14], [.01, .52, -.01, .13]].forEach(([a, b, c, r], i) => mesh(ball, i % 2 ? M.leaf2 : M.leaf, a, b, c, g).scale.set(r, r * .92, r));
    g.scale.setScalar(s); g.rotation.y = x * 7 + z * 3;
  }
  function house(x, y, z, s, turn, into = scene) {
    const g = group(x, y, z, into);
    const gable = new T.Shape([[-.24, 0], [.24, 0], [0, .24]].map(p => new T.Vector2(...p)));
    mesh(box, M.wall, 0, .13, 0, g).scale.set(.36, .28, .46);
    mesh(new T.ExtrudeGeometry(gable, { depth: .5, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }), M.roof, 0, .27, -.25, g);
    mesh(box, M.bark, 0, .09, .232, g).scale.set(.1, .18, .012);
    for (const side of [-1, 1]) for (const back of [-.11, .11]) mesh(box, M.window, .182 * side, .16, back, g).scale.set(.012, .1, .09);
    mesh(box, M.wall, .1, .46, -.1, g).scale.set(.07, .16, .07);
    g.scale.setScalar(s); g.rotation.y = turn;
  }
  function lighthouse(x, y, z, s) {
    const g = group(x, y, z);
    const at = h => .24 - h * .085;
    for (let i = 0; i < 5; i++) mesh(new T.CylinderGeometry(at(.3 * i + .3), at(.3 * i), .3, 32), i % 2 ? M.roof : M.wall, 0, .15 + .3 * i, 0, g);
    mesh(new T.CylinderGeometry(.2, .16, .06, 32), M.bark, 0, 1.53, 0, g);
    mesh(new T.CylinderGeometry(.095, .095, .2, 20), M.lamp, 0, 1.66, 0, g).castShadow = false;
    mesh(new T.ConeGeometry(.17, .17, 32), M.roof, 0, 1.84, 0, g); mesh(ball, M.wall, 0, 1.95, 0, g).scale.setScalar(.03);
    mesh(box, M.bark, 0, .14, .235, g).scale.set(.1, .22, .03);
    g.scale.setScalar(s);
    return new T.Vector3(x, y + 1.66 * s, z);
  }
  let lamp;
  for (const { x, y, r, prop, shore } of map.islands) {
    const line = smooth(shore), X = px(x), Z = pz(y), k = r / 70;
    solid(flat(shrink(line, 1.035)), -.9, -.12, M.weed, .06); solid(flat(shrink(line, 1.02)), -.9, .02, M.cliff, .05); solid(flat(line), -.05, .16, M.sand, .05);
    solid(flat(shrink(line, .84, -.01, -.03)), .1, .25, M.cliff, .03);
    solid(flat(shrink(line, .8, -.01, -.04)), .2, .33, M.moss, .045);
    const top = .33;
    if (prop === "tree") { tree(X, top, Z - .05, 1.15 * k + .2); mesh(ball, M.stone, X + .2 * k, top, Z + .16 * k).scale.set(.07, .05, .06); }
    if (prop === "trees") { tree(X - .24 * k, top, Z - .1, 1.2 * k); tree(X + .22 * k, top, Z - .16, 1.05 * k); tree(X + .04, top, Z + .22 * k, 1.35 * k); }
    if (prop === "house") house(X, top, Z, 1.05 * k + .15, .5);
    if (prop === "houses") { house(X - .24 * k, top, Z - .14 * k, 1.05 * k, .35); house(X + .16 * k, top, Z + .24 * k, 1.12 * k, -.5); tree(X + .3 * k, top, Z - .24 * k, 1.05 * k); }
    if (prop === "light") { lamp = lighthouse(X, top, Z - .1, 1.02 * k); house(X + .34 * k, top, Z + .22 * k, .72 * k, -.7); }
    if (!prop) mesh(ball, M.stone, X, top, Z).scale.set(.12, .09, .1);
  }

  // ---- dikes; the piece a sluice replaces is its own part ----
  const parts = new Map(); // spot id: { closed, open }
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  for (const link of map.dikes) {
    const spot = map.spots.find(s => s.type === "sluice" && same(s.link, link));
    const dike = (from, to, into) => { solid(strip(link, from, to, 30), -.9, -.12, M.weed, .05, into); solid(strip(link, from, to, 27), -.9, .02, M.cliff, .04, into); solid(strip(link, from, to, 24), -.04, .13, M.sand, .045, into); };
    if (!spot) { dike(0, 1); continue; }
    const p = map.nodes[link[0]], q = map.nodes[link[1]], half = 19 / Math.hypot(p[0] - q[0], p[1] - q[1]), at = map.midway(link);
    dike(0, at - half); dike(at + half, 1);
    const shut = group(0, 0, 0), open = group(px(spot.x), 0, pz(spot.y)); dike(at - half, at + half, shut);
    open.rotation.y = -spot.angle;
    for (const side of [-1, 1]) { mesh(box, M.red, .2 * side, .02, 0, open).scale.set(.1, 1.1, .3); mesh(box, M.wall, .2 * side, .6, 0, open).scale.set(.13, .07, .34); }
    mesh(box, M.bark, 0, .5, 0, open).scale.set(.42, .06, .08); mesh(box, M.red, 0, .33, 0, open).scale.set(.3, .24, .05);
    parts.set(spot.id, { shut, open });
  }
  for (const spot of map.spots.filter(s => s.type === "wall")) { // a seawall, brick by brick
    const open = group(0, 0, 0), [from, to] = map.shores(spot.link), p = map.nodes[spot.link[0]], q = map.nodes[spot.link[1]];
    const length = Math.hypot(p[0] - q[0], p[1] - q[1]) * (to - from) + 24, count = Math.max(2, Math.round(length / 21)), gap = (to - from) / count * (length / (length - 24));
    for (let row = 0; row < 4; row++) for (let i = 0; i <= count - row % 2; i++) {
      const b = map.along(spot.link, (from + to) / 2 + (i - count / 2 + (row % 2) / 2) * gap);
      const brick = mesh(box, (i + row) % 4 === 1 ? M.wall : M.red, px(b.x), -.34 + row * .165, pz(b.y), open);
      brick.scale.set(length / count / 100 * .93, .15, .24); brick.rotation.y = -b.angle; brick.userData = { y: brick.position.y, wait: row * .09 + i * .02 };
    }
    parts.set(spot.id, { open });
  }

  // ---- seabed, deep floor, garden, boats ----
  const outline = [];
  map.ring.forEach((id, i) => { const link = [id, map.ring[(i + 1) % map.ring.length]]; for (let t = 0; t < 1; t += .05) { const p = map.along(link, t); outline.push([px(p.x), pz(p.y)]); } });
  const bed = solid(flat(outline), -.9, LOW, paint(C.bed, { bumpMap: ripples, bumpScale: 1.8, roughness: .95 }), .02);
  bed.castShadow = false;
  const garden = map.things.find(t => t.id === "garden"), plot = group(px(garden.x), LOW, pz(garden.y));
  mesh(box, M.bark, 0, .03, 0, plot).scale.set(1.2, .12, .84); mesh(box, M.soil, 0, .06, 0, plot).scale.set(1.1, .12, .74);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) {
    const x = -.42 + i * .21, z = -.23 + row * .23, orange = (i + row) % 3 === 0;
    mesh(ball, orange ? M.red : M.moss, x, .16, z, plot).scale.set(.072, .06, .072);
    mesh(ball, M.leaf, x + .03, .21, z, plot).scale.set(.03, .02, .05); if (!orange) mesh(ball, M.leaf, x, .19, z, plot).scale.set(.045, .045, .045);
  }
  function boat(t, turn) {
    const g = group(px(t.x), LOW, pz(t.y)), hull = new T.Shape();
    hull.moveTo(-.4, 0); hull.quadraticCurveTo(-.34, .2, 0, .19); hull.quadraticCurveTo(.3, .17, .46, 0); hull.quadraticCurveTo(.3, -.17, 0, -.19); hull.quadraticCurveTo(-.34, -.2, -.4, 0);
    const body = new T.ExtrudeGeometry(hull, { depth: .16, bevelEnabled: true, bevelThickness: .05, bevelSize: .035, bevelSegments: 4, curveSegments: 16 }); body.rotateX(-Math.PI / 2);
    const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const k = .55 + .45 * Math.min(1, Math.max(0, (p.getY(i) + .05) / .2)); p.setX(i, p.getX(i) * (.8 + k * .2)); p.setZ(i, p.getZ(i) * k); } body.computeVertexNormals();
    mesh(body, M.roof, 0, .05, 0, g);
    mesh(new T.ExtrudeGeometry(hull, { depth: .02, bevelEnabled: true, bevelThickness: .01, bevelSize: .045, bevelSegments: 2, curveSegments: 16 }).rotateX(-Math.PI / 2), M.wall, 0, .255, 0, g);
    mesh(new T.ExtrudeGeometry(hull, { depth: .02, bevelEnabled: false, curveSegments: 16 }).rotateX(-Math.PI / 2), M.bark, 0, .27, 0, g); mesh(box, M.wall, -.2, .29, 0, g).scale.set(.08, .03, .3);
    mesh(new T.CylinderGeometry(.016, .022, 1.05, 8), M.bark, .06, .76, 0, g);
    // a triangle, divided finely so that the wind can fill it
    const sail = ([a, b, c], bulge) => {
      const s = new T.BufferGeometry(), corners = [], faces = [], W = 10;
      for (let i = 0; i <= W; i++) for (let j = 0; j <= W - i; j++) {
        const u = i / W, w = j / W, o = 1 - u - w;
        corners.push(a[0] * o + b[0] * u + c[0] * w, a[1] * o + b[1] * u + c[1] * w, bulge * 27 * u * w * o);
      }
      for (let i = 0, first = 0; i < W; first += W - i + 1, i++) for (let j = 0; j < W - i; j++) {
        const here = first + j, above = here + W - i + 1;
        faces.push(here, above, here + 1);
        if (j < W - i - 1) faces.push(here + 1, above, above + 1);
      }
      s.setAttribute("position", new T.Float32BufferAttribute(corners, 3)); s.setIndex(faces); s.computeVertexNormals();
      return mesh(s, cloth, 0, 0, 0, g);
    };
    const cloth = new T.MeshStandardMaterial({ color: "#FFF8E8", roughness: .9, side: T.DoubleSide });
    sail([[.03, .4], [.03, 1.2], [-.4, .4]], .13); sail([[.1, .38], [.1, 1.12], [.44, .36]], .1);
    mesh(box, M.red, -.02, 1.27, 0, g).scale.set(.16, .07, .012);
    g.rotation.order = "YXZ"; g.rotation.y = turn; g.scale.setScalar(1.08);
    return { g, t, turn };
  }
  const boats = [boat(map.things[0], .5), boat(map.things[1], -.35)];

  // ---- the title stands in the sea like a row of islands ----
  const loops = LETTERS.split("|").map(l => { const n = l.trim().split(/\s+/).map(Number), p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]); return p; });
  const area = p => p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
  const sign = Math.sign(area(loops[0])), title = group(0, 0, 0);
  const inside = (p, q) => { const a = p.map(v => v[0]), b = p.map(v => v[1]); return q[0] > Math.min(...a) && q[0] < Math.max(...a) && q[1] > Math.min(...b) && q[1] < Math.max(...b); };
  const TITLE = 2635, scale = 1 / 200;
  const letters = loops.filter(l => Math.sign(area(l)) === sign).map(l => [l, ...loops.filter(h => Math.sign(area(h)) !== sign && inside(l, h[0]))].map(p => p.map(([x, y]) => [(x - TITLE / 2) * scale, y * scale])));
  for (const [outer, ...holes] of letters) { solid(flat(outer, holes), -.9, -.02, M.weed, .04, title); solid(flat(outer, holes), -.05, .4, M.sand, .06, title); }

  // ---- water ----
  const wave = new T.DataTexture(new Uint16Array(map.cols * map.rows), map.cols, map.rows, T.RedFormat, T.HalfFloatType);
  wave.minFilter = wave.magFilter = T.LinearFilter;
  const SW = 520, SH = 480, coast = new T.DataTexture(new Uint8Array(SW * SH), SW, SH, T.RedFormat);
  coast.minFilter = coast.magFilter = T.LinearFilter; coast.unpackAlignment = 1;
  const water = { level: { value: 0 }, time: { value: 0 }, wave: { value: wave }, coast: { value: coast }, night: { value: 0 } };
  const surface = new T.MeshStandardMaterial({ color: "#FFFFFF", roughness: .36, metalness: .05, transparent: true });
  surface.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, water);
    const shared = `uniform sampler2D wave, coast; uniform float level, time, night; varying vec2 ground;
      vec2 onMap(vec2 g) { return (g * 100. + vec2(${map.w / 2 + PAD}., ${map.h / 2 + PAD}.)) / vec2(${map.cols * STEP}., ${map.rows * STEP}.); }
      float arrives(vec2 g) { vec2 m = onMap(g); return any(lessThan(m, vec2(0.))) || any(greaterThan(m, vec2(1.))) ? 0. : texture2D(wave, m).r; }
      const float SHORE = 14.; // the first strip of the channels belongs to the open sea, so no gap shows
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float swell(vec2 g) { return noise(g * 1.7 + time * .22) * .6 + noise(g * 4.1 - time * .31) * .28 + noise(g * 9.3 + time * .4) * .12; }`;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${shared}`).replace("#include <begin_vertex>", `#include <begin_vertex>
      ground = (modelMatrix * vec4(position, 1.)).xz; float w = arrives(ground);
      float full = w < SHORE ? 1. : smoothstep(0., 150., level - w);
      float open = step(w, SHORE), high = smoothstep(0., 150., level), edge = 1. - smoothstep(.86, .99, max(abs(ground.x) / 5.15, abs(ground.y) / 4.65));
      transformed.y += mix(${(EBB - SEA).toFixed(3)}, 0., mix(full, high, open)) + (swell(ground) - .5) * .05 * full * edge;`);
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${shared}`)
      .replace("#include <color_fragment>", `
        float w = arrives(ground), since = w < SHORE ? 9999. : level - w, basin = smoothstep(0., 110., w), near = texture2D(coast, (ground - vec2(${WORLD.x}., ${WORLD.z}.)) / vec2(${WORLD.w}., ${WORLD.h}.)).r;
        if (since < 0.) discard;
        float rough = noise(ground * 5. + time * .3);
        vec3 tint = mix(vec3(.006, .085, .075), vec3(.012, .19, .155), smoothstep(.0, .28, near)); tint = mix(tint, vec3(.04, .4, .32), smoothstep(.2, .75, near + rough * .08));
        tint = mix(tint, mix(vec3(.02, .3, .26), vec3(.05, .46, .37), rough), basin);
        float ring = near + (rough - .5) * .09, foam = smoothstep(.055, .0, abs(ring - .50 - .05 * sin(time * .7))) * .5 + smoothstep(.04, .0, abs(ring - .30 - .04 * sin(time * .5 + 2.))) * .22;
        foam = (foam + smoothstep(.62, .82, near + (rough - .5) * .2) * .7) * (1. - basin);
        foam = max(foam, smoothstep(70., 0., since - 6. - rough * 30.) * .95 * step(SHORE, w));
        float web = 1. - abs(noise(ground * 3.2 + vec2(time * .16, 0.)) - noise(ground * 3.2 + vec2(7., time * .19)));
        foam += smoothstep(.965, 1., web) * .16 * basin;
        diffuseColor.rgb = mix(tint, vec3(.86, .95, .9), clamp(foam, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.3, .42, .7), night);
        diffuseColor.a = mix(mix(.97, .74, basin), 1., clamp(foam, 0., 1.)) * smoothstep(0., 10., since);`)
      .replace("#include <normal_fragment_maps>", `float e = .05; vec2 slope = vec2(swell(ground + vec2(e, 0.)) - swell(ground - vec2(e, 0.)), swell(ground + vec2(0., e)) - swell(ground - vec2(0., e))) / (2. * e);
        normal = normalize((viewMatrix * vec4(normalize(vec3(-slope.x * .3, 1., -slope.y * .3)), 0.)).xyz);`);
  };
  const fine = new T.PlaneGeometry(10.3, 9.3, 300, 270).rotateX(-Math.PI / 2);
  // the open sea has a window for the fine part, which can rise
  const frame = new T.Shape([[-60, -60], [60, -60], [60, 60], [-60, 60]].map(p => new T.Vector2(...p))); frame.holes = [new T.Path([[-5.15, -4.65], [5.15, -4.65], [5.15, 4.65], [-5.15, 4.65]].map(p => new T.Vector2(...p)))];
  for (const geometry of [new T.ShapeGeometry(frame).rotateX(-Math.PI / 2), fine]) { const m = mesh(geometry, surface, 0, SEA, 0); m.castShadow = false; m.renderOrder = 1; }

  function shallows() { // land spread out softly: the closer to a shore, the brighter
    let field = new Float32Array(SW * SH);
    const g = Object.assign(document.createElement("canvas"), { width: SW, height: SH }).getContext("2d", { willReadFrequently: true }), k = SW / WORLD.w;
    g.setTransform(k, 0, 0, k, -WORLD.x * k, -WORLD.z * k); g.fillStyle = "#fff";
    const draw = (points, m = p => p) => { g.beginPath(); points.forEach((p, i) => g[i ? "lineTo" : "moveTo"](...m(p))); g.closePath(); };
    map.islands.forEach(i => { draw(smooth(i.shore)); g.fill(); }); draw(outline); g.fill();
    letters.forEach(([outer]) => { draw(outer, ([x, z]) => [x * title.scale.x + title.position.x, z * title.scale.z + title.position.z]); g.fill(); });
    const d = g.getImageData(0, 0, SW, SH).data; for (let i = 0; i < field.length; i++) field[i] = d[i * 4 + 3];
    for (let pass = 0; pass < 3; pass++) for (const [step, lines, long, jump] of [[1, SH, SW, SW], [SW, SW, SH, 1]]) {
      const next = new Float32Array(field.length), r = 9;
      for (let l = 0; l < lines; l++) { let sum = 0; for (let i = -r; i < long; i++) { if (i + r < long) sum += field[l * jump + (i + r) * step]; if (i - r - 1 >= 0) sum -= field[l * jump + (i - r - 1) * step]; if (i >= 0) next[l * jump + i * step] = sum / (2 * r + 1); } }
      field = next;
    }
    for (let i = 0; i < field.length; i++) coast.image.data[i] = Math.min(255, field[i] * 1.6);
    coast.needsUpdate = true;
  }
  function flow() { // after every change of the map
    for (let i = 0; i < map.when.length; i++) wave.image.data[i] = T.DataUtils.toHalfFloat(Math.min(60000, map.when[i]));
    wave.needsUpdate = true;
  }

  // ---- building and floating ----
  const drops = new Map();
  function build(id, up, still) {
    const { shut, open } = parts.get(id);
    if (shut) shut.visible = !up;
    open.visible = up;
    if (up && !still) drops.set(open, performance.now()); else open.children.forEach(b => { if (b.userData.y !== undefined) b.position.y = b.userData.y; });
  }
  function settle(now) {
    for (const [g, start] of drops) {
      let busy = false; const t = (now - start) / 1000;
      if (g.children[0].userData.y === undefined) { const k = Math.min(1, t / .35); g.position.y = (1 - k) ** 3 * 1.2; busy = k < 1; }
      else for (const b of g.children) { const k = Math.min(1, Math.max(0, (t - b.userData.wait) / .26)); b.visible = k > 0; b.position.y = b.userData.y + (1 - k * k) * 1.3; busy ||= k < 1; }
      if (!busy) drops.delete(g);
    }
    for (const b of boats) {
      const f = Math.min(1, Math.max(0, (water.level.value - map.arrives(b.t)) / 170)) || 0, s = f * f * (3 - 2 * f), t = water.time.value;
      b.g.position.y = LOW + .02 + (SEA - .13 - LOW) * s + Math.sin(t * 1.3 + b.turn * 9) * .018 * s;
      b.g.rotation.x = -.34 * (1 - s) + Math.sin(t * 1.1 + b.turn * 5) * .05 * s; b.g.rotation.z = Math.sin(t * .9 + b.turn) * .035 * s; b.g.rotation.y = b.turn + Math.sin(t * .4) * .08 * s;
    }
  }

  // ---- camera: shows a box of the world inside a box of the picture ----
  function look({ target, points, rect, stage, rise = 50, turn = 0 }) {
    camera.clearViewOffset(); camera.aspect = rect.w / rect.h; camera.updateProjectionMatrix();
    const a = rise * Math.PI / 180, b = turn * Math.PI / 180, way = new T.Vector3(Math.sin(b) * Math.cos(a), Math.sin(a), Math.cos(b) * Math.cos(a)), aim = new T.Vector3(...target);
    let near = 2, away = 90, v = new T.Vector3(), low, high;
    const measure = d => { camera.position.copy(aim).addScaledVector(way, d); camera.lookAt(aim); camera.updateMatrixWorld(); low = [9, 9]; high = [-9, -9]; for (const p of points) { v.set(...p).project(camera); low = [Math.min(low[0], v.x), Math.min(low[1], v.y)]; high = [Math.max(high[0], v.x), Math.max(high[1], v.y)]; } };
    for (let i = 0; i < 22; i++) { const d = (near + away) / 2; measure(d); if (high[0] - low[0] < 2 && high[1] - low[1] < 2) away = d; else near = d; }
    measure(away);
    const ox = (low[0] + high[0]) / 2 * rect.w / 2, oy = -(low[1] + high[1]) / 2 * rect.h / 2;
    camera.setViewOffset(rect.w, rect.h, -rect.x + ox, -rect.y + oy, stage.width, stage.height);
  }
  const onScreen = (x, y, h = .1) => { const v = new T.Vector3(px(x), h, pz(y)).project(camera); return [(v.x + 1) / 2 * 100, (1 - v.y) / 2 * 100]; };
  function night() {
    sun.color.set("#8FB4FF"); sun.intensity = .75; sun.position.set(6, 11, -5); sky.intensity = .3; sky.color.set("#5E7FC4"); water.night.value = 1; scene.background.set("#04131F");
    M.window.emissiveIntensity = 2.6; M.lamp.emissiveIntensity = 4;
    const glow = new T.PointLight("#FFC66A", 9, 8, 1.8); glow.position.copy(lamp); glow.position.y += .1; scene.add(glow);
    for (const i of map.islands.filter(i => i.prop.startsWith("house") || i.prop === "light")) { const l = new T.PointLight("#FFB04A", .7, 2, 2); l.position.set(px(i.x) + .3, .75, pz(i.y) + .5); scene.add(l); }
  }
  function draw(now) { water.time.value = now / 1000; settle(now); renderer.render(scene, camera); }
  function size({ width: w, height: h }) { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / Math.max(1, w * h)))); renderer.setSize(w, h, false); }
  for (const s of map.spots) build(s.id, false, true);
  flow();
  return { draw, size, look, flow, build, shallows, onScreen, night, title, water, half: TITLE / 2 * scale, busy: () => drops.size > 0 };
};
