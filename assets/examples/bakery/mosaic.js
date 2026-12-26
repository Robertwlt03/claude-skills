// Draws the paving: every stone is one instance with its own outline, lit in the shader.
// createMosaic(canvas, set) -> { draw(view), recolor(scene, pick) } or null without WebGL 2.
window.createMosaic = (canvas, set) => {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;

  const VERTEX = `
layout(location=0) in vec2 corner;
layout(location=1) in vec4 place;      // x, y here; x, y in the picture before
layout(location=2) in vec4 round1;     // outline: r0, then harmonics 2 to 5
layout(location=3) in vec4 round2;
layout(location=4) in float radius;
layout(location=5) in vec3 color;
layout(location=6) in vec4 was1;
layout(location=7) in vec4 was2;
layout(location=8) in float wasRadius;
layout(location=9) in vec3 wasColor;
layout(location=10) in vec2 time;      // when it lands here, when it leaves again
uniform vec2 canvasSize, origin, pointer;
uniform float unit, before, now, next, loose, press, flying;
out vec2 p; out vec2 world;
flat out vec4 h1, h2; flat out float r0, lift; flat out vec3 tint; flat out vec4 luck; flat out vec2 turn, lean;
const float SPAN = .42;
vec4 hash(float n) { return fract(sin(vec4(n, n + 7.3, n + 19.7, n + 41.1)) * vec4(43758.5453, 22578.1459, 19642.349, 31415.926)); }
void main() {
  luck = hash(place.x * 1.31 + place.y * .77);
  float e = clamp((now * (1. + SPAN) - time.x) / SPAN, 0., 1.);
  bool gone = next * (1. + SPAN) > time.y;
  bool air = e < 1. || loose > 0.;
  gl_Position = vec4(2.);
#ifndef DENT
  if (e <= 0. || gone || air != (flying > 0.)) return;
#endif
  float m = e * e * (3. - 2. * e);
  m = mix(m, 1. - pow(1. - e, 3.), .35);
  float bow = sin(3.14159 * e);
  vec2 from = place.zw - vec2(0., before), here = place.xy;
#ifdef DENT
  m = 1.; bow = 0.;
#endif
  vec2 way = here - from;
  vec2 q = mix(from, here, m) + vec2(-way.y, way.x) * bow * (luck.x - .5) * .3;
  h1 = mix(was1, round1, m); h2 = mix(was2, round2, m);
  r0 = mix(wasRadius, radius, m); tint = mix(wasColor, color, m);
  float near = press * exp(-dot(q - pointer, q - pointer) / 12000.);
  lift = bow * (26. + 60. * luck.y) + loose * (4. + 5. * luck.z) * step(1., e) + near * 13.;
  float spin = 6.28318 * floor(luck.z * 3. - 1.) * (1. - m);
  turn = vec2(cos(spin), sin(spin));
  lean = (luck.zw - .5) * (.27 + loose * .55) + bow * .8 * vec2(sin(e * 11. + luck.x * 6.), cos(e * 9. + luck.y * 6.))
       + near * .85 * (q - pointer) / (30. + length(q - pointer));
  float reach = r0 * 1.42 + 2.;
#ifdef SHADOW
  reach += 7. + lift * .4;
  q += vec2(.55, .68) * (1.6 + lift * .8);
#endif
  float grow = 1. + lift / 330.;
  p = corner * reach;
  vec2 o = vec2(p.x * turn.x - p.y * turn.y, p.x * turn.y + p.y * turn.x) * grow;
  vec2 at = origin + (q + o) * unit;
  world = at;
  gl_Position = vec4(at / canvasSize * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;
  const FRAGMENT = `
in vec2 p; in vec2 world;
flat in vec4 h1, h2; flat in float r0, lift; flat in vec3 tint; flat in vec4 luck; flat in vec2 turn, lean;
uniform sampler2D grain;
uniform vec2 screen; uniform float unit, viewTop;
out vec4 paint;
const vec3 SUN = normalize(vec3(-.55, -.66, .52));
void main() {
  float l = max(length(p), .001);
  vec2 d = p / l;
  vec2 c2 = vec2(d.x * d.x - d.y * d.y, 2. * d.x * d.y);
  vec2 c3 = vec2(c2.x * d.x - c2.y * d.y, c2.x * d.y + c2.y * d.x);
  vec2 c4 = vec2(c2.x * c2.x - c2.y * c2.y, 2. * c2.x * c2.y);
  vec2 c5 = vec2(c3.x * c2.x - c3.y * c2.y, c3.x * c2.y + c3.y * c2.x);
  float r = r0 + dot(h1.xy, c2) + dot(h1.zw, c3) + dot(h2.xy, c4) + dot(h2.zw, c5);
  float slope = 2. * (h1.y * c2.x - h1.x * c2.y) + 3. * (h1.w * c3.x - h1.z * c3.y)
              + 4. * (h2.y * c4.x - h2.x * c4.y) + 5. * (h2.w * c5.x - h2.z * c5.y);
  r = max(r, 1.);
#ifdef SHADOW
  float soft = 5. + lift * .35;
  float k = 1. - smoothstep(-soft * .7, soft, l - r);
  paint = vec4(.012, .03, .028, k * .86 / (1. + lift * .018));
  if (paint.a < .01) discard;
  return;
#endif
  float cover = clamp((r - l) * unit + .5, 0., 1.);
  if (cover <= 0.) discard;
  float t = min(l / r, 1.);
  vec2 outward = d - vec2(-d.y, d.x) * slope / r;
  float t2 = t * t;
#ifdef DENT
  // the print a stone leaves in the sand
  vec2 dip = -outward * t2 * t2 * .9;
  float lit = .5 + .6 * dot(normalize(vec3(dip, 1.)), SUN);
  vec4 sand = texture(grain, world / unit * .011);
  paint = vec4(pow(vec3(.33, .26, .17) * lit * (.75 + .5 * sand.b), vec3(1.)) * .9, cover);
  return;
#endif
  vec4 g = texture(grain, p * .0125 + luck.xy);
  vec4 fine = texture(grain, p * .045 + luck.zw);
  vec2 n = outward * (.16 * t + 1.5 * t2 * t2 * t2) + lean + (g.rg * .42 + fine.rg * .16) * (.5 + luck.w * .8);
  n = vec2(n.x * turn.x - n.y * turn.y, n.x * turn.y + n.y * turn.x);
  vec3 N = normalize(vec3(n, 1.));
  vec3 base = pow(tint, vec3(2.2));
  base = max(mix(vec3(dot(base, vec3(.3, .6, .1))), base, 1.16), 0.);
  float dark = 1. - smoothstep(.02, .3, dot(base, vec3(.33)));
  base *= .72 + .62 * g.b;
  base *= 1. - .3 * smoothstep(.62, .8, fine.a) * (1. - dark * .5);
  base += dark * .1 * smoothstep(.72, .9, fine.a) * vec3(.8, 1., .95);
  float vein = abs(dot(p, vec2(cos(luck.x * 6.3), sin(luck.x * 6.3))) + (luck.y - .5) * r0 + (g.b - .5) * 9.);
  base = mix(base, vec3(.5, .55, .5), dark * step(.86, luck.w) * (1. - smoothstep(.3, 1.3, vein)) * .75);
  float sun = max(dot(N, SUN), 0.);
  float open = 1. - .62 * t2 * t2 * t2;
  // the eye stands at the lower edge of the window: the shine wanders as the page moves
  vec2 seen = (vec2(world.x, world.y - viewTop) - screen * vec2(.5, .62)) / screen.y;
  sun *= 1.2 - .42 * smoothstep(-.7, .9, seen.x * .7 + seen.y);  // the low sun reaches the upper left first
  vec3 V = normalize(vec3(-seen * vec2(.7, .9), 1.));
  float half_ = max(dot(N, normalize(SUN + V)), 0.);
  float wet = .55 + .45 * smoothstep(.35, .65, texture(grain, world / unit * .0011).b);
  float shine = pow(half_, 110.) * 2.1 + pow(half_, 22.) * .2;
  vec3 R = reflect(-V, N);
  float sky = smoothstep(-.1, .95, -R.y * .8 - R.x * .35) * (.05 + .3 * pow(1. - max(dot(N, V), 0.), 2.));
  vec3 color = base * (vec3(2.5, 2.26, 1.86) * sun * mix(1., .72, dark) + mix(vec3(.52, .4, .3), vec3(.22, .29, .33), dark) * (.6 + .4 * N.z)) * open;
  color += (shine * vec3(1., .95, .84) + sky * vec3(.62, .82, .92)) * wet * open * (.62 + .3 * dark);
  color = color / (1. + .16 * color);
  paint = vec4(pow(color, vec3(1. / 2.2)), cover);
}`;
  const BED = `
uniform sampler2D grain; uniform vec2 origin, canvasSize; uniform float unit;
out vec4 paint;
void main() {
  vec2 w = (vec2(gl_FragCoord.x, canvasSize.y - gl_FragCoord.y) - origin) / unit;
  vec4 a = texture(grain, w * .004), b = texture(grain, w * .03);
  float lit = .62 - .5 * dot(a.rg + b.rg, vec2(.55, .66));
  paint = vec4(vec3(.42, .35, .24) * lit * (.6 + .5 * a.b + .25 * b.a), 1.);
}`;
  const head = "#version 300 es\nprecision highp float;\nprecision highp int;\n";
  const program = (vertex, fragment) => {
    const made = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, head + text);
      gl.compileShader(shader);
      gl.attachShader(made, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return null;
    const at = {};
    for (let i = gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i--;) {
      const { name } = gl.getActiveUniform(made, i);
      at[name] = gl.getUniformLocation(made, name);
    }
    return { made, at };
  };
  const stone = program(VERTEX, FRAGMENT);
  const shadow = program("#define SHADOW\n" + VERTEX, "#define SHADOW\n" + FRAGMENT);
  const dent = program("#define DENT\n" + VERTEX, "#define DENT\n" + FRAGMENT);
  const bed = program("layout(location=0) in vec2 corner; void main() { gl_Position = vec4(corner, 0., 1.); }", BED);
  if (!stone || !shadow || !dent || !bed) return null;

  // one tiling noise picture: slope (rg), height (b), speckle (a)
  const size = 256, height = new Float32Array(size * size), speck = new Float32Array(size * size);
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const noise = (into, cells, strength) => {
    const grid = Float32Array.from({ length: cells * cells }, random), step = size / cells;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const gx = x / step, gy = y / step, x0 = Math.floor(gx), y0 = Math.floor(gy);
      const s = (v) => v * v * (3 - 2 * v), fx = s(gx - x0), fy = s(gy - y0);
      const v = (i, j) => grid[((y0 + j) % cells) * cells + ((x0 + i) % cells)];
      into[y * size + x] += strength * ((v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy);
    }
  };
  [[8, .45], [16, .27], [32, .16], [64, .12]].forEach(([cells, strength]) => noise(height, cells, strength));
  [[64, .5], [128, .5]].forEach(([cells, strength]) => noise(speck, cells, strength));
  const pixels = new Uint8Array(size * size * 4), h = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    pixels.set([128 + 900 * (h(x - 1, y) - h(x + 1, y)), 128 + 900 * (h(x, y - 1) - h(x, y + 1)), 255 * height[i], 255 * speck[i]]
      .map((v) => Math.max(0, Math.min(255, v))), i * 4);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

  // the stones: 16 bytes each, see work/gen/pack.py
  const bytes = Uint8Array.from(atob(set.data), (c) => c.charCodeAt(0)), data = new DataView(bytes.buffer);
  let at = 0;
  const read = (count) => {
    const list = Array.from({ length: count }, (_, i) => {
      const o = at + i * 16, shape = [];
      for (let k = 5; k < 13; k++) shape.push(data.getInt8(o + k) / 12);
      return { x: data.getInt16(o, true) / 16, y: data.getInt16(o + 2, true) / 16, r: bytes[o + 4] / 6, shape,
        color: [bytes[o + 13] / 255, bytes[o + 14] / 255, bytes[o + 15] / 255] };
    });
    at += count * 16;
    return list;
  };
  const corner = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corner);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const LAYOUT = [4, 4, 4, 1, 3, 4, 4, 1, 3, 2], STRIDE = 30;
  const fill = (group) => {
    const all = new Float32Array(group.stones.length * STRIDE);
    group.stones.forEach((s, i) => {
      const f = s.from ?? s;
      all.set([s.x, s.y, f.x, f.y, ...s.shape, s.r, ...s.color, ...f.shape, f.r, ...f.color, s.lands ?? -1, s.leaves ?? 9], i * STRIDE);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, group.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, all, gl.STATIC_DRAW);
  };
  const upload = (stones) => {
    const group = { stones, vao: gl.createVertexArray(), buffer: gl.createBuffer() };
    gl.bindVertexArray(group.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, corner);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    fill(group);
    let offset = 0;
    LAYOUT.forEach((length, i) => {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, length, gl.FLOAT, false, STRIDE * 4, offset * 4);
      gl.vertexAttribDivisor(i + 1, 1);
      offset += length;
    });
    return group;
  };

  const base = read(set.base);
  let earlier = null;
  const scenes = set.scenes.map(([name, grounds, count]) => {
    const kept = base.filter((_, i) => bytes[at + (i >> 3)] >> (i & 7) & 1);
    at += Math.ceil(set.base / 8);
    const ground = [...kept, ...read(grounds)], figure = read(count);
    figure.forEach((s, i) => {
      const origin = data.getUint16(at + i * 2, true);
      // laid from the lower left to the upper right, a little out of step
      s.lands = Math.min(1, Math.max(0, .1 + .55 * s.x / set.w + .3 * (1 - s.y / set.h) + (random() - .5) * .3));
      if (origin < 65535) {
        s.from = earlier[origin];
        earlier[origin].leaves = s.lands;
      } else if (earlier) {
        const side = s.x > set.w / 2 ? 1 : -1;
        s.from = { ...s, x: set.w / 2 + side * set.w * (.58 + random() * .2), y: s.y + (random() - .3) * 200 + set.h * .4 };
      }
    });
    at += count * 2;
    earlier = figure;
    return { name, ground, figure };
  });
  for (const s of scenes) { s.ground = upload(s.ground); s.figure = upload(s.figure); }
  const above = upload(base.filter((s) => s.y > set.h - 40)), below = upload(base.filter((s) => s.y < 40));
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);

  /** view: { unit, left, tops: [canvas px of each scene], done: [0..1], viewTop, screen: [w, h], pointer: [x, y], press } */
  const draw = (view) => {
    const { width, height } = canvas, { unit, tops, done } = view;
    const visible = (i, more = 0) => tops[i] + (set.h + more) * unit > 0 && tops[i] - more * unit < height;
    gl.viewport(0, 0, width, height);
    const use = ({ made, at: u }) => {
      gl.useProgram(made);
      gl.uniform2f(u.canvasSize, width, height);
      gl.uniform2f(u.screen, ...view.screen);
      gl.uniform1f(u.viewTop, view.viewTop);
      gl.uniform1f(u.unit, unit);
      return u;
    };
    const put = (u, i, group, shift = 0, flying = 0) => {
      const figure = group === scenes[i].figure, top = tops[i] + shift * unit;
      gl.uniform2f(u.origin, view.left, top);
      gl.uniform2f(u.pointer, (view.pointer[0] - view.left) / unit, (view.pointer[1] - top) / unit);
      gl.uniform1f(u.press, view.press);
      gl.uniform1f(u.before, i ? (tops[i] - tops[i - 1]) / unit : 0);
      gl.uniform1f(u.now, figure ? done[i] : 1);
      gl.uniform1f(u.next, figure ? done[i + 1] ?? 0 : 0);
      gl.uniform1f(u.loose, figure && scenes[i].name === "scatter" ? 1 : 0);
      gl.uniform1f(u.flying, flying);
      gl.bindVertexArray(group.vao);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, group.stones.length);
    };
    let u = use(bed);
    gl.uniform2f(u.origin, view.left, tops[0]);
    gl.bindVertexArray(above.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    u = use(dent);
    scenes.forEach((s, i) => s.name !== "scatter" && visible(i) && put(u, i, s.figure));
    for (const pass of [shadow, stone]) {
      u = use(pass);
      scenes.forEach((s, i) => {
        if (!visible(i, 40)) return;
        put(u, i, s.ground);
        put(u, i, s.figure);
        if (!i || tops[i] - tops[i - 1] > set.h * unit + 2) put(u, i, above, -set.h);
        if (i + 1 === scenes.length || tops[i + 1] - tops[i] > set.h * unit + 2) put(u, i, below, set.h);
      });
    }
    for (const pass of [shadow, stone]) {
      u = use(pass);
      scenes.forEach((s, i) => visible(i, set.h * .8) && (done[i] < 1 || s.name === "scatter") && done[i] > 0 && put(u, i, s.figure, 0, 1));
    }
  };
  /** gives single stones of a picture another color */
  const recolor = (name, pick) => {
    const { figure } = scenes.find((s) => s.name === name);
    figure.stones.forEach((s) => { s.color = pick(s) || s.color; });
    fill(figure);
  };
  return { draw, recolor, scenes: scenes.map((s) => s.name) };
};
