/*
  Portada: el vectorscopio. Los píxeles de los fotogramas que asoman en las tiras, colocados en Y'CbCr
  de Rec.709. Desde arriba es un vectorscopio; al inclinarse se ve que es un volumen (la altura es la luma).
  Se gira arrastrando; al pasar por un punto se ve de qué fotograma sale, y al pulsarlo se abre su proyecto.
  Al bajar por la página salen a un lado los nombres de los proyectos (al pasar por uno queda solo su nube)
  y después cada píxel vuela, al ritmo del scroll, hasta su sitio en su fotograma.
  Usa las mismas imágenes de las tiras, así que no hay nada que regenerar al cambiar proyectos.
  Si el navegador no tiene WebGL2, app.js pinta la portada sin él.
*/
(function () {
  "use strict";
  const root = document.documentElement;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (x) => Math.min(1, Math.max(0, x));
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const mix = (a, b, t) => a + (b - a) * t;
  const TOP = Math.PI / 2, FRONT = 0.3;

  // Al abrir la web: aparece visto desde arriba, se queda quieto y se inclina (ms). Después gira despacio (radianes por segundo)
  const T = { aparece: 700, quieto: 1100, inclina: 1900 }, GIRO = 0.1;
  const RING = 0.38, PIVOT = 0.47; // radio del anillo en unidades de Cb/Cr, y luma que queda en el centro

  // Y'CbCr de Rec.709: Cb a la derecha y Cr hacia arriba, como en cualquier vectorscopio
  const VERT = `#version 300 es
  precision highp float;
  uniform sampler2D tex; uniform ivec2 grid; uniform mat4 cam; uniform vec2 res; uniform vec4 rect;
  uniform float fly, show, dot_, lod, dpr; uniform vec2 off; out vec3 col; out float t;
  vec3 azar(uint n) { uvec3 v = uvec3(n, n * 1664525u + 1013904223u, n * 22695477u + 1u); v ^= v >> 16; v *= 0x45d9f3bu; v ^= v >> 16; return vec3(v & 0xffffu) / 65535.; }
  void main() {
    vec2 uv = (vec2(gl_VertexID % grid.x, gl_VertexID / grid.x) + .5) / vec2(grid);
    vec3 h = azar(uint(gl_VertexID) * 7u + 3u);
    col = textureLod(tex, uv, lod).rgb;
    vec3 c = col + (h - .5) / 90.;
    float y = dot(c, vec3(.2126, .7152, .0722)), cb = (c.b - y) / 1.8556, cr = (c.r - y) / 1.5748;
    vec4 q = cam * vec4(cb, y, -cr, 1.); vec3 n = q.xyz / q.w; n.xy += off;
    t = clamp(fly * 1.7 - (.45 * h.x + .25 * distance(uv, vec2(.5))), 0., 1.);
    t = t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.;
    vec2 p = mix(n.xy, (rect.xy + uv * rect.zw) / res * vec2(2., -2.) + vec2(-1., 1.), t);
    p += sin(t * 3.14159) * (h.yz - .5) * vec2(.2, .28);
    gl_Position = vec4(p, mix(n.z, 0., t), 1.);
    float s = clamp(show * 1.6 - .6 * h.z, 0., 1.) * mix(.55, 1.5, smoothstep(.03, .2, length(vec2(cb, cr))));
    gl_PointSize = dpr * mix(dot_ * s * (.6 + .8 * h.y), rect.z / float(grid.x) * 1.12 + .4, t * t * t);
    if (s < .02) gl_Position.x = 9.;
  }`;
  const FRAG = `#version 300 es
  precision highp float; in vec3 col; in float t; out vec4 o;
  void main() { if (t < .9 && length(gl_PointCoord - .5) > .5) discard; o = vec4(col, 1.); }`;

  function program(gl) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u = {};
    for (const n of ["tex", "grid", "cam", "res", "rect", "fly", "show", "dot_", "lod", "dpr", "off"]) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  }

  // Cámara que gira alrededor del eje de luma. Desde arriba pasa a ser casi ortográfica: ahí es un vectorscopio de verdad
  function camera(az, el, half, asp) {
    const fov = mix(0.55, 0.06, smooth(1, 1.5, el)), d = half / Math.tan(fov / 2), g = 1 / Math.tan(fov / 2);
    const ce = Math.cos(el), se = Math.sin(el), ca = Math.cos(az), sa = Math.sin(az);
    const r = [ca, 0, -sa], u = [-sa * se, ce, -ca * se], f = [sa * ce, se, ca * ce];
    const near = Math.max(d - 1.6, 0.02), far = d + 1.6, A = (far + near) / (near - far), B = (2 * far * near) / (near - far);
    const tz = -f[1] * PIVOT - d;
    return new Float32Array([
      r[0] * g / asp, u[0] * g, f[0] * A, -f[0],
      r[1] * g / asp, u[1] * g, f[1] * A, -f[1],
      r[2] * g / asp, u[2] * g, f[2] * A, -f[2],
      -r[1] * PIVOT * g / asp, -u[1] * PIVOT * g, tz * A + B, -tz]);
  }

  function graticule() {
    const angle = (r, g, b) => { const y = 0.2126 * r + 0.7152 * g + 0.0722 * b; return Math.atan2((r - y) / 1.5748, (b - y) / 1.8556); };
    const at = (a, r) => `${(Math.cos(a) * r).toFixed(2)} ${(-Math.sin(a) * r).toFixed(2)}`;
    let s = '<circle r="100"/>';
    for (let d = 0; d < 360; d += 10) s += `<path d="M${at(d * Math.PI / 180, 100)}L${at(d * Math.PI / 180, d % 90 ? 97 : 93)}"/>`;
    for (const [name, ...c] of [["R", 1, 0, 0], ["Yl", 1, 1, 0], ["G", 0, 1, 0], ["Cy", 0, 1, 1], ["B", 0, 0, 1], ["Mg", 1, 0, 1]]) {
      const [x, y] = at(angle(...c), 109).split(" ");
      s += `<text x="${x}" y="${y}">${name}</text>`;
    }
    return s + `<path d="M0 0L${at(123 * Math.PI / 180, 100)}"/>`; // línea de tono de piel
  }

  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  const prog = gl && program(gl);
  if (!prog) return;

  const box = document.createElement("div");
  box.className = "nube-lienzo"; box.setAttribute("aria-hidden", "true");
  box.innerHTML = `<svg viewBox="-120 -120 240 240"><g>${graticule()}</g></svg><figure class="nube-foto"><img alt=""><i></i></figure>`;
  box.prepend(canvas);
  const svg = box.querySelector("svg"), dial = svg.querySelector("g"), letters = [...svg.querySelectorAll("text")];
  const peek = box.querySelector("figure"), peekImg = peek.querySelector("img"), peekDot = peek.querySelector("i");

  let hero = null, frameEl = null, cue = null, rails = [], layers = [], names = [], cam = null;
  let aside = 0, ox = 0, oy = 0, picked = -1, extra = false; // aside: 0 con la nube en el centro, 1 con los nombres al lado
  let weight = []; // cuánto se ve cada proyecto en la nube
  let az = 0, el = TOP, age = calm ? 1e9 : 0, fly = null, shown = 0, veil = 0, raf = 0, last = 0, drag = null, W = 0, H = 0, dpr = 1;
  if (calm) el = FRONT;
  const cache = new Map(); // src -> { tex, w, h, dots }

  // Se leen con fetch (salen de la caché) para poder pasarlas a la gráfica en cualquier alojamiento
  // Las fotos que no asoman en las tiras solo suman puntos a la nube: basta una copia pequeña
  function photo(im, small) {
    const src = im.getAttribute("src");
    if (!cache.has(src)) {
      const get = (u) => fetch(u).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(u + ": " + r.status)))).then((b) => createImageBitmap(b));
      const full = im.dataset.full;
      const job = get(src).catch(() => (full ? get(full) : Promise.reject(new Error(src)))).then((bmp) => {
        let pic = bmp;
        if (small) {
          pic = document.createElement("canvas"); pic.width = 320; pic.height = Math.round(320 * bmp.height / bmp.width);
          pic.getContext("2d").drawImage(bmp, 0, 0, pic.width, pic.height);
        }
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pic);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        // Copia mínima en memoria para saber qué punto hay debajo del cursor
        const n = document.createElement("canvas"); n.width = 80; n.height = Math.round(80 * bmp.height / bmp.width);
        const x = n.getContext("2d", { willReadFrequently: true }); x.drawImage(bmp, 0, 0, n.width, n.height);
        const d = x.getImageData(0, 0, n.width, n.height).data, dots = new Float32Array(n.width * n.height * 3);
        for (let i = 0, k = 0; i < d.length; i += 4, k += 3) {
          const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          dots[k] = (b - y) / 1.8556; dots[k + 1] = y; dots[k + 2] = -(r - y) / 1.5748;
        }
        const out = { tex, small, w: pic.width, h: pic.height, dots, cols: n.width, rows: n.height };
        bmp.close();
        return out;
      });
      job.catch(() => cache.delete(src));
      cache.set(src, job);
    }
    return cache.get(src);
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight, r = Math.min(window.devicePixelRatio || 1, 2);
    if (w === W && h === H && r === dpr) return;
    W = w; H = h; dpr = r;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    layers.forEach((l) => { l.grid = null; });
  }

  // Las tres partes de la bajada: primero salen los nombres (names) y luego los píxeles vuelan (fly).
  // fly llega a 1 cuando la primera tira ya está en su sitio
  function stage() {
    if (!rails.length) return { names: 0, fly: 0, end: 1 };
    const y = window.scrollY, start = rails[0].getBoundingClientRect().top + y, there = start - H * 0.38;
    const end = hero.offsetHeight - frameEl.offsetHeight - H * 0.4;
    return { names: clamp((y - H * 0.05) / Math.max(1, end - H * 0.05)), fly: clamp((y - there + H * 0.75) / (H * 0.75)), end };
  }

  function frame(time) {
    raf = 0;
    if (!hero || !hero.isConnected) return unmount();
    const dt = last ? Math.min(50, time - last) : 0; last = time;
    resize();
    const at = stage(), goal = at.fly;
    if (fly === null) { aside = smooth(0, 0.24, at.names); fly = goal; if (goal > 0) { age = 1e9; el = FRONT; } }
    fly += (goal - fly) * (1 - Math.exp(-dt / 110));
    if (Math.abs(goal - fly) < 0.002) fly = goal;
    aside += (smooth(0, 0.24, at.names) - aside) * (1 - Math.exp(-dt / 140));
    reveal(at, dt);
    if (at.names > 0 && !extra) more();
    if (layers.length) {
      shown = Math.min(1, shown + dt / (calm ? 1 : T.aparece));
      const before = age; age += dt * (at.names > 0 ? 3 : 1); // si ya se está bajando, la entrada se da prisa
      const t0 = T.aparece + T.quieto, ease = (a) => smooth(t0, t0 + T.inclina, a);
      if (before < t0 + T.inclina && !drag) { const d = ease(age) - ease(before); el += d * (FRONT - TOP); az -= d * 0.9; }
      else if (!drag && !calm && !peek.classList.contains("on") && el < 1.4) az -= GIRO * dt / 1000;
      // Si se deja mirando desde arriba, se endereza solo: Cb a la derecha y Cr arriba
      if (el >= 1.4 && age > t0 + T.inclina && !drag) {
        const k = 1 - Math.exp(-dt / 220);
        el += (TOP - el) * k; az += (Math.round(az / (2 * Math.PI)) * 2 * Math.PI - az) * k;
      }
    }
    // Hay que mirar también goal: al volver a subir, en el primer fotograma fly sigue en 1 y el bucle se pararía ahí
    const arrived = goal >= 1 && (calm || fly >= 1);
    root.toggleAttribute("data-nube", !arrived && !calm);
    veil = arrived ? veil + dt : 0;
    if (cue) cue.style.opacity = clamp(1 - at.names * 6);
    if (goal > 0.02) hidePeek();
    draw();
    // Con las tiras ya en su sitio no hay nada que mover: se para hasta el próximo scroll
    if (veil < 300) raf = requestAnimationFrame(frame); else last = 0;
  }
  // Los nombres salen de uno en uno. Con el dedo no hay cursor que pasar por encima, así que
  // al salir cada nombre la nube enseña ese proyecto, y al final vuelven todos
  const touch = window.matchMedia("(hover: none)").matches;
  function reveal(at, dt) {
    // La nube se aparta un poco antes de que salga el primer nombre
    const n = names.length, seen = clamp((at.names - 0.12) / 0.88), gone = smooth(0, 0.22, at.fly);
    let turn = -1;
    names.forEach((a, i) => {
      const t = smooth(i / (n + 0.6), (i + 0.8) / (n + 0.6), seen), o = t * (1 - gone);
      if (t > 0.35) turn = i;
      a.style.opacity = o.toFixed(3); a.style.transform = `translateX(${((t - 1) * 18).toFixed(1)}px)`;
      a.style.visibility = o < 0.03 ? "hidden" : "visible"; a.style.pointerEvents = o < 0.5 ? "none" : "";
    });
    const solo = at.fly > 0.02 ? -1 : touch ? (at.names < 0.985 ? turn : -1) : picked;
    names.forEach((a, i) => a.classList.toggle("off", solo >= 0 && solo !== i));
    for (let i = 0; i < n; i++) weight[i] += ((solo < 0 || solo === i ? 1 : 0) - weight[i]) * (1 - Math.exp(-dt / 130));
  }
  // El resto de fotogramas de cada proyecto, para que su nube sea la de todo el proyecto
  function more() {
    extra = true;
    const mine = hero, have = new Set(layers.map((l) => l.im));
    [...document.querySelectorAll(".strip-rail img")].filter((im) => !have.has(im)).reduce((queue, im) => queue.then(() => {
      if (hero !== mine) return;
      return photo(im, true).then((p) => { if (hero === mine) { add(im, p); wake(); } }, () => {});
    }), Promise.resolve());
  }
  function add(im, p) {
    im.closest("li").style.setProperty("--ar", (p.w / p.h).toFixed(4));
    layers.push({ im, ...p, who: rails.indexOf(im.closest(".strip-rail")), grow: 0 });
  }
  const wake = () => { if (hero && !raf) raf = requestAnimationFrame(frame); };

  function draw() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const asp = W / H, tall = W < 760 || asp < 0.8, full = Math.min(H * 0.36, W * 0.4);
    const ringPx = mix(full, tall ? full * 0.82 : Math.min(full, W * 0.26), aside);
    ox = tall ? 0 : 0.32 * aside; oy = tall ? 0.36 * aside : 0;
    const half = mix(0.62 / Math.min(1, asp * 1.05) * full / ringPx, (RING * H) / (2 * ringPx), smooth(0.35, 1.5, el));
    cam = camera(az, el, half, asp);
    const f = calm ? 0 : fly, show = calm ? shown * (1 - smooth(0, 0.6, fly)) : shown;
    gl.enable(gl.DEPTH_TEST); gl.useProgram(prog.p);
    const u = prog.u;
    gl.uniformMatrix4fv(u.cam, false, cam); gl.uniform2f(u.res, W, H); gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.fly, f); gl.uniform2f(u.off, ox, oy);
    gl.uniform1f(u.dot_, 2 * Math.min(1.5, Math.max(0.8, H / 900)));
    if (veil < 300) for (const l of layers) {
      l.grow = Math.min(1, l.grow + 0.04);
      const see = show * l.grow * weight[l.who];
      if (see < 0.01) continue;
      const r = l.im.getBoundingClientRect();
      gl.uniform1f(u.show, see);
      if (!l.grid) { const x = l.small ? 84 : Math.max(60, Math.round(r.width / (W < 760 ? 1.9 : 2.3))); l.grid = [x, Math.round(x * l.h / l.w)]; }
      gl.bindTexture(gl.TEXTURE_2D, l.tex);
      gl.uniform2i(u.grid, l.grid[0], l.grid[1]);
      gl.uniform4f(u.rect, r.left, r.top, r.width, r.height);
      gl.uniform1f(u.lod, Math.max(0, Math.log2(l.w / l.grid[0])) * mix(0.2, 1, f));
      gl.drawArrays(gl.POINTS, 0, l.grid[0] * l.grid[1]);
    }
    svg.style.width = svg.style.height = 2.4 * ringPx + "px";
    // La retícula gira con la nube, para que cada letra señale siempre su tono; las letras se quedan derechas
    const deg = az * 180 / Math.PI;
    dial.setAttribute("transform", `rotate(${deg.toFixed(2)})`);
    letters.forEach((t) => t.setAttribute("transform", `rotate(${(-deg).toFixed(2)} ${t.getAttribute("x")} ${t.getAttribute("y")})`));
    svg.style.left = 50 + ox * 50 + "%"; svg.style.top = 50 - oy * 50 + "%";
    svg.style.opacity = smooth(1.42, 1.56, el) * clamp(1 - fly * 6);
  }

  /* ---------- Señalar, abrir y girar ---------- */
  function hit(x, y, radius) {
    if (!cam) return null;
    const m = cam, X = x / W * 2 - 1 - ox, Y = 1 - y / H * 2 - oy, limit = radius * radius;
    let best = null, score = Infinity;
    for (const l of layers) if (weight[l.who] > 0.5) for (let i = 0; i < l.dots.length; i += 3) {
      const a = l.dots[i], b = l.dots[i + 1], c = l.dots[i + 2], w = m[3] * a + m[7] * b + m[11] * c + m[15];
      const dx = ((m[0] * a + m[4] * b + m[8] * c + m[12]) / w - X) * W / 2, dy = ((m[1] * a + m[5] * b + m[9] * c + m[13]) / w - Y) * H / 2;
      const d = dx * dx + dy * dy;
      if (d > limit) continue;
      const s = d + (m[2] * a + m[6] * b + m[10] * c + m[14]) / w * 60; // de los que están cerca, el de delante
      if (s < score) { score = s; best = { l, k: i / 3 }; }
    }
    return best;
  }
  const hidePeek = () => { peek.classList.remove("on"); if (hero) hero.style.cursor = ""; };
  let pointer = null;
  function showPeek() {
    const p = pointer; pointer = null;
    if (!p || !hero || drag || stage().fly > 0.02) return hidePeek();
    const h = hit(p.x, p.y, 10);
    if (!h) return hidePeek();
    const src = h.l.im.currentSrc || h.l.im.src;
    if (peekImg.src !== src) peekImg.src = src;
    const w = 240, tall = w * h.l.h / h.l.w;
    peekImg.style.aspectRatio = h.l.w / h.l.h;
    peekDot.style.left = ((h.k % h.l.cols) + 0.5) / h.l.cols * 100 + "%";
    peekDot.style.top = (Math.floor(h.k / h.l.cols) + 0.5) / h.l.rows * 100 + "%";
    peek.style.transform = `translate(${p.x + 24 + w > W ? p.x - w - 24 : p.x + 24}px, ${Math.min(H - tall - 12, Math.max(12, p.y - tall / 2))}px)`;
    peek.classList.add("on"); hero.style.cursor = "pointer";
  }
  function listen(node) {
    node.addEventListener("pointerdown", (e) => { if (!e.button && !e.target.closest("a, button")) { drag = { x: e.clientX, y: e.clientY, far: 0 }; hidePeek(); } });
    node.addEventListener("pointermove", (e) => {
      if (!drag) {
        if (e.pointerType === "mouse" && !e.target.closest("a, button")) { if (!pointer) requestAnimationFrame(showPeek); pointer = { x: e.clientX, y: e.clientY }; }
        else if (peek.classList.contains("on")) hidePeek();
        return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.abs(dx) + Math.abs(dy);
      if (drag.far < 5) return;
      if (!node.hasPointerCapture(e.pointerId)) node.setPointerCapture(e.pointerId);
      node.style.cursor = "grabbing"; age = 1e9; // quien lo coge manda: se acaba la entrada
      az -= dx * 0.006;
      // Con el dedo, arriba y abajo es para bajar por la página
      if (e.pointerType === "mouse") el = Math.min(TOP, Math.max(-0.4, el + dy * 0.006));
    });
    const drop = (e) => {
      const d = drag; drag = null; node.style.cursor = "";
      if (!d || d.far >= 5 || e.type !== "pointerup") return;
      const h = hit(e.clientX, e.clientY, e.pointerType === "mouse" ? 10 : 22);
      if (h) location.hash = h.l.im.closest("a").getAttribute("href");
    };
    node.addEventListener("pointerup", drop); node.addEventListener("pointercancel", drop);
    node.addEventListener("pointerleave", () => { pointer = null; hidePeek(); });
  }

  function unmount() {
    hero = null; layers = []; names = []; picked = -1; drag = null; last = 0;
    hidePeek(); root.removeAttribute("data-nube");
  }

  window.NUBE = {
    // items: los proyectos de las tiras, en el mismo orden, con su HTML ya hecho
    html: (items) => `<section class="nube" aria-label="Vectorscopio de los fotogramas" style="--n:${items.length}">
        <div class="nube-marco">
          <ul class="nube-nombres">${items.map((p) => `<li><a href="${p.href}">${p.html}</a></li>`).join("")}</ul>
          <button class="nube-bajar" type="button">Ver trabajos</button>
        </div>
      </section>`,
    // La llama renderHome cada vez que se pinta la portada
    mount(main) {
      hero = main.querySelector(".nube"); cue = hero.querySelector(".nube-bajar"); frameEl = hero.querySelector(".nube-marco");
      hero.append(box); listen(hero);
      rails = [...main.querySelectorAll(".strip-rail")];
      fly = null; veil = 0; last = 0; layers = []; extra = false; picked = -1;
      names = [...hero.querySelectorAll(".nube-nombres a")]; weight = names.map(() => 1);
      names.forEach((a, i) => {
        a.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { picked = i; hidePeek(); wake(); } });
        a.addEventListener("pointerleave", () => { if (picked === i) picked = -1; });
        a.addEventListener("focus", () => { if (a.matches(":focus-visible")) picked = i; });
        a.addEventListener("blur", () => { if (picked === i) picked = -1; });
      });
      if (!calm) root.setAttribute("data-nube", "");
      cue.addEventListener("click", () => {
        window.scrollTo({ top: stage().end + 2, behavior: calm ? "auto" : "smooth" });
      });
      const mine = hero, imgs = [...main.querySelectorAll(".strip-rail img")].filter((im) => im.getBoundingClientRect().left < window.innerWidth);
      Promise.all(imgs.map((im) => photo(im).then((p) => ({ im, p }), () => null))).then((all) => {
        if (hero !== mine) return;
        all.filter(Boolean).forEach(({ im, p }) => add(im, p));
        if (!layers.length) { mine.remove(); return unmount(); } // sin fotos no hay nube: queda la portada normal
        wake();
      });
      cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    }
  };
  window.addEventListener("scroll", wake, { passive: true });
  window.addEventListener("resize", wake);
})();
