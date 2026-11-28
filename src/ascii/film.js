/* ==================================================================
   PER TELEFONO, STILE «FILM». Una scena non è più composta con sagome:
   è un'immagine calcolata cella per cella, in luce lineare, come un
   fotogramma (cielo, superfici illuminate, luci che si sommano, aria
   che prende la luce, pioggia). Solo alla fine l'immagine si traduce
   in caratteri: il tono sceglie il carattere, i contorni diventano
   tratti / | \ -, ogni carattere prende il colore del suo punto, e
   sotto resta un'ombra dell'immagine.

   Una scena è una funzione (F, t, st). F è il fotogramma:
     F.n, F.cols, F.rows        quante celle
     F.X[n], F.Y[n]             il centro di ogni cella, da 0 a 1 (y cresce in giù)
     F.R, F.G, F.B              la luce delle superfici (lineare: 0.01 è buio, 1 è una lampadina)
     F.AR, F.AG, F.AB           la luce nell'aria (aloni, fasci, foschia): si somma sopra, e accende la pioggia
     F.memo(chiave, fn(x, y))   una mappa calcolata una volta sola (che cosa c'è in ogni punto)
     F.glow, F.cone, F.rain, F.text   luci e pioggia già pronte (più sotto)
   Le proporzioni: l'immagine è larga 0.9 volte l'altezza. Per avere
   cerchi tondi si moltiplica la differenza in x per Film.ASPECT.
   La griglia non tocca il DOM: si prova in Node.
   ================================================================== */
