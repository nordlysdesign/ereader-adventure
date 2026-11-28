/* ==================================================================
   VIA LIBERA, STILE «FILM»: gli interni e i due incontri.
   La camera 7 (notte e giorno), la polizia portuale, la casa del
   guardiano frugata, Kessel sulla porta del faro, la telefonata a Roma.
   Fatte come il golfo (film-vialibera-golfo.js): una mappa fissa dice
   che cosa c'è in ogni punto, un giro solo sulle celle dà a ogni cosa
   la sua luce (poche sorgenti, che cadono con la distanza), le luci
   nell'aria vanno nei buffer A. Quello che si muove (la lampada che
   dondola, la tenda, il giornale, il filo) si decide dentro il giro.
   ================================================================== */
(function () {
  "use strict";
  var A = Film.ASPECT, h2 = Film.h2, noise = Film.noise, fbm = Film.fbm, sat = Film.sat, ss = Film.ss, mix = Film.mix, PI = Math.PI;

  /* ---------- attrezzi comuni ---------- */
  /* distanza da un segmento, con le proporzioni giuste */
  function seg(x, y, x0, y0, x1, y1) {
    var px = (x - x0) * A, py = y - y0, dx = (x1 - x0) * A, dy = y1 - y0, h = sat((px * dx + py * dy) / (dx * dx + dy * dy));
    px -= dx * h; py -= dy * h; return Math.sqrt(px * px + py * py);
  }
  function ell(x, y, cx, cy, rx, ry) { var dx = (x - cx) / rx, dy = (y - cy) / ry; return dx * dx + dy * dy < 1; }
  /* che cosa dice la mappa in un punto qualsiasi (per le ombre portate) */
  function at(K, F, x, y) { return K[Math.floor(sat(y) * 0.9999 * F.rows) * F.cols + Math.floor(sat(x) * 0.9999 * F.cols)]; }
  /* la pioggia in un punto: gli stessi fili di F.rain, ma chiesti cella per cella (così resta dietro le sbarre e le figure) */
  function rainAt(x, y, t, k) {
    var col = Math.floor((x * A + y * 0.16) * Film.COLS * 0.92), ph;
    if (h2(col, 11) > k) { return 0; }
    ph = y * (2.4 + 2 * h2(col, 3)) - t * (2.6 + 1.6 * h2(col, 5)) + h2(col, 9) * 9; ph -= Math.floor(ph);
    return ph < 0.16 ? (1 - ph / 0.16) * (0.4 + 0.6 * h2(col, 13)) : 0;
  }
  /* le gocce che scendono su un vetro */
  function drops(x, y, t) {
    var col = Math.floor(x * Film.COLS), q = noise(col * 3.7, y * 10 - t * (0.3 + 0.5 * h2(col, 21)));
    return q > 0.7 ? (q - 0.7) * 3.3 : 0;
  }
  /* il lampo del faro: uno ogni cinque secondi, come nel golfo */
  function flash(t) { var k = t % 5; return k < 0.7 ? Math.sin(k / 0.7 * PI) : 0; }
  /* una figura di spalle (Ada): cappotto, nuca, cappello di feltro. cx, base: dove poggia; s: quanto è grande */
  function adaAt(x, y, cx, base, s) {
    var lx = (x - cx) * A / s, ly = (y - base) / s, w;
    if (ly > 0.1 || ly < -1) { return false; }
    if (ly > -0.74) { w = mix(0.165, 0.215, (ly + 0.74) / 0.84); if (ly < -0.66) { w *= ss(-0.75, -0.66, ly) * 0.35 + 0.65; } return Math.abs(lx) < w; }
    if (lx * lx + (ly + 0.8) * (ly + 0.8) * 0.8 < 0.0045) { return true; }
    if (Math.abs(ly + 0.862) < 0.014 && Math.abs(lx) < 0.155) { return true; }
    return ly < -0.862 && ly > -0.975 && Math.abs(lx) < 0.078 - 0.012 * ss(-0.9, -0.975, ly);
  }

  /* ==================================================================
     CAMERA 7. Il letto di ferro con la valigia sopra, il catino,
     l'armadio che non chiude; dalla finestra il golfo. Di notte il
     lampo del faro entra ogni cinque secondi e stampa la croce del
     telaio sul pavimento; di giorno la luce grigia va e viene.
     ================================================================== */
  var cFY = 0.79, cWX0 = 0.3, cWX1 = 0.68, cWY0 = 0.1, cWY1 = 0.58, cHY = 0.405, cLX = 0.585, cLY = 0.245, cBX = 0.86, cBY = 0.135;
  var C_WALL = 0, C_FLOOR = 1, C_SKY = 2, C_SEA = 3, C_LAND = 4, C_TOWER = 5, C_LANT = 6, C_FRAME = 7, C_SILL = 8, C_CURT = 9, C_WARD = 10, C_DOOR = 11, C_BASIN = 12, C_STAND = 13,
    C_IRON = 14, C_MATT = 15, C_PILLOW = 16, C_CASE = 17, C_STRAP = 18, C_BULB = 19, C_CORD = 20, C_SKIRT = 21, C_KNOB = 22, C_ROD = 23;
  function cRidge(x) { return cHY - 0.008 - 0.085 * ss(0.42, 0.66, x) - 0.008 * noise(x * 30, 3); }
  function cMatt(x) { return 0.745 - (x - 0.735) * 0.05; }
  function cView(x, y) {
    var tw;
    if (y < cHY) {
      tw = 0.007 + 0.007 * ss(cLY, cRidge(cLX), y);
      if (Math.abs(x - cLX) < tw / A && y > cLY + 0.012 && y < cRidge(cLX) + 0.004) { return C_TOWER; }
      if (Math.abs(x - cLX) < 0.011 / A && y > cLY - 0.014 && y <= cLY + 0.012) { return C_LANT; }
      if (x > 0.42 && y > cRidge(x)) { return C_LAND; }
      return C_SKY;
    }
    if (x > 0.4 && y < cHY + 0.012 + 0.02 * ss(0.45, 0.68, x)) { return C_LAND; }
    return C_SEA;
  }
  function cameraMap(x, y) {
    var dx = (x - cBX) * A, dy = y - cBY, top;
    if (dx * dx + dy * dy < 0.00013) { return C_BULB; }
    if (Math.abs(x - cBX) < 0.003 && y < cBY) { return C_CORD; }
    /* il letto: la valigia, il cuscino, la coperta, la testiera di ferro */
    if (x > 0.865 && x < 0.985 && y > 0.63 && y < 0.74) { return (Math.abs(x - 0.895) < 0.008 || Math.abs(x - 0.955) < 0.008) ? C_STRAP : C_CASE; }
    if (Math.abs(x - 0.925) < 0.024 && y > 0.608 && y <= 0.63 && !(Math.abs(x - 0.925) < 0.013 && y > 0.619)) { return C_STRAP; }
    top = cMatt(x);
    if (ell(x, y, 0.797, top - 0.004, 0.05, 0.022)) { return C_PILLOW; }
    if (x > 0.735 && y > top && y < top + 0.15) { return C_MATT; }
    if (Math.abs(x - 0.728) < 0.006 && y > 0.5 && y < 0.985) { return C_IRON; }
    if (ell(x, y, 0.728, 0.497, 0.011, 0.012) || ell(x, y, 0.853, 0.517, 0.01, 0.011)) { return C_KNOB; }
    if (Math.abs(x - 0.853) < 0.005 && y > 0.52 && y < top) { return C_IRON; }
    if (x > 0.728 && x < 0.853 && Math.abs(y - 0.537) < 0.007) { return C_IRON; }
    if (x > 0.74 && x < 0.845 && y > 0.537 && y < top && Math.abs(((x - 0.728) / 0.025) % 1 - 0.5) > 0.4) { return C_IRON; }
    /* il catino sul treppiede */
    if (ell(x, y, 0.24, 0.672, 0.052, 0.016)) { return C_BASIN; }
    if (y > 0.672 && y < 0.705 && Math.abs(x - 0.24) < 0.052 - (y - 0.672) * 0.8) { return C_BASIN; }
    if (y >= 0.705 && y < 0.865 && (seg(x, y, 0.213, 0.705, 0.196, 0.865) < 0.0045 || seg(x, y, 0.267, 0.705, 0.284, 0.865) < 0.0045)) { return C_STAND; }
    if (Math.abs(y - 0.785) < 0.005 && x > 0.203 && x < 0.277) { return C_STAND; }
    /* l'armadio, con l'anta che non chiude */
    if (x > 0.085 && x < 0.182 && y > 0.19 - (x - 0.085) * 0.22 && y < 0.835 + (x - 0.085) * 0.3) { return ell(x, y, 0.168, 0.53, 0.007, 0.009) ? C_KNOB : C_DOOR; }
    if (x < 0.155 && y > 0.17 && y < 0.835) { return C_WARD; }
    /* la tenda e il bastone */
    if (Math.abs(y - 0.06) < 0.006 && x > 0.2 && x < 0.74) { return C_ROD; }
    if (x > 0.222 && x < cWX0 + 0.014 && y > 0.066 && y < 0.665) { return C_CURT; }
    /* la finestra */
    if (x > cWX0 - 0.03 && x < cWX1 + 0.03 && y > cWY1 && y < cWY1 + 0.028) { return C_SILL; }
    if (x > cWX0 - 0.016 && x < cWX1 + 0.016 && y > cWY0 - 0.014 && y <= cWY1) {
      if (x < cWX0 || x > cWX1 || y < cWY0 || Math.abs(x - (cWX0 + cWX1) / 2) < 0.007 || Math.abs(y - (cWY0 + cWY1) / 2) < 0.007) { return C_FRAME; }
      return cView(x, y);
    }
    if (y > cFY) { return C_FLOOR; }
    if (y > cFY - 0.024) { return C_SKIRT; }
    return C_WALL;
  }
  function camera(day) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo("camera.mappa", cameraMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, piove = !st.sereno;
      var fl = day ? 0 : flash(t), bulb = (day ? 0.5 : 1) * (0.88 + 0.12 * noise(t * 1.7, 4) - 0.3 * ss(0.78, 0.95, noise(t * 0.8, 8)));
      var dl = day ? 0.5 + 0.75 * noise(t * 0.2, 7) : 0, sw = Math.sin(t * 0.5);
      var n, x, y, k, r, g, b, v, dx, dy, d, e, a, lamp, wr, wg, wb, lr, lg, lb, top, u, w, z, xw, wave, spark, fog, beam, cloud, glit, tw, pat, cross;
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
        if (k >= C_SKY && k <= C_LANT) {
          /* ---- fuori: il golfo ---- */
          dx = (x - cLX) * A; dy = y - cLY; d = dx * dx + dy * dy; beam = 0;
          if (day) {
            if (k === C_SKY) {
              cloud = fbm(x * 4 + t * 0.03, y * 8 - t * 0.01); v = dl * (0.17 + 0.36 * cloud) * (0.8 + 0.5 * (y - cWY0) / (cHY - cWY0));
              r = v * 0.9; g = v * 0.96; b = v * 1.04;
            } else if (k === C_SEA) {
              z = 1 / (y - cHY + 0.012); xw = (x - 0.49) * z;
              v = dl * (0.09 + 0.13 * noise(xw * 2.5 + t * 0.2, z * 1.1 + t * 0.5) + 0.16 * Math.exp(-(y - cHY) * 30));
              r = v * 0.78; g = v * 0.92; b = v * 1.06;
            } else if (k === C_LAND) {
              v = dl * (0.05 + 0.03 * noise(x * 60, y * 90) + 0.06 * ss(0.7, 0.42, x)); r = v * 0.9; g = v; b = v * 1.1;
            } else if (k === C_TOWER) {
              v = dl * (Math.floor((y - cLY) / 0.03) % 2 ? 0.1 : 0.42); r = v; g = v; b = v * 1.04;
            } else { v = dl * 0.12 + 0.2 * Math.pow(noise(t * 0.6, 2), 6); r = v; g = v; b = v * 1.05; }
            e = drops(x, y, t); if (piove && e) { v = e * 0.14 * dl; r += v; g += v; b += v; }
            if (piove) { v = rainAt(x, y, t, 0.3) * 0.07 * dl; r += v; g += v; b += v * 1.05; }
          } else {
            fog = 0.55 + 0.9 * fbm(x * 7 - t * 0.05, y * 9 + t * 0.03);
            beam = (fl * (0.002 / (d + 0.002) + 0.2 * Math.exp(-(dy * dy) / (0.0001 + dx * dx * 0.012)) / (1 + Math.abs(dx) * 5)) + 0.00006 / (d + 0.00015)) * fog;
            if (k === C_SKY) {
              cloud = ss(0.3, 0.75, fbm(x * 4 + t * 0.012, y * 8 - t * 0.004)); a = (y - cWY0) / (cHY - cWY0);
              v = mix(0.01, 0.03, a) + cloud * (0.022 + 0.034 * a) + cloud * beam * 0.35;
              r = v * 0.62; g = v * 0.78; b = v * 1.08;
              v = 0.04 * Math.exp(-(cHY - y) * 30); r += v * 0.5; g += v * 0.6; b += v * 0.75;
            } else if (k === C_SEA) {
              z = 1 / (y - cHY + 0.006); xw = (x - 0.49) * z;
              wave = fbm(xw * 1.6 + t * 0.12, z * 0.9 + t * 0.55); spark = Math.pow(sat(noise(xw * 7 + t * 0.8, z * 3.5 - t * 1.6)), 4);
              v = 0.012 + 0.07 * wave * wave * ss(cHY, cHY + 0.1, y) + 0.03 * spark + 0.02 * Math.exp(-(y - cHY) * 40);
              r = v * 0.45; g = v * 0.72; b = v * 1.1;
              w = 0.008 + (y - cHY) * 0.22; dx = x - cLX + 0.02 * (wave - 0.5) * (1 + (y - cHY) * 12);
              glit = Math.exp(-(dx * dx) / (w * w)) * (0.2 + 1.5 * spark) * (0.1 + 1.0 * fl) * Math.exp(-(y - cHY) * 3);
              r += glit; g += glit * 0.84; b += glit * 0.55;
              v = beam * 0.22 * (0.4 + spark * 2); r += v; g += v * 0.9; b += v * 0.7;
            } else if (k === C_LAND) {
              v = 0.007 + 0.01 * noise(x * 60, y * 90); a = ss(0.02, 0, y - cRidge(x)); v += a * (0.03 + beam * 0.5);
              r = v * 0.8; g = v * 0.95; b = v * 1.15;
            } else if (k === C_TOWER) {
              tw = Math.floor((y - cLY) / 0.03) % 2; v = (tw ? 0.06 : 0.6) * (0.08 + 0.2 * Math.exp(-(y - cLY) * 14) + 0.3 * fl); r = v * 0.95; g = v; b = v * 1.08;
            } else { v = 0.5 + 6 * fl; r = v; g = v * 0.86; b = v * 0.58; }
            /* le gocce sul vetro prendono il lampo; e dietro, la pioggia */
            e = drops(x, y, t); if (piove && e) { v = e * (0.012 + 0.08 * fl + beam * 0.4); r += v * 0.9; g += v * 0.95; b += v; }
            if (piove) { v = rainAt(x, y, t, 0.45) * (0.006 + beam * 1.6); r += v; g += v * 0.9; b += v * 0.75; }
            AR[n] += beam; AG[n] += beam * 0.88; AB[n] += beam * 0.64;
          }
          R[n] = r; G[n] = g; B[n] = b;
          continue;
        }
        /* ---- dentro: la lampadina, e quello che entra dalla finestra ---- */
        dx = (x - cBX) * A; dy = y - cBY; d = dx * dx + dy * dy; lamp = (k >= C_IRON && k <= C_STRAP) ? bulb * 1.5 / (1 + d * 4) : bulb * 0.95 / (1 + d * 5);
        dx = Math.max(cWX0 - x, x - cWX1, 0) * A; dy = Math.max(cWY0 - y, y - cWY1, 0); d = dx + dy;
        if (day) { e = dl * (0.2 + 0.55 * Math.exp(-d * 3)); wr = e * 0.85; wg = e * 0.93; wb = e * 1.05; }
        else { e = Math.exp(-d * 5); wr = (0.02 + 0.22 * fl) * e + 0.013 + 0.02 * fl; wg = (0.028 + 0.2 * fl) * e + 0.018 + 0.018 * fl; wb = (0.042 + 0.15 * fl) * e + 0.028 + 0.013 * fl; }
        lr = lamp + wr; lg = lamp * 0.62 + wg; lb = lamp * 0.26 + wb;
        if (k === C_WALL || k === C_SKIRT) {
          /* la carta da parati: righe verticali, macchie d'umido */
          v = (k === C_SKIRT ? 0.06 : 0.14) * (0.72 + 0.4 * noise(x * 50, y * 8)) * (Math.abs((x * 22) % 1 - 0.5) < 0.1 ? 0.78 : 1) * (0.75 + 0.5 * noise(x * 5, y * 4 + 9));
          /* l'ombra dell'armadio e della testiera, dalla parte opposta alla lampadina */
          if (x > 0.155 && x < 0.21 && y > 0.2 && y < 0.82) { v *= 0.55 + 0.45 * ss(0.17, 0.21, x); }
          r = v * lr; g = v * lg * 0.97; b = v * lb * 0.9;
        } else if (k === C_FLOOR) {
          /* le assi */
          z = 1 / (y - cFY + 0.09); a = z * 1.25; e = a - Math.floor(a);
          v = 0.15 * (0.55 + 0.45 * h2(Math.floor(a), 7)) * (0.6 + 0.5 * noise(x * 9, y * 130)); if (e < 0.08) { v *= 0.35; }
          if (((x * 1.7 + h2(Math.floor(a), 2)) % 1) < 0.012) { v *= 0.5; }
          dx = (x - cBX) * A; dy = (y - 0.93) * 2; lamp = bulb * 0.42 / (1 + (dx * dx + dy * dy) * 9);
          lr = lamp + wr * 0.9; lg = lamp * 0.62 + wg * 0.9; lb = lamp * 0.26 + wb * 0.9;
          /* la finestra stampata sul pavimento, con la croce del telaio */
          w = 1 + (y - cFY) * 1.9; u = (x - 0.49 + (y - cFY) * 0.34) / ((cWX1 - cWX0) * w) + 0.5; z = (y - 0.805) / 0.165;
          if (day) {
            pat = ss(0, 0.1, u) * ss(1, 0.9, u) * ss(0, 0.14, z) * ss(1, 0.86, z);
            cross = 1 - 0.55 * Math.max(ss(0.07, 0.02, Math.abs(u - 0.5)), ss(0.09, 0.03, Math.abs(z - 0.5)));
            e = pat * cross * dl * 0.7; lr += e * 0.85; lg += e * 0.93; lb += e * 1.05;
          } else if (u > 0 && u < 1 && z > 0 && z < 1 && Math.abs(u - 0.5) > 0.028 && Math.abs(z - 0.5) > 0.04) {
            e = fl * 0.75 * (0.75 + 0.25 * noise(x * 40, y * 40 - t * 3)); lr += e; lg += e * 0.9; lb += e * 0.68;
          }
          /* sotto il letto e sotto il catino è buio */
          if (x > 0.722 && y > cMatt(x) + 0.14) { v *= 0.3 + 0.5 * ss(0.9, 1, y); }
          if (ell(x, y, 0.225, 0.868, 0.07, 0.016)) { v *= 0.55; }
          r = v * lr; g = v * lg * 0.92; b = v * lb * 0.8;
        } else if (k === C_WARD || k === C_DOOR || k === C_KNOB) {
          v = (k === C_WARD ? 0.11 : 0.2) * (0.6 + 0.6 * noise(x * 90, y * 5));
          if (k === C_DOOR) {
            top = 0.19 - (x - 0.085) * 0.22;
            if (x > 0.1 && x < 0.165 && (Math.abs(y - top - 0.05) < 0.006 || Math.abs(y - 0.5) < 0.006 || Math.abs(y - 0.8) < 0.006)) { v *= 0.5; }
            if (K[n + 1] !== C_DOOR && K[n + 1] !== C_KNOB) { v = 0.3; }                /* il taglio dell'anta prende la luce */
            if (!day) { lr += wr * 1.5; lg += wg * 1.5; lb += wb * 1.5; }
          } else if (k === C_KNOB) { v = 0.7; }
          else if (x > 0.074) { v *= 0.3; }                                             /* il buio dentro, dietro l'anta */
          r = v * lr; g = v * lg * 0.85; b = v * lb * 0.7;
        } else if (k === C_CURT) {
          /* la tenda: pieghe che si muovono, e la luce della finestra attraverso */
          a = 0.5 + 0.5 * Math.sin(x * 300 + Math.sin(t * 0.5 + y * 3) * 0.9 + sw * (y - 0.07) * 2);
          v = 0.16 * (0.3 + 0.7 * a) * ss(0.67, 0.6, y) + 0.02;
          e = day ? dl * 0.5 * ss(cWX0 - 0.03, cWX0 + 0.01, x) : (0.012 + 0.3 * fl);
          r = v * (lr + e * 0.9); g = v * (lg + e * 0.95); b = v * (lb + e * 1.05);
        } else if (k === C_FRAME || k === C_SILL || k === C_ROD) {
          v = k === C_SILL ? 0.3 : (k === C_ROD ? 0.12 : 0.16);
          e = k === C_SILL ? (day ? dl * 0.6 : 0.02 + 0.5 * fl) : (day ? dl * 0.1 : 0.03 + 0.12 * fl);
          r = v * (lamp + e * 0.85); g = v * (lamp * 0.62 + e * 0.93); b = v * (lamp * 0.26 + e * 1.05);
        } else if (k === C_BASIN) {
          /* lo smalto bianco: l'orlo chiaro, dentro l'ombra */
          a = ell(x, y, 0.24, 0.672, 0.04, 0.009) ? 0.35 : 1; v = 0.5 * a * (0.8 + 0.4 * ss(0.29, 0.2, x));
          if (y > 0.688) { v *= 0.5; }
          r = v * (lr + wr * 2); g = v * (lg + wg * 2); b = v * (lb + wb * 2);
        } else if (k === C_STAND) {
          v = 0.07 + (K[n + 1] !== k ? 0.12 : 0); r = v * (lr + wr * 2); g = v * (lg + wg * 2); b = v * (lb + wb * 2);
        } else if (k === C_IRON) {
          /* il ferro del letto: scuro, con un filo dalla parte della lampadina e uno dalla finestra */
          v = 0.05; r = v * lr; g = v * lg; b = v * lb;
          if (K[n + 1] !== k) { e = 0.07 * lamp; r += e; g += e * 0.62; b += e * 0.26; }
          if (K[n - 1] !== k) { e = day ? dl * 0.1 : 0.01 + 0.1 * fl; r += e * 0.85; g += e * 0.93; b += e * 1.05; }
        } else if (k === C_MATT) {
          /* la coperta: una grana, il risvolto, l'ombra della valigia */
          top = cMatt(x); v = 0.36 * (0.7 + 0.5 * noise(x * 70, y * 50)) * (1.15 - (y - top) * 3.5);
          if (y - top > 0.035 && y - top < 0.047) { v *= 1.5; }
          if (x > 0.855 && y < 0.762) { v *= 0.35; }
          r = v * lr * 1.2; g = v * lg * 1.05; b = v * lb;
        } else if (k === C_PILLOW) {
          v = 0.5 * (0.75 + 0.3 * noise(x * 40, y * 60)) * (0.55 + 0.45 * ss(cMatt(x) + 0.012, cMatt(x) - 0.02, y));
          r = v * lr; g = v * lg; b = v * lb;
        } else if (k === C_CASE || k === C_STRAP) {
          /* la valigia: cuoio, le cinghie, il coperchio che prende la lampadina */
          v = (k === C_STRAP ? 0.05 : 0.16) * (0.7 + 0.5 * noise(x * 80, y * 80));
          if (y < 0.642 && y > 0.63) { v *= 2.4; }
          if (k === C_CASE && (x < 0.873 || x > 0.977) && y > 0.72) { v = 0.5; }       /* le borchie agli angoli */
          r = v * lr * 1.25; g = v * lg * 0.95; b = v * lb * 0.7;
        } else if (k === C_BULB) {
          v = 3.2 * bulb; r = v; g = v * 0.74; b = v * 0.4;
        } else if (k === C_CORD) { v = 0.02 + 0.2 * bulb * Math.exp(-(cBY - y) * 30); r = v; g = v * 0.7; b = v * 0.4; }
        R[n] = r; G[n] = g; B[n] = b;
        /* nell'aria: l'alone della lampadina; di giorno la polvere nella luce della finestra; di notte il lampo che entra */
        dx = (x - cBX) * A; dy = y - cBY; e = bulb * 0.00045 / (dx * dx + dy * dy + 0.0007);
        AR[n] += e; AG[n] += e * 0.64; AB[n] += e * 0.28;
        if (day) { e = Math.pow(noise(x * 70 + t * 0.2, y * 70 - t * 0.3), 14) * wb * 0.3 * Math.exp(-d * 4) + wb * 0.02; AR[n] += e * 0.9; AG[n] += e * 0.95; AB[n] += e; }
        else if (fl > 0) { e = fl * 0.035 * Math.exp(-d * 4); AR[n] += e; AG[n] += e * 0.9; AB[n] += e * 0.7; }
      }
    };
  }

  /* ==================================================================
     POLIZIA PORTUALE. Lodi alla scrivania sotto la lampada che dondola:
     il cono si sposta, e con lui le ombre. Il fascicolo sottile, la
     sigaretta, l'armadietto di ferro, l'inferriata con la pioggia,
     l'orologio; in primo piano, al buio, la macchina da scrivere.
     ================================================================== */
  var P_WALL = 0, P_DADO = 1, P_FLOOR = 2, P_SKY = 3, P_BARS = 4, P_WFRAME = 5, P_SILL = 6, P_NOTICE = 7, P_MARK = 8, P_CLOCK = 9, P_RIM = 10, P_HAND = 11, P_LOCKER = 12,
    P_KEPI = 20, P_VISOR = 21, P_FACE = 22, P_MOUST = 23, P_BODY = 24, P_BUTTON = 25, P_FIST = 26, P_CIG = 27,
    P_DTOP = 30, P_DFRONT = 31, P_FOLDER = 32, P_FDESK = 40, P_TYPE = 41, P_PAPER = 42, P_ROLL = 43;
  var pFY = 0.79, pHX = 0.535, pEX = 0.694, pEY = 0.571, pCX = 0.74, pCY = 0.185;
  function casermaMap(x, y) {
    var dx, dy, d, w;
    /* in primo piano: la scrivania vuota e la macchina da scrivere */
    if (x > 0.105 && x < 0.165 && y > 0.672 && y < 0.752) { return P_PAPER; }
    if (x > 0.058 && x < 0.212 && y > 0.75 && y < 0.768) { return P_ROLL; }
    if (x > 0.07 && x < 0.2 && y >= 0.768 && y < 0.86) { return P_TYPE; }
    if (x < 0.29 && y > 0.855 + x * 0.03) { return P_FDESK; }
    /* la scrivania di Lodi, col fascicolo */
    if (y > 0.615 && y <= 0.655) {
      if (x > 0.385 && x < 0.488 && y > 0.62 && y < 0.648) { return P_FOLDER; }
      if (x > 0.33 - (y - 0.615) * 0.5 && x < 0.74 + (y - 0.615) * 0.5) { return P_DTOP; }
    }
    if (y > 0.655 && y < 0.862 && x > 0.322 && x < 0.748) { return P_DFRONT; }
    /* Lodi: il kepi, la faccia, i baffi, le spalle, la mano con la sigaretta */
    if (seg(x, y, 0.672, 0.59, 0.69, 0.574) < 0.004) { return P_CIG; }
    if (ell(x, y, 0.661, 0.598, 0.016, 0.014)) { return P_FIST; }
    if (y > 0.355 && y < 0.402 && Math.abs(x - pHX) < 0.034 - 0.006 * ss(0.38, 0.355, y)) { return P_KEPI; }
    if (y >= 0.402 && y < 0.414 && Math.abs(x - pHX - 0.002) < 0.043) { return P_VISOR; }
    if (ell(x, y, pHX, 0.447, 0.034, 0.05)) { return (Math.abs(y - 0.469) < 0.007 && Math.abs(x - pHX) < 0.025) ? P_MOUST : P_FACE; }
    if (y > 0.488 && y <= 0.615) {
      w = mix(0.03, 0.118, ss(0.488, 0.545, y));
      if (Math.abs(x - pHX) < w) { return (Math.abs(x - pHX) < 0.005 && (Math.abs(y - 0.545) < 0.006 || Math.abs(y - 0.585) < 0.006)) ? P_BUTTON : P_BODY; }
      if (seg(x, y, 0.635, 0.55, 0.66, 0.605) < 0.022) { return P_BODY; }
    }
    /* l'armadietto di ferro */
    if (x > 0.81 && x < 0.965 && y > 0.225 && y < 0.862) { return P_LOCKER; }
    /* l'orologio */
    dx = (x - pCX) * A; dy = y - pCY; d = Math.sqrt(dx * dx + dy * dy);
    if (d < 0.05) { if (d > 0.04) { return P_RIM; } return (seg(x, y, pCX, pCY, pCX - 0.022, pCY - 0.016) < 0.0045 || seg(x, y, pCX, pCY, pCX + 0.008, pCY - 0.033) < 0.004) ? P_HAND : P_CLOCK; }
    /* la finestra con l'inferriata */
    if (x > 0.035 && x < 0.275 && y > 0.5 && y < 0.522) { return P_SILL; }
    if (x > 0.048 && x < 0.262 && y > 0.128 && y <= 0.5) {
      if (x < 0.062 || x > 0.248 || y < 0.142) { return P_WFRAME; }
      if (Math.abs(((x - 0.062) / 0.0372) % 1 - 0.5) > 0.41 || Math.abs(y - 0.32) < 0.007) { return P_BARS; }
      return P_SKY;
    }
    /* l'avviso, e il segno chiaro di un ritratto tolto */
    if (x > 0.305 && x < 0.4 && y > 0.16 && y < 0.36) { return P_NOTICE; }
    if (x > 0.495 && x < 0.585 && y > 0.14 && y < 0.3) { return P_MARK; }
    if (y > pFY) { return P_FLOOR; }
    return y > 0.545 ? P_DADO : P_WALL;
  }
  function caserma(F, t, st) {
    st = st || {};
    var K = F.memo("caserma.mappa", casermaMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, piove = !st.sereno;
    var ang = 0.2 * Math.sin(t * 1.15) + 0.03 * Math.sin(t * 2.7), sa = Math.sin(ang), ca = Math.cos(ang), lx = 0.5 + sa * 0.19 / A, ly = -0.03 + ca * 0.19;
    var lf = 0.9 + 0.1 * noise(t * 1.9, 6), puls = 0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 0.9)), 2), sec = Math.floor(t) * PI / 30, sx = pCX + Math.sin(sec) * 0.034 / A, sy = pCY - Math.cos(sec) * 0.034;
    var n, x, y, k, r, g, b, v, dx, dy, d, e, a, along, across, cf, L, q, xw, sm, hy, w, haze, fore;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* la luce della lampada in questo punto: forte dentro il cono, poca fuori (il paralume) */
      dx = (x - lx) * A; dy = y - ly; d = dx * dx + dy * dy; along = dx * sa + dy * ca; across = dx * ca - dy * sa;
      cf = along > 0 ? 0.16 + 0.84 * ss(1.05, 0.5, Math.abs(across) / (along + 0.03)) : 0.16 * ss(-0.12, 0, along) + 0.02;
      L = 1.5 * lf * cf / (1 + d * 6);
      fore = k >= P_FDESK;
      /* la lampada stessa: il filo, il paralume, la lampadina */
      if (along > -0.042 && along <= 0 && Math.abs(across) < 0.012 + (along + 0.042) * 0.85) {
        v = 0.03 + 0.5 * ss(-0.012, 0, along); R[n] = v; G[n] = v * 0.7; B[n] = v * 0.4; continue;
      }
      if (along > 0 && along < 0.012 && Math.abs(across) < 0.013) { v = 7 * lf; R[n] = v; G[n] = v * 0.84; B[n] = v * 0.52; continue; }
      if (along <= -0.042 && Math.abs(across) < 0.0035) { R[n] = 0.035; G[n] = 0.03; B[n] = 0.025; continue; }
      if (k === P_WALL || k === P_DADO || k === P_MARK) {
        /* l'intonaco, e sotto la fascia verniciata; l'ombra di Lodi si sposta con la lampada */
        v = (k === P_DADO ? 0.07 : 0.12) * (0.7 + 0.45 * noise(x * 40, y * 30)) * (0.8 + 0.4 * noise(x * 4 + 3, y * 5));
        if (k === P_MARK) { v *= 1.4; if (ell(x, y, 0.54, 0.128, 0.006, 0.008)) { v = 0.02; } }
        if (Math.abs(y - 0.545) < 0.006) { v *= 0.45; }
        q = at(K, F, x + (lx - x) * 0.07, y + (ly - y) * 0.07); if (q >= P_KEPI && q <= P_CIG) { v *= 0.3; }
        if (x > 0.775 && x < 0.81 && y > 0.25) { v *= 0.5 + 0.5 * ss(0.81, 0.775, x); }                    /* l'ombra dell'armadietto */
        e = 0.03 * Math.exp(-(Math.max(0.048 - x, x - 0.262, 0) + Math.max(y - 0.5, 0)) * 9);              /* un po' di freddo dalla finestra */
        r = v * (L + 0.006 + e * 0.6); g = v * (L * 0.66 + 0.008 + e * 0.8); b = v * (L * 0.3 + 0.012 + e * 1.1);
        if (k === P_DADO) { r *= 0.8; b *= 0.85; }
      } else if (k === P_FLOOR) {
        /* le mattonelle in fuga, lucide: la lampada ci si specchia */
        xw = (x - 0.5) / (y - pFY + 0.14); a = xw * 2.4; e = a - Math.floor(a); w = 1 / (y - pFY + 0.06); q = w * 0.5 - Math.floor(w * 0.5);
        v = 0.13 * (0.6 + 0.5 * noise(xw * 8, w * 3)) * ((Math.floor(a) + Math.floor(w * 0.5)) % 2 ? 1 : 0.62); if (e < 0.05 || q < 0.07) { v *= 0.4; }
        dx = (x - lx) * A; dy = (y - 0.86) * 2.2; L = 1.1 * lf / (1 + (dx * dx + dy * dy) * 9);
        /* l'ombra della scrivania scappa dalla parte opposta */
        if (y > 0.862) { e = (y - 0.862) * (pHX - lx) * 4; if (x - e > 0.322 && x - e < 0.748) { L *= 0.25 + 0.75 * ss(0.9, 0.99, y); } }
        dx = x - lx; e = Math.exp(-(dx * dx) / 0.0012) * 0.09 * lf * (0.4 + 0.6 * noise(xw * 20, w * 5));
        r = v * (L + 0.008) + e; g = v * (L * 0.66 + 0.01) + e * 0.7; b = v * (L * 0.3 + 0.014) + e * 0.35;
      } else if (k === P_SKY) {
        /* fuori: la notte, la pioggia, un lampione lontano */
        v = 0.012 + 0.03 * fbm(x * 6 + t * 0.02, y * 8); r = v * 0.6; g = v * 0.78; b = v * 1.1;
        dx = (x - 0.2) * A; dy = y - 0.3; a = 0.0004 / (dx * dx + dy * dy + 0.0005) * (0.85 + 0.15 * noise(t * 3, 1)); r += a; g += a * 0.62; b += a * 0.24;
        if (piove) { e = rainAt(x, y, t, 0.5) * (0.03 + a * 1.5); r += e; g += e * 0.9; b += e * 0.8; e = drops(x, y, t) * (0.012 + a * 0.6); r += e; g += e * 0.9; b += e * 0.9; }
      } else if (k === P_BARS || k === P_WFRAME || k === P_SILL) {
        v = k === P_BARS ? 0.03 : 0.16; r = v * (L + 0.01); g = v * (L * 0.66 + 0.012); b = v * (L * 0.3 + 0.016);
        if (k === P_BARS && K[n + 1] === P_SKY) { r += 0.02; g += 0.013; b += 0.006; }
      } else if (k === P_NOTICE) {
        /* l'avviso: carta, e righe che non si leggono */
        v = 0.5 * (0.85 + 0.2 * noise(x * 60, y * 60)); a = Math.floor(y * F.rows);
        if (x > 0.318 && x < 0.388 && y > 0.185 && y < 0.34 && (a % 2 === 0) && h2(a, 5) > (y < 0.21 ? 0 : 0.25) && x < 0.345 + 0.043 * h2(a, 9) + (y < 0.21 ? 0.04 : 0)) { v *= 0.3; }
        r = v * (L + 0.008); g = v * (L * 0.66 + 0.009) * 0.95; b = v * (L * 0.3 + 0.01) * 0.8;
      } else if (k === P_CLOCK || k === P_RIM || k === P_HAND) {
        v = k === P_CLOCK ? 0.75 : (k === P_RIM ? 0.2 : 0.03);
        if (k === P_CLOCK && seg(x, y, pCX, pCY, sx, sy) < 0.0035) { v = 0.08; }                           /* la lancetta dei secondi, a scatti */
        r = v * (L + 0.012); g = v * (L * 0.7 + 0.012); b = v * (L * 0.4 + 0.012);
      } else if (k === P_LOCKER) {
        /* ferro verniciato: le feritoie, la fessura fra le ante, un riflesso che segue la lampada */
        v = 0.34 * (0.75 + 0.35 * noise(x * 30, y * 60));
        if (Math.abs(x - 0.8875) < 0.004 || y < 0.235 || x < 0.816) { v *= 0.35; }
        if (y > 0.27 && y < 0.34 && Math.floor(y * F.rows) % 2 === 0 && Math.abs(Math.abs(x - 0.8875) - 0.04) < 0.022) { v *= 0.25; }
        if (y > 0.5 && y < 0.56 && Math.abs(Math.abs(x - 0.8875) - 0.012) < 0.004) { v = 0.5; }
        if (y > 0.83) { v *= (x < 0.83 || x > 0.945) ? 0.6 : 0.12; }
        e = Math.exp(-Math.pow(x - 0.835 - (lx - 0.5) * 0.25, 2) / 0.0004) * 0.07 * lf * ss(0.86, 0.3, y);
        r = v * (L + 0.008) + e; g = v * (L * 0.72 + 0.01) + e * 0.75; b = v * (L * 0.42 + 0.012) + e * 0.5;
      } else if (k === P_FACE || k === P_MOUST || k === P_FIST) {
        /* la faccia: la visiera lascia gli occhi al buio; il lato lontano dalla lampada si perde */
        v = k === P_MOUST ? 0.05 : 0.6; a = k === P_FIST ? 1 : 0.45 + 0.55 * sat(0.5 + (x - pHX) * (lx - pHX) * 260);
        if (k === P_FACE && y < 0.432) { a *= 0.4; }
        if (k === P_FACE && y > 0.48) { a *= 0.6; }
        if (k === P_FACE && Math.abs(x - pHX) < 0.006 && y > 0.44 && y < 0.462) { a *= 1.25; }
        r = v * a * L + 0.004; g = v * a * L * 0.56 + 0.004; b = v * a * L * 0.3 + 0.005;
        if (k !== P_FIST) { e = puls * 0.012; r += e; g += e * 0.25; }
        else { e = puls * 0.12; r += e; g += e * 0.25; b += e * 0.1; }
      } else if (k === P_KEPI || k === P_VISOR) {
        v = 0.03; if (k === P_KEPI && y > 0.386) { v = 0.2; } if (k === P_VISOR) { v = 0.02; }
        if (k === P_KEPI && K[n - F.cols] !== P_KEPI) { v = 0.3; }
        r = v * L; g = v * L * 0.68; b = v * L * 0.36;
        if (k === P_KEPI && Math.abs(x - pHX) < 0.008 && Math.abs(y - 0.375) < 0.008) { e = 0.9 * L; r = e; g = e * 0.72; b = e * 0.25; }   /* il fregio */
      } else if (k === P_BODY || k === P_BUTTON) {
        /* la divisa: scura, le spalle prendono la luce dall'alto */
        v = 0.035 * (0.7 + 0.6 * noise(x * 60, y * 60)); q = K[n - F.cols]; if (q !== P_BODY && q !== P_BUTTON && q !== P_FACE && q !== P_FIST) { v = 0.32; }
        if (k === P_BUTTON) { v = 0.6; }
        if (Math.abs(Math.abs(x - pHX) - 0.016 - (y - 0.5) * 0.25) < 0.004 && y < 0.56) { v *= 2.2; }      /* i risvolti */
        r = v * L + 0.003; g = v * L * 0.68 + 0.003; b = v * L * 0.38 + 0.004;
      } else if (k === P_CIG) {
        r = 0.5 * L + 0.02; g = 0.46 * L + 0.02; b = 0.36 * L + 0.02;
      } else if (k === P_DTOP || k === P_FOLDER) {
        /* il piano della scrivania sotto la lampada; il fascicolo, sottile */
        v = k === P_FOLDER ? 0.55 * (y > 0.641 ? 0.55 : 1) * (Math.abs(x - 0.47) < 0.004 ? 0.6 : 1) : 0.22 * (0.6 + 0.6 * noise(x * 14, y * 160));
        q = at(K, F, x + (lx - x) * 0.07, y + (ly - y) * 0.07); if (k === P_DTOP && (q === P_BODY || q === P_FIST)) { v *= 0.4; }
        if (k === P_DTOP && x > 0.488 && x < 0.5 && y > 0.62 && y < 0.65) { v *= 0.45; }
        r = v * L * 1.3; g = v * L * (k === P_FOLDER ? 0.78 : 0.7); b = v * L * (k === P_FOLDER ? 0.46 : 0.34);
        dx = (x - pEX) * A; dy = y - pEY; e = puls * 0.0002 / (dx * dx + dy * dy + 0.0008); r += e; g += e * 0.22;
      } else if (k === P_DFRONT) {
        /* il fronte: in ombra sotto il piano, i due cassetti */
        v = 0.1 * (0.6 + 0.6 * noise(x * 12, y * 140)) * (0.25 + 0.75 * ss(0.655, 0.7, y));
        a = Math.abs(x - 0.535) - 0.105;
        if (y > 0.7 && y < 0.775 && Math.abs(a) < 0.075) { v *= (Math.abs(Math.abs(a) - 0.072) < 0.004 || y < 0.708 || y > 0.767) ? 0.4 : 1.25; if (Math.abs(a) < 0.012 && Math.abs(y - 0.737) < 0.006) { v = 0.5; } }
        if (x < 0.33 || x > 0.74) { v *= 0.5; }
        dx = (x - lx) * A; dy = y - 0.9; L = 1.0 * lf / (1 + (dx * dx + dy * dy) * 12);
        r = v * (L + 0.01); g = v * (L * 0.64 + 0.01); b = v * (L * 0.3 + 0.012);
      } else if (fore) {
        /* il primo piano resta al buio: solo il filo della lampada sui bordi, e il foglio nel rullo */
        v = 0.012; q = K[n - F.cols];
        if (k === P_FDESK && q !== P_FDESK && q !== P_TYPE) { v = 0.3; }
        if (k === P_ROLL) { v = 0.12 + 0.2 * (y < 0.757 ? 1 : 0); }
        if (k === P_TYPE) { v = 0.05; if (y > 0.805 && y < 0.845 && Math.floor(x * F.cols) % 2 === 0 && Math.floor(y * F.rows) % 2 === 0) { v = 0.6; } if (K[n + 1] !== P_TYPE) { v = 0.22; } }
        if (k === P_PAPER) { v = 0.55 * (0.85 + 0.2 * noise(x * 50, y * 50)); if (Math.floor(y * F.rows) % 2 === 0 && x > 0.115 && x < 0.15 && y > 0.69 && y < 0.735) { v *= 0.45; } }
        dx = (x - lx) * A; dy = y - ly; L = 0.5 * lf / (1 + (dx * dx + dy * dy) * 3);
        r = v * (L + 0.02); g = v * (L * 0.66 + 0.024); b = v * (L * 0.32 + 0.032);
      }
      /* la brace della sigaretta */
      dx = (x - pEX) * A; dy = y - pEY; d = dx * dx + dy * dy;
      if (d < 0.00007) { v = 0.6 + 3 * puls; r = v; g = v * 0.24; b = v * 0.1; }
      R[n] = r; G[n] = g; B[n] = b;
      /* ---- l'aria: l'alone della lampadina, il cono nel fumo della stanza, il filo di fumo della sigaretta ---- */
      dx = (x - lx) * A; dy = y - ly; a = fore ? 0.2 : 1;
      e = lf * 0.0007 / (dx * dx + dy * dy + 0.0006) * a;
      if (along > 0) {
        haze = 0.45 + 1.1 * fbm(x * 4 + t * 0.06, y * 5 - t * 0.05);
        w = 0.02 + along * 0.55; e += a * lf * 0.11 * Math.exp(-(across * across) / (w * w)) / (1 + along * 4) * haze;
      }
      AR[n] += e; AG[n] += e * 0.68; AB[n] += e * 0.32;
      hy = pEY - y;
      if (hy > 0 && hy < 0.45 && !fore) {
        dx = x - pEX - 0.02 * hy - 0.07 * hy * Math.sin(hy * 16 - t * 1.4) - 0.02 * Math.sin(hy * 7 + t * 0.6) * hy * 3; w = 0.005 + hy * 0.07;
        sm = Math.exp(-(dx * dx) / (w * w)) * (0.35 + 0.65 * noise(x * 24, y * 16 + t * 1.1)) * ss(0.45, 0.22, hy) * ss(0, 0.02, hy);
        e = sm * (0.02 + 0.35 * L + puls * 0.05 * Math.exp(-hy * 30)); AR[n] += e; AG[n] += e * 0.8; AB[n] += e * 0.6;
      }
      dx = (x - pEX) * A; dy = y - pEY; e = puls * 0.00012 / (dx * dx + dy * dy + 0.00025); AR[n] += e; AG[n] += e * 0.22; AB[n] += e * 0.1;
    }
  }

  /* ==================================================================
     LA CASA DEL GUARDIANO, frugata. Giorno grigio: dalla finestra una
     lama di luce con la polvere dentro, la tenda che si muove; la
     scrivania coi cassetti sfilati e il registro, le carte per terra,
     la sedia rovesciata, il materasso aperto, la stufa con la cenere.
     ================================================================== */
  var H_WALL = 0, H_FLOOR = 1, H_SKY = 2, H_SEA = 3, H_LAND = 4, H_TOWER = 5, H_FRAME = 6, H_SILL = 7, H_PIPE = 10, H_STOVE = 11, H_HOLE = 12, H_SDOOR = 13, H_ASH = 14,
    H_COAT = 15, H_HAT = 16, H_RAIL = 17, H_PFRAME = 18, H_PHOTO = 19, H_MARK = 20, H_DTOP = 21, H_DBODY = 22, H_GAP = 23, H_DRAWER = 24, H_BOOK = 25, H_INK = 26,
    H_FDRAW = 27, H_PAPER = 28, H_MATT = 29, H_GASH = 30, H_WOOL = 31, H_BEDIRON = 32, H_CHAIR = 33, H_SKIRT = 34;
  var hFY = 0.68, hWX0 = 0.645, hWX1 = 0.885, hWY0 = 0.125, hWY1 = 0.485, hHY = 0.37;
  var H_PAP = [[0.464, 0.81, 0.052, 0.009], [0.548, 0.893, 0.055, -0.011], [0.393, 0.94, 0.052, 0.011], [0.07, 0.886, 0.055, 0.009], [0.602, 0.953, 0.052, 0.0125], [0.148, 0.95, 0.048, -0.009], [0.47, 0.725, 0.04, 0.004], [0.3, 0.965, 0.05, -0.006]];
  var H_WOOL_B = [[0.8, 0.705, 0.03, 0.014], [0.87, 0.742, 0.036, 0.016], [0.745, 0.845, 0.032, 0.013], [0.915, 0.69, 0.022, 0.011], [0.83, 0.86, 0.02, 0.009]];
  function hMatt(x) { return 0.665 + (x - 0.66) * 0.02; }
  function casaMap(x, y) {
    var i, p, dx, dy, u, v, top, c = Math.cos(-0.19), s = Math.sin(-0.19);
    /* le carte per terra */
    for (i = 0; i < H_PAP.length; i++) { p = H_PAP[i]; if (x > p[0] && x < p[0] + p[2]) { top = p[1] + p[3] * (x - p[0]) / p[2]; if (y > top && y < top + 0.028) { return H_PAPER; } } }
    /* il cassetto rovesciato */
    if (x > 0.215 && x < 0.375) { top = 0.86 - (x - 0.215) * 0.1; if (y > top && y < top + 0.07) { return H_FDRAW; } }
    /* il letto: il materasso aperto, la lana fuori */
    for (i = 0; i < H_WOOL_B.length; i++) { p = H_WOOL_B[i]; if (ell(x, y, p[0], p[1], p[2], p[3])) { return H_WOOL; } }
    if (x > 0.66) {
      top = hMatt(x);
      if (y > top && y < top + 0.115) { return seg(x, y, 0.73, 0.7, 0.94, 0.752) < 0.011 ? H_GASH : H_MATT; }
      if (Math.abs(y - top - 0.127) < 0.008) { return H_BEDIRON; }
    }
    if (Math.abs(x - 0.668) < 0.006 && y > 0.6 && y < 0.875) { return H_BEDIRON; }
    /* la sedia rovesciata */
    if (seg(x, y, 0.515, 0.742, 0.607, 0.712) < 0.018) { return H_CHAIR; }
    if (seg(x, y, 0.512, 0.62, 0.502, 0.72) < 0.005 || seg(x, y, 0.592, 0.592, 0.588, 0.695) < 0.005 || seg(x, y, 0.632, 0.632, 0.618, 0.725) < 0.005 || seg(x, y, 0.546, 0.655, 0.538, 0.75) < 0.005) { return H_CHAIR; }
    if (seg(x, y, 0.502, 0.73, 0.448, 0.8) < 0.005 || seg(x, y, 0.535, 0.762, 0.478, 0.845) < 0.005 || seg(x, y, 0.448, 0.8, 0.478, 0.845) < 0.006 || seg(x, y, 0.474, 0.765, 0.505, 0.805) < 0.004) { return H_CHAIR; }
    /* la scrivania: il registro sopra, i cassetti sfilati, uno che pende */
    if (x > 0.24 && x < 0.338 && y > 0.494 && y < 0.536) { return H_BOOK; }
    if (x > 0.372 && x < 0.39 && y > 0.5 && y < 0.53) { return H_INK; }
    if (y > 0.525 && y <= 0.572 && x > 0.165 - (y - 0.525) * 0.6 && x < 0.43 + (y - 0.525) * 0.6) { return H_DTOP; }
    if (x > 0.3 && x < 0.445) { top = 0.69 + (x - 0.3) * 0.12; if (y > top && y < top + 0.085) { return H_DRAWER; } }
    if (x > 0.148 && x < 0.45 && y > 0.572 && y < 0.765) {
      if ((y > 0.6 && y < 0.655 && ((x > 0.172 && x < 0.28) || (x > 0.315 && x < 0.425))) || (y > 0.685 && y < 0.74 && x > 0.172 && x < 0.28) || (y > 0.685 && y < 0.74 && x > 0.315 && x < 0.425)) { return H_GAP; }
      return H_DBODY;
    }
    if ((Math.abs(x - 0.16) < 0.007 || Math.abs(x - 0.438) < 0.007) && y >= 0.765 && y < 0.825) { return H_DBODY; }
    /* la stufa: il tubo, lo sportello aperto, la cenere */
    if (ell(x, y, 0.105, 0.752, 0.085, 0.022)) { return H_ASH; }
    if (x > 0.098 && x < 0.152 && y > 0.445 - (x - 0.098) * 0.3 && y < 0.555 + (x - 0.098) * 0.12) { return H_SDOOR; }
    if (x > 0.036 && x < 0.098 && y > 0.445 && y < 0.555) { return H_HOLE; }
    if (x > 0.012 && x < 0.122 && y > 0.36 && y < 0.68) { return H_STOVE; }
    if (x < 0.136 && y > 0.343 && y <= 0.36) { return H_STOVE; }
    if ((Math.abs(x - 0.025) < 0.007 || Math.abs(x - 0.11) < 0.007) && y >= 0.68 && y < 0.715) { return H_STOVE; }
    if (x > 0.045 && x < 0.082 && y <= 0.343) { return H_PIPE; }
    /* l'attaccapanni: la cerata e il cappello di Zanon */
    if (y > 0.14 && y < 0.415 && Math.abs(x - 0.207) < mix(0.018, 0.047, ss(0.14, 0.21, y)) + 0.006 * Math.sin(y * 40)) { return H_COAT; }
    if (ell(x, y, 0.295, 0.178, 0.034, 0.009) || (y > 0.145 && y < 0.178 && Math.abs(x - 0.295) < 0.017)) { return H_HAT; }
    if (Math.abs(y - 0.128) < 0.006 && x > 0.15 && x < 0.34) { return H_RAIL; }
    /* la fotografia storta, e sul muro il segno di dove stava dritta */
    dx = (x - 0.445) * A; dy = y - 0.275; u = dx * c - dy * s; v = dx * s + dy * c;
    if (Math.abs(u) < 0.052 && Math.abs(v) < 0.06) { return (Math.abs(u) < 0.038 && Math.abs(v) < 0.045) ? H_PHOTO : H_PFRAME; }
    if (Math.abs(dx - 0.004) < 0.052 && Math.abs(dy + 0.012) < 0.06) { return H_MARK; }
    /* la finestra sul golfo */
    if (x > hWX0 - 0.03 && x < hWX1 + 0.03 && y > hWY1 && y < hWY1 + 0.026) { return H_SILL; }
    if (x > hWX0 - 0.014 && x < hWX1 + 0.014 && y > hWY0 - 0.012 && y <= hWY1) {
      if (x < hWX0 || x > hWX1 || y < hWY0 || Math.abs(x - (hWX0 + hWX1) / 2) < 0.006 || Math.abs(y - (hWY0 + hWY1) / 2) < 0.006) { return H_FRAME; }
      if (y > hHY) { return (x > 0.74 && y < hHY + 0.012 + 0.02 * ss(0.75, 0.88, x)) ? H_LAND : H_SEA; }
      if (Math.abs(x - 0.842) < 0.0085 && y > 0.245 && y < hHY) { return H_TOWER; }
      if (x > 0.755 && y > hHY - 0.006 - 0.05 * ss(0.755, 0.86, x)) { return H_LAND; }
      return H_SKY;
    }
    if (y > hFY) { return H_FLOOR; }
    if (y > hFY - 0.022) { return H_SKIRT; }
    return H_WALL;
  }
  function casa(F, t, st) {
    st = st || {};
    var K = F.memo("casa.mappa", casaMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB;
    var dl = 0.62 + 0.6 * noise(t * 0.22, 3), bw = Math.sin(t * 1.3) + 0.5 * Math.sin(t * 2.9), emb = 0.45 + 0.55 * noise(t * 0.7, 5), cedge = 0.712;
    var n, x, y, k, r, g, b, v, dx, dy, d, e, a, L, q, s, shaft, z, a2, top, fold, cur, rim, sh, warm;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; cur = 0;
      /* la tenda copre la parte sinistra della finestra, e il vento la muove */
      if (x > hWX0 - 0.012 && x < 0.8 && y > hWY0 - 0.02 && y < hWY1 + 0.05) {
        e = cedge + bw * (0.006 + (y - hWY0) * 0.07) + 0.006 * Math.sin(y * 30 + t * 2);
        if (x < e) { cur = 1; fold = 0.5 + 0.5 * Math.sin((x - hWX0) / (e - hWX0 + 0.02) * 19 + Math.sin(y * 5 + t * 1.1) * 0.7); rim = ss(e - 0.012, e, x); }
      }
      /* la luce della finestra in questo punto, e la lama che scende verso sinistra */
      dx = Math.max(hWX0 - x, x - hWX1, 0) * A; dy = Math.max(hWY0 - y, y - hWY1, 0); d = Math.sqrt(dx * dx + dy * dy);
      L = dl * (0.26 + 0.75 * Math.exp(-d * 2.6));
      s = x + (y - 0.305) * 0.55; e = cedge + bw * 0.02;
      shaft = ss(e + 0.02, e + 0.05, s) * ss(0.905, 0.875, s) * (1 - 0.5 * ss(0.012, 0.004, Math.abs(s - 0.8))) * ss(0.33, 0.5, y) * (x < hWX1 ? 1 : 0);
      if (cur) {
        v = 0.26 * (0.35 + 0.65 * fold) * (1 + rim * 0.8); e = dl * (0.34 + 0.25 * fold);
        r = v * e * 0.95; g = v * e * 0.97; b = v * e;
      } else if (k >= H_SKY && k <= H_TOWER) {
        shaft = 0;
        if (k === H_SKY) { a = fbm(x * 5 + t * 0.03, y * 9 - t * 0.008); v = dl * (0.2 + 0.4 * a) * (0.82 + 0.5 * (y - hWY0) / (hHY - hWY0)); r = v * 0.9; g = v * 0.96; b = v * 1.04; }
        else if (k === H_SEA) { z = 1 / (y - hHY + 0.012); v = dl * (0.1 + 0.13 * noise((x - 0.76) * z * 3 + t * 0.2, z * 1.1 + t * 0.5) + 0.16 * Math.exp(-(y - hHY) * 30)); r = v * 0.78; g = v * 0.92; b = v * 1.06; }
        else if (k === H_LAND) { v = dl * (0.06 + 0.03 * noise(x * 70, y * 90)); r = v * 0.9; g = v; b = v * 1.08; }
        else { v = dl * (Math.floor((y - 0.245) / 0.03) % 2 ? 0.12 : 0.45); r = v; g = v; b = v * 1.04; }
        if (!st.sereno) { e = rainAt(x, y, t, 0.3) * 0.07 * dl + drops(x, y, t) * 0.12 * dl; r += e; g += e; b += e; }
      } else if (k === H_WALL || k === H_SKIRT || k === H_MARK) {
        /* l'intonaco: macchie, crepe; le ombre delle cose cadono a sinistra, lontano dalla finestra */
        v = (k === H_SKIRT ? 0.09 : 0.24) * (0.7 + 0.4 * noise(x * 45, y * 35)) * (0.72 + 0.5 * noise(x * 4, y * 5 + 2));
        if (k === H_MARK) { v *= 1.3; }
        if (noise(x * 9 + 4, y * 60) > 0.86 && y < 0.5) { v *= 0.7; }
        q = at(K, F, x + 0.022, y - 0.014); if (q === H_COAT || q === H_HAT || q === H_PFRAME || q === H_PHOTO || q === H_STOVE || q === H_PIPE || q === H_BOOK || q === H_CHAIR) { v *= 0.5; }
        if (y > hWY1 + 0.026 && y < hWY1 + 0.06 && x > hWX0 - 0.03 && x < hWX1 + 0.03) { v *= 0.5; }       /* sotto il davanzale */
        r = v * L * 0.88; g = v * L * 0.93; b = v * L * 1.02;
      } else if (k === H_FLOOR) {
        /* le assi; la lama di luce ci cade sopra; ombre sotto i mobili */
        z = 1 / (y - hFY + 0.1); a = z * 1.3; e = a - Math.floor(a);
        v = 0.17 * (0.55 + 0.45 * h2(Math.floor(a), 7)) * (0.6 + 0.5 * noise(x * 9, y * 130)); if (e < 0.08) { v *= 0.4; }
        q = at(K, F, x + 0.028, y - 0.03); if (q >= H_STOVE && q !== H_ASH && q !== H_PAPER && q !== H_SKIRT) { v *= 0.42; }
        a2 = shaft * ss(0.7, 0.74, y) * ss(1.02, 0.9, y);
        e = L * 0.6 + a2 * dl * 1.1;
        r = v * e * 0.95; g = v * e * 0.95; b = v * e * 0.98;
      } else if (k === H_FRAME || k === H_SILL || k === H_RAIL) {
        v = k === H_SILL ? 0.34 : 0.12; e = k === H_SILL ? dl * 0.75 : dl * 0.16; r = v * e * 0.9; g = v * e * 0.95; b = v * e * 1.03;
      } else if (k === H_STOVE || k === H_PIPE || k === H_SDOOR) {
        /* la ghisa: nera, con un lustro dalla parte della finestra */
        v = 0.05 * (0.7 + 0.6 * noise(x * 50, y * 50)); if (k === H_SDOOR) { v *= 1.6; }
        if (K[n + 1] !== k && K[n + 1] !== H_HOLE) { v = 0.26; }
        if (k === H_PIPE) { v *= 0.6 + 1.6 * ss(0.06, 0.08, x); if (Math.abs(y - 0.13) < 0.006 || Math.abs(y - 0.25) < 0.006) { v *= 0.5; } }
        if (k === H_STOVE && y < 0.36) { v = 0.14; }
        if (k === H_STOVE && Math.abs(y - 0.6) < 0.006) { v *= 0.5; }
        r = v * L * 0.9; g = v * L * 0.95; b = v * L * 1.05;
        if (k === H_SDOOR) { e = emb * 0.03 * ss(0.152, 0.098, x); r += e; g += e * 0.3; }
      } else if (k === H_HOLE) {
        /* dentro, sotto la cenere, una brace che non si è ancora arresa */
        dx = (x - 0.066) * A; dy = y - 0.548; d = dx * dx + dy * dy;
        v = emb * (0.0002 / (d + 0.0004)) * (0.5 + 0.8 * noise(x * 90 + t * 0.7, y * 90)) + 0.004;
        r = v * 1.6; g = v * 0.36; b = v * 0.12;
        if (y > 0.532) { e = 0.05 * L * noise(x * 120, y * 60); r += e; g += e; b += e; }
      } else if (k === H_ASH) {
        v = 0.3 * (0.5 + 0.7 * noise(x * 110, y * 150)); r = v * L * 0.95; g = v * L * 0.95; b = v * L; e = emb * 0.008; r += e;
      } else if (k === H_COAT || k === H_HAT) {
        /* la cerata: nera e lucida, le pieghe prendono la finestra */
        v = 0.035 + 0.16 * Math.pow(0.5 + 0.5 * Math.sin(x * 210 + y * 14), 6); if (K[n + 1] !== k) { v = 0.3; }
        if (k === H_HAT && y > 0.17) { v += 0.06; }
        r = v * L * 0.88; g = v * L * 0.95; b = v * L * 1.05;
      } else if (k === H_PFRAME || k === H_PHOTO) {
        v = 0.08; if (k === H_PHOTO) { v = 0.36 * (0.8 + 0.3 * noise(x * 40, y * 40)); if (ell(x, y, 0.432, 0.268, 0.011, 0.02) || ell(x, y, 0.458, 0.262, 0.011, 0.02) || y > 0.3 - (x - 0.4) * 0.19) { v = 0.07; } }
        else if (K[n + 1] !== H_PFRAME && K[n + 1] !== H_PHOTO) { v = 0.3; }
        r = v * L; g = v * L * 0.95; b = v * L * 0.85;
      } else if (k === H_DTOP || k === H_DBODY || k === H_DRAWER || k === H_FDRAW || k === H_CHAIR || k === H_INK) {
        /* il legno */
        v = 0.11 * (0.6 + 0.6 * noise(x * 12, y * 150));
        if (k === H_DTOP) { v *= 2; q = at(K, F, x + 0.02, y - 0.02); if (q === H_BOOK || q === H_INK) { v *= 0.5; } }
        if (k === H_DBODY) { v *= 0.3 + 0.7 * ss(0.572, 0.6, y); if (K[n + 1] !== H_DBODY && K[n + 1] !== H_GAP && K[n + 1] !== H_DRAWER) { v = 0.25; } }
        if (k === H_DRAWER) { top = 0.69 + (x - 0.3) * 0.12; v *= 1.5; if (y - top < 0.012 || K[n + 1] !== H_DRAWER) { v = 0.3; } if (Math.abs(x - 0.372) < 0.008 && Math.abs(y - top - 0.045) < 0.008) { v = 0.5; } }
        if (k === H_FDRAW) { top = 0.86 - (x - 0.215) * 0.1; v *= (y - top < 0.012 || y - top > 0.058 || x < 0.224 || x > 0.366) ? 2.4 : 0.3; }
        if (k === H_CHAIR) { v *= 1.1; if (K[n - F.cols] !== H_CHAIR || K[n + 1] !== H_CHAIR) { v = 0.3; } }
        if (k === H_INK) { v = 0.03 + (K[n + 1] !== k ? 0.3 : 0); }
        e = L + shaft * dl * 0.35 * (y > 0.6 ? 1 : 0);
        r = v * e * 1.02; g = v * e * 0.9; b = v * e * 0.76;
      } else if (k === H_GAP) {
        v = 0.012 * L; r = v; g = v; b = v * 1.2;
      } else if (k === H_BOOK) {
        /* il registro, rimasto aperto: l'unica cosa che non hanno voluto */
        v = 0.6 * (0.85 + 0.2 * noise(x * 60, y * 60)); if (Math.abs(x - 0.289) < 0.004) { v *= 0.35; }
        if (Math.floor(y * F.rows) % 2 === 0 && y > 0.5 && y < 0.53 && Math.abs(Math.abs(x - 0.289) - 0.025) < 0.016) { v *= 0.55; }
        if (y > 0.527) { v *= 0.4; }
        r = v * L; g = v * L * 0.97; b = v * L * 0.88;
      } else if (k === H_PAPER) {
        v = 0.55 * (0.8 + 0.3 * noise(x * 70, y * 70)); if (Math.floor(y * F.rows) % 2 === 0 && h2(Math.floor(x * 30), 3) > 0.3) { v *= 0.7; }
        e = L * 0.6 + shaft * ss(0.7, 0.74, y) * dl * 0.8; r = v * e; g = v * e * 0.98; b = v * e * 0.92;
      } else if (k === H_MATT || k === H_GASH || k === H_WOOL || k === H_BEDIRON) {
        if (k === H_MATT) { top = hMatt(x); v = 0.2 * (Math.abs((x * 26 + y * 6) % 1 - 0.5) < 0.16 ? 0.55 : 1) * (0.75 + 0.4 * noise(x * 60, y * 60)) * (1.2 - (y - top) * 5); }
        else if (k === H_GASH) { v = 0.02; }
        else if (k === H_WOOL) { v = 0.55 * (0.45 + 0.75 * noise(x * 90, y * 110)); }
        else { v = 0.05 + (K[n - F.cols] !== k ? 0.14 : 0); }
        r = v * L * 0.95; g = v * L * 0.96; b = v * L;
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* nell'aria: la lama di luce con la polvere che gira; la cenere della stufa; il respiro della brace */
      if (shaft > 0 && !cur) {
        e = shaft * dl * (0.05 + 0.06 * fbm(x * 6 + t * 0.07, y * 6 - t * 0.05)) * Math.exp(-(y - 0.33) * 1.1);
        e += shaft * dl * 0.3 * Math.pow(noise(x * 70 + t * 0.25, y * 70 - t * 0.3), 12);
        AR[n] += e * 0.92; AG[n] += e * 0.96; AB[n] += e;
      }
      if (x < 0.3 && y > 0.3 && y < 0.8) {
        e = Math.pow(noise(x * 60 + Math.sin(t * 0.4 + y * 9) * 0.6, y * 60 + t * 0.5), 11) * 0.3 * L * ss(0.3, 0.12, x); AR[n] += e; AG[n] += e; AB[n] += e;
        dx = (x - 0.066) * A; dy = y - 0.548; warm = emb * 0.00012 / (dx * dx + dy * dy + 0.0006); AR[n] += warm; AG[n] += warm * 0.3; AB[n] += warm * 0.1;
      }
    }
  }

  /* ==================================================================
     KESSEL SULLA PORTA. In fondo alla scala del faro, di notte: la
     porta aperta, lui in controluce col cappello, la brace, il fumo,
     una busta chiara in mano. I gradini di ferro in primo piano.
     ================================================================== */
  var X_WALL = 0, X_FLOOR = 1, X_SKY = 2, X_SEA = 3, X_PATH = 4, X_JAMB = 5, X_LEAF = 6, X_LOCK = 7, X_KES = 10, X_ENV = 11, X_COL = 20, X_TREAD = 21, X_UNDER = 22, X_RAILING = 23, X_LAMP = 24, X_LWIRE = 25;
  var xFY = 0.84, xDX0 = 0.335, xDX1 = 0.675, xDY0 = 0.09, xHY = 0.62, xKX = 0.505, xEX = 0.541, xEY = 0.375, xLX = 0.137, xLY = 0.105;
  function kes(x, y) {
    var lx = (x - xKX) * A, w;
    if (y < 0.262 || y > 0.85) { return false; }
    if (y < 0.315) { return Math.abs(lx) < 0.031 - 0.005 * ss(0.29, 0.262, y); }                               /* la cupola del cappello */
    if (y < 0.328) { return Math.abs(lx) < 0.064; }                                                           /* la tesa */
    if (y < 0.392) { return lx * lx + (y - 0.354) * (y - 0.354) * 0.75 < 0.00095 || (y > 0.376 && Math.abs(lx) < 0.022); }   /* la testa, il bavero */
    if (y < 0.775) {
      w = mix(0.082, 0.098, (y - 0.392) / 0.38); if (y < 0.43) { w *= 0.5 + 0.5 * ss(0.385, 0.43, y); }
      if (Math.abs(lx) < w) { return true; }
      return seg(x, y, 0.59, 0.42, 0.575, 0.47) < 0.02 || seg(x, y, 0.575, 0.47, 0.548, 0.39) < 0.014;          /* il braccio piegato, la mano alla bocca */
    }
    return Math.abs(Math.abs(lx) - 0.036) < 0.024 + (y > 0.835 ? 0.008 : 0);                                    /* le gambe, le scarpe */
  }
  function kesselMap(x, y) {
    var i, yt, xr, dx, dy;
    /* in primo piano: la scala di ferro a chiocciola, la lampada in gabbia */
    if (x < 0.03) { return X_COL; }
    for (i = 0; i < 6; i++) {
      yt = 0.93 - i * 0.118; xr = 0.335 - i * 0.046;
      if (x < xr && y > yt && y < yt + 0.02) { return X_TREAD; }
      if (x < xr - 0.012 - (y - yt) * 0.5 && y >= yt + 0.02 && y < yt + 0.082) { return X_UNDER; }
      if (Math.abs(x - xr + 0.006) < 0.0035 && y < yt && y > yt - 0.2) { return X_RAILING; }
    }
    if (seg(x, y, 0.329, 0.73, 0.099, 0.14) < 0.006) { return X_RAILING; }
    if (x > 0.12 && x < 0.154 && y > 0.082 && y < 0.128) { return X_LAMP; }
    if (Math.abs(x - xLX) < 0.003 && y <= 0.082) { return X_LWIRE; }
    /* Kessel, la busta */
    if (x > 0.366 && x < 0.428 && y > 0.598 && y < 0.642 - (x - 0.366) * 0.1) { return X_ENV; }
    if (kes(x, y)) { return X_KES; }
    /* il battente di ferro, aperto verso l'interno */
    if (x > 0.22 && x < 0.331 && y > xDY0 - (0.331 - x) * 0.42 && y < xFY + (0.331 - x) * 0.5) { return (x > 0.237 && x < 0.267 && y > 0.47 && y < 0.56) ? X_LOCK : X_LEAF; }
    /* il vano: gli stipiti, e fuori la notte */
    if (x > xDX0 - 0.022 && x < xDX1 + 0.022 && y > xDY0 - 0.04 && y < xFY) {
      if (x < xDX0 || x > xDX1 || y < xDY0) { return X_JAMB; }
      if (y < xHY) { return X_SKY; }
      if (y < 0.685 && Math.abs(x - 0.505) > 0.03 + (y - xHY) * 0.4) { return X_SEA; }
      return X_PATH;
    }
    return y > xFY ? X_FLOOR : X_WALL;
  }
  function kessel(F, t, st) {
    st = st || {};
    var K = F.memo("kessel.mappa", kesselMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, piove = !st.sereno, C = F.cols;
    var puls = Math.pow(Math.max(0, Math.sin(t * 1.1)), 3), lf = 0.88 + 0.12 * noise(t * 2.6, 7), ex = xEX + 0.004 * Math.sin(t * 0.55), ey = xEY + 0.003 * Math.sin(t * 0.55);
    var n, x, y, k, r, g, b, v, dx, dy, d, e, a, L, cold, q, i, col, hy, w, sm, u, z, row, off, bx, glare;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* la lampada in gabbia (ambra, a sinistra), e il freddo che entra dalla porta */
      dx = (x - xLX) * A; dy = y - xLY; d = dx * dx + dy * dy; L = 0.75 * lf / (1 + d * 11);
      dx = Math.max(xDX0 - x, x - xDX1, 0) * A; dy = Math.max(xDY0 - y, 0); cold = 0.13 * Math.exp(-(dx + dy) * 3.2) + 0.025;
      if (k === X_SKY) {
        /* fuori: nuvole basse che prendono i lumi del porto, la foschia sull'acqua, i lumi e la pioggia */
        a = ss(0.25, 0.75, fbm(x * 6 + t * 0.03, y * 7 - t * 0.008)); u = (y - xDY0) / (xHY - xDY0);
        v = 0.03 + 0.05 * u + a * (0.035 + 0.08 * u * u); r = v * 0.62; g = v * 0.8; b = v * 1.1;
        v = 0.16 * Math.exp(-(xHY - y) * 16); r += v * 0.75; g += v * 0.7; b += v * 0.62;
        col = Math.floor(x * 46);
        if (h2(col, 31) > 0.5 && Math.abs(y - (xHY - 0.016 - 0.016 * h2(col, 5))) < 0.008) { v = 0.9 + 0.9 * noise(t * 2 + col, col); r += v; g += v * 0.62; b += v * 0.22; }
        if (piove) { e = rainAt(x, y, t, 0.5) * (0.035 + 0.25 * Math.exp(-(xHY - y) * 9)); r += e * 0.9; g += e * 0.9; b += e; }
      } else if (k === X_SEA) {
        z = 1 / (y - xHY + 0.008); col = Math.floor(x * 46); a = Math.pow(sat(noise(x * z * 6 + t * 0.8, z * 3 - t * 1.4)), 3);
        v = 0.02 + 0.05 * noise(x * z * 2 + t * 0.2, z + t * 0.5); r = v * 0.5; g = v * 0.75; b = v * 1.1;
        if (h2(col, 31) > 0.5) { v = (0.12 + 1.2 * a) * Math.exp(-(y - xHY) * 26); r += v; g += v * 0.6; b += v * 0.22; }
        if (piove) { e = rainAt(x, y, t, 0.5) * 0.03; r += e; g += e; b += e * 1.1; }
      } else if (k === X_PATH) {
        /* il sentiero bagnato: prende il cielo, e le pozze brillano */
        z = 1 / (y - xHY + 0.03); v = 0.016 + 0.05 * Math.pow(noise((x - 0.5) * z * 5, z * 3), 2) * ss(xHY, xFY, y) + (piove ? 0.05 * Math.pow(noise(x * 90, y * 60 - t * 4), 8) : 0);
        if (Math.abs(x - 0.505) > 0.028 + (y - xHY) * 0.42) { v = 0.008 + 0.012 * noise(x * 80, y * 90); }
        r = v * 0.6; g = v * 0.8; b = v * 1.1;
        if (piove) { e = rainAt(x, y, t, 0.5) * 0.03; r += e; g += e; b += e * 1.1; }
      } else if (k === X_KES) {
        /* controluce: nero. Un filo freddo sui bordi (il cielo dietro), l'ambra della lampada a sinistra, la brace sotto la tesa */
        v = 0.004; r = v; g = v; b = v * 1.3;
        if (K[n - 1] !== X_KES && K[n - 1] !== X_ENV) { e = 0.05 + 0.1 * L * 4; r += e; g += e * 0.66; b += e * 0.36; r += 0.012; g += 0.018; b += 0.03; }
        if (K[n + 1] !== X_KES) { r += 0.02; g += 0.03; b += 0.05; }
        if (y < 0.33 && K[n - C] !== X_KES) { r += 0.02; g += 0.028; b += 0.045; }
        dx = (x - ex) * A; dy = y - ey; d = dx * dx + dy * dy;
        e = puls * 0.00005 / (d + 0.0004) * (y > 0.328 && y < 0.43 ? 1 : 0); r += e; g += e * 0.3; b += e * 0.12;
        if (Math.abs(y - 0.585) < 0.006 && Math.abs(x - xKX) < 0.1) { r += 0.012 + L * 0.1; g += 0.012 + L * 0.06; b += 0.014; }      /* la cintura */
      } else if (k === X_ENV) {
        v = 0.5 * (0.85 + 0.2 * noise(x * 60, y * 60)); if (Math.abs(y - 0.612 - Math.abs(x - 0.405) * 0.5) < 0.004) { v *= 0.6; }
        e = 0.2 + L * 2.5; r = v * (e + 0.03); g = v * (e * 0.8 + 0.04); b = v * (e * 0.6 + 0.06);
      } else if (k === X_JAMB) {
        v = 0.16 * (0.7 + 0.5 * noise(x * 50, y * 40)); e = x < xDX0 ? 0.25 : (y < xDY0 ? 0.6 : 1);
        r = v * (L + 0.03 * e); g = v * (L * 0.64 + 0.04 * e); b = v * (L * 0.28 + 0.06 * e);
      } else if (k === X_LEAF || k === X_LOCK) {
        /* il ferro del battente: le fasce, i chiodi, la ruggine; prende la lampada */
        a = (y - 0.14 + (0.331 - x) * 0.2) / 0.19; e = a - Math.floor(a);
        v = 0.09 * (0.6 + 0.7 * noise(x * 40, y * 90)) * (0.7 + 0.5 * noise(x * 7, y * 9));
        if (e < 0.14) { v *= 1.7; if (Math.floor(x * C) % 3 === 0 && e > 0.04 && e < 0.1) { v = 0.4; } }
        if (k === X_LOCK) { v = 0.05; if (ell(x, y, 0.252, 0.535, 0.006, 0.009)) { v = 0.6; } }
        if (K[n + 1] !== X_LEAF && K[n + 1] !== X_LOCK) { v = 0.07; cold += 0.25; }
        r = v * (L * 1.3 + cold * 0.5); g = v * (L * 0.8 + cold * 0.7); b = v * (L * 0.38 + cold);
      } else if (k === X_WALL) {
        /* la pietra della torre: conci sfalsati, umido */
        row = Math.floor(y / 0.062); off = (row % 2) * 0.5; bx = x / 0.115 + off; e = bx - Math.floor(bx); a = y / 0.062 - row;
        v = 0.13 * (0.6 + 0.55 * noise(x * 60, y * 70)) * (0.7 + 0.6 * h2(Math.floor(bx), row)); if (e < 0.05 || a < 0.1) { v *= 0.35; }
        v *= 0.8 + 0.4 * noise(x * 3, y * 4 + 6);
        r = v * (L + cold * 0.5 + 0.004); g = v * (L * 0.64 + cold * 0.7 + 0.006); b = v * (L * 0.28 + cold + 0.01);
      } else if (k === X_FLOOR) {
        /* il pavimento: la lama fredda della porta, l'ombra lunga di Kessel, e a sinistra l'ambra */
        z = 1 / (y - xFY + 0.07); a = (x - 0.5) * z * 0.9; e = a - Math.floor(a); w = z * 0.42 - Math.floor(z * 0.42);
        v = 0.15 * (0.6 + 0.5 * noise(x * z * 3, z * 2)) * (0.7 + 0.5 * h2(Math.floor(a), Math.floor(z * 0.42))); if (e < 0.05 || w < 0.08) { v *= 0.4; }
        u = (x - 0.505) / (0.17 + (y - xFY) * 1.25); glare = ss(1.05, 0.85, Math.abs(u)) * (0.75 - (y - xFY) * 2.2);
        w = 0.05 + (y - xFY) * 0.42; glare *= 1 - 0.85 * ss(w, w * 0.7, Math.abs(x - xKX - (y - xFY) * 0.05));
        dx = (x - xLX) * A; dy = (y - 0.95) * 1.6; L = 0.4 * lf / (1 + (dx * dx + dy * dy) * 9);
        q = at(K, F, x - 0.03, y - 0.03); if (q === X_TREAD || q === X_UNDER) { L *= 0.4; }
        r = v * (L + glare * 0.62 + 0.004); g = v * (L * 0.64 + glare * 0.8 + 0.006); b = v * (L * 0.28 + glare * 1.08 + 0.01);
      } else if (k === X_TREAD || k === X_UNDER || k === X_COL || k === X_RAILING) {
        /* i gradini: lamiera nera; il filo d'ambra sul bordo di sopra, e il freddo della porta sulle teste */
        v = 0.012; r = v; g = v; b = v * 1.2;
        if (k === X_TREAD) {
          e = (K[n - C] !== X_TREAD ? 0.55 : 0.1) * (0.6 + 0.5 * noise(x * 90, y * 3)) * (0.25 + L * 2.2); r += e; g += e * 0.66; b += e * 0.32;
          if (K[n + 1] !== X_TREAD && K[n + 1] !== X_RAILING) { r += 0.05; g += 0.075; b += 0.12; }
          else if (K[n - C] !== X_TREAD) { e = 0.06 * ss(0.05, 0.3, x); r += e * 0.6; g += e * 0.8; b += e * 1.1; }
        } else if (k === X_UNDER) {
          if (Math.floor(x * C) % 3 === 0 && Math.floor(y * F.rows) % 2 === 0) { e = 0.015 + L * 0.06; r += e; g += e * 0.66; b += e * 0.4; }
        } else if (k === X_COL) {
          e = 0.02 + ss(0.012, 0.03, x) * L * 0.45; r += e; g += e * 0.64; b += e * 0.3;
        } else { e = L * 0.5 + 0.02; r += e; g += e * 0.66; b += e * 0.36; if (K[n + 1] !== X_RAILING) { r += 0.015; g += 0.022; b += 0.035; } }
      } else if (k === X_LAMP) {
        v = (Math.floor(x * C) % 2 === 0 || Math.abs(y - 0.105) < 0.006) ? 0.5 : 4.2; v *= lf; r = v; g = v * 0.72; b = v * 0.36;
      } else if (k === X_LWIRE) { r = 0.03; g = 0.022; b = 0.015; }
      /* la brace */
      dx = (x - ex) * A; dy = y - ey; d = dx * dx + dy * dy;
      if (d < 0.00006) { v = 0.25 + 4.5 * puls; r = v; g = v * 0.25; b = v * 0.1; }
      R[n] = r; G[n] = g; B[n] = b;
      /* ---- l'aria: l'alone della lampada, la foschia fredda nel vano, il fumo che sale e prende il controluce ---- */
      dx = (x - xLX) * A; dy = y - xLY; a = lf * 0.0009 / (dx * dx + dy * dy + 0.0009);
      if (k === X_KES) { a *= 0.15; }
      AR[n] += a; AG[n] += a * 0.64; AB[n] += a * 0.28;
      if (k >= X_SKY && k <= X_PATH) { e = 0.012 + 0.02 * fbm(x * 5 + t * 0.06, y * 5); AR[n] += e * 0.6; AG[n] += e * 0.8; AB[n] += e * 1.1; }
      hy = ey - y;
      if (hy > 0 && hy < 0.34 && k < X_COL) {
        dx = x - ex - 0.035 * hy - 0.06 * hy * Math.sin(hy * 18 - t * 1.3) - 0.03 * hy * Math.sin(hy * 7 + t * 0.5); w = 0.005 + hy * 0.08;
        sm = Math.exp(-(dx * dx) / (w * w)) * (0.3 + 0.7 * noise(x * 26, y * 18 + t * 1.2)) * ss(0.34, 0.14, hy) * ss(0, 0.015, hy) * (0.5 + 0.5 * puls + 0.4 * noise(t * 0.5, 2));
        e = sm * (x > xDX0 && x < xDX1 ? 0.085 : 0.03); AR[n] += e * 0.7 + sm * puls * 0.05 * Math.exp(-hy * 30); AG[n] += e * 0.85; AB[n] += e * 1.1;
      }
      dx = (x - ex) * A; dy = y - ey; e = puls * 0.00007 / (dx * dx + dy * dy + 0.0002); AR[n] += e; AG[n] += e * 0.22; AB[n] += e * 0.1;
    }
  }

  /* ==================================================================
     LA TELEFONATA A ROMA. Ada di spalle al telefono a muro, il filo
     che dondola; in fondo alla sala Kessel dietro il giornale, che
     ogni tanto lo abbassa; la finestra con la pioggia; la luce calda
     della lampada sopra il tavolo.
     ================================================================== */
  var T_WALL = 0, T_WAINS = 1, T_FLOOR = 2, T_SKY = 3, T_WFRAME = 4, T_SILL = 5, T_SIGN = 6, T_PHONE = 7, T_DIAL = 8, T_HOLE = 9, T_SLOT = 10, T_COIN = 11, T_HOOK = 12,
    T_KHAT = 20, T_KFACE = 21, T_KEYE = 22, T_KBODY = 23, T_TABLE = 24, T_LEG = 25, T_GLASS = 26, T_SHADE = 27, T_BULB = 28, T_WIRE = 29, T_ADA = 40, T_RECV = 41;
  var tFY = 0.79, tLX = 0.785, tLY = 0.19, tKX = 0.785, tAX = 0.42, tAB = 1.06, tAS = 0.66;
  function telefonoMap(x, y) {
    var dx, dy, d;
    /* Ada, di spalle: la cornetta all'orecchio, il braccio alzato */
    if (seg(x, y, 0.365, 0.505, 0.358, 0.58) < 0.0085) { return T_RECV; }
    if (adaAt(x, y, tAX, tAB, tAS) || seg(x, y, 0.352, 0.565, 0.31, 0.7) < 0.026) { return T_ADA; }
    /* la lampada sopra il tavolo */
    if (y > 0.145 && y < 0.182 && Math.abs(x - tLX) < 0.018 + (y - 0.145) * 0.85) { return T_SHADE; }
    if (y >= 0.182 && y < 0.196 && Math.abs(x - tLX) < 0.014) { return T_BULB; }
    if (Math.abs(x - tLX) < 0.003 && y <= 0.145) { return T_WIRE; }
    /* il tavolo, il bicchiere */
    if (x > 0.945 && x < 0.965 && y > 0.668 && y < 0.712) { return T_GLASS; }
    if (y > 0.712 && y < 0.732 && x > 0.6 && x < 0.99) { return T_TABLE; }
    if ((Math.abs(x - 0.635) < 0.006 || Math.abs(x - 0.955) < 0.006) && y >= 0.732 && y < 0.93) { return T_LEG; }
    /* Kessel: il cappello, la faccia, le spalle (il giornale lo mette il giro, perché si muove) */
    if (y > 0.352 && y < 0.408 && Math.abs(x - tKX) < 0.036 - 0.006 * ss(0.38, 0.352, y)) { return T_KHAT; }
    if (y >= 0.408 && y < 0.421 && Math.abs(x - tKX) < 0.073) { return T_KHAT; }
    if (ell(x, y, tKX, 0.462, 0.036, 0.052)) { return (Math.abs(y - 0.455) < 0.006 && Math.abs(Math.abs(x - tKX) - 0.014) < 0.006) ? T_KEYE : T_KFACE; }
    if (y > 0.5 && y <= 0.712 && Math.abs(x - tKX) < mix(0.04, 0.125, ss(0.5, 0.56, y))) { return T_KBODY; }
    /* il telefono a muro: la targa, la cassetta, il disco, la forcella */
    if (x > 0.095 && x < 0.24 && y > 0.155 && y < 0.2) { return T_SIGN; }
    if (x > 0.062 && x < 0.085 && y > 0.3 && y < 0.4) { return (x < 0.07 || y > 0.385) ? T_HOOK : T_WALL; }
    if (x > 0.085 && x < 0.25 && y > 0.23 && y < 0.59) {
      dx = (x - 0.167) * A; dy = y - 0.36; d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.058) { return d < 0.02 ? T_PHONE : ((Math.floor((Math.atan2(dy, dx) + PI) / (PI / 5)) % 2 === 0 && d > 0.032 && d < 0.05) ? T_HOLE : T_DIAL); }
      if (x > 0.19 && x < 0.228 && y > 0.255 && y < 0.268) { return T_SLOT; }
      if (x > 0.13 && x < 0.205 && y > 0.47 && y < 0.55) { return T_COIN; }
      return T_PHONE;
    }
    /* la finestra */
    if (x > 0.41 && x < 0.62 && y > 0.45 && y < 0.474) { return T_SILL; }
    if (x > 0.418 && x < 0.612 && y > 0.128 && y <= 0.45) {
      if (x < 0.43 || x > 0.6 || y < 0.14 || Math.abs(x - 0.515) < 0.006 || Math.abs(y - 0.295) < 0.006) { return T_WFRAME; }
      return T_SKY;
    }
    if (y > tFY) { return T_FLOOR; }
    return y > 0.6 ? T_WAINS : T_WALL;
  }
  function telefono(F, t, st) {
    st = st || {};
    var K = F.memo("telefono.mappa", telefonoMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, piove = !st.sereno, C = F.cols;
    var ph = t % 9, peek = ss(4.6, 5.2, ph) - ss(7.2, 7.8, ph), top = 0.428 + 0.07 * peek + 0.003 * Math.sin(t * 1.7), lf = 0.9 + 0.1 * noise(t * 2, 4), sw = Math.sin(t * 1.3) * 0.014 + Math.sin(t * 2.1) * 0.005;
    var n, x, y, k, r, g, b, v, dx, dy, d, e, a, L, cold, q, j, yc, w, news, cf, z, row;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* la lampada: più forte sotto il paralume, ma la sala ne prende tutta un po' */
      dx = (x - tLX) * A; dy = y - tLY; d = dx * dx + dy * dy;
      cf = dy > 0 ? 0.3 + 0.7 * ss(1.3, 0.5, Math.abs(dx) / (dy + 0.03)) : 0.3 * ss(-0.2, 0, dy) + 0.05;
      L = 1.5 * lf * cf / (1 + d * 5.5);
      dx = Math.max(0.43 - x, x - 0.6, 0) * A; dy = Math.max(0.14 - y, y - 0.45, 0); cold = 0.03 * Math.exp(-(dx + dy) * 7) + 0.004;
      /* il giornale di Kessel, che sale e scende */
      news = k < T_ADA && k !== T_TABLE && k !== T_GLASS && x > 0.652 && x < 0.918 && y > top && y < 0.705;
      if (news) {
        /* carta sotto la lampada: la piega, le colonne, i titoli che non si leggono */
        a = (y - top) / (0.705 - top); row = Math.floor((y - top) * F.rows);
        v = 0.5 * (0.8 + 0.25 * noise(x * 50, y * 50)) * (0.75 + 0.25 * Math.cos((x - tKX) * 22));
        if (Math.abs(x - tKX) < 0.004) { v *= 0.5; }
        if (row === 1 && Math.abs(Math.abs(x - tKX) - 0.066) < 0.045) { v *= 0.25; }
        else if (row > 2 && row % 2 === 1 && Math.abs(Math.abs(x - tKX) - 0.066) < 0.052 && h2(row, Math.floor(x * 9)) > 0.15 && Math.abs((x * 22.5) % 1 - 0.5) < 0.42) { v *= 0.5; }
        if (y - top < 0.006) { v *= 1.5; }
        e = 0.9 * lf * (1 - 0.45 * a) / (1 + (x - tLX) * (x - tLX) * 20); r = v * e; g = v * e * 0.8; b = v * e * 0.52;
        /* le mani ai lati */
        if (Math.abs(y - 0.6 - peek * 0.02) < 0.018 && (x < 0.668 || x > 0.902)) { v = 0.4 * L * 0.6; r = v; g = v * 0.62; b = v * 0.4; }
      } else if (k === T_WALL || k === T_WAINS) {
        /* la parete: intonaco giallo di fumo; sotto, lo zoccolo di legno a doghe */
        if (k === T_WALL) { v = 0.11 * (0.7 + 0.4 * noise(x * 40, y * 30)) * (0.75 + 0.5 * noise(x * 4, y * 4 + 5)); }
        else { v = 0.07 * (0.6 + 0.6 * noise(x * 80, y * 6)) * (Math.abs((x * 17) % 1 - 0.5) > 0.44 ? 0.45 : 1); if (y < 0.612) { v *= 1.8; } }
        /* le ombre: di Kessel e del cappello sul muro dietro, della cassetta del telefono, di Ada */
        q = at(K, F, x + (tLX - x) * 0.1, y + (tLY - y) * 0.1); if (q >= T_KHAT && q <= T_KBODY) { v *= 0.45; }
        if (x < 0.085 && x > 0.05 && y > 0.24 && y < 0.6) { v *= 0.5 + 0.5 * ss(0.085, 0.05, x); }
        r = v * (L + cold * 0.5); g = v * (L * 0.64 + cold * 0.7); b = v * (L * 0.27 + cold);
      } else if (k === T_FLOOR) {
        /* le assi del pavimento, lucide di passi: la lampada ci lascia una striscia */
        z = 1 / (y - tFY + 0.09); a = z * 1.2; e = a - Math.floor(a);
        v = 0.14 * (0.55 + 0.45 * h2(Math.floor(a), 7)) * (0.6 + 0.5 * noise(x * 9, y * 130)); if (e < 0.08) { v *= 0.4; }
        dx = (x - tLX) * A; dy = (y - 0.86) * 2; L = 0.9 * lf / (1 + (dx * dx + dy * dy) * 8);
        if (y < 0.95 && x > 0.6 && Math.abs(y - 0.9) < 0.04 + (x - 0.6) * 0.02) { L *= 0.45; }           /* sotto il tavolo */
        dx = x - tLX; e = Math.exp(-(dx * dx) / 0.002) * 0.05 * lf * (0.3 + 0.7 * noise(x * 30, z * 4)) * ss(tFY, 0.84, y);
        /* l'ombra di Ada, verso di noi e a sinistra */
        if (x < tAX - 0.1 && y > 0.86) { L *= 0.5 + 0.5 * ss(0.3, 0.12, x); }
        r = v * (L + 0.006) + e; g = v * (L * 0.64 + 0.008) + e * 0.66; b = v * (L * 0.27 + 0.012) + e * 0.3;
      } else if (k === T_SKY) {
        /* fuori: la notte, un lampione lontano nella pioggia */
        v = 0.03 + 0.05 * fbm(x * 6 + t * 0.02, y * 8); r = v * 0.6; g = v * 0.78; b = v * 1.1;
        dx = (x - 0.566) * A; dy = y - 0.25; a = 0.00035 / (dx * dx + dy * dy + 0.0004) * (0.85 + 0.15 * noise(t * 3, 1)); r += a; g += a * 0.62; b += a * 0.24;
        if (piove) { e = rainAt(x, y, t, 0.5) * (0.035 + a * 1.5); r += e; g += e * 0.9; b += e * 0.8; e = drops(x, y, t) * (0.014 + a * 0.7 + 0.02 * lf); r += e; g += e * 0.85; b += e * 0.75; }
      } else if (k === T_WFRAME || k === T_SILL) {
        v = k === T_SILL ? 0.3 : 0.2; r = v * (L + 0.01); g = v * (L * 0.64 + 0.012); b = v * (L * 0.27 + 0.016);
      } else if (k === T_SIGN) {
        /* la targa smaltata: una fascia chiara, e una riga scura dove sarebbe la scritta */
        v = 0.6; if (Math.abs(y - 0.178) < 0.007 && x > 0.112 && x < 0.223 && Math.floor(x * C) % 4 !== 0) { v = 0.08; }
        if (x < 0.1 || x > 0.235 || y < 0.161 || y > 0.194) { v = 0.12; }
        r = v * (L + cold); g = v * (L * 0.7 + cold); b = v * (L * 0.4 + cold * 1.2);
      } else if (k >= T_PHONE && k <= T_HOOK) {
        /* la cassetta nera, il disco, la fessura dei gettoni, la forcella vuota */
        v = 0.09 * (0.7 + 0.6 * noise(x * 60, y * 60));
        if (k === T_PHONE && (K[n + 1] !== T_PHONE && K[n + 1] !== T_DIAL && K[n + 1] !== T_SLOT && K[n + 1] !== T_COIN)) { v = 0.3; }
        if (k === T_PHONE && K[n - C] === T_WALL) { v = 0.2; }
        if (k === T_DIAL) { v = 0.5; } if (k === T_HOLE) { v = 0.02; } if (k === T_SLOT) { v = 0.7; } if (k === T_HOOK) { v = 0.3; }
        if (k === T_COIN) { v = (x < 0.136 || x > 0.199 || y < 0.478 || y > 0.542) ? 0.2 : 0.015; }
        e = k === T_PHONE || k === T_COIN ? Math.exp(-Math.pow(x - 0.235, 2) / 0.0002) * 0.02 : 0;
        r = v * (L * 3.4 + cold) + e; g = v * (L * 2.3 + cold) + e * 0.7; b = v * (L * 1.2 + cold * 1.3) + e * 0.4;
      } else if (k === T_KHAT) {
        v = 0.06; if (K[n - C] !== T_KHAT) { v = 0.28; } if (y > 0.395 && y < 0.408) { v = 0.02; }
        r = v * L; g = v * L * 0.68; b = v * L * 0.38;
      } else if (k === T_KFACE || k === T_KEYE) {
        /* la faccia sotto la tesa: in ombra; gli occhi si vedono solo quando abbassa il foglio */
        v = 0.3 * (y < 0.44 ? 0.3 : 0.75) * (0.7 + 0.3 * ss(0.03, 0, Math.abs(x - tKX)));
        if (k === T_KEYE) { v = 0.9; }
        r = v * L; g = v * L * 0.6; b = v * L * 0.36; if (k === T_KEYE) { g = r * 0.9; b = r * 0.7; }
      } else if (k === T_KBODY) {
        v = 0.04 * (0.7 + 0.6 * noise(x * 60, y * 60)); if (K[n - C] !== T_KBODY && K[n - C] !== T_KFACE) { v = 0.22; }
        r = v * L; g = v * L * 0.66; b = v * L * 0.36;
      } else if (k === T_TABLE || k === T_LEG) {
        v = k === T_TABLE ? (y < 0.722 ? 0.4 : 0.1) : 0.06; if (k === T_LEG && K[n - 1] !== T_LEG) { v = 0.14; }
        e = k === T_TABLE ? 1.1 * lf / (1 + (x - tLX) * (x - tLX) * 30) : L * 0.5; r = v * e; g = v * e * 0.62; b = v * e * 0.26;
      } else if (k === T_GLASS) {
        v = 0.12 + (K[n - 1] !== T_GLASS ? 0.6 : 0) + (y > 0.69 ? 0.25 : 0); r = v * L * 1.6; g = v * L * 1.1; b = v * L * 0.5;
      } else if (k === T_SHADE) {
        v = 0.03 + 0.5 * ss(0.172, 0.182, y); r = v; g = v * 0.68; b = v * 0.36;
      } else if (k === T_BULB) { v = 6.5 * lf; r = v; g = v * 0.82; b = v * 0.48; }
      else if (k === T_WIRE) { r = 0.03; g = 0.024; b = 0.018; }
      else if (k === T_ADA || k === T_RECV) {
        /* Ada in controluce: nera, col filo d'ambra dalla parte della lampada e un po' di freddo dall'altra */
        v = 0.005; r = v; g = v; b = v * 1.3;
        q = K[n + 1];
        if (q !== T_ADA && q !== T_RECV) { e = 0.3 + 0.35 * ss(1, 0.5, y); r += e; g += e * 0.64; b += e * 0.3; }
        else if (K[n + 2] !== T_ADA && K[n + 2] !== T_RECV) { e = 0.07; r += e; g += e * 0.64; b += e * 0.3; }
        q = K[n - 1];
        if (q !== T_ADA && q !== T_RECV) { r += 0.014; g += 0.022; b += 0.036; }
        if (y < 0.5 && K[n - C] !== T_ADA) { e = 0.1 * ss(tAX - 0.06, tAX + 0.05, x); r += e; g += e * 0.64; b += e * 0.3; }
        if (k === T_RECV) { r += 0.02; g += 0.02; b += 0.024; if (K[n - 1] !== T_RECV) { r += 0.04; g += 0.05; b += 0.07; } }
        /* la falda del cappello e la spalla destra prendono un po' di lampada */
        e = 0.03 * ss(tAX, tAX + 0.1, x) * ss(0.75, 0.56, y) * (0.6 + 0.6 * noise(x * 70, y * 70)); r += e; g += e * 0.62; b += e * 0.3;
      }
      /* il filo della cornetta: scende, risale alla cassetta, e dondola */
      if (k !== T_ADA && k !== T_RECV && x > 0.2 && x < 0.37 && y > 0.56) {
        j = (x - 0.212) / (0.36 - 0.212); j = sat(j - sw * Math.sin(j * PI) * 5);
        yc = mix(0.592, 0.585, j) + Math.sin(j * PI) * (0.115 + sw * 0.6); w = 0.007 + 0.02 * Math.abs(Math.cos(j * PI));
        if (Math.abs(y - yc) < w && j > 0 && j < 1) { v = 0.07 + 0.35 * L + ((Math.floor(x * C * 2 + y * F.rows) % 2) ? 0.03 : 0); r = v * 1.4; g = v; b = v * 0.6; }
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* ---- l'aria: l'alone, il cono nel fumo della sala; davanti ad Ada quasi niente ---- */
      dx = (x - tLX) * A; dy = y - tLY; a = k >= T_ADA ? 0.12 : 1;
      e = lf * 0.0008 / (dx * dx + dy * dy + 0.0007) * a;
      if (dy > 0) { w = 0.03 + dy * 0.6; e += a * lf * 0.075 * Math.exp(-(dx * dx) / (w * w)) / (1 + dy * 4) * (0.5 + 1.0 * fbm(x * 4 - t * 0.05, y * 5 - t * 0.04)); }
      AR[n] += e; AG[n] += e * 0.68; AB[n] += e * 0.32;
    }
  }

  Film.add({ camera: camera(false), cameraGiorno: camera(true), caserma: caserma, casa: casa, kessel: kessel, m_telefono: telefono });
})();
