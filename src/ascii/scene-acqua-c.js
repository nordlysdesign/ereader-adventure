/* ==================================================================
   PER TELEFONO: le scene di Acqua Cheta, parte C. Il lago e la diga
   nei capitoli 2, 3 e 4: la strada del lago (giorno e notte), il
   coronamento (giorno, e la notte del collaudo), il cunicolo
   d'ispezione, il centralino e i quattro primi piani del quadro.
   Ogni scena è una funzione (F, t, st): F è la griglia di Ascii.Field
   (84 x 56 celle), t il tempo in secondi, st lo stato (facoltativo).
   Le celle sono alte quasi il doppio di quanto sono larghe: un cerchio
   si scrive con rx circa 1,7 volte ry.
   Tinte: 0 grigio-azzurro, 1 ambra, 2 rosso, 3 bianco caldo, 4 blu notte, 5 verde spento.
   Le chiavi di cache di questo file cominciano per "acc".
   ================================================================== */
(function () {
  "use strict";
  var A = Ascii, K = A.kit, noise = A.noise, fbm = A.fbm, hash = A.hash, clamp = A.clamp, mix = A.mix, smooth = A.smooth;
  var PI = Math.PI, hash2 = A.hash2;

  /* ---------- attrezzi ---------- */
  /* un carattere, in coordinate di scena */
  function pt(F, x, y, l, tint, mode, ch) { F.put(Math.round(F.X(x)), Math.round(F.Y(y)), l, tint || 0, mode === undefined ? 2 : mode, 0, ch || 0); }
  /* scatola: fondo scuro e filo di contorno */
  function box(F, x0, y0, x1, y1, l, rim, tint, rt) {
    F.rect(x0, y0, x1, y1, l, tint || 0);
    F.path([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], rim, rt === undefined ? (tint || 0) : rt);
  }
  /* la luce non deve bruciare: tetto a 1,3 */
  function cap(F) { var a = F.lum, i; for (i = 0; i < a.length; i++) { if (a[i] > 1.3) { a[i] = 1.3; } } }
  /* fascio in una direzione qualsiasi (ang in radianti, 0 = verso destra, negativo = verso l'alto).
     Parte largo w0 e si apre di `spread` per cella; si somma a quello che c'è, con la sua polvere */
  function beam(F, ax, ay, ang, len, w0, spread, p, tint, t) {
    var X = F.X(ax), Y = F.Y(ay), s = F.s, ca = Math.cos(ang), sa = Math.sin(ang), x, y, dx, dy, al, pe, hw, d;
    for (y = 0; y < F.H; y++) {
      dy = (y - Y) / s * 1.7;
      for (x = 0; x < F.W; x++) {
        dx = (x - X) / s;
        al = dx * ca + dy * sa; if (al <= 0 || al > len) { continue; }
        pe = Math.abs(dy * ca - dx * sa); hw = w0 + al * spread; if (pe >= hw) { continue; }
        d = pe / hw;
        F.put(x, y, p * (1 - d * d) * (0.25 + 0.75 * (1 - al / len)) * (0.7 + 0.3 * noise(x * 0.3 + t * 0.4, y * 0.35 - t * 0.3)), tint, 1);
      }
    }
  }
  /* disco di luce dal bordo morbido: più pieno di un glow, è il cerchio di una lampada */
  function disc(F, cx, cy, rx, ry, p, tint) {
    var X = F.X(cx), Y = F.Y(cy), RX = rx * F.s, RY = ry * F.s, x, y, d;
    for (y = Math.max(0, Math.floor(Y - RY)); y <= Math.min(F.H - 1, Math.ceil(Y + RY)); y++) {
      for (x = Math.max(0, Math.floor(X - RX)); x <= Math.min(F.W - 1, Math.ceil(X + RX)); x++) {
        d = Math.sqrt(((x - X) * (x - X)) / (RX * RX) + ((y - Y) * (y - Y)) / (RY * RY));
        if (d < 1) { F.put(x, y, p * (1 - smooth(0.45, 1, d)), tint, 1); }
      }
    }
  }
  /* fuori dal cerchio della lampada il mondo si spegne: tutto ciò che è già disegnato scende fino a `dark` */
  function spot(F, cx, cy, rx, ry, dark) {
    var X = F.X(cx), Y = F.Y(cy), RX = rx * F.s, RY = ry * F.s, x, y, d, a = F.lum;
    for (y = 0; y < F.H; y++) {
      for (x = 0; x < F.W; x++) {
        d = Math.sqrt(((x - X) * (x - X)) / (RX * RX) + ((y - Y) * (y - Y)) / (RY * RY));
        if (d > 0.6) { a[y * F.W + x] *= mix(1, dark, smooth(0.6, 1.1, d)); }
      }
    }
  }
  /* stelle che tremano, in coordinate di scena */
  function stars(F, t, n, x0, y0, x1, y1, seed) {
    var i, k;
    for (i = 0; i < n; i++) {
      k = hash(seed * 31 + i + Math.floor(t * 1.4 + hash(i + seed) * 7) * 0.37);
      pt(F, x0 + hash(seed + i * 1.37) * (x1 - x0), y0 + hash(seed + i * 2.11 + 40) * (y1 - y0), (i % 7 === 0 ? 0.75 : 0.45) * (k > 0.25 ? 1 : 0.4), 0, 2, i % 7 === 0 ? 42 : 46);
    }
  }
  /* il fumo di un camino */
  function smoke(F, x, y, t, n, l, drift) {
    var i, a;
    for (i = 0; i < n; i++) {
      a = (t * 1.1 + i * 0.83) % (n * 0.8);
      pt(F, x + Math.sin(t * 0.7 + i * 0.9) * (0.5 + a * 0.22) + a * (drift || 0.3), y - a, l * (1 - a / (n * 0.8)) + 0.08, 0, 2, i % 2 ? 126 : 39);
    }
  }
  /* cielo di latta, a bande di nuvole che scorrono */
  function daySky(F, t, y1, key) {
    F.shade(0, 0, 84, y1, function (px, py) { return 0.11 + 0.21 * smooth(0.25, 0.8, fbm(px * 0.022 + t * 0.03, py * 0.3 + 1)); }, 0, 0, key);
  }
  /* cielo sereno di notte: quasi niente, e sopra le stelle */
  function nightSky(F, t, y1, key) {
    F.shade(0, 0, 84, y1, function (px, py) { return 0.03 + 0.045 * fbm(px * 0.05 + t * 0.008, py * 0.1 + 3); }, 4, 0, key);
  }
  /* quota di una spezzata alla x data (99 fuori dai suoi estremi) */
  function yAt(p, x) {
    var i;
    if (x < p[0][0] || x > p[p.length - 1][0]) { return 99; }
    for (i = 0; i < p.length - 1; i++) { if (x <= p[i + 1][0]) { return mix(p[i][1], p[i + 1][1], (x - p[i][0]) / ((p[i + 1][0] - p[i][0]) || 1)); } }
    return 99;
  }
  /* un uomo in piedi: sagoma scura e filo di contorno. x, y: i piedi; h: l'altezza in righe.
     o.hat "fedora" | "lana"; o.body, o.bt: luce e tinta del cappotto; o.rim, o.rt: il filo */
  function man(F, x, y, h, o) {
    o = o || {};
    var u = h / 10, b = o.body === undefined ? 0.1 : o.body, bt = o.bt || 0, rim = o.rim === undefined ? 0.5 : o.rim, rt = o.rt || 0, side = o.side || 0, hi = o.hi || 0.9, d, xr, lw;
    /* gambe: due, con uno spiraglio in mezzo */
    xr = Math.round(x); lw = u > 1.2 ? 2 : 1;
    F.rect(xr - lw, y - 2.4 * u, xr - 1, y, b * 0.6, bt); F.rect(xr + 1, y - 2.4 * u, xr + lw, y, b * 0.6, bt);
    if (rim > 0.05) { F.line(xr - lw, y - 2.2 * u, xr - lw, y, side < 0 ? hi : rim, side < 0 ? rt : 0, { st: 2 }); F.line(xr + lw, y - 2.2 * u, xr + lw, y, side > 0 ? hi : rim, side > 0 ? rt : 0, { st: 2 }); }
    /* cappotto: spalle quadre, gomiti larghi (le mani in tasca) */
    d = [[x - 1.9 * u, y - 2.3 * u], [x - 2.6 * u, y - 5 * u], [x - 2.4 * u, y - 7.5 * u], [x - 1.5 * u, y - 8 * u], [x + 1.5 * u, y - 8 * u], [x + 2.4 * u, y - 7.5 * u], [x + 2.6 * u, y - 5 * u], [x + 1.9 * u, y - 2.3 * u]];
    F.poly(d, b, bt); F.path(d, rim, 0, { mode: rim > 0.05 ? 2 : 0 });
    if (side) { F.path(side < 0 ? d.slice(0, 4) : d.slice(4), hi, rt); }
    /* testa e cappello */
    F.ell(x, y - 8.9 * u, 0.9 * u, 0.75 * u, o.face || b, o.face ? 3 : bt);
    if (o.hat === "lana") {
      F.ell(x, y - 9.7 * u, 1.1 * u, 0.5 * u, b, 0); if (rim > 0.05) { F.line(x - 1.2 * u, y - 9.3 * u, x + 1.2 * u, y - 9.3 * u, rim, 0, { st: 4 }); }
      pt(F, x, y - 10.3 * u, rim, 0, rim < 0.05 ? 0 : 2, 111);
    } else {
      F.rect(x - 1 * u, y - 10.2 * u, x + 1 * u, y - 9.5 * u, b, 0);
      if (rim > 0.05) { F.path([[x - 1 * u, y - 9.5 * u], [x - 1 * u, y - 10.2 * u], [x + 1 * u, y - 10.2 * u], [x + 1 * u, y - 9.5 * u]], rim, 0); }
      F.line(x - 2.1 * u, y - 9.3 * u, x + 2.1 * u, y - 9.3 * u, side ? hi : (rim > 0.05 ? rim + 0.15 : b), side ? rt : 0, { st: 6, mode: rim > 0.05 ? 2 : 0 });
    }
  }

  /* ================= LA STRADA DEL LAGO ================= */
  var MARCIA = [[46, 25.4], [50, 20.6], [57, 14.6], [66, 9.6], [75, 6.6], [84, 5]];
  var CREPA = [[51, 22.6], [58, 16.8], [64, 20.8], [71, 13.6], [80, 18.6]];
  var COSTA = [[0, 7], [8, 10.4], [17, 15.6], [26, 21], [33, 25.4]];
  function lago(night) {
    return function (F, t) {
      var L = night ? 0.3 : 0.55, i, x, y, k, u, yc, sh, q, lit = 0.8 + 0.2 * noise(t * 1.4, 3);
      /* cielo */
      if (night) { nightSky(F, t, 26, "acc1"); stars(F, t, 40, 0, 1, 84, 19, 3); }
      else { daySky(F, t, 26, "acc2"); }
      /* i monti che chiudono la valle, dietro la diga */
      F.poly([[22, 26], [29, 16.4], [35, 19.4], [41, 12.6], [48, 18], [54, 15], [62, 26]], night ? 0.03 : 0.14, night ? 4 : 0);
      F.path([[29, 16.4], [35, 19.4], [41, 12.6], [48, 18], [54, 15]], night ? 0.2 : 0.42, 0);
      if (!night) { F.poly([[41, 13.2], [38.4, 16.4], [40.6, 15.6], [42, 17], [44, 15.8]], 0.5, 0); }
      /* la diga, in fondo a nord: una vela bianca tra due montagne */
      F.poly([[30, 19.6], [52, 19.6], [49, 25.4], [33, 25.4]], function (px, py) { return (night ? 0.3 : 0.56) + 0.08 * hash2(px, py >> 2); }, night ? 0 : 3, { st: 2 });
      F.line(29.4, 19.2, 52.6, 19.2, night ? 0.7 : 0.9, 3, { st: 6 });
      if (night) {
        /* i riflettori del collaudo: due fasci nel cielo, e la diga che ne resta accesa */
        beam(F, 36, 18.6, -PI / 2 - 0.34 + 0.05 * Math.sin(t * 0.4), 27, 0.5, 0.1, 0.36, 3, t);
        beam(F, 45, 18.6, -PI / 2 + 0.28 + 0.05 * Math.sin(t * 0.33 + 2), 27, 0.5, 0.1, 0.4, 1, t);
        F.glow(40.5, 22, 15, 4.4, 0.4, 1);
        F.rect(35.4, 18.4, 36.6, 18.8, 1.2, 3); F.rect(44.4, 18.4, 45.6, 18.8, 1.2, 1);
        F.glow(36, 18.8, 6, 3, 0.6, 3); F.glow(45, 18.8, 6, 3, 0.7, 1);
      }
      /* il versante di qua, a sinistra */
      q = COSTA.slice(); q.push([33, 26]); q.push([0, 26]);
      F.poly(q, night ? 0.02 : 0.1, night ? 4 : 0); F.path(COSTA, L, 0);
      if (!night) {
        for (i = 0; i < 14; i++) { x = 1 + hash(i + 3) * 27; y = mix(yAt(COSTA, x) + 2, 24.6, hash(i + 29)); if (y < 24.8) { F.line(x, y, x, y - 1.4, 0.3, 0, { st: 2 }); } }
        for (i = 0; i < 9; i++) { x = 2 + hash(i + 61) * 24; y = mix(yAt(COSTA, x) + 1.6, 24, hash(i + 83)); F.line(x, y, x + 2.4, y + 0.5, 0.4, 0, { st: 5 }); }
      }
      /* la Marcia, di fronte: la crepa a M, e sotto la crepa gli alberi che ascoltano il lago */
      q = MARCIA.slice(); q.push([84, 26]); q.push([46, 26]);
      F.poly(q, night ? 0.02 : 0.09, night ? 4 : 0); F.path(MARCIA, night ? 0.26 : 0.5, 0);
      if (!night) { F.poly([[75, 7.2], [71.6, 10.2], [74.4, 9.4], [76, 10.8], [78.4, 9.6]], 0.55, 0); }
      for (i = 0; i < 54; i++) {
        x = 48 + hash(i + 11) * 36; y = mix(yAt(MARCIA, x) + 1.8, 25, hash(i + 57)); yc = yAt(CREPA, x);
        if (y > 25 || Math.abs(y - yc) < 0.9) { continue; }
        if (y < yc) { F.line(x, y, x, y - 1.3, night ? 0.08 : 0.32, 0, { st: 2 }); }
        else { F.line(x, y, x - 1.3, y - 1.2, night ? 0.1 : 0.42, 0, { st: 3 }); }
      }
      F.path(CREPA, night ? 0.17 : 0.7, night ? 0 : 3);
      if (!night) { F.path([[51, 23.4], [58, 17.6], [64, 21.6], [71, 14.4], [80, 19.4]], 0.03, 0, { mode: 0 }); }
      /* il lago */
      if (night) {
        F.shade(30, 25.4, 84, 42, function (px, py) { return 0.03 + 0.05 * noise(px * 0.22 + t * 0.16, py * 1.7 + t * 0.05); }, 4, 0, "acc3", 2);
        F.shade(32, 25.4, 60, 40, function (px, py) {
          var c = Math.max(0, 1 - Math.abs(px - 45.4 - (py - 25.4) * 0.3) / (2.4 + (py - 25.4) * 0.5)) + 0.7 * Math.max(0, 1 - Math.abs(px - 37 - (py - 25.4) * 0.5) / (2 + (py - 25.4) * 0.5));
          var v = c * (0.25 + 0.75 * noise(px * 0.8, py * 1.9 - t * 1.1)) * Math.max(0, 1 - (py - 25.4) / 14) * 0.75;
          return v > 0.03 ? v : null;
        }, 1, 1, "acc4", 2);
      } else {
        F.shade(30, 25.4, 84, 42, function (px, py) {
          return 0.19 + 0.17 * noise(px * 0.22 + t * 0.28, py * 1.7 + t * 0.06) + 0.3 * Math.max(0, 1 - Math.abs(px - 43) / 10) * Math.max(0, 1 - (py - 25.4) / 7) * noise(px * 0.9, py * 2 - t * 0.9);
        }, 0, 0, "acc5", 2);
      }
      F.line(33, 25.4, 84, 25.4, night ? 0.24 : 0.6, night ? 4 : 0);
      /* la riva: di giorno una fascia di sassi, la notte del collaudo l'acqua è alla strada */
      sh = night ? [[0, 25.6], [33, 25.6], [37.4, 27], [45, 32], [53, 37.4], [62, 40.4], [84, 41.4], [84, 56], [0, 56]] : [[0, 25.6], [33, 25.6], [41, 27], [54, 32], [66, 37.6], [84, 39.6], [84, 56], [0, 56]];
      F.poly(sh, function (px, py) { return night ? 0.08 + 0.06 * hash2(px >> 2, py) : 0.24 + 0.06 * hash2(px >> 2, py) + 0.06 * (py - 25) / 30; }, 0);
      F.path(sh.slice(1, night ? 7 : 6), night ? 0.34 : 0.12, night ? 4 : 0, night ? undefined : { mode: 0 });
      /* la strada */
      F.poly([[31.4, 25.6], [34, 25.6], [52, 56], [12, 56]], night ? 0.025 : 0.13, 0);
      F.line(31.4, 25.6, 12, 56, night ? 0.26 : 0.6, 0); F.line(34, 25.6, 52, 56, night ? 0.26 : 0.6, 0);
      for (i = 0; i < 5; i++) { k = i / 4; y = 29 + k * k * 20; F.line(32.6 - (y - 25.6) * 0.02, y, 32.6 - (y - 25.6 + 1 + k * 2) * 0.02, y + 1 + k * 2, night ? 0.14 : 0.3, 0, { st: 2 }); }
      /* il sentiero che sale alla baracca */
      for (i = 0; i < 13; i++) {
        k = i / 12; x = 10.8 + k * 16.4 + Math.sin(k * 5) * 2.2; y = 20.8 + k * 10.6;
        if (y < 25.6 || night) { pt(F, x, y, night ? 0.3 : 0.62, 0, 2, i % 2 ? 46 : 58); }
        else { pt(F, x, y, 0.1, 0, 0, 58); pt(F, x + 1, y, 0.14, 0, 0, 46); }
      }
      /* la baracca di assi, sopra la strada */
      F.rect(6, 15.4, 14.6, 20, night ? 0.05 : 0.17, 0);
      for (x = 6; x <= 14.6; x += 1.7) { F.line(x, 15.6, x, 20, night ? 0.16 : 0.42, 0, { st: 2 }); }
      F.poly([[4.8, 15.4], [10.3, 12.2], [15.8, 15.4]], night ? 0.04 : 0.12, 0);
      F.path([[4.8, 15.4], [10.3, 12.2], [15.8, 15.4]], night ? 0.36 : 0.85, night ? 0 : 3);
      F.rect(9.6, 17, 11.2, 20, 0.03, 0);
      F.rect(12.4, 16.6, 13.6, 17.6, night ? 0.03 : 0.3, 0);
      pt(F, 11.6, 18.6, hash(Math.floor(t * 1.6)) > 0.45 ? (night ? 0.5 : 1) : 0.3, 3, 0, 42);
      /* la villetta della Società */
      F.rect(61, 36.6, 80, 47, night ? 0.06 : 0.16, 0);
      F.path([[61, 47], [61, 36.6], [80, 36.6], [80, 47]], night ? 0.36 : 0.6, 0);
      F.rect(75, 30.4, 77.4, 34, night ? 0.06 : 0.14, 0); F.path([[75, 34], [75, 30.4], [77.4, 30.4], [77.4, 35]], night ? 0.3 : 0.55, 0);
      F.poly([[59.4, 36.6], [70.5, 30.6], [81.6, 36.6]], night ? 0.04 : 0.11, 0);
      F.path([[59.4, 36.6], [70.5, 30.6], [81.6, 36.6]], night ? 0.42 : 0.9, night ? 0 : 3); F.line(59.4, 36.6, 81.6, 36.6, night ? 0.24 : 0.4, 0);
      for (i = 0; i < 2; i++) {
        x = i ? 74.4 : 63;
        if (night) { F.rect(x, 38.4, x + 3.6, 41.4, 0.09, 5, { st: 4 }); F.path([[x, 38.4], [x + 3.6, 38.4], [x + 3.6, 41.4], [x, 41.4], [x, 38.4]], 0.3, 5); }
        else {
          F.rect(x, 38.4, x + 3.6, 41.4, i ? 0.95 * lit : 0.05, i ? 1 : 4);
          F.line(x + 1.8, 38.4, x + 1.8, 41.4, 0.1, 0, { mode: 0, st: 2 });
          F.line(x - 1, 38.4, x - 1, 41.4, 0.6, 5, { st: 2, mode: 0 }); F.line(x + 4.6, 38.4, x + 4.6, 41.4, 0.6, 5, { st: 2, mode: 0 });
        }
      }
      if (!night) { F.glow(76.2, 40, 6.5, 3.6, 0.32 * lit, 1); F.glow(76, 49.4, 7, 2, 0.16 * lit, 1); }
      F.rect(65.4, 43, 75.6, 43, 0.05, 0);
      F.text(67, 43, "S.I.M.A.", night ? 0.45 + 0.3 * smooth(0.5, 0.9, noise(t * 0.8, 7)) : 0.95, night ? 0 : 3);
      box(F, 68.6, 44.6, 72.4, 47, 0.03, night ? 0.3 : 0.5, 0);
      F.line(57, 47.4, 84, 47.4, night ? 0.2 : 0.14, 0, night ? undefined : { mode: 0 });
      if (!night) { smoke(F, 75.6, 29.6, t, 11, 0.5, 0.34); smoke(F, 77, 29.6, t + 3.3, 9, 0.42, 0.4); }
      /* i paracarri, tra la strada e niente */
      for (i = 0; i < 6; i++) {
        k = i / 5; k = k * k; y = 28 + k * 21.6; x = 34 + (y - 25.6) * 0.592 + 1 + k; u = 1 + k * 4.4;
        F.rect(x, y - u, x + 0.4 + k * 1.8, y, night ? 0.1 : 0.05, 0);
        F.line(x, y - u, x, y, night ? 0.36 : 0.55, 0, { st: 2, mode: 0 });
        F.rect(x, y - u, x + 0.4 + k * 1.8, y - u, night ? 0.5 : 0.9, night ? 0 : 3, { st: 5 });
      }
      cap(F);
    };
  }

  /* ================= IL CORONAMENTO ================= */
  /* lo stesso posto di digaMorto in scene-acqua.js: stessa prospettiva. st.portello: il portello del cunicolo è aperto */
  function diga(night) {
    return function (F, t, st) {
      st = st || {};
      var L = night ? 0.3 : 0.52, i, x, y, k, fire = 0.75 + 0.25 * noise(t * 2.2, 5), yw = night ? 31.4 : 45;
      if (night) { nightSky(F, t, 30, "acc6"); stars(F, t, 44, 0, 1, 84, 19, 5); }
      else { daySky(F, t, 30, "acc7"); }
      /* a sinistra la Marcia, di là dal lago; a destra la spalla della gola */
      K.mountain(F, [[0, 14], [9, 8], [17, 12], [25, 6], [33, 15], [39, 20]], night ? 0.03 : 0.09, night ? 0.3 : 0.52);
      K.mountain(F, [[45, 20], [52, 12], [60, 7], [68, 12], [76, 5], [84, 10]], night ? 0.03 : 0.09, night ? 0.3 : 0.52);
      for (i = 0; i < 22; i++) {
        x = 2 + hash(i + 5) * 33; y = 15.4 + hash(i + 31) * 6; k = yAt([[5, 19.6], [11.6, 15], [17, 18.4], [23.4, 13.4], [31, 19.4]], x);
        if (Math.abs(y - k) < 0.9 || y < k - 3) { continue; }
        if (y < k) { F.line(x, y, x, y - 1.2, night ? 0.08 : 0.3, 0, { st: 2 }); } else { F.line(x, y, x + 1.2, y - 1.1, night ? 0.09 : 0.4, 0, { st: 1 }); }
      }
      F.path([[5, 19.6], [11.6, 15], [17, 18.4], [23.4, 13.4], [31, 19.4]], night ? 0.16 : 0.7, night ? 0 : 3);
      /* il lago a sinistra, a un braccio; il vuoto a destra */
      if (night) { F.shade(0, 22, 40, 56, function (px, py) { var m = 1 - Math.abs(px - 24 + (py - 22) * 0.5) / 7; return 0.04 + 0.07 * noise(px * 0.25 + t * 0.2, py * 1.8) + (m > 0 ? 0.1 * m * noise(px * 0.7, py * 2 - t) : 0); }, 4, 0, "acc8", 3); }
      else { F.shade(0, 22, 40, 56, function (px, py) { return 0.2 + 0.17 * noise(px * 0.25 + t * 0.26, py * 1.8 + t * 0.05); }, 0, 0, "acc9", 2); }
      F.line(0, 22, 38, 22, night ? 0.22 : 0.6, night ? 4 : 0);
      if (night) { F.shade(46, 22, 84, 56, function () { return 0.02; }, 0, 0, "acc10"); }
      else { F.shade(46, 22, 84, 56, function (px, py) { var d = 1 - (py - 22) / 34; return 0.025 + 0.24 * d * d * noise(px * 0.8, py * 0.09); }, 0, 0, "acc11"); }
      /* in fondo, la roccia della spalla sinistra e il portello di ferro */
      F.poly([[35.4, 20.4], [37, 13.6], [40.6, 11], [45.6, 12.4], [48.6, 20.4]], night ? 0.07 : 0.2, 0);
      F.path([[35.4, 20.4], [37, 13.6], [40.6, 11], [45.6, 12.4], [48.6, 20.4]], L, 0);
      if (!night) { F.line(38.4, 14, 37.6, 18.6, 0.36, 0); F.line(45.4, 13.6, 46.6, 18.6, 0.36, 0); }
      if (st.portello) {
        F.rect(40.4, 15.6, 43.6, 20, 0, 0); F.path([[40.4, 20], [40.4, 15.6], [43.6, 15.6], [43.6, 20]], 0.75, 0);
        for (y = 17; y <= 20; y += 1) { pt(F, 42, y, 0.5, 0, 0, 72); }
      } else {
        F.rect(40.4, 15.6, 43.6, 20, night ? 0.14 : 0.28, 0, { st: 4 }); F.path([[40.4, 20], [40.4, 15.6], [43.6, 15.6], [43.6, 20]], night ? 0.4 : 0.03, 0, night ? undefined : { mode: 0 });
        pt(F, 43, 18, night ? 0.5 : 0.8, 0, 0, 42);
      }
      /* il casello del guardiano, sulla spalla dalla parte del lago */
      F.rect(8, 20, 21, 40, night ? 0.06 : 0.15, 0);
      F.path([[8, 40], [8, 20], [21, 20], [21, 40]], night ? 0.34 : 0.55, 0);
      F.rect(17.4, 13, 19.4, 17.4, night ? 0.06 : 0.14, 0); F.path([[17.4, 17], [17.4, 13], [19.4, 13], [19.4, 18.4]], night ? 0.3 : 0.5, 0);
      F.poly([[6.4, 20], [14.5, 13.8], [22.6, 20]], night ? 0.04 : 0.11, 0);
      F.path([[6.4, 20], [14.5, 13.8], [22.6, 20]], night ? 0.42 : 0.9, night ? 0 : 3); F.line(6.4, 20, 22.6, 20, night ? 0.24 : 0.4, 0);
      if (night) {
        box(F, 9.6, 23.6, 13, 27, 0.03, 0.3, 4); F.line(11.3, 23.6, 11.3, 27, 0.2, 0, { st: 2 });
        box(F, 15, 27, 19.6, 40, 0.04, 0.3, 0);
      } else {
        box(F, 9.6, 23.6, 13, 27, 0.05, 0.5, 4); F.line(11.3, 23.6, 11.3, 27, 0.4, 0, { st: 2 });
        /* la porta aperta sulla stufa, e Bepi sulla soglia: berretto di lana, mani in tasca */
        F.rect(15, 27, 19.8, 40, 0.42 * fire, 1); F.path([[15, 40], [15, 27], [19.8, 27], [19.8, 40]], 0.5, 0);
        F.glow(17.4, 34, 7, 6, 0.22 * fire, 1);
        smoke(F, 18.4, 12.4, t, 11, 0.5, 0.3);
      }
      /* il coronamento, in prospettiva */
      F.poly([[39.6, 20], [44.4, 20], [70, 56], [12, 56]], function (px, py) { return (night ? 0.2 : 0.3) + 0.06 * hash2(px >> 1, py) + (night ? 0.05 : 0.07) * (py - 20) / 36; }, 0);
      if (!night) { F.line(41.6, 21, 34, 56, 0.16, 0, { mode: 0 }); F.line(42.6, 21, 50, 56, 0.16, 0, { mode: 0 }); }
      F.poly([[39.6, 20], [37.6, 20], [3, 56], [12, 56]], night ? 0.1 : 0.08, 0); F.line(37.6, 20, 3, 56, night ? 0.4 : 0.62, night ? 0 : 3); F.line(39.6, 20, 12, 56, night ? 0.28 : 0.4, 0);
      F.poly([[44.4, 20], [46.4, 20], [80, 56], [70, 56]], night ? 0.1 : 0.08, 0); F.line(46.4, 20, 80, 56, night ? 0.4 : 0.62, night ? 0 : 3); F.line(44.4, 20, 70, 56, night ? 0.28 : 0.4, 0);
      /* Bepi davanti alla porta: berretto di lana, mani in tasca */
      if (!night) { man(F, 32.4, 45.6, 13.6, { hat: "lana", body: 0.02, rim: 0.02 }); F.line(29, 46, 38, 46.6, 0.14, 0, { mode: 0 }); }
      /* l'asta idrometrica, bianca e nera, col segno rosso del massimo */
      for (y = 27; y < yw; y++) { F.rect(4.4, y, 6.4, y, (y % 2) ? 0.85 : 0.1, (y % 2) ? 3 : 0); }
      F.line(4, 27, 4, yw, 0.4, 0, { st: 2 }); F.line(7, 27, 7, yw, 0.4, 0, { st: 2 });
      F.rect(3.6, 28, 7.4, 28, 1, 2, { st: 4 }); F.text(9, 28, "715", 0.95, 2);
      k = (t * 0.5) % 1;
      F.line(2.6 - k * 2, yw + 0.4, 8.4 + k * 2, yw + 0.4, (night ? 0.6 : 0.8) * (1 - k), night ? 4 : 0, { st: 5 });
      F.line(3.4, yw + 0.4, 7.6, yw + 0.4, night ? 0.5 : 0.75, night ? 4 : 0, { st: 4 });
      if (night) {
        /* la 1100 nera, col motore acceso e i fari */
        F.glow(45, 38.4, 14, 3.4, 0.4, 1);
        F.poly([[41, 31.6], [42.4, 28.6], [47.6, 28.6], [49, 31.6]], 0.03, 0); F.path([[41, 31.6], [42.4, 28.6], [47.6, 28.6], [49, 31.6]], 0.5, 0);
        F.rect(42.8, 29.4, 47.2, 31, 0.1, 4);
        F.rect(39.6, 31.6, 50.4, 35.6, 0.03, 0); F.path([[39.6, 35.6], [39.6, 31.6], [50.4, 31.6], [50.4, 35.6]], 0.5, 0);
        F.rect(43.4, 33, 46.6, 34.6, 0.22, 0, { st: 2 });
        F.rect(40, 36, 41.6, 36.6, 0.03, 0); F.rect(48.4, 36, 50, 36.6, 0.03, 0);
        F.rect(40.4, 33, 41.6, 33.8, 1.25, 1); F.rect(48.4, 33, 49.6, 33.8, 1.25, 1);
        F.glow(41, 33.4, 5.4, 2.8, 0.7, 1); F.glow(49, 33.4, 5.4, 2.8, 0.7, 1);
        for (i = 0; i < 6; i++) { k = (t * 1.4 + i * 1.1) % 6; pt(F, 51.6 + Math.sin(t + i) * 0.8 + k * 0.5, 35.6 - k * 0.8, 0.34 - k * 0.04, 0, 2, i % 2 ? 126 : 39); }
        /* i due riflettori: il coronamento è un palcoscenico */
        F.line(28.5, 10.6, 28.5, 30, 0.4, 0, { st: 2 }); F.line(68, 9.6, 68, 43, 0.42, 0, { st: 2 });
        F.rect(28.4, 10, 31, 10.8, 1.2, 3); F.rect(64.6, 9, 67.4, 9.8, 1.2, 1);
        F.cone(30, 11.2, 15, 47, 47, 0.4 * (0.94 + 0.06 * noise(t * 5, 1)), 3, t);
        F.cone(66, 10.2, 40, 80, 48, 0.42 * (0.94 + 0.06 * noise(t * 4.3, 2)), 1, t);
        F.glow(30, 10.6, 6, 3, 0.8, 3); F.glow(66, 9.6, 6, 3, 0.8, 1);
        F.glow(36, 46, 18, 4.4, 0.24, 3); F.glow(52, 47, 18, 4.4, 0.26, 1);
        /* tre signori del Genio Civile, cappotto e cappello, dalla parte dell'asta; e Morandin, col cappotto chiaro, che non la guarda */
        man(F, 23.6, 45.4, 11, { body: 0.02, rim: 0.02 }); man(F, 30, 43.6, 10.4, { body: 0.02, rim: 0.02 }); man(F, 36.4, 46, 11.4, { body: 0.02, rim: 0.02 });
        pt(F, 26.8 + Math.sin(t * 0.6) * 0.3, 40.4, 0.9, 3, 0, 61);
        man(F, 55.4, 46.8, 12, { body: 0.9, bt: 3, rim: 0.9, rt: 3 });
        F.line(55.4, 37.4, 55.4 + Math.sin(t * 1.3) * 0.5, 41, 1.1, 3, { st: 2, mode: 0 });
      }
      cap(F);
    };
  }

  /* ================= IL CUNICOLO D'ISPEZIONE ================= */
  /* st.tubo: dietro la cassetta del pendolo si vede il tubo portadisegni */
  function cunicolo(F, t, st) {
    st = st || {};
    var cx = 42, cy = 25, S = [1.1, 0.76, 0.52, 0.35, 0.23], i, k, s, hw, yt, ys, yb, l, x, y, a, q;
    var fl = 0.84 + 0.16 * noise(t * 3.1, 7), tr = noise(t * 2.3, 2) - 0.5, sw = Math.sin(t * 0.9) * 1.3, px0 = 59 + sw;
    var DROP = [[19, 9, 44], [36, 15, 36], [48.6, 12, 44], [66, 8, 45], [73, 5, 49]];
    F.shade(0, 0, 84, 56, function (px, py) { return 0.03 + 0.06 * fbm(px * 0.2, py * 0.3); }, 0, 0, "acc12");
    /* la galleria: centine che si allontanano verso il buio */
    for (k = 0; k < S.length; k++) {
      s = S[k]; hw = 38 * s; yt = cy - 22 * s; ys = cy - 10 * s; yb = cy + 24 * s; l = 0.56 - 0.07 * k;
      q = [[cx - hw, yb]];
      for (i = 0; i <= 12; i++) { a = PI - i * PI / 12; q.push([cx + hw * Math.cos(a), ys - (ys - yt) * Math.sin(a)]); }
      q.push([cx + hw, yb]);
      F.path(q, l, 0);
      F.line(cx - hw, yb, cx + hw, yb, l * 0.6, 0);
    }
    F.line(cx - 41.8, 51.4, cx - 8.7, 30.5, 0.3, 0); F.line(cx + 41.8, 51.4, cx + 8.7, 30.5, 0.3, 0);
    F.line(cx - 41.8, 14, cx - 8.7, 22.7, 0.2, 0); F.line(cx + 41.8, 14, cx + 8.7, 22.7, 0.2, 0);
    F.line(cx - 12, 51.4, cx - 2.6, 30.5, 0.2, 0); F.line(cx + 12, 51.4, cx + 2.6, 30.5, 0.2, 0);
    F.ell(cx, cy + 0.6, 8, 4.8, 0, 0);
    /* le crepe, e le spie di vetro: spezzate tutte */
    F.path([[5, 6], [7, 13], [4.6, 20], [8, 27], [6, 34], [9, 42]], 0.6, 0); F.line(7, 13, 10.4, 15, 0.45, 0); F.line(8, 27, 11, 25.6, 0.45, 0);
    F.path([[77, 9], [79.6, 16], [76.6, 23], [80, 31], [78, 38]], 0.5, 0);
    F.text(15, 15, "II", 0.6, 0);
    /* il pendolo: il filo che scende dalla volta, il peso, la cassetta con la scala */
    F.line(59, 0, px0, 34.6, 0.75, 3, { st: 2 });
    F.poly([[px0 - 1.7, 34.6], [px0 + 1.7, 34.6], [px0 + 1.1, 37], [px0, 38.4], [px0 - 1.1, 37]], 0.85, 3);
    pt(F, px0, 38.6, 1, 3, 0, 118);
    box(F, 51.6, 40, 66.4, 43.4, 0.09, 0.62, 1);
    for (x = 53; x <= 65; x += 1) { pt(F, x, 40, 0.8, 3, 0, (Math.round(x) - 59) % 3 === 0 ? 124 : 39); }
    F.line(53.6, 43.6, 53.6, 49, 0.45, 1, { st: 2 }); F.line(64.4, 43.6, 64.4, 49, 0.45, 1, { st: 2 });
    /* la lampada a carburo, posata a terra */
    box(F, 31.6, 43.4, 34.6, 47, 0.06, 0.6, 0); F.rect(32.4, 42.2, 33.8, 43, 0.3, 0);
    F.path([[31.6, 42], [32.2, 40.4], [34, 40.4], [34.6, 42]], 0.5, 0);
    /* l'acqua: una pozza, e le gocce dalla volta */
    F.ell(48.6, 45.4, 5.4, 0.9, 0.16, 4);
    for (i = 0; i < DROP.length; i++) {
      a = ((t * (0.55 + 0.2 * hash(i + 3)) + hash(i + 9)) % 1); y = mix(DROP[i][1], DROP[i][2], a * a);
      if (a < 0.86) { pt(F, DROP[i][0], y, 0.9, 3, 2, a < 0.12 ? 39 : 124); if (a > 0.3) { pt(F, DROP[i][0], y - 1, 0.4, 0, 2, 39); } }
      else { k = (a - 0.86) / 0.14; pt(F, DROP[i][0] - 1 - k * 1.6, DROP[i][2] - k * 0.6, 0.8 * (1 - k), 3, 2, 96); pt(F, DROP[i][0] + 1 + k * 1.6, DROP[i][2] - k * 0.6, 0.8 * (1 - k), 3, 2, 39); pt(F, DROP[i][0], DROP[i][2], 0.7, 3, 2, 95); }
    }
    a = (t * 0.6 + 0.3) % 1; F.line(48.6 - 1 - a * 4, 45.4, 48.6 + 1 + a * 4, 45.4, 0.7 * (1 - a), 4, { st: 5 });
    /* il cerchio bianco della lampada, e basta: fuori dal cerchio il buio, e l'alone che trema */
    k = 1 + 0.035 * Math.sin(t * 7.3) + 0.07 * tr;
    spot(F, 41 + tr * 1.2, 35, 34 * k, 20 * k, 0.16);
    disc(F, 41 + tr * 1.2, 35, 32 * k, 18.6 * k, 0.13 * fl, 3);
    F.ell(cx, cy + 0.6, 7.4, 4.4, 0.02, 0);
    F.glow(34, 40, 17, 10, 0.4 * fl, 3);
    for (i = 0; i < 5; i++) {
      x = [6.8, 7.6, 7.4, 79.2, 79.4][i]; y = [12, 26, 38, 15, 30][i];
      F.line(x - 3.6, y - 0.5, x - 0.7, y - 0.5, 0.6, 3, { st: 4, mode: 0 }); F.line(x + 0.7, y + 0.5, x + 3.6, y + 0.5, 0.6, 3, { st: 5, mode: 0 });
      if (hash(i * 3.3 + Math.floor(t * 1.7)) > 0.72) { pt(F, x - 2, y - 0.5, 1.2, 3, 0, 42); }
    }
    /* il tubo di cartone, tra l'asse e la roccia */
    if (st.tubo) {
      F.line(67.4, 46.4, 71, 34.6, 0.95, 3); F.line(68.6, 46.6, 72.2, 34.8, 0.8, 3); F.line(69.6, 46.6, 73.2, 35, 0.5, 3);
      F.ell(72.2, 34.4, 1.3, 0.6, 0.2, 0); pt(F, 71, 34, 1, 3, 0, 95); pt(F, 72.2, 34, 1, 3, 0, 95); pt(F, 73.2, 34, 1, 3, 0, 95);
    }
    F.ell(35.4, 41.8, 1.3, 0.8, 1.2, 3); pt(F, 36.8 + (Math.floor(t * 6) % 2) * 0.6, 41.4 - (Math.floor(t * 4) % 2) * 0.6, 1.25, 3, 0, 42);
    F.glow(35.6, 41.6, 5, 3, 0.7 * fl, 3);
    cap(F);
  }

  /* ================= IL CENTRALINO ================= */
  var TARGHE = ["MILANO", "GIORNALE", "DIGA", "CANONICA"];
  /* st.cuffia: la cuffia non è più al gancio (ce l'ha in testa Ada) */
  function centralino(F, t, st) {
    st = st || {};
    var i, j, x, y, on, sw = Math.sin(t * 0.9) * 0.7, a, pa = Math.sin(t * PI) * 0.34, TX = [8, 18, 31, 40], CX = [10.5, 21.5, 32.5, 43.5];
    F.shade(0, 0, 84, 56, function (px, py) { return 0.035 + 0.045 * noise(px * 0.13, py * 0.22); }, 0, 0, "acc13");
    F.line(0, 47.4, 84, 47.4, 0.2, 0);
    /* il quadro di noce */
    F.rect(3, 7, 53, 29, 0.08, 1); F.path([[3, 29], [3, 7], [53, 7], [53, 29]], 0.5, 1);
    F.rect(5, 8, 51, 26, 0.035, 1); F.path([[5, 8], [51, 8], [51, 26], [5, 26], [5, 8]], 0.3, 1);
    /* le quattro prese che contano: lampadina, targhetta scritta a mano, presa */
    for (i = 0; i < 4; i++) {
      on = hash(i * 5.3 + Math.floor(t * 0.8 + hash(i + 2) * 4)) > 0.8;
      pt(F, CX[i], 10, on ? 1.1 : 0.3, on ? 1 : 0, 0, on ? 64 : 111);
      if (on) { F.glow(CX[i], 10, 4, 2.2, 0.5, 1); }
      F.rect(TX[i] - 1, 12, TX[i] + TARGHE[i].length, 12, 0.1, 0);
      F.text(TX[i], 12, TARGHE[i], 0.95, 3);
      pt(F, CX[i] - 1, 14, 0.5, 0, 0, 40); pt(F, CX[i], 14, 0.7, 0, 0, 111); pt(F, CX[i] + 1, 14, 0.5, 0, 0, 41);
    }
    /* le sedici case del paese */
    for (j = 0; j < 2; j++) {
      for (i = 0; i < 8; i++) {
        x = 8.5 + i * 5.6; y = 17 + j * 5;
        on = hash(i * 7 + j * 13 + Math.floor(t * 0.7 + hash(i + j * 5) * 4)) > 0.88;
        pt(F, x, y, on ? 1.05 : 0.24, on ? 1 : 0, 0, on ? 64 : 46);
        if (on) { F.glow(x, y, 3.4, 2, 0.45, 1); }
        pt(F, x, y + 2, 0.5, 0, 0, 111);
      }
    }
    /* la mensola, le spine in fila, un cordone infilato */
    for (i = 0; i < 8; i++) { x = 9 + i * 5.6; if (i !== 5) { F.line(x, 27, x, 28, 0.8, 3, { st: 2, mode: 0 }); } }
    F.rect(1.6, 29, 54.4, 29, 0.6, 1, { st: 6 });
    F.rect(3, 30, 53, 35.6, 0.07, 1); F.path([[3, 30], [3, 35.6], [53, 35.6], [53, 30]], 0.4, 1);
    F.path([[37, 29], [38.4 + sw, 33], [42.6 + sw * 0.6, 34.4], [45.6, 30], [42.1, 21]], 0.62, 0);
    F.line(42.1, 19.6, 42.1, 20.8, 1, 3, { st: 2, mode: 0 });
    F.ell(49.4, 32.6, 1.4, 0.9, 0.3, 0); F.line(49.4, 32.6, 50.6 + Math.cos(t * 0.5) * 0.3, 31.4, 0.7, 0);
    F.rect(8, 32, 15, 33.4, 0.05, 0); F.text(9, 33, "PIEVE", 0.6, 0);
    F.line(5, 35.8, 5, 47.4, 0.34, 1, { st: 2 }); F.line(51, 35.8, 51, 47.4, 0.34, 1, { st: 2 });
    for (i = 0; i < 8; i++) { x = 9 + i * 5.6; F.path([[x, 36], [x + 0.7 + sw * 0.4 * (0.6 + 0.4 * hash(i)), 40], [x - 0.9, 43.4]], 0.26, 0); }
    /* la luce, dall'alto */
    F.glow(28, 8, 34, 12, 0.14, 1);
    /* la cuffia al gancio: bachelite e panno, il microfono a cornetto */
    F.line(58.4, 20, 61.6, 20, 0.6, 0, { st: 4 }); pt(F, 60, 21, 0.6, 0, 0, 74);
    if (!st.cuffia) {
      F.path([[56.6, 27.4], [57, 23.6], [60, 21.6], [63, 23.6], [63.4, 27.4]], 0.8, 0);
      F.ell(56.6, 28, 1.4, 1.6, 0.6, 0); F.ell(63.4, 28, 1.4, 1.6, 0.6, 0);
      F.ell(56.6, 28, 0.5, 0.6, 0.1, 0); F.ell(63.4, 28, 0.5, 0.6, 0.1, 0);
      F.path([[56.6, 29.8], [56, 32], [58, 33.6]], 0.6, 0); F.poly([[57.6, 33], [60.4, 32.6], [60.8, 34.6], [58, 34.6]], 0.5, 0);
      F.path([[63.4, 29.8], [64.4 + sw * 0.5, 35], [61 + sw * 0.4, 39.6], [56, 37], [54.6, 33]], 0.34, 0);
    }
    /* la pendola: pochi minuti a mezzanotte */
    box(F, 66, 9.4, 78, 19.6, 0.07, 0.5, 1); F.rect(65, 8.6, 79, 8.6, 0.6, 1, { st: 6 });
    box(F, 68, 19.6, 76, 34, 0.03, 0.42, 1);
    F.ell(72, 14.5, 5.2, 3.4, 0.12, 3);
    for (i = 0; i < 12; i++) { pt(F, 72 + 5.2 * Math.sin(i * PI / 6), 14.5 - 3.5 * Math.cos(i * PI / 6), i % 3 ? 0.5 : 0.95, 3, 0, i % 3 ? 46 : (i % 6 ? 45 : 124)); }
    F.line(72, 14.5, 70.8, 11.8, 1, 3, { mode: 0 }); F.line(72, 14.5, 72, 13, 1, 3, { mode: 0, st: 2 });
    a = Math.floor(t) * PI / 30 - PI / 2;
    pt(F, 72 + 3.6 * Math.cos(a), 14.5 + 2.3 * Math.sin(a), 1.1, 2, 0, 42);
    F.line(72, 20.4, 72 + Math.sin(pa) * 11, 20.4 + Math.cos(pa) * 9.6, 0.6, 3);
    F.ell(72 + Math.sin(pa) * 11.6, 20.4 + Math.cos(pa) * 10.4, 1.6, 1, 0.95, 3);
    F.line(69, 36.6, 69, 34.4, 0.3, 1, { st: 2 }); F.line(75, 36.6, 75, 34.4, 0.3, 1, { st: 2 });
    /* la sedia girevole */
    F.rect(24.6, 34, 35.4, 39.4, 0.12, 0); F.path([[24.6, 39.4], [24.6, 34.6], [26, 33.4], [34, 33.4], [35.4, 34.6], [35.4, 39.4], [24.6, 39.4]], 0.6, 0);
    F.line(27, 39.6, 27, 42, 0.5, 0, { st: 2 }); F.line(33, 39.6, 33, 42, 0.5, 0, { st: 2 });
    F.ell(30, 43, 7.6, 1.3, 0.16, 0); F.path([[22.4, 43], [24.6, 44.2], [30, 44.6], [35.4, 44.2], [37.6, 43]], 0.6, 0); F.path([[22.4, 43], [25, 42], [30, 41.7], [35, 42], [37.6, 43]], 0.4, 0);
    F.line(30, 44.8, 30, 48.4, 0.55, 0, { st: 2 });
    F.line(30, 48.4, 23.4, 50.6, 0.5, 0); F.line(30, 48.4, 36.6, 50.6, 0.5, 0); F.line(30, 48.4, 30, 51.6, 0.5, 0, { st: 2 });
    pt(F, 23, 51, 0.6, 0, 0, 111); pt(F, 37, 51, 0.6, 0, 0, 111);
    cap(F);
  }

  /* ================= IL QUADRO, DA VICINO ================= */
  /* n: la presa scelta (0 Milano, 1 il giornale, 2 la diga, 3 la canonica) */
  function tx(n) {
    return function (F, t) {
      var i, x, w, sw = Math.sin(t * 1.4) * 1.5 + 0.5 * Math.sin(t * 3.1), on = Math.floor(t * 2.5) % 2 === 0, cx = 11 + n * 20.6, d = n === 3 ? -1 : 1;
      F.shade(0, 0, 84, 56, function (px, py) { return 0.04 + 0.035 * noise(px * 0.07, py * 0.6); }, 1, 0, "acc14");
      F.path([[1, 7.4], [83, 7.4]], 0.34, 1); F.line(0, 38, 84, 38, 0.6, 1, { st: 6 });
      F.rect(0, 39, 84, 56, 0.09, 1);
      for (i = 0; i < 4; i++) {
        x = 11 + i * 20.6; w = TARGHE[i].length;
        /* lampadina */
        if (i === n && on) {
          F.glow(x, 12, 15, 9, 0.8, 1); F.glow(x, 24, 13, 9, 0.2, 1);
          F.ell(x, 12, 3.4, 2.1, 1.25, 1);
          pt(F, x - 5, 12, 0.9, 1, 2, 45); pt(F, x + 5, 12, 0.9, 1, 2, 45); pt(F, x - 3.6, 9.6, 0.9, 1, 2, 92); pt(F, x + 3.6, 9.6, 0.9, 1, 2, 47); pt(F, x - 3.6, 14.4, 0.9, 1, 2, 47); pt(F, x + 3.6, 14.4, 0.9, 1, 2, 92);
        } else {
          F.ell(x, 12, 2.7, 1.7, i === n ? 0.3 : 0.1, i === n ? 1 : 0);
          F.path([[x - 2.7, 12], [x - 1.6, 10.4], [x + 1.6, 10.4], [x + 2.7, 12], [x + 1.6, 13.6], [x - 1.6, 13.6], [x - 2.7, 12]], i === n ? 0.6 : 0.4, i === n ? 1 : 0);
          pt(F, x - 1, 11.4, 0.5, 0, 2, 39);
        }
        /* targhetta */
        box(F, x - w / 2 - 1.6, 18, x + w / 2 + 1.6, 20, 0.1, i === n ? 0.6 : 0.36, 0);
        F.text(Math.floor(x - w / 2 + 0.5), 19, TARGHE[i], i === n ? 1.05 : 0.7, 3);
        /* presa */
        F.ell(x, 27, 4.4, 2.6, 0.26, 0); F.ell(x, 27, 3, 1.8, 0.1, 0); F.ell(x, 27, 1.5, 0.9, 0, 0);
        F.path([[x - 4.4, 27], [x - 3, 25], [x, 24.4], [x + 3, 25], [x + 4.4, 27]], 0.75, 0); F.path([[x - 4.4, 27], [x - 3, 29], [x, 29.6], [x + 3, 29], [x + 4.4, 27]], 0.45, 0);
        /* le altre spine, a riposo */
        if (i !== n) {
          F.line(x, 34.6, x, 37.4, 0.85, 3, { st: 2, mode: 0 }); pt(F, x, 34, 0.9, 3, 0, 39);
          box(F, x - 1.4, 40, x + 1.4, 47.6, 0.05, 0.5, 0); F.line(x - 1.4, 42, x + 1.4, 42, 0.5, 0, { mode: 0 });
        } else { F.ell(x, 38, 1.6, 0.5, 0, 0); }
      }
      /* la spina infilata e il cordone, che dondola ancora */
      box(F, cx - 1.6, 27, cx + 1.6, 32.4, 0.3, 0.9, 3); F.line(cx - 1.6, 29, cx + 1.6, 29, 0.9, 3, { mode: 0 });
      F.ell(cx, 27, 1.7, 0.9, 0.85, 3);
      F.path([[cx - 0.5, 32.6], [cx - 1.4 + sw * 0.3, 37], [cx - 3.4 + sw, 45], [cx - 2 + sw * 0.7, 56]], 0.6, 0);
      F.path([[cx + 0.5, 32.6], [cx - 0.4 + sw * 0.3, 37], [cx - 2.4 + sw, 45], [cx - 1 + sw * 0.7, 56]], 0.4, 0);
      /* la mano di Ada sulla spina */
      F.poly([[cx + d * 9, 56], [cx + d * 25, 56], [cx + d * 25, 47], [cx + d * 12.6, 34.6], [cx + d * 6.6, 38.6]], 0.11, 0);
      F.path([[cx + d * 9, 56], [cx + d * 6.6, 38.6], [cx + d * 12.6, 34.6], [cx + d * 25, 47]], 0.5, 0);
      F.line(cx + d * 8, 41.4, cx + d * 15, 37, 0.7, 3); F.line(cx + d * 12, 44, cx + d * 13.2, 45, 0.6, 0);
      F.poly([[cx + d * 3.6, 29], [cx + d * 7.4, 28.4], [cx + d * 11.6, 33], [cx + d * 12, 35.4], [cx + d * 7, 38.4], [cx + d * 3.4, 34.4]], 0.3, 3);
      F.path([[cx + d * 3.6, 29], [cx + d * 7.4, 28.4], [cx + d * 11.6, 33], [cx + d * 12, 35.4], [cx + d * 7, 38.4], [cx + d * 3.4, 34.4]], 0.7, 3);
      for (i = 0; i < 3; i++) {
        F.rect(cx + d * 0.2, 29.4 + i * 1.5, cx + d * 4.4, 29.4 + i * 1.5, 0.5, 3, { st: 4 });
        pt(F, cx - d * 0.6, 29.4 + i * 1.5, 0.8, 3, 0, d > 0 ? 40 : 41);
      }
      F.path([[cx + d * 2.6, 34], [cx - d * 0.6, 33.6], [cx - d * 2.2, 32]], 0.7, 3);
      if (on) { F.glow(cx + d * 5, 31, 9, 6, 0.2, 1); }
      cap(F);
    };
  }

  A.add({ lagoGiorno: lago(false), lago: lago(true), diga: diga(false), digaNotte: diga(true), cunicolo: cunicolo, centralino: centralino,
    tx_milano: tx(0), tx_giornale: tx(1), tx_diga: tx(2), tx_paese: tx(3) });
})();
