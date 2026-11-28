/* ==================================================================
   PER TELEFONO: l'interfaccia. Si gioca come sull'e-reader: scrivendo
   nella riga di comando, oppure toccando un'azione e poi una parola
   sottolineata (una parola da sola si esamina). COMANDI apre il
   cassetto: SCHEDA, MAPPA, SALVA, INDIZIO, ?, Aa, la rotta, le azioni,
   le cose che hai con te, e si richiude dopo ogni comando.
   La scena sta in alto e non si ferma mai; il testo si scrive sotto. Quello che cambia da una storia all'altra (scene,
   filmati, suoni) sta in AsciiStory.
   ================================================================== */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  var app = $("app"), cv = $("cv"), log = $("log"), cap = $("caption"), roomEl = $("room"), drawer = $("drawer"), drawerBtn = $("drawer-btn"), input = $("cmd-input"), pending = null;
  var R = new Ascii.Renderer(cv), F = new Ascii.Field(), ov = new Ascii.Field(), S = AsciiStory, SC = Ascii.scenes;
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var DIR_LABEL = { nord: "NORD", sud: "SUD", est: "EST", ovest: "OVEST", su: "SU", giu: "GIÙ" };
  var scene = "", sceneSt = {}, sceneAt = 0, overlay = null, film = null, typing = null, over = false;

  function now() { return performance.now() / 1000; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) { e.className = cls; } if (text) { e.appendChild(document.createTextNode(text)); } return e; }

  /* ---------- la scena ---------- */
  /* la scena della stanza: la storia dà un id, oppure [id, stato] */
  function roomScene() { var s = PC.status(), r = S.scene(s.room, s.ch); return typeof r === "string" ? [r, {}] : r; }
  function setScene(r) { sceneSt = r[1] || {}; if (r[0] !== scene && SC[r[0]]) { scene = r[0]; sceneAt = now(); } }
  function plain(str) { return String(str).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[«»]/g, '"').replace(/[^\x20-\x7e]/g, "").toUpperCase(); }
  /* sopra la scena: la mappa, un momento (un'altra scena, per un turno), oppure un reperto,
     cioè la tavoletta dell'e-reader tradotta in caratteri */
  function setOverlay(id, map, capText) {
    var g, lab;
    if (map) { overlay = { at: now(), map: map }; return; }
    if (SC[id]) { overlay = { at: now(), scene: id }; return; }
    try {
      g = Pix.render(id, 0);
      /* della tavoletta si prende il disegno; il cartellino si riscrive a lettere vere */
      ov.clear(); ov.bits({ w: g.w, h: 66, d: g.d }, 2, 12, 81, 40, 0);
      ov.path([[0, 10], [83, 10], [83, 46], [0, 46], [0, 10]], 0.5, 1);
      ov.rect(1, 42, 82, 45, 0.02, 0); ov.line(1, 41.6, 82, 41.6, 0.4, 1, { st: 4 });
      lab = "REPERTO  " + plain(capText || "").split("").join(" ");
      if (lab.length > 78) { lab = "REPERTO  " + plain(capText || ""); }
      ov.text(Math.max(2, 42 - lab.length / 2), 44, lab.substring(0, 80), 0.95, 3);
      overlay = { at: now(), plate: FR ? { w: g.w, h: 66, d: g.d } : null };
    } catch (e) { overlay = null; }
  }
  function scramble(k, t) {
    /* cambio di scena: i caratteri si rimescolano e si ricompongono */
    var i, n = F.lum.length, f = Math.floor(t * 20);
    for (i = 0; i < n; i++) { if (Ascii.hash(i * 1.37) < k) { F.lum[i] = 0.12 + 0.4 * Ascii.hash(i + f * 3.1) * k; F.tint[i] = 0; F.st[i] = 0; F.ch[i] = 33 + Math.floor(Ascii.hash(i * 2.1 + f) * 90); } }
  }
  function paint(id, t, st) { if (SC[id]) { SC[id](F, t, st || {}); } }
  /* Due tele: quella a sagome e quella «film». Una scena che ha la versione film usa quella; le altre restano a sagome. */
  var cvf = $("cvf"), FR = window.Film ? new Film.Renderer(cvf) : null, FF = window.Film ? new Film.Frame() : null, mode = "";
  function isFilm(id) { return !!(FR && Film.scenes[id]); }
  function show(m) { if (m !== mode) { mode = m; cv.style.display = m === "film" ? "none" : "block"; cvf.style.display = m === "film" ? "block" : "none"; } }
  /* trenta fotogrammi al secondo; se il telefono non ce la fa si scende a venti, poi a quindici */
  var lastDraw = 0, cost = 0, step = 1 / 31;
  function frame() {
    var t = now(), i, s, u, c, k, id, st, cam = null, tt = reduce ? 3 : t;
    requestAnimationFrame(frame);
    if (t - lastDraw < (reduce ? 0.5 : step)) { return; }
    lastDraw = t;
    if (film) {
      s = film.def.steps[film.i]; u = t - film.stepAt;
      id = s.scene; st = s.st ? s.st(u, t - film.at) : {}; cam = s.cam ? s.cam(u) : [42, 28, 1]; tt = t;
      k = 1 - (t - film.sceneAt) / 0.6;
      for (i = 0; i < film.def.cues.length; i++) { if (!film.cued[i] && t - film.at >= film.def.cues[i].t) { film.cued[i] = 1; Suono.play(film.def.cues[i].snd); } }
      if (film.typed && !reduce && t - film.typedAt > 2.6 + s.text.length * 0.035 && t - film.stepAt > (s.min || 0)) { nextStep(); }
    } else if (overlay && overlay.map) { id = S.map; st = overlay.map; tt = t; k = 1 - (t - overlay.at) / 0.5; }
    else if (overlay && overlay.scene) { id = overlay.scene; st = {}; k = 1 - (t - overlay.at) / 0.5; }
    else { id = scene; st = sceneSt; k = 1 - (t - sceneAt) / 0.5; }
    if (overlay && overlay.plate && FR && !film) {
      /* un reperto, stile film: la tavoletta sotto una lampada */
      show("film"); Film.plate(FF, overlay.plate, tt); FR.draw(FF, tt, null, Math.max(0, 1 - (t - overlay.at) / 0.4));
    } else if (isFilm(id)) {
      show("film"); Film.render(id, FF, tt, st);
      FR.draw(FF, tt, cam ? [cam[0] / 84, cam[1] / 56, cam[2]] : null, Math.max(0, k));
    } else {
      show("sagome"); F.clear(); F.cam();
      if (cam) { F.cam(cam[0], cam[1], cam[2]); }
      paint(id, tt, st);
      if (k > 0) { scramble(k, t); }
      if (overlay && !overlay.map && !overlay.scene && !film) {
        F.dim(0, 0, 84, 56, 0.35);
        k = Math.min(1, (t - overlay.at) / 0.35);
        for (i = 10 * 84; i < 47 * 84; i++) { if (Ascii.hash(i * 0.77) < k) { F.lum[i] = ov.lum[i]; F.tint[i] = ov.tint[i]; F.st[i] = ov.st[i]; F.ch[i] = ov.ch[i]; } }
      }
      R.draw(F, t);
    }
    cost = cost * 0.9 + (now() - t) * 0.1;
    step = cost > 0.045 ? 1 / 15.5 : (cost > 0.026 ? 1 / 20.5 : 1 / 31);
  }
  function fit() { var w = Math.min(app.clientWidth, 560); R.resize(w); if (FR) { FR.resize(w); } }
  window.addEventListener("resize", fit);

  /* ---------- il testo che si scrive ---------- */
  function addText(parent, s) {
    var lines = s.split("\n"), i, re = /\[\[([^\]]+)\]\]/g, m, last, parts, k;
    for (i = 0; i < lines.length; i++) {
      if (i) { parent.appendChild(document.createElement("br")); }
      last = 0; re.lastIndex = 0;
      while ((m = re.exec(lines[i]))) {
        if (m.index > last) { parent.appendChild(document.createTextNode(lines[i].substring(last, m.index))); }
        parts = m[1].split("|");
        k = el("span", "kw", parts[0]);
        if (parts[1]) { k.setAttribute("data-run", parts[1]); } else { k.setAttribute("data-kw", parts[0]); }
        parent.appendChild(k);
        last = m.index + m[0].length;
      }
      if (last < lines[i].length) { parent.appendChild(document.createTextNode(lines[i].substring(last))); }
    }
  }
  function finishTyping() {
    if (!typing) { return; }
    var i, T = typing;
    typing = null;
    for (i = 0; i < T.nodes.length; i++) { T.nodes[i].n.nodeValue = T.nodes[i].s; }
    for (i = 0; i < T.hidden.length; i++) { T.hidden[i].style.visibility = ""; }
    clearInterval(T.timer);
    if (T.done) { T.done(); }
  }
  /* scrive un elemento un po' alla volta: i nodi di testo si riempiono in ordine */
  function type(root, done, speed) {
    finishTyping();
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, nodes = [], hidden = [], total = 0, i, kids;
    while ((n = w.nextNode())) { nodes.push({ n: n, s: n.nodeValue }); total += n.nodeValue.length; }
    if (reduce || !total) { if (done) { done(); } return; }
    kids = root.querySelectorAll(".kw, .tag, .end");
    for (i = 0; i < kids.length; i++) { kids[i].style.visibility = "hidden"; hidden.push(kids[i]); }
    for (i = 0; i < nodes.length; i++) { nodes[i].n.nodeValue = ""; }
    typing = { nodes: nodes, hidden: hidden, pos: 0, done: done, timer: null };
    typing.timer = setInterval(function () {
      var T = typing, left, j, q;
      if (!T) { return; }
      T.pos += speed || 5;
      left = T.pos;
      for (j = 0; j < T.nodes.length; j++) {
        q = T.nodes[j];
        if (left <= 0) { break; }
        q.n.nodeValue = q.s.substring(0, left);
        if (q.n.parentNode.style && q.n.parentNode.style.visibility === "hidden") { q.n.parentNode.style.visibility = ""; }
        left -= q.s.length;
      }
      if (T.pos % 3 === 0) { Suono.play("tasto"); }
      if (T.pos >= total) { finishTyping(); }
    }, 24);
  }

  /* ---------- i filmati ---------- */
  function playFilm(def, done) {
    finishTyping(); setDrawer(false);
    film = { def: def, i: -1, at: now(), stepAt: now(), sceneAt: now(), cued: [], done: done, typed: false };
    app.className = "app film t" + prefs.size;
    if (def.loop) { Suono.loop(def.loop, true); }
    nextStep();
  }
  function nextStep() {
    var s, prev = film.i >= 0 ? film.def.steps[film.i].scene : null;
    film.i++;
    if (film.i >= film.def.steps.length) { endFilm(); return; }
    s = film.def.steps[film.i];
    film.stepAt = now(); film.typed = false;
    if (s.scene !== prev) { film.sceneAt = now(); }
    if (s.snd) { Suono.play(s.snd); }
    while (cap.firstChild) { cap.removeChild(cap.firstChild); }
    cap.appendChild(el("p", "", s.text));
    cap.appendChild(el("span", "more", film.i < film.def.steps.length - 1 ? "tocca per continuare" : "tocca"));
    type(cap.firstChild, function () { if (film) { film.typed = true; film.typedAt = now(); } }, 3);
    if (reduce) { film.typed = true; film.typedAt = now(); }
  }
  function endFilm() {
    var d = film.done;
    if (film.def.loop) { Suono.loop(film.def.loop, false); }
    film.done = null; finishTyping(); film = null; sceneAt = now();
    app.className = "app t" + prefs.size;
    while (cap.firstChild) { cap.removeChild(cap.firstChild); }
    if (d) { d(); }
  }
  $("stage").addEventListener("click", function () {
    Suono.init();
    if (film) { if (typing) { finishTyping(); } else { nextStep(); } return; }
    if (overlay) { overlay = null; }
  });
  $("skip").addEventListener("click", function (ev) { ev.stopPropagation(); if (film) { endFilm(); } });

  /* ---------- i turni ---------- */
  function renderBlocks(blocks, cmd) {
    var box = el("div", "turn"), i, j, q, b, e, dl, ul, L, shown = false, home = roomScene();
    overlay = null;
    if (cmd) { box.appendChild(el("p", "echo", "> " + cmd)); }
    for (i = 0; i < blocks.length; i++) {
      b = blocks[i];
      if (b.t === "p" || b.t === "note") { e = el("p", b.t === "note" ? "note" : ""); addText(e, b.s); box.appendChild(e); }
      else if (b.t === "room") { roomEl.textContent = b.s; }
      else if (b.t === "chapter") { e = el("div", "chapter"); e.appendChild(el("span", "", b.n)); e.appendChild(el("h2", "", b.s)); box.appendChild(e); }
      else if (b.t === "end") { box.appendChild(el("p", "end", b.s)); }
      else if (b.t === "img") {
        if (b.id === home[0] || shown) { continue; }
        if (SC[b.id]) { setOverlay(b.id); shown = true; box.appendChild(el("p", "tag", b.cap)); }
        else if (/^o_/.test(b.id)) { setOverlay(b.id, null, b.cap); shown = true; box.appendChild(el("p", "tag", "Reperto · " + b.cap)); }
      }
      else if (b.t === "map") { setOverlay(null, b); shown = true; box.appendChild(el("p", "tag", b.cap)); }
      else if (b.t === "code") { box.appendChild(el("p", "code", b.s)); }
      else if (b.t === "sheet") {
        box.appendChild(el("p", "tag", b.name + " · " + b.cap));
        dl = el("dl", "rows"); for (j = 0; j < b.rows.length; j++) { dl.appendChild(el("dt", "", b.rows[j][0])); dl.appendChild(el("dd", "", b.rows[j][1])); } box.appendChild(dl);
        for (j = 0; j < b.lists.length; j++) {
          L = b.lists[j]; if (!L[1].length) { continue; }
          box.appendChild(el("p", "tag", L[0]));
          if (L[2]) { dl = el("dl", "rows"); for (q = 0; q < L[1].length; q++) { dl.appendChild(el("dt", "", L[1][q][0])); dl.appendChild(el("dd", "", L[1][q][1])); } box.appendChild(dl); }
          else { ul = el("ul", ""); for (q = 0; q < L[1].length; q++) { ul.appendChild(el("li", "", L[1][q])); } box.appendChild(ul); }
        }
      }
    }
    setScene(home);
    var old = log.querySelectorAll(".turn"); for (i = 0; i < old.length; i++) { old[i].className = "turn old"; }
    while (log.children.length > 12) { log.removeChild(log.firstChild); }
    log.appendChild(box);
    log.scrollTop = Math.max(0, box.offsetTop - log.offsetTop - 4);
    type(box, null, 6);
    renderBar();
  }
  function renderBar() {
    var ex = PC.exits(), inv = PC.inventory(), dir = $("dirs"), bag = $("bag"), i, b, st = PC.status();
    while (dir.firstChild) { dir.removeChild(dir.firstChild); }
    for (i = 0; i < ex.length; i++) { b = el("button", "chip dir", DIR_LABEL[ex[i]]); b.setAttribute("data-cmd", ex[i]); dir.appendChild(b); }
    b = el("button", "chip", "GUARDA"); b.setAttribute("data-cmd", "guarda"); dir.appendChild(b);
    while (bag.firstChild) { bag.removeChild(bag.firstChild); }
    for (i = 0; i < inv.length; i++) { b = el("button", "chip item", inv[i].label); b.setAttribute("data-kw", inv[i].word); bag.appendChild(b); }
    Suono.amb(S.ambience(st.room, st.ch), S.random(st.room, st.ch));
    if (S.music) { Suono.music(S.music(st.room, st.ch, st.end)); }
  }

  /* dove la storia, in questo stile, si ferma prima della fine: la prova si chiude */
  function endTrial() { over = true; setDrawer(false); $("end").className = "veil full"; }
  /* la prima tavola del turno che ha un suo filmato */
  function findFilm(blocks) {
    var i, f;
    for (i = 0; i < blocks.length - 1; i++) {
      if (blocks[i].t === "img" && S.films[blocks[i].id] && blocks[i + 1].t === "p") { f = S.films[blocks[i].id](blocks, i); f.at = i; return f; }
    }
    return null;
  }
  function run(cmd) {
    var blocks, i, j, f, rest;
    if (over || film) { return; }
    Suono.init(); Suono.play("tocco");
    finishTyping(); setPending(null); setDrawer(false);
    blocks = PC.exec(cmd);
    if (!blocks.length) { return; }
    if (blocks[0].t === "restart") { begin(true); return; }
    if (blocks[0].t === "home") { window.location.href = "index.html"; return; }
    if (blocks[0].t === "prologue") { playFilm(S.prologo(prologueTexts()), function () { renderBlocks(PC.look(), null); }); return; }
    f = findFilm(blocks);
    if (S.trial && PC.status().ch > S.trial) {
      if (f) { playFilm(f.def, endTrial); } else { endTrial(); }
      return;
    }
    for (i = 0; i < blocks.length; i++) { for (j = 0; j < S.cues.length; j++) { if (blocks[i].s && S.cues[j][0].test(blocks[i].s)) { Suono.play(S.cues[j][1]); } } }
    if (f) {
      rest = blocks.slice(0, f.at).concat(f.after ? [{ t: "note", s: f.after }] : []).concat(blocks.slice(f.at + f.take));
      playFilm(f.def, function () { renderBlocks(rest, cmd); });
      return;
    }
    renderBlocks(blocks, cmd);
  }

  /* ---------- i comandi: la riga, il cassetto, le azioni ---------- */
  function setDrawer(open) {
    drawer.className = open ? "drawer" : "drawer off";
    if (open) { if (app.className.indexOf(" open") < 0) { app.className += " open"; } } else { app.className = app.className.replace(/ open/g, ""); }
    fit();
    drawerBtn.textContent = open ? "CHIUDI" : "COMANDI";
    drawerBtn.className = open ? "chip on" : "chip";
    drawerBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (!open) {
      $("prefs").className = "prefs off"; $("prefs-btn").className = "chip"; disarm();
      /* il testo era nascosto dal cassetto: si torna all'ultimo turno */
      if (log.lastChild) { log.scrollTop = Math.max(0, log.lastChild.offsetTop - log.offsetTop - 4); }
    }
  }
  /* un'azione toccata aspetta la parola: la riga di comando la mostra */
  function setPending(verb) {
    var bs = $("verbs").getElementsByTagName("button"), i;
    pending = verb;
    for (i = 0; i < bs.length; i++) { bs[i].className = bs[i].getAttribute("data-verb") === verb ? "chip on" : "chip"; }
    input.value = verb ? verb + " " : "";
    input.placeholder = verb ? "tocca una parola sottolineata" : "scrivi un comando";
  }
  function tapWord(w) {
    if (PC.isDir(w)) { run(w); }
    else if (pending) { run(pending + " " + w); }
    else { run("esamina " + w); }
  }
  drawerBtn.addEventListener("click", function (ev) { ev.stopPropagation(); Suono.init(); setDrawer(drawer.className.indexOf("off") >= 0); });
  $("cmd-form").addEventListener("submit", function (ev) {
    var c = input.value.replace(/^\s+|\s+$/g, "");
    ev.preventDefault();
    if (c) { run(c); }
    input.value = "";
  });
  app.addEventListener("click", function (ev) {
    var t = ev.target, cmd, kw, verb;
    if (!t || !t.getAttribute) { return; }
    cmd = t.getAttribute("data-run") || t.getAttribute("data-cmd"); kw = t.getAttribute("data-kw"); verb = t.getAttribute("data-verb");
    if (cmd) { run(cmd); }
    else if (kw) { finishTyping(); tapWord(kw); }
    else if (verb) {
      /* scelta l'azione, il cassetto si chiude: la riga mostra «usa …» e si tocca la parola nel testo */
      Suono.init(); Suono.play("tocco"); setPending(pending === verb ? null : verb); setDrawer(false);
    }
    else if (t.id === "log" || (t.parentNode && t.parentNode.className && String(t.parentNode.className).indexOf("turn") === 0)) { finishTyping(); }
  });

  /* ---------- Aa: suono, testo, ricomincia, storie ---------- */
  var prefs = { size: 1 };
  try { var pp = JSON.parse(localStorage.getItem("ascii.prefs") || "null"); if (pp && (pp.size === 2 || pp.size === 3)) { prefs.size = pp.size; } } catch (e) { /* predefinite */ }
  function syncPrefs() {
    var i;
    app.className = (film ? "app film" : "app") + " t" + prefs.size + (drawer.className === "drawer" ? " open" : "");
    for (i = 1; i <= 3; i++) { $("size-" + i).setAttribute("aria-pressed", prefs.size === i ? "true" : "false"); }
    $("snd-on").setAttribute("aria-pressed", Suono.isOn() ? "true" : "false"); $("snd-off").setAttribute("aria-pressed", Suono.isOn() ? "false" : "true");
    $("mus-on").setAttribute("aria-pressed", Suono.isMusicOn() ? "true" : "false"); $("mus-off").setAttribute("aria-pressed", Suono.isMusicOn() ? "false" : "true");
  }
  function setSize(n) { prefs.size = n; try { localStorage.setItem("ascii.prefs", JSON.stringify(prefs)); } catch (e) { /* non indispensabile */ } syncPrefs(); }
  $("prefs-btn").addEventListener("click", function (ev) {
    var box = $("prefs"), open = box.className.indexOf("off") >= 0;
    ev.stopPropagation(); disarm();
    box.className = open ? "prefs" : "prefs off"; this.className = open ? "chip on" : "chip"; this.setAttribute("aria-expanded", open ? "true" : "false");
    syncPrefs();
  });
  $("snd-on").addEventListener("click", function (ev) { ev.stopPropagation(); Suono.init(); Suono.setOn(true); syncPrefs(); });
  $("snd-off").addEventListener("click", function (ev) { ev.stopPropagation(); Suono.setOn(false); syncPrefs(); });
  $("mus-on").addEventListener("click", function (ev) { ev.stopPropagation(); Suono.init(); Suono.setMusic(true); syncPrefs(); });
  $("mus-off").addEventListener("click", function (ev) { ev.stopPropagation(); Suono.setMusic(false); syncPrefs(); });
  $("size-1").addEventListener("click", function (ev) { ev.stopPropagation(); setSize(1); });
  $("size-2").addEventListener("click", function (ev) { ev.stopPropagation(); setSize(2); });
  $("size-3").addEventListener("click", function (ev) { ev.stopPropagation(); setSize(3); });
  /* ricominciare: due tocchi, perché si perde la partita */
  var ARM = [["m-cap", "Capitolo", "ricomincia capitolo"], ["m-capo", "Da capo", "ricomincia"]];
  function disarm() { for (var i = 0; i < ARM.length; i++) { var b = $(ARM[i][0]); b.removeAttribute("data-armed"); b.textContent = ARM[i][1]; b.className = "chip"; } }
  ARM.forEach(function (a) {
    $(a[0]).addEventListener("click", function (ev) {
      ev.stopPropagation();
      if (this.getAttribute("data-armed")) { disarm(); setDrawer(false); run(a[2]); return; }
      disarm(); this.setAttribute("data-armed", "1"); this.textContent = "Sicuro? Tocca ancora"; this.className = "chip on";
    });
  });
  $("end-again").addEventListener("click", function () { $("end").className = "veil full off"; begin(true); });

  /* ---------- si comincia ---------- */
  function prologueTexts() {
    var pages = PC.prologue(), out = [], i, j;
    for (i = 0; i < pages.length; i++) { for (j = 0; j < pages[i].length; j++) { if (pages[i][j].t === "prosa") { out.push(pages[i][j].s); } } }
    return out;
  }
  function begin(forceNew) {
    var st = PC.start(forceNew);
    over = false; overlay = null;
    while (log.firstChild) { log.removeChild(log.firstChild); }
    if (S.trial && PC.status().ch > S.trial) { st = PC.start(true); }
    setScene(roomScene());
    if (st.resumed) { renderBlocks(st.blocks, null); return; }
    roomEl.textContent = "";
    Suono.amb(S.ambience(PC.status().room, 1), []);
    playFilm(S.prologo(prologueTexts()), function () { renderBlocks(st.blocks.filter(function (b) { return b.t !== "note"; }).concat([{ t: "note", s: "Scrivi un comando, oppure tocca un'azione e poi una parola sottolineata. COMANDI apre il cassetto; in Aa ci sono suoni e musica." }]), null); });
  }
  var fromNew = window.location.hash === "#nuova";
  if (fromNew) { try { window.location.hash = ""; } catch (e) { /* resta */ } }
  /* dietro il titolo: la scena dove la partita è rimasta, o la prima */
  try { PC.start(false); setScene(roomScene()); } catch (e) { scene = ""; }
  syncPrefs();
  fit();
  requestAnimationFrame(frame);
  $("start-btn").addEventListener("click", function () {
    Suono.init();
    $("title").className = "veil off";
    fit(); begin(fromNew);
  });
  if (document.fonts && document.fonts.ready && document.fonts.ready.then) { document.fonts.ready.then(function () { R.build(); if (FR) { FR.build(); } }); }
  /* per le prove automatiche */
  window.__prova = { run: run, film: function () { return film; }, next: function () { if (film) { finishTyping(); if (film) { nextStep(); } } }, skip: function () { if (film) { endFilm(); } } };
})();
