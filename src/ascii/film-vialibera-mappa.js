/* ==================================================================
   VIA LIBERA, STILE «FILM»: la mappa di Porto Scuro.
   Una carta nautica di notte, come le scene: il mare scuro che si
   muove a righe, la terra con le curve di livello, la costa che prende
   la luce, i sentieri in ambra, il luogo dove sei acceso e il faro che
   lampeggia ogni cinque secondi, sulla carta come nel golfo.
   I nomi sono lettere grandi, disegnate con il carattere a pixel delle
   tavole (Pix.Gfx), una cella per punto: le lettere vere, a questa
   griglia, sarebbero troppo piccole per leggersi.
   st = { visited: {stanza: 1…}, room: "stanza", cala: 0|1 }.
   Nel gioco la scena è tagliata in alto e in basso di circa 6 righe:
   tutto quello che conta sta tra la riga 8 e la 81. In alto a sinistra la pagina scrive il nome del luogo: lì niente.
   ================================================================== */
(function () {
  "use strict";
  var COLS = Film.COLS, ROWS = Film.ROWS, N = COLS * ROWS, noise = Film.noise, fbm = Film.fbm, ss = Film.ss, h2 = Film.h2;
  /* la costa, in celle: la terra è dentro (in alto a sinistra, e il promontorio verso il faro); il mare è il resto */
  var COAST = [[0, 0], [132, 0], [132, 5], [124, 7], [119, 12], [118, 21], [110, 25], [101, 30], [99, 39], [95, 47], [101, 52], [100, 61], [93, 68], [66, 69], [65, 83], [48, 83], [47, 69], [28, 71], [12, 69], [0, 70]];
  /* i luoghi: centro della casella, e dove va il nome (x, y dell'angolo in alto a sinistra) */
  var PLACE = {
    faro: [111, 14, 104, 19, "FARO"], casa: [84, 30, 89, 28, "CASA"], strada: [62, 37, 24, 35, "SENTIERO"], cala: [97, 46, 102, 44, "CALA"],
    caserma: [26, 56, 13, 60, "POLIZIA"], piazza: [56, 56, 44, 60, "PIAZZA"], locanda: [86, 56, 72, 60, "LOCANDA"], molo: [56, 76, 62, 74, "MOLO"]
  };
  var LINK = [["molo", "piazza"], ["piazza", "locanda"], ["piazza", "caserma"], ["piazza", "strada"], ["strada", "casa"], ["strada", "faro"], ["strada", "cala"]];
  var ALIAS = { camera: "locanda", lanterna: "faro" };
  var NONE = 0, PATH = 1, BOX = 2, SEEN = 3, VIS = 4, HERE = 5, PLATE = 6, INK = 7, TITLE = 8, SUB = 9;

  function inside(x, y) {
    var c = false, i, j, a, b;
    for (i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
      a = COAST[i]; b = COAST[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) { c = !c; }
    }
    return c;
  }
  /* la terra e la costa non cambiano mai: si calcolano una volta */
  var LAND = null, SHORE = null, HEIGHT = null;
  function base() {
    var i, j, n, k;
    if (LAND) { return; }
    LAND = new Uint8Array(N); SHORE = new Float32Array(N); HEIGHT = new Float32Array(N);
    for (j = 0; j < ROWS; j++) { for (i = 0; i < COLS; i++) { LAND[j * COLS + i] = inside(i + 0.5, j + 0.5) ? 1 : 0; } }
    for (j = 0; j < ROWS; j++) {
      for (i = 0; i < COLS; i++) {
        n = j * COLS + i;
        /* quanto è vicina la costa: 1 sulla riga di costa, poi scende per tre celle (in mare fa la risacca, in terra la spiaggia) */
        for (k = 1; k <= 3; k++) {
          if ((i >= k && LAND[n - k] !== LAND[n]) || (i < COLS - k && LAND[n + k] !== LAND[n]) || (j >= k && LAND[n - k * COLS] !== LAND[n]) || (j < ROWS - k && LAND[n + k * COLS] !== LAND[n])) { SHORE[n] = 1 - (k - 1) / 3; break; }
        }
        /* l'altezza della terra: sale verso l'interno, con le colline */
        HEIGHT[n] = LAND[n] ? fbm(i * 0.05, j * 0.07) * 6 + (70 - j) * 0.03 : 0;
      }
    }
  }
  /* che cosa si vede, secondo dove sei stata: un livello per cella, ricalcolato solo quando cambia lo stato */
  var cache = {};
  function layer(st) {
    var vis = {}, seen = {}, here, id, i, sig, L, g, a, b, p, n, steps, k, x, y, w, name, cx, cy;
    st = st || {};
    for (id in (st.visited || {})) { if (st.visited.hasOwnProperty(id) && st.visited[id]) { vis[ALIAS[id] || id] = 1; } }
    here = ALIAS[st.room] || st.room;
    if (PLACE[here]) { vis[here] = 1; }
    for (id in vis) { if (vis.hasOwnProperty(id)) { seen[id] = 1; } }
    for (i = 0; i < LINK.length; i++) {
      if (LINK[i][1] === "cala" && !st.cala) { continue; }
      if (vis[LINK[i][0]]) { seen[LINK[i][1]] = 1; }
      if (vis[LINK[i][1]]) { seen[LINK[i][0]] = 1; }
    }
    if (!st.cala) { delete seen.cala; delete vis.cala; }
    sig = Object.keys(seen).sort().join(",") + "|" + Object.keys(vis).sort().join(",") + "|" + here;
    if (cache[sig]) { return cache[sig]; }
    L = new Uint8Array(N);
    function put(x, y, v) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < COLS && y < ROWS && L[y * COLS + x] < v) { L[y * COLS + x] = v; } }
    /* i sentieri, a tratti */
    for (i = 0; i < LINK.length; i++) {
      a = PLACE[LINK[i][0]]; b = PLACE[LINK[i][1]];
      if (!(seen[LINK[i][0]] && seen[LINK[i][1]] && (vis[LINK[i][0]] || vis[LINK[i][1]]))) { continue; }
      steps = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) * 2;
      for (k = 0; k <= steps; k++) { if (Math.floor(k / 3) % 3 !== 2) { put(a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps, PATH); } }
    }
    /* le caselle dei luoghi */
    for (id in PLACE) {
      if (!PLACE.hasOwnProperty(id) || !seen[id]) { continue; }
      p = PLACE[id];
      for (y = -2; y <= 2; y++) { for (x = -3; x <= 3; x++) { put(p[0] + x, p[1] + y, Math.abs(x) === 3 || Math.abs(y) === 2 ? BOX : (id === here ? HERE : (vis[id] ? VIS : SEEN))); } }
    }
    /* i nomi: una targhetta scura, e sopra le lettere a pixel */
    if (typeof Pix !== "undefined" && Pix.Gfx) {
      g = new Pix.Gfx(COLS, ROWS);
      for (id in PLACE) {
        if (!PLACE.hasOwnProperty(id) || !seen[id]) { continue; }
        p = PLACE[id]; name = vis[id] ? p[4] : "?"; cx = p[2] + (vis[id] ? 0 : Math.floor((p[4].length * 4 - 4) / 2)); cy = p[3];
        w = name.length * 4 - 1;
        for (y = cy - 1; y <= cy + 5; y++) { for (x = cx - 2; x <= cx + w + 1; x++) { put(x, y, PLATE); } }
        g.text(cx, cy, name, 16, 1);
      }
      for (n = 0; n < N; n++) { if (g.d[n]) { L[n] = INK; } }
      /* il cartiglio */
      /* il cartiglio, in basso a destra sul mare (in alto c'è il nome del luogo, scritto dalla pagina) */
      for (y = 69; y <= 82; y++) { for (x = 80; x <= 129; x++) { put(x, y, PLATE); } }
      g = new Pix.Gfx(COLS, ROWS); g.text(84, 70, "PORTO SCURO", 16, 1);
      for (n = 0; n < N; n++) { if (g.d[n]) { L[n] = TITLE; } }
      g = new Pix.Gfx(COLS, ROWS); g.text(88, 76, "NOV. 1953", 16, 1);
      for (n = 0; n < N; n++) { if (g.d[n]) { L[n] = SUB; } }
    }
    cache[sig] = L;
    return L;
  }

  var INK_C = [1, 0.9, 0.74], TITLE_C = [1, 0.64, 0.28], SUB_C = [0.7, 0.8, 1];
  function mappa(F, t, st) {
    var L = layer(st), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, i, j, x, y, v, r, g, b, h, c, lamp, dx, dy, k, pulse = 0.75 + 0.25 * Math.sin(t * 3.2), fl, fp = PLACE.faro, hp;
    base();
    k = t % 5; fl = k < 0.7 ? Math.sin(k / 0.7 * Math.PI) : 0;
    st = st || {};
    hp = PLACE[ALIAS[st.room] || st.room];
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; i = n % COLS; j = (n - i) / COLS; c = L[n];
      /* la luce di una lampada da tavolo, in alto a sinistra: la carta è più chiara lì e sfuma verso gli angoli */
      dx = (x - 0.3) * Film.ASPECT; dy = y - 0.28; lamp = 0.55 + 0.75 / (1 + (dx * dx + dy * dy) * 7);
      if (LAND[n]) {
        /* la terra: carta, con le curve di livello */
        h = HEIGHT[n]; v = 0.03 + 0.012 * noise(i * 0.5, j * 0.9);
        if (Math.abs(h - Math.round(h)) < 0.09) { v += 0.045; }
        v += SHORE[n] * 0.03;
        r = v * 0.95; g = v * 0.92; b = v * 0.9;
      } else {
        /* il mare: righe che scorrono piano, più fitte vicino a riva */
        v = 0.014 + 0.012 * noise(i * 0.2 + t * 0.15, j * 0.5);
        if ((j + Math.floor(i * 0.02 + t * 0.4)) % 3 === 0) { v += 0.03 * (0.5 + 0.5 * noise(i * 0.12 - t * 0.3, j * 0.7)); }
        v += SHORE[n] * (0.07 + 0.05 * Math.sin(t * 1.4 + i * 0.3 + j * 0.2));
        r = v * 0.5; g = v * 0.72; b = v * 1.15;
      }
      r *= lamp; g *= lamp * 0.95; b *= lamp * 0.85;
      /* il fascio del faro che passa sull'acqua, quando lampeggia */
      if (fl > 0) { dx = (x - fp[0] / COLS) * Film.ASPECT; dy = y - fp[1] / ROWS; v = fl * 0.08 / (1 + (dx * dx + dy * dy) * 40) * (LAND[n] ? 0.6 : 1); r += v; g += v * 0.88; b += v * 0.64; }
      if (c === PATH) { v = 0.42; r = v; g = v * 0.62; b = v * 0.24; }
      else if (c === BOX) { v = 0.5; r = v * 0.85; g = v * 0.92; b = v; }
      else if (c === SEEN) { v = 0.02; r = v; g = v; b = v * 1.2; }
      else if (c === VIS) { v = 0.28; r = v; g = v * 0.84; b = v * 0.62; }
      else if (c === HERE) { v = 1.3 * pulse; r = v; g = v * 0.62; b = v * 0.24; }
      else if (c === PLATE) { r *= 0.15; g *= 0.15; b *= 0.15; }
      else if (c >= INK) {
        /* le lettere: un carattere pieno per punto, scritto direttamente, così i contorni non le rosicchiano */
        r *= 0.15; g *= 0.15; b *= 0.15;
        F.T.push([i, j, "@", c === TITLE ? TITLE_C : (c === SUB ? SUB_C : INK_C), c === SUB ? 0.6 : 1]);
      }
      R[n] = r; G[n] = g; B[n] = b;
    }
    /* il faro sulla carta: un punto che lampeggia, con il suo alone */
    F.glow(fp[0] / COLS, fp[1] / ROWS, Film.WARM, 0.05 + 1.4 * fl, 0.0004);
    /* il luogo dove sei: un alone d'ambra che respira */
    if (hp) { F.glow(hp[0] / COLS, hp[1] / ROWS, Film.AMB, 0.35 * pulse, 0.0012); }
  }

  Film.add({ mappaVL: mappa });
})();
