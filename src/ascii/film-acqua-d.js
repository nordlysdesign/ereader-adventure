/* ==================================================================
   ACQUA CHETA, STILE «FILM»: l'offerta sul coronamento, il quadro del
   centralino (le quattro chiamate), le tavole dei cinque finali e la
   mappa della Val Sorda. Fatte come il golfo di Via Libera: una mappa
   fissa (F.memo) dice che cosa c'è in ogni punto, un giro solo sulle
   celle dà a ogni cosa la sua luce, le luci nell'aria vanno nei buffer A.
   Le sole parole scritte sono quelle che servono: le targhette del
   quadro, il titolo del giornale e i nomi della mappa, in lettere grandi
   a pixel (Pix.Gfx), una cella per punto.
   ================================================================== */
(function () {
  "use strict";
  var A = Film.ASPECT, h2 = Film.h2, noise = Film.noise, fbm = Film.fbm, sat = Film.sat, ss = Film.ss, mix = Film.mix, PI = Math.PI, COLS = Film.COLS, ROWS = Film.ROWS;

  /* ---------- attrezzi comuni ---------- */
  /* distanza da un segmento, con le proporzioni giuste */
  function seg(x, y, x0, y0, x1, y1) {
    var px = (x - x0) * A, py = y - y0, dx = (x1 - x0) * A, dy = y1 - y0, h = sat((px * dx + py * dy) / (dx * dx + dy * dy));
    px -= dx * h; py -= dy * h; return Math.sqrt(px * px + py * py);
  }
  function ell(x, y, cx, cy, rx, ry) { var dx = (x - cx) / rx, dy = (y - cy) / ry; return dx * dx + dy * dy < 1; }
  /* che cosa dice la mappa in un punto qualsiasi (per le ombre portate) */
  function at(K, F, x, y) { return K[Math.floor(sat(y) * 0.9999 * F.rows) * F.cols + Math.floor(sat(x) * 0.9999 * F.cols)]; }
  function inPoly(x, y, P) {
    var c = false, i, j, a, b;
    for (i = 0, j = P.length - 1; i < P.length; j = i++) { a = P[i]; b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) { c = !c; } }
    return c;
  }
  /* una figura in cappotto e cappello (vista di spalle o di fronte, la sagoma è quella): 0 niente, 1 cappotto, 2 testa, 3 cappello */
  function person(x, y, cx, base, s) {
    var lx = (x - cx) * A / s, ly = (y - base) / s, w;
    if (ly > 0.1 || ly < -1) { return 0; }
    if (ly > -0.74) { w = mix(0.165, 0.215, (ly + 0.74) / 0.84); if (ly < -0.66) { w *= ss(-0.75, -0.66, ly) * 0.35 + 0.65; } return Math.abs(lx) < w ? 1 : 0; }
    if (lx * lx + (ly + 0.8) * (ly + 0.8) * 0.8 < 0.0045) { return 2; }
    if (Math.abs(ly + 0.862) < 0.014 && Math.abs(lx) < 0.155) { return 3; }
    return (ly < -0.862 && ly > -0.975 && Math.abs(lx) < 0.078 - 0.012 * ss(-0.9, -0.975, ly)) ? 3 : 0;
  }
  /* un filo di fumo che sale da (ex, ey) e piega di lato (drift): quanto è denso in (x, y) */
  function smoke(x, y, ex, ey, t, len, drift) {
    var hy = ey - y, dx, w;
    if (hy <= 0 || hy > len) { return 0; }
    dx = x - ex - drift * hy - 0.07 * hy * Math.sin(hy * 16 - t * 1.4) - 0.04 * hy * Math.sin(hy * 7 + t * 0.6);
    w = 0.005 + hy * 0.07;
    if (dx * dx > w * w * 6) { return 0; }
    return Math.exp(-(dx * dx) / (w * w)) * (0.35 + 0.65 * noise(x * 24, y * 16 + t * 1.1)) * ss(len, len * 0.5, hy) * ss(0, 0.02, hy);
  }
  /* lettere grandi a pixel (una cella per punto): [x, y, testo, scala] → una griglia con 1 dove c'è inchiostro */
  function letters(list) {
    var L = new Uint8Array(COLS * ROWS), g, i, n;
    if (typeof Pix === "undefined" || !Pix.Gfx) { return L; }
    for (i = 0; i < list.length; i++) {
      g = new Pix.Gfx(COLS, ROWS); g.text(list[i][0], list[i][1], list[i][2], 16, list[i][3] || 1);
      for (n = 0; n < COLS * ROWS; n++) { if (g.d[n]) { L[n] = list[i][4] || 1; } }
    }
    return L;
  }

  /* ==================================================================
     L'OFFERTA. Il coronamento al tramonto, in fuga verso il fondo:
     Morandin (cappotto chiaro, sciarpa bianca nel vento) sbarra il
     passo, l'avvocato con la cartella due passi indietro, l'automobile
     nera più in là. In primo piano Ada di spalle col tubo sotto il
     braccio. Il lago a sinistra, il vuoto a destra; l'ultimo chiarore
     ambra basso dietro le montagne, il cielo a bande.
     ================================================================== */
  var oVX = 0.5, oVY = 0.44, oSX = 0.34;
  var O_SKY = 0, O_MNT = 1, O_LAKE = 2, O_VOID = 3, O_WALLL = 4, O_WALLR = 5, O_TOPL = 6, O_TOPR = 7, O_CREST = 8, O_CAR = 9, O_CARW = 10,
    O_AVV = 11, O_CART = 12, O_MOR = 13, O_MORH = 14, O_MORHAT = 15, O_ADA = 16, O_TUBE = 17, O_SCARF = 18;
  var O_GRP = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 1, 1, 1, 3, 3, 1];
  function oRidge(x) {
    var dv = 0.3 + 0.7 * ss(0, 0.22, Math.abs(x - oSX));
    return oVY - 0.006 - dv * (0.05 + 0.09 * noise(x * 2.6 + 4, 1) + 0.05 * ss(0.6, 1, x) + 0.04 * ss(0.3, 0, x)) - 0.012 * noise(x * 14, 3);
  }
  function offMap(x, y) {
    var p, d, dy;
    if (seg(x, y, 0.25, 0.75, 0.4, 0.675) < 0.015) { return O_TUBE; }
    if (person(x, y, 0.17, 1.05, 0.6)) { return O_ADA; }
    p = person(x, y, 0.42, 0.745, 0.345); if (p) { return p === 1 ? O_MOR : (p === 2 ? O_MORH : O_MORHAT); }
    if (x > 0.628 && x < 0.652 && y > 0.553 && y < 0.577) { return O_CART; }
    if (person(x, y, 0.585, 0.6, 0.18)) { return O_AVV; }
    if (y > 0.475 && y < 0.5 && x > 0.488 && x < 0.556) { return O_CAR; }
    if (y > 0.458 && y <= 0.475 && x > 0.498 && x < 0.545) { return (y < 0.471 && x > 0.502 && x < 0.541 && Math.abs(x - 0.5215) > 0.003) ? O_CARW : O_CAR; }
    if (y > oVY) {
      d = Math.abs(x - oVX) / 0.95; dy = y - oVY;
      if (dy >= d) { return O_CREST; }
      if (dy >= d * 0.74) { return x < oVX ? O_WALLL : O_WALLR; }
      if (dy >= d * 0.67) { return x < oVX ? O_TOPL : O_TOPR; }
      return x < oVX ? O_LAKE : O_VOID;
    }
    return y > oRidge(x) ? O_MNT : O_SKY;
  }
  function offerta(F, t) {
    var K = F.memo("m_offerta.mappa", offMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var n, x, y, k, r, g, b, v, a, e, u, cy, dx, dy, z, xw, sun, hz, c, w, wave, spark, glit, d, wet, q, rim;
    var fl = 0.9 + 0.1 * noise(t * 0.6, 2);
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* la sciarpa bianca: un capo nel vento, il giro al collo, l'altro capo che pende */
      if (k !== O_ADA && k !== O_TUBE && x > 0.39 && x < 0.6 && y > 0.45 && y < 0.62) {
        u = (x - 0.43) / 0.14;
        if (u > 0 && u < 1) { cy = 0.496 - u * 0.014 + 0.02 * u * Math.sin(t * 4.6 - u * 7) + 0.006 * u * Math.sin(t * 9.3 - u * 13); if (Math.abs(y - cy) < 0.0075 * (1 - 0.45 * u)) { k = O_SCARF; } }
        if (Math.abs(y - 0.496) < 0.0075 && Math.abs(x - 0.42) < 0.032) { k = O_SCARF; }
        e = 0.004 * Math.sin(t * 3.3 + y * 40) * ss(0.5, 0.6, y);
        if (x > 0.398 + e && x < 0.41 + e && y > 0.496 && y < 0.6) { k = O_SCARF; }
      }
      dx = (x - oSX) * A; sun = Math.exp(-dx * dx * 16) * fl;
      if (k === O_SKY) {
        hz = oVY - y;
        c = ss(0.45, 0.72, fbm(x * 1.4 + t * 0.012, y * 11 - t * 0.004));
        v = 0.014 + 0.03 * (1 - hz / oVY);
        e = sun * (0.9 * Math.exp(-hz * 22) + 0.06 * Math.exp(-hz * 5));
        r = v * 0.75 + e; g = v * 0.72 + e * 0.52; b = v * 1.15 + e * 0.2;
        /* le bande di nuvole: scure, col bordo di sotto acceso dal chiarore */
        a = 1 - 0.6 * c; r *= a; g *= a; b *= a;
        e = c * sun * 0.35 * Math.exp(-hz * 7); r += e; g += e * 0.5; b += e * 0.28;
        e = c * 0.012; r += e * 0.9; g += e * 0.7; b += e;
      } else if (k === O_MNT) {
        v = 0.007 + 0.006 * noise(x * 40, y * 50) + 0.01 * ss(0.6, 0.8, noise(x * 25, y * 60));
        r = v * 0.8; g = v * 0.85; b = v * 1.2;
        a = ss(0.014, 0, y - oRidge(x)) * (0.02 + 0.6 * sun * sun);
        r += a; g += a * 0.55; b += a * 0.25;
        e = 0.03 * Math.exp(-(oVY - y) * 40) * (0.3 + sun); r += e * 0.9; g += e * 0.7; b += e * 0.7;
      } else if (k === O_LAKE) {
        z = 1 / (y - oVY + 0.004); xw = (x - oSX) * z;
        wave = noise(xw * 1.2 + t * 0.5, z * 0.5 - t * 1.1);
        spark = Math.pow(sat(noise(xw * 4 - t * 0.9, z * 1.4 - t * 2.1)), 4);
        v = 0.012 + 0.035 * wave * wave + 0.02 * Math.exp(-(y - oVY) * 12); r = v * 0.65; g = v * 0.78; b = v * 1.15;
        w = 0.02 + (y - oVY) * 0.4; d = x - oSX + 0.03 * (wave - 0.5) * (1 + (y - oVY) * 6);
        glit = Math.exp(-d * d / (w * w)) * (0.2 + 2.4 * spark) * Math.exp(-(y - oVY) * 5) * fl;
        r += glit; g += glit * 0.55; b += glit * 0.22;
        e = 0.35 * Math.exp(-(y - oVY) * 70) * (0.3 + sun); r += e; g += e * 0.6; b += e * 0.35;
      } else if (k === O_VOID) {
        /* il vuoto: la valle, giù in fondo, con qualche luce */
        v = 0.004 + 0.007 * noise(x * 9, y * 16) * ss(1, 0.5, y);
        r = v * 0.7; g = v * 0.8; b = v * 1.2;
        e = 0.02 * Math.exp(-(y - oVY) * 18); r += e * 0.8; g += e * 0.7; b += e * 0.8;
        if (y > 0.5 && h2(n, 41) > 0.993) { v = 0.25 * (0.6 + 0.4 * noise(t * 2 + n, 1)); r += v; g += v * 0.6; b += v * 0.25; }
      } else if (k >= O_WALLL && k <= O_TOPR) {
        /* i parapetti: blocchi di calcestruzzo coi giunti, la neve che si scioglie alla base */
        d = Math.abs(x - oVX) / 0.95; z = 1 / (d + 0.001);
        v = 0.6 + 0.5 * noise(z * 3, y * 60);
        if ((z * 0.22) % 1 < 0.06) { v *= 0.45; }
        if (k === O_WALLL) { a = 0.035 * v; r = a * 0.7; g = a * 0.8; b = a * 1.15; }
        else if (k === O_WALLR) { a = v * (0.025 + 0.12 * fl * Math.exp(-d * 2)); r = a; g = a * 0.62; b = a * 0.4; a = 0.02 * v; r += a * 0.7; g += a * 0.8; b += a * 1.1; }
        else { a = v * 0.06; e = 0.012 * sun * ss(0.75, 0.45, y); r = a * 0.8 + e; g = a * 0.85 + e * 0.55; b = a * 1.15 + e * 0.3; }
        if (k === O_WALLL || k === O_WALLR) { e = ss(0.9 * d, d, y - oVY) * ss(0.45, 0.7, noise(z * 6, x * 40)); r += 0.05 * e; g += 0.055 * e; b += 0.07 * e; }
      } else if (k === O_CREST) {
        /* il coronamento bagnato: i giunti, le pozze che prendono il chiarore */
        z = 1 / (y - oVY + 0.002); xw = (x - oVX) * z;
        v = 0.026 * (0.65 + 0.6 * noise(xw * 7, z * 1.6));
        if ((z * 0.45) % 1 < 0.05) { v *= 0.4; }
        wet = ss(0.35, 0.7, noise(xw * 1.6 + 3, z * 0.5));
        r = v * 0.8 + wet * 0.02; g = v * 0.86 + wet * 0.024; b = v * 1.1 + wet * 0.034;
        d = x - oSX - 0.012 * (noise(z * 2, t * 0.3) - 0.5); w = 0.012 + (y - oVY) * 0.12;
        glit = Math.exp(-d * d / (w * w)) * wet * wet * 0.35 * Math.exp(-(y - oVY) * 4) * fl * ss(0.3, 0.7, noise(xw * 5, z * 2 - t * 0.2));
        r += glit; g += glit * 0.55; b += glit * 0.24;
        e = ss(0.82, 1, Math.abs(x - oVX) / (0.95 * (y - oVY))) * (0.5 + 0.5 * noise(xw * 4, z * 3)); r += 0.05 * e; g += 0.055 * e; b += 0.07 * e;
        /* le ombre: ai piedi delle figure, e lunghe verso di noi */
        a = 1;
        dx = (x - 0.42) * A; dy = (y - 0.748) * 5; if (dx * dx + dy * dy < 0.0045) { a = 0.35; }
        dx = (x - 0.585) * A; dy = (y - 0.602) * 5; if (dx * dx + dy * dy < 0.0012) { a = 0.4; }
        if (y > 0.497 && y < 0.506 && x > 0.485 && x < 0.56) { a = 0.4; }
        if (y > 0.748 && Math.abs(x - 0.42 - (y - 0.748) * 0.35) < 0.05 + (y - 0.748) * 0.1) { a *= 0.55; }
        r *= a; g *= a; b *= a;
      } else if (k === O_CAR || k === O_CARW) {
        if (k === O_CARW) { v = 0.05 + 0.18 * sun; r = v; g = v * 0.6; b = v * 0.35; }
        else { v = 0.005; q = K[n - C]; if (q !== O_CAR && q !== O_CARW) { v = 0.1 + 0.2 * sun; } if (y > 0.493 && y < 0.497) { v = 0.06; } r = v; g = v * 0.66; b = v * 0.45; }
        if (y > 0.482 && y < 0.49 && (Math.abs(x - 0.493) < 0.004 || Math.abs(x - 0.551) < 0.004)) { r = 0.9; g = 0.55; b = 0.2; }
      } else {
        /* le figure, in controluce: quasi nere, col filo d'ambra dalla parte del chiarore */
        q = O_GRP[k];
        a = O_GRP[K[n - 1]] !== q ? 1 : 0; e = O_GRP[K[n + 1]] !== q ? 1 : 0; w = O_GRP[K[n - C]] !== q ? 1 : 0;
        rim = (x > oSX ? a : e) * 0.5 + w * 0.3;
        if (k === O_MOR) { v = 0.09 * (0.75 + 0.5 * noise(x * 50, y * 25)); if (Math.abs(x - 0.42) < 0.004 && y > 0.52) { v *= 0.5; } r = v * 0.85; g = v * 0.9; b = v * 1.1; }
        else if (k === O_SCARF) { v = 0.2; r = v; g = v * 0.95; b = v; rim = 0.35 * sun + 0.12; }
        else if (k === O_MORH) { v = 0.02; r = v; g = v * 0.75; b = v * 0.6; }
        else if (k === O_TUBE) { v = 0.012; r = v; g = v; b = v * 1.1; rim = K[n - C] !== O_TUBE ? 0.4 : 0; }
        else { v = 0.005; r = v; g = v * 0.9; b = v * 1.1; }
        rim *= (0.5 + 0.8 * fl) * (q === 3 ? 0.8 : 1);
        r += rim; g += rim * 0.58; b += rim * 0.28;
        if (q === 3 && K[n - 1] !== k) { r += 0.008; g += 0.012; b += 0.022; }
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* la foschia sull'orizzonte prende il chiarore */
      e = sun * 0.05 * Math.exp(-Math.abs(y - oVY) * 14) * (k >= O_CAR ? 0.3 : 1);
      AR[n] += e; AG[n] += e * 0.55; AB[n] += e * 0.3;
    }
    /* il vento: neve fine strappata ai parapetti */
    F.snow(t, { k: 0.35, amb: 0.02, wind: 9 });
  }

  /* ==================================================================
     IL QUADRO DEL CENTRALINO, da vicino: quattro prese grandi con le
     targhette (MILANO, GIORNALE, DIGA, CANONICA), la spina infilata in
     quella giusta, la sua lampadina che lampeggia forte; la mano di Ada
     sulla spina, il cordone che dondola. Una funzione, un parametro.
     ================================================================== */
  var TXN = ["MILANO", "GIORNALE", "DIGA", "CANONICA"], TXC = [16, 49, 82, 114], TXLY = 0.175, TXJY = 0.52, TXP = [], txL = null;
  var T_WOOD = 0, T_LOW = 1, T_RIMLAMP = 2, T_LAMP = 3, T_PLATE = 4, T_PRIM = 5, T_LET = 6, T_RING = 7, T_HOLE = 8, T_SHELF = 9, T_EDGE = 10, T_RPLUG = 11, T_RCOLL = 12,
    T_PLUG = 13, T_PCOLL = 14, T_HAND = 15, T_THUMB = 16, T_CUFF = 17, T_SLEEVE = 18, T_KEY = 19, T_SEAM = 20, T_CORD = 21;
  function txLetters() {
    var i, w, list = [];
    if (txL) { return txL; }
    for (i = 0; i < 4; i++) { w = TXN[i].length * 4 - 1; TXP[i] = [TXC[i] - Math.floor(w / 2) - 2, TXC[i] - Math.floor(w / 2) + w + 1]; list.push([TXC[i] - Math.floor(w / 2), 27, TXN[i], 1, i + 1]); }
    txL = letters(list);
    return txL;
  }
  function txCol(x) { var i = Math.round((x * COLS - 16) / 33); return i < 0 ? 0 : (i > 3 ? 3 : i); }
  function txMap(m) {
    var px = (TXC[m] + 0.5) / COLS, s = m === 3 ? -1 : 1;
    return function (x, y) {
      var L = txLetters(), i = Math.floor(x * COLS), j = Math.floor(y * ROWS), c = txCol(x), jx = (TXC[c] + 0.5) / COLS, dx, dy, d;
      /* la mano di Ada, davanti a tutto: la manica, il polsino, il pollice, le dita intorno alla spina */
      if (seg(x, y, px + s * 0.11, 0.69, px + s * 0.42, 1.15) < 0.07) { return T_SLEEVE; }
      if (seg(x, y, px + s * 0.075, 0.645, px + s * 0.11, 0.69) < 0.038) { return T_CUFF; }
      if (seg(x, y, px + s * 0.026, 0.57, px - s * 0.004, 0.548) < 0.011) { return T_THUMB; }
      if (ell(x, y, px + s * 0.03, 0.605, 0.052, 0.045) || seg(x, y, px + s * 0.03, 0.62, px + s * 0.075, 0.645) < 0.03) { return T_HAND; }
      /* la spina infilata */
      dx = Math.abs(x - px) * A;
      if (y > 0.5 && y < 0.54 && dx < 0.022) { return T_PCOLL; }
      if (y >= 0.54 && y < 0.64 && dx < 0.017) { return T_PLUG; }
      /* la lampadina e la sua ghiera */
      dx = (x - jx) * A; dy = y - TXLY; d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.034) { return T_LAMP; }
      if (d < 0.047) { return T_RIMLAMP; }
      /* la targhetta */
      if (j >= 25 && j <= 33 && i >= TXP[c][0] && i <= TXP[c][1]) { if (L[j * COLS + i]) { return T_LET; } return (j === 25 || j === 33 || i === TXP[c][0] || i === TXP[c][1]) ? T_PRIM : T_PLATE; }
      /* la presa */
      dy = y - TXJY; d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.024) { return T_HOLE; }
      if (d < 0.052) { return T_RING; }
      /* la mensola, coi tasti; sotto, il mobile */
      if (y >= 0.75 && y < 0.81) {
        if (c === m && ell(x, y, px, 0.768, 0.022, 0.009)) { return T_HOLE; }
        if (Math.abs(x - jx - 0.125) < 0.01 && y > 0.757 && y < 0.79) { return T_KEY; }
        return T_SHELF;
      }
      if (y >= 0.81 && y < 0.83) { return T_EDGE; }
      if (y >= 0.83) { return T_LOW; }
      /* le spine a riposo, ritte nei loro buchi */
      if (c !== m) {
        dx = Math.abs(x - jx) * A;
        if (y > 0.67 && y < 0.752 && dx < 0.012) { return T_RPLUG; }
        if ((y > 0.648 && y <= 0.67 && dx < 0.015) || (y > 0.628 && y <= 0.648 && dx < 0.006)) { return T_RCOLL; }
      }
      if ((x * 7.5) % 1 < 0.012) { return T_SEAM; }
      return T_WOOD;
    };
  }
  function tx(m) {
    var px = (TXC[m] + 0.5) / COLS, s = m === 3 ? -1 : 1, key = "tx.mappa" + m, map = txMap(m);
    return function (F, t) {
      var K = F.memo(key, map), L = txLetters(), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
      var bl = ss(-0.3, 0.3, Math.sin(t * PI * 2.2)) * (0.9 + 0.1 * noise(t * 9, 1)), sw = Math.sin(t * 1.4) * 0.8 + 0.3 * Math.sin(t * 3.1 + 1);
      var n, x, y, k, c, jx, u, cx, dx, dy, d, l0, lb, Lr, Lg, Lb, al, tr, tg, tb, r, g, b, e, v, q, on, ang;
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; c = txCol(x); jx = (TXC[c] + 0.5) / COLS; on = c === m;
        /* il cordone: scende dalla spina e dondola */
        if (y > 0.635 && k !== T_HAND && k !== T_CUFF && k !== T_SLEEVE && k !== T_THUMB) {
          u = (y - 0.635) / 0.42; cx = px - s * 0.07 * u * u + sw * 0.04 * Math.sin(u * PI * 0.85);
          if (Math.abs(x - cx) * A < 0.0095) { k = T_CORD; }
        }
        /* le luci: una lampada da tavolo, alta a sinistra fuori campo; e la lampadina che chiama */
        dx = x * A + 0.05; dy = y + 0.2; l0 = 0.5 / (1 + (dx * dx + dy * dy) * 2.2);
        dx = (x - px) * A; dy = y - TXLY; d = dx * dx + dy * dy; lb = bl * (0.9 / (1 + d * 70) + 0.35 / (1 + d * 10));
        Lr = l0 + lb; Lg = l0 * 0.84 + lb * 0.6; Lb = l0 * 0.62 + lb * 0.24;
        al = 0; tr = 1; tg = 1; tb = 1; r = g = b = 0;
        if (k === T_WOOD || k === T_SEAM || k === T_LOW) {
          al = 0.065 * (0.55 + 0.6 * noise(x * 70 + 3 * noise(x * 2, y * 3), y * 3)); tr = 1; tg = 0.6; tb = 0.35;
          if (k === T_SEAM) { al *= 0.3; }
          if (k === T_LOW) { al *= 0.45 * ss(1.05, 0.83, y); }
          q = at(K, F, x - 0.02, y - 0.03); if (q === T_HAND || q === T_SLEEVE || q === T_CUFF) { al *= 0.4; }
        } else if (k === T_RIMLAMP) {
          dx = (x - jx) * A; dy = y - TXLY; ang = Math.atan2(dy, dx);
          al = 0.18 + 0.3 * Math.max(0, Math.cos(ang + 2.3)); tb = 1.1;
          if (on) { al += 0.2 * bl; }
        } else if (k === T_LAMP) {
          dx = (x - jx) * A; dy = y - TXLY; ang = Math.atan2(dy, dx);
          if (on) { v = (0.3 + 5.5 * bl) * (0.82 + 0.18 * Math.cos(ang * 6)) * (1 - 0.35 * Math.sqrt(dx * dx + dy * dy) / 0.034); r = v; g = v * 0.6; b = v * 0.22; }
          else { al = 0.05 * (0.8 + 0.2 * Math.cos(ang * 6)); tr = 1; tg = 0.45; tb = 0.2; if (dx < -0.006 && dy < -0.006 && dx * dx + dy * dy < 0.0004) { al = 0.45; tg = 0.8; tb = 0.7; } }
        } else if (k === T_PLATE || k === T_LET) {
          al = 0.02 + 0.015 * noise(x * 40, y * 40); tb = 1.1;
          if (on) { r = lb * 0.05; g = lb * 0.03; }
          if (k === T_LET) { F.T.push([n % COLS, (n - n % COLS) / COLS, "@", on ? [1, 0.86 - 0.2 * bl, 0.62 - 0.3 * bl] : [0.9, 0.86, 0.76], on ? 0.6 + 0.4 * bl : 0.42]); }
        } else if (k === T_PRIM) {
          al = 0.3; tr = 1; tg = 0.78; tb = 0.45;
        } else if (k === T_RING) {
          dx = (x - jx) * A; dy = y - TXJY; d = Math.sqrt(dx * dx + dy * dy); ang = Math.atan2(dy, dx);
          al = 0.4 * (0.85 + 0.3 * noise(x * 90, y * 90)) * (0.5 + 0.7 * Math.max(0, Math.cos(ang + 2.3)) + 0.4 * Math.max(0, Math.cos(ang + PI / 2)));
          if (d > 0.04 && d < 0.044) { al *= 0.35; }
          tr = 1; tg = 0.78; tb = 0.45;
        } else if (k === T_HOLE) {
          al = 0.008;
        } else if (k === T_SHELF) {
          al = 0.13 * (0.6 + 0.5 * noise(x * 3, y * 120)); tr = 1; tg = 0.62; tb = 0.36;
          q = at(K, F, x - 0.02, y - 0.04); if (q === T_HAND || q === T_SLEEVE || q === T_CUFF) { al *= 0.4; }
        } else if (k === T_EDGE) {
          al = 0.3; tr = 1; tg = 0.78; tb = 0.45; if (y > 0.822) { al = 0.08; }
        } else if (k === T_KEY) {
          al = y < 0.765 ? 0.5 : 0.03;
        } else if (k === T_RPLUG || k === T_PLUG) {
          q = k === T_PLUG ? px : jx; dx = (x - q) * A;
          al = 0.025 + 0.35 * Math.exp(-Math.pow((dx + 0.006) / 0.004, 2)); tb = 1.1;
        } else if (k === T_RCOLL || k === T_PCOLL) {
          q = k === T_PCOLL ? px : jx; dx = (x - q) * A;
          al = 0.25 + 0.5 * Math.exp(-Math.pow((dx + 0.008) / 0.006, 2)); tr = 1; tg = 0.8; tb = 0.48;
        } else if (k === T_HAND || k === T_THUMB) {
          al = 0.7 * (0.8 + 0.3 * ss(0.65, 0.56, y)) * (0.85 + 0.25 * noise(x * 60, y * 60)); tr = 1; tg = 0.7; tb = 0.55;
          if (k === T_HAND && Math.abs(x - px) * A < 0.03 && (Math.abs(y - 0.588) < 0.003 || Math.abs(y - 0.604) < 0.003 || Math.abs(y - 0.62) < 0.003)) { al *= 0.45; }
          if (K[n - C] !== k && K[n - C] !== T_THUMB && K[n - C] !== T_HAND) { al *= 1.5; }
        } else if (k === T_CUFF) {
          al = 0.8; tr = 0.92; tg = 0.92; tb = 0.98; if (K[n - C] !== T_CUFF) { al = 1.1; }
        } else if (k === T_SLEEVE) {
          al = 0.035 * (0.7 + 0.6 * noise(x * 80, y * 80)); tr = 0.8; tg = 0.85; tb = 1;
          if (K[n - C] !== T_SLEEVE || K[n - s] !== T_SLEEVE) { al = 0.4; }
        } else if (k === T_CORD) {
          u = (y - 0.635) / 0.42;
          al = 0.13 * (0.7 + 0.5 * Math.sin(u * 160)); tr = 0.85; tg = 0.72; tb = 0.6;
          cx = px - s * 0.07 * u * u + sw * 0.04 * Math.sin(u * PI * 0.85); if (x < cx) { al *= 2.2; }
        }
        R[n] = r + al * tr * Lr; G[n] = g + al * tg * Lg; B[n] = b + al * tb * Lb;
        /* la polvere nella luce della lampada */
        e = Math.pow(noise(x * 60 + t * 0.2, y * 60 - t * 0.3), 12) * (l0 + lb) * 0.25;
        AR[n] += e; AG[n] += e * 0.8; AB[n] += e * 0.55;
      }
      F.glow(px, TXLY, Film.AMB, 1.4 * bl, 0.0016);
      F.glow(px, TXLY + 0.03, Film.AMB, 0.1 * bl, 0.01);
    };
  }

  /* ==================================================================
     FINALE «LA PRATICA». Un ufficio a Milano, al calar del giorno: fuori
     dalla finestra la nebbia e i tetti, sotto la finestra il termosifone;
     la scrivania con la lampada verde accesa, la pratica chiusa col
     timbro rosso; Ada seduta di spalle, la sigaretta che fuma.
     ================================================================== */
  var PLX = 0.57, PLY = 0.506;
  var P_WALL = 0, P_SKY = 1, P_ROOF2 = 2, P_ROOF = 3, P_CHIM = 4, P_FWIN = 5, P_FRAME = 6, P_SILL = 7, P_RAD = 8, P_RGAP = 9, P_PIPE = 10, P_SKIRT = 11, P_FLOOR = 12,
    P_DTOP = 13, P_DFRONT = 14, P_DRAWER = 15, P_KNOB = 16, P_LBASE = 17, P_LSTEM = 18, P_SHADE = 19, P_SHIN = 20, P_FOLD = 21, P_STAMP = 22, P_STACK = 23, P_LABEL = 24,
    P_CHAIR = 25, P_BODY = 26, P_HAIR = 27, P_HANDP = 28, P_CIG = 29, P_CLOCK = 30, P_CRIM = 31, P_STRAP = 32;
  var P_DESK = [[0.465, 0.62], [1.0, 0.62], [1.0, 0.70], [0.44, 0.70]], P_FOLDQ = [[0.6, 0.632], [0.75, 0.632], [0.758, 0.69], [0.59, 0.69]];
  function pRoof2(x) { var b = Math.floor(x * 14), f = x * 14 - b; return 0.33 + 0.06 * h2(b, 9) + (h2(b, 4) > 0.5 ? Math.abs(f - 0.5) * 0.05 : 0); }
  function pRoof(x) { var b = Math.floor(x * 8 + 0.3), f = x * 8 + 0.3 - b; return 0.37 + 0.05 * h2(b, 2) + (h2(b, 6) > 0.4 ? Math.abs(f - 0.5) * 0.08 : 0); }
  function praticaMap(x, y) {
    var w, f, b, q, d, dx, dy;
    /* Ada: la sigaretta, la mano, il braccio alzato, la testa col chignon, le spalle; davanti, la spalliera */
    if (seg(x, y, 0.716, 0.538, 0.74, 0.548) < 0.004) { return P_CIG; }
    if (ell(x, y, 0.748, 0.552, 0.013, 0.016)) { return P_HANDP; }
    if (seg(x, y, 0.79, 0.585, 0.745, 0.655) < 0.022 || seg(x, y, 0.745, 0.655, 0.75, 0.565) < 0.015) { return P_BODY; }
    if (y > 0.74 && ((x > 0.775 && x < 0.79) || (x > 0.94 && x < 0.955) || (y < 0.765 && x > 0.77 && x < 0.96) || Math.abs(x - 0.84) < 0.008 || Math.abs(x - 0.895) < 0.008)) { return P_CHAIR; }
    if (ell(x, y, 0.865, 0.452, 0.022, 0.022) || ell(x, y, 0.865, 0.495, 0.044, 0.05)) { return P_HAIR; }
    if (y > 0.53 && y < 0.575 && Math.abs(x - 0.865) < 0.02) { return P_BODY; }
    if (y >= 0.565) { w = (0.105 + (y - 0.565) * 0.05) * (0.72 + 0.28 * ss(0.56, 0.61, y)); if (Math.abs(x - 0.865) < w) { return P_BODY; } }
    /* la lampada verde */
    if (y > 0.497 && y < 0.506 && Math.abs(x - PLX) < 0.068) { return P_SHIN; }
    if (y > 0.44 && y <= 0.497 && Math.abs(x - PLX) < 0.048 + (y - 0.44) * 0.35) { return P_SHADE; }
    if (y >= 0.506 && y < 0.632 && Math.abs(x - PLX) < 0.005) { return P_LSTEM; }
    if (ell(x, y, PLX, 0.636, 0.042, 0.012)) { return P_LBASE; }
    /* la pratica, col timbro */
    if (inPoly(x, y, P_FOLDQ)) {
      q = (x - 0.705) / 0.028; d = (y - 0.664) / 0.016; q = q * q + d * d;
      if ((q > 0.55 && q < 1) || (q < 0.3 && h2(Math.floor(x * COLS), Math.floor(y * ROWS)) > 0.45)) { return P_STAMP; }
      if (x > 0.61 && x < 0.65 && y > 0.638 && y < 0.652) { return P_LABEL; }
      if (Math.abs(x - 0.672 - (y - 0.63) * 0.15) < 0.004) { return P_STRAP; }
      return P_FOLD;
    }
    if (x > 0.455 && x < 0.52 && y > 0.6 && y < 0.625) { return P_STACK; }
    if (inPoly(x, y, P_DESK)) { return P_DTOP; }
    if (x > 0.44 && y >= 0.7 && y < 0.965) { if (ell(x, y, 0.59, 0.755, 0.006, 0.008)) { return P_KNOB; } if (x > 0.5 && x < 0.68 && y > 0.72 && y < 0.79) { return P_DRAWER; } return P_DFRONT; }
    /* l'orologio */
    dx = (x - 0.66) * A; dy = y - 0.2; d = Math.sqrt(dx * dx + dy * dy);
    if (d < 0.06) { return d > 0.051 ? P_CRIM : P_CLOCK; }
    /* la finestra: i tetti nella nebbia */
    if (x > 0.05 && x < 0.43 && y > 0.09 && y < 0.51) {
      if (x < 0.065 || x > 0.415 || y < 0.105 || y > 0.495 || Math.abs(x - 0.24) < 0.006 || Math.abs(y - 0.29) < 0.005) { return P_FRAME; }
      b = Math.floor(x * 8 + 0.3); f = x * 8 + 0.3 - b;
      if (h2(b, 8) > 0.5 && Math.abs(f - 0.3) < 0.05 && y > pRoof(x) - 0.05) { return P_CHIM; }
      if (y > pRoof(x)) { return (x > 0.33 && x < 0.345 && y > pRoof(x) + 0.02 && y < pRoof(x) + 0.034) ? P_FWIN : P_ROOF; }
      if (y > pRoof2(x)) { return P_ROOF2; }
      return P_SKY;
    }
    if (x > 0.035 && x < 0.445 && y >= 0.51 && y < 0.525) { return P_SILL; }
    if (x > 0.08 && x < 0.4 && y > 0.56 && y < 0.735) { return ((x - 0.08) / 0.016) % 1 < 0.22 ? P_RGAP : P_RAD; }
    if ((x >= 0.4 && x < 0.47 && Math.abs(y - 0.722) < 0.006) || (Math.abs(x - 0.465) < 0.006 && y > 0.722 && y < 0.77)) { return P_PIPE; }
    if (y > 0.755 && y < 0.77) { return P_SKIRT; }
    if (y >= 0.77) { return P_FLOOR; }
    return P_WALL;
  }
  function pratica(F, t) {
    var K = F.memo("f_pratica.mappa", praticaMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var lf = 0.94 + 0.06 * noise(t * 2.1, 4), puls = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 0.9)), 2), sec = Math.floor(t) * PI / 30, EX = 0.714, EY = 0.537;
    var n, x, y, k, r, g, b, v, a, e, dx, dy, d, cf, L, W, wx, wy, fog, q, al, tr, tg, tb, fin, xw, f, sm, w, grp;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; al = 0; tr = tg = tb = 1;
      dx = (x - PLX) * A; dy = y - PLY; d = dx * dx + dy * dy;
      cf = ss(-0.012, 0.02, dy); L = lf * 1.5 * (0.04 + 0.96 * cf) / (1 + d * 34);
      wx = Math.max(0.065 - x, x - 0.415, 0); wy = Math.max(0.105 - y, y - 0.495, 0); W = 0.12 / (1 + (wx * wx + wy * wy) * 45);
      if (k <= P_FWIN && k >= P_SKY) {
        /* fuori: la nebbia che passa, i tetti che ci affogano */
        fog = fbm(x * 3 - t * 0.025, y * 5 + t * 0.004) + 0.3 * noise(x * 7 - t * 0.07, y * 10);
        if (k === P_SKY) { v = 0.05 + 0.07 * fog + 0.03 * ss(0.15, 0.45, y); }
        else if (k === P_ROOF2) { v = 0.025 + 0.035 * fog; }
        else if (k === P_ROOF) { v = 0.008 * (0.7 + 0.6 * noise(x * 80, y * 30)) + 0.018 * fog * ss(0.5, 0.35, y); q = K[n - C]; if (q === P_SKY || q === P_ROOF2) { v += 0.03; } }
        else if (k === P_CHIM) { v = 0.006 + 0.012 * fog; }
        else { v = 0.03 * fog; e = 0.5 * (0.85 + 0.15 * noise(t * 1.3, 7)); r = e; g = e * 0.62; b = e * 0.25; }
        if (y > 0.42) { v *= 1 + 0.07 * Math.sin(y * 170 + t * 5 + 3 * noise(x * 15, t * 0.5)) * ss(0.42, 0.495, y); }   /* il caldo del termosifone fa tremare l'aria */
        r += v * 0.84; g += v * 0.9; b += v;
      } else if (k === P_WALL) {
        al = 0.22 * (0.75 + 0.35 * noise(x * 30, y * 40)) * (0.85 + 0.3 * noise(x * 3 + 1, y * 3)); tr = 0.85; tg = 0.9; tb = 0.82;
        L *= 0.45;
        if (x > PLX) { q = at(K, F, x + (PLX - x) * 0.22, y + (PLY - y) * 0.22); if (q === P_BODY || q === P_HAIR) { al *= 0.35; } }
      } else if (k === P_FRAME) { al = 0.28; tr = 0.95; tg = 0.95; tb = 0.9; L *= 0.6; W *= 1.4; }
      else if (k === P_SILL) { al = 0.45; W *= 1.5; }
      else if (k === P_RAD || k === P_RGAP) {
        fin = ((x - 0.08) / 0.016) % 1;
        if (k === P_RGAP) { al = 0.015; } else { al = 0.3 * (0.35 + 0.65 * Math.sin((fin - 0.22) / 0.78 * PI)); if (y < 0.57) { al *= 1.4; } if (y > 0.72) { al *= 0.6; } }
        tr = 0.95; tg = 0.92; tb = 0.85; W *= 1.4;
      } else if (k === P_PIPE) { al = 0.25; }
      else if (k === P_SKIRT) { al = 0.08; tr = 1; tg = 0.7; tb = 0.5; }
      else if (k === P_FLOOR) {
        xw = (x - 0.45) / (y - 0.55); f = Math.abs(xw * 3) % 1;
        al = 0.12 * (0.6 + 0.5 * noise(xw * 12, y * 20)); if (f < 0.06) { al *= 0.35; } tr = 1; tg = 0.66; tb = 0.42;
        if (x > 0.43) { al *= 0.35; }
        L *= 0.6; W += 0.12 * Math.exp(-Math.pow((x - 0.24 + (y - 0.77) * 0.4) / 0.17, 2)) * ss(0.77, 0.8, y);
      } else if (k === P_DTOP) {
        al = 0.18 * (0.6 + 0.5 * noise(x * 5, y * 220)); tr = 1; tg = 0.68; tb = 0.42;
        e = 0.5 * lf * Math.exp(-((x - PLX) * (x - PLX)) / 0.0016 - ((y - 0.655) * (y - 0.655)) / 0.0002); r += e; g += e * 0.9; b += e * 0.6;
      } else if (k === P_DFRONT || k === P_DRAWER) {
        al = k === P_DRAWER ? 0.09 : 0.065; tr = 1; tg = 0.66; tb = 0.42; L = L * 0.25 + 0.01;
        if (k === P_DRAWER && (K[n - 1] !== k || K[n + 1] !== k || K[n - C] !== k || K[n + C] !== k)) { al *= 0.4; }
      } else if (k === P_KNOB || k === P_LBASE || k === P_LSTEM) {
        al = k === P_LSTEM ? 0.35 : 0.5; tr = 1; tg = 0.78; tb = 0.45; if (x < PLX - 0.012 || (k === P_LSTEM && x < PLX)) { al *= 1.6; }
      } else if (k === P_SHADE) {
        e = 0.2 * lf * (0.6 + 0.4 * ss(0.44, 0.497, y)); r = e * 0.3; g = e * 0.75; b = e * 0.4;
        if (y < 0.448) { r += 0.06; g += 0.08; b += 0.07; }
        if (K[n - 1] !== k || K[n + 1] !== k) { r *= 0.5; g *= 0.5; b *= 0.5; }
      } else if (k === P_SHIN) { v = 3.2 * lf; r = v; g = v * 0.86; b = v * 0.56; }
      else if (k === P_FOLD) { al = 0.42; tr = 1; tg = 0.86; tb = 0.58; if (K[n + C] !== k && K[n + C] !== P_STAMP) { al *= 0.5; } }
      else if (k === P_LABEL) { al = 0.62; }
      else if (k === P_STRAP) { al = 0.1; tr = 1; tg = 0.7; tb = 0.5; }
      else if (k === P_STAMP) { al = 0.42; tr = 1; tg = 0.14; tb = 0.09; }
      else if (k === P_STACK) { al = Math.floor(y * ROWS) % 2 ? 0.36 : 0.12; tr = 1; tg = 0.94; tb = 0.82; }
      else if (k === P_CHAIR) { al = 0.06; tr = 1; tg = 0.62; tb = 0.38; if (K[n - C] !== k) { al = 0.3; } }
      else if (k === P_BODY || k === P_HAIR) {
        /* Ada, quasi nera: la luce della lampada le disegna il profilo dalla parte sinistra e sulla testa */
        grp = function (q) { return q === P_BODY || q === P_HAIR || q === P_HANDP || q === P_CIG; };
        v = k === P_HAIR ? 0.012 : 0.01; r = v; g = v * 0.9; b = v;
        a = (!grp(K[n - 1]) ? 0.5 : 0) + (!grp(K[n - C]) ? 0.3 : 0);
        e = a * Math.min(L, 0.8) * 0.9 + (k === P_HAIR ? 0.03 * L : 0); r += e; g += e * 0.66; b += e * 0.36;
        if (!grp(K[n + 1])) { r += 0.006; g += 0.008; b += 0.014; }
      } else if (k === P_HANDP) { al = 0.3; tr = 1; tg = 0.7; tb = 0.55; }
      else if (k === P_CIG) { al = 0.55; }
      else if (k === P_CLOCK) {
        al = 0.45; tr = 1; tg = 0.94; tb = 0.82;
        dx = (x - 0.66) * A; dy = y - 0.2; d = Math.sqrt(dx * dx + dy * dy);
        if (seg(x, y, 0.66, 0.2, 0.66 + Math.sin(sec) * 0.045 / A, 0.2 - Math.cos(sec) * 0.045) < 0.003) { al = 0.05; }
        if (seg(x, y, 0.66, 0.2, 0.66 + Math.sin(2.1) * 0.03 / A, 0.2 - Math.cos(2.1) * 0.03) < 0.005 || seg(x, y, 0.66, 0.2, 0.66 + Math.sin(-0.5) * 0.042 / A, 0.2 - Math.cos(-0.5) * 0.042) < 0.004) { al = 0.03; }
        if (d > 0.04 && Math.abs(((Math.atan2(dy, dx) / (PI / 6)) % 1 + 1) % 1 - 0.5) > 0.38) { al = 0.08; }
        L += 0.14;
      } else if (k === P_CRIM) { al = 0.08; tr = 1; tg = 0.7; tb = 0.45; L += 0.05; }
      if (al) { r += al * tr * (L + W * 0.5 + 0.008); g += al * tg * (L * 0.8 + W * 0.66 + 0.009); b += al * tb * (L * 0.52 + W * 0.92 + 0.012); }
      /* la brace */
      dx = (x - EX) * A; dy = y - EY; if (dx * dx + dy * dy < 0.00005) { v = 0.6 + 3 * puls; r = v; g = v * 0.3; b = v * 0.1; }
      R[n] = r; G[n] = g; B[n] = b;
      /* l'aria: l'alone sotto il paralume, il cono di luce, il fumo, il grigio della finestra */
      dx = (x - PLX) * A; dy = y - PLY;
      e = lf * 0.0005 / (d + 0.0008) * (0.25 + 0.75 * cf);
      if (dy > 0) { w = 0.035 + dy * 0.9; e += lf * 0.07 * Math.exp(-(dx * dx) / (w * w)) / (1 + dy * 5) * (0.5 + noise(x * 5 + t * 0.05, y * 6)); }
      sm = smoke(x, y, EX, EY, t, 0.42, -0.3); e += sm * (0.015 + 0.35 * L);
      AR[n] += e + W * 0.025; AG[n] += e * 0.78 + W * 0.03; AB[n] += e * 0.5 + W * 0.04;
      dx = (x - EX) * A; dy = y - EY; e = puls * 0.0001 / (dx * dx + dy * dy + 0.0002); AR[n] += e; AG[n] += e * 0.3; AB[n] += e * 0.1;
    }
  }

  /* ==================================================================
     FINALE «IL POSTO». La Direzione lavori: Ada in piedi di spalle
     davanti al plastico della diga sotto vetro; la porta con la sua
     targhetta, una placca chiara; dalla finestra il lago pieno fino
     all'orlo e, di là, la Marcia. Una lampada a sospensione dondola
     appena sopra la teca.
     ================================================================== */
  var Q_WALL = 0, Q_FLOOR = 1, Q_SKIRT = 2, Q_DFRAME = 3, Q_DOOR = 4, Q_PANEL = 5, Q_PLAQ = 6, Q_KNOB = 7, Q_WFRAME = 8, Q_SILL = 9, Q_SKY = 10, Q_FAR = 11, Q_MARCIA = 12,
    Q_CRACK = 13, Q_LAKE = 14, Q_CREST = 15, Q_TABLE = 16, Q_TFRONT = 17, Q_LEG = 18, Q_EDGE = 19, Q_SLOPE = 20, Q_DAM = 21, Q_WATER = 22, Q_BASE = 23, Q_CASE = 24, Q_ADA = 25,
    Q_CORD = 26, Q_SHADE = 27, Q_BULB = 28;
  var QM = [[0.56, 0.29], [0.61, 0.245], [0.66, 0.28], [0.72, 0.225], [0.78, 0.27]];
  function qRidge(x) { return 0.27 - (x - 0.47) * 0.3 - 0.02 * noise(x * 8, 2); }
  function qFar(x) { return 0.19 - 0.05 * noise(x * 4, 6); }
  function qTerr(x) { var u = (x - 0.71) / 0.09; return 0.47 + 0.1 * Math.exp(-u * u) - 0.015 * noise(x * 20, 3); }
  function postoMap(x, y) {
    var i, d;
    if (person(x, y, 0.33, 1.03, 0.62)) { return Q_ADA; }
    /* la teca */
    if (x > 0.48 && x < 0.94 && y > 0.43 && y < 0.62) {
      if (y > 0.6) { return Q_BASE; }
      if (x < 0.485 || x > 0.935 || y < 0.435) { return Q_EDGE; }
      if ((Math.abs(y - 0.452) < 0.003 && x > 0.5 && x < 0.92) || ((Math.abs(x - 0.5) < 0.003 || Math.abs(x - 0.92) < 0.003) && y > 0.452 && y < 0.585)) { return Q_EDGE; }
      if (y > qTerr(x)) {
        d = 0.556 + Math.pow((x - 0.71) / 0.065, 2) * 0.014;
        if (Math.abs(x - 0.71) < 0.065 && y > d && y < d + 0.02) { return Q_DAM; }
        if (Math.abs(x - 0.71) < 0.08 && y <= d && y > 0.53) { return Q_WATER; }
        return Q_SLOPE;
      }
      return Q_CASE;
    }
    if (y >= 0.62 && y < 0.64 && x > 0.43 && x < 0.98) { return Q_TABLE; }
    if (y >= 0.64 && y < 0.67 && x > 0.43 && x < 0.98) { return Q_TFRONT; }
    if (y >= 0.67 && y < 0.86 && ((x > 0.45 && x < 0.47) || (x > 0.94 && x < 0.96))) { return Q_LEG; }
    /* la porta */
    if (x > 0.03 && x < 0.25 && y > 0.08 && y < 0.8) {
      if (x < 0.05 || x > 0.23 || y < 0.1) { return Q_DFRAME; }
      if (x > 0.085 && x < 0.195 && y > 0.185 && y < 0.235) { return Q_PLAQ; }
      if (ell(x, y, 0.213, 0.49, 0.009, 0.012)) { return Q_KNOB; }
      if (x > 0.075 && x < 0.205 && ((y > 0.3 && y < 0.5) || (y > 0.54 && y < 0.76))) { return Q_PANEL; }
      return Q_DOOR;
    }
    /* la finestra */
    if (x > 0.46 && x < 0.96 && y > 0.07 && y < 0.392) {
      if (y >= 0.37) { return Q_SILL; }
      if (x < 0.472 || x > 0.948 || y < 0.082 || Math.abs(x - 0.71) < 0.006) { return Q_WFRAME; }
      if (y > 0.352) { return Q_CREST; }
      if (y > 0.3) { return Q_LAKE; }
      if (y > qRidge(x)) { for (i = 0; i < 4; i++) { if (seg(x, y, QM[i][0], QM[i][1], QM[i + 1][0], QM[i + 1][1]) < 0.0045) { return Q_CRACK; } } return Q_MARCIA; }
      if (y > qFar(x)) { return Q_FAR; }
      return Q_SKY;
    }
    if (y > 0.8) { return Q_FLOOR; }
    if (y > 0.785) { return Q_SKIRT; }
    return Q_WALL;
  }
  function posto(F, t) {
    var K = F.memo("f_posto.mappa", postoMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var sw = 0.014 * Math.sin(t * 0.8), lx = 0.71 + sw, ly = 0.446, lf = 0.93 + 0.07 * noise(t * 1.8, 6), gx = 0.09 + 0.1 * (0.5 + 0.5 * Math.sin(t * 0.35));
    var n, x, y, k, r, g, b, v, a, e, dx, dy, d, cf, L, W, wx, wy, al, tr, tg, tb, q, z, wave, refl;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; al = 0; tr = tg = tb = 1;
      /* la lampada che dondola: il filo, il piatto smaltato, la lampadina */
      if (y < 0.45 && x > 0.6 && x < 0.82) {
        if (y < 0.4 && Math.abs(x - 0.71 - sw * (y + 0.2) / 0.6) < 0.0035) { k = Q_CORD; }
        else if (y >= 0.4 && y < 0.44 && Math.abs(x - lx) < 0.012 + (y - 0.4) * 1.2) { k = Q_SHADE; }
        else if (y >= 0.44 && y < 0.449 && Math.abs(x - lx) < 0.035) { k = Q_BULB; }
      }
      dx = (x - lx) * A; dy = y - ly; d = dx * dx + dy * dy;
      cf = ss(-0.01, 0.03, dy); L = 1.3 * lf * (0.03 + 0.97 * cf) / (1 + d * 14);
      wx = Math.max(0.472 - x, x - 0.948, 0); wy = Math.max(0.082 - y, y - 0.37, 0); W = 0.22 / (1 + (wx * wx + wy * wy) * 22);
      /* il riflesso della lampada che scorre sul vetro della teca */
      refl = 0;
      if (k === Q_CASE || k === Q_SLOPE || k === Q_DAM || k === Q_WATER) { q = (x - 0.48) + (y - 0.43) * 0.8 - 0.14 - sw * 4; refl = 0.07 * Math.exp(-q * q / 0.0007) + 0.025 * Math.exp(-Math.pow(q - 0.2, 2) / 0.0003); }
      if (k === Q_SKY) { v = 0.14 + 0.06 * fbm(x * 3 + t * 0.01, y * 6); r = v * 0.82; g = v * 0.88; b = v; }
      else if (k === Q_FAR) { v = 0.09 + 0.03 * noise(x * 30, y * 40); r = v * 0.82; g = v * 0.88; b = v; }
      else if (k === Q_MARCIA || k === Q_CRACK) {
        /* la Marcia: neve e alberi storti, nella foschia */
        q = noise((x * A + y * 0.45) * 85, y * 10);
        v = q > 0.52 ? 0.012 : 0.08 * (0.8 + 0.3 * noise(x * 50, y * 50));
        v = mix(v, 0.1, 0.15 + 0.25 * ss(0.15, 0.3, y));
        r = v * 0.82; g = v * 0.88; b = v;
        if (k === Q_CRACK) { r = 0.06; g = 0.03; b = 0.028; }
      } else if (k === Q_LAKE) {
        /* il lago pieno fino all'orlo: increspature, e qualche schizzo contro il parapetto */
        z = 1 / (y - 0.292); wave = noise(x * z * 0.8 + t * 0.3, z * 0.6 - t * 0.9);
        v = 0.06 + 0.07 * wave * wave; if (y < 0.312) { v *= 0.5; }
        v += 0.6 * Math.pow(noise(x * 90 - t * 2, t * 1.3 + y * 50), 8) * ss(0.33, 0.35, y);
        r = v * 0.8; g = v * 0.88; b = v;
      } else if (k === Q_CREST) { v = 0.12 * (0.85 + 0.2 * noise(x * 60, y * 60)); if (y < 0.356) { v *= 1.3; } if ((x * 30) % 1 < 0.05) { v *= 0.6; } r = v * 0.85; g = v * 0.88; b = v; }
      else if (k === Q_WFRAME) { al = 0.12; W *= 0.5; }
      else if (k === Q_SILL) { al = 0.4; W *= 1.3; }
      else if (k === Q_WALL) { al = 0.2 * (0.75 + 0.35 * noise(x * 30, y * 40)) * (0.85 + 0.3 * noise(x * 3, y * 3)); tr = 0.9; tg = 0.92; tb = 0.88; }
      else if (k === Q_DFRAME || k === Q_DOOR || k === Q_PANEL) {
        al = (k === Q_DFRAME ? 0.16 : 0.12) * (0.7 + 0.45 * noise(x * 200, y * 6)); tr = 1; tg = 0.68; tb = 0.44;
        if (k === Q_PANEL) { if (K[n - 1] !== k || K[n - C] !== k) { al *= 0.4; } else if (K[n + 1] !== k || K[n + C] !== k) { al *= 1.6; } }
      } else if (k === Q_PLAQ) {
        /* la targhetta nuova: una placca chiara, e un luccichio che la attraversa */
        al = 0.7; tr = 1; tg = 0.92; tb = 0.74;
        if (Math.abs(y - 0.21) < 0.004 && x > 0.095 && x < 0.185) { al *= 0.55; }
        e = 0.45 * Math.exp(-Math.pow((x - gx) * A / 0.012, 2)); r += e; g += e * 0.92; b += e * 0.8;
        if (K[n - 1] !== k || K[n + 1] !== k || K[n - C] !== k || K[n + C] !== k) { al *= 0.6; }
        W = W * 0.8 + 0.06;
      } else if (k === Q_KNOB) { al = 0.5; tr = 1; tg = 0.8; tb = 0.5; if (x < 0.211 && y < 0.487) { al = 1.2; } }
      else if (k === Q_TABLE) { al = 0.22 * (0.7 + 0.4 * noise(x * 6, y * 200)); tr = 1; tg = 0.7; tb = 0.45; }
      else if (k === Q_TFRONT || k === Q_LEG || k === Q_BASE) { al = k === Q_BASE ? 0.14 : 0.09; tr = 1; tg = 0.66; tb = 0.42; L *= k === Q_BASE ? 0.7 : 0.3; }
      else if (k === Q_EDGE) { v = 0.1 + L * 0.3 + W * 0.2; r = v * 0.9; g = v * 0.95; b = v; }
      else if (k === Q_CASE) { al = 0.17 * (0.8 + 0.3 * noise(x * 30, y * 40)); tr = 0.9; tg = 0.92; tb = 0.88; L *= 0.6; }
      else if (k === Q_SLOPE) { al = 0.35 * (0.6 + 0.6 * noise(x * 40, y * 40)); if (h2(n, 5) > 0.85) { al *= 0.3; } tr = 0.82; tg = 0.9; tb = 0.74; }
      else if (k === Q_DAM) { al = 0.75; if (K[n + C] !== k) { al = 0.4; } }
      else if (k === Q_WATER) { al = 0.25; tr = 0.5; tg = 0.72; tb = 1; e = 0.35 * Math.exp(-Math.pow((x - lx) * A / 0.02, 2) - Math.pow((y - 0.54) / 0.008, 2)); r += e; g += e * 0.9; b += e * 0.7; }
      else if (k === Q_ADA) {
        v = 0.006; r = v; g = v; b = v * 1.2;
        e = (K[n + 1] !== k ? 0.12 + 0.6 * Math.min(L, 0.5) : 0) + (K[n - 1] !== k ? 0.04 : 0); r += e; g += e * 0.7; b += e * 0.45;
        if (K[n - C] !== k) { r += 0.05; g += 0.06; b += 0.08; }
      } else if (k === Q_FLOOR) {
        al = 0.12 * (0.65 + 0.5 * noise(x * 4, y * 90)); if ((y * 60 + Math.floor(x * 8) * 0.5) % 1 < 0.06) { al *= 0.5; } tr = 1; tg = 0.66; tb = 0.42;
        if (x > 0.43 && x < 0.98 && y < 0.88) { al *= 0.45; }
        if (person(x, y + 0.03, 0.33, 1.03, 0.62)) { al *= 0.6; }
        e = 0.05 * Math.exp(-Math.pow((x - 0.7) / 0.18, 2)) * ss(0.8, 0.86, y); r += e * 0.8; g += e * 0.88; b += e;
      } else if (k === Q_SKIRT) { al = 0.08; }
      else if (k === Q_CORD) { v = 0.012; r = v; g = v; b = v; }
      else if (k === Q_SHADE) { v = 0.03; if (y < 0.405 || Math.abs(x - lx) > 0.008 + (y - 0.4) * 1.2) { v = 0.18; } r = v * 0.8; g = v * 0.9; b = v * 0.85; }
      else if (k === Q_BULB) { v = 3.5 * lf; r = v; g = v * 0.86; b = v * 0.58; }
      if (al) { r += al * tr * (L + W * 0.55 + 0.012); g += al * tg * (L * 0.82 + W * 0.62 + 0.013); b += al * tb * (L * 0.55 + W * 0.75 + 0.016); }
      r += refl; g += refl * 0.92; b += refl * 0.8;
      R[n] = r; G[n] = g; B[n] = b;
      /* l'aria: l'alone della lampadina, il cono sopra la teca, la luce grigia che entra dalla finestra, la polvere */
      e = lf * 0.0004 / (d + 0.0006) * (0.25 + 0.75 * cf);
      if (dy > 0) { a = 0.03 + dy * 0.7; e += lf * 0.06 * Math.exp(-(dx * dx) / (a * a)) / (1 + dy * 6); }
      a = W * 0.035 + Math.pow(noise(x * 70 + t * 0.15, y * 70 - t * 0.2), 12) * W * 0.4;
      AR[n] += e + a * 0.85; AG[n] += e * 0.82 + a * 0.9; AB[n] += e * 0.55 + a;
    }
  }

  /* ==================================================================
     FINALE «NOTIZIE FALSE». Un tavolo visto da sopra, sotto una lampada:
     la prima pagina col titolo grande («LA MONTAGNA / SI MUOVE»), e
     sopra, di traverso, l'atto del tribunale col timbro rosso. Una tazza
     col vapore, una sigaretta che fuma nel posacenere.
     ================================================================== */
  var N_TABLE = 0, N_PAPER = 1, N_HEAD = 2, N_MAST = 3, N_RULE = 4, N_TEXT = 5, N_PHOTO = 6, N_ACT = 7, N_ATXT = 8, N_STAMP = 9, N_COFFEE = 10, N_CUPIN = 11, N_RIM = 12,
    N_HANDLE = 13, N_SAUCER = 14, N_TRAY = 15, N_ASH = 16, N_CIG = 17, N_PEN = 18;
  var NCA = Math.cos(0.14), NSA = Math.sin(0.14), nzL = null;
  function nzLetters() {
    if (!nzL) { nzL = letters([[12, 17, "LA MONTAGNA", 2, 1], [24, 30, "SI MUOVE", 2, 1], [17, 7, "LA VOCE DELLE VALLI", 1, 2]]); }
    return nzL;
  }
  function nzInAct(x, y) {
    var dx = (x - 0.47) * A, dy = y - 0.715, u = dx * NCA + dy * NSA, v = -dx * NSA + dy * NCA;
    return Math.abs(u) < 0.165 && Math.abs(v) < 0.19;
  }
  function notizieMap(x, y) {
    var L = nzLetters(), i = Math.floor(x * COLS), j = Math.floor(y * ROWS), dx, dy, d, u, v, li, c, ci;
    /* la tazza sul piattino */
    dx = (x - 0.885) * A; dy = y - 0.2; d = Math.sqrt(dx * dx + dy * dy);
    if (d < 0.034) { return N_COFFEE; }
    if (d < 0.041) { return N_CUPIN; }
    if (d < 0.048) { return N_RIM; }
    if (seg(x, y, 0.935, 0.2, 0.962, 0.205) < 0.008) { return N_HANDLE; }
    if (d < 0.082) { return N_SAUCER; }
    /* il posacenere e la sigaretta */
    if (seg(x, y, 0.862, 0.735, 0.955, 0.7) < 0.0065) { return N_CIG; }
    dx = (x - 0.875) * A; dy = y - 0.74; d = Math.sqrt(dx * dx + dy * dy);
    if (d < 0.068) { return d > 0.054 ? N_TRAY : N_ASH; }
    /* la penna */
    if (seg(x, y, 0.1, 0.85, 0.27, 0.915) < 0.008) { return N_PEN; }
    /* l'atto, di traverso */
    dx = (x - 0.47) * A; dy = y - 0.715; u = dx * NCA + dy * NSA; v = -dx * NSA + dy * NCA;
    if (Math.abs(u) < 0.165 && Math.abs(v) < 0.19) {
      dx = u - 0.075; dy = v - 0.115; d = Math.sqrt(dx * dx + dy * dy);
      if ((d > 0.036 && d < 0.045) || (d > 0.024 && d < 0.029) || (d < 0.02 && h2(i, j) > 0.55)) { return N_STAMP; }
      if (v > -0.17 && v < -0.152 && Math.abs(u) < 0.085) { return N_ATXT; }
      if (v > -0.13 && v < 0.07) { li = Math.floor((v + 0.13) / 0.0165); if (((v + 0.13) / 0.0165) % 1 < 0.45 && u > -0.14 && u < 0.14 - (li % 5 === 4 ? 0.12 * h2(li, 3) + 0.05 : 0.03 * h2(li, 5))) { return N_ATXT; } }
      if (u > -0.13 && u < -0.02 && Math.abs(v - 0.13 - 0.008 * Math.sin(u * 110)) < 0.0035) { return N_ATXT; }
      return N_ACT;
    }
    /* il giornale */
    if (i >= 7 && i <= 102 && j >= 5 && j <= 83) {
      if (L[j * COLS + i] === 1) { return N_HEAD; }
      if (L[j * COLS + i] === 2) { return N_MAST; }
      if ((j === 13 || j === 14 || j === 42) && i >= 9 && i <= 100) { return N_RULE; }
      if (j >= 45 && j <= 82 && i >= 9 && i <= 100) {
        if (i >= 79 && j <= 62) { return N_PHOTO; }
        c = Math.floor((i - 9) / 23); ci = (i - 9) % 23;
        if (j % 2 === 0 && ci < 21 - (h2(c * 97 + j, 3) > 0.85 ? Math.floor(h2(c, j) * 14) : 0)) { return N_TEXT; }
      }
      return N_PAPER;
    }
    return N_TABLE;
  }
  function nzShadow(x, y) {
    var dx, dy;
    if (nzInAct(x - 0.01, y - 0.014) && !nzInAct(x, y)) { return 1; }
    dx = (x - 0.895) * A; dy = y - 0.214; if (dx * dx + dy * dy < 0.0072) { return 1; }
    dx = (x - 0.885) * A; dy = y - 0.754; if (dx * dx + dy * dy < 0.0049) { return 1; }
    return 0;
  }
  function notizie(F, t) {
    var K = F.memo("f_notizie.mappa", notizieMap), S = F.memo("f_notizie.ombra", nzShadow), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB;
    var lf = 0.93 + 0.07 * noise(t * 1.6, 2), em = 0.6 + 0.5 * Math.pow(Math.max(0, Math.sin(t * 1.1)), 4);
    var n, x, y, k, r, g, b, al, tr, tg, tb, L, dx, dy, d, e, v, pu, pv, al2, cy, w, sm;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; tr = tg = tb = 1; al = 0;
      dx = (x - 0.52) * A; dy = y - 0.3; L = lf * (0.04 + 1.15 / (1 + (dx * dx + dy * dy) * 7));
      if (k === N_TABLE) {
        al = 0.07 * (0.55 + 0.6 * noise(x * 4, y * 110 + noise(x * 2, y * 3) * 4)); if ((y * 6.5) % 1 < 0.02) { al *= 0.3; } tr = 1; tg = 0.62; tb = 0.38;
      } else if (k === N_PAPER || k === N_RULE || k === N_TEXT || k === N_HEAD || k === N_MAST) {
        al = 0.36 * (0.9 + 0.15 * noise(x * 60, y * 60)) * (1 - 0.15 * ss(0.3, 0.06, Math.abs(x - 0.415))); tr = 0.96; tg = 0.92; tb = 0.8;
        if (Math.abs(x - 0.415) < 0.004) { al *= 0.75; }
        if (k === N_HEAD) { al = 0.01; } else if (k === N_MAST) { al = 0.03; } else if (k === N_RULE) { al = 0.07; } else if (k === N_TEXT) { al *= 0.38; }
      } else if (k === N_PHOTO) {
        /* la fotografia: il versante, e la crepa */
        pu = (x * COLS - 79) / 21; pv = (y * ROWS - 45) / 17;
        al = pv > 0.75 - pu * 0.55 ? 0.12 + 0.1 * noise(x * 90, y * 90) : 0.32;
        if (Math.abs(pv - (0.62 - pu * 0.3) - 0.1 * Math.abs(((pu * 4) % 2) - 1)) < 0.05 && pu > 0.2 && pu < 0.9) { al = 0.03; }
        tr = 0.9; tg = 0.9; tb = 0.86;
      } else if (k === N_ACT) { al = 0.6; tr = 1; tg = 0.99; tb = 0.95; }
      else if (k === N_ATXT) { al = 0.12; }
      else if (k === N_STAMP) { al = 0.5; tr = 0.85; tg = 0.12; tb = 0.08; }
      else if (k === N_COFFEE) {
        al = 0.02; tr = 0.6; tg = 0.35; tb = 0.2;
        dx = (x - 0.885) * A; dy = y - 0.2; d = Math.sqrt(dx * dx + dy * dy);
        e = 0.012 * (0.5 + 0.5 * Math.sin(d * 350 - t * 3)); r += e; g += e * 0.7; b += e * 0.5;
        dx = (x - 0.874 - 0.002 * Math.sin(t * 1.3)) * A / 0.008; dy = (y - 0.193) / 0.006; if (dx * dx + dy * dy < 1) { e = 0.9 * L; r += e; g += e * 0.86; b += e * 0.6; }
      } else if (k === N_CUPIN) { al = 0.35; if (x > 0.885) { al = 0.55; } }
      else if (k === N_RIM) { al = 0.8; }
      else if (k === N_HANDLE) { al = 0.55; }
      else if (k === N_SAUCER) { dx = (x - 0.885) * A; dy = y - 0.2; d = Math.sqrt(dx * dx + dy * dy); al = 0.5; if (Math.abs(d - 0.06) < 0.004) { al = 0.3; } if (d > 0.076) { al = 0.7; } }
      else if (k === N_TRAY) { dx = (x - 0.875) * A; dy = y - 0.74; al = 0.22 + 0.4 * Math.max(0, -(dx * 0.5 + dy) / 0.06); tr = 0.85; tg = 0.92; tb = 1; }
      else if (k === N_ASH) { al = 0.1 * (0.6 + 0.8 * noise(x * 80, y * 80)); }
      else if (k === N_CIG) { al = 0.6; dx = (x - 0.862) * A; dy = y - 0.735; if (dx * dx + dy * dy < 0.00006) { al = 0; v = 0.4 + 2.2 * em; r = v; g = v * 0.3; b = v * 0.1; } }
      else if (k === N_PEN) { al = 0.03; if (seg(x, y, 0.1, 0.846, 0.27, 0.911) < 0.003) { al = 0.45; } if (x > 0.22 && x < 0.25) { tr = 1; tg = 0.8; tb = 0.4; al *= 2; } }
      if (S[n] && k !== N_ACT && k !== N_ATXT && k !== N_STAMP) { al *= 0.3; }
      R[n] = r + al * tr * L; G[n] = g + al * tg * L * 0.88; B[n] = b + al * tb * L * 0.68;
      /* l'aria: il vapore sopra la tazza, il fumo che va verso il giornale */
      dx = (x - 0.885) * A; dy = y - 0.2; d = Math.sqrt(dx * dx + dy * dy); e = 0;
      if (d < 0.15) { e = ss(0.15, 0.035, d) * Math.pow(sat(noise(x * 16 + Math.sin(t * 0.4) * 1.5, y * 16 - t * 0.45) * 1.5 - 0.45), 2) * 0.1 * L; }
      al2 = 0.862 - x;
      if (al2 > 0 && al2 < 0.45) {
        cy = 0.735 - al2 * 0.45 + 0.09 * al2 * Math.sin(al2 * 14 - t * 1.3); w = 0.006 + al2 * 0.09; dy = y - cy;
        if (dy * dy < w * w * 6) { sm = Math.exp(-(dy * dy) / (w * w)) * (0.35 + 0.65 * noise(x * 22 - t * 0.3, y * 22 + t * 0.8)) * ss(0.45, 0.15, al2) * ss(0, 0.02, al2); e += sm * (0.015 + 0.25 * L); }
      }
      dx = (x - 0.862) * A; dy = y - 0.735;
      AR[n] += e; AG[n] += e * 0.9; AB[n] += e * 0.8;
      v = em * 0.00008 / (dx * dx + dy * dy + 0.0002); AR[n] += v; AG[n] += v * 0.3; AB[n] += v * 0.1;
    }
  }

  /* ==================================================================
     FINALE «ACQUA BASSA». Il lago all'alba, sceso di undici metri: una
     fascia larga di fango a righe (i segni dei livelli), una barca
     rimasta all'asciutto, i ceppi degli alberi annegati; di là, la
     Marcia ferma con la sua crepa a M, la diga in fondo. Piccolissimi,
     sul coronamento, due carabinieri portano via un uomo col berretto.
     ================================================================== */
  var A_SKY = 0, A_FAR = 1, A_FLANK = 2, A_CREST = 3, A_DAM = 4, A_DAMB = 5, A_MID = 6, A_MARCIA = 7, A_CRACK = 8, A_FARB = 9, A_WATER = 10, A_BANK = 11, A_BOAT = 12, A_STUMP = 13, A_FORE = 14, A_FIG = 15;
  var AM = [[0.58, 0.43], [0.645, 0.37], [0.695, 0.41], [0.76, 0.33], [0.83, 0.4]];
  var STUMPS = [[0.58, 0.64], [0.66, 0.7], [0.8, 0.62], [0.46, 0.76], [0.9, 0.81], [0.36, 0.66], [0.1, 0.79]];
  var AGX = 0.6, AGY = 0.27;
  function aFar(x) { return 0.285 - 0.06 * noise(x * 3, 2) - 0.05 * ss(0.35, 0, x) + 0.11 * ss(0.03, 0.12, x) * ss(0.42, 0.33, x); }
  function aMid(x) { return 0.275 + 0.05 * ss(0.44, 0.35, x) + 0.015 * noise(x * 10, 4); }
  function aMarc(x) { return 0.46 - (x - 0.45) * 0.6 + 0.015 * noise(x * 7, 8); }
  function aNear(x) { return 0.56 + 0.01 * Math.sin(x * 7 + 1) + 0.012 * noise(x * 12, 5); }
  function acquaMap(x, y) {
    var i, s, hh;
    if (y > 0.93) { return A_FORE; }
    if (y > aNear(x)) {
      if (Math.abs(x - 0.24) < 0.07 && y > 0.662 && y < 0.69 - Math.pow((x - 0.24) / 0.07, 2) * 0.018) { return A_BOAT; }
      for (i = 0; i < STUMPS.length; i++) { s = STUMPS[i]; hh = 0.012 + (s[1] - 0.56) * 0.12; if (Math.abs(x - s[0]) < 0.003 + hh * 0.15 && y > s[1] - hh && y < s[1]) { return A_STUMP; } }
      return A_BANK;
    }
    if (y > 0.475) { return A_WATER; }
    if (y > 0.44) { return x > 0.03 ? A_FARB : A_FLANK; }
    if (x > 0.45 && y > aMarc(x)) { for (i = 0; i < 4; i++) { if (seg(x, y, AM[i][0], AM[i][1], AM[i + 1][0], AM[i + 1][1]) < 0.005) { return A_CRACK; } } return A_MARCIA; }
    if (x < 0.04 + 0.08 * ss(0.1, 0.44, y) && y > 0.1) { return A_FLANK; }
    if (x <= 0.36 && y > 0.326) { return y > 0.336 ? (y > 0.392 ? A_DAMB : A_DAM) : A_CREST; }
    if (x > 0.355 && y > aMid(x)) { return A_MID; }
    if (y > aFar(x)) { return A_FAR; }
    return A_SKY;
  }
  function acqua(F, t) {
    var K = F.memo("f_acqua.mappa", acquaMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var P = 0.37 - ((t * 0.006) % 0.33), FC = [Math.floor(P * COLS), Math.floor((P + 0.012) * COLS), Math.floor((P + 0.024) * COLS)];
    var n, x, y, k, r, g, b, v, a, e, dx, gl, c, q, i, j, f, w, lev, pd, wave, hz, mist, sky;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* i tre, sul coronamento: un carabiniere, l'uomo col berretto, l'altro carabiniere */
      if (y > 0.28 && y < 0.33 && (k === A_FAR || k === A_SKY || k === A_MID || k === A_CREST)) {
        i = n % COLS; j = (n - i) / COLS;
        for (f = 0; f < 3; f++) { if (FC[f] * 1 >= 6 && FC[f] <= 47 && ((i === FC[f] && j >= (f === 1 ? 26 : 25) && j <= 28) || (f !== 1 && j === 25 && i === FC[f] + 1))) { k = A_FIG; } }
      }
      dx = (x - AGX) * A; gl = Math.exp(-dx * dx * 5);
      sky = 0.07 + 0.2 * ss(0, 0.3, y) + 0.35 * gl * Math.exp(-Math.max(0, AGY - y) * 6);
      if (k === A_SKY) {
        c = ss(0.48, 0.75, fbm(x * 2 + t * 0.008, y * 8 - t * 0.003));
        v = sky * (1 - 0.35 * c); e = c * gl * 0.12 * ss(0.05, 0.25, y);
        r = v * 0.7 + e; g = v * 0.8 + e * 0.92; b = v + e * 0.9;
      } else if (k === A_FAR) {
        v = 0.035 + 0.015 * noise(x * 30, y * 30) + 0.035 * ss(0.5, 0.7, noise(x * 12, y * 25)); v = mix(v, sky * 0.7, 0.3);
        r = v * 0.72; g = v * 0.82; b = v;
      } else if (k === A_FLANK || k === A_MID) {
        v = 0.025 + 0.06 * ss(0.55, 0.75, noise(x * 30, y * 20)); v = mix(v, 0.1, 0.25 * ss(0.3, 0.44, y));
        r = v * 0.75; g = v * 0.82; b = v;
      } else if (k === A_CREST) { v = 0.3; r = v * 0.85; g = v * 0.9; b = v; }
      else if (k === A_DAM) { v = 0.15 * (0.85 + 0.3 * noise(x * 40, y * 60)); if ((x * 40) % 1 < 0.08) { v *= 0.6; } r = v * 0.85; g = v * 0.9; b = v; }
      else if (k === A_DAMB) { q = (y - 0.392) * 180; v = (0.07 + 0.03 * (Math.floor(q) % 2)) * (0.8 + 0.4 * noise(x * 60, y * 30)); if (q % 1 < 0.15) { v *= 0.6; } r = v * 0.85; g = v * 0.85; b = v; }
      else if (k === A_MARCIA || k === A_CRACK) {
        /* la Marcia: alberi storti verso il lago, neve fra i tronchi, la foschia del mattino */
        q = noise((x * A + y * 0.5) * 90, y * 12);
        v = q > 0.52 ? 0.01 : 0.085 * (0.8 + 0.4 * noise(x * 50, y * 50));
        v = mix(v, 0.1, 0.15 + 0.25 * ss(0.3, 0.44, y));
        r = v * 0.75; g = v * 0.84; b = v;
        if (k === A_CRACK) { r = 0.05; g = 0.022; b = 0.02; }
      } else if (k === A_FARB) {
        q = (y - 0.44) * 260; v = (Math.floor(q) % 2 ? 0.1 : 0.075) * (0.8 + 0.4 * noise(x * 40, y * 90)); v = mix(v, 0.12, 0.3);
        r = v * 0.88; g = v * 0.86; b = v * 0.9;
      } else if (k === A_WATER) {
        /* l'acqua bassa, ferma: rispecchia l'alba */
        wave = noise(x * 60 + t * 0.2, y * 300 - t * 0.5);
        v = 0.06 + 0.07 * ss(0.48, 0.56, y) + 0.03 * wave;
        e = 0.3 * Math.exp(-Math.pow((x - AGX + 0.01 * (wave - 0.5)) * A, 2) / 0.004) * (0.6 + 0.6 * wave);
        if (y < 0.49) { v *= 0.6; }
        r = v * 0.68 + e; g = v * 0.8 + e * 0.92; b = v + e * 0.9;
      } else if (k === A_BANK) {
        /* il fango a righe: i segni di ogni livello, come gli anelli di una vasca */
        q = 0.26 / (y - 0.45); lev = q * 2.2 + 0.25 * noise(x * 6, 1); f = lev % 1;
        v = (Math.floor(lev) % 2 ? 0.085 : 0.07) * (0.6 + 0.7 * noise(x * 18 * q, y * 45));
        if (f < 0.06) { v *= 0.55; } else if (f < 0.12) { v *= 1.3; }
        r = v * 0.92; g = v * 0.86; b = v * 0.86;
        pd = ss(0.64, 0.72, noise(x * 5 * q + 2, lev * 1.1));
        if (pd > 0) { v = 0.12 + 0.12 * Math.exp(-dx * dx * 8) + 0.03 * noise(x * 80 + t * 0.4, y * 200); r = mix(r, v * 0.68, pd); g = mix(g, v * 0.8, pd); b = mix(b, v, pd); }
        e = ss(0.6, 0.56, y) * 0.04; r += e * 0.7; g += e * 0.8; b += e;
      } else if (k === A_BOAT) { v = 0.03; if (K[n - C] !== k) { v = 0.15; } r = v; g = v * 0.8; b = v * 0.7; }
      else if (k === A_STUMP) { v = 0.02; if (K[n - C] !== k) { v = 0.1; } r = v; g = v * 0.85; b = v * 0.8; }
      else if (k === A_FORE) { v = 0.045 * (0.6 + 0.6 * noise(x * 12, y * 30)); r = v * 0.92; g = v * 0.86; b = v * 0.86; }
      else if (k === A_FIG) { v = 0.008; r = v; g = v; b = v * 1.2; }
      R[n] = r; G[n] = g; B[n] = b;
      /* l'aria: la nebbia bassa sull'acqua che va, la foschia dell'orizzonte */
      mist = ss(0.42, 0.5, y) * ss(0.68, 0.52, y) * (0.4 + 0.9 * noise(x * 4 - t * 0.03, y * 12)) * 0.045;
      hz = 0.04 * gl * Math.exp(-Math.abs(y - 0.3) * 10);
      AR[n] += mist * 0.8 + hz; AG[n] += mist * 0.88 + hz * 0.92; AB[n] += mist + hz * 0.9;
    }
  }

  /* ==================================================================
     FINALE «AL LUPO». L'alba sulla piazza della Pieve: il campanile con
     la campana che dondola ancora, una fila di gente con coperte e
     fagotti che torna verso le case piano, nella neve; qualche lanterna
     ancora accesa; in fondo la Marcia, intatta, con la sua crepa.
     ================================================================== */
  var L_SKY = 0, L_MARC = 1, L_CRACK = 2, L_HOUSE = 3, L_ROOF = 4, L_WIN = 5, L_DWIN = 6, L_CHIM = 7, L_TOWER = 8, L_OPEN = 9, L_TROOF = 10, L_CLOCK = 11, L_CHURCH = 12,
    L_CROOF = 13, L_RHOUSE = 14, L_RROOF = 15, L_RWIN = 16, L_RWF = 17, L_DOOR = 18, L_LANT = 19, L_SNOW = 20, L_PATH = 21, L_CORN = 22, L_BELL = 23, L_BLANK = 24,
    L_COAT = 25, L_BUNDLE = 26, L_FLANT = 27;
  var LM = [[0.42, 0.4], [0.5, 0.28], [0.57, 0.35], [0.65, 0.23], [0.73, 0.33]];
  var LH = [[0.27, 0.37, 0.5, 0.45], [0.39, 0.5, 0.49, 0.43], [0.52, 0.6, 0.51, 0.465], [0.62, 0.76, 0.48, 0.42]];
  var LWIN = [[0.3, 0.315, 0.53, 0.555, 0], [0.43, 0.448, 0.525, 0.55, 1], [0.55, 0.565, 0.53, 0.555, 0], [0.69, 0.708, 0.515, 0.54, 1]];
  function lRidge(x) { return 0.12 + 0.28 * ss(0.6, 0.15, x) + 0.025 * noise(x * 7, 3); }
  function lupoMap(x, y) {
    var i, h, mid, hw, rt, dx, dy;
    /* il campanile: la cella campanaria aperta, la cornice, l'orologio */
    if (x > 0.07 && x < 0.2 && y > 0.105 && y < 0.87) {
      if (x > 0.095 && x < 0.175 && y > 0.14 && y < 0.27) { dx = (x - 0.135) * A; dy = y - 0.175; if (y > 0.175 || dx * dx + dy * dy < 0.036 * 0.036) { return L_OPEN; } }
      if (y < 0.12 || (y > 0.28 && y < 0.292)) { return L_CORN; }
      dx = (x - 0.135) * A; dy = y - 0.36; if (dx * dx + dy * dy < 0.03 * 0.03) { return L_CLOCK; }
      return L_TOWER;
    }
    if (y <= 0.105 && Math.abs(x - 0.135) < 0.075 * y / 0.105) { return L_TROOF; }
    /* la chiesa, a sinistra */
    if (x <= 0.07 && y > 0.42 - x * 0.4 && y < 0.87) { return y < 0.445 - x * 0.4 ? L_CROOF : L_CHURCH; }
    /* la casa vicina, a destra */
    rt = 0.33 - (x - 0.78) * 0.6;
    if (x > 0.78 && y > rt && y < 0.87) {
      if (y < rt + 0.035) { return L_RROOF; }
      if (x > 0.8) {
        if (x > 0.85 && x < 0.93 && y > 0.42 && y < 0.53) { return (Math.abs(x - 0.89) < 0.004 || Math.abs(y - 0.475) < 0.004 || x < 0.856 || x > 0.924 || y < 0.426 || y > 0.524) ? L_RWF : L_RWIN; }
        if (x > 0.83 && x < 0.9 && y > 0.64) { return L_DOOR; }
        if (x > 0.94 && x < 0.962 && y > 0.6 && y < 0.632) { return L_LANT; }
        return L_RHOUSE;
      }
    }
    if (y > 0.6) { return Math.abs(y - (0.75 + 0.006 * Math.sin(x * 18))) < 0.022 && x > 0.15 && x < 0.85 ? L_PATH : L_SNOW; }
    /* le case in fondo alla piazza */
    if (x > 0.565 && x < 0.577 && y > 0.45 && y < 0.49) { return L_CHIM; }
    for (i = 0; i < 4; i++) {
      h = LH[i];
      if (x > h[0] - 0.01 && x < h[1] + 0.01) {
        mid = (h[0] + h[1]) / 2; hw = (h[1] - h[0]) / 2 + 0.01;
        if (y > h[3] + Math.abs(x - mid) / hw * (h[2] - h[3]) && y < h[2] + 0.008) { return L_ROOF; }
        if (x > h[0] && x < h[1] && y >= h[2] + 0.008) { h = LWIN[i]; if (x > h[0] && x < h[1] && y > h[2] && y < h[3]) { return h[4] ? L_WIN : L_DWIN; } return L_HOUSE; }
      }
    }
    if (y > lRidge(x)) { for (i = 0; i < 4; i++) { if (seg(x, y, LM[i][0], LM[i][1], LM[i + 1][0], LM[i + 1][1]) < 0.0045) { return L_CRACK; } } return L_MARC; }
    return L_SKY;
  }
  var LUPO_FX = [], LUPO_FB = [], LUPO_FH = [], LUPO_LX = [], LUPO_LY = [], LUPO_LF = [];
  function lupo(F, t) {
    var K = F.memo("f_lupo.mappa", lupoMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var ba = 0.55 * Math.sin(t * 2.3) * (0.75 + 0.25 * Math.sin(t * 0.23)), sa = Math.sin(ba), ca = Math.cos(ba);
    var n, x, y, k, r, g, b, v, a, e, dx, dy, d, q, i, nl, lx, ly, lw, w, along, across, gl, c, Ls, Ai, fig, sm;
    /* la fila: sette figure che vanno piano verso destra, sbucando da dietro il campanile e sparendo dietro la casa */
    nl = 0;
    for (i = 0; i < 7; i++) {
      LUPO_FX[i] = 0.16 + ((i * 0.097 + t * 0.011) % 0.68); LUPO_FH[i] = i % 3 === 2 ? 0.095 : 0.15;
      LUPO_FB[i] = 0.758 + (i % 2) * 0.008 - 0.004 * Math.abs(Math.sin(t * 2.6 + i * 1.3));
      if (i % 3 === 0) { LUPO_LX[nl] = LUPO_FX[i] + 0.12 * LUPO_FH[i] / A; LUPO_LY[nl] = LUPO_FB[i] - 0.06; LUPO_LF[nl] = 0.85 + 0.15 * noise(t * 3, i); nl++; }
    }
    LUPO_LX[nl] = 0.951; LUPO_LY[nl] = 0.616; LUPO_LF[nl] = 0.85 + 0.15 * noise(t * 2.6, 11); nl++;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* la campana, nella cella: il ceppo e la campana che va */
      if (k === L_OPEN) {
        dx = (x - 0.135) * A; dy = y - 0.165; along = dx * sa + dy * ca; across = dx * ca - dy * sa;
        if (along > -0.006 && along < 0.012 && Math.abs(across) < 0.022) { k = L_BELL; }
        else if (along >= 0.012 && along < 0.075) { w = 0.012 + (along - 0.012) * 0.3 + (along > 0.06 ? (along - 0.06) * 1.5 : 0); if (Math.abs(across) < w) { k = L_BELL; } }
      }
      /* le figure */
      fig = 0;
      if (y > 0.58 && y < 0.78 && (k === L_SNOW || k === L_PATH || k === L_HOUSE || k === L_ROOF || k === L_MARC || k === L_SKY || k === L_WIN || k === L_DWIN)) {
        for (i = 0; i < 7 && !fig; i++) {
          dx = (x - LUPO_FX[i]) * A / LUPO_FH[i]; dy = (y - LUPO_FB[i]) / LUPO_FH[i];
          if (Math.abs(dx) > 0.35 || dy > 0.02 || dy < -1) { continue; }
          if (i % 3 === 1) {
            if (person(x, y, LUPO_FX[i], LUPO_FB[i], LUPO_FH[i])) { fig = L_COAT; }
            else if ((dx + 0.17) * (dx + 0.17) + (dy + 0.6) * (dy + 0.6) < 0.017) { fig = L_BUNDLE; }
          } else {
            w = 0.09 + (dy + 0.98) * 0.16; if (dy < -0.86) { w *= Math.sqrt(sat((dy + 0.98) / 0.12)); }
            if (dy < -0.06 && Math.abs(dx) < w) { fig = L_BLANK; }
            else if (dy >= -0.06 && dy < 0.01 && (Math.abs(dx - 0.05 - 0.03 * Math.sin(t * 2.6 + i)) < 0.03 || Math.abs(dx + 0.05 - 0.03 * Math.sin(t * 2.6 + i + PI)) < 0.03)) { fig = L_COAT; }
          }
          if (!fig && i % 3 === 0 && Math.abs(x - (LUPO_FX[i] + 0.12 * LUPO_FH[i] / A)) < 0.006 && Math.abs(y - (LUPO_FB[i] - 0.06)) < 0.008) { fig = L_FLANT; }
        }
        if (fig) { k = fig; }
      }
      /* le lanterne: la luce che cade sulla neve e sulle figure */
      Ls = 0; Ai = 0;
      if (y > 0.45) { for (i = 0; i < nl; i++) { dx = (x - LUPO_LX[i]) * A; dy = y - LUPO_LY[i]; d = dx * dx + dy * dy; Ls += LUPO_LF[i] * 0.22 / (1 + d * 700); Ai += LUPO_LF[i] * 0.00025 / (d + 0.0004); } }
      dx = (x - 0.85) * A; gl = Math.exp(-dx * dx * 6) * Math.exp(-Math.abs(y - 0.13) * 5);
      if (k === L_SKY || k === L_OPEN) {
        c = ss(0.5, 0.78, fbm(x * 2.2 + t * 0.01, y * 7));
        v = (0.04 + 0.08 * ss(0, 0.4, y)) * (1 - 0.3 * c); e = 0.14 * gl + c * gl * 0.08;
        r = v * 0.68 + e; g = v * 0.8 + e * 0.85; b = v + e * 0.78;
      } else if (k === L_MARC || k === L_CRACK) {
        q = noise((x * A + y * 0.45) * 95, y * 11);
        v = q > 0.55 ? 0.01 : 0.075 * (0.8 + 0.4 * noise(x * 40, y * 40));
        v = mix(v, 0.085, 0.15 + 0.45 * ss(0.3, 0.58, y));
        r = v * 0.72; g = v * 0.82; b = v;
        if (k === L_CRACK) { r = 0.045; g = 0.03; b = 0.03; }
      } else if (k === L_HOUSE) { v = 0.03 * (0.8 + 0.4 * noise(x * 50, y * 50)); v = mix(v, 0.06, 0.3); r = v * 0.8; g = v * 0.85; b = v; }
      else if (k === L_ROOF) { v = 0.17 * (0.85 + 0.2 * noise(x * 60, y * 30)); if (K[n + C] !== k) { v *= 0.4; } r = v * 0.8; g = v * 0.88; b = v; }
      else if (k === L_WIN) { v = 0.6 * (0.88 + 0.12 * noise(t * 1.4, x * 9)); r = v; g = v * 0.6; b = v * 0.24; }
      else if (k === L_DWIN) { v = 0.015; r = v; g = v; b = v * 1.2; }
      else if (k === L_CHIM) { v = 0.05; r = v * 0.85; g = v * 0.85; b = v; }
      else if (k === L_TOWER || k === L_CORN || k === L_CLOCK || k === L_CHURCH) {
        /* la pietra del campanile, a corsi; il lato verso l'alba un po' più chiaro */
        q = y / 0.022; a = (x - 0.07) / 0.026 + (Math.floor(q) % 2) * 0.5;
        v = 0.04 * (0.75 + 0.5 * noise(x * 60, y * 60)) * ((q % 1) < 0.12 || (a % 1) < 0.08 ? 0.55 : 1);
        if (k === L_CHURCH) { v = 0.04 * (0.8 + 0.4 * noise(x * 40, y * 40)); }
        if (x > 0.185 && k !== L_CHURCH) { v *= 1.6; }
        if (k === L_CORN) { v = K[n - C] !== k ? 0.18 : 0.07; }
        if (k === L_CLOCK) { dx = (x - 0.135) * A; dy = y - 0.36; v = 0.22; if (seg(x, y, 0.135, 0.36, 0.135 + 0.022 / A, 0.36 + 0.004) < 0.004 || seg(x, y, 0.135, 0.36, 0.135 - 0.004 / A, 0.36 - 0.024) < 0.003) { v = 0.03; } }
        v *= ss(1.02, 0.6, y) * 0.4 + 0.6;
        r = v * 0.82 + Ls * 0.2; g = v * 0.86 + Ls * 0.13; b = v + Ls * 0.06;
      } else if (k === L_TROOF || k === L_CROOF) { v = 0.04 + 0.22 * ss(0.55, 0.75, noise(x * 40, y * 15)); if (k === L_CROOF) { v = 0.17; } r = v * 0.8; g = v * 0.88; b = v; }
      else if (k === L_BELL) {
        v = 0.03; if (along > 0.065) { v = 0.12; } if (across * ca < 0 && along > 0.014) { v += 0.06; }
        r = v; g = v * 0.75; b = v * 0.5;
      } else if (k === L_RHOUSE) { v = 0.035 * (0.8 + 0.4 * noise(x * 40, y * 40)); r = v * 0.85 + Ls * 0.6; g = v * 0.88 + Ls * 0.38; b = v + Ls * 0.16; }
      else if (k === L_RROOF) { v = 0.18 * (0.85 + 0.2 * noise(x * 60, y * 20)); if (K[n + C] !== k) { v = 0.05; } r = v * 0.8; g = v * 0.88; b = v; }
      else if (k === L_RWIN) { v = 0.9 * (0.88 + 0.12 * noise(t * 1.2, 5)) * (0.75 + 0.25 * Math.sin(x * 300)); r = v; g = v * 0.62; b = v * 0.25; }
      else if (k === L_RWF) { v = 0.03; r = v + 0.05; g = v + 0.03; b = v; }
      else if (k === L_DOOR) { v = 0.03 * (0.7 + 0.6 * noise(x * 200, y * 8)); r = v + Ls * 0.5; g = v * 0.8 + Ls * 0.3; b = v * 0.6 + Ls * 0.12; }
      else if (k === L_LANT || k === L_FLANT) { v = 2.4 * LUPO_LF[nl - 1]; r = v; g = v * 0.66; b = v * 0.28; }
      else if (k === L_SNOW || k === L_PATH) {
        /* la neve: la cosa più chiara della scena, grigia, coi segni dei passi e le ombre azzurre */
        v = 0.13 + 0.035 * noise(x * 30, y * 60) + 0.06 * ss(0.6, 1, y);
        if (k === L_PATH) { v = 0.065 + 0.025 * noise(x * 60, y * 90); if (h2(n, 3) > 0.82) { v *= 0.6; } }
        if (x < 0.25 && y > 0.87 && x > 0.2 - (y - 0.87) * 0.5 - 0.13) { v *= 0.6; }
        v *= 1 - 0.35 * ss(0.03, 0, Math.min(Math.abs(y - 0.87), 1) + (x > 0.07 && x < 0.2 ? 0 : 1) + (x > 0.8 ? -1 : 0));
        r = v * 0.78 + Ls * 0.9; g = v * 0.86 + Ls * 0.58; b = v + Ls * 0.25;
      } else if (k === L_BLANK || k === L_COAT || k === L_BUNDLE) {
        v = k === L_BLANK ? 0.035 * (0.7 + 0.6 * noise(x * 80, y * 80)) : (k === L_BUNDLE ? 0.05 : 0.014);
        e = Ls * 0.22; r = v * 0.9 + e; g = v * 0.88 + e * 0.6; b = v + e * 0.25;
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* l'aria: la nebbia nella valle, gli aloni delle lanterne, il fumo del camino, la luce della finestra */
      e = 0.04 * ss(0.4, 0.5, y) * ss(0.62, 0.52, y) * (0.5 + 0.8 * noise(x * 4 - t * 0.02, y * 10));
      sm = smoke(x, y, 0.571, 0.45, t, 0.3, 0.25) * 0.06;
      dx = (x - 0.89) * A; dy = y - 0.475; a = 0.0004 / (dx * dx + dy * dy + 0.0015);
      AR[n] += e * 0.8 + sm * 0.85 + Ai + a; AG[n] += e * 0.88 + sm * 0.9 + Ai * 0.64 + a * 0.62; AB[n] += e + sm + Ai * 0.26 + a * 0.25;
    }
    F.snow(t, { k: 0.22, amb: 0.035 });
  }

  /* ==================================================================
     LA MAPPA DELLA VAL SORDA, come quella di Porto Scuro: una carta di
     notte, la terra con le curve di livello (fitte sulla Marcia), il
     lago che si muove a righe chiuso in cima dalla diga, i sentieri in
     ambra a tratti, il luogo dove sei acceso che respira, i luoghi visti
     e non ancora visitati col punto di domanda. La crepa a M è l'unico
     rosso. st = { visited: {stanza: 1…}, room: "stanza" }.
     Tutto quello che conta sta tra la riga 8 e la 81; in alto a
     sinistra la pagina scrive il nome del luogo: lì niente.
     ================================================================== */
  var MPL = {
    corriera: [44, 76, 50, 74, "CORRIERA"], piazza: [44, 60, 34, 64, "PIAZZA"], albergo: [72, 60, 62, 64, "ALBERGO"], chiesa: [16, 60, 6, 64, "CHIESA"],
    strada: [50, 44, 56, 42, "STRADA"], direzione: [72, 32, 40, 24, "DIREZIONE"], baracca: [22, 36, 8, 41, "BARACCA"], diga: [90, 16, 68, 14, "DIGA"]
  };
  var MLINK = [["corriera", "piazza"], ["piazza", "albergo"], ["piazza", "chiesa"], ["piazza", "strada"], ["strada", "direzione"], ["strada", "baracca"], ["strada", "diga"]];
  var MALIAS = { camera: "albergo", centralino: "albergo", cunicolo: "diga" };
  var MLAKE = [[79, 21], [101, 21], [107, 27], [110, 38], [108, 48], [101, 55], [90, 57], [83, 51], [80, 41], [78, 30]];
  var MCRACK = [[113, 46], [117, 32], [121, 42], [125, 28], [129, 44]];
  var M_NONE = 0, M_PATH = 1, M_BOX = 2, M_SEEN = 3, M_VIS = 4, M_HERE = 5, M_PLATE = 6, M_INK = 7, M_TITLE = 8, M_SUB = 9, M_LAGO = 10, M_MARC = 11;
  var mWATER = null, mSHORE = null, mHEIGHT = null, mDAM = null, mCR = null, mCache = {};
  function mBase() {
    var i, j, n, k, N = COLS * ROWS, w, a, b, s, h;
    if (mWATER) { return; }
    mWATER = new Uint8Array(N); mSHORE = new Float32Array(N); mHEIGHT = new Float32Array(N); mDAM = new Uint8Array(N); mCR = new Uint8Array(N);
    for (j = 0; j < ROWS; j++) {
      for (i = 0; i < COLS; i++) {
        n = j * COLS + i;
        if (inPoly(i + 0.5, j + 0.5, MLAKE)) { mWATER[n] = 1; }
        /* il torrente che esce sotto la diga e scende verso nord */
        w = 90 - (21 - j) * 0.35 + 1.6 * Math.sin(j * 0.5);
        if (j < 20 && j > 4 && Math.abs(i + 0.5 - w) < 0.9) { mWATER[n] = 2; }
        /* la diga: un arco che spinge contro il lago */
        h = 20.3 - 0.008 * (i + 0.5 - 90) * (i + 0.5 - 90);
        if (i >= 76 && i <= 104 && Math.abs(j + 0.5 - h) < 0.9) { mDAM[n] = 1; }
        for (k = 0; k < MCRACK.length - 1; k++) {
          a = MCRACK[k]; b = MCRACK[k + 1]; s = sat(((i + 0.5 - a[0]) * (b[0] - a[0]) + (j + 0.5 - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])));
          w = Math.abs(i + 0.5 - a[0] - (b[0] - a[0]) * s) + Math.abs(j + 0.5 - a[1] - (b[1] - a[1]) * s);
          if (w < 0.9) { mCR[n] = 1 + (Math.floor(s * 6 + k * 3) % 3 === 2 ? 1 : 0); }
        }
      }
    }
    for (j = 0; j < ROWS; j++) {
      for (i = 0; i < COLS; i++) {
        n = j * COLS + i; w = mWATER[n] === 1 ? 1 : 0;
        for (k = 1; k <= 3; k++) {
          if ((i >= k && (mWATER[n - k] === 1 ? 1 : 0) !== w) || (i < COLS - k && (mWATER[n + k] === 1 ? 1 : 0) !== w) || (j >= k && (mWATER[n - k * COLS] === 1 ? 1 : 0) !== w) || (j < ROWS - k && (mWATER[n + k * COLS] === 1 ? 1 : 0) !== w)) { mSHORE[n] = 1 - (k - 1) / 3; break; }
        }
        /* l'altezza: il fondovalle basso intorno al paese, i monti ai lati, la Marcia ripida */
        mHEIGHT[n] = fbm(i * 0.05, j * 0.07) * 5 + (i > 108 ? (i - 108) * 0.35 : 0) + (j < 30 ? (30 - j) * 0.15 : 0) + (i < 20 ? (20 - i) * 0.15 : 0) + (j > 70 ? (j - 70) * 0.1 : 0);
      }
    }
  }
  function mLayer(st) {
    var vis = {}, seen = {}, here, id, i, sig, L, g, a, b, p, n, steps, k, x, y, w, name, cx, cy, list;
    st = st || {};
    for (id in (st.visited || {})) { if (st.visited.hasOwnProperty(id) && st.visited[id]) { id = MALIAS[id] || id; if (MPL.hasOwnProperty(id)) { vis[id] = 1; } } }
    here = MALIAS[st.room] || st.room;
    if (MPL.hasOwnProperty(here)) { vis[here] = 1; } else { here = null; }
    for (id in vis) { if (vis.hasOwnProperty(id)) { seen[id] = 1; } }
    for (i = 0; i < MLINK.length; i++) { if (vis[MLINK[i][0]]) { seen[MLINK[i][1]] = 1; } if (vis[MLINK[i][1]]) { seen[MLINK[i][0]] = 1; } }
    sig = Object.keys(seen).sort().join(",") + "|" + Object.keys(vis).sort().join(",") + "|" + here;
    if (mCache[sig]) { return mCache[sig]; }
    L = new Uint8Array(COLS * ROWS);
    function put(x, y, v) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < COLS && y < ROWS && L[y * COLS + x] < v) { L[y * COLS + x] = v; } }
    /* i sentieri, a tratti */
    for (i = 0; i < MLINK.length; i++) {
      a = MPL[MLINK[i][0]]; b = MPL[MLINK[i][1]];
      if (!(seen[MLINK[i][0]] && seen[MLINK[i][1]] && (vis[MLINK[i][0]] || vis[MLINK[i][1]]))) { continue; }
      steps = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) * 2;
      for (k = 0; k <= steps; k++) { if (Math.floor(k / 3) % 3 !== 2) { put(a[0] + (b[0] - a[0]) * k / steps, a[1] + (b[1] - a[1]) * k / steps, M_PATH); } }
    }
    /* le caselle dei luoghi */
    for (id in MPL) {
      if (!MPL.hasOwnProperty(id) || !seen[id]) { continue; }
      p = MPL[id];
      for (y = -2; y <= 2; y++) { for (x = -3; x <= 3; x++) { put(p[0] + x, p[1] + y, Math.abs(x) === 3 || Math.abs(y) === 2 ? M_BOX : (id === here ? M_HERE : (vis[id] ? M_VIS : M_SEEN))); } }
    }
    /* i nomi su targhette scure; il nome del lago, della Marcia, il cartiglio */
    list = [];
    for (id in MPL) {
      if (!MPL.hasOwnProperty(id) || !seen[id]) { continue; }
      p = MPL[id]; name = vis[id] ? p[4] : "?"; cx = p[2] + (vis[id] ? 0 : Math.floor((p[4].length * 4 - 4) / 2)); cy = p[3];
      w = name.length * 4 - 1;
      for (y = cy - 1; y <= cy + 5; y++) { for (x = cx - 2; x <= cx + w + 1; x++) { put(x, y, M_PLATE); } }
      list.push([cx, cy, name, 1, M_INK]);
    }
    for (y = 70; y <= 82; y++) { for (x = 88; x <= 129; x++) { put(x, y, M_PLATE); } }
    list.push([92, 72, "VAL SORDA", 1, M_TITLE], [92, 78, "FEB. 1957", 1, M_SUB], [87, 36, "LAGO", 1, M_LAGO], [107, 56, "MARCIA", 1, M_MARC]);
    g = letters(list);
    for (n = 0; n < COLS * ROWS; n++) { if (g[n]) { L[n] = g[n]; } }
    mCache[sig] = L;
    return L;
  }
  var M_COL = []; M_COL[M_INK] = [1, 0.9, 0.74]; M_COL[M_TITLE] = [1, 0.64, 0.28]; M_COL[M_SUB] = [0.7, 0.8, 1]; M_COL[M_LAGO] = [0.5, 0.66, 1]; M_COL[M_MARC] = [0.85, 0.6, 0.55];
  var M_POW = []; M_POW[M_INK] = 1; M_POW[M_TITLE] = 1; M_POW[M_SUB] = 0.6; M_POW[M_LAGO] = 0.45; M_POW[M_MARC] = 0.45;
  function mappa(F, t, st) {
    var L, R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, i, j, x, y, v, r, g, b, h, c, lamp, dx, dy, pulse = 0.75 + 0.25 * Math.sin(t * 3.2), hp, here, cr;
    st = st || {};
    mBase(); L = mLayer(st);
    here = MALIAS[st.room] || st.room; hp = MPL.hasOwnProperty(here) ? MPL[here] : null;
    cr = 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.7), 2);
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; i = n % COLS; j = (n - i) / COLS; c = L[n];
      dx = (x - 0.3) * A; dy = y - 0.28; lamp = 0.55 + 0.75 / (1 + (dx * dx + dy * dy) * 7);
      if (mWATER[n]) {
        /* il lago: righe che scorrono piano, la riva che prende la luce */
        v = 0.014 + 0.012 * noise(i * 0.2 + t * 0.15, j * 0.5);
        if ((j + Math.floor(i * 0.02 + t * 0.4)) % 3 === 0) { v += 0.03 * (0.5 + 0.5 * noise(i * 0.12 - t * 0.3, j * 0.7)); }
        v += mSHORE[n] * (0.07 + 0.05 * Math.sin(t * 1.4 + i * 0.3 + j * 0.2));
        if (mWATER[n] === 2) { v = 0.05 + 0.05 * noise(j * 0.6 - t * 1.5, i); }
        r = v * 0.5; g = v * 0.72; b = v * 1.15;
      } else {
        /* la terra: carta, con le curve di livello */
        h = mHEIGHT[n]; v = 0.03 + 0.012 * noise(i * 0.5, j * 0.9);
        if (Math.abs(h - Math.round(h)) < 0.09) { v += 0.045; }
        v += mSHORE[n] * 0.03;
        r = v * 0.95; g = v * 0.92; b = v * 0.9;
      }
      r *= lamp; g *= lamp * 0.95; b *= lamp * 0.85;
      if (mDAM[n]) { v = 0.4; r = v * 0.9; g = v * 0.95; b = v; }
      if (mCR[n] === 1) { v = 0.5 * cr; r = v; g = v * 0.22; b = v * 0.14; }
      if (c === M_PATH) { v = 0.42; r = v; g = v * 0.62; b = v * 0.24; }
      else if (c === M_BOX) { v = 0.5; r = v * 0.85; g = v * 0.92; b = v; }
      else if (c === M_SEEN) { v = 0.02; r = v; g = v; b = v * 1.2; }
      else if (c === M_VIS) { v = 0.28; r = v; g = v * 0.84; b = v * 0.62; }
      else if (c === M_HERE) { v = 1.3 * pulse; r = v; g = v * 0.62; b = v * 0.24; }
      else if (c === M_PLATE) { r *= 0.15; g *= 0.15; b *= 0.15; }
      else if (c >= M_INK) { r *= 0.15; g *= 0.15; b *= 0.15; F.T.push([i, j, "@", M_COL[c], M_POW[c]]); }
      R[n] = r; G[n] = g; B[n] = b;
    }
    /* il luogo dove sei: un alone d'ambra che respira */
    if (hp) { F.glow(hp[0] / COLS, hp[1] / ROWS, Film.AMB, 0.35 * pulse, 0.0012); }
  }


  Film.add({ m_offerta: offerta, tx_milano: tx(0), tx_giornale: tx(1), tx_diga: tx(2), tx_paese: tx(3), f_pratica: pratica, f_posto: posto, f_notizie: notizie, f_acqua: acqua, f_lupo: lupo, mappa: mappa });
})();
