(function () {
  "use strict";

  const projects = window.PROJECTS || [];
  const site = window.SITE || {};
  const main = document.getElementById("main");
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const bySlug = (slug) => projects.find((p) => p.slug === slug);

  /* ---------- Datos generales ---------- */
  document.getElementById("brand-name").textContent = site.name || "";
  document.getElementById("brand-role").textContent = site.role || "";
  document.getElementById("mail-address").textContent = site.email || "";
  document.getElementById("foot-links").innerHTML = [
    site.email && `<li><a href="mailto:${esc(site.email)}">Email</a></li>`,
    site.instagram && `<li><a href="${esc(site.instagram)}" target="_blank" rel="noopener">Instagram</a></li>`,
    site.vimeo && `<li><a href="${esc(site.vimeo)}" target="_blank" rel="noopener">Vimeo</a></li>`
  ].filter(Boolean).join("");
  document.getElementById("foot-small").textContent = `© ${new Date().getFullYear()} ${site.name || ""}. ${site.city || ""}`;

  const copyBtn = document.getElementById("copy-mail");
  copyBtn.addEventListener("click", () => {
    const done = () => { copyBtn.textContent = "Email copiado"; setTimeout(() => (copyBtn.textContent = "Copiar email"), 2000); };
    const fallback = () => {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById("mail-address"));
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    };
    try { navigator.clipboard.writeText(site.email).then(done, fallback); } catch (e) { fallback(); }
  });

  /* ---------- Vistas ---------- */
  // Filtro de Trabajo: primer dial (Todo, Ficción, Publicidad...) y, dentro de Ficción, el segundo
  const FICTION = ["Largometraje", "Cortometraje", "Serie"];
  const PLURAL = { Largometraje: "Largometrajes", Cortometraje: "Cortos", Serie: "Series", Videoclip: "Videoclips", Documental: "Documentales" };
  const activeFilter = { top: "Todo", sub: "Ficción" };

  // Rejilla de Trabajos: el reparto en filas lo hace layoutPairs según el formato de cada foto
  const sizeFor = () => "cell";

  // Formato original de cada portada (lo mide content.js; si aún no se sabe, se corrige al cargar la foto)
  const ratios = window.RATIOS || {};
  const ratioFor = (src) => ratios[src] || 1.6;
  // En Trabajos las tarjetas van de dos en dos y cada pareja reparte el ancho según el formato
  // de sus fotos para que las dos tengan la misma altura sin recortar
  const midGrid = window.matchMedia("(min-width: 760px)");
  function layoutPairs(grid) {
    const n = midGrid.matches ? 2 : 1;
    grid.style.setProperty("--n", n);
    const items = [...grid.children].filter((li) => !li.classList.contains("empty"));
    const ar = (li) => parseFloat(li.style.getPropertyValue("--ar")) || 1.6;
    const avg = items.reduce((s, li) => s + ar(li), 0) / (items.length || 1);
    for (let k = 0; k < items.length; k += n) {
      const row = items.slice(k, k + n);
      // Si la última fila no está completa, sus fotos salen a la misma altura que las demás
      const sum = row.reduce((s, li) => s + ar(li), 0) + (n - row.length) * avg;
      row.forEach((li) => li.style.setProperty("--share", (ar(li) / sum).toFixed(4)));
    }
  }
  const relayout = () => { const g = document.getElementById("grid"); if (g) layoutPairs(g); };
  midGrid.addEventListener("change", relayout);
  // Copia ligera de un still (la crea herramientas/tiras.py); si aún no existe, se usa el original
  const thumb = window.THUMB;
  main.addEventListener("error", (e) => {
    const img = e.target;
    if (img instanceof HTMLImageElement && img.dataset.full) { img.src = img.dataset.full; delete img.dataset.full; }
  }, true);
  main.addEventListener("load", (e) => {
    const img = e.target;
    if (img instanceof HTMLImageElement && img.naturalWidth && img.closest(".strip-rail")) {
      img.closest("li").style.setProperty("--ar", (img.naturalWidth / img.naturalHeight).toFixed(4));
      return;
    }
    if (!(img instanceof HTMLImageElement) || !img.closest(".card-frame") || !img.naturalWidth) return;
    const li = img.closest("li"), src = img.getAttribute("src");
    const r = +(img.naturalWidth / img.naturalHeight).toFixed(4);
    if (Math.abs((ratios[src] || 0) - r) < 0.005 && li.style.getPropertyValue("--ar")) return;
    ratios[src] = r;
    try { localStorage.setItem("idlc-ratios", JSON.stringify(ratios)); } catch (err) {}
    li.style.setProperty("--ar", r);
    if (li.parentElement.id === "grid") layoutPairs(li.parentElement);
  }, true);

  function cardHTML(p, i, total, size) {
    return `<li class="${size || sizeFor(i, total)}" style="--i:${i}; --ar:${ratioFor(p.stills[0])}">
      <a class="card" href="#p-${esc(p.slug)}">
        <div class="card-frame" data-vt="still-${esc(p.slug)}" style="view-transition-name: still-${esc(p.slug)}"><img src="${esc(p.stills[0])}" alt="Fotograma de ${esc(p.title)}" loading="${i < 2 ? "eager" : "lazy"}"></div>
        <div class="card-text">
          <span class="card-title">${esc(p.title)}</span>
          <span class="card-meta">${esc([p.category, p.year].filter(Boolean).join(", "))}</span>
        </div>
      </a>
    </li>`;
  }

  function renderGrid() {
    const { top, sub } = activeFilter;
    const list = projects.filter((p) =>
      top === "Todo" ? true
      : top === "Ficción" ? (sub === "Ficción" ? FICTION.includes(p.category) : p.category === sub)
      : p.category === top);
    const grid = document.getElementById("grid");
    grid.innerHTML = list.length
      ? list.map((p, i) => cardHTML(p, i, list.length)).join("")
      : `<li class="empty">Todavía no hay proyectos en esta categoría.</li>`;
    layoutPairs(grid);
    if (!reduceMotion) grid.querySelectorAll("li").forEach((li) => li.classList.add("reveal"));
  }

  // Portada: primero los marcados como destacados y luego el resto
  function featured() {
    return [...projects.filter((p) => p.featured), ...projects.filter((p) => !p.featured)];
  }

  function renderHome() {
    const picks = featured();
    main.innerHTML = `
      <section class="intro wrap" aria-label="Presentación">
        <h1 class="intro-line">${esc(site.tagline)}</h1>
      </section>

      <section class="strips wrap" aria-label="Trabajos recientes">
        ${picks.map(stripHTML).join("")}
        <a class="all-link" href="#trabajo">Ver todos los trabajos</a>
      </section>`;
    main.querySelectorAll(".strip-rail").forEach(makeRail);
  }

  // Una tira por proyecto con todos sus fotogramas a la misma altura, cada uno con su formato.
  // El enlace para teclado y lectores de pantalla es el título; los fotogramas llevan al mismo sitio
  function stripHTML(p, i) {
    const href = `#p-${esc(p.slug)}`, ar = ratioFor(p.stills[0]);
    return `<article class="strip">
        <ul class="rail strip-rail" aria-hidden="true" tabindex="-1">
          ${p.stills.map((s, k) => `<li style="--ar:${ar}"><a href="${href}" tabindex="-1"><img src="${esc(thumb(s))}" data-full="${esc(s)}" alt="" loading="${i < 2 && k < 3 ? "eager" : "lazy"}"${k ? "" : ` data-vt="still-${esc(p.slug)}" style="view-transition-name: still-${esc(p.slug)}"`}></a></li>`).join("")}
        </ul>
        <a class="strip-cap" href="${href}">
          <span class="card-title">${esc(p.title)}</span>
          <span class="card-meta">${esc([p.category, p.year].filter(Boolean).join(", "))}</span>
        </a>
      </article>`;
  }

  /* Sobre mí: página propia */
  function renderAbout() {
    main.innerHTML = `
      <section class="about-page wrap" aria-labelledby="sobre-title">
        <h1 class="work-title" id="sobre-title">Sobre mí</h1>
        <div class="about">
          ${site.portrait ? `<img class="about-portrait" src="${esc(site.portrait)}" alt="${esc(site.name)}">` : ""}
          <dl class="about-facts">
            <dt>Base</dt><dd>${esc(site.city)}</dd>
            <dt>Herramienta</dt><dd>DaVinci Resolve Studio</dd>
            <dt>Entregas</dt><dd>HDR (PQ, HLG) y SDR Rec.709, DCP</dd>
            <dt>Flujos</dt><dd>ACES, RCM, LUTs de rodaje</dd>
          </dl>
          <div class="about-text">${(site.about || []).map((t) => `<p>${esc(t)}</p>`).join("")}</div>
        </div>
        <a class="all-link about-next" href="#trabajo">Ver trabajos</a>
      </section>`;
  }

  /* ---------- Carrusel: con ratón se arrastra (con inercia y un poco de chicle en los extremos);
     con el dedo o el trackpad se desliza de forma nativa ---------- */
  function makeRail(rail) {
    let drag = null, moved = false, raf = 0;
    const max = () => rail.scrollWidth - rail.clientWidth;
    const stops = () => [...rail.children].map((li) => Math.min(max(), li.offsetLeft - rail.firstElementChild.offsetLeft));
    const setPull = (px) => { rail.style.transform = px ? `translateX(${px.toFixed(1)}px)` : ""; };
    rail.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button) return;
      cancelAnimationFrame(raf);
      drag = { x: e.clientX, left: rail.scrollLeft, v: 0, lx: e.clientX, lt: performance.now(), active: false };
      moved = false;
    });
    rail.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.active) {
        if (Math.abs(dx) < 5) return;
        drag.active = moved = true; rail.setPointerCapture(e.pointerId); rail.classList.add("is-dragging");
        rail.style.transition = "";
      }
      const now = performance.now(), dt = Math.max(1, now - drag.lt);
      drag.v = 0.8 * ((e.clientX - drag.lx) / dt) + 0.2 * drag.v; drag.lx = e.clientX; drag.lt = now;
      const want = drag.left - dx, m = max();
      rail.scrollLeft = Math.max(0, Math.min(m, want));
      // Pasado el principio o el final, el carrusel se estira un poco como un chicle
      const over = want < 0 ? want : want > m ? want - m : 0;
      setPull(over ? -Math.sign(over) * 60 * (1 - Math.exp(-Math.abs(over) / 160)) : 0);
    });
    const end = () => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.active) return;
      rail.style.transition = "transform .6s cubic-bezier(.34, 1.45, .5, 1)";
      setPull(0);
      // Encaja en el fotograma más cercano a donde iría con la inercia del gesto
      const goal = rail.scrollLeft - d.v * 260;
      const s = stops(); let best = s[0];
      s.forEach((x) => { if (Math.abs(x - goal) < Math.abs(best - goal)) best = x; });
      const from = rail.scrollLeft, t0 = performance.now(), dur = 650;
      const step = (now) => {
        const u = Math.min(1, (now - t0) / dur), k = 1 - Math.pow(1 - u, 3);
        rail.scrollLeft = from + (best - from) * k;
        if (u < 1) raf = requestAnimationFrame(step);
        else rail.classList.remove("is-dragging");
      };
      raf = requestAnimationFrame(step);
    };
    rail.addEventListener("pointerup", end);
    rail.addEventListener("pointercancel", end);
    // Si se ha arrastrado, soltar encima de un fotograma no abre el proyecto
    rail.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    rail.addEventListener("dragstart", (e) => e.preventDefault());
  }

  function renderWork() {
    const cats = [...new Set(projects.map((p) => p.category))];
    const fiction = FICTION.filter((c) => cats.includes(c));
    const top = [{ value: "Todo", label: "Todo" }];
    // Si todo es ficción, el grupo «Ficción» sería igual que «Todo»: se ofrecen directamente sus tipos
    if (cats.length === fiction.length) { if (fiction.length > 1) fiction.forEach((c) => top.push({ value: c, label: PLURAL[c] || c })); }
    else if (fiction.length) top.push({ value: "Ficción", label: "Ficción" });
    cats.filter((c) => !FICTION.includes(c)).forEach((c) => top.push({ value: c, label: PLURAL[c] || c }));
    const sub = [{ value: "Ficción", label: "Toda" }, ...fiction.map((c) => ({ value: c, label: PLURAL[c] || c }))];
    main.innerHTML = `
      <section class="work wrap" aria-labelledby="trabajo-title">
        <div class="section-head">
          <h1 class="work-title" id="trabajo-title">Trabajos</h1>
          <div class="dials">
            <div class="dial-host" id="dial-top"></div>
            <div class="dial-sub" id="dial-sub-wrap"><div><div class="dial-host" id="dial-sub"></div></div></div>
          </div>
        </div>
        <ul class="grid grid-all" id="grid"></ul>
      </section>`;
    const subWrap = document.getElementById("dial-sub-wrap");
    const showSub = (on) => { subWrap.classList.toggle("is-open", on); subWrap.inert = !on; };
    makeDial(document.getElementById("dial-top"), top, activeFilter.top, "Tipo de proyecto", (v) => {
      activeFilter.top = v; showSub(v === "Ficción"); renderGrid();
    });
    makeDial(document.getElementById("dial-sub"), sub, activeFilter.sub, "Tipo de ficción", (v) => {
      activeFilter.sub = v; renderGrid();
    });
    showSub(activeFilter.top === "Ficción");
    renderGrid();
  }

  /* ---------- Selector tipo píldora: el fondo se desliza hasta la opción elegida ---------- */
  function makeDial(host, items, value, label, onChange) {
    host.innerHTML = `<div class="seg-scroll"><div class="seg" role="radiogroup" aria-label="${esc(label)}">
        <span class="seg-thumb" aria-hidden="true"><span class="seg-thumb-labels">${items.map((it) => `<span class="seg-item">${esc(it.label)}</span>`).join("")}</span></span>
        ${items.map((it, i) => `<button type="button" class="seg-item" role="radio" aria-checked="false" tabindex="-1" data-i="${i}">${esc(it.label)}</button>`).join("")}
      </div></div>`;
    const scroller = host.firstElementChild, seg = scroller.firstElementChild, thumb = seg.querySelector(".seg-thumb");
    const buttons = [...seg.querySelectorAll("button.seg-item")];
    // Dentro de la píldora hay una copia de las etiquetas en el color contrario que se desplaza al revés:
    // así el texto cambia de color justo por donde pasa el borde de la píldora
    const thumbLabels = thumb.firstElementChild;
    const setThumb = (x, w, sy = 1) => {
      thumb.style.width = w + "px";
      thumb.style.transform = `translateX(${x}px)` + (sy !== 1 ? ` scaleY(${sy.toFixed(3)})` : "");
      thumbLabels.style.transform = `translateX(${-x}px)` + (sy !== 1 ? ` scaleY(${(1 / sy).toFixed(3)})` : "");
    };
    let index = Math.max(0, items.findIndex((it) => it.value === value));

    function place(animate) {
      const b = buttons[index];
      thumb.classList.toggle("is-moving", !!animate);
      setThumb(b.offsetLeft, b.offsetWidth);
      buttons.forEach((x, j) => { x.setAttribute("aria-checked", String(j === index)); x.tabIndex = j === index ? 0 : -1; x.classList.toggle("is-near", j === index); });
      // Si no cabe entero (móvil), desliza la fila para que la opción elegida quede a la vista
      const br = b.getBoundingClientRect(), sr = scroller.getBoundingClientRect();
      const pad = 24, left = scroller.scrollLeft + br.left - sr.left - pad, right = scroller.scrollLeft + br.right - sr.left + pad;
      if (left < scroller.scrollLeft) scroller.scrollTo({ left, behavior: animate ? "smooth" : "auto" });
      else if (right > scroller.scrollLeft + scroller.clientWidth) scroller.scrollTo({ left: right - scroller.clientWidth, behavior: animate ? "smooth" : "auto" });
    }
    function select(i, focus) {
      i = Math.max(0, Math.min(items.length - 1, i));
      const changed = i !== index;
      index = i;
      place(true);
      if (focus) buttons[i].focus({ preventScroll: true });
      if (changed) onChange(items[i].value);
    }
    seg.addEventListener("click", (e) => {
      if (dragged) { dragged = false; return; }
      const b = e.target.closest(".seg-item"); if (b) select(+b.dataset.i);
    });
    // Arrastrar: la píldora sigue al dedo, cambia de ancho entre opciones y al soltar encaja en la más cercana
    let drag = null, dragged = false;
    const centers = () => buttons.map((b) => b.offsetLeft + b.offsetWidth / 2);
    seg.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      drag = { x0: e.clientX, near: index, active: false };
    });
    seg.addEventListener("pointermove", (e) => {
      if (!drag) return;
      if (!drag.active) {
        if (Math.abs(e.clientX - drag.x0) < 5) return;
        drag.active = true; seg.setPointerCapture(e.pointerId); seg.classList.add("is-dragging");
        thumb.classList.remove("is-moving");
      }
      const c = centers(), rect = seg.getBoundingClientRect();
      const raw = e.clientX - rect.left;
      const x = Math.max(c[0], Math.min(c[c.length - 1], raw));
      const over = raw - x; // cuánto se ha pasado del tope
      let i = 0;
      while (i < c.length - 2 && x > c[i + 1]) i++;
      const t = c.length > 1 ? (x - c[i]) / (c[i + 1] - c[i]) : 0;
      const w = buttons[i].offsetWidth + (buttons[Math.min(i + 1, c.length - 1)].offsetWidth - buttons[i].offsetWidth) * t;
      if (over) {
        // Pasado el tope se estira como un chicle: cada vez cuesta más y se adelgaza un poco
        const pull = 26 * (1 - Math.exp(-Math.abs(over) / 70));
        setThumb(over > 0 ? x - w / 2 : x - w / 2 - pull, w + pull, 1 - 0.14 * (pull / 26));
      } else setThumb(x - w / 2, w);
      const near = t < 0.5 ? i : i + 1;
      if (near !== drag.near) {
        drag.near = near;
        buttons.forEach((b, j) => b.classList.toggle("is-near", j === near));
        if (navigator.vibrate) navigator.vibrate(4);
      }
    });
    const endDrag = () => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.active) return;
      dragged = true; setTimeout(() => (dragged = false), 0);
      seg.classList.remove("is-dragging");
      if (d.near === index) place(true); else select(d.near);
    };
    seg.addEventListener("pointerup", endDrag);
    seg.addEventListener("pointercancel", endDrag);
    seg.addEventListener("keydown", (e) => {
      const k = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (k) { e.preventDefault(); select(index + k, true); }
      else if (e.key === "Home") { e.preventDefault(); select(0, true); }
      else if (e.key === "End") { e.preventDefault(); select(items.length - 1, true); }
    });
    place(false);
    if ("ResizeObserver" in window) new ResizeObserver(() => place(false)).observe(seg);
    if (document.fonts) document.fonts.ready.then(() => place(false));
    return { set: (v) => select(items.findIndex((it) => it.value === v)) };
  }

  function videoHTML(v, title, vt) {
    if (!v || !v.id) return "";
    const isVimeo = v.provider === "vimeo";
    const src = isVimeo
      ? `https://player.vimeo.com/video/${encodeURIComponent(v.id)}?${v.hash ? `h=${encodeURIComponent(v.hash)}&` : ""}dnt=1&title=0&byline=0&portrait=0`
      : `https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.id)}?rel=0`;
    const page = isVimeo ? `https://vimeo.com/${encodeURIComponent(v.id)}${v.hash ? `/${encodeURIComponent(v.hash)}` : ""}` : `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
    const vtAttr = vt ? ` data-vt="${esc(vt)}" style="view-transition-name: ${esc(vt)}"` : "";
    return `<div class="project-video"><div class="video"${vtAttr}><iframe src="${src}" title="${esc(title)}" loading="lazy"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe></div>
      <a class="video-link" href="${page}" target="_blank" rel="noopener">Ver en ${isVimeo ? "Vimeo" : "YouTube"}</a></div>`;
  }

  function renderProject(p) {
    const idx = projects.indexOf(p);
    const next = projects[(idx + 1) % projects.length];
    // Si hay vídeo va lo primero, y la transición desde la tarjeta aterriza en él
    const hasVideo = !!(p.video && p.video.id);
    const vt = `still-${esc(p.slug)}`;
    // Hueco reservado con el formato de la portada mientras baja cada foto (luego manda el suyo propio).
    // Sin él todas miden cero, cuentan como visibles y se descargan de golpe
    // Debajo se ve la copia ligera, así que nunca hay un hueco vacío
    const hold = (s) => `--ar: ${ratioFor(p.stills[0])}; background-image: url(&quot;${esc(encodeURI(thumb(s)))}&quot;)`;
    const credits = [["Tipo", p.category], ["Año", p.year], ...(p.camera ? [["Origen", p.camera]] : []), ...(p.credits || [])];
    main.innerHTML = `
      <article class="project wrap">
        <a class="back" href="#trabajo">Todos los trabajos</a>
        <h1 class="project-title">${esc(p.title)}</h1>
        <div class="project-intro">
          ${p.summary ? `<p class="project-summary">${esc(p.summary)}</p>` : ""}
          <dl class="credits">${credits.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
        </div>
        ${videoHTML(p.video, p.title, hasVideo ? vt : "")}
        <p class="media-hint">Toca un fotograma para verlo en horizontal</p>
        <div class="media">
          <img src="${esc(p.stills[0])}" alt="Fotograma 1 de ${esc(p.title)}"${hasVideo ? "" : ` data-vt="${vt}"`} style="${hold(p.stills[0])}${hasVideo ? "" : `; view-transition-name: ${vt}`}" tabindex="0">
          ${p.stills.slice(1).map((s, i, rest) => `<img src="${esc(s)}" alt="Fotograma ${i + 2} de ${esc(p.title)}" loading="lazy" style="${hold(s)}" tabindex="0"${rest.length % 2 && i === rest.length - 1 ? ` class="solo"` : ""}>`).join("")}
        </div>
        ${next && next !== p ? `<a class="next" href="#p-${esc(next.slug)}"><span class="next-label">Siguiente proyecto</span><span class="next-title">${esc(next.title)}</span></a>` : ""}
      </article>`;
  }

  /* ---------- Router por hash: #trabajo, #p-slug, o portada ---------- */
  let currentView = null;
  // Se rellena más abajo (curvatura): se llama justo después de pintar una página nueva
  // Al cambiar de página los bordes (desenfoque y fundido) se apagan y vuelven a aparecer suaves
  let edgesT = 0;
  const edgesOff = () => { clearTimeout(edgesT); root.setAttribute("data-edges-off", ""); };
  const edgesOn = (ms) => { clearTimeout(edgesT); edgesT = setTimeout(() => root.removeAttribute("data-edges-off"), ms); };
  // Al volver atrás, cada página reaparece a la altura a la que se dejó
  history.scrollRestoration = "manual";
  let saveT = 0, routing = false;
  const saveScroll = () => { clearTimeout(saveT); if (!routing) history.replaceState({ ...history.state, y: Math.round(window.scrollY) }, ""); };
  window.addEventListener("scroll", () => { clearTimeout(saveT); saveT = setTimeout(saveScroll, 150); }, { passive: true });
  document.addEventListener("click", saveScroll, true);
  window.addEventListener("popstate", () => { clearTimeout(saveT); routing = true; });

  function readHash() {
    try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ""; }
  }
  function route() {
    clearTimeout(saveT); routing = true;
    const hash = readHash();
    const project = hash.startsWith("p-") ? bySlug(hash.slice(2)) : null;
    const view = project ? "p:" + project.slug : hash === "trabajo" ? "work" : hash === "sobre-mi" ? "about" : "home";
    const paint = () => {
      if (view !== currentView) {
        if (project) renderProject(project);
        else if (view === "work") renderWork();
        else if (view === "about") renderAbout();
        else renderHome();
        root.dataset.view = view === "work" || view === "home" || view === "about" ? view : "project";
        currentView = view;
        // La animación del titular de portada solo se ve en la primera carga
        requestAnimationFrame(() => (root.dataset.loaded = ""));
      }
      document.title = project ? `${project.title}, ${site.name}` : view === "work" ? `Trabajos, ${site.name}` : view === "about" ? `Sobre mí, ${site.name}` : site.name;
      const target = view === "home" && hash && document.getElementById(hash);
      if (target) target.scrollIntoView();
      else window.scrollTo(0, (history.state && history.state.y) || 0);
      routing = false;
      markNav("#" + hash);
    };
    const changesView = view !== currentView && currentView !== null;
    // En móvil: fundido sencillo y rápido del contenido; la cabecera no se toca
    if (changesView && !reduceMotion && window.matchMedia("(max-width: 759px)").matches) {
      clearTimeout(route.t);
      main.classList.remove("is-entering");
      main.classList.add("is-leaving");
      route.t = setTimeout(() => {
        edgesOff();
        paint();
        edgesOn(200);
        main.classList.remove("is-leaving");
        void main.offsetWidth;
        main.classList.add("is-entering");
      }, 160);
      return;
    }
    if (changesView && document.startViewTransition && !reduceMotion) {
      // Los stills que ya estaban en pantalla vuelan a su sitio; los nuevos se abren como un obturador
      const before = new Set([...document.querySelectorAll("[data-vt]")].map((el) => el.dataset.vt));
      root.dataset.transition = view === "work" ? "to-work" : "page";
      // Durante la transición el borde de abajo lo dibujan unas piezas por encima de los fotogramas que
      // vuelan (ver .edge-vt en styles.css); el de verdad se esconde en la página nueva y vuelve al acabar
      const t = document.startViewTransition(() => {
        root.setAttribute("data-vt-edge", "");
        paint();
        document.querySelectorAll(".grid li").forEach((li) => {
          const frame = li.querySelector("[data-vt]");
          if (!frame) return;
          if (before.has(frame.dataset.vt)) li.classList.remove("reveal");
          else frame.style.viewTransitionName = "none";
        });
      });
      t.finished.finally(() => {
        root.setAttribute("data-vt-edge-instant", "");
        root.removeAttribute("data-vt-edge");
        requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-vt-edge-instant")));
        delete root.dataset.transition;
        document.querySelectorAll("[data-vt]").forEach((el) => (el.style.viewTransitionName = el.dataset.vt));
      });
    } else paint();
  }
  function markNav(href) {
    document.querySelectorAll(".site-nav a, .quick-nav a").forEach((a) => {
      if (a.getAttribute("href") === href) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }
  window.addEventListener("hashchange", route);
  // «Contacto» y «Saltar al contenido» están en todas las páginas: se va hasta ellos sin cambiar de página
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href="#contacto"], a[href="#main"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (a.hash === "#main") { main.focus(); return; }
    document.getElementById("contacto").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
  });
  // La marca y "Inicio" llevan a la portada; si ya estás en ella, la página sube sola hasta arriba
  document.querySelectorAll("[data-home]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    if (currentView === "home") {
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      markNav("#");
      return;
    }
    if (location.hash) history.pushState(null, "", location.pathname + location.search);
    route();
  }));
  route();

  /* ---------- Cabecera en móvil: menú desplegable y ocultación al hacer scroll ---------- */
  const head = document.querySelector(".site-head");
  const menuBtn = document.getElementById("menu-toggle");
  const mobile = window.matchMedia("(max-width: 759px)");
  const setMenu = (open) => {
    head.toggleAttribute("data-open", open);
    root.toggleAttribute("data-menu", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.querySelector(".menu-label").textContent = open ? "Cerrar" : "Menú";
    if (open) setHidden(0);
  };
  menuBtn.addEventListener("click", () => setMenu(!head.hasAttribute("data-open")));
  document.getElementById("site-nav").addEventListener("click", (e) => { if (e.target.closest("a") || e.target.id === "site-nav") setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && head.hasAttribute("data-open")) { setMenu(false); menuBtn.focus(); } });
  document.addEventListener("pointerdown", (e) => { if (head.hasAttribute("data-open") && !head.contains(e.target)) setMenu(false); });

  /* Escritorio: al bajar, el menú se recoge en un botón de tres barras que siempre queda a mano */
  const quick = document.getElementById("quick");
  const quickBtn = document.getElementById("quick-btn");
  const setQuick = (open) => {
    quick.toggleAttribute("data-open", open);
    quickBtn.setAttribute("aria-expanded", String(open));
    quickBtn.setAttribute("aria-label", open ? "Cerrar menú" : "Menú");
  };
  const updateCompact = () => {
    const on = !mobile.matches && window.scrollY > head.offsetHeight * 0.9;
    if (on !== root.hasAttribute("data-compact")) {
      root.toggleAttribute("data-compact", on);
      quickBtn.tabIndex = on ? 0 : -1;
      if (!on) setQuick(false);
    }
  };
  quickBtn.addEventListener("click", () => setQuick(!quick.hasAttribute("data-open")));
  quick.querySelector(".quick-nav").addEventListener("click", (e) => { if (e.target.closest("a")) setQuick(false); });
  document.addEventListener("pointerdown", (e) => { if (quick.hasAttribute("data-open") && !quick.contains(e.target)) setQuick(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && quick.hasAttribute("data-open")) { setQuick(false); quickBtn.focus(); } });
  window.addEventListener("scroll", updateCompact, { passive: true });
  window.addEventListener("resize", updateCompact);
  quickBtn.tabIndex = -1;
  updateCompact();

  // Al bajar, la cabecera se va desvaneciendo y subiendo al ritmo del scroll; al subir, vuelve igual
  let hidden = 0, lastY = window.scrollY;
  function setHidden(px) {
    hidden = px;
    const h = head.offsetHeight || 1;
    head.style.transform = px ? `translateY(${-px}px)` : "";
    head.style.opacity = px ? String(Math.max(0, 1 - px / (h * 0.8))) : "";
    head.style.pointerEvents = px >= h ? "none" : "";
  }
  window.addEventListener("scroll", () => {
    const y = Math.max(0, window.scrollY);
    root.toggleAttribute("data-scrolled", y > 4);
    const delta = y - lastY;
    lastY = y;
    if (!mobile.matches || head.hasAttribute("data-open")) { if (hidden) setHidden(0); return; }
    setHidden(Math.min(head.offsetHeight, Math.max(0, hidden + delta), y));
  }, { passive: true });

  /* Escritorio: la rueda del ratón desplaza la página con inercia, deslizándose hasta su sitio.
     Si otra cosa mueve la página (teclado, un enlace, la barra) se suelta y la deja hacer */
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const glide = { y: 0, target: 0, last: 0, t: 0, raf: 0 };
  function glideStep(now) {
    glide.raf = 0;
    if (Math.abs(window.scrollY - glide.last) > 2) return;
    const dt = Math.min(64, now - (glide.t || now)); glide.t = now;
    const d = glide.target - glide.y;
    glide.y = Math.abs(d) < 0.4 ? glide.target : glide.y + d * (1 - Math.exp(-dt / 140));
    window.scrollTo(0, glide.y);
    glide.last = window.scrollY;
    if (glide.y !== glide.target) glide.raf = requestAnimationFrame(glideStep);
  }
  window.addEventListener("wheel", (e) => {
    // Con un fotograma a pantalla completa, girar la rueda lo cierra en vez de mover la página
    if (root.hasAttribute("data-tilt")) { e.preventDefault(); if (Math.abs(e.deltaY) > 4) tiltDismiss(); return; }
    if (!finePointer.matches || reduceMotion || e.ctrlKey || e.defaultPrevented || root.hasAttribute("data-menu")) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    const dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? window.innerHeight : 1);
    if (!glide.raf) { glide.y = glide.target = glide.last = window.scrollY; glide.t = 0; }
    const max = document.documentElement.scrollHeight - window.innerHeight;
    glide.target = Math.max(0, Math.min(max, glide.target + dy));
    if (!glide.raf) glide.raf = requestAnimationFrame(glideStep);
  }, { passive: false });
  window.addEventListener("hashchange", () => { cancelAnimationFrame(glide.raf); glide.raf = 0; });

  /* Fotogramas a pantalla completa. Al tocar o hacer clic en un fotograma crece desde su sitio
     hasta ocupar la pantalla, siempre con su formato original (4:3, 2.39…), sin recortes ni bandas.
     En el móvil además gira 90°, como si hubieras tumbado el teléfono.
     En el escritorio se pasa de uno a otro con las flechas. Otro clic (o Escape) lo devuelve a su sitio */
  const TILT_MS = 650;
  const tilt = { el: null, frame: null, box: null, from: null, p: 0, p0: 0, tp: 0, start: 0, raf: 0, rot: 0, ratio: 1.6 };
  const easeInOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const stillsOf = () => [...main.querySelectorAll(".media > img")];
  const ratioOf = (img) => (img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0);
  const behind = () => document.querySelectorAll(".skip, .site-head, .quick, main, .site-foot, .grade");
  function tiltCaption(img) {
    const all = stillsOf();
    tilt.el.querySelector(".tilt-meta").textContent = `Fotograma ${all.indexOf(img) + 1} de ${all.length}`;
    tilt.el.setAttribute("aria-label", img.alt);
  }
  function tiltOpen(img) {
    if (tilt.el) return;
    const title = (main.querySelector(".project-title") || {}).textContent || "";
    const many = stillsOf().length > 1;
    const el = document.createElement("div");
    el.className = "tilt-view";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.tabIndex = -1;
    el.innerHTML = `<div class="tilt-shade"></div><figure class="tilt-frame"><img alt=""><figcaption><span class="tilt-title"></span><span class="tilt-meta"></span></figcaption></figure>` +
      (many ? `<button class="tilt-nav tilt-prev" type="button" aria-label="Fotograma anterior">←</button><button class="tilt-nav tilt-next" type="button" aria-label="Fotograma siguiente">→</button>` : "");
    el.querySelector("img").src = img.currentSrc || img.src;
    el.querySelector("img").alt = img.alt;
    el.querySelector(".tilt-title").textContent = title;
    el.addEventListener("click", (e) => {
      const nav = e.target.closest(".tilt-nav");
      if (nav) tiltStep(nav.classList.contains("tilt-next") ? 1 : -1);
      else tiltDismiss();
    });
    document.body.appendChild(el);
    // Mientras el visor está abierto, el teclado no se escapa a la página de detrás
    behind().forEach((x) => (x.inert = true));
    el.focus({ preventScroll: true });
    tilt.el = el; tilt.frame = el.querySelector(".tilt-frame"); tilt.box = img; tilt.opener = img;
    tilt.rot = mobile.matches ? 90 : 0;
    tiltCaption(img);
    tilt.from = img.getBoundingClientRect();
    tilt.ratio = ratioOf(img) || tilt.from.width / tilt.from.height || 1.6;
    img.style.visibility = "hidden";
    root.setAttribute("data-tilt", tilt.rot ? "turn" : "flat");
    tiltTo(1);
  }
  function tiltDismiss() {
    if (!tilt.el || tilt.tp === 0) return;
    // Vuelve al sitio donde está ahora el fotograma (puede haber cambiado al pasar de uno a otro)
    tilt.from = tilt.box.getBoundingClientRect();
    tiltTo(0);
  }
  function tiltTo(target) {
    tilt.p0 = tilt.p; tilt.tp = target; tilt.start = performance.now();
    if (reduceMotion) tilt.p0 = target;
    if (!tilt.raf) tilt.raf = requestAnimationFrame(tiltRender);
  }
  function tiltClose() {
    if (!tilt.el) return;
    tilt.el.remove(); tilt.box.style.visibility = "";
    behind().forEach((x) => (x.inert = false));
    if (tilt.box && document.activeElement === document.body) tilt.box.focus({ preventScroll: true });
    tilt.el = tilt.frame = tilt.box = tilt.opener = null; tilt.p = tilt.tp = 0;
    if (tilt.raf) { cancelAnimationFrame(tilt.raf); tilt.raf = 0; }
    root.removeAttribute("data-tilt");
  }
  // Coloca el marco: p = 0 es el fotograma en la página, p = 1 a pantalla completa
  function tiltPlace(p) {
    const { el, frame, from, ratio, rot } = tilt;
    const vw = window.innerWidth, vh = window.innerHeight;
    let W, cy = vh / 2;
    if (rot) {
      // Móvil: la foto entera, tumbada, lo más grande que quepa dejando sitio al pie con el título
      W = Math.min(vh * 0.92, (vw - 112) * ratio);
    } else {
      // Escritorio: lo más grande que quepa, con margen para las flechas y el pie debajo
      const side = vw > 900 ? 96 : 56;
      W = Math.min(vw - side * 2, (vh - 150) * ratio);
      cy = vh / 2 - 20;
    }
    const H = W / ratio;
    const w = from.width + (W - from.width) * p, h = from.height + (H - from.height) * p;
    const x = from.left + from.width / 2 + (vw / 2 - from.left - from.width / 2) * p;
    const y = from.top + from.height / 2 + (cy - from.top - from.height / 2) * p;
    frame.style.width = w + "px"; frame.style.height = h + "px";
    frame.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px)` + (rot ? ` rotate(${(rot * p).toFixed(2)}deg)` : "");
    el.style.setProperty("--p", p.toFixed(3));
  }
  function tiltRender(now) {
    tilt.raf = 0;
    if (!tilt.el) return;
    const u = Math.min(1, (now - tilt.start) / TILT_MS);
    const p = tilt.p = tilt.p0 + (tilt.tp - tilt.p0) * easeInOut(u);
    tiltPlace(p);
    if (u < 1) tilt.raf = requestAnimationFrame(tiltRender);
    else if (tilt.tp === 0) tiltClose();
  }
  // Escritorio: pasa al fotograma anterior o siguiente con un fundido, ya en su propio formato
  let stepToken = 0;
  function tiltStep(dir) {
    if (!tilt.el || tilt.rot || tilt.tp !== 1) return;
    const all = stillsOf();
    if (all.length < 2) return;
    const next = all[(all.indexOf(tilt.box) + dir + all.length) % all.length];
    tilt.box.style.visibility = "";
    tilt.box = next; next.style.visibility = "hidden";
    tiltCaption(next);
    // Por detrás, la página se coloca en ese fotograma para que al cerrar vuelva a su sitio
    const r = next.getBoundingClientRect();
    window.scrollTo(0, Math.max(0, window.scrollY + r.top - (window.innerHeight - r.height) / 2));
    const shown = tilt.frame.querySelector("img"), token = ++stepToken;
    shown.classList.add("swap");
    const pre = new Image();
    pre.src = next.currentSrc || next.src;
    const go = () => {
      if (token !== stepToken || !tilt.el) return;
      tilt.ratio = ratioOf(pre) || tilt.ratio;
      shown.src = pre.src; shown.alt = next.alt;
      tiltPlace(tilt.p);
      requestAnimationFrame(() => shown.classList.remove("swap"));
    };
    Promise.all([pre.decode ? pre.decode().catch(() => {}) : null, new Promise((r) => setTimeout(r, 160))]).then(go);
  }
  main.addEventListener("click", (e) => {
    const img = e.target.closest(".media > img");
    if (img) tiltOpen(img);
  });
  main.addEventListener("keydown", (e) => {
    const img = e.target.closest(".media > img");
    if (img && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tiltOpen(img); }
  });
  document.addEventListener("keydown", (e) => {
    if (!tilt.el) return;
    if (e.key === "Escape") tiltDismiss();
    else if (e.key === "ArrowRight") { e.preventDefault(); tiltStep(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); tiltStep(-1); }
    else if ([" ", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.key)) e.preventDefault();
  });
  window.addEventListener("resize", () => { if (tilt.el && !tilt.raf) tiltPlace(tilt.p); });
  window.addEventListener("hashchange", tiltClose);
  mobile.addEventListener("change", tiltClose);

  mobile.addEventListener("change", () => { setHidden(0); setMenu(false); });
  window.addEventListener("hashchange", () => { setHidden(0); lastY = window.scrollY; });

  /* ---------- Rueda Offset: color de fondo ---------- */
  const DEFAULT = { x: 0, y: 0, l: 25 / 255, grain: "50D" };
  const KEY = "idlc-offset";
  let state = { ...DEFAULT };
  try { const saved = JSON.parse(localStorage.getItem(KEY)); if (saved && typeof saved.l === "number") state = { ...DEFAULT, ...saved }; } catch (e) {}

  const wheel = document.getElementById("wheel");
  const puck = document.getElementById("wheel-puck");
  const master = document.getElementById("master");
  const toggleDot = document.getElementById("grade-toggle-dot");
  const out = { r: document.getElementById("rgb-r"), g: document.getElementById("rgb-g"), b: document.getElementById("rgb-b") };

  function hueDir(deg) {
    // Dirección de color para un ángulo (0° arriba, sentido horario, igual que el conic-gradient)
    const f = (n) => { const k = (n + deg / 30) % 12; return 0.5 - 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    const c = [f(0), f(8), f(4)];
    const mean = (c[0] + c[1] + c[2]) / 3;
    const d = c.map((v) => v - mean);
    const m = Math.max(...d.map(Math.abs)) || 1;
    return d.map((v) => v / m);
  }
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const hex = (rgb) => "#" + rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");

  function apply(save) {
    const mag = Math.min(1, Math.hypot(state.x, state.y));
    const deg = (Math.atan2(state.x, -state.y) * 180) / Math.PI + 360;
    const dir = hueDir(deg % 360);
    const amount = 0.15 * mag;
    const rgb = dir.map((d) => Math.max(0, Math.min(1, state.l + d * amount)));
    const Y = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
    const light = Y > 0.2;

    root.style.setProperty("--bg", hex(rgb));
    root.style.setProperty("--fg", light ? "#141414" : "#e9e7e3");
    root.dataset.tone = light ? "light" : "dark";

    out.r.textContent = (rgb[0] * 255).toFixed(2);
    out.g.textContent = (rgb[1] * 255).toFixed(2);
    out.b.textContent = (rgb[2] * 255).toFixed(2);

    const px = 50 + state.x * 50, py = 50 + state.y * 50;
    puck.style.left = px + "%"; puck.style.top = py + "%";
    toggleDot.style.left = px + "%"; toggleDot.style.top = py + "%";
    puck.setAttribute("aria-valuenow", String(Math.round(mag * 100)));
    puck.setAttribute("aria-valuetext", mag < 0.02 ? "Sin tinte" : `Tinte ${Math.round(mag * 100)}%, tono ${Math.round(deg % 360)}°`);
    master.value = String(state.l * 100);

    if (save) { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  }

  function setOffset(x, y) {
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    state.x = x; state.y = y;
    apply(true);
  }

  // La zona útil de la rueda es el disco interior (8px de borde)
  function offsetFromPointer(e) {
    const r = wheel.getBoundingClientRect();
    const radius = r.width / 2 - 8;
    setOffset((e.clientX - (r.left + r.width / 2)) / radius, (e.clientY - (r.top + r.height / 2)) / radius);
  }
  let wheelDrag = false;
  wheel.addEventListener("pointerdown", (e) => { wheelDrag = true; wheel.setPointerCapture(e.pointerId); offsetFromPointer(e); });
  wheel.addEventListener("pointermove", (e) => wheelDrag && offsetFromPointer(e));
  wheel.addEventListener("pointerup", () => (wheelDrag = false));
  wheel.addEventListener("pointercancel", () => (wheelDrag = false));
  wheel.addEventListener("dblclick", () => setOffset(0, 0));
  puck.addEventListener("keydown", (e) => {
    const s = e.shiftKey ? 0.15 : 0.04;
    const moves = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] };
    if (moves[e.key]) { setOffset(state.x + moves[e.key][0], state.y + moves[e.key][1]); e.preventDefault(); }
    if (e.key === "Home") { setOffset(0, 0); e.preventDefault(); }
  });
  master.addEventListener("input", () => { state.l = Number(master.value) / 100; apply(true); });
  document.getElementById("grade-reset").addEventListener("click", () => { state = { ...DEFAULT }; apply(true); grainPick.set(state.grain); setGrain(state.grain); });

  /* ---------- Grano del fondo: se genera una vez como textura de ruido ---------- */
  // 50D: grano fino y suave. 500T: grano más gordo, en grumos de varios tamaños. Noise Reduction: sin grano
  // Cada grano es una mezcla de ruido a varias escalas (como los cristales de plata de distintos tamaños),
  // con los bordes un poco apretados para que sean granos y no manchas, y algo de color en cada canal
  // Escaneos reales de grano (50D y 500T sobre gris neutro), recortados en teselas sin costuras
  // y centrados para que con soft-light no cambien el color medio del fondo
  // Cada píxel de la tesela ocupa un píxel físico de la pantalla, así el grano es igual de fino en cualquier pantalla
  const GRAINS = { "50D": "img/grain-50d.jpg?v=2", "500T": "img/grain-500t.jpg?v=2" };
  const grainSize = () => root.style.setProperty("--grain-size", 768 / (window.devicePixelRatio || 1) + "px");
  grainSize();
  window.addEventListener("resize", grainSize);
  function setGrain(name) {
    root.style.setProperty("--grain-img", GRAINS[name] ? `url(${GRAINS[name]})` : "none");
    root.dataset.grain = GRAINS[name] ? name : "none";
  }
  const grainPick = makeDial(document.getElementById("grain-pick"),
    [{ value: "50D", label: "50D" }, { value: "500T", label: "500T" }, { value: "none", label: "Noise Reduction" }],
    state.grain, "Grano", (v) => { state.grain = v; setGrain(v); apply(true); });
  document.getElementById("grain-pick").querySelector(".seg").setAttribute("aria-labelledby", "grain-label");
  setGrain(state.grain);

  const toggle = document.getElementById("grade-toggle");
  const panel = document.getElementById("grade-panel");
  const setOpen = (open) => { panel.hidden = !open; toggle.setAttribute("aria-expanded", String(open)); };
  toggle.addEventListener("click", () => setOpen(panel.hidden));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { setOpen(false); toggle.focus(); } });
  document.addEventListener("pointerdown", (e) => { if (!panel.hidden && !document.getElementById("grade").contains(e.target)) setOpen(false); });

  apply(false);
})();
