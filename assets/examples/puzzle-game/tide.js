// Tidewright: where the water goes. The map, and when the tide reaches each part of it. No drawing here.
window.TIDE = (() => {
  "use strict";
  const STEP = 3, PAD = 60; // map units per water cell, open sea around the map

  // nodes: [x, y, radius, what stands there]. ring: islands around the seabed, in order.
  // dikes: closed links between islands. spots: channels a seawall can shut, dikes a sluice can open.
  const MAP = {
    w: 900, h: 800,
    nodes: {
      west: [95, 390, 70, "trees"], nw: [230, 110, 78, "houses"], north: [500, 72, 62, "tree"],
      ne: [780, 180, 80, "light"], east: [838, 430, 66, "tree"], se: [700, 692, 72, "houses"],
      south: [420, 730, 62, "trees"], sw: [170, 640, 78, "house"],
      a: [350, 400, 44, "tree"], b: [470, 270, 42, ""], c: [600, 400, 44, "house"], d: [470, 530, 42, "tree"]
    },
    ring: ["west", "nw", "north", "ne", "east", "se", "south", "sw"],
    dikes: [["nw", "north"], ["north", "ne"], ["ne", "east"], ["east", "se"], ["se", "south"], ["south", "sw"],
      ["a", "b"], ["b", "c"], ["c", "d"], ["d", "a"]],
    spots: [
      { id: "g-west", type: "wall", link: ["west", "sw"], name: "west channel" },
      { id: "g-mid", type: "wall", link: ["west", "a"], name: "middle channel" },
      { id: "g-north", type: "wall", link: ["north", "b"], name: "north channel" },
      { id: "g-east", type: "wall", link: ["c", "east"], name: "east channel" },
      { id: "g-south", type: "wall", link: ["d", "south"], name: "south channel" },
      { id: "k-west", type: "sluice", link: ["a", "b"], name: "upper pond dike" },
      { id: "k-east", type: "sluice", link: ["c", "d"], name: "lower pond dike" }
    ],
    things: [{ id: "bay", x: 668, y: 262 }, { id: "pond", x: 474, y: 412 }, { id: "garden", x: 655, y: 556 }]
  };

  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v);
    return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g;
  };

  // The shore of an island as 14 corner points; pictures and water use the same one.
  function shore(x, y, r, seed) {
    return Array.from({ length: 14 }, (_, i) => {
      const a = i / 14 * Math.PI * 2;
      const k = r * (1 + .09 * Math.sin(2 * a + seed) + .07 * Math.sin(3 * a + seed * 2.3) + .03 * Math.sin(5 * a + seed * 4.1));
      return [x + Math.cos(a) * k, y + Math.sin(a) * k * .94];
    });
  }
  const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  function closed(points) {
    const p = new Path2D(), n = points.length;
    p.moveTo(...middle(points[n - 1], points[0]));
    points.forEach((q, i) => p.quadraticCurveTo(...q, ...middle(q, points[(i + 1) % n])));
    p.closePath();
    return p;
  }

  class TideMap {
    constructor() {
      Object.assign(this, MAP);
      this.built = new Set();
      this.cols = Math.ceil((this.w + PAD * 2) / STEP); this.rows = Math.ceil((this.h + PAD * 2) / STEP);
      const ring = this.ring.map(id => this.nodes[id]);
      this.cx = ring.reduce((s, n) => s + n[0], 0) / ring.length; this.cy = ring.reduce((s, n) => s + n[1], 0) / ring.length;
      this.islands = Object.entries(this.nodes).map(([id, [x, y, r, prop]], i) => ({ id, x, y, r, prop, seed: i * 1.7 + r, shore: shore(x, y, r, i * 1.7 + r) }));
      this.seabed = new Path2D();
      this.ring.forEach((id, i) => {
        const next = this.ring[(i + 1) % this.ring.length];
        if (!i) this.seabed.moveTo(...this.nodes[id].slice(0, 2));
        this.seabed.quadraticCurveTo(...this.bend(id, next), ...this.nodes[next].slice(0, 2));
      });
      this.spots.forEach(s => Object.assign(s, this.along(s.link, this.midway(s.link))));
      this.survey();
    }
    bend(a, b) { // links bow a little, outward on the ring
      const [x1, y1] = this.nodes[a], [x2, y2] = this.nodes[b], n = this.ring.length, i = this.ring.indexOf(a), j = this.ring.indexOf(b);
      const outer = i >= 0 && j >= 0 && ((i + 1) % n === j || (j + 1) % n === i);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = mx - this.cx, dy = my - this.cy, l = Math.hypot(dx, dy) || 1, k = outer ? 26 : 12;
      return [mx + dx / l * k, my + dy / l * k];
    }
    link([a, b]) {
      const p = new Path2D();
      p.moveTo(...this.nodes[a].slice(0, 2)); p.quadraticCurveTo(...this.bend(a, b), ...this.nodes[b].slice(0, 2));
      return p;
    }
    shores([a, b]) { // where a link leaves one island and reaches the other, 0 to 1
      const p = this.nodes[a], q = this.nodes[b], l = Math.hypot(p[0] - q[0], p[1] - q[1]);
      return [p[2] / l, 1 - q[2] / l];
    }
    midway(link) { const [from, to] = this.shores(link); return (from + to) / 2; }
    along([a, b], t) {
      const p = this.nodes[a], q = this.nodes[b], c = this.bend(a, b), u = 1 - t;
      return {
        x: u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], y: u * u * p[1] + 2 * u * t * c[1] + t * t * q[1],
        angle: Math.atan2(2 * u * (c[1] - p[1]) + 2 * t * (q[1] - c[1]), 2 * u * (c[0] - p[0]) + 2 * t * (q[0] - c[0]))
      };
    }

    // When does the water reach every cell, given what stands on the map now?
    survey() {
      const { cols, rows } = this, size = cols * rows;
      const g = Object.assign(document.createElement("canvas"), { width: cols, height: rows }).getContext("2d", { willReadFrequently: true });
      const place = () => g.setTransform(1 / STEP, 0, 0, 1 / STEP, PAD / STEP, PAD / STEP);
      const read = () => { const d = g.getImageData(0, 0, cols, rows).data, m = new Uint8Array(size); for (let i = 0; i < size; i++) m[i] = Number(d[i * 4 + 3] > 110); return m; };
      place(); g.fill(this.seabed);
      const bed = read();
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cols, rows); place();
      g.lineCap = g.lineJoin = "round"; g.lineWidth = 26;
      this.dikes.forEach(l => g.stroke(this.link(l)));
      g.globalCompositeOperation = "destination-out";
      for (const s of this.spots) if (s.type === "sluice" && this.built.has(s.id)) { g.save(); g.translate(s.x, s.y); g.rotate(s.angle); g.fillRect(-17, -30, 34, 60); g.restore(); }
      g.globalCompositeOperation = "source-over";
      for (const s of this.spots) if (s.type === "wall" && this.built.has(s.id)) g.stroke(this.link(s.link));
      this.islands.forEach(i => g.fill(closed(i.shore)));
      const land = read();

      const when = new Float32Array(size).fill(Infinity), queue = [];
      const push = (i, t) => { when[i] = t; (queue[t] ||= []).push(i); };
      for (let i = 0; i < size; i++) if (!land[i] && !bed[i]) push(i, 0);
      let last = 0;
      for (let t = 0; t < queue.length; t++) {
        for (const i of queue[t] ?? []) {
          if (when[i] !== t) continue;
          last = t;
          const x = i % cols, y = (i - x) / cols, drag = 6 + 9 * noise(x / 13, y / 13);
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy, j = ny * cols + nx;
            if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= cols || ny >= rows || land[j] || !bed[j]) continue;
            const nt = t + Math.round(drag * (dx && dy ? 1.414 : 1));
            if (nt < when[j]) push(j, nt);
          }
        }
        queue[t] = null;
      }
      this.reach = when.slice(); // exact, for judging the result
      this.last = last + 100;
      let field = when; // runs a little way under the shore, so no gap shows along its edge
      for (let pass = 0; pass < 4; pass++) {
        const next = field.slice();
        for (let i = cols; i < size - cols; i++) if (field[i] === Infinity) next[i] = Math.min(field[i - 1], field[i + 1], field[i - cols], field[i + cols]);
        field = next;
      }
      this.when = field; this.bed = bed; this.land = land;
    }
    cell(x, y) { return Math.round((y + PAD) / STEP) * this.cols + Math.round((x + PAD) / STEP); }
    arrives(p) { return this.reach[this.cell(p.x, p.y)]; }
    wet(p) { return this.arrives(p) <= this.last; }
  }
  return { TideMap, STEP, PAD, noise };
})();
