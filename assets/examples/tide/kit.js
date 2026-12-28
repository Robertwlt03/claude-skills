// Tidewright: the mason's kit. Turns walls, arches, stairs, towers and trees into one single geometry.
window.KIT = (T, onTriangle) => {
  "use strict";
  const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0), colors = new Map();
  const tint = hex => { if (!colors.has(hex)) colors.set(hex, new T.Color(hex)); return colors.get(hex); };
  const KIND = { stone: 0, light: 1, bed: 2, leaf: 3, cloth: 4 };

  class Mason {
    constructor() { this.position = []; this.normal = []; this.color = []; this.kind = []; this.m = new T.Matrix4(); this.stack = []; }
    at(x, y, z, turn, work) { // everything inside work() is placed and turned
      this.stack.push(this.m.clone());
      this.m.multiply(new T.Matrix4().makeRotationY(turn).setPosition(x, y, z));
      work(); this.m = this.stack.pop();
      return this;
    }
    triangle(a, b, c, na, nb, nc, color, kind = KIND.stone) {
      const n = V().subVectors(b, a).cross(V().subVectors(c, a));
      if (n.lengthSq() < 1e-14) return;
      if (n.dot(na) + n.dot(nb) + n.dot(nc) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; }
      const hue = tint(color), p = [a, b, c].map(v => v.clone().applyMatrix4(this.m));
      p.forEach((v, i) => {
        this.position.push(v.x, v.y, v.z);
        const w = [na, nb, nc][i].clone().transformDirection(this.m); this.normal.push(w.x, w.y, w.z);
        this.color.push(hue.r, hue.g, hue.b); this.kind.push(kind);
      });
      if (kind !== KIND.light) onTriangle?.(...p);
    }
    quad(a, b, c, d, n, color, kind) { this.triangle(a, b, c, n, n, n, color, kind); this.triangle(a, c, d, n, n, n, color, kind); }

    // a cut stone: x, z are its middle, y its foot; every edge has a fine chamfer that catches the light
    box(x, y, z, w, h, d, color, c = .007, kind) {
      const X = w / 2, Z = d / 2, s = (a, b) => [-1, 1].flatMap(i => [-1, 1].map(j => [i * a, j * b]));
      c = Math.min(c, w / 3, h / 3, d / 3);
      const p = (px, py, pz) => V(x + px, y + h / 2 + py, z + pz), H = h / 2, ring = l => [l[0], l[1], l[3], l[2]];
      const face = (points, n) => this.quad(...points, n, color, kind);
      for (const i of [-1, 1]) {
        face(ring(s(H - c, Z - c)).map(([a, b]) => p(i * X, a, b)), V(i, 0, 0));
        face(ring(s(X - c, Z - c)).map(([a, b]) => p(a, i * H, b)), V(0, i, 0));
        face(ring(s(X - c, H - c)).map(([a, b]) => p(a, b, i * Z)), V(0, 0, i));
        for (const j of [-1, 1]) {
          face([p(i * X, j * (H - c), -Z + c), p(i * X, j * (H - c), Z - c), p(i * (X - c), j * H, Z - c), p(i * (X - c), j * H, -Z + c)], V(i, j, 0).normalize());
          face([p(-X + c, i * H, j * (Z - c)), p(X - c, i * H, j * (Z - c)), p(X - c, i * (H - c), j * Z), p(-X + c, i * (H - c), j * Z)], V(0, i, j).normalize());
          face([p(i * X, -H + c, j * (Z - c)), p(i * X, H - c, j * (Z - c)), p(i * (X - c), H - c, j * Z), p(i * (X - c), -H + c, j * Z)], V(i, 0, j).normalize());
        }
      }
      return this;
    }

    // a turned shape: profile is a list of [radius, height]; corners sharper than 35 degrees stay sharp
    turned(x, y, z, profile, color, sides = 28, kind) {
      const flat = sides <= 8, bands = [];
      for (let i = 0; i + 1 < profile.length; i++) {
        const [r0, h0] = profile[i], [r1, h1] = profile[i + 1], l = Math.hypot(r1 - r0, h1 - h0);
        bands.push(l < 1e-6 ? null : [(h1 - h0) / l, (r0 - r1) / l]);
      }
      const blend = (a, b) => { if (!b || !a || a[0] * b[0] + a[1] * b[1] < .82) return a; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
      const turn = flat ? Math.PI / sides : 0;
      bands.forEach((band, i) => {
        if (!band) return;
        const low = blend(band, bands[i - 1]), high = blend(band, bands[i + 1]), [r0, h0] = profile[i], [r1, h1] = profile[i + 1];
        for (let k = 0; k < sides; k++) {
          const a = k / sides * Math.PI * 2 + turn, b = (k + 1) / sides * Math.PI * 2 + turn, mid = (a + b) / 2;
          const p = (t, r, h) => V(x + Math.cos(t) * r, y + h, z + Math.sin(t) * r), n = (t, q) => V(Math.cos(flat ? mid : t) * q[0], q[1], Math.sin(flat ? mid : t) * q[0]);
          this.triangle(p(a, r0, h0), p(b, r0, h0), p(b, r1, h1), n(a, low), n(b, low), n(b, high), color, kind);
          this.triangle(p(a, r0, h0), p(b, r1, h1), p(a, r1, h1), n(a, low), n(b, high), n(a, high), color, kind);
        }
      });
      return this;
    }
    // four-sided with its sides along the axes; width instead of radius
    square(x, y, z, profile, color, kind) { return this.turned(x, y, z, profile.map(([w, h]) => [w / Math.SQRT2, h]), color, 4, kind); }

    arch(x, y, w, h, points = 12) { // outline of an opening with a round head, counterclockwise
      const r = w / 2, line = [[x - r, y], [x + r, y]];
      for (let i = 0; i <= points; i++) { const a = i / points * Math.PI; line.push([x + Math.cos(a) * r, y + h - r + Math.sin(a) * r]); }
      return line.map(p => new T.Vector2(...p));
    }
    plate(shape, depth, color, kind) { // an outline in x and y, as thick as depth, centered on z
      const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 }), p = g.attributes.position, n = g.attributes.normal;
      const v = (a, i, o = 0) => V(a.getX(i), a.getY(i), a.getZ(i) + o);
      for (let i = 0; i < p.count; i += 3) this.triangle(v(p, i, -depth / 2), v(p, i + 1, -depth / 2), v(p, i + 2, -depth / 2), v(n, i), v(n, i + 1), v(n, i + 2), color, kind);
      return this;
    }
    // a wall along x with a row of arches cut through it
    arcade(length, height, depth, count, open, tall, color, foot = 0) {
      const shape = new T.Shape([[-length / 2, 0], [length / 2, 0], [length / 2, height], [-length / 2, height]].map(p => new T.Vector2(...p)));
      const step = length / count;
      for (let i = 0; i < count; i++) shape.holes.push(new T.Path(this.arch(-length / 2 + (i + .5) * step, foot + .001, open, tall).reverse()));
      return this.plate(shape, depth, color);
    }
    // steps going down along +x from height y; each a block down to the floor
    stairs(x, y, z, turn, width, drop, color, rise = .036, tread = .052, floor = drop) {
      return this.at(x, y, z, turn, () => {
        const n = Math.max(1, Math.round(drop / rise));
        for (let i = 1; i < n; i++) { const top = -i * drop / n; this.box((i - .5) * tread, -floor, 0, tread, top + floor, width, color, .004); }
      });
    }
    window(x, y, z, turn, w, h, color, glow = true, frame) { // a narrow arched window on a wall that looks along +x
      return this.at(x, y, z, turn + Math.PI / 2, () => {
        if (frame) { this.box(0, -.022, .008, w + .035, .014, .03, frame, .003); }
        this.at(0, 0, .0005, 0, () => this.plate(new T.Shape(this.arch(0, 0, w, h, 10)), .004, color, glow ? KIND.light : KIND.stone));
      });
    }
    windows(half, y, w, h, color, frame, sides = [0, 1, 2, 3]) { // the same window on the sides of a square tower
      for (const s of sides) { const a = s * Math.PI / 2; this.window(Math.cos(a) * half, y, -Math.sin(a) * half, a, w, h, color, true, frame); }
      return this;
    }
    cypress(x, y, z, h, color) {
      const r = h * .098, line = [[0, 0], [.5, .015], [.84, .1], [1, .26], [.95, .42], [.76, .6], [.5, .77], [.24, .91], [0, 1]];
      this.turned(x, y, z, [[.009, 0], [.009, h * .1]], "#6B5560", 6);
      return this.turned(x, y + h * .06, z, line.map(([a, b]) => [a * r, b * h]), color, 14, KIND.leaf);
    }
    finial(x, y, z, h, color) { return this.turned(x, y, z, [[.012, 0], [.012, h * .2], [.022, h * .3], [.012, h * .4], [.005, h * .55], [0, h]], color, 10); }
    geometry() {
      const g = new T.BufferGeometry();
      for (const [name, size] of [["position", 3], ["normal", 3], ["color", 3], ["kind", 1]]) g.setAttribute(name, new T.Float32BufferAttribute(this[name], size));
      return g;
    }
  }
  return { Mason, KIND, UP };
};