var Film = (function () {
  "use strict";
  var COLS = 132, ASPECT = 0.9, CELL = 0.6;                 /* CELL: larghezza di un carattere rispetto all'altezza */
  var ROWS = Math.round(COLS * CELL / ASPECT), N = COLS * ROWS;
  var RAMP = " .·:;-=+ox0O8B$Q@", UNDER = 0.4, BG = "#07090d";
  var COLD = [0.55, 0.72, 1], AMB = [1, 0.62, 0.24], WARM = [1, 0.86, 0.6], RED = [1, 0.22, 0.14];

  /* ---------- rumore ---------- */
  function h2(x, y) { var h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function noise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) { return 0.5 * noise(x, y) + 0.27 * noise(x * 2.03 + 7.1, y * 2.03 + 3.3) + 0.15 * noise(x * 4.1 + 1.7, y * 4.1 + 9.2) + 0.08 * noise(x * 8.3 + 5, y * 8.3 + 2); }
  function sat(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function ss(a, b, v) { var k = sat((v - a) / (b - a)); return k * k * (3 - 2 * k); }
  function mix(a, b, k) { return a + (b - a) * k; }

  /* ---------- il fotogramma ---------- */
  function Frame() {
    var i, j;
    this.cols = COLS; this.rows = ROWS; this.n = N; this.aspect = ASPECT;
    this.X = new Float32Array(N); this.Y = new Float32Array(N);
    this.R = new Float32Array(N); this.G = new Float32Array(N); this.B = new Float32Array(N);
    this.AR = new Float32Array(N); this.AG = new Float32Array(N); this.AB = new Float32Array(N);
    this.T = [];           /* le scritte: lettere vere sopra l'immagine */
    this.maps = {};
    for (j = 0; j < ROWS; j++) { for (i = 0; i < COLS; i++) { this.X[j * COLS + i] = (i + 0.5) / COLS; this.Y[j * COLS + i] = (j + 0.5) / ROWS; } }
  }
  var FP = Frame.prototype;
  FP.clear = function () { this.R.fill(0); this.G.fill(0); this.B.fill(0); this.AR.fill(0); this.AG.fill(0); this.AB.fill(0); this.T.length = 0; };
  /* una mappa fissa della scena: fn(x, y) dà un numero per cella. Si calcola la prima volta e poi si ritrova */
  FP.memo = function (key, fn) {
    var m = this.maps[key], n;
    if (!m) { m = this.maps[key] = new Float32Array(N); for (n = 0; n < N; n++) { m[n] = fn(this.X[n], this.Y[n]); } }
    return m;
  };
  /* un alone nell'aria intorno a un punto: c è il colore [r, g, b], p la forza, size quanto è largo (0.0004 stretto, 0.01 largo) */
  FP.glow = function (x, y, c, p, size) {
    var n, dx, dy, v, X = this.X, Y = this.Y;
    for (n = 0; n < N; n++) { dx = (X[n] - x) * ASPECT; dy = Y[n] - y; v = p * size / (dx * dx + dy * dy + size); if (v > 0.002) { this.AR[n] += v * c[0]; this.AG[n] += v * c[1]; this.AB[n] += v * c[2]; } }
  };
  /* un cono di luce nell'aria, dal punto (x, y) verso il basso (o nella direzione ang, in radianti: 0 è giù, positivo verso destra).
     spread: quanto si apre (0.36 è un lampione), reach: quanto dura (più alto, più corto) */
  FP.cone = function (x, y, c, p, spread, reach, ang) {
    var n, dx, dy, along, across, w, v, X = this.X, Y = this.Y, sa = Math.sin(ang || 0), ca = Math.cos(ang || 0);
    for (n = 0; n < N; n++) {
      dx = (X[n] - x) * ASPECT; dy = Y[n] - y; along = dx * sa + dy * ca; if (along <= 0) { continue; }
      across = dx * ca - dy * sa; w = 0.014 + along * (spread || 0.36);
      v = p * Math.exp(-(across * across) / (w * w)) / (1 + along * (reach || 7));
      if (v > 0.002) { this.AR[n] += v * c[0]; this.AG[n] += v * c[1]; this.AB[n] += v * c[2]; }
    }
  };
  /* la pioggia: fili obliqui, quasi invisibili al buio, accesi dove l'aria ha luce. o.amb: quanto si vede al buio, o.k: densità (0..1) */
  FP.rain = function (t, o) {
    o = o || {};
    var n, x, y, col, ph, v, amb = o.amb === undefined ? 0.006 : o.amb, k = o.k === undefined ? 0.45 : o.k, X = this.X, Y = this.Y, AR = this.AR, AG = this.AG, AB = this.AB;
    for (n = 0; n < N; n++) {
      x = X[n]; y = Y[n];
      if (o.x0 !== undefined && (x < o.x0 || x > o.x1 || y < o.y0 || y > o.y1)) { continue; }
      col = Math.floor((x * ASPECT + y * 0.16) * COLS * 0.92);
      if (h2(col, 11) > k) { continue; }
      ph = y * (2.4 + 2 * h2(col, 3)) - t * (2.6 + 1.6 * h2(col, 5)) + h2(col, 9) * 9; ph -= Math.floor(ph);
      if (ph < 0.16) {
        v = (1 - ph / 0.16) * (0.4 + 0.6 * h2(col, 13));
        this.R[n] += v * (amb + AR[n] * 1.6); this.G[n] += v * (amb * 0.9 + AG[n] * 1.6); this.B[n] += v * (amb * 0.8 + AB[n] * 1.6);
      }
    }
  };
  /* la neve: fiocchi che scendono piano e ondeggiano, su tre piani (lontano piccoli e lenti, vicino grandi e veloci).
     Al buio si vedono appena; dentro una luce (l'aria del punto) si accendono. o.amb: quanto si vedono al buio, o.k: quanta neve (0..1),
     o.wind: il vento (fiocchi che vanno di traverso), o.x0, o.x1, o.y0, o.y1: un riquadro (una finestra) fuori dal quale non nevica */
  FP.snow = function (t, o) {
    o = o || {};
    var L, i, n, k = o.k === undefined ? 1 : o.k, amb = o.amb === undefined ? 0.03 : o.amb, wind = o.wind || 0, x, y, sp, sz, cx, cy, ci, cj, a, b, v, X = this.X, Y = this.Y;
    var x0 = o.x0 === undefined ? 0 : o.x0, x1 = o.x1 === undefined ? 1 : o.x1, y0 = o.y0 === undefined ? 0 : o.y0, y1 = o.y1 === undefined ? 1 : o.y1;
    for (L = 0; L < 3; L++) {
      /* un fiocco è sempre una cella sola: due celle accese vicine diventano tratti (una «x»), e la neve sembra un ricamo */
      sp = [0.035, 0.06, 0.1][L]; sz = 0;
      for (i = 0; i < Math.round([170, 110, 45][L] * k); i++) {
        y = (h2(i, 31 + L) + t * sp * (0.8 + 0.4 * h2(i, 7 + L))) % 1;
        x = (h2(i, 17 + L) + Math.sin(t * (0.5 + h2(i, 3) * 0.6) + i) * 0.012 * (L + 1) + wind * t * sp * 0.5 + 10) % 1;
        if (x < x0 || x > x1 || y < y0 || y > y1) { continue; }
        ci = Math.floor(x * COLS); cj = Math.floor(y * ROWS);
        for (b = 0; b <= sz; b++) {
          for (a = 0; a <= sz; a++) {
            if (ci + a >= COLS || cj + b >= ROWS) { continue; }
            n = (cj + b) * COLS + ci + a;
            v = ([0.35, 0.6, 1.4][L]) * (amb + (this.AR[n] + this.AG[n] + this.AB[n]) * 0.9);
            this.R[n] += v * 0.92; this.G[n] += v * 0.96; this.B[n] += v;
          }
        }
      }
    }
  };
  /* lettere vere: (x, y) da 0 a 1, la stringa, il colore, la forza (1 è chiaro) */
  FP.text = function (x, y, s, c, p) { this.T.push([Math.round(x * COLS - 0.5), Math.round(y * ROWS - 0.5), String(s), c || WARM, p === undefined ? 1 : p]); };

  /* ---------- le scene ---------- */
  var scenes = {};
  /* la correzione colore, come al montaggio: dopo che una scena ha calcolato la sua luce, si porta giù l'esposizione e si alza
     il contrasto intorno a un punto medio (pivot): sotto si scurisce, sopra si schiarisce. Serve alle scene di giorno, che senza
     vengono chiare e piatte. exp: esposizione (1 = com'è), con: contrasto (1 = com'è), pivot: dove si gira */
  function grade(F, exp, con, pivot) {
    var n, k, p = pivot || 0.16, A = [F.R, F.G, F.B, F.AR, F.AG, F.AB], i, v;
    for (k = 0; k < A.length; k++) { for (n = 0; n < F.n; n++) { v = A[k][n] * exp; A[k][n] = v > 0 ? p * Math.pow(v / p, con) : 0; } }
  }
  /* una scena già registrata, con la sua correzione colore: Film.look("id", 0.7, 1.4) */
  function look(id, exp, con, pivot) {
    var f = scenes[id];
    if (!f) { return; }
    scenes[id] = function (F, t, st) { f(F, t, st); grade(F, exp, con, pivot); };
  }
  function add(o) { for (var k in o) { if (o.hasOwnProperty(k)) { scenes[k] = o[k]; } } }
  function render(id, F, t, st) { F.clear(); scenes[id](F, t, st || {}); return F; }

  /* ---------- la pellicola: dalla luce al fotogramma (0..1), con la camera, la grana, la vignettatura ---------- */
  function Look() { this.r = new Float32Array(N); this.g = new Float32Array(N); this.b = new Float32Array(N); this.l = new Float32Array(N); this.ch = new Uint16Array(N); this.k = new Float32Array(N); }
  var STROKE = [45, 47, 124, 92];   /* - / | \ */
  /* cam = [cx, cy, zoom] in celle della griglia vecchia non serve: qui è [x, y, zoom] da 0 a 1; mix: quanto rimescolare (0..1) */
  function develop(F, K, t, cam, scr) {
    var n, i, j, r, g, b, l, c, grain, dx, dy, a, x, y, z = cam ? cam[2] : 1, cx = cam ? cam[0] : 0.5, cy = cam ? cam[1] : 0.5, sx, sy, i0, j0, fx, fy, n0, w00, w10, w01, w11, gx, gy, mag, ang, q, m, nr = RAMP.length - 1, T, s, e;
    var R = F.R, G = F.G, B = F.B, AR = F.AR, AG = F.AG, AB = F.AB;
    for (j = 0; j < ROWS; j++) {
      for (i = 0; i < COLS; i++) {
        n = j * COLS + i;
        if (z !== 1) {
          /* la camera: si ricampiona l'immagine già calcolata, più stretta intorno a (cx, cy) */
          sx = ((i + 0.5) / COLS - 0.5) / z + cx; sy = ((j + 0.5) / ROWS - 0.5) / z + cy;
          sx = sat(sx) * COLS - 0.5; sy = sat(sy) * ROWS - 0.5;
          i0 = Math.max(0, Math.min(COLS - 2, Math.floor(sx))); j0 = Math.max(0, Math.min(ROWS - 2, Math.floor(sy))); fx = sat(sx - i0); fy = sat(sy - j0); n0 = j0 * COLS + i0;
          w00 = (1 - fx) * (1 - fy); w10 = fx * (1 - fy); w01 = (1 - fx) * fy; w11 = fx * fy;
          r = (R[n0] + AR[n0]) * w00 + (R[n0 + 1] + AR[n0 + 1]) * w10 + (R[n0 + COLS] + AR[n0 + COLS]) * w01 + (R[n0 + COLS + 1] + AR[n0 + COLS + 1]) * w11;
          g = (G[n0] + AG[n0]) * w00 + (G[n0 + 1] + AG[n0 + 1]) * w10 + (G[n0 + COLS] + AG[n0 + COLS]) * w01 + (G[n0 + COLS + 1] + AG[n0 + COLS + 1]) * w11;
          b = (B[n0] + AB[n0]) * w00 + (B[n0 + 1] + AB[n0 + 1]) * w10 + (B[n0 + COLS] + AB[n0 + COLS]) * w01 + (B[n0 + COLS + 1] + AB[n0 + COLS + 1]) * w11;
        } else { r = R[n] + AR[n]; g = G[n] + AG[n]; b = B[n] + AB[n]; }
        dx = (i + 0.5) / COLS - 0.5; dy = (j + 0.5) / ROWS - 0.5; a = (1 - 0.55 * (dx * dx + dy * dy)) * (1 + (h2(n, Math.floor(t * 12)) - 0.5) * 0.12);
        r = Math.pow(1 - Math.exp(-r * 1.5 * a), 0.78); g = Math.pow(1 - Math.exp(-g * 1.5 * a), 0.78); b = Math.pow(1 - Math.exp(-b * 1.5 * a), 0.78);
        K.r[n] = r; K.g[n] = g; K.b[n] = b; K.l[n] = 0.3 * r + 0.55 * g + 0.15 * b;
      }
    }
    for (j = 0; j < ROWS; j++) {
      for (i = 0; i < COLS; i++) {
        n = j * COLS + i; l = K.l[n]; c = 0;
        if (l > 0.05) {
          c = RAMP.charCodeAt(Math.min(nr, Math.max(1, Math.round(Math.pow(l, 0.7) * nr))));
          if (i > 0 && j > 0 && i < COLS - 1 && j < ROWS - 1 && l > 0.09 && l < 0.8) {
            gx = K.l[n + 1] - K.l[n - 1] + 0.5 * (K.l[n + 1 - COLS] - K.l[n - 1 - COLS] + K.l[n + 1 + COLS] - K.l[n - 1 + COLS]);
            gy = K.l[n + COLS] - K.l[n - COLS] + 0.5 * (K.l[n + COLS - 1] - K.l[n - COLS - 1] + K.l[n + COLS + 1] - K.l[n - COLS + 1]);
            mag = Math.sqrt(gx * gx + gy * gy);
            if (mag > 0.2) { ang = Math.atan2(gy, gx / CELL) + Math.PI / 2; q = Math.round(ang / (Math.PI / 4)); c = STROKE[((q % 4) + 4) % 4]; }
          }
        }
        m = Math.max(K.r[n], K.g[n], K.b[n], 0.001);
        K.ch[n] = c; K.k[n] = Math.min(1 / m, 2.4);       /* il colore del carattere è quello del punto, tirato su: il segno copre poca superficie */
      }
    }
    /* le scritte (solo a camera ferma: ricampionate non si leggerebbero) */
    if (z === 1) {
      for (T = 0; T < F.T.length; T++) {
        s = F.T[T];
        for (e = 0; e < s[2].length; e++) {
          i = s[0] + e; j = s[1]; if (i < 0 || j < 0 || i >= COLS || j >= ROWS || s[2].charAt(e) === " ") { continue; }
          n = j * COLS + i; K.ch[n] = s[2].charCodeAt(e); K.r[n] = s[3][0] * s[4]; K.g[n] = s[3][1] * s[4]; K.b[n] = s[3][2] * s[4]; K.k[n] = 1;
        }
      }
    }
    /* cambio di scena: i caratteri si rimescolano e si ricompongono */
    if (scr > 0) {
      e = Math.floor(t * 20);
      for (n = 0; n < N; n++) { if (h2(n, 77) < scr) { K.ch[n] = 33 + Math.floor(h2(n, e) * 90); a = 0.1 + 0.3 * h2(n + 3, e) * scr; K.r[n] = a * 0.7; K.g[n] = a * 0.85; K.b[n] = a; K.k[n] = 1; } }
    }
    return K;
  }
  /* i caratteri come testo: per le prove, e per guardare una scena nel terminale */
  function dump(F, t) {
    var K = develop(F, new Look(), t || 0, null, 0), out = [], j, i, s;
    for (j = 0; j < ROWS; j++) { s = ""; for (i = 0; i < COLS; i++) { s += K.ch[j * COLS + i] ? String.fromCharCode(K.ch[j * COLS + i]) : " "; } out.push(s); }
    return out.join("\n");
  }

  /* ---------- dal fotogramma allo schermo ---------- */
  function Renderer(canvas) {
    this.c = canvas; this.ctx = canvas.getContext("2d"); this.cw = 0; this.K = new Look();
    this.mask = document.createElement("canvas"); this.mctx = this.mask.getContext("2d");
    this.small = document.createElement("canvas"); this.small.width = COLS; this.small.height = ROWS; this.sctx = this.small.getContext("2d"); this.simg = this.sctx.createImageData(COLS, ROWS);
    this.glow = document.createElement("canvas"); this.glow.width = COLS; this.glow.height = ROWS; this.gctx = this.glow.getContext("2d"); this.gimg = this.gctx.createImageData(COLS, ROWS);
  }
  var RP = Renderer.prototype;
  RP.resize = function (cssW) {
    var dpr = Math.min(window.devicePixelRatio || 1, 3), cw = Math.max(2, Math.round(cssW * dpr / COLS));
    if (cw === this.cw) { return; }
    this.cw = cw; this.ch = Math.round(cw / CELL);
    this.c.width = COLS * cw; this.c.height = ROWS * this.ch; this.mask.width = this.c.width; this.mask.height = this.c.height;
    this.build();
  };
  RP.build = function () {
    var chars = "", i, g, cw = this.cw, ch = this.ch;
    if (!cw) { return; }
    for (i = 33; i < 127; i++) { chars += String.fromCharCode(i); }
    chars += "·";
    this.atlas = document.createElement("canvas"); this.atlas.width = cw * chars.length; this.atlas.height = ch;
    g = this.atlas.getContext("2d");
    g.font = "600 " + Math.max(4, Math.round(ch * 0.95)) + "px 'IBM Plex Mono', Menlo, Consolas, monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
    for (i = 0; i < chars.length; i++) { g.fillText(chars.charAt(i), i * cw + cw / 2, ch / 2 + 1); }
    this.amap = {};
    for (i = 0; i < chars.length; i++) { this.amap[chars.charCodeAt(i)] = i; }
  };
  RP.draw = function (F, t, cam, scr) {
    var K = develop(F, this.K, t, cam, scr || 0), ctx = this.ctx, mctx = this.mctx, cw = this.cw, ch = this.ch, d = this.simg.data, gd = this.gimg.data, n, i, j, c, sx, k, W = this.c.width, H = this.c.height;
    for (n = 0; n < N; n++) {
      k = K.k[n];
      d[n * 4] = Math.min(255, K.r[n] * k * 255); d[n * 4 + 1] = Math.min(255, K.g[n] * k * 255); d[n * 4 + 2] = Math.min(255, K.b[n] * k * 255); d[n * 4 + 3] = 255;
      gd[n * 4] = K.r[n] * 255; gd[n * 4 + 1] = K.g[n] * 255; gd[n * 4 + 2] = K.b[n] * 255; gd[n * 4 + 3] = 255;
    }
    this.sctx.putImageData(this.simg, 0, 0); this.gctx.putImageData(this.gimg, 0, 0);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    /* sotto i caratteri, un'ombra dell'immagine */
    ctx.imageSmoothingEnabled = true; ctx.globalAlpha = UNDER; ctx.drawImage(this.glow, 0, 0, W, H); ctx.globalAlpha = 1;
    /* i caratteri in bianco, poi il colore passato attraverso di loro */
    mctx.globalCompositeOperation = "source-over"; mctx.clearRect(0, 0, W, H);
    for (j = 0; j < ROWS; j++) {
      for (i = 0; i < COLS; i++) {
        c = K.ch[j * COLS + i]; if (!c) { continue; }
        sx = this.amap[c]; if (sx === undefined) { continue; }
        mctx.drawImage(this.atlas, sx * cw, 0, cw, ch, i * cw, j * ch, cw, ch);
      }
    }
    mctx.globalCompositeOperation = "source-in"; mctx.imageSmoothingEnabled = false; mctx.drawImage(this.small, 0, 0, W, H);
    ctx.drawImage(this.mask, 0, 0);
    /* l'alone delle luci, sopra tutto */
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.22; ctx.drawImage(this.glow, -cw * 2, -ch, W + cw * 4, H + ch * 2);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  };

  /* ---------- un reperto: la tavoletta dell'e-reader sotto una lampada ----------
     g è la tavola a un bit (g.w, g.h, g.d: 1 = inchiostro). Diventa un oggetto di carta chiara sotto una luce calda
     che cade dall'alto a sinistra e sfuma nel buio: poco movimento (la lampada respira, un po' di polvere nella luce). */
  function plate(F, g, t, label) {
    var n, x, y, u, v, px, py, i0, j0, ink, s, a, b, lx = 0.34 + 0.02 * Math.sin(t * 0.4), ly = 0.3 + 0.015 * Math.cos(t * 0.33), dx, dy, lit, fl = 0.92 + 0.08 * noise(t * 1.7, 3), paper, k, hgt = Math.min(g.h, 66);
    var x0 = 0.06, x1 = 0.94, y0 = 0.5 - (x1 - x0) * ASPECT * hgt / g.w / 2, y1 = 0.5 + (x1 - x0) * ASPECT * hgt / g.w / 2;
    F.clear();
    for (n = 0; n < N; n++) {
      x = F.X[n]; y = F.Y[n];
      dx = (x - lx) * ASPECT; dy = y - ly; lit = fl * 1.1 / (1 + (dx * dx + dy * dy) * 9);
      /* il tavolo intorno: legno scuro, che prende appena la luce */
      k = 0.03 * (0.7 + 0.6 * noise(x * 4, y * 90));
      if (x > x0 && x < x1 && y > y0 && y < y1) {
        u = (x - x0) / (x1 - x0) * g.w; v = (y - y0) / (y1 - y0) * hgt;
        /* l'inchiostro, ammorbidito su un intorno: i retini diventano mezzi toni */
        ink = 0; s = 0;
        for (b = -1; b <= 1; b++) { for (a = -1; a <= 1; a++) { px = Math.floor(u + a * 0.8); py = Math.floor(v + b * 0.8); if (px >= 0 && py >= 0 && px < g.w && py < hgt) { ink += g.d[py * g.w + px]; s++; } } }
        ink = s ? ink / s : 0;
        paper = 0.5 * (0.9 + 0.2 * noise(x * 40, y * 40)) * (1 - 0.94 * ink);
        k = 0.012 + paper;
        /* l'ombra del bordo, in basso a destra */
      } else if (x > x0 + 0.012 && x < x1 + 0.012 && y > y0 + 0.012 && y < y1 + 0.014) { k *= 0.3; }
      F.R[n] = k * lit * 1.0; F.G[n] = k * lit * 0.74; F.B[n] = k * lit * 0.46;
      /* un filo di freddo dall'altra parte, perché le ombre non siano morte */
      a = 0.012 * ss(0.3, 1, x) * (x > x0 && x < x1 && y > y0 && y < y1 ? 1 : 0.4);
      F.R[n] += a * 0.5; F.G[n] += a * 0.7; F.B[n] += a;
      /* la polvere nella luce */
      a = Math.pow(noise(x * 70 + t * 0.2, y * 70 - t * 0.3), 12) * lit * 0.25;
      F.AR[n] = a; F.AG[n] = a * 0.8; F.AB[n] = a * 0.5;
    }
    return F;
  }

  return { grade: grade, look: look, COLS: COLS, ROWS: ROWS, ASPECT: ASPECT, COLD: COLD, AMB: AMB, WARM: WARM, RED: RED, Frame: Frame, Renderer: Renderer, scenes: scenes, add: add, render: render, dump: dump, plate: plate,
    h2: h2, noise: noise, fbm: fbm, sat: sat, ss: ss, mix: mix };
})();
