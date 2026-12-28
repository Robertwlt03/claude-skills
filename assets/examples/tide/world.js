// Tidewright: light, water, haze and camera around the island. One canvas for the whole page.
window.WORLD = async (canvas, map, { samples = 4, shadow = 4096, mirror = .5 } = {}) => {
  const T = await import("three"), { STEP, PAD } = window.TIDE;

  // ---- how much stands around each point: a small volume that darkens corners, arches and eaves ----
  const VOX = { x: -5.4, y: -.9, z: -4.8, s: .075, nx: 144, ny: 78, nz: 128 }, grid = new Float32Array(VOX.nx * VOX.ny * VOX.nz);
  const stamp = (x, y, z) => { const i = Math.floor((x - VOX.x) / VOX.s), j = Math.floor((y - VOX.y) / VOX.s), k = Math.floor((z - VOX.z) / VOX.s); if (i >= 0 && j >= 0 && k >= 0 && i < VOX.nx && j < VOX.ny && k < VOX.nz) grid[i + VOX.nx * (j + VOX.ny * k)] = 1; };
  const island = window.ISLAND(T, map, (a, b, c) => {
    if (Math.max(a.y, b.y, c.y) < VOX.y) return;
    const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / .06));
    if (n > 200) return; // the seabed: handled by height below
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, w = 1 - u - v; stamp(a.x * w + b.x * u + c.x * v, a.y * w + b.y * u + c.y * v, a.z * w + b.z * u + c.z * v); }
  });
  const { Y, KIND } = island, EBB = Y.bed - .09;
  function blurred() {
    const { nx, ny, nz } = VOX; let from = grid, to = new Float32Array(grid.length);
    for (let pass = 0; pass < 2; pass++) for (const [step, long, a, sa, b, sb] of [[1, nx, ny, nx, nz, nx * ny], [nx, ny, nx, 1, nz, nx * ny], [nx * ny, nz, nx, 1, ny, nx]]) {
      for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) {
        const o = i * sa + j * sb; let sum = 0;
        for (let k = -2; k < long; k++) { if (k + 2 < long) sum += from[o + (k + 2) * step]; if (k - 3 >= 0) sum -= from[o + (k - 3) * step]; if (k >= 0) to[o + k * step] = sum / 5; }
      }
      [from, to] = [to, from];
    }
    return Uint8Array.from(from, v => Math.min(255, v * 420));
  }
  const around = new T.Data3DTexture(blurred(), VOX.nx, VOX.ny, VOX.nz);
  Object.assign(around, { format: T.RedFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, unpackAlignment: 1, needsUpdate: true });

  // ---- distance to the shore, for depth color and the line where water meets stone ----
  const SHORE = { n: 280, half: 7 }, coast = new Float32Array(SHORE.n ** 2 * 4);
  const outside = (x, z, [cx, cz, hw, hd]) => { const a = Math.abs(x - cx) - hw, b = Math.abs(z - cz) - hd; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); };
  for (let j = 0, o = 0; j < SHORE.n; j++) for (let i = 0; i < SHORE.n; i++, o += 4) {
    const x = ((i + .5) / SHORE.n * 2 - 1) * SHORE.half, z = ((j + .5) / SHORE.n * 2 - 1) * SHORE.half;
    coast[o] = Math.min(...island.quays.map(q => outside(x, z, q))); coast[o + 1] = Math.min(coast[o], ...island.dikes.map(q => outside(x, z, q)));
    let inside = false, near = 99; const c = island.corners;
    for (let p = 0, q = c.length - 1; p < c.length; q = p++) {
      const [ax, az] = c[q], [bx, bz] = c[p], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      near = Math.min(near, Math.hypot(x - ax - dx * t, z - az - dz * t)); if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
    }
    coast[o + 2] = inside ? -near : near;
  }
  const half = a => Uint16Array.from(a, v => T.DataUtils.toHalfFloat(Math.min(60000, v)));
  const soft = t => Object.assign(t, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, needsUpdate: true });
  const shoreMap = soft(new T.DataTexture(half(coast), SHORE.n, SHORE.n, T.RGBAFormat, T.HalfFloatType));
  const whenMap = soft(new T.DataTexture(half(map.when), map.cols, map.rows, T.RedFormat, T.HalfFloatType));

  // ---- palette: dawn and night ----
  const color = hex => new T.Color(hex), raw = hex => { const c = new T.Color(); c.setStyle(hex, T.LinearSRGBColorSpace); return c; }; // raw: mixed like a CSS gradient
  const DAWN = { top: raw("#E7BDB3"), low: raw("#F3E2D8"), shallow: color("#8FD3C6"), deep: color("#4590A8"), sun: color("#FFE8CC"), sky: color("#A6B8F2"), ground: color("#CFA8B8") };
  const NIGHT = { top: raw("#151D3D"), low: raw("#33516B"), shallow: color("#2F6A78"), deep: color("#16324C"), sun: color("#A9C4FF"), sky: color("#44588F"), ground: color("#3A3F70") };
  const U = {
    uAround: { value: around }, uShore: { value: shoreMap }, uWhen: { value: whenMap }, uMirror: { value: null },
    uSea: { value: 0 }, uStory: { value: 1 }, uLevel: { value: 0 }, uTime: { value: 0 }, uNight: { value: 0 }, uClip: { value: -99 }, uHaze: { value: 1 },
    uRes: { value: new T.Vector2(1, 1) }, uTop: { value: raw("#fff") }, uLow: { value: raw("#fff") }, uShallow: { value: color("#fff") }, uDeep: { value: color("#fff") }, uSun: { value: new T.Vector3() },
    uRings: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, -99, 0)) }, uGlow: { value: 0 }
  };
  const n = v => v.toFixed(4), GLSL = `
    uniform sampler2D uShore, uWhen, uMirror; uniform highp sampler3D uAround;
    uniform vec4 uRings[8]; uniform float uGlow; uniform float uSea, uStory, uLevel, uTime, uNight, uClip, uHaze; uniform vec2 uRes; uniform vec3 uTop, uLow, uShallow, uDeep, uSun, uSun_dir;
    varying vec3 vWorld; varying vec3 vWorldN;
    float arrives(vec2 g) { vec2 m = (g * 100. + vec2(${n(map.w / 2 + PAD)}, ${n(map.h / 2 + PAD)})) / vec2(${n(map.cols * STEP)}, ${n(map.rows * STEP)}); return any(lessThan(m, vec2(0.))) || any(greaterThan(m, vec2(1.))) ? 0. : texture(uWhen, m).r; }
    float seaAt(vec2 g) { float t = 1. - exp(-max(0., uLevel - arrives(g)) / 420.); return mix(mix(${n(EBB)}, ${n(Y.high)}, t), uSea, uStory); }
    vec3 skyAt(float v) { vec3 c = mix(uLow, uTop, clamp(v, 0., 1.)); return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float hazeAt(vec3 p) { vec3 toward = p - cameraPosition; float back = length(toward) - length(cameraPosition - vec3(0., .4, 0.)); return clamp(smoothstep(-2., 13., back) * .36 + smoothstep(7., 24., length(p.xz)), 0., 1.) * uHaze; }`, PIXEL = `
    vec3 skyHere() { return skyAt(gl_FragCoord.y / uRes.y); }
    vec3 dither(vec3 c) { return c + (hash(gl_FragCoord.xy) - .5) / 255. * .8; }`;

  const patch = (material, vertex, fragment, extra = "") => {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, U);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${GLSL}\n${extra}`)
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n vWorldN = normalize(mat3(modelMatrix) * objectNormal);`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertex}\n vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;`);
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${GLSL}${PIXEL}\n${extra}`)
        .replace("#include <clipping_planes_fragment>", "if (vWorld.y < uClip) discard;")
        .replace("#include <opaque_fragment>", `${fragment}\n#include <opaque_fragment>`)
        .replace("#include <dithering_fragment>", "gl_FragColor.rgb = dither(gl_FragColor.rgb);");
    };
    return material;
  };
  const stone = patch(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), "vKind = kind;", `
    vec3 q = vWorld, m = normalize(vWorldN);
    vec3 cell = vec3(${VOX.nx}., ${VOX.ny}., ${VOX.nz}.) * ${n(VOX.s)}, from = vec3(${n(VOX.x)}, ${n(VOX.y)}, ${n(VOX.z)});
    float near = texture(uAround, (q + m * .09 - from) / cell).r, wide = texture(uAround, (q + m * .26 - from) / cell).r;
    float open = clamp(1.12 - near * .55 - wide * .75, .28, 1.);
    bool isBed = abs(vKind - 2.) < .5, isLight = abs(vKind - 1.) < .5, isCloth = abs(vKind - 4.) < .5;
    if (isBed) { // sand, combed by the last ebb
      float wave = sin((q.x * .8 + q.z) * 46. + noise(q.xz * 2.2) * 9.); outgoingLight *= 1. + .022 * wave * step(.5, m.y);
      open = clamp(1.05 - wide * .8 - near * .25, .4, 1.);
    }
    if (isCloth) open = 1.;
    outgoingLight = reflectedLight.directDiffuse * mix(1., open, .3) + reflectedLight.indirectDiffuse * open;
    if (isCloth) outgoingLight = vColor.rgb * mix(vec3(.74, .7, .76) + vec3(.26, .24, .16) * abs(dot(m, uSun_dir)), vec3(.2, .25, .42), uNight);
    float wall = 1. - smoothstep(.1, .5, abs(m.y));
    float mark = smoothstep(.135, .115, q.y) * (1. - float(isBed)) * smoothstep(-3., 0., -abs(vKind));
    outgoingLight *= mix(vec3(1.), mix(vec3(.93, .97, .95), vec3(.66, .8, .78), smoothstep(.1, -.7, q.y)), mark * wall * .85); // the tide leaves its mark
    if (isLight) outgoingLight = mix(vColor.rgb * .62, mix(vec3(1., .56, .2), vColor.rgb, .35) * 1.15, max(uGlow, smoothstep(.35, .9, uNight)));
    float depth = seaAt(q.xz) - q.y;
    if (depth > 0.) outgoingLight = mix(mix(uShallow, uDeep, clamp(depth * .7, 0., 1.)) * .8, outgoingLight, exp(-depth * vec3(2.6, 1.35, 1.3)));
    outgoingLight = mix(outgoingLight, vec3(.98, .97, .94) * mix(1., .2, uNight), smoothstep(.012 + fwidth(depth), .006, abs(depth)) * .75 * wall * step(-.72, q.y));
    outgoingLight = mix(outgoingLight, skyHere(), hazeAt(q));`, "varying float vKind;");
  // the attribute exists only in the vertex shader
  const compile = stone.onBeforeCompile; stone.onBeforeCompile = shader => { compile(shader); shader.vertexShader = shader.vertexShader.replace("varying float vKind;", "varying float vKind; attribute float kind;"); };

  const water = patch(new T.MeshLambertMaterial({ color: "#fff", transparent: true }), `
    vec2 g = (modelMatrix * vec4(position, 1.)).xz; transformed.y = seaAt(g) + (noise(g * 1.3 + uTime * .16) - .5) * .01 * smoothstep(5.7, 5.2, abs(g.x)) * smoothstep(5.1, 4.6, abs(g.y));`, `
    vec2 g = vWorld.xz; vec4 d = texture(uShore, g / ${n(SHORE.half * 2)} + .5); vec2 off = max(abs(g) - ${n(SHORE.half)}, 0.);
    float h = seaAt(g), lit = clamp(reflectedLight.directDiffuse.g / max(uSun.x, .001), 0., 1.);
    float line = mix(d.r, min(d.r, d.g), smoothstep(.02, -.03, h)); float far = min(line, mix(99., d.b, smoothstep(-.45, -.78, h))) + length(off);
    float bedded = smoothstep(.02, -.05, d.b) * step(length(off), 0.);
    vec2 r = g * 2.6; float e = .07, t = uTime * .22;
    float a0 = noise(r + t) + .5 * noise(r * 2.3 - t * 1.4), ax = noise(r + vec2(e, 0.) + t) + .5 * noise((r + vec2(e, 0.)) * 2.3 - t * 1.4), ay = noise(r + vec2(0., e) + t) + .5 * noise((r + vec2(0., e)) * 2.3 - t * 1.4);
    vec2 slope = vec2(ax - a0, ay - a0) / e;
    float crest = 0.; // rings: x, z, start, strength
    for (int i = 0; i < 8; i++) {
      vec4 ring = uRings[i]; float age = uTime - ring.z; if (age < 0. || age > 5.) continue;
      vec2 v = g - ring.xy; float l = length(v), d = l - age * .62, a = ring.w * exp(-age * .9) * exp(-d * d * 60.);
      slope += v / max(l, .02) * cos(d * 34.) * a * 9.; crest += a * smoothstep(.55, 1., cos(d * 34.));
    }
    vec3 eye = normalize(cameraPosition - vWorld), up = normalize(vec3(-slope.x * .022, 1., -slope.y * .022));
    float fresnel = .04 + .96 * pow(1. - max(dot(eye, up), 0.), 4.4);
    float deepness = mix(smoothstep(-.05, 2.6, far), .18, bedded * smoothstep(.1, -.05, h));
    vec3 tint = mix(uShallow, uDeep, deepness) * mix(.74, 1., lit);
    vec2 screen = gl_FragCoord.xy / uRes; vec4 image = texture(uMirror, vec2(1. - screen.x, screen.y) + slope * vec2(.0012, .0046));
    vec3 above = mix(skyAt(.3 * screen.y), image.rgb / max(image.a, .001), image.a);
    float strength = clamp(fresnel * 1.15 + .1, 0., .82);
    outgoingLight = mix(tint, above, strength);
    float glint = pow(max(dot(normalize(eye + uSun_dir), normalize(vec3(-slope.x * .11, 1., -slope.y * .11))), 0.), 420.) * lit; outgoingLight += vec3(1., .86, .68) * glint * .5 * (1. - uNight * .6);
    float ring = smoothstep(.022, .008, abs(far - .012)) * .55 + smoothstep(.016, .004, abs(far - .095 - .03 * sin(uTime * .55 + a0 * 1.4))) * .3 + smoothstep(.013, .003, abs(far - .21 - .04 * sin(uTime * .4 + a0 * 2.))) * .15;
    float front = (h - ${n(Y.bed)}); float tongue = smoothstep(.055, .012, front) * step(0., front) * bedded * (1. - uStory);
    vec3 foam = vec3(.99, .97, .94) * mix(1., .2, uNight); outgoingLight = mix(outgoingLight, foam, clamp(ring * smoothstep(${n(Y.bed - .12)}, ${n(Y.bed)}, h + .1) + tongue * .8 + crest * .55, 0., .85));
    diffuseColor.a = clamp(mix(.5, .97, smoothstep(0., .9, far)) + strength * .45 + ring + tongue + crest * .5, 0., 1.);
    if (bedded > .5) diffuseColor.a = clamp(mix(.42, .62, smoothstep(0., .5, front)) + strength * .5 + ring + tongue, 0., 1.) * smoothstep(0., .01, front);
    float veil = hazeAt(vWorld); outgoingLight = mix(outgoingLight, skyHere(), veil); diffuseColor.a = max(diffuseColor.a, veil);`);
  U.uSun_dir = { value: new T.Vector3(0, 1, 0) };

  // ---- renderer and scene ----
  const renderer = new T.WebGLRenderer({ canvas, antialias: samples > 0, powerPreference: "default" });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.toneMapping = T.NoToneMapping; renderer.autoClear = false; renderer.info.autoReset = false;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(12, 1, 1, 200), twin = new T.PerspectiveCamera(12, 1, 1, 200);
  const sun = new T.DirectionalLight("#fff", 3), sky = new T.HemisphereLight("#fff", "#fff", 1);
  sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); sun.shadow.radius = 2.2; sun.shadow.normalBias = .012; sun.shadow.bias = -.0004; sun.shadow.autoUpdate = false;
  Object.assign(sun.shadow.camera, { left: -6.6, right: 6.6, top: 6.2, bottom: -5, near: 2, far: 40 });
  scene.add(sun, sun.target, sky);
  const put = (geometry, material, into = scene) => { const m = new T.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; into.add(m); return m; };
  put(island.geometry, stone);

  const backdrop = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 1., 1.); }", fragmentShader: `${GLSL.replace(/varying[^;]+;/g, "")}${PIXEL}\nvoid main() { gl_FragColor = vec4(skyHere(), 1.);\n#include <colorspace_fragment>\ngl_FragColor.rgb = dither(gl_FragColor.rgb); }` }));
  backdrop.frustumCulled = false; backdrop.renderOrder = -1; scene.add(backdrop);

  const FX = 5.7, FZ = 5.1, frame = new T.Shape([[-60, -60], [60, -60], [60, 60], [-60, 60]].map(p => new T.Vector2(...p)));
  frame.holes = [new T.Path([[-FX, -FZ], [-FX, FZ], [FX, FZ], [FX, -FZ]].map(p => new T.Vector2(...p)))];
  const surfaces = [new T.ShapeGeometry(frame), new T.PlaneGeometry(FX * 2, FZ * 2, 260, 232)].map(g => { const m = put(g.rotateX(-Math.PI / 2), water); m.castShadow = false; m.renderOrder = 1; return m; });

  // the beam of the lighthouse, only at night
  const beam = new T.Group(); beam.position.copy(island.lamp); scene.add(beam);
  const ray = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: U,
    vertexShader: "varying vec2 vRay; varying vec3 vN, vE; void main() { vRay = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vE = -p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: "uniform float uNight; varying vec2 vRay; varying vec3 vN, vE; void main() { float soft = pow(abs(dot(normalize(vN), normalize(vE))), 1.6); gl_FragColor = vec4(vec3(1., .82, .52) * soft * pow(vRay.y, 2.2) * .34 * smoothstep(.5, 1., uNight), 1.); }" });
  for (const s of [-1, 1]) { const g = new T.CylinderGeometry(.03, .62, 9, 40, 1, true); g.translate(0, -4.5, 0).rotateZ(s * Math.PI / 2); const m = new T.Mesh(g, ray); m.renderOrder = 3; beam.add(m); }

  // ---- the name of the game stands in the sky behind the towers ----
  const page = document.createElement("canvas"), pen = page.getContext("2d"); page.width = 2048; page.height = 420;
  const letters = new T.CanvasTexture(page); letters.anisotropy = 8;
  const name = new T.Mesh(new T.PlaneGeometry(1, page.height / page.width), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uMap: { value: letters }, uShow: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: "uniform sampler2D uMap; uniform float uShow; varying vec2 vUv; void main() { gl_FragColor = vec4(.106, .153, .278, texture2D(uMap, vUv).a * uShow); }" }));
  name.renderOrder = 10; name.frustumCulled = false; scene.add(name);
  function title(text, face) {
    pen.clearRect(0, 0, page.width, page.height); pen.textAlign = "center"; pen.textBaseline = "alphabetic"; pen.letterSpacing = "26px";
    pen.font = `100px ${face}`; pen.font = `${Math.floor(100 * 1960 / pen.measureText(text).width)}px ${face}`; pen.fillText(text, page.width / 2 + 13, 300); letters.needsUpdate = true;
  }
  function hang(s, width, y) { // behind the town, facing the first stop of the camera; width and y as parts of the screen
    aim(s); const far = camera.position.distanceTo(target) + 5.5, ray = new T.Vector3(0, y, .5).unproject(camera).sub(camera.position).normalize();
    const forward = new T.Vector3(); camera.getWorldDirection(forward);
    name.position.copy(camera.position).addScaledVector(ray, far / ray.dot(forward)); name.quaternion.copy(camera.quaternion); name.scale.setScalar(2 * far * Math.tan(6 * RAD) * W / H * width);
  }

  // ---- spray where something is built, lights that rise when the level is solved ----
  const DROPS = 420, seed = { at: new Float32Array(DROPS * 3), go: new Float32Array(DROPS * 3), life: new Float32Array(DROPS * 3).fill(-99) }, swarm = new T.BufferGeometry(); let next = 0;
  const cells = { position: seed.at, go: seed.go, life: seed.life }; for (const [key, list] of Object.entries(cells)) swarm.setAttribute(key, new T.BufferAttribute(list, 3).setUsage(T.DynamicDrawUsage));
  const specks = new T.Points(swarm, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U,
    vertexShader: `attribute vec3 go, life; uniform float uTime, uStory; uniform vec2 uRes; varying float vK, vWarm; void main() {
      float age = uTime - life.x, k = age / life.y; vK = k; vWarm = life.z; vec3 p = position + go * age; p.y -= life.z > .5 ? 0. : 1.9 * age * age; p.x += vWarm * sin(age * .9 + position.z * 9.) * .07;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); float size = mix(.05, mix(.2, .11, uStory), vWarm) * mix(1. - k * .6, 1., vWarm);
      gl_PointSize = k < 0. || k > 1. ? 0. : size * projectionMatrix[1][1] / gl_Position.w * uRes.y * .5; if (k < 0. || k > 1.) gl_Position = vec4(9.); }`,
    fragmentShader: `varying float vK, vWarm; void main() { float d = length(gl_PointCoord - .5) * 2.; float core = smoothstep(.42, .3, d), halo = pow(max(0., 1. - d), 2.);
      float fade = smoothstep(0., .08, vK) * smoothstep(1., .6, vK); gl_FragColor = mix(vec4(1., .985, .95, smoothstep(1., .75, d) * fade * .95), vec4(mix(vec3(.96, .5, .16), vec3(1., .9, .62), core), (core + halo * .55) * fade), vWarm); }` }));
  specks.frustumCulled = false; specks.renderOrder = 4; scene.add(specks);
  const throwOne = (x, y, z, vx, vy, vz, wait, life, warm) => { const o = next++ % DROPS * 3; seed.at.set([x, y, z], o); seed.go.set([vx, vy, vz], o); seed.life.set([U.uTime.value + wait, life, warm], o); };
  const sent = () => { for (const key in cells) swarm.attributes[key].needsUpdate = true; };
  let turnRing = 0;
  function ring(x, z, strength = 1, wait = 0) { U.uRings.value[turnRing++ % 8].set(x, z, U.uTime.value + wait, strength); }
  function splash(p) { // a wall rises out of the seabed
    const x = island.wx(p.x), z = island.wz(p.y);
    for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, r = .15 + Math.random() * .3, v = .15 + Math.random() * .5; throwOne(x + Math.cos(a) * r, Y.bed + .05, z + Math.sin(a) * r, Math.cos(a) * v, .9 + Math.random() * 1.3, Math.sin(a) * v, Math.random() * .25, .7 + Math.random() * .7, 0); }
    ring(x, z, 1.2); sent();
  }
  const lantern = wait => throwOne((Math.random() - .5) * 8.6, Y.high + Math.random() * .5, (Math.random() - .5) * 7.6, (Math.random() - .5) * .06, .26 + Math.random() * .3, (Math.random() - .5) * .06, wait, 5 + Math.random() * 4, 1);
  let lit = 0; // at night a few lights always rise
  function evening(night) { const now = U.uTime.value; if (night < .6 || now - lit < .16) return; lit = now; lantern(0); sent(); }
  function cheer() { // rings around both boats, lamps in every window, lights over the town
    boats.forEach(({ m }, i) => { ring(m.position.x, m.position.z, 1.4, i * .25); ring(m.position.x, m.position.z, 1, .9 + i * .25); });
    for (let i = 0; i < 130; i++) lantern(Math.random() * 3.2);
    sent();
  }

  // ---- gulls: they circle over the town, by day only ----
  const GULLS = 11, wing = new T.BufferGeometry();
  wing.setAttribute("position", new T.BufferAttribute(new Float32Array([0, 0, .055, .075, 0, .012, 0, 0, -.045, .075, 0, .012, .17, 0, -.05, .06, 0, -.022, 0, 0, .055, 0, 0, -.045, -.075, 0, .012, -.075, 0, .012, -.06, 0, -.022, -.17, 0, -.05]), 3));
  const gulls = new T.InstancedMesh(wing, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, uniforms: U,
    vertexShader: "uniform float uTime; varying float vTip; void main() { float id = float(gl_InstanceID), glide = smoothstep(-.2, .5, sin(uTime * .5 + id * 2.1)); vec3 p = position * smoothstep(2., 5., distance(instanceMatrix[3].xyz, cameraPosition)); vTip = abs(position.x) / .17; p.y += abs(p.x) * (.25 + sin(uTime * 9. + id * 1.7) * .75 * glide); gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(p, 1.); }",
    fragmentShader: "uniform float uNight; varying float vTip; void main() { gl_FragColor = vec4(mix(vec3(1., .985, .95), vec3(.3, .34, .46), smoothstep(.72, .95, vTip)), 1. - smoothstep(.3, .6, uNight)); }" }), GULLS);
  gulls.frustumCulled = false; gulls.renderOrder = 2; scene.add(gulls);
  const body = new T.Object3D();
  function fly(time) {
    for (let i = 0; i < GULLS; i++) {
      const r = 1.5 + i % 4 * .75, way = i % 3 ? 1 : -1, a = way * time * (.2 + i % 5 * .02) + i * 2.4;
      body.position.set((i % 2 ? 1.6 : -1.4) + Math.cos(a) * r, 2.1 + i % 5 * .32 + Math.sin(time * .6 + i) * .12, (i % 3 - 1) * .9 + Math.sin(a) * r);
      body.rotation.set(0, Math.atan2(-Math.sin(a) * way, Math.cos(a) * way), way * -.3, "YXZ"); body.updateMatrix(); gulls.setMatrixAt(i, body.matrix);
    }
    gulls.instanceMatrix.needsUpdate = true;
  }

  // ---- sea mist: drawn last, a bank of it lies wherever words stand, so they read on any picture ----
  const FOG = { uBox: { value: [new T.Vector4(), new T.Vector4()] }, uThick: { value: new T.Vector2() } };
  const mist = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ...U, ...FOG },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: `${GLSL.replace(/varying[^;]+;/g, "")}${PIXEL}
uniform vec4 uBox[2]; uniform vec2 uThick;
    float bank(vec4 b, vec2 p, float curl) { vec2 d = max(max(b.xy - p, p - b.zw), 0.); d.x *= uRes.x / uRes.y; return 1. - smoothstep(0., 1., (length(d) + (curl - .5) * .16) / .3); }
    void main() { vec2 p = gl_FragCoord.xy / uRes; vec2 q = p * vec2(uRes.x / uRes.y, 1.) * 3.2 + vec2(uTime * .035, uTime * -.012); float curl = noise(q) * .6 + noise(q * 2.3 + 7.) * .4;
      float a = max(bank(uBox[0], p, curl) * uThick.x, bank(uBox[1], p, curl) * uThick.y); if (a < .004) discard;
      vec3 air = mix(skyAt(p.y), skyAt(.2), .45); gl_FragColor = vec4(mix(vec3(.28, .44, .52), air, max(uStory, uNight)), a);
#include <colorspace_fragment>
gl_FragColor.rgb = dither(gl_FragColor.rgb); }`}));
  mist.frustumCulled = false; mist.renderOrder = 9; scene.add(mist);
  function veil(i, box, thick) { FOG.uBox.value[i].set(box[0], box[1], box[2], box[3]); FOG.uThick.value.setComponent(i, thick); }

  // where a point of the screen (0 to 1, from the top) meets the sea
  const eyeRay = new T.Vector3();
  function seaPoint(x, y) { eyeRay.set(x * 2 - 1, 1 - y * 2, .5).unproject(camera).sub(camera.position).normalize(); if (eyeRay.y > -.02) return null; const k = (surfaceNow - camera.position.y) / eyeRay.y; return [camera.position.x + eyeRay.x * k, camera.position.z + eyeRay.z * k]; }
  let surfaceNow = 0;

  // ---- parts that come and go: sluices and seawalls rise out of the seabed ----
  const HIDE = -1.45, parts = new Map();
  for (const [id, { plug, open }] of island.moving) {
    const meshes = list => list.map((m, i) => { const mesh = put(m.geometry(), stone); mesh.userData.wait = Math.abs(i - (list.length - 1) / 2) * 70; return mesh; });
    parts.set(id, { plug: meshes(plug), open: meshes(open), up: 0 });
    parts.get(id).open.forEach(m => { m.position.y = HIDE; m.visible = false; });
  }
  let busyUntil = 0; const moves = [];
  function build(id, up, still) {
    const part = parts.get(id), now = performance.now();
    for (const [list, to] of [[part.open, up ? 0 : HIDE], [part.plug, up ? HIDE : 0]]) for (const m of list) {
      for (let i = moves.length - 1; i >= 0; i--) if (moves[i].m === m) moves.splice(i, 1);
      m.visible = true;
      if (still) { m.position.y = to; m.visible = to === 0; } else moves.push({ m, from: m.position.y, to, start: now + (up ? m.userData.wait : 0) });
    }
    busyUntil = now + 1400; sun.shadow.needsUpdate = true;
  }
  function settle(now) {
    for (let i = moves.length - 1; i >= 0; i--) {
      const { m, from, to, start } = moves[i], k = Math.min(1, Math.max(0, (now - start) / 760));
      m.position.y = from + (to - from) * (1 - (1 - k) ** 3); if (k === 1) { m.visible = to === 0; moves.splice(i, 1); }
      sun.shadow.needsUpdate = true;
    }
  }

  // ---- boats: they lie on their side until the water lifts them ----
  const hull = island.boat(), boats = map.things.filter(t => t.id !== "garden").map((t, i) => { const m = put(hull, stone); m.position.set(island.wx(t.x), Y.bed, island.wz(t.y)); m.rotation.order = "YXZ"; m.scale.setScalar(i ? 1.02 : 1.25); return { m, t, turn: i ? .7 : -.55 }; });
  const reach = new Map();
  function float(s) {
    const time = U.uTime.value;
    for (const { m, t, turn } of boats) {
      const wave = 1 - Math.exp(-Math.max(0, s.level - reach.get(t)) / 420) || 0, h = (EBB + (Y.high - EBB) * wave) * (1 - s.story) + s.sea * s.story;
      const f = Math.min(1, Math.max(0, (h - Y.bed) / .12)), e = f * f * (3 - 2 * f), before = m.position.y;
      m.position.y = Math.max(Y.bed + .012, h - .035) + Math.sin(time * 1.1 + turn * 9) * .006 * e;
      m.rotation.set(.3 * (1 - e) + Math.sin(time * .9 + turn * 5) * .035 * e, turn + Math.sin(time * .3 + turn) * .05 * e, Math.sin(time * .7) * .015 * e);
      if (Math.abs(before - m.position.y) > .002) sun.shadow.needsUpdate = true;
    }
  }

  // ---- camera: a long lens; size is how much of the world fits into the picture ----
  const RAD = Math.PI / 180; let W = 1, H = 1; const target = new T.Vector3(), mirrorTarget = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: samples ? 2 : 0 });
  U.uMirror.value = null;
  function size(w, h, ratio = devicePixelRatio, cap = 2.6e6) {
    W = w; H = h; const dpr = Math.min(ratio, 1.75, Math.sqrt(cap / (w * h)));
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); mirrorTarget.setSize(Math.ceil(w * dpr * mirror), Math.ceil(h * dpr * mirror));
  }
  function aim(s) {
    const lens = s.lens ?? 6, high = Math.max(s.high, s.wide / (W / H)), d = high / 2 / Math.tan(lens * RAD), a = s.az * RAD, e = s.el * RAD;
    target.set(s.x, s.y, s.z); camera.aspect = W / H; camera.up.set(0, 1, 0);
    camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d).add(target);
    camera.fov = lens * 2; camera.near = Math.max(.04, d - 16); camera.far = d + 60; camera.updateProjectionMatrix(); camera.lookAt(target);
    camera.projectionMatrix.elements[8] = -s.sx; camera.projectionMatrix.elements[9] = -s.sy; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
  }
  const mix = (a, b, k) => a + (b - a) * k; let sunKey = "";
  const jitter = { x: 0, y: 0, sun: [0, 0] };
  function draw(s, time) {
    U.uTime.value = time / 1000; settle(performance.now());
    for (const key of ["Sea", "Story", "Level", "Night"]) U[`u${key}`].value = s[key.toLowerCase()];
    U.uHaze.value = s.haze ?? 1; U.uGlow.value = s.glow ?? 0; name.material.uniforms.uShow.value = s.name ?? 0; if (s.night < .6) fly(U.uTime.value); evening(s.night);
    const k = s.night; U.uTop.value.copy(DAWN.top).lerp(NIGHT.top, k); U.uLow.value.copy(DAWN.low).lerp(NIGHT.low, k); U.uShallow.value.copy(DAWN.shallow).lerp(NIGHT.shallow, k); U.uDeep.value.copy(DAWN.deep).lerp(NIGHT.deep, k);
    sun.color.copy(DAWN.sun).lerp(NIGHT.sun, k); sun.intensity = mix(3.5, 1.05, k); sky.color.copy(DAWN.sky).lerp(NIGHT.sky, k); sky.groundColor.copy(DAWN.ground).lerp(NIGHT.ground, k); sky.intensity = mix(2.1, 1.15, k);
    const a = (s.sunAz + jitter.sun[0]) * RAD, e = (s.sunEl + jitter.sun[1]) * RAD; sun.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); U.uSun_dir.value.copy(sun.position); sun.position.multiplyScalar(18);
    U.uSun.value.x = sun.color.g * sun.intensity * Math.sin(e) / Math.PI;
    const sunNow = `${a.toFixed(3)} ${e.toFixed(3)}`; if (sunNow !== sunKey) { sunKey = sunNow; sun.shadow.needsUpdate = true; }
    float(s); beam.rotation.y = -time / 1000 * .22 + .6;
    aim(s); camera.projectionMatrix.elements[8] += jitter.x; camera.projectionMatrix.elements[9] += jitter.y;
    // the mirror picture: the same view from below the surface
    const surface = s.story > .5 ? s.sea : mix(EBB, Y.high, 1 - Math.exp(-s.level / 420)); surfaceNow = surface;
    twin.copy(camera, false); twin.position.y = 2 * surface - camera.position.y; twin.up.set(0, -1, 0); twin.lookAt(target.x, 2 * surface - target.y, target.z);
    twin.projectionMatrix.copy(camera.projectionMatrix); twin.projectionMatrix.elements[8] *= -1; twin.projectionMatrixInverse.copy(twin.projectionMatrix).invert(); twin.updateMatrixWorld();
    surfaces.forEach(m => { m.visible = false; }); backdrop.visible = beam.visible = mist.visible = specks.visible = false; name.visible = false; gulls.visible = false; U.uMirror.value = null; U.uClip.value = surface - .004; U.uRes.value.set(mirrorTarget.width, mirrorTarget.height);
    renderer.setRenderTarget(mirrorTarget); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, twin); renderer.setRenderTarget(out);
    surfaces.forEach(m => { m.visible = true; }); backdrop.visible = mist.visible = specks.visible = true; name.visible = (s.name ?? 0) > .01; gulls.visible = k < .6; beam.visible = k > .4; U.uMirror.value = mirrorTarget.texture; U.uClip.value = -99;
    if (out) U.uRes.value.set(out.width, out.height); else renderer.getDrawingBufferSize(U.uRes.value);
    renderer.clear(); renderer.render(scene, camera);
  }
  let out = null;
  function flow() { for (const { t } of boats) reach.set(t, map.arrives(t)); whenMap.image.data.set(half(map.when)); whenMap.needsUpdate = true; }
  const spot = new T.Vector3(); // where a point of the map lies on the screen, in percent
  function onScreen(s, x, y, height) { aim(s); spot.set(island.wx(x), height, island.wz(y)).project(camera); return [spot.x * 50 + 50, 50 - spot.y * 50]; }
  flow();
  const ready = async () => { mirrorTarget.setSize(4, 4); renderer.setRenderTarget(mirrorTarget); await renderer.compileAsync(scene, twin); renderer.setRenderTarget(null); await renderer.compileAsync(scene, camera); }; // no hitch at the first picture
  const triangles = island.geometry.attributes.position.count / 3;
  return { title, hang, ring, splash, cheer, veil, seaPoint, T, renderer, scene, camera, draw, size, build, flow, onScreen, ready, jitter, sun, triangles, moving: () => moves.length > 0 || performance.now() < busyUntil, Y, EBB, into: target => { out = target; } };
};
