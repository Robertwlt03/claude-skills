// Two things move here: the reading line at the top, and the tide on the drawn coast. Both follow the
// scroll through one loop that runs the shown value after the wanted one and stops when it arrives.
(() => {
  "use strict";
  const LOW = -1.78, HIGH = 1.72;        // mean low and high water at the Husum gauge, m above map zero
  const HOURS = 6 + 12.5 / 60;           // from low to high water
  // share of the map above water, in % for 41 even steps from low to high water (from the drawn heights)
  const DRY = [66.2, 65.5, 64.8, 64.2, 63.4, 62.5, 61.4, 60.2, 58.7, 57.0, 55.1, 53.4, 51.7, 49.9, 48.2, 46.7, 45.3, 43.8, 42.2, 40.8, 39.6, 38.6, 37.6, 36.0, 34.2, 32.8, 31.4, 30.1, 28.9, 28.2, 27.5, 26.8, 25.8, 24.5, 23.2, 22.2, 20.9, 18.2, 15.7, 15.4, 15.2];
  const bar = document.querySelector(".progress i");
  const tide = document.querySelector(".tide");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v) => Math.min(1, Math.max(0, v));

  // ---- one loop for everything tied to scrolling
  const tracks = [];
  let frame = 0, last = 0;
  function tick(now) {
    const dt = Math.min(64, now - last || 16);
    last = now;
    let moving = false;
    for (const t of tracks) {
      const want = t.want(), gap = want - t.shown;
      if (Math.abs(gap) > t.rest && !calm.matches) {
        t.shown += gap * (1 - Math.exp(-dt / 90));
        moving = true;
      } else t.shown = want;
      if (t.shown !== t.drawn) t.draw(t.drawn = t.shown);
    }
    frame = moving ? requestAnimationFrame(tick) : 0;
    if (!frame) last = 0;
  }
  const wake = () => { frame ||= requestAnimationFrame(tick); };
  function follow(want, draw, rest) {
    tracks.push({ want, draw, rest, shown: want(), drawn: NaN });
    wake();
  }
  addEventListener("scroll", wake, { passive: true });
  addEventListener("resize", wake);

  const article = document.querySelector("article");
  follow(() => clamp(scrollY / (article.offsetHeight - innerHeight)),
    (p) => { bar.style.transform = `scaleX(${p.toFixed(5)})`; }, 1e-4);

  // ---- the water on the map: every pixel compares its height with the level
  const VERTEX = `#version 300 es
    in vec2 p; out vec2 uv; void main(){ uv=vec2(p.x,1.-p.y); gl_Position=vec4(p*2.-1.,0.,1.); }`;
  const WATER = `#version 300 es
    precision highp float; in vec2 uv; out vec4 color; uniform highp sampler2D heights; uniform float level;
    void main(){
      float depth=level-texture(heights,uv).r;
      float wet=smoothstep(0.,.06,depth), d=max(depth,0.);
      float a=wet*(.36+.5*(1.-exp(-d/1.6)));
      vec3 c=mix(vec3(.561,.706,.741),vec3(.184,.392,.447),clamp(d/5.,0.,1.));
      float edge=exp(-pow((depth-.025)/.022,2.))*.4;            // a wet line where water meets ground
      c=mix(c,vec3(.93,.96,.95),edge); a=max(a,edge);
      color=vec4(c*a,a);
    }`;
  function loadScript(src) {
    return new Promise((done, fail) => {
      const s = document.createElement("script");
      s.src = src; s.onload = done; s.onerror = fail;
      document.head.append(s);
    });
  }
  async function readHeights() {
    await loadScript("height.js");
    const img = new Image();
    img.src = window.HEIGHT;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const raw = new Float32Array(c.width * c.height);
    // stored as -8..-2 m in 0..40, -2..2.3 m in 40..255
    for (let i = 0; i < raw.length; i++) { const v = px[i * 4]; raw[i] = v < 40 ? v / 40 * 6 - 8 : v > 253 ? 9 : (v - 40) / 50 - 2; }
    return { w: c.width, h: c.height, data: soften(raw, c.width, c.height) };
  }
  // one byte holds steps of 2 cm; averaging neighbors of nearly equal height takes the steps out
  function soften(a, w, h) {
    const out = new Float32Array(a);
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const i = y * w + x, m = a[i];
      let s = 0, n = 0;
      for (let k = -2; k <= 2; k++) for (let j = -2; j <= 2; j++) {
        const v = a[i + k * w + j];
        if (Math.abs(v - m) < .07) { s += v; n++; }
      }
      out[i] = s / n;
    }
    return out;
  }
  function program(gl) {
    const p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, WATER]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  function waterOn(canvas, heights) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error("no WebGL 2");
    const p = program(gl);
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, "p");
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, heights.w, heights.h, 0, gl.RED, gl.FLOAT, heights.data);
    for (const [k, v] of [["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"], ["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"]])
      gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl[v]);
    const level = gl.getUniformLocation(p, "level");
    return (z) => {
      const w = Math.min(2160, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
      if (w && canvas.width !== w) { canvas.width = w; canvas.height = Math.round(w / 2.25); }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1f(level, z);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
  }

  // ---- the stage
  async function startTide() {
    const relief = tide.querySelector(".relief"), canvas = tide.querySelector("canvas");
    relief.src = relief.dataset.src;
    const [heights] = await Promise.all([readHeights(), relief.decode()]);
    const paint = waterOn(canvas, heights);
    // Switching to the stage changes the height of the page: keep the reader's place.
    const below = tide.getBoundingClientRect().bottom < 0, before = document.documentElement.scrollHeight;
    tide.classList.add("live");
    if (below) scrollBy({ top: document.documentElement.scrollHeight - before, behavior: "instant" });
    const sea = tide.querySelector(".sea");
    const [time, level, dry] = ["time", "level", "dry"].map((n) => tide.querySelector(`[data-${n}]`));
    const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    dry.innerHTML = '<span></span><span class="of"> of the map</span>';
    const share = dry.firstChild;
    // the first and last tenth of the way hold still, so both ends can be read
    const wanted = () => {
      const r = tide.getBoundingClientRect();
      return clamp((-r.top / (r.height - innerHeight) - .08) / .84);
    };
    let size = "";
    follow(wanted, (p) => {
      const z = LOW + (HIGH - LOW) * (1 - Math.cos(Math.PI * p)) / 2;
      paint(z);
      sea.style.transform = `translateY(${((7.2 - z) * 25).toFixed(2)}px)`;
      const min = Math.round(p * HOURS * 60), k = (z - LOW) / (HIGH - LOW) * 40, i = Math.min(39, Math.floor(k));
      put(time, `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")} min`);
      put(level, `${z < 0 ? "−" : "+"}${Math.abs(z).toFixed(2)} m`);
      put(share, `${Math.round(DRY[i] + (DRY[i + 1] - DRY[i]) * (k - i))} %`);
    }, 2e-4);
    addEventListener("resize", () => {
      const now = innerWidth + "x" + innerHeight;
      if (now !== size) { size = now; tracks.at(-1).drawn = NaN; wake(); }
    });
  }
  if (tide && !calm.matches) {
    const near = new IntersectionObserver((seen) => {
      if (!seen.some((e) => e.isIntersecting)) return;
      near.disconnect();
      startTide().catch(() => { /* the two still maps stay */ });
    }, { rootMargin: "250% 0px" });
    near.observe(tide);
  }
})();
