/* ==================================================================
   PER TELEFONO: «Acqua Cheta», i quattro momenti (gli occhiali, la
   relazione, l'offerta, quota 715), le tavole dei cinque finali e lo
   schema della Val Sorda, a caratteri colorati.
   Ogni scena è una funzione (F, t, st): F è la griglia di Ascii.Field
   (84 x 56 celle), t il tempo in secondi, st lo stato (solo la mappa
   lo usa). Nel gioco la scena è ritagliata di circa 7 righe sopra e
   sotto: quello che conta sta tra le righe 8 e 48.
   Le celle sono alte quasi il doppio di quanto sono larghe: un cerchio
   si scrive con rx circa 1,7 volte ry.
   Tinte: 0 grigio-azzurro, 1 ambra, 2 rosso (una volta sola per scena),
   3 bianco caldo, 4 blu notte, 5 verde spento.
   Chiavi di cache degli sfondi: prefisso «ad».
   ================================================================== */
(function () {
  "use strict";
  var A = Ascii, K = A.kit, noise = A.noise, fbm = A.fbm, hash = A.hash, clamp = A.clamp, mix = A.mix, smooth = A.smooth;
  var PI = Math.PI;
  /* uno sfondo che non cambia mai si calcola una volta sola */
  var FERMO = 1e9;

  /* ---------- mattoni di questo file ---------- */
  /* un punto, in coordinate di scena */
  function pt(F, x, y, l, tint, mode, ch, st) { F.put(Math.round(F.X(x)), Math.round(F.Y(y)), l, tint, mode || 0, st || 0, ch || 0); }
  /* contorno chiuso */
  function ring(F, p, l, tint) { F.path(p.concat([p[0]]), l, tint); }
  /* ellisse a filo, senza riempimento */
  function oval(F, cx, cy, rx, ry, l, tint) {
    var n = Math.max(10, Math.ceil((rx + ry) * 2.4 * F.s)), i, a;
    for (i = 0; i < n; i++) { a = i / n * 2 * PI; pt(F, cx + rx * Math.cos(a), cy + ry * Math.sin(a), l, tint, 0); }
  }
  /* ellisse a tratti: il filo segue la curva */
  function ovalS(F, cx, cy, rx, ry, l, tint) {
    var n = Math.max(12, Math.ceil((rx + ry) * 1.6)), p = [], i, a;
    for (i = 0; i <= n; i++) { a = i / n * 2 * PI; p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    F.path(p, l, tint, { mode: 0 });
  }
  /* linea tratteggiata lungo una spezzata */
  function dashed(F, p, l, tint) {
    var i, j, n, a, b;
    for (i = 0; i < p.length - 1; i++) {
      a = p[i]; b = p[i + 1]; n = Math.max(2, Math.round(Math.max(Math.abs(b[0] - a[0]) * 0.6, Math.abs(b[1] - a[1])) / 1.5));
      for (j = 0; j < n; j += 2) { F.line(mix(a[0], b[0], j / n), mix(a[1], b[1], j / n), mix(a[0], b[0], (j + 1) / n), mix(a[1], b[1], (j + 1) / n), l, tint); }
    }
  }
  /* fumo: riccioli che salgono e si perdono. o = { v, life, spread, drift, l, tint } */
  function smoke(F, x, y, t, n, o) {
    var i, a, k;
    for (i = 0; i < n; i++) {
      a = (t * o.v + i * o.life / n) % o.life; k = a / o.life;
      pt(F, x + Math.sin(t * 0.9 + i * 1.3) * o.spread * k + (o.drift || 0) * a, y - a, o.l * (1 - k) * Math.min(1, k * 8), o.tint || 0, 2, i % 2 ? 126 : 39);
    }
  }
  /* una fiamma che trema. Restituisce quanto è viva, per l'alone */
  function flame(F, x, y, t, seed) {
    var fl = 0.78 + 0.22 * noise(t * 4.3, seed), j = Math.sin(t * 9 + seed) * 0.7;
    F.ell(x, y, 0.9, 0.8, 1.15 * fl, 1);
    pt(F, x + j, y - 1.2, 0.85 * fl, 1, 0, 39);
    return fl;
  }
  /* una persona in piedi: cappotto, testa, cappello. (x, y) sono i piedi, h l'altezza in righe */
  function fig(F, x, y, h, o) {
    o = o || {};
    var hw = 0.2 * h, l = o.l === undefined ? 0.05 : o.l, tint = o.tint || 0, rim = o.rim || 0.5, rt = o.rtint === undefined ? tint : o.rtint, top = y - 0.8 * h;
    var p = [[x - hw * 1.15, y], [x - hw, top + 0.08 * h], [x - hw * 0.5, top], [x + hw * 0.5, top], [x + hw, top + 0.08 * h], [x + hw * 1.15, y]];
    F.poly(p, l, tint); F.path(p, rim, rt);
    F.ell(x, y - 0.875 * h, 0.1 * h, 0.075 * h, o.face === undefined ? 0.3 : o.face, 3);
    if (o.hat !== false) {
      F.rect(x - 0.1 * h, y - h, x + 0.1 * h, y - 0.95 * h, 0.03, 0);
      F.line(x - 0.1 * h, y - h - 0.2, x + 0.1 * h, y - h - 0.2, rim * 0.8, 0, { st: 5 });
      F.line(x - 0.21 * h, y - 0.94 * h, x + 0.21 * h, y - 0.94 * h, rim, 0, { st: 6, mode: 0 });
    }
  }
  /* le luci si sommano: qui si ferma la somma */
  function cap(F) { var l = F.lum, i, n = l.length; for (i = 0; i < n; i++) { if (l[i] > 1.3) { l[i] = 1.3; } } }
  function scene(fn) { return function (F, t, st) { fn(F, t || 0, st || {}); cap(F); }; }
  /* la crepa a forma di M, dentro un riquadro */
  function crepa(F, x0, y0, x1, y1, l, tint) {
    var w = x1 - x0, h = y1 - y0;
    F.path([[x0, y1], [x0 + w * 0.24, y0 + h * 0.22], [x0 + w * 0.46, y0 + h * 0.8], [x0 + w * 0.7, y0], [x1, y0 + h * 0.9]], l, tint || 0);
  }

  /* ================= GLI OCCHIALI DI MALAN ================= */
  /* il tavolo del casello, da sopra: gli occhiali, la lampada a carburo, la mano di Bepi col mazzo */
  function occhiali(F, t) {
    var k = 0.5 + 0.5 * Math.sin(t * 0.55), hx = 61 + 3.4 * k, hy = 41.4 + 0.5 * k, fl, i, c, L = [[24, 26], [40, 27.6]], q;
    F.shade(0, 0, 84, 56, function (px, py) { return 0.035 + 0.05 * noise(px * 0.07, py * 1.3); }, 1, 0, "ad1", FERMO);
    for (i = 0; i < 4; i++) { F.line(0, 8 + i * 13, 84, 8 + i * 13, 0.08, 1, { st: 4 }); }
    /* la lampada a carburo: il serbatoio, la parabola, la fiamma */
    fl = 0.78 + 0.22 * noise(t * 4.3, 7);
    F.glow(58, 15, 46, 26, 0.3 * fl, 1); F.glow(57, 15, 14, 7.6, 0.5 * fl, 1);
    F.rect(65, 10, 72, 19, 0.1, 0); ring(F, [[65, 10], [72, 10], [72, 19], [65, 19]], 0.55, 0);
    F.line(65.6, 13, 71.4, 13, 0.3, 0); F.line(65.6, 16.4, 71.4, 16.4, 0.3, 0);
    F.rect(67, 7.6, 70, 9.4, 0.14, 0); F.line(67, 7.4, 70, 7.4, 0.5, 0, { st: 5 });
    F.line(62.6, 14.6, 65, 14.6, 0.5, 0);
    F.ell(61, 14.6, 2.2, 2.6, 0.55 * fl, 3); oval(F, 61, 14.6, 2.2, 2.6, 0.95, 3);
    flame(F, 57.4, 14.6, t, 7);
    /* gli occhiali tondi, aperti sul legno: le lenti prendono la luce e la buttano sul tavolo */
    F.line(18, 24.6, 13.6, 15, 0.6, 0); F.line(13.6, 15, 15.6, 13.8, 0.6, 0);
    F.line(46, 26.2, 50.4, 17, 0.6, 0); F.line(50.4, 17, 48.4, 15.8, 0.6, 0);
    for (i = 0; i < 2; i++) {
      c = L[i];
      F.glow(c[0] - 6, c[1] + 4.2, 6, 2.6, 0.34 * fl, 1);
      F.ell(c[0], c[1], 6.2, 3.7, 0.1, 4);
      F.ell(c[0] + 2.2, c[1] - 1.5, 2.6, 1, 0.8 * fl, 3);
      pt(F, c[0] - 2.6, c[1] + 1.6, 0.4 * fl, 3, 0, 39);
      ovalS(F, c[0], c[1], 6.4, 3.8, 0.72, 3);
    }
    F.path([[30.4, 26.2], [32, 25.2], [33.6, 26.6]], 0.75, 0);
    /* il berretto, posato */
    F.poly([[7, 44.4], [26, 45.4], [23, 49], [10, 48.6]], 0.035, 0); F.path([[7, 44.4], [10, 48.6], [23, 49], [26, 45.4]], 0.36, 0);
    F.ell(16.6, 42, 10, 4.2, 0.08, 0); ovalS(F, 16.6, 42, 10, 4.2, 0.46, 0);
    ovalS(F, 16.6, 41.6, 5.4, 2, 0.2, 0);
    pt(F, 16.6, 45, 0.8, 1, 0, 43);
    /* la mano di Bepi, grossa, che posa il mazzo */
    q = [[84, 35.6], [hx + 6, hy - 3.2], [hx + 7, hy + 4.6], [84, 52]];
    F.poly(q, 0.07, 0); F.path(q, 0.42, 0);
    F.line(hx + 9.4, hy - 2.6, hx + 10.6, hy + 5.4, 0.3, 0);
    q = [[hx + 6, hy - 3.2], [hx - 3, hy - 3.8], [hx - 8, hy - 2.6], [hx - 9.6, hy - 0.8], [hx - 9.2, hy + 1.2], [hx - 7.4, hy + 2.6], [hx - 2, hy + 3.8], [hx + 7, hy + 4.6]];
    F.poly(q, 0.3, 3); F.path(q, 0.72, 3);
    for (i = 0; i < 3; i++) { F.line(hx - 8.6, hy - 1.6 + i * 1.3, hx - 3.6, hy - 1.9 + i * 1.5, 0.1, 0, { mode: 0 }); }
    F.line(hx - 3, hy - 3.8, hx + 1, hy - 1.2, 0.1, 0, { mode: 0 });
    /* l'anello, le chiavi, il cartellino */
    F.line(hx - 14.6, hy + 2, hx - 22, hy + 5.4, 0.7, 0); F.line(hx - 22, hy + 5.4, hx - 22, hy + 6.8, 0.7, 0, { st: 2 }); F.line(hx - 20, hy + 4.6, hx - 20, hy + 5.8, 0.7, 0, { st: 2 });
    F.line(hx - 13.2, hy + 2.8, hx - 17.4, hy + 7.6, 0.6, 0); F.line(hx - 17.4, hy + 7.6, hx - 15.6, hy + 8, 0.6, 0);
    ovalS(F, hx - 12.4, hy + 1, 3.2, 1.9, 0.95, 1);
    F.rect(hx - 12, hy + 4, hx - 8, hy + 4, 0.04, 0); F.text(hx - 11.4, hy + 4, "CUN", 0.8, 3);
    pt(F, hx - 23, hy + 4.4, 0.4 + 0.8 * Math.pow(Math.max(0, Math.sin(t * 2.3)), 6), 3, 2, 42);
  }

  /* ================= LA RELAZIONE ================= */
  /* nel cunicolo: il tubo stappato, i fogli, la curva che sale, il pendolo sopra */
  function relazione(F, t) {
    var sw = 3.4 * Math.sin(t * 1.25), fl, i, q, pts = [], P = [[21, 22.4], [69, 20], [72, 45], [24, 48.4]], x, y, ph, d;
    F.shade(0, 0, 84, 56, function (px, py) { return 0.03 + 0.07 * fbm(px * 0.09, py * 0.16); }, 0, 0, "ad2", FERMO);
    F.path([[4, 0], [8, 10], [6, 18], [11, 27]], 0.16, 0); F.path([[80, 0], [76.4, 9], [79, 17]], 0.16, 0); F.path([[30, 0], [32, 7], [29, 13]], 0.12, 0); F.path([[10, 56], [15, 51], [13, 49]], 0.12, 0);
    fl = 0.8 + 0.2 * noise(t * 4.3, 3);
    F.glow(74, 37, 46, 25, 0.4 * fl, 1);
    /* il tubo portadisegni, e il tappo */
    q = [[1, 42.6], [18.6, 35.6], [20.8, 41.2], [3.2, 48.6]];
    F.poly(q, 0.13, 3); ring(F, q, 0.62, 3); F.line(3, 44.4, 18, 38.4, 0.3, 3);
    F.ell(19.8, 38.4, 1.3, 2.8, 0.02, 0); ovalS(F, 19.8, 38.4, 1.5, 2.9, 0.7, 3);
    F.ell(10, 52.4, 2.8, 1.3, 0.1, 0); ovalS(F, 10, 52.4, 2.8, 1.3, 0.5, 0);
    /* i fogli srotolati: più chiari verso la lampada */
    F.poly([[22.4, 23.6], [70.4, 21.2], [73.4, 46.2], [25.4, 49.6]], 0.015, 0);
    F.poly(P, function (cx) { return 0.08 + 0.08 * fl * clamp((cx - 24) / 50, 0, 1); }, 3);
    ring(F, P, 0.62, 3);
    F.line(23.2, 22.6, 26.2, 48.2, 0.3, 3); F.line(67, 20.4, 70, 44.8, 0.3, 3);
    F.text(28, 25, "QUOTA 715", 1.05, 3);
    F.line(28, 26.6, 36.6, 26.6, 0.4, 3, { st: 4 });
    for (i = 0; i < 3; i++) { F.line(28, 28.6 + i * 1.6, 44 - i * 4, 28.6 + i * 1.6, 0.24, 0, { st: 4 }); }
    /* gli assi, le tacche, la data dell'ultima lettura */
    F.line(31, 30, 32, 44.4, 0.5, 0); F.line(32, 44.4, 66, 42.6, 0.5, 0);
    for (i = 0; i < 6; i++) { pt(F, 37 + i * 5, 44.9 - i * 0.26, 0.5, 0, 0, 39); }
    for (i = 0; i < 4; i++) { pt(F, 30.4 + i * 0.26, 41 - i * 3.4, 0.5, 0, 0, 45); }
    /* la curva: piatta per mesi, poi su, ripida */
    for (i = 0; i <= 26; i++) { q = i / 26; pts.push([34 + q * 29, 43.2 - q * 1.6 - 14.6 * q * q * q * q]); }
    F.path(pts, 0.95, 2);
    for (y = 29; y < 43; y += 1) { pt(F, 63, y, 0.4, 0, 2, 58); }
    q = 0.5 + 0.5 * Math.sin(t * 0.7); q = Math.pow(q, 0.6);
    x = 34 + q * 29; y = 43.2 - q * 1.6 - 14.6 * q * q * q * q;
    pt(F, x, y, 1.2, 2, 0, 111); F.glow(x, y, 4.4, 2.4, 0.4, 2);
    /* la lampada */
    F.rect(77, 35, 82, 45, 0.1, 0); ring(F, [[77, 35], [82, 35], [82, 45], [77, 45]], 0.5, 0); F.rect(78.6, 32.4, 80.4, 34.6, 0.14, 0); F.line(78.6, 32.2, 80.4, 32.2, 0.5, 0, { st: 5 });
    F.ell(75.6, 38, 1.4, 2.2, 0.55 * fl, 3); oval(F, 75.6, 38, 1.4, 2.2, 0.95, 3);
    flame(F, 73, 38, t, 3); F.glow(73, 38, 12, 6.4, 0.5 * fl, 1);
    /* il filo del pendolo, col peso */
    x = 52 + sw;
    F.line(52, 0, x, 13, 0.6, 0);
    q = [[x - 1.8, 13], [x + 1.8, 13], [x + 1.3, 16.4], [x, 18.4], [x - 1.3, 16.4]];
    F.poly(q, 0.1, 0); ring(F, q, 0.75, 0); F.line(x + 1.8, 13, x + 1.3, 16.4, 0.9, 1);
    /* le gocce, lungo la roccia */
    for (i = 0; i < 2; i++) {
      x = i ? 79 : 7; d = i ? 26 : 33; ph = (t * 0.42 + i * 0.55) % 1;
      if (ph < 0.7) { y = (ph / 0.7); pt(F, x, y * y * d, 0.7, 4, 2, 39); }
      else { q = (ph - 0.7) / 0.3; oval(F, x, d + 0.6, 1 + 3 * q, 0.5 + 1.1 * q, 0.6 * (1 - q), 4); }
    }
  }

  /* ================= L'OFFERTA ================= */
  /* il coronamento al tramonto: Morandin sbarra il passo, l'avvocato due passi dietro, l'automobile più in là */
  function offerta(F, t) {
    var i, x, y, q, nx, ny;
    /* il cielo a bande, e l'ultimo chiarore */
    F.shade(0, 0, 84, 22, function (px, py) { var b = 0.5 + 0.5 * Math.sin(py * 1.25 + 2.4 * noise(px * 0.04 + t * 0.04, py * 0.3)); return 0.035 + 0.11 * b * smooth(0, 20, py) + 0.05 * noise(px * 0.07 - t * 0.06, py * 0.6); }, 4, 0, "ad3", 3);
    F.shade(0, 13, 84, 22, function (px, py) { var k = smooth(13, 22, py) * Math.max(0, 1 - Math.abs(px - 42) / 46); return 0.72 * k * k * (0.8 + 0.2 * noise(px * 0.14 + t * 0.07, py * 0.8)); }, 1, 1, "ad4", 3);
    K.mountain(F, [[0, 12], [8, 8], [16, 13], [27, 17], [37, 22]], 0.03, 0.36);
    K.mountain(F, [[47, 22], [57, 15.4], [66, 10], [74, 13.4], [84, 8]], 0.03, 0.36);
    /* il lago da una parte, il vuoto dall'altra */
    F.shade(0, 22, 42, 56, function (px, py) { return 0.05 + 0.08 * noise(px * 0.25 + t * 0.3, py * 1.8) + 0.3 * Math.max(0, 1 - Math.abs(px - 36) / (3 + (py - 22) * 0.8)) * Math.max(0, 1 - (py - 22) / 16) * noise(px * 0.7, py * 2 + t * 1.1); }, 4, 0, "ad5", 2);
    F.line(0, 22, 39, 22, 0.24, 4);
    for (i = 0; i < 7; i++) { pt(F, 30 + hash(i + 2) * 8 + Math.sin(t * 0.8 + i) * 1.2, 23 + i * 1.5, 0.55 - i * 0.05, 1, 2, 45); }
    F.shade(42, 22, 84, 56, function (px, py) { return 0.02 + (noise(px * 0.9, py * 0.07) > 0.72 ? 0.05 : 0); }, 0, 0, "ad6", FERMO);
    pt(F, 75, 43, 0.5 + 0.3 * noise(t * 2, 5), 1, 0, 46); pt(F, 78, 45, 0.4, 1, 0, 46);
    /* il coronamento, in prospettiva */
    F.poly([[40, 22], [44, 22], [72, 56], [12, 56]], function (cx, cy) { return 0.16 + 0.06 * noise(cx * 0.4, cy * 0.5) + 0.05 * (cy - 22) / 34; }, 0);
    for (i = 0; i < 5; i++) { y = 24.6 + i * i * 1.9; F.line(40 - 28 * (y - 22) / 34, y, 44 + 28 * (y - 22) / 34, y, 0.09, 0, { mode: 0, st: 4 }); }
    F.poly([[40, 22], [38.2, 22], [3, 56], [12, 56]], 0.08, 0); F.line(38.2, 22, 3, 56, 0.42, 0); F.line(40, 22, 12, 56, 0.28, 0);
    F.poly([[44, 22], [45.8, 22], [81, 56], [72, 56]], 0.08, 0); F.line(45.8, 22, 81, 56, 0.42, 0); F.line(44, 22, 72, 56, 0.28, 0);
    /* l'automobile nera, in fondo */
    F.rect(40.4, 23.2, 45.6, 25, 0.025, 0); F.rect(41.6, 22, 44.4, 23, 0.025, 0);
    F.path([[40.4, 25], [40.4, 23.2], [41.6, 23.2], [41.6, 22], [44.4, 22], [44.4, 23.2], [45.6, 23.2], [45.6, 25]], 0.46, 0);
    pt(F, 42.4, 22.6, 0.7, 1, 0, 61); pt(F, 43.6, 22.6, 0.7, 1, 0, 61);
    pt(F, 41, 25.4, 0.4, 0, 0, 111); pt(F, 45, 25.4, 0.4, 0, 0, 111);
    /* l'avvocato, con la cartella */
    fig(F, 50, 34, 9, { l: 0.04, rim: 0.62, face: 0.3 });
    F.rect(52.2, 31, 54, 32.8, 0.05, 0); ring(F, [[52.2, 31], [54, 31], [54, 32.8], [52.2, 32.8]], 0.7, 0);
    /* Morandin: cappotto chiaro, cappello, la sciarpa bianca nel vento */
    fig(F, 43, 41, 14, { l: 0.4, tint: 3, rim: 0.75, face: 0.3 });
    F.line(43, 31, 43, 41, 0.2, 3, { mode: 0, st: 2 });
    F.line(41.6, 29.6, 44.4, 29.6, 1.1, 3, { mode: 0, st: 6 });
    q = [];
    for (i = 0; i <= 8; i++) { nx = 44.4 + i * 1.25; ny = 29.6 - i * 0.12 + 1.3 * Math.sin(t * 4.6 - i * 0.85) * (i / 8); q.push([nx, ny]); }
    F.path(q, 1.05, 3); pt(F, nx + 1, ny + 0.4 * Math.sin(t * 4.6), 0.8, 3, 2, 126);
    F.line(46.2, 41, 47.2 + 0.6 * Math.sin(t * 3.1), 39.4, 0.6, 3);
    /* Ada, di spalle, col tubo sotto il braccio */
    K.ada(F, 20, 56, 1.2, 1, 0.6);
    q = [[22, 47.6], [36.4, 40.4], [37.4, 42.6], [23, 50]];
    F.poly(q, 0.3, 3); ring(F, q, 0.72, 3); F.ell(36.9, 41.5, 0.7, 1.2, 0.03, 0);
    /* il vento */
    F.snow(t, 22, 0.5, 0.3, 31, { wind: 15, sway: 0.4, ch: "-~'" });
  }

  /* ================= QUOTA 715 ================= */
  /* la notte del collaudo: l'asta, l'acqua che sale una riga alla volta, il riflettore, Morandin che guarda */
  function quota(F, t) {
    var P = 39, ph = ((t % P) + P) % P, wy = 36 - Math.min(12, Math.floor(ph / 3)), fade = smooth(0, 1.6, ph) * (1 - smooth(P - 1.6, P, ph)), i, y, m, hot = 0.75 + 0.25 * Math.sin(t * 2.6), under;
    var NUM = [[14, "715"], [24, "710"], [34, "705"], [44, "700"]];
    F.shade(0, 0, 84, 56, function (px, py) { return 0.03 + 0.04 * fbm(px * 0.05 + t * 0.01, py * 0.1); }, 4, 0, "ad7");
    for (i = 0; i < 22; i++) { pt(F, hash(i * 3.3 + 1) * 54, 2 + hash(i * 5.1 + 2) * 12, hash(i + Math.floor(t * 1.3 + hash(i) * 4)) > 0.3 ? 0.45 : 0.18, 0, 2, 46); }
    K.mountain(F, [[0, 21], [9, 16], [19, 19], [31, 14], [43, 18], [54, 22]], 0.03, 0.26);
    /* la diga: il paramento, il coronamento, la ringhiera */
    F.rect(54, 20, 84, 56, 0.1, 0);
    for (y = 25; y < 56; y += 6) { F.line(54, y, 84, y, 0.2, 0, { st: 4 }); }
    for (i = 0; i < 3; i++) { F.line(63 + i * 9, 20, 63 + i * 9, 56, 0.16, 0, { st: 2 }); }
    F.line(54, 20, 54, 56, 0.46, 0, { st: 2 });
    /* Morandin, di profilo, guarda l'acqua */
    fig(F, 72, 19, 8, { l: 0.34, tint: 3, rim: 0.7, face: 0.3 });
    F.line(69.4, 11.5, 71, 11.5, 0.7, 0, { st: 6 }); pt(F, 70.6, 12.4, 0.5, 3, 0, 60);
    for (i = 0; i < 10; i++) { F.line(56 + i * 3, 16.6, 56 + i * 3, 19, 0.3, 0, { st: 2 }); }
    F.line(54, 16.2, 84, 16.2, 0.46, 0);
    F.rect(52.6, 19.2, 84, 20, 0.36, 0, { st: 6 });
    /* il riflettore sul suo palo */
    F.line(60, 9.6, 60, 19, 0.42, 0, { st: 2 });
    F.poly([[57, 8], [61.6, 8.6], [61.6, 10.6], [57.6, 11.4]], 0.16, 0); F.path([[57, 8], [61.6, 8.6], [61.6, 10.6], [57.6, 11.4]], 0.5, 0);
    /* l'asta idrometrica: tacche a ogni metro, numeri ogni cinque */
    F.rect(20, 0, 27, 56, 0.07, 3);
    for (y = 0; y < 56; y += 2) {
      m = (y - 14) % 10 === 0;
      F.line(20.6, y, m ? 26.4 : (y % 4 ? 22.6 : 24), y, m ? 0.85 : 0.5, 3, { st: m ? 6 : 4 });
      if (y % 4 === 0) { F.rect(20.6, y + 1, 22, y + 1, 0.4, 3); }
    }
    F.line(20, 0, 20, 56, 0.6, 3, { st: 2, mode: 0 }); F.line(27, 0, 27, 56, 0.6, 3, { st: 2, mode: 0 });
    for (i = 1; i < 4; i++) { if (NUM[i][0] < wy) { F.line(27.8, NUM[i][0], 29, NUM[i][0], 0.4, 0); F.text(30, NUM[i][0], NUM[i][1], 0.7, 0); } }
    /* il fascio, fino all'acqua */
    F.cone(57, 10, 4, 46, wy, 0.5, 1, t);
    F.glow(57.2, 9.8, 5, 2.6, 0.8, 1); F.ell(57, 9.8, 0.8, 1.3, 1.2, 1);
    /* 715: la quota del collaudo */
    F.rect(29, 12.6, 35, 15.4, 0.03, 0); ring(F, [[29, 12.6], [35, 12.6], [35, 15.4], [29, 15.4]], 0.9 * hot, 1);
    F.line(27.8, 14, 28.6, 14, 0.9, 1); F.text(31, 14, "715", 1.15, 1); F.glow(32, 14, 8, 3.6, 0.3 * hot, 1);
    /* l'acqua nera, che sale */
    F.shade(0, wy, 53.4, 56, function (px, py) {
      return 0.04 + 0.08 * noise(px * 0.25 + t * 0.25, py * 1.7 - t * 0.12) + 0.34 * Math.max(0, 1 - Math.abs(px - 25) / (9 + (py - wy) * 1.6)) * Math.max(0, 1 - (py - wy) / 14) * noise(px * 0.7, py * 2.2 + t * 1.3);
    }, 4, 0, "ad8", 2);
    for (y = wy + 1; y < 56; y += 1) {
      under = Math.round(Math.sin(t * 1.6 + y * 0.9) * 0.7);
      F.rect(20 + under, y, 27 + under, y, 0.05, 4);
      if (y % 2 === 0) { F.line(20.6 + under, y, ((y - 14) % 10 === 0 ? 26.4 : 23) + under, y, 0.24, 4, { st: 4 }); }
    }
    for (i = 1; i < 4; i++) { if (NUM[i][0] > wy) { F.text(30, NUM[i][0], NUM[i][1], 0.26, 4); } }
    F.line(0, wy, 53.4, wy, 0.34, 4, { mode: 0 });
    F.line(18, wy, 29, wy, 0.9, 1, { mode: 0 });
    F.glow(25, wy + 1.4, 22, 3.2, 0.36, 1);
    for (i = 0; i < 6; i++) { pt(F, 12 + hash(i + 4) * 28 + Math.sin(t * 1.1 + i * 2) * 1.6, wy + 1 + (i % 3), 0.7, 1, 2, 126); }
    /* la notte ricomincia: buio, e l'acqua è di nuovo bassa */
    F.dim(-60, -60, 160, 160, fade);
  }

  /* ================= FINALE: LA PRATICA ================= */
  /* Milano: una scrivania, un termosifone, la nebbia. E una pratica chiusa */
  function finPratica(F, t) {
    var i, x, lamp = 0.86 + 0.14 * noise(t * 1.7, 4), a, q, em;
    F.shade(0, 0, 84, 46, function (px, py) { return 0.035 + 0.035 * noise(px * 0.14, py * 0.22); }, 0, 0, "ad9", FERMO);
    F.shade(0, 46, 84, 56, function (px, py) { return 0.05 + 0.04 * noise(px * 0.2, py * 1.6); }, 0, 0, "ad10", FERMO);
    F.line(0, 46, 84, 46, 0.18, 0);
    /* la finestra: nebbia e tetti */
    F.setClip(8, 8, 38, 29);
    F.shade(8, 8, 38, 29, function (px, py) { return 0.1 + 0.2 * fbm(px * 0.06 + t * 0.035, py * 0.14 - t * 0.008); }, 0, 0, "ad11", 3);
    q = [[8, 29.6], [8, 24], [13, 21], [18, 24], [18, 22.6], [24, 22.6], [24, 25], [29.6, 20.4], [35, 24], [38, 23.4], [38, 29.6]];
    F.poly(q, 0.035, 0); F.path(q.slice(1, 10), 0.3, 0);
    F.rect(14.6, 18.6, 15.6, 21.6, 0.035, 0); F.line(14.6, 18.4, 15.6, 18.4, 0.3, 0, { st: 5 });
    F.line(21, 17.6, 21, 22.6, 0.26, 0, { st: 2 }); F.line(19.6, 18.6, 22.4, 18.6, 0.26, 0);
    F.rect(31, 16.6, 32.4, 22, 0.035, 0); F.line(31, 16.4, 32.4, 16.4, 0.3, 0, { st: 5 });
    pt(F, 27.4, 26.4, 0.5 + 0.25 * noise(t * 1.1, 8), 1, 0, 35);
    /* la nebbia passa anche davanti ai tetti */
    for (i = 0; i < 16; i++) { x = 8 + ((hash(i + 3) * 30 + t * (0.5 + 0.4 * hash(i + 9))) % 30); pt(F, x, 20 + hash(i + 5) * 9, 0.16 + 0.1 * Math.sin(t * 0.6 + i), 0, 2, i % 2 ? 126 : 45); }
    F.setClip();
    ring(F, [[8, 8], [38, 8], [38, 29], [8, 29]], 0.6, 0);
    F.line(23, 8, 23, 29, 0.46, 0, { st: 2, mode: 0 }); F.line(8, 17, 38, 17, 0.4, 0, { mode: 0 });
    F.rect(6.6, 29.8, 39.4, 30.4, 0.36, 0, { st: 6 });
    /* il termosifone, e il caldo che sale */
    for (x = 10; x <= 36; x += 2.6) { F.line(x, 34.6, x, 43.4, 0.3, 0, { st: 2 }); }
    F.line(9.4, 34, 36.6, 34, 0.44, 0); F.line(9.4, 44, 36.6, 44, 0.36, 0);
    F.path([[36.6, 42], [38.6, 42], [38.6, 46]], 0.3, 0);
    for (i = 0; i < 3; i++) { smoke(F, 14 + i * 9, 33.4, t + i * 1.7, 3, { v: 0.8, life: 3, spread: 0.9, l: 0.2 }); }
    /* l'orologio a muro */
    F.ell(57, 16, 4.4, 2.6, 0.03, 0); ovalS(F, 57, 16, 4.4, 2.6, 0.46, 0);
    a = Math.floor(t) * 2 * PI / 60; F.line(57, 16, 57 + 3.4 * Math.sin(a), 16 - 2 * Math.cos(a), 0.6, 0); F.line(57, 16, 58.6, 15.2, 0.4, 0);
    /* la scrivania */
    F.poly([[41, 38], [84, 38], [84, 44.6], [37, 44.6]], 0.08, 1);
    F.line(41, 38, 84, 38, 0.26, 1); F.rect(37, 44.8, 84, 45.6, 0.4, 1, { st: 6 }); F.rect(39, 46, 84, 56, 0.06, 1);
    /* la lampada da tavolo, verde */
    F.ell(45.4, 39.6, 2.6, 0.8, 0.3, 5); F.line(45.4, 39, 45.4, 32, 0.46, 5, { st: 2 });
    F.cone(45.4, 32.6, 37, 63, 44, 0.3 * lamp, 1, t);
    F.glow(45.4, 32.2, 6, 3, 0.7 * lamp, 1); F.glow(52, 41.4, 15, 3.6, 0.3 * lamp, 1);
    F.poly([[41.2, 31.6], [49.6, 31.6], [47.6, 28.4], [43.2, 28.4]], 0.2, 5); ring(F, [[41.2, 31.6], [49.6, 31.6], [47.6, 28.4], [43.2, 28.4]], 0.55, 5);
    F.rect(43.4, 32, 47.4, 32.2, 1.15 * lamp, 1);
    /* la pratica, chiusa, col timbro */
    q = [[49, 39], [63, 39], [62.4, 43.8], [47.8, 43.8]];
    F.poly(q, 0.13, 3); ring(F, q, 0.75, 3);
    F.text(50, 40, "MALAN", 0.95, 3);
    ring(F, [[53.6, 41], [61.4, 41], [61.4, 43], [53.6, 43]], 0.7, 2); F.text(55, 42, "CHIUSA", 1.05, 2);
    /* Ada, seduta, di spalle */
    q = [[62.6, 56], [63.6, 45.6], [67.6, 42.6], [76.4, 42.6], [80.4, 45.6], [81.4, 56]];
    F.poly(q, 0.12, 0); F.path(q, 0.5, 0);
    F.rect(70.6, 40.6, 73.4, 42.6, 0.2, 3);
    F.ell(72, 38.2, 3.3, 2.9, 0.06, 0); ovalS(F, 72, 38.2, 3.3, 2.9, 0.55, 0); F.ell(72, 35.2, 1.8, 1, 0.06, 0); ovalS(F, 72, 35.2, 1.8, 1, 0.5, 0);
    F.path([[67.6, 42.6], [63.6, 45.6], [63.2, 49]], 0.75 * lamp, 1); F.path([[69.2, 39.8], [68.7, 38.2], [69.4, 36.4]], 0.7 * lamp, 1);
    F.rect(64.6, 48, 79.4, 56, 0.06, 1); F.path([[64.6, 56], [64.6, 48], [79.4, 48], [79.4, 56]], 0.4, 1);
    for (x = 67.6; x < 79; x += 3) { F.line(x, 48.6, x, 56, 0.22, 1, { st: 2 }); }
    /* la sigaretta */
    F.line(80.4, 45.6, 82, 42.4, 0.4, 0); F.line(81.6, 41.8, 83, 41.2, 0.8, 3);
    em = 0.6 + 0.5 * Math.pow(Math.max(0, Math.sin(t * 0.9)), 4);
    pt(F, 83, 41, em, 1, 0, 42); F.glow(83, 41, 3, 1.6, 0.3 * em, 1);
    smoke(F, 82.4, 40, t, 10, { v: 1.2, life: 15, spread: 2.6, drift: -0.28, l: 0.42 });
  }

  /* ================= FINALE: IL POSTO ================= */
  /* la Direzione lavori: il plastico sotto vetro, la targhetta nuova, il lago pieno fino all'orlo */
  function finPosto(F, t) {
    var i, x, sw = 0.5 * Math.sin(t * 0.8), lamp = 0.88 + 0.12 * noise(t * 1.5, 6), q;
    F.shade(0, 0, 84, 44, function (px, py) { return 0.035 + 0.035 * noise(px * 0.14, py * 0.22); }, 0, 0, "ad12", FERMO);
    F.shade(0, 44, 84, 56, function (px, py) { return 0.05 + 0.04 * noise(px * 0.2, py * 1.6); }, 0, 0, "ad13", FERMO);
    F.line(0, 44, 84, 44, 0.2, 0);
    /* la porta, con la targhetta */
    F.rect(5, 9, 21, 44, 0.06, 1); F.path([[5, 44], [5, 9], [21, 9], [21, 44]], 0.44, 1);
    ring(F, [[7.6, 21], [18.4, 21], [18.4, 30], [7.6, 30]], 0.2, 1); ring(F, [[7.6, 32.6], [18.4, 32.6], [18.4, 42], [7.6, 42]], 0.2, 1);
    F.ell(19.4, 28, 0.8, 0.7, 0.7, 1);
    F.rect(7.6, 14.4, 18.4, 17.6, 0.03, 0); ring(F, [[7.6, 14.4], [18.4, 14.4], [18.4, 17.6], [7.6, 17.6]], 0.85, 1);
    F.text(9, 16, "A. CORVI", 1.05, 3);
    F.glow(13, 16, 10, 4, 0.16 + 0.06 * Math.sin(t * 1.7), 1);
    pt(F, 18.4, 14.4, 0.5 + 0.7 * Math.pow(Math.max(0, Math.sin(t * 1.7)), 6), 3, 0, 42);
    /* la finestra: la Marcia, e l'acqua fino all'orlo */
    F.setClip(40, 8, 80, 27);
    F.shade(40, 8, 80, 18, function (px, py) { return 0.08 + 0.1 * fbm(px * 0.06 + t * 0.012, py * 0.14); }, 4, 0, "ad14");
    q = [[40, 15], [48, 11], [56, 13], [64, 9.6], [72, 11.6], [80, 10], [80, 19], [40, 19]];
    F.poly(q, 0.03, 4); F.path(q.slice(0, 6), 0.46, 0);
    crepa(F, 50, 13, 69, 17.6, 0.36, 0);
    F.shade(40, 18.6, 80, 25, function (px, py) { return 0.2 + 0.26 * noise(px * 0.24 + t * 0.32, py * 1.7 + t * 0.1); }, 4, 0, "ad15", 2);
    F.line(40, 18.6, 80, 18.6, 0.3, 4, { mode: 0 });
    F.rect(40, 25, 80, 27, 0.14, 0); F.line(40, 24.8, 80, 24.8, 0.75, 0, { st: 6, mode: 0 });
    for (i = 0; i < 9; i++) { pt(F, 42 + hash(i + 2) * 36 + Math.sin(t * 0.7 + i) * 1.4, 24, 0.75, 0, 2, 126); }
    for (x = 43; x < 80; x += 5) { F.line(x, 25.4, x, 27, 0.3, 0, { st: 2 }); }
    F.setClip();
    ring(F, [[40, 8], [80, 8], [80, 27], [40, 27]], 0.65, 0);
    F.line(60, 8, 60, 27, 0.5, 0, { st: 2, mode: 0 });
    F.rect(38.6, 27.8, 81.4, 28.4, 0.38, 0, { st: 6 });
    /* il plastico della diga, sotto vetro */
    F.rect(44, 34, 76, 42, 0.03, 0);
    F.poly([[44.6, 42], [44.6, 37], [51, 35.4], [56, 39.4], [57.4, 42]], 0.2, 5); F.path([[44.6, 37], [51, 35.4], [56, 39.4]], 0.5, 5);
    F.poly([[75.4, 42], [75.4, 36.4], [69, 35.4], [64, 39.4], [62.6, 42]], 0.2, 5); F.path([[75.4, 36.4], [69, 35.4], [64, 39.4]], 0.5, 5);
    F.rect(56.6, 37.6, 63.4, 39, 0.3, 4);
    F.poly([[56, 39.4], [64, 39.4], [62.6, 42], [57.4, 42]], 0.55, 3); F.line(56, 39.2, 64, 39.2, 0.9, 3, { st: 6, mode: 0 });
    ring(F, [[44, 34], [76, 34], [76, 42], [44, 42]], 0.55, 0);
    x = 47 + 1.2 * Math.sin(t * 0.5); F.line(x, 35, x + 2.6, 40.6, 0.34, 0);
    F.rect(42, 42.6, 78, 43.4, 0.42, 1, { st: 6 }); F.line(45, 43.8, 45, 56, 0.26, 1, { st: 2 }); F.line(75, 43.8, 75, 56, 0.26, 1, { st: 2 });
    /* la lampada sopra il plastico */
    F.line(60, 28.6, 60 + sw, 29.6, 0.3, 0, { st: 2 });
    F.poly([[56.6 + sw, 31.6], [63.4 + sw, 31.6], [61.6 + sw, 29.6], [58.4 + sw, 29.6]], 0.2, 0);
    F.rect(58.6 + sw, 31.8, 61.4 + sw, 32.2, 1.1, 1);
    F.cone(60 + sw, 32.6, 43, 77, 42.4, 0.26 * lamp, 1, t);
    F.glow(60 + sw, 32.2, 5, 2.4, 0.7 * lamp, 1);
    /* Ada, in piedi, di spalle */
    K.ada(F, 31, 54, 1.1, 1, 0.6);
  }

  /* ================= FINALE: NOTIZIE FALSE ================= */
  /* un tavolo da sopra: il giornale, e di traverso l'atto del tribunale */
  function finNotizie(F, t) {
    var i, x, y, c, q, em, lamp = 0.9 + 0.1 * noise(t * 1.6, 2), AT = [[20, 24.6], [56, 21.4], [60, 50.6], [24, 54.4]];
    F.shade(0, 0, 84, 56, function (px, py) { return 0.035 + 0.045 * noise(px * 0.06, py * 1.2); }, 1, 0, "ad16", FERMO);
    F.glow(74, 22, 40, 30, 0.3 * lamp, 1);
    /* il giornale */
    q = [[5, 6], [65, 4], [67, 56], [7, 56]];
    F.poly(q, 0.07, 3); F.path([[7, 56], [5, 6], [65, 4], [67, 56]], 0.46, 3);
    F.text(27, 9, "LA VOCE DELLE VALLI", 0.75, 3); F.text(8, 9, "ANNO XII", 0.36, 0); F.text(58, 9, "L. 30", 0.36, 0);
    F.line(8, 10.6, 63, 10.6, 0.4, 3, { st: 6 });
    F.text(26, 13, "L A   M O N T A G N A", 1.15, 3);
    F.text(29, 16, "S I   M U O V E", 1.15, 3);
    F.line(8, 18.4, 63, 18.4, 0.4, 3, { st: 4 });
    for (c = 0; c < 4; c++) {
      x = 8 + c * 14.2;
      for (y = 21; y < 56; y += 2) { if (!(c === 3 && y < 33)) { F.line(x, y, x + (hash(c * 31 + y) > 0.8 ? 6 : 11.4), y, 0.2, 0, { st: 4 }); } }
    }
    /* la fotografia: il versante, la crepa */
    F.rect(50.6, 20.4, 63, 31, 0.03, 0); ring(F, [[50.6, 20.4], [63, 20.4], [63, 31], [50.6, 31]], 0.4, 0);
    F.poly([[51, 30.6], [51, 27], [56, 23], [62.6, 21.6], [62.6, 30.6]], 0.14, 0); crepa(F, 53.4, 24.6, 61.4, 29, 0.6, 0);
    /* l'atto, di traverso */
    F.poly([[21.4, 25.6], [57.4, 22.4], [61.4, 51.6], [25.4, 55.4]], 0.015, 0);
    F.poly(AT, 0.11, 3); ring(F, AT, 0.8, 3);
    F.text(34, 27, "TRIBUNALE", 1, 3);
    F.line(33, 28.6, 44, 28.6, 0.5, 3, { st: 4 });
    F.text(26, 31, "DIFFUSIONE DI NOTIZIE", 0.85, 3);
    F.text(26, 33, "FALSE E TENDENZIOSE", 0.85, 3);
    for (y = 36; y < 51; y += 2) { F.line(27, y, 34 + hash(y) * 8, y, 0.26, 0, { st: 4 }); }
    /* il timbro: l'unico rosso */
    ovalS(F, 50, 43, 5.8, 3.3, 0.72, 2);
    F.text(48, 43, "R.G.", 1.05, 2); F.glow(50, 43, 8, 4.4, 0.16, 2);
    /* la tazza */
    F.ell(75, 13.4, 7.8, 4.3, 0.06, 0); ovalS(F, 75, 13.4, 7.8, 4.3, 0.4, 0);
    F.ell(75, 13.4, 5, 2.8, 0.2, 3); ovalS(F, 75, 13.4, 5, 2.8, 0.72, 3); F.ell(75, 13.4, 3.8, 2, 0.04, 1);
    pt(F, 73.6 + Math.sin(t * 0.6) * 0.6, 12.8, 0.6, 1, 0, 126);
    F.line(80.4, 13.4, 82.6, 13.4, 0.75, 3, { st: 6 });
    /* il posacenere, e la sigaretta che fuma */
    F.ell(75, 39, 6.6, 3.6, 0.05, 0); ovalS(F, 75, 39, 6.6, 3.6, 0.6, 0); ovalS(F, 75, 39, 4.4, 2.2, 0.3, 0);
    F.line(70.6, 40.4, 79, 36, 0.85, 3);
    em = 0.7 + 0.45 * Math.pow(Math.max(0, Math.sin(t * 1.1)), 4);
    pt(F, 70, 40.8, em, 1, 0, 42); F.glow(70, 40.8, 3.4, 1.8, 0.3 * em, 1);
    smoke(F, 69.6, 40, t, 11, { v: 1.1, life: 17, spread: 3.2, drift: 0.12, l: 0.44 });
  }

  /* ================= FINALE: ACQUA BASSA ================= */
  /* il lago all'alba, sceso di undici metri: la riva a righe, la Marcia ferma, e sul coronamento portano via Bepi */
  function finAcqua(F, t) {
    var i, x, y, q, p, fade, b, RIGHE = [27.6, 28.8, 30.2, 31.8, 33.6, 35.6, 37.8];
    F.shade(0, 0, 84, 27, function (px, py) { return 0.04 + 0.08 * fbm(px * 0.05 + t * 0.012, py * 0.12) + 0.05 * smooth(4, 20, py); }, 4, 0, "ad17");
    F.shade(8, 8, 80, 21, function (px, py) { var k = smooth(7, 19, py) * Math.max(0, 1 - Math.abs(px - 42) / 36); return 0.7 * k * (0.85 + 0.15 * noise(px * 0.1 + t * 0.08, py * 0.5)); }, 0, 1, "ad18", 3);
    q = [[22, 22], [31, 18.4], [38, 20.6], [46, 17.6], [56, 22], [56, 27], [22, 27]];
    F.poly(q, 0.05, 4); F.path(q.slice(0, 5), 0.34, 0);
    /* la Marcia, ferma, con la sua crepa */
    q = [[43, 27], [52, 19], [62, 11.4], [74, 6.6], [84, 4.6], [84, 27]];
    F.poly(q, 0.035, 4); F.path(q.slice(0, 5), 0.44, 0);
    F.poly([[74, 7.2], [84, 5.2], [84, 9], [77, 10], [70, 11.6]], 0.24, 0);
    for (i = 0; i < 18; i++) { x = 50 + hash(i + 5) * 33; y = 14 + hash(i + 23) * 12; if (y > 62 - x * 0.82) { F.line(x, y, x + 0.5, y + 1.4, 0.13, 0, { st: 2 }); } }
    crepa(F, 57, 12.4, 79, 24, 0.6, 0);
    /* la diga, in fondo */
    F.poly([[0, 15.6], [38, 21.6], [36.6, 27], [0, 27]], function (cx, cy) { return 0.2 + 0.05 * noise(cx * 0.5, cy * 0.3); }, 0, { st: 2 });
    for (i = 0; i < 4; i++) { x = 6 + i * 9; F.line(x, 16.6 + x * 0.158, x - 0.4, 27, 0.08, 0, { st: 2, mode: 0 }); }
    F.line(38, 21.6, 36.6, 27, 0.4, 0);
    F.line(0, 15.4, 38, 21.4, 0.8, 3, { mode: 0 });
    /* due carabinieri portano via un uomo col berretto: piccolissimi */
    p = ((t * 0.32) % 26 + 26) % 26; fade = smooth(0, 3, p) * (1 - smooth(22, 26, p));
    for (i = 0; i < 3; i++) {
      x = Math.round(4 + p) + i * 2; y = Math.round(15.4 + x * 0.158) - 1; b = (Math.floor(t * 1.6) + i) % 2;
      if (i === 1) { pt(F, x, y - 1, 0.55 * fade, 0, 0, 113); pt(F, x, y, 0.5 * fade, 0, 0, b ? 89 : 86); }
      else { pt(F, x, y - 1, 0.8 * fade, 3, 0, 84); pt(F, x, y, 0.75 * fade, 3, 0, b ? 65 : 72); }
    }
    /* la riva nuda: una riga per ogni livello, come gli anelli di una vasca */
    F.shade(0, 27, 84, 40, function (px, py) { return 0.05 + 0.06 * noise(px * 0.3, py * 2.2) - 0.02 * (py - 27) / 13; }, 0, 0, "ad19", FERMO);
    F.line(0, 27, 84, 27, 0.5, 0, { mode: 0 });
    for (i = 0; i < RIGHE.length; i++) {
      q = [];
      for (x = 0; x <= 84; x += 12) { q.push([x, RIGHE[i] + 0.5 * Math.sin(x * 0.11 + i * 1.7)]); }
      F.path(q, 0.34 - i * 0.025, 0, { st: i % 2 ? 4 : 5 });
    }
    /* l'acqua, in basso, col chiarore dentro */
    F.shade(0, 39.6, 84, 56, function (px, py) {
      return 0.06 + 0.1 * noise(px * 0.22 + t * 0.22, py * 1.7) + 0.4 * Math.max(0, 1 - Math.abs(px - 43) / (7 + (py - 39.6) * 1.4)) * noise(px * 0.6, py * 2.2 + t * 0.9);
    }, 4, 0, "ad20", 2);
    F.line(0, 39.6, 84, 39.6, 0.4, 4, { mode: 0 });
    for (i = 0; i < 7; i++) { pt(F, 6 + i * 12 + Math.sin(t * 0.7 + i * 1.9) * 2, 40.6 + (i % 2), 0.5, 0, 2, 126); }
  }

  /* ================= FINALE: AL LUPO ================= */
  /* l'alba in piazza: la campana dondola ancora, la gente torna a casa nella neve. La Marcia è lì, intatta */
  function finLupo(F, t) {
    var i, x, y, a, bx, by, pos, h, q, k, lan;
    F.shade(0, 0, 84, 38, function (px, py) { return 0.04 + 0.08 * fbm(px * 0.05 + t * 0.012, py * 0.12) + 0.05 * smooth(2, 26, py); }, 4, 0, "ad21");
    F.shade(16, 0, 84, 14, function (px, py) { var k = smooth(-8, 10, py) * smooth(12, 60, px); return 0.24 * k * (0.85 + 0.15 * noise(px * 0.1 + t * 0.07, py * 0.5)); }, 0, 1, "ad22", 3);
    /* la Marcia */
    q = [[18, 26], [30, 17], [42, 12.6], [54, 9.4], [68, 7.6], [84, 9.4], [84, 38], [18, 38]];
    F.poly(q, 0.03, 4); F.path(q.slice(0, 6), 0.46, 0);
    F.poly([[54, 10], [68, 8.2], [84, 10], [84, 12], [70, 11], [60, 12.6]], 0.22, 0);
    for (i = 0; i < 24; i++) { x = 26 + hash(i + 5) * 56; y = 15 + hash(i + 23) * 14; if (y > 34 - x * 0.42) { F.line(x, y, x + 0.5, y + 1.5, 0.12, 0, { st: 2 }); } }
    crepa(F, 37, 13.6, 62, 27, 0.55, 0);
    /* le case in fondo alla piazza, col fumo */
    for (i = 0; i < 3; i++) {
      x = 36 + i * 9; y = 30 - (i % 2) * 1.4;
      F.rect(x, y, x + 7.4, 38, 0.07, 0); F.poly([[x - 0.8, y], [x + 3.7, y - 2.8], [x + 8.2, y]], 0.07, 0); F.path([[x - 0.8, y], [x + 3.7, y - 2.8], [x + 8.2, y]], 0.4, 0);
      F.line(x, y, x, 38, 0.24, 0, { st: 2 });
      if (i !== 1) { F.rect(x + 2, y + 2.6, x + 3.4, y + 3.6, 0.7 * (0.88 + 0.12 * noise(t * 1.4, i)), 1); F.glow(x + 2.7, y + 3.1, 3.4, 2, 0.2, 1); }
    }
    smoke(F, 50, 25, t, 7, { v: 0.9, life: 9, spread: 1.8, drift: 0.3, l: 0.3 });
    /* la neve a terra */
    F.shade(0, 38, 84, 56, function (px, py) { return 0.15 + 0.08 * noise(px * 0.25, py * 0.9) + 0.03 * (py - 38) / 18; }, 0, 0, "ad23", FERMO);
    F.line(0, 38, 84, 38, 0.3, 0);
    for (i = 0; i < 22; i++) { pt(F, 21 + i * 2 + (i % 2) * 0.6, 47.6 + (i % 2) * 0.8, 0.03, 0, 0); }
    /* la fila che torna verso le case: coperte, fagotti, qualche lanterna */
    F.setClip(19.4, 0, 62.6, 56);
    for (i = 0; i < 7; i++) {
      pos = ((i * 6.3 + t * 0.55) % 44.1 + 44.1) % 44.1; x = 19 + pos; y = 46.4 + (i % 3) * 0.5; h = 6.4 + (i % 3) * 0.5; lan = i % 3 === 0;
      if (i % 2) {
        q = [[x - 2.5, y], [x - 1.7, y - h * 0.64], [x, y - h * 0.96], [x + 1.7, y - h * 0.64], [x + 2.5, y]];
        F.poly(q, 0.03, 0); F.path(q, 0.6, 0);
        F.ell(x - 2, y - h * 0.5, 1.4, 0.9, 0.4, 3);
      } else {
        fig(F, x, y, h, { l: 0.03, rim: 0.6, face: 0.3 });
      }
      if (i === 2) { fig(F, x + 3.6, y + 0.4, 3.6, { l: 0.04, rim: 0.46, hat: false, face: 0.3 }); }
      if (lan) {
        k = 0.85 + 0.15 * noise(t * 3, i);
        F.line(x + 2.2, y - h * 0.5, x + 3, y - h * 0.36, 0.4, 0);
        pt(F, x + 3, y - 1.6, 1.15 * k, 1, 0, 42); F.glow(x + 3, y - 1.6, 6.4, 3.4, 0.5 * k, 1); F.glow(x + 3, y + 0.8, 7, 1.6, 0.3 * k, 1);
      }
    }
    F.setClip();
    /* la chiesa e il campanile, a sinistra */
    F.rect(0, 28, 6, 56, 0.07, 0); F.line(0, 27.6, 6, 25, 0.44, 0);
    F.rect(6, 10, 18.6, 56, 0.085, 0); F.line(6, 10, 6, 56, 0.5, 0, { st: 2 }); F.line(18.6, 10, 18.6, 56, 0.5, 0, { st: 2 });
    F.poly([[5, 10], [12.3, 2], [19.6, 10]], 0.11, 0); F.path([[5, 10], [12.3, 2], [19.6, 10]], 0.6, 0); F.line(5, 10, 19.6, 10, 0.34, 0);
    F.line(6, 23, 18.6, 23, 0.26, 0);
    F.ell(12.3, 29, 3.2, 1.9, 0.03, 0); ovalS(F, 12.3, 29, 3.2, 1.9, 0.44, 0); F.line(12.3, 29, 12.3, 27.8, 0.5, 0, { st: 2 }); F.line(12.3, 29, 13.8, 29.4, 0.5, 0);
    /* la cella campanaria: la campana va ancora */
    F.rect(8.4, 13, 16.2, 21, 0.02, 0); F.path([[8.4, 21], [8.4, 13.6], [12.3, 12], [16.2, 13.6], [16.2, 21]], 0.4, 0);
    a = 0.62 * Math.sin(t * 2.5) * (0.62 + 0.38 * Math.sin(t * 0.21));
    bx = 12.3 + 3.4 * Math.sin(a); by = 14 + 3.2 * Math.cos(a);
    F.line(12.3, 13.4, bx, by - 1, 0.5, 3);
    F.ell(bx, by, 2, 1.5, 0.62, 3); F.line(bx - 2.2, by + 1.5, bx + 2.2, by + 1.5, 0.9, 3, { st: 6, mode: 0 });
    pt(F, bx + 1.6 * Math.sin(a * 1.6), by + 2.5, 0.8, 3, 0, 111);
    k = smooth(0.12, 0.4, Math.abs(a));
    if (a > 0) { pt(F, 20.6, 16, 0.5 * k, 0, 2, 41); pt(F, 22.6, 16, 0.3 * k, 0, 2, 41); } else { pt(F, 4, 16, 0.5 * k, 0, 2, 40); pt(F, 2, 16, 0.3 * k, 0, 2, 40); }
    /* la casa vicina, a destra: una finestra accesa, la lanterna alla porta */
    F.rect(63, 24, 84, 56, 0.075, 0); F.line(63, 24, 63, 56, 0.5, 0, { st: 2 });
    F.poly([[61.6, 24], [74, 15.4], [84, 21], [84, 24]], 0.1, 0); F.path([[61.6, 24], [74, 15.4], [84, 21]], 0.56, 0); F.line(61.6, 24, 84, 24, 0.3, 0);
    K.litWindow(F, 70, 28.6, 76, 34, 0.85, t, 3);
    F.rect(67, 39, 72, 50, 0.04, 0); F.path([[67, 50], [67, 39], [72, 39], [72, 50]], 0.4, 0);
    k = 0.85 + 0.15 * noise(t * 2.6, 11);
    F.line(74, 38.6, 75.6, 38.6, 0.4, 0); pt(F, 75.6, 39.6, 1.15 * k, 1, 0, 42); F.glow(75.6, 39.6, 7, 4, 0.5 * k, 1); F.glow(72, 51, 10, 2.4, 0.26 * k, 1);
    K.snowfall(F, t, 0.22);
  }

  /* ================= LA MAPPA DELLA VAL SORDA ================= */
  /* Uno schema, non una tavola. st = { visited: { stanza: 1 }, room: "stanza" } */
  var PLACE = { corriera: [26, 46, "CORRIERA"], piazza: [26, 39, "PIAZZA"], albergo: [42, 39, "ALBERGO"], chiesa: [10, 39, "CHIESA"], strada: [26, 30, "STRADA"], direzione: [41, 26, "DIREZIONE"], baracca: [11, 22, "BARACCA"], diga: [42, 12, "DIGA"] };
  var LINK = [["corriera", "piazza"], ["piazza", "albergo"], ["piazza", "chiesa"], ["piazza", "strada"], ["strada", "direzione"], ["strada", "baracca"], ["strada", "diga"]];
  var ALIAS = { camera: "albergo", centralino: "albergo", cunicolo: "diga" };
  /* il lago: [colonna, riga], in senso orario dalla spalla sinistra della diga */
  var LAKE = [[49, 12.6], [62, 12.6], [66.4, 17], [69, 24], [68, 30], [63.4, 34.4], [57, 35.4], [52.4, 32], [50.4, 26], [49.2, 19]];
  function inLake(x, y) {
    var i, j, a, b, c = false;
    for (i = 0, j = LAKE.length - 1; i < LAKE.length; j = i++) {
      a = LAKE[i]; b = LAKE[j];
      if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])) { c = !c; }
    }
    return c;
  }
  function mappa(F, t, st) {
    var vis = {}, seen = {}, here = ALIAS[st.room] || st.room, v = st.visited || {}, id, i, a, b, p, w, name, on;
    for (id in v) { if (v.hasOwnProperty(id) && v[id]) { vis[ALIAS[id] || id] = 1; } }
    for (id in vis) { if (vis.hasOwnProperty(id) && PLACE.hasOwnProperty(id)) { seen[id] = 1; } }
    for (i = 0; i < LINK.length; i++) {
      if (vis[LINK[i][0]]) { seen[LINK[i][1]] = 1; }
      if (vis[LINK[i][1]]) { seen[LINK[i][0]] = 1; }
    }
    /* la terra: curve di livello appena accennate, più fitte sulla Marcia. Il lago: righe che scorrono */
    F.shade(0, 0, 84, 56, function (px, py) { var k; if (inLake(px, py)) { return null; } k = (fbm(px * 0.045 + 2, py * 0.07) + (px > 68 ? (px - 68) * 0.03 : 0) + (px < 20 ? (20 - px) * 0.012 : 0)) * 7; return k - Math.floor(k) < 0.13 ? 0.1 : 0; }, 0, 0, "ad24", FERMO);
    F.shade(48, 11, 70, 37, function (px, py) { return inLake(px, py) ? 0.07 + 0.13 * noise(px * 0.3 + t * 0.3, py * 1.6) : null; }, 4, 0, "ad25", 2);
    ring(F, LAKE, 0.42, 0);
    /* la diga chiude il lago in cima; sotto, il torrente */
    F.line(48.4, 12.4, 62.6, 12.4, 0.95, 3, { st: 6, mode: 0 }); F.line(49, 11.4, 62, 11.4, 0.5, 3, { st: 5 });
    F.path([[55.6, 10.4], [56.6, 6], [54.6, 0]], 0.26, 4);
    /* la Marcia: la crepa a M, tratteggiata */
    dashed(F, [[72, 30], [74.6, 18], [77, 25.6], [79.6, 16], [82.4, 29]], 0.62 + 0.1 * Math.sin(t * 2.2), 2);
    F.text(73, 33, "LA MARCIA", 0.7, 0);
    /* qualche tetto del paese */
    for (i = 0; i < 6; i++) { p = [[17, 35], [33, 35.4], [34, 43], [18, 43], [13, 44], [38, 44.6]][i]; F.rect(p[0], p[1], p[0] + 1.6, p[1], 0.16, 0, { st: 6 }); }
    /* scritte: cartiglio, nord, lago */
    F.rect(2, 9, 19, 15, 0.02, 0); ring(F, [[2, 9], [19, 9], [19, 15], [2, 15]], 0.3, 0);
    F.text(4, 11, "VAL SORDA", 0.9, 3); F.text(4, 13, "FEBBRAIO 1957", 0.4, 0);
    F.text(5, 33, "N", 0.6, 0); F.line(5.4, 31.6, 5.4, 28.6, 0.5, 0, { st: 2 }); F.text(5, 28, "^", 0.6, 0);
    F.text(55, 21, "LAGO DEL", 0.7, 4); F.text(56, 23, "GORGO", 0.7, 4);
    F.text(57, 30, "715", 0.3, 4);
    /* le strade */
    for (i = 0; i < LINK.length; i++) {
      a = PLACE[LINK[i][0]]; b = PLACE[LINK[i][1]];
      if (seen[LINK[i][0]] && seen[LINK[i][1]]) { F.line(a[0], a[1], b[0], b[1], 0.3, 0); }
    }
    /* i luoghi */
    for (id in PLACE) {
      if (!PLACE.hasOwnProperty(id) || !seen[id]) { continue; }
      p = PLACE[id]; name = vis[id] ? p[2] : "?"; w = name.length / 2 + 2; on = id === here;
      F.rect(p[0] - w, p[1] - 1.6, p[0] + w, p[1] + 1.6, 0.02, 0);
      ring(F, [[p[0] - w, p[1] - 1.6], [p[0] + w, p[1] - 1.6], [p[0] + w, p[1] + 1.6], [p[0] - w, p[1] + 1.6]], on ? 0.9 : 0.4, on ? 1 : 0);
      F.text(p[0] - name.length / 2, p[1], name, on ? 1 : 0.6, on ? 3 : 0);
      if (on) { F.glow(p[0], p[1], w * 1.8, 4, 0.22 + 0.12 * Math.sin(t * 3), 1); }
    }
  }

  A.add({
    m_occhiali: scene(occhiali), m_relazione: scene(relazione), m_offerta: scene(offerta), m_quota: scene(quota),
    f_pratica: scene(finPratica), f_posto: scene(finPosto), f_notizie: scene(finNotizie), f_acqua: scene(finAcqua), f_lupo: scene(finLupo),
    mappa: scene(mappa)
  });
})();
