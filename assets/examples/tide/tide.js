// Tidewright: where the water goes. The map, and when the tide reaches each part of it. No drawing here.
window.TIDE = (() => {
  "use strict";
  const STEP = 3, PAD = 90; // map units per water cell, open sea around the map

  // nodes: [x, y, half width, half depth]. ring: islands around the seabed, in order.
  // dikes: closed links between islands. spots: channels a seawall can shut, dikes a sluice can open.
  const MAP = {
    w: 900, h: 800,
    nodes: {
      west: [66, 350, 60, 62], nw: [40, 70, 104, 95], north: [560, 70, 58, 54],
      ne: [846, 70, 80, 78], east: [846, 560, 58, 60], se: [846, 752, 80, 70],
      south: [350, 752, 60, 56], sw: [66, 752, 76, 72],
      a: [350, 350, 42, 42], b: [560, 350, 42, 42], c: [560, 560, 42, 42], d: [350, 560, 42, 42]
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
    things: [{ id: "bay", x: 712, y: 300 }, { id: "pond", x: 455, y: 455 }, { id: "garden", x: 640, y: 656 }]
  };

  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = u * u * (3 - 2 * u), g = v * v * (3 - 2 * v);
    return (hash(i, j) * (1 - f) + hash(i + 1, j) * f) * (1 - g) + (hash(i, j + 1) * (1 - f) + hash(i + 1, j + 1) * f) * g;
  };

  // The shore of an island: a rectangle; the model stands on the same one.
  const shore = ([x, y, hw, hd]) => [[x - hw, y - hd], [x + hw, y - hd], [x + hw, y + hd], [x - hw, y + hd]];
  function closed(points) {
    const p = new Path2D();
    points.forEach((q, i) => p[i ? "lineTo" : "moveTo"](...q));
    p.closePath();
    return p;
  }

  class TideMap {
    constructor() {
      Object.assign(this, MAP);
      this.built = new Set();
      this.cols = Math.ceil((this.w + PAD * 2) / STEP); this.rows = Math.ceil((this.h + PAD * 2) / STEP);
      this.islands = Object.entries(this.nodes).map(([id, n]) => ({ id, x: n[0], y: n[1], hw: n[2], hd: n[3], shore: shore(n) }));
      this.seabed = closed(this.ring.map(id => this.nodes[id].slice(0, 2)));
      this.spots.forEach(s => Object.assign(s, this.along(s.link, this.midway(s.link))));
      this.survey();
    }
    link([a, b]) {
      const p = new Path2D();
      p.moveTo(...this.nodes[a].slice(0, 2)); p.lineTo(...this.nodes[b].slice(0, 2));
      return p;
    }
    shores([a, b]) { // where a link leaves one island and reaches the other, 0 to 1
      const p = this.nodes[a], q = this.nodes[b], dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]), k = dx > dy ? 2 : 3, l = Math.max(dx, dy);
      return [p[k] / l, 1 - q[k] / l];
    }
    midway(link) { const [from, to] = this.shores(link); return (from + to) / 2; }
    along([a, b], t) {
      const p = this.nodes[a], q = this.nodes[b];
      return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, angle: Math.atan2(q[1] - p[1], q[0] - p[0]) };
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
      let field = when; // runs under the shore, so no gap shows along its edge
      for (let pass = 0; pass < 7; pass++) {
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
