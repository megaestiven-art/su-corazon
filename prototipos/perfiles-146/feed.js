/* =============================================================================
 * feed.js — Feed de perfiles destacados, «Agregar», lista de espera y
 *           Mitad de corazón (corazón completo / corazón roto)
 * -----------------------------------------------------------------------------
 * RENDIMIENTO EN MÓVIL
 * · Se pintan tarjetas por lotes de 12 (PAGE). Un «centinela» al final de la
 *   lista (IntersectionObserver) carga el siguiente lote al acercarse.
 * · Las tarjetas usan `content-visibility: auto` para que el navegador no dibuje
 *   las que no se ven. Así 146+ perfiles no congelan el teléfono.
 *
 * DATOS LOCALES (prototipo): localStorage «sc_146_v1».
 * CONECTAR BACKEND (web real, Supabase):
 *   · Agregar        → tabla favorites (insert/delete)
 *   · Mitad corazón  → «me gusta» mutuo: like_profile() crea el match en el servidor;
 *                      el resultado NUNCA lo decide el navegador.
 *   · Crear perfil   → solo un usuario registrado crea SU perfil (profiles);
 *                      no se pueden inyectar perfiles ajenos desde el cliente.
 * ========================================================================== */
(function () {
  "use strict";
  const P = window.Profiles146;
  const KEY = "sc_146_v1";
  const PAGE = 12;
  const MATCH_THRESHOLD = 55;            // afinidad mínima simulada para completar el corazón
  const RETRY_MS = 24 * 60 * 60 * 1000;  // tras un corazón roto, no se repite en 24 h

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- Estado ----------
  const base = P.generate();
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const S = {
    added: saved.added || [],          // ids agregados a «Mis conexiones»
    attempts: saved.attempts || {},    // id → { result: "complete"|"broken", at }
    custom: saved.custom || [],        // perfiles creados en el momento
    filter: { mode: "all", online: false, near: false, maxKm: 30, q: "" },
    tab: "feed", shown: 0, list: [],
  };
  const save = () => localStorage.setItem(KEY, JSON.stringify({ added: S.added, attempts: S.attempts, custom: S.custom }));
  const all = () => [...S.custom, ...base];
  const byId = (id) => all().find((p) => p.id === id);

  // ---------- Fotos: imagen real si existe; si falla o no hay, ilustración ----------
  function photoHTML(p, i = 0, cls = "") {
    const ph = p.photos[i];
    const svg = P.photoSVG(p, ph.kind);
    if (!ph.src) return `<div class="ph ${cls}">${svg}</div>`;
    // si la foto no carga, se sustituye por la ilustración de la misma identidad
    return `<div class="ph ${cls}"><img src="${esc(ph.src)}" alt="${esc(p.name)}: ${esc(ph.label)}" loading="lazy" decoding="async"
      onerror="this.replaceWith(Object.assign(document.createElement('div'),{innerHTML:window.Profiles146.photoSVG(window.__sc146.byId('${p.id}'),'${ph.kind}')}).firstChild)"></div>`;
  }

  const halfIcon = `<svg viewBox="0 0 50 46" aria-hidden="true"><path d="M25 44C10 33 1 24 1 13 1 6 7 1 14 1c5 0 8.5 2.5 11 6.5V44Z" fill="#e3001b"/></svg>`;

  function cooldownLeft(id) {
    const a = S.attempts[id];
    if (!a || a.result !== "broken") return 0;
    return Math.max(0, a.at + RETRY_MS - Date.now());
  }
  const fmtLeft = (ms) => { const h = Math.ceil(ms / 3600000); return h > 1 ? `${h} h` : "menos de 1 h"; };

  // ---------- Filtros ----------
  function filtered() {
    const f = S.filter, q = f.q.trim().toLowerCase();
    let list = all();
    if (S.tab === "added") list = list.filter((p) => S.added.includes(p.id));
    if (S.tab === "complete") list = list.filter((p) => S.attempts[p.id]?.result === "complete");
    if (f.mode !== "all") list = list.filter((p) => p.mode === f.mode);
    if (f.online) list = list.filter((p) => p.online);
    if (f.near) list = list.filter((p) => p.distanceKm <= f.maxKm);
    if (q) list = list.filter((p) => (p.name + " " + p.city).toLowerCase().includes(q));
    return list;
  }

  // ---------- Tarjeta ----------
  function card(p) {
    const added = S.added.includes(p.id);
    const att = S.attempts[p.id];
    const cd = cooldownLeft(p.id);
    const halfLabel = att?.result === "complete" ? `<span class="half-mini done">❤️ Corazón completo</span>`
      : cd ? `<span class="half-mini broken">💔 Reintenta en ${fmtLeft(cd)}</span>`
      : `<span class="half-mini">${halfIcon} Sigue esperando tu mitad de corazón</span>`;
    return `<article class="pcard" data-id="${p.id}">
      <button class="pphoto" data-act="open" aria-label="Ver fotos de ${esc(p.name)}">${photoHTML(p, 0)}
        ${p.online ? `<span class="online"><i></i>En línea</span>` : ""}
        <span class="demo">${p.isDemo ? "Demostración" : "Creado ahora"}</span>
        <span class="mode m-${p.mode}">${esc(p.modeLabel)}</span>
      </button>
      <div class="pbody">
        <h3>${esc(p.name)}, ${p.age}</h3>
        <p class="meta">${esc(p.city)} · a ${p.distanceKm} km</p>
        <p class="tags"><span>${esc(p.sign)}</span><span>${esc(p.kids)}</span></p>
        ${halfLabel}
        <div class="acts">
          <button class="btn ${added ? "on" : "ghost"}" data-act="add" aria-pressed="${added}">${added ? "✓ Agregado" : "＋ Agregar"}</button>
          <button class="btn primary" data-act="half" ${att?.result === "complete" || cd ? "disabled" : ""}>Completar mitad</button>
        </div>
      </div>
    </article>`;
  }

  // ---------- Render por lotes ----------
  const grid = () => $("#grid");
  function render(reset = true) {
    if (reset) { S.list = filtered(); S.shown = 0; grid().innerHTML = ""; }
    const next = S.list.slice(S.shown, S.shown + PAGE);
    grid().insertAdjacentHTML("beforeend", next.map(card).join(""));
    S.shown += next.length;
    $("#empty").hidden = S.list.length > 0;
    $("#sentinel").hidden = S.shown >= S.list.length;
    $("#count").textContent = `${all().length}${all().length > P.TOTAL ? "+" : ""}`;
    $("#shownInfo").textContent = `Mostrando ${S.shown} de ${S.list.length}`;
    $("#addedN").textContent = S.added.length;
    $("#completeN").textContent = Object.values(S.attempts).filter((a) => a.result === "complete").length;
  }
  function rerenderCard(id) {
    const el = grid().querySelector(`[data-id="${id}"]`);
    if (el) el.outerHTML = card(byId(id));
    $("#addedN").textContent = S.added.length;
    $("#completeN").textContent = Object.values(S.attempts).filter((a) => a.result === "complete").length;
  }
  const io = new IntersectionObserver((e) => { if (e[0].isIntersecting && S.shown < S.list.length) render(false); }, { rootMargin: "600px" });

  // ---------- Acciones ----------
  function toggleAdd(id) {
    // CONECTAR BACKEND: supabase.from("favorites").insert({ target_id: id }) / .delete()
    S.added = S.added.includes(id) ? S.added.filter((x) => x !== id) : [...S.added, id];
    save();
    if (S.tab === "added") render(); else rerenderCard(id);
    toast(S.added.includes(id) ? "Agregado a tus conexiones" : "Quitado de tus conexiones");
  }

  function openPhotos(id) {
    const p = byId(id); let i = 0;
    const dlg = $("#photoDlg");
    const draw = () => {
      dlg.querySelector(".big").innerHTML = photoHTML(p, i, "full");
      dlg.querySelector(".thumbs").innerHTML = p.photos.map((ph, k) => `<button class="${k === i ? "on" : ""}" data-k="${k}" aria-label="${esc(ph.label)}">${photoHTML(p, k)}<span>${esc(ph.label)}</span></button>`).join("");
    };
    dlg.querySelector(".title").textContent = `${p.name}, ${p.age}`;
    dlg.querySelector(".bio").textContent = p.bio;
    dlg.querySelector(".info").textContent = `${p.city} · a ${p.distanceKm} km · ${p.modeLabel} · ${p.sign} · ${p.kids}`;
    dlg.querySelector(".thumbs").onclick = (e) => { const b = e.target.closest("[data-k]"); if (b) { i = +b.dataset.k; draw(); } };
    draw(); dlg.showModal();
  }

  /** Mitad de corazón: une las dos mitades y muestra corazón completo o roto. */
  function tryHalf(id) {
    const p = byId(id);
    const cd = cooldownLeft(id);
    if (cd) return toast(`Ya lo intentaste. Podrás volver a intentarlo en ${fmtLeft(cd)}.`);
    const dlg = $("#heartDlg"), stage = dlg.querySelector(".heart-stage"), res = dlg.querySelector(".heart-result");
    dlg.querySelector(".who").innerHTML = `${photoHTML(p, 0, "face")}<div><b>${esc(p.name)}, ${p.age}</b><small>${esc(p.city)}</small></div>`;
    stage.className = "heart-stage has-partner"; res.className = "heart-result"; res.innerHTML = `<p class="muted">Uniendo vuestras mitades…</p>`;
    dlg.querySelector(".close").hidden = true;
    dlg.showModal();

    // CONECTAR BACKEND: const { data } = await supabase.rpc("like_profile", { target: id });
    //   data.match === true  → corazón completo;  false → corazón roto.
    const ok = p.affinity >= MATCH_THRESHOLD;
    requestAnimationFrame(() => stage.classList.add("is-joining"));
    setTimeout(() => {
      stage.classList.remove("is-joining");
      stage.classList.add(ok ? "is-complete" : "is-broken");
      S.attempts[id] = { result: ok ? "complete" : "broken", at: Date.now() };
      if (ok && !S.added.includes(id)) S.added.push(id);
      save();
      res.className = "heart-result " + (ok ? "ok" : "no");
      res.innerHTML = ok
        ? `<p class="big">¡Corazón completo!</p><p>${esc(p.name)} era tu otra mitad. La hemos añadido a tus conexiones.</p>`
        : `<p class="big">💔 Que no… No hubo conexión esta vez</p><p>No pasa nada: podrás volver a intentarlo con ${esc(p.name)} dentro de 24 h.</p>`;
      dlg.querySelector(".close").hidden = false;
      rerenderCard(id);
    }, 1300);
  }

  // ---------- Crear perfil en el momento (se inyecta arriba del feed) ----------
  function createProfile(fd) {
    const name = String(fd.get("name") || "").trim();
    const age = Number(fd.get("age"));
    const bio = String(fd.get("bio") || "").trim().slice(0, 500);
    if (name.length < 2 || name.length > 30) return "El nombre debe tener entre 2 y 30 caracteres";
    if (!(age >= 18 && age <= 99)) return "Solo mayores de 18 años";
    const city = P.CITIES.find((c) => c[0] === fd.get("city")) || P.CITIES[0];
    const seed = Date.now() % 1e9;
    const r = P.rng(seed);
    const p = P.makeProfile(0, r, {
      id: "n" + seed.toString(36), name, age, city: city[0], lat: city[1], lon: city[2],
      mode: fd.get("mode"), modeLabel: P.MODE_LABEL[fd.get("mode")], online: fd.get("online") === "on",
      sign: fd.get("sign"), kids: fd.get("kids"), bio: bio || `Hola, soy ${name}. Acabo de llegar a Su Corazón.`,
      distanceKm: 1 + Math.floor(r() * 20), isDemo: false, createdAt: Date.now(),
    });
    p.photos = p.photos.map((ph) => ({ ...ph, src: null }));
    // CONECTAR BACKEND: en la web real esto es el alta del propio usuario (tabla profiles),
    // nunca la creación de perfiles de otras personas.
    S.custom.unshift(p); save();
    return null;
  }

  // ---------- Avisos ----------
  let tt;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), 2600); }

  // ---------- Eventos ----------
  function init() {
    window.__sc146 = { byId };
    // selects del formulario
    const f = $("#newForm");
    f.city.innerHTML = P.CITIES.map((c) => `<option>${c[0]}</option>`).join("");
    f.sign.innerHTML = P.SIGNS.map((s) => `<option>${s}</option>`).join("");
    f.kids.innerHTML = P.KIDS.map((s) => `<option>${s}</option>`).join("");
    f.bio.oninput = () => ($("#bioN").textContent = `${f.bio.value.length}/500`);

    grid().addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const id = b.closest("[data-id]").dataset.id;
      ({ add: toggleAdd, open: openPhotos, half: tryHalf })[b.dataset.act](id);
    });
    document.querySelectorAll("[data-mode]").forEach((b) => b.onclick = () => {
      S.filter.mode = b.dataset.mode;
      document.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-selected", x === b));
      render();
    });
    document.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => {
      S.tab = b.dataset.tab;
      document.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", x === b));
      render();
    });
    $("#online").onchange = (e) => { S.filter.online = e.target.checked; render(); };
    $("#near").onchange = (e) => { S.filter.near = e.target.checked; $("#km").disabled = !e.target.checked; render(); };
    $("#km").oninput = (e) => { S.filter.maxKm = +e.target.value; $("#kmV").textContent = e.target.value; if (S.filter.near) render(); };
    let qt; $("#q").oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { S.filter.q = e.target.value; render(); }, 200); };

    $("#newBtn").onclick = () => { $("#newErr").hidden = true; $("#newDlg").showModal(); };
    f.onsubmit = (e) => {
      e.preventDefault();
      if (e.submitter?.value === "cancel") return $("#newDlg").close();
      const err = createProfile(new FormData(f));
      if (err) { $("#newErr").textContent = err; $("#newErr").hidden = false; return; }
      $("#newDlg").close(); f.reset(); $("#bioN").textContent = "0/500";
      S.tab = "feed"; S.filter.mode = "all";
      document.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-selected", x.dataset.tab === "feed"));
      document.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-selected", x.dataset.mode === "all"));
      render(); window.scrollTo({ top: $("#grid").offsetTop - 120, behavior: "smooth" });
      toast("Perfil creado y añadido al principio del feed");
    };
    document.querySelectorAll("dialog [data-close]").forEach((b) => b.onclick = () => b.closest("dialog").close());
    $("#reset").onclick = () => { if (confirm("¿Borrar tus conexiones, intentos y perfiles creados en este navegador?")) { localStorage.removeItem(KEY); location.reload(); } };

    io.observe($("#sentinel"));
    render();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
