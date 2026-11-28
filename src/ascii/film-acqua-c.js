/* ==================================================================
   ACQUA CHETA, STILE «FILM»: la diga e quello che c'è dentro.
   Il coronamento (giorno e notte del collaudo), il cunicolo
   d'ispezione, la Direzione lavori, la baracca del geologo, e tre
   momenti: gli occhiali di Malan, la relazione, quota 715.
   Fatte come il golfo di Via Libera (film-vialibera-golfo.js): una
   mappa fissa (F.memo) dice che cosa c'è in ogni punto, un giro solo
   sulle celle dà a ogni cosa la sua luce, le luci nell'aria vanno nei
   buffer A. Le coordinate delle versioni a sagome (84 × 56) qui sono
   divise: x / 84, y / 56.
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
  /* una spezzata [[x, y], ...] con le x in ordine: la y in un punto */
  function lin(P, x) {
    var i;
    if (x <= P[0][0]) { return P[0][1]; }
    for (i = 1; i < P.length; i++) { if (x <= P[i][0]) { return mix(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); } }
    return P[P.length - 1][1];
  }
  /* distanza da una spezzata qualsiasi */
  function pdist(P, x, y) { var i, d = 9, e; for (i = 1; i < P.length; i++) { e = seg(x, y, P[i - 1][0], P[i - 1][1], P[i][0], P[i][1]); if (e < d) { d = e; } } return d; }
  /* un uomo in piedi: cappotto, testa, cappello (o berretto di lana). (cx, fy) sono i piedi, s l'altezza */
  function uomo(x, y, cx, fy, s, lana) {
    var lx = (x - cx) * A / s, ly = (y - fy) / s, ax = Math.abs(lx);
    if (ly > 0 || ly < -1) { return false; }
    if (ly > -0.3) { return Math.abs(ax - 0.062) < 0.05; }
    if (ly > -0.8) { return ax < mix(0.17, 0.14, (ly + 0.8) / 0.5) * (ly < -0.74 ? 0.7 + 0.3 * ss(-0.8, -0.74, ly) : 1); }
    if (lx * lx + (ly + 0.865) * (ly + 0.865) < 0.0056) { return true; }
    if (lana) { return ly < -0.88 && lx * lx / 0.0064 + (ly + 0.9) * (ly + 0.9) / 0.0049 < 1; }
    if (Math.abs(ly + 0.925) < 0.014 && ax < 0.135) { return true; }
    return ly < -0.925 && ax < 0.078;
  }
  /* un filo di fumo che sale da (ex, ey), piegato (lean), lungo len: quanto ce n'è nel punto */
  function fumo(x, y, t, ex, ey, lean, len) {
    var u = ey - y, cx, w;
    if (u <= 0 || u > len) { return 0; }
    cx = ex + lean * u + 0.014 * Math.sin(u * 38 - t * 1.4) * (u / len + 0.2);
    w = 0.004 + u * 0.09; cx = (x - cx) * A;
    if (Math.abs(cx) > w * 2.5) { return 0; }
    return Math.exp(-(cx * cx) / (w * w)) * (1 - u / len) * (0.35 + noise(x * 55, y * 45 + t * 1.1));
  }
  /* il cielo coperto di giorno, a banchi: più chiaro delle cose */
  function cielo(x, y, t, yh) {
    var c = fbm(x * 2.6 + t * 0.012, y * 5.5 / (yh * 2) - t * 0.004);
    return 0.1 + 0.25 * ss(0.25, 0.75, c) + 0.08 * Math.exp(-(y - yh * 0.8) * (y - yh * 0.8) / (yh * yh * 0.02)) * (0.4 + c);
  }
  function grana(x, y) { return (0.75 + 0.5 * noise(x * 70, y * 90)) * (0.85 + 0.3 * noise(x * 120, y * 6)); }
  /* la fiamma della lampada a carburo: una lingua sottile che esce da (fx, fy) verso dir (radianti, 0 = su), e trema */
  function fiamma(x, y, t, fx, fy, len, dir) {
    var dx = (x - fx) * A, dy = y - fy, s = Math.sin(dir), c = Math.cos(dir), al = dx * s - dy * c, ac = dx * c + dy * s, L, w;
    L = len * (0.8 + 0.35 * noise(t * 9, 3)); if (al < 0 || al > L) { return 0; }
    ac -= 0.002 * Math.sin(t * 23 + al * 300) * al / L;
    w = 0.0045 * Math.sqrt(al / L) * (1 - al / L) * 2.2 + 0.0008;
    return ac * ac < w * w ? (1 - 0.6 * al / L) : 0;
  }

  /* ==================================================================
     IL CORONAMENTO. Stessa inquadratura di digaMorto: il coronamento
     che fugge verso la roccia della spalla, i due parapetti, a sinistra
     il lago a un braccio, a destra il vuoto della gola. Di giorno il
     casello di Bepi con la porta aperta sulla stufa; la notte del
     collaudo i riflettori, i signori, l'automobile. st.portello: il
     portello di ferro in fondo è aperto.
     ================================================================== */
  var D_SKY = 0, D_MTN = 1, D_LAKE = 2, D_GORGE = 3, D_ROCK = 4, D_DOOR = 5, D_DECK = 6, D_CAP = 7, D_FACE = 8, D_SHO = 9, D_CAS = 10, D_ROOF = 11, D_CHIM = 12, D_WIN = 13,
    D_CDOOR = 14, D_ASTA = 15, D_BEPI = 16, D_POLE = 17, D_HEAD = 18, D_CAR = 19, D_GLASS = 20, D_LAMP = 21, D_MAN = 22, D_MOR = 23, D_EAVE = 24;
  var dYV = 0.357, dYW = 0.393;
  var DRIDGE = [[0, 0.25], [0.107, 0.143], [0.202, 0.214], [0.298, 0.107], [0.393, 0.268], [0.464, 0.352], [0.536, 0.352], [0.619, 0.214], [0.714, 0.125], [0.81, 0.214], [0.905, 0.089], [1, 0.179]];
  var DROCK = [[0.421, 0.364], [0.44, 0.243], [0.483, 0.196], [0.543, 0.221], [0.579, 0.364]];
  var DM = [[0.06, 0.35], [0.138, 0.268], [0.202, 0.329], [0.279, 0.239], [0.369, 0.346]];         /* la crepa a M, sulla Marcia */
  var ASX0 = 0.224, ASX1 = 0.24, ASY0 = 0.44, AS715 = 0.53;                                          /* l'asta idrometrica */
  var MEN = [[0.281, 0.811, 0.196], [0.357, 0.779, 0.186], [0.433, 0.821, 0.204]], MOR = [0.66, 0.836, 0.214];
  var L1X = 0.34, L1Y = 0.195, L1A = 0.146, L2X = 0.79, L2Y = 0.175, L2A = -0.257;                   /* i riflettori */
  function dRidge(x) { return lin(DRIDGE, x) + 0.008 * (noise(x * 24, 3) - 0.5); }
  function digaMap(night) {
    return function (x, y) {
      var u, xl, xr, xlo, xro, i, w;
      if (night) {
        for (i = 0; i < 3; i++) { if (uomo(x, y, MEN[i][0], MEN[i][1], MEN[i][2])) { return D_MAN; } }
        if (uomo(x, y, MOR[0], MOR[1], MOR[2])) { return D_MOR; }
        if (ell(x, y, 0.492, 0.603, 0.009, 0.011) || ell(x, y, 0.579, 0.603, 0.009, 0.011)) { return D_LAMP; }
        if (x > 0.471 && x < 0.6 && y > 0.565 && y < 0.65) { return D_CAR; }
        if (y >= 0.65 && y < 0.664 && ((x > 0.478 && x < 0.497) || (x > 0.574 && x < 0.593))) { return D_CAR; }
        if (y > 0.51 && y <= 0.565) { w = mix(0.03, 0.052, (y - 0.51) / 0.055); if (Math.abs(x - 0.535) < w) { return (Math.abs(x - 0.535) < w - 0.007 && y > 0.519 && Math.abs(x - 0.535) > 0.004) ? D_GLASS : D_CAR; } }
        if (ell(x, y, L1X, L1Y, 0.017, 0.013) || ell(x, y, L2X, L2Y, 0.017, 0.013)) { return D_HEAD; }
        if ((Math.abs(x - 0.343) < 0.0035 && y > L1Y && y < 0.545) || (Math.abs(x - 0.793) < 0.0035 && y > L2Y && y < 0.775)) { return D_POLE; }
      } else if (uomo(x, y, 0.155, 0.712, 0.17, true)) { return D_BEPI; }
      if (x > ASX0 && x < ASX1 && y > ASY0 && y < (night ? 0.56 : 0.66)) { return D_ASTA; }
      if (y >= dYV) {
        u = (y - dYV) / (1 - dYV); xl = mix(0.471, 0.143, u); xr = mix(0.529, 0.833, u); xlo = mix(0.448, 0.036, u); xro = mix(0.552, 0.952, u);
        if (x >= xl && x <= xr) { return D_DECK; }
        if (x >= xlo && x < xl) { return x < xlo + (xl - xlo) * 0.25 ? D_CAP : D_FACE; }
        if (x > xr && x <= xro) { return x > xro - (xro - xr) * 0.25 ? D_CAP : D_FACE; }
        if (x > xro) { return D_GORGE; }
        if (x > 0.05 && x < 0.2 && y < 0.714) {
          if (x > 0.12 && x < 0.19 && y > 0.47) { return D_CDOOR; }
          if (x > 0.07 && x < 0.105 && y > 0.42 && y < 0.48) { return D_WIN; }
          return D_CAS;
        }
        if (y > 0.7 && x < 0.215) { return D_SHO; }
        if (x > 0.165 && x < 0.185 && y < 0.33) { return D_CHIM; }
        return y > dYW ? D_LAKE : D_MTN;
      }
      if (x > 0.165 && x < 0.185 && y > 0.25) { return D_CHIM; }
      if (y > 0.246) { w = (y - 0.246) / 0.111 * 0.095; if (Math.abs(x - 0.125) < w) { return y > dYV - 0.012 ? D_EAVE : D_ROOF; } }
      if (x > 0.421 && x < 0.579 && y > lin(DROCK, x)) { return (x > 0.481 && x < 0.519 && y > 0.279) ? D_DOOR : D_ROCK; }
      if (y > dRidge(x)) { return D_MTN; }
      return D_SKY;
    };
  }
  /* le ombre dei signori sulla strada, lunghe verso di noi: i riflettori sono dietro di loro */
  function digaOmbre(x, y) {
    var i, f;
    for (i = 0; i < 4; i++) {
      f = i < 3 ? MEN[i] : MOR;
      if (y > f[1] - 0.004 && uomo(x - (y - f[1]) * 0.35, f[1] - (y - f[1]) * 2.2, f[0], f[1], f[2])) { return 1; }
    }
    return 0;
  }
  function diga(night) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo(night ? "digaNotte.mappa" : "diga.mappa", digaMap(night)), SH = night ? F.memo("digaNotte.ombre", digaOmbre) : null;
      var R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols, open = !!st.portello;
      var fire = 0.75 + 0.25 * noise(t * 2.2, 5), fl1 = 0.94 + 0.06 * noise(t * 5, 1), fl2 = 0.94 + 0.06 * noise(t * 4.3, 2), yw = night ? 0.56 : 0.66;
      var n, x, y, k, r, g, b, v, a, e, dx, dy, d, z, xw, s, u, xl, xr, wave, spark, pool, fog, along, across, w, sn, rr, sa1 = Math.sin(L1A), ca1 = Math.cos(L1A), sa2 = Math.sin(L2A), ca2 = Math.cos(L2A);
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; pool = 0;
        if (night) {
          /* le pozze di luce dei due riflettori sulla strada */
          dx = x - 0.43; dy = y - 0.79; pool = fl1 * Math.exp(-(dx * dx / 0.03 + dy * dy / 0.009));
          dx = x - 0.62; dy = y - 0.81; pool += fl2 * Math.exp(-(dx * dx / 0.03 + dy * dy / 0.009));
          dx = x - 0.4; dy = y - 0.62; pool += 0.12 * Math.exp(-(dx * dx / 0.06 + dy * dy / 0.03));
        }
        if (k === D_SKY) {
          if (night) {
            v = mix(0.006, 0.02, y / 0.36);
            if (h2(n, 3) > 0.986 && y < 0.3) { v += (0.2 + 0.2 * h2(n, 4)) * (0.65 + 0.35 * Math.sin(t * (2 + 3 * h2(n, 5)) + n)); }
            r = v * 0.6; g = v * 0.75; b = v * 1.1;
          } else {
            v = cielo(x, y, t, 0.36); v = mix(v, 0.3, Math.exp(-(dRidge(x) - y) * 18) * 0.45);
            r = v * 0.93; g = v * 0.98; b = v * 1.05;
          }
        } else if (k === D_MTN) {
          rr = dRidge(x); e = noise(x * 16, y * 26);
          if (night) {
            v = 0.008 + 0.01 * noise(x * 50, y * 40) * (1 - ss(0.45, 0.6, e)) + 0.02 * ss(0.012, 0, y - rr);
            if (x < 0.42 && pdist(DM, x, y) < 0.003) { v *= 0.3; }
            r = v * 0.65; g = v * 0.8; b = v * 1.15;
          } else {
            v = 0.2 + 0.08 * noise(x * 40, y * 30);
            v = mix(v, 0.05 + 0.03 * noise(x * 90, y * 60), ss(0.48, 0.58, e));                       /* il bosco sopra la neve */
            if (x < 0.42 && y > 0.25) {
              /* la Marcia: gli alberi piegati verso il lago, e la crepa a M */
              a = Math.floor(x * 160 + y * 70);
              if (h2(a, 5) > 0.62 && noise(x * 12, y * 18) > 0.42) { v = 0.045; }
              d = pdist(DM, x, y); if (d < 0.0035) { v = 0.025; } else if (d < 0.008) { v *= 0.8; }
            }
            v = mix(v, 0.26, 0.3 + 0.2 * ss(0.15, 0.36, y)) + 0.05 * ss(0.012, 0, y - rr);
            r = v * 0.93; g = v * 0.98; b = v * 1.06;
          }
        } else if (k === D_LAKE) {
          z = 1 / (y - dYW + 0.012); xw = (x - 0.3) * z;
          wave = noise(xw * 2.2 + t * 0.15, z * 1.1 + t * 0.4);
          spark = Math.pow(sat(noise(xw * 7 - t * 0.5, z * 3 - t * 1.2)), 4);
          a = ss(dYW, dYW + 0.06, y);                                                                    /* la riva di là si specchia scura */
          if (night) {
            v = (0.005 + 0.012 * wave) * (0.5 + 0.5 * a);
            w = 0.006 + (y - dYW) * 0.12; dx = x - L1X + 0.02 * (wave - 0.5);
            v += Math.exp(-(dx * dx) / (w * w)) * (0.1 + 1.6 * spark) * 0.5 * Math.exp(-(y - dYW) * 6);
            v += pool * 0.15 * (0.3 + spark * 3);
            r = v * 0.7; g = v * 0.82; b = v * 1.05;
          } else {
            v = mix(0.15, 0.06, ss(dYW, 0.7, y)) * (0.7 + 0.6 * wave) * (0.45 + 0.55 * a) + 0.18 * spark * a;
            r = v * 0.86; g = v * 0.95; b = v * 1.06;
          }
          /* l'asta, a specchio sotto l'acqua */
          dx = x - 0.004 * Math.sin(y * 300 + t * 3);
          if (y > yw && dx > ASX0 && dx < ASX1 && y < yw + (yw - ASY0) * 0.7) {
            a = Math.floor((yw - (y - yw) / 0.7 - ASY0) / 0.016) % 2 ? 0.35 : 0.6;
            r *= a; g *= a; b *= a;
            if (Math.floor((yw - (y - yw) / 0.7 - ASY0) / 0.016) % 2) { v = (night ? 0.03 : 0.1) * (0.5 + wave); r += v; g += v; b += v; }
          }
          /* il cerchio dell'acqua intorno all'asta */
          dx = (x - (ASX0 + ASX1) / 2) * A; dy = (y - yw) * 3.5; d = Math.sqrt(dx * dx + dy * dy); a = (t * 0.5) % 1;
          if (y > yw - 0.004 && Math.abs(d - 0.006 - a * 0.03) < 0.003) { v = (night ? 0.06 : 0.18) * (1 - a); r += v; g += v; b += v; }
        } else if (k === D_GORGE) {
          dy = y - 0.36;
          if (night) { v = 0.003 + 0.008 * noise(x * 6 + t * 0.03, y * 4 - t * 0.05) * Math.exp(-dy * 3); r = v * 0.6; g = v * 0.75; b = v * 1.1; }
          else {
            v = 0.006 + 0.17 * Math.exp(-dy * 6) * (0.55 + 0.6 * noise(x * 5 + t * 0.03, y * 3 - t * 0.06));
            v += 0.04 * Math.exp(-dy * 3) * ss(0.5, 0.8, noise(x * 9 - t * 0.02, y * 7 - t * 0.1));        /* la nebbia che sale dal fondo */
            r = v * 0.9; g = v * 0.96; b = v * 1.06;
          }
        } else if (k === D_ROCK) {
          v = (night ? 0.012 : 0.035) * grana(x, y);
          if (!night && noise(x * 30, y * 12) > 0.62) { v = 0.15 + 0.04 * noise(x * 60, y * 60); }        /* la neve sulle cenge */
          if (night) { v += 0.03 * Math.exp(-((x - 0.5) * (x - 0.5) + (y - 0.35) * (y - 0.35)) * 60); }
          r = v * 0.95; g = v * 0.97; b = v * 1.04;
        } else if (k === D_DOOR) {
          if (open) {
            v = 0.002;
            if (Math.abs(x - 0.49) < 0.0025 || Math.abs(x - 0.51) < 0.0025 || (x > 0.49 && x < 0.51 && ((y - 0.282) / 0.014) % 1 < 0.3)) { v = night ? 0.012 : 0.04; }
            if (x < 0.485 || x > 0.515 || y < 0.285) { v = night ? 0.018 : 0.07; }                         /* lo stipite */
          } else {
            v = (night ? 0.016 : 0.05) * (0.8 + 0.4 * noise(x * 80, y * 20));
            if ((((x - 0.481) / 0.0095) % 1 < 0.3) && (((y - 0.279) / 0.013) % 1 < 0.3)) { v *= 2.2; }    /* i chiodi */
            if (x > 0.509 && x < 0.514 && Math.abs(y - 0.32) < 0.006) { v = night ? 0.05 : 0.15; }        /* la maniglia */
          }
          r = v * 0.95; g = v * 0.95; b = v * 1.05;
        } else if (k === D_DECK || k === D_CAP || k === D_FACE) {
          u = (y - dYV) / (1 - dYV); xl = mix(0.471, 0.143, u); xr = mix(0.529, 0.833, u);
          z = 1 / (y - dYV + 0.015); xw = (x - 0.5) * z;
          if (k === D_DECK) {
            v = (night ? 0.11 : 0.05) * (0.75 + 0.5 * noise(xw * 10, z * 3));
            if (((z * 0.9) % 1) < 0.045) { v *= 0.6; }                                                    /* i giunti */
            s = Math.abs(x - 0.5) / ((xr - xl) / 2);
            sn = ss(0.62, 0.88, s + 0.18 * (noise(xw * 4, z * 1.5) - 0.5));                               /* la neve spalata ai lati */
            if (night) {
              v = v * 0.12 + sn * 0.03;
              v += pool * (0.09 + 0.12 * sn) * (0.6 + 0.6 * noise(xw * 6, z * 2));
              dx = x - 0.535; dy = y - 0.7; v += 0.08 * Math.exp(-(dx * dx / 0.008 + dy * dy / 0.0016)) * fire;   /* i fari */
              if (SH[n]) { v *= 0.22; }
              v *= 1 - 0.4 * ss(0.9, 1, s);
              r = v * 0.88; g = v * 0.95; b = v * 1.08;
              a = 0.06 * Math.exp(-(dx * dx / 0.008 + dy * dy / 0.0016)) * fire; r += a; g += a * 0.7; b += a * 0.35;
            } else {
              v = mix(v, 0.16 * (0.85 + 0.3 * noise(xw * 20, z * 6)), sn);
              v += 0.025 * ss(0.5, 0, s) * noise(xw * 3, z * 0.8 - t * 0.02);                             /* il bagnato rimanda il cielo */
              v *= 1 - 0.3 * ss(0.88, 1, s);
              /* le orme di Bepi, dal casello in mezzo alla strada */
              a = z * 1.6; e = Math.floor(a);
              if (sn > 0.3 && x < 0.5 && ell((a - e), (x - mix(xl, 0.5, 0.18 + 0.04 * (e % 2))) * z * 6, 0.5, 0, 0.25, 0.35)) { v *= 0.6; }
              r = v * 0.94; g = v * 0.98; b = v * 1.05;
            }
          } else if (k === D_CAP) {
            v = night ? 0.012 + pool * 0.12 : 0.19 * (0.85 + 0.3 * noise(xw * 20, z * 4));
            r = v * 0.92; g = v * 0.97; b = v * 1.08;
          } else {
            v = (night ? 0.006 + pool * 0.05 : 0.035) * (0.8 + 0.4 * noise(xw * 30, y * 60));
            if (((z * 0.9) % 1) < 0.05) { v *= 0.7; }
            r = v * 0.93; g = v * 0.97; b = v * 1.06;
          }
        } else if (k === D_SHO) {
          v = night ? 0.012 : 0.17 * (0.8 + 0.4 * noise(x * 30, y * 40));
          if (!night && ell(((y - 0.7) * 40) % 1, x - 0.157 - 0.01 * (Math.floor((y - 0.7) * 40) % 2 ? 1 : -1), 0.5, 0, 0.3, 0.008)) { v *= 0.55; }
          r = v * 0.92; g = v * 0.97; b = v * 1.08;
        } else if (k === D_CAS) {
          v = (night ? 0.007 : 0.04) * grana(x, y) * (0.85 + 0.3 * noise(x * 8, y * 30));
          r = v * 0.98; g = v * 0.97; b = v;
          if (!night) { dx = (x - 0.157) * A; dy = y - 0.62; a = 0.12 * fire * Math.exp(-(dx * dx + dy * dy) * 900); r += a; g += a * 0.6; b += a * 0.25; }
        } else if (k === D_ROOF) {
          v = (night ? 0.016 : 0.4) * (0.8 + 0.4 * noise(x * 40, y * 50)); if (Math.abs(Math.abs(x - 0.125) - (y - 0.246) / 0.111 * 0.095) < 0.006) { v *= 0.15; } r = v * 0.92; g = v * 0.97; b = v * 1.08;
        } else if (k === D_EAVE) {
          v = night ? 0.004 : 0.035; r = g = b = v;
          if (!night && h2(Math.floor(x * 300), 2) > 0.55 && y > dYV - 0.003) { v = 0.25; r = g = v; b = v * 1.1; }   /* i ghiaccioli */
        } else if (k === D_CHIM) {
          v = night ? 0.006 : 0.07 * grana(x, y); r = v; g = v * 0.92; b = v * 0.88;
        } else if (k === D_WIN) {
          v = night ? 0.004 : 0.03 + 0.06 * noise(x * 40, y * 10);
          r = v * 0.9; g = v; b = v * 1.1;
          if (!night) { a = 0.05 * fire; r += a; g += a * 0.6; b += a * 0.25; }
          if (Math.abs(x - 0.0875) < 0.002 || Math.abs(y - 0.45) < 0.003) { r = g = b = night ? 0.004 : 0.02; }
        } else if (k === D_CDOOR) {
          if (night) { v = 0.006 * (0.7 + 0.6 * noise(x * 90, y * 8)); r = v; g = v * 0.9; b = v * 0.85; }
          else {
            /* la stufa accesa, in fondo: la luce viene dal basso */
            v = fire * (0.1 + 0.42 * ss(0.5, 0.7, y) * (0.8 + 0.4 * noise(x * 30, y * 20 - t))) * (0.8 + 0.2 * Math.sin(t * 7 + x * 50));
            r = v; g = v * 0.58; b = v * 0.22;
          }
        } else if (k === D_ASTA) {
          a = Math.floor((y - ASY0) / 0.016) % 2;
          if (night) { e = 0.03 + 0.2 * pool; v = a ? 0.008 : e; r = v * 0.95; g = v; b = v * 1.06; }
          else { v = a ? 0.03 : 0.45 * (0.9 + 0.2 * noise(x * 40, y * 80)); r = v * 0.97; g = v; b = v * 1.03; }
          if (Math.abs(y - AS715) < 0.006) { v = night ? 0.4 : 0.55; r = v; g = v * 0.14; b = v * 0.09; }       /* il segno del massimo */
        } else if (k === D_BEPI) {
          v = 0.01; r = v * 0.9; g = v; b = v * 1.15;
          a = (K[n - 1] === D_CDOOR || K[n + 1] === D_CDOOR) && K[n - C] === D_BEPI ? 0.06 * fire : 0;
          r += a; g += a * 0.58; b += a * 0.22;
          if (K[n - C] !== D_BEPI && K[n - C] !== D_CDOOR) { r += 0.02; g += 0.024; b += 0.03; }
        } else if (k === D_MAN) {
          v = 0.004;
          a = (K[n - C] !== D_MAN ? 0.09 : 0) + (K[n - 1] !== D_MAN || K[n + 1] !== D_MAN ? 0.04 : 0);
          r = v + a * 0.85; g = v + a * 0.92; b = v + a * 1.05;
        } else if (k === D_MOR) {
          /* il cappotto chiaro: prende la luce dei riflettori */
          v = 0.13 + pool * 0.2 + 0.05 * ss(MOR[0] - 0.02, MOR[0] + 0.03, x);
          if (y < MOR[1] - MOR[2] * 0.8) { v *= 0.3; }
          if (y > MOR[1] - MOR[2] * 0.3) { v = 0.01; }
          if (K[n - C] !== D_MOR || K[n + 1] !== D_MOR) { v += 0.07; }
          r = v * 0.98; g = v * 0.95; b = v * 0.9;
        } else if (k === D_CAR) {
          v = 0.006; if (K[n - C] !== D_CAR) { v += 0.08; } if (Math.abs(y - 0.645) < 0.004 && x > 0.471 && x < 0.6) { v += 0.1; }
          r = v * 0.9; g = v * 0.95; b = v * 1.1;
        } else if (k === D_GLASS) {
          v = 0.01 + 0.07 * ss(0.5, 0.8, noise(x * 30 - t * 0.1, y * 20)); r = v * 0.85; g = v * 0.95; b = v * 1.15;
        } else if (k === D_LAMP) {
          v = 2.6 * fire; r = v; g = v * 0.86; b = v * 0.6;
        } else if (k === D_HEAD) {
          v = 4.5 * (k === D_HEAD && x < 0.5 ? fl1 : fl2); r = v * 0.92; g = v * 0.97; b = v;
        } else if (k === D_POLE) {
          v = 0.02 + (K[n - 1] !== D_POLE ? 0.06 : 0); r = v; g = v; b = v * 1.08;
        }
        R[n] = r; G[n] = g; B[n] = b;
        /* ---- l'aria ---- */
        if (night) {
          fog = 0.5 + 0.9 * fbm(x * 4 - t * 0.025, y * 5 + t * 0.01);
          v = 0;
          dx = (x - L1X) * A; dy = y - L1Y; along = dx * sa1 + dy * ca1;
          if (along > 0) { across = dx * ca1 - dy * sa1; w = 0.012 + along * 0.32; v += fl1 * 0.075 * Math.exp(-(across * across) / (w * w)) / (1 + along * 3.5); }
          d = dx * dx + dy * dy; v += 0.00035 / (d + 0.0005) * fl1;
          dx = (x - L2X) * A; dy = y - L2Y; along = dx * sa2 + dy * ca2;
          if (along > 0) { across = dx * ca2 - dy * sa2; w = 0.012 + along * 0.32; v += fl2 * 0.075 * Math.exp(-(across * across) / (w * w)) / (1 + along * 3.5); }
          d = dx * dx + dy * dy; v += 0.00035 / (d + 0.0005) * fl2;
          v *= fog;
          a = (k === D_MAN || k === D_MOR || k === D_CAR || k === D_GLASS) ? 0.35 : 1;
          AR[n] += v * 0.86 * a; AG[n] += v * 0.93 * a; AB[n] += v * a;
          /* i fari dell'automobile, e il fumo dello scappamento */
          dx = (x - 0.492) * A; dy = y - 0.603; e = 0.00005 / (dx * dx + dy * dy + 0.0001);
          dx = (x - 0.579) * A; e += 0.00005 / (dx * dx + dy * dy + 0.0001);
          e += 0.03 * Math.exp(-(dy * dy) / 0.00006) * Math.exp(-Math.abs(x - 0.535) * 9);
          e *= fire; AR[n] += e; AG[n] += e * 0.82; AB[n] += e * 0.55;
          v = fumo(x, y, t, 0.605, 0.648, 0.45, 0.12) * 0.07 * (0.4 + pool); if (v) { AR[n] += v * 0.9; AG[n] += v * 0.95; AB[n] += v; }
          /* un filo di rosso intorno al segno */
          dx = (x - 0.232) * A; dy = y - AS715; e = 0.000012 / (dx * dx + dy * dy + 0.00005); AR[n] += e; AG[n] += e * 0.15; AB[n] += e * 0.1;
        } else {
          v = fumo(x, y, t, 0.175, 0.25, 0.3, 0.22) * 0.07; if (v) { AR[n] += v * 0.95; AG[n] += v * 0.97; AB[n] += v; }
          dx = (x - 0.155) * A; dy = y - 0.68; e = 0.00012 / (dx * dx + dy * dy + 0.0016) * fire; if (e > 0.003 && k !== D_BEPI) { AR[n] += e; AG[n] += e * 0.6; AB[n] += e * 0.25; }
        }
      }
    };
  }

  /* ==================================================================
     IL CUNICOLO D'ISPEZIONE. Una galleria dentro la montagna, vista
     come un vero tunnel: per ogni punto si cerca dove il raggio tocca
     il pavimento, le pareti o la volta, e lì si calcola la luce della
     lampada a carburo posata a terra (un cerchio bianco che trema e
     cade col quadrato della distanza). Le crepe con le spie di vetro
     spezzate, il pendolo che oscilla piano, la cassetta in fondo, le
     gocce che cadono nelle pozze. st.tubo: dietro la cassetta il tubo
     portadisegni.
     ================================================================== */
  var cCX = 0.5, cCY = 0.45, cS = 0.5;
  var cLX = -0.42, cLY = 0.8, cLZ = 1.15;                         /* la lampada, nel mondo */
  var CRK = [[-1, 0.2, 1.3, 0], [1, 0.05, 1.1, 2]];               /* le due crepe: parete, quota, frequenza, fase */
  var SPIE = [[-1, 2.3], [-1, 3.9], [-1, 5.6], [1, 2.8], [1, 4.7]];
  var DRP = [[-0.5, 2.4, 0.5], [0.15, 4.1, 0.37], [0.55, 2.1, 0.62], [-0.2, 3.0, 0.44]];
  function crackY(w, z) { var c = CRK[w < 0 ? 0 : 1]; return c[1] + 0.35 * Math.sin(z * c[2] + c[3]) + 0.25 * (noise(z * 2.2, c[3] + 5) - 0.5); }
  /* dove tocca il raggio della cella (u, v): q[0] = superficie (0 pavimento, 1 parete, 2 volta), q[1..3] = il punto */
  function hit(u, v, q) {
    var au = Math.abs(u), z, a;
    if (v > au) { z = 1 / v; q[0] = 0; }
    else if (au > 0.0001 && v / au >= -0.3) { z = 1 / au; q[0] = 1; }
    else { a = u * u + v * v; z = (-0.6 * v + Math.sqrt(0.36 * v * v + 3.64 * a)) / (2 * a); q[0] = 2; }
    if (z > 40) { z = 40; }
    q[1] = u * z; q[2] = v * z; q[3] = z;
  }
  /* la luce della lampada in un punto, con la sua normale */
  function lampAt(px, py, pz, nx, ny, nz, fl, wob) {
    var lx = px - cLX, ly = py - cLY, lz = pz - cLZ, d2 = lx * lx + ly * ly + lz * lz, d = Math.sqrt(d2), c, spot, lam;
    c = (lx * (0.1 + wob) + ly * -0.11 + lz) / (d * 1.011);
    spot = 0.22 + 0.78 * ss(0.8, 0.93 + 0.01 * fl, c);
    lam = -(lx * nx + ly * ny + lz * nz) / d; if (lam < 0) { lam = 0; }
    return fl * spot * (0.25 + 0.75 * lam) * 2.6 / (1 + d2 * 0.45);
  }
  function surfLight(q, fl, wob) {
    var s = q[0], px = q[1], py = q[2], pz = q[3], l;
    if (s === 0) { return lampAt(px, py, pz, 0, -1, 0, fl, wob); }
    if (s === 1) { return lampAt(px, py, pz, px > 0 ? -1 : 1, 0, 0, fl, wob); }
    l = Math.sqrt(px * px + (py + 0.3) * (py + 0.3)) || 1;
    return lampAt(px, py, pz, -px / l, -(py + 0.3) / l, 0, fl, wob);
  }
  var CU_ROCK = 0, CU_LAMP = 1, CU_BOX = 2, CU_TUBE = 3, CU_SCALE = 4;
  function cuniMap(tubo) {
    return function (x, y) {
      var dx;
      if (x > 0.283 && x < 0.311 && y > 0.8 && y < 0.885) { return CU_LAMP; }
      if (y > 0.78 && y <= 0.8 && Math.abs(x - 0.297) < 0.006 + (y - 0.78) * 0.4) { return CU_LAMP; }
      /* la cassetta del pendolo: X .05..6, Y .55..1, z 3.3 */
      if (x > cCX + cS * 0.05 / 2.6 / A && x < cCX + cS * 0.6 / 2.6 / A && y > cCY + cS * 0.5 / 2.6 && y < cCY + cS / 2.6) {
        return y < cCY + cS * 0.535 / 2.6 ? CU_SCALE : CU_BOX;
      }
      if (tubo) { dx = seg(x, y, cCX + cS * 0.66 / 2.75 / A, cCY + cS / 2.75, cCX + cS * 0.9 / 2.8 / A, cCY + cS * 0.15 / 2.8); if (dx < 0.009) { return CU_TUBE; } }
      return CU_ROCK;
    };
  }
  function cunicolo(F, t, st) {
    st = st || {};
    var tubo = !!st.tubo, K = F.memo(tubo ? "cunicolo.mappaTubo" : "cunicolo.mappa", cuniMap(tubo)), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB;
    var fl = 0.82 + 0.12 * noise(t * 3.1, 7) + 0.06 * Math.sin(t * 7.3), wob = 0.012 * (noise(t * 2.3, 2) - 0.5);
    var q = [0, 0, 0, 0], m = [0, 0, 0, 0], pr = 0, n, x, y, k, u, v, I, s, px, py, pz, a, tex, c, r, g, b, e, d, i, wet, puddle, dz, dxw, ph, dy, sx, sy;
    /* il pendolo: l'aggancio in volta, il peso che oscilla piano */
    var sw = 0.1 * Math.sin(t * 0.9), ax = 0.32, ay = -1.25, az = 2.6, bx = ax + sw, by = 0.34, bz = 2.6;
    var asx = cCX + cS * ax / az / A, asy = cCY + cS * ay / az, bsx = cCX + cS * bx / bz / A, bsy = cCY + cS * by / bz, bI = lampAt(bx, by, bz, -0.6, 0, -0.8, fl, wob);
    var dsx = [], dsy = [], dph = [];
    for (i = 0; i < DRP.length; i++) {
      ph = (t * DRP[i][2] + h2(i, 9)) % 1; dph[i] = ph;
      e = -0.3 - Math.sqrt(Math.max(0, 1 - DRP[i][0] * DRP[i][0])); a = mix(e, 1, ph / 0.85 * (ph / 0.85));
      dsx[i] = cCX + cS * DRP[i][0] / DRP[i][1] / A; dsy[i] = ph < 0.85 ? cCY + cS * a / DRP[i][1] : -1;
    }
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      if (k === CU_ROCK) {
        u = (x - cCX) * A / cS; v = (y - cCY) / cS;
        hit(u, v, q); s = q[0]; px = q[1]; py = q[2]; pz = q[3];
        I = surfLight(q, fl, wob);
        /* la grana del calcestruzzo, e le centine ogni metro e mezzo */
        a = s === 0 ? px * 3 : (s === 1 ? py * 3 : Math.atan2(px, -(py + 0.3)) * 3);
        tex = (0.6 + 0.55 * noise(pz * 1.4, a * 1.3 + 5)) * (0.8 + 0.4 * noise(pz * 6, a * 5));
        /* gli spigoli tra pavimento e pareti e l'imposta della volta: più scuri */
        tex *= s === 0 ? 0.55 + 0.45 * ss(0.98, 0.8, Math.abs(px)) : (s === 1 ? (0.5 + 0.5 * ss(0.98, 0.8, py)) * (0.85 + 0.15 * ss(-0.3, -0.1, py)) : 1.1);
        e = ((pz - 0.6) / 1.2) % 1;
        if (e < 0.09) { tex *= 1.7; } else if (e < 0.16) { tex *= 0.2; }
        c = 0.24 * tex;
        wet = noise(pz * 6 + 3, a * 3);
        if (s === 1) {
          /* la crepa, e le spie di vetro messe a cavallo: spezzate */
          d = Math.abs(py - crackY(px, pz));
          if (d < 0.018 + 0.01 * noise(pz * 9, 1)) { c *= 0.15; wet = 1; }
          else if (d < 0.05) { c *= 0.75; }
          for (i = 0; i < SPIE.length; i++) {
            if (SPIE[i][0] * px > 0 && Math.abs(pz - SPIE[i][1]) < 0.16 && Math.abs(py - crackY(px, SPIE[i][1])) < 0.045) {
              c = Math.abs(pz - SPIE[i][1] + 0.01) < 0.018 ? 0.01 : 0.5;                               /* il vetro, rotto in due */
              if (c > 0.1 && Math.abs(py - crackY(px, SPIE[i][1]) - 0.025 * (pz > SPIE[i][1] ? 1 : -1)) < 0.012) { c = 1.4; }
            }
          }
        }
        puddle = 0;
        if (s === 0) {
          /* le pozze: l'acqua ferma rimanda il cerchio di luce della volta */
          puddle = ss(0.52, 0.6, noise(px * 2.2 + 7, pz * 0.9));
          if (puddle > 0) {
            e = 0;
            for (i = 0; i < DRP.length; i++) {
              if (dph[i] > 0.85) { dxw = px - DRP[i][0]; dz = (pz - DRP[i][1]) * 0.8; d = Math.sqrt(dxw * dxw + dz * dz); a = (dph[i] - 0.85) / 0.15; if (Math.abs(d - a * 0.35) < 0.03) { e += 0.012 * (1 - a); } }
            }
            hit(u + e * 3 + 0.004 * Math.sin(pz * 30 + t * 2), -v - e * 4, m);
            pr = surfLight(m, fl, wob) * 0.55 * puddle;
            c *= 1 - 0.7 * puddle;
          }
        }
        r = c * I; g = c * I * 0.94; b = c * I * 0.82;
        /* l'umido che luccica: punti che si accendono e si spengono col tremare della fiamma */
        e = Math.pow(sat(noise(pz * 9 + 1, a * 5 + 2) * (0.6 + 0.6 * wet)), 10) * (0.5 + 0.7 * noise(pz * 12, t * 2 + a)) * 0.6 * ss(0.2, 0.6, I);
        r += e * I; g += e * I * 0.96; b += e * I * 0.9;
        if (puddle > 0) { r += pr; g += pr * 0.95; b += pr * 0.85; b += 0.004 * puddle; }
        /* un niente di freddo, dall'imbocco alle spalle */
        e = 0.004 / (1 + pz * 0.3); r += e * 0.6; g += e * 0.75; b += e;
      } else if (k === CU_LAMP) {
        /* la lampada vista da dietro: ottone scuro, il bordo in luce */
        c = 0.03 + (K[n - 1] !== CU_LAMP ? 0.06 : 0) + 0.1 * ss(0.81, 0.8, y);
        if (Math.abs(y - 0.84) < 0.004) { c += 0.08; }
        r = c * fl; g = c * 0.8 * fl; b = c * 0.5 * fl;
      } else if (k === CU_BOX || k === CU_SCALE) {
        I = lampAt(0.3, 0.75, 2.6, 0, 0, -1, fl, wob);
        c = k === CU_SCALE ? 0.5 * (((x - 0.5) * 300) % 1 < 0.35 ? 0.2 : 1) : 0.05 * (0.7 + 0.6 * noise(x * 90, y * 30)) + (K[n - 1] !== k || K[n + 1] !== k ? 0.12 : 0);
        r = c * I; g = c * I * 0.92; b = c * I * 0.8;
      } else if (k === CU_TUBE) {
        I = lampAt(0.76, 0.6, 2.75, -1, 0, -0.4, fl, wob);
        c = (K[n - 1] !== k ? 0.5 : 0.25) * (0.8 + 0.4 * noise(x * 60, y * 60)); r = c * I; g = c * I * 0.7; b = c * I * 0.42;
      }
      /* il filo del pendolo e il peso */
      d = seg(x, y, asx, asy, bsx, bsy);
      if (d < 0.004) { e = (0.05 + 0.35 * bI) * ss(0.0035, 0.0008, d); r += e; g += e * 0.95; b += e * 0.85; }
      dx2(x, y);
      R[n] = r; G[n] = g; B[n] = b;
    }
    function dx2(x, y) {
      var ex = (x - bsx) * A, ey = y - bsy - 0.008, w;
      w = ex * ex / 0.00016 + ey * ey / 0.00028;
      if (w < 1) { e = (0.4 + 0.8 * ss(0.3, 0, ex / 0.013 + 0.5)) * bI + 0.02; r = e; g = e * 0.85; b = e * 0.62; }
      /* le gocce che cadono: si accendono quando passano nella luce */
      for (i = 0; i < DRP.length; i++) {
        if (dsy[i] < 0) { continue; }
        sx = (x - dsx[i]) * A; sy = y - dsy[i];
        if (sx * sx < 0.0000025 && sy > -0.006 && sy < 0.0025) { e = 0.15 + 1.2 * lampAt(DRP[i][0], (dsy[i] - cCY) / cS * DRP[i][1], DRP[i][1], 0, 0, -1, fl, wob); r += e; g += e * 0.97; b += e * 0.92; }
      }
    }
    /* l'aria: l'alone della fiamma, e un velo d'umido nel cerchio di luce */
    F.glow(0.305, 0.79, [1, 0.88, 0.66], 0.9 * fl, 0.0007);
    F.glow(0.56, 0.42, [1, 0.94, 0.8], 0.12 * fl, 0.02);
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n];
      a = fiamma(x, y, t, 0.297, 0.79, 0.022, 0.25);
      if (a) { AR[n] += 2.4 * a * fl; AG[n] += 2.2 * a * fl; AB[n] += 1.8 * a * fl; }
      dy = y - 0.6; e = Math.pow(noise(x * 30 + t * 0.1, y * 20 - t * 0.15), 6) * 0.05 * Math.exp(-((x - 0.55) * (x - 0.55) + dy * dy) * 6) * fl;
      AR[n] += e; AG[n] += e * 0.95; AB[n] += e * 0.88;
    }
  }

  /* ==================================================================
     LA DIREZIONE LAVORI. Pareti chiare, zoccolo di legno, parquet a
     spina lucido; la finestra grande sul lago e sulla diga; sotto, il
     termosifone che fa tremare l'aria. In primo piano il plastico
     sotto la campana di vetro, a destra la scrivania col fascicolo e la
     lampada accesa. Morandin in piedi, cappotto chiaro e sciarpa
     bianca, la sigaretta. st.noMorandin: la stanza vuota.
     ================================================================== */
  var R_WALL = 0, R_WAIN = 1, R_FLOOR = 2, R_WIN = 3, R_FRAME = 4, R_SILL = 5, R_RAD = 6, R_PHOTO = 7, R_PFRAME = 8, R_CLOCK = 9, R_TABLE = 10, R_DOME = 11, R_MODEL = 12, R_DAM = 13,
    R_GESSO = 14, R_DESK = 15, R_DESKTOP = 16, R_SHADE = 17, R_BULB = 18, R_STEM = 19, R_FILE = 20, R_COAT = 21, R_FACE = 22, R_HAIR = 23, R_SCARF = 24, R_TROU = 25, R_SHOE = 26, R_HAND = 27;
  var MCX = 0.607, MFY = 0.935, MS = 0.53;
  /* Morandin: 0 niente, poi le parti */
  function morandin(x, y) {
    var lx = (x - MCX) * A / MS, ly = (y - MFY) / MS, ax = Math.abs(lx), w;
    if (ly > 0 || ly < -1) { return 0; }
    if (ell(lx, ly, 0.235, -0.47, 0.04, 0.03)) { return R_HAND; }
    if (ly > -0.035) { return Math.abs(ax - 0.07) < 0.06 ? R_SHOE : 0; }
    if (ly > -0.25) { return Math.abs(ax - 0.065) < 0.05 ? R_TROU : 0; }
    if (ly > -0.79) {
      w = mix(0.2, 0.165, (ly + 0.25) / -0.55); if (ly < -0.73) { w *= 0.72 + 0.28 * ss(-0.79, -0.73, ly); }
      if (lx > 0 && ly > -0.56 && ly < -0.44 && lx < 0.24 && lx > w - 0.03) { return R_COAT; }        /* il braccio piegato verso la sigaretta */
      if (ax < w) {
        if (ly < -0.6 && ax < 0.05 - (ly + 0.79) * 0.08) { return R_SCARF; }
        if (ly < -0.42 && ly > -0.62 && Math.abs(lx + 0.02) < 0.022) { return R_SCARF; }
        return R_COAT;
      }
      return 0;
    }
    if (ly > -0.82 && ax < 0.045) { return R_SCARF; }
    if (lx * lx / 0.0049 + (ly + 0.88) * (ly + 0.88) / 0.0065 < 1) { return ly < -0.925 ? R_HAIR : R_FACE; }
    return 0;
  }
  var DOME_X0 = 0.064, DOME_X1 = 0.388, DOME_Y0 = 0.63, DOME_Y1 = 0.818;
  function direzioneMap(vuoto) {
    return function (x, y) {
      var m, a, b;
      if (!vuoto) { m = morandin(x, y); if (m) { return m; } }
      /* il plastico sotto la campana */
      if (x > 0.036 && x < 0.417 && y > 0.818 && y < 0.86) { return R_TABLE; }
      if ((Math.abs(x - 0.07) < 0.008 || Math.abs(x - 0.383) < 0.008) && y >= 0.86) { return R_TABLE; }
      if (x > DOME_X0 && x < DOME_X1 && y > DOME_Y0 && y <= 0.818) {
        a = Math.max(0, DOME_X0 + 0.02 - x, x - DOME_X1 + 0.02) * A; b = Math.max(0, DOME_Y0 + 0.02 - y);
        if (a * a + b * b > 0.0004) { return R_WALL; }
        if (y > lin([[0.071, 0.686], [0.119, 0.707], [0.167, 0.768], [0.19, 0.814]], x) && x < 0.2) { return R_MODEL; }
        if (y > lin([[0.267, 0.814], [0.286, 0.761], [0.326, 0.704], [0.381, 0.675]], x) && x > 0.26) { return R_MODEL; }
        if (y > 0.743 && y < 0.814 && x > 0.179 + (y - 0.743) * 0.15 && x < 0.279 - (y - 0.743) * 0.17) { return R_DAM; }
        if (y > 0.712 && y <= 0.743 && x > 0.12 && x < 0.33) { return R_GESSO; }
        if (y > 0.806) { return R_MODEL; }
        return R_DOME;
      }
      /* la scrivania, la lampada, il fascicolo */
      if (x > 0.885 && x < 0.99 && y > 0.502 && y < 0.56) { b = (y - 0.502) / 0.058; if (Math.abs(x - 0.94) < 0.025 + b * 0.022) { return R_SHADE; } }
      if (Math.abs(x - 0.94) < 0.03 && y >= 0.56 && y < 0.567) { return R_BULB; }
      if (Math.abs(x - 0.94) < 0.004 && y >= 0.567 && y < 0.65) { return R_STEM; }
      if (Math.abs(x - 0.94) < 0.025 && y >= 0.646 && y < 0.66) { return R_STEM; }
      if (y > 0.622 && y < 0.66 && x > 0.75 + (0.66 - y) * 0.4 && x < 0.876 + (0.66 - y) * 0.3) { return R_FILE; }
      if (x > 0.667 && y > 0.66 && y < 0.68) { return R_DESKTOP; }
      if (x > 0.68 && y >= 0.68 && y < 0.893) { return R_DESK; }
      /* la finestra */
      if (x > 0.036 && x < 0.476 && y > 0.457 && y < 0.478) { return R_SILL; }
      if (x > 0.045 && x < 0.467 && y > 0.072 && y <= 0.457) {
        if (x < 0.055 || x > 0.457 || y < 0.082 || y > 0.447 || Math.abs(x - 0.186) < 0.005 || Math.abs(x - 0.326) < 0.005 || Math.abs(y - 0.18) < 0.004) { return R_FRAME; }
        return R_WIN;
      }
      if (x > 0.1 && x < 0.4 && y > 0.5 && y < 0.68) { return R_RAD; }
      if (x > 0.738 && x < 0.952 && y > 0.09 && y < 0.286) { return (x < 0.752 || x > 0.938 || y < 0.108 || y > 0.268) ? R_PFRAME : R_PHOTO; }
      if (ell(x, y, 0.571, 0.16, 0.043 / A, 0.043)) { return R_CLOCK; }
      if (y > 0.714) { return R_FLOOR; }
      if (y > 0.536) { return R_WAIN; }
      return R_WALL;
    };
  }
  /* che cosa si vede dalla finestra: cielo, i due fianchi della valle, la diga bianca, il lago */
  function vista(x, y, t) {
    var v, a, yl = lin([[0.055, 0.15], [0.12, 0.2], [0.18, 0.29], [0.215, 0.34]], x), yr = lin([[0.3, 0.34], [0.33, 0.29], [0.39, 0.2], [0.457, 0.12]], x);
    if (y > 0.35) {
      v = 0.3 + 0.12 * noise(x * 40 + t * 0.3, (y - 0.35) * 200 + t * 0.1) * ss(0.35, 0.45, y);
      if (Math.abs(x - 0.258) < 0.05 && y < 0.4) { v += 0.12 * ss(0.4, 0.35, y); }
      return v;
    }
    if (x < 0.215 && y > yl) { a = noise(x * 60, y * 50); return a > 0.55 ? 0.07 : 0.2 + 0.06 * a; }
    if (x > 0.3 && y > yr) { a = noise(x * 60, y * 50); return a > 0.55 ? 0.07 : 0.2 + 0.06 * a; }
    if (y > 0.27 && x > 0.2 && x < 0.32) { return y < 0.278 ? 0.65 : 0.5 + 0.08 * noise(x * 50, y * 9); }          /* la diga, bianca */
    return 0.3 + 0.18 * ss(0.3, 0.75, fbm(x * 6 + t * 0.02, y * 10));
  }
  function direzione(F, t, st) {
    st = st || {};
    var vuoto = !!st.noMorandin, K = F.memo(vuoto ? "direzione.vuota" : "direzione.mappa", direzioneMap(vuoto)), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var lamp = 0.9 + 0.1 * noise(t * 1.4, 8), ember = 0.5 + 0.5 * Math.sin(t * 0.7), ex = MCX + 0.255 * MS / A, ey = MFY - 0.47 * MS, ca = t * 0.05, cm = t * 0.6;
    var n, x, y, k, r, g, b, v, a, e, dx, dy, d, wl, lr, lg, lb, z, xw, u, w, ly;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* la luce della finestra (grigia, da sinistra) e quella della lampada (calda, da destra) */
      dx = (x - 0.256) * A; dy = (y - 0.3) * 0.8; wl = 0.75 / (1 + (dx * dx + dy * dy) * 7);
      dx = (x - 0.94) * A; dy = y - 0.575; d = dx * dx + dy * dy; e = lamp * (dy > -0.01 ? 0.55 : 0.12) / (1 + d * 40);
      lr = wl * 0.86 + e; lg = wl * 0.93 + e * 0.64; lb = wl * 1.05 + e * 0.3;
      if (k === R_WIN) {
        v = vista(x, y, t) * 0.6; r = v * 0.9; g = v * 0.96; b = v * 1.05;
      } else if (k === R_FRAME || k === R_SILL) {
        v = (k === R_SILL ? 0.5 : 0.28) * (0.85 + 0.3 * noise(x * 90, y * 40)); if (k === R_SILL && y > 0.468) { v *= 0.4; }
        r = v * lr; g = v * lg; b = v * lb;
      } else if (k === R_WALL || k === R_WAIN) {
        v = k === R_WALL ? 0.2 * (0.85 + 0.25 * noise(x * 9, y * 6)) : 0.11 * (0.8 + 0.4 * noise(x * 4, y * 80));
        if (k === R_WAIN && ((x - 0.036) * 9.33 % 1) < 0.04) { v *= 0.5; }
        if (k === R_WAIN && y < 0.545) { v *= 1.5; }
        /* sopra il termosifone l'aria trema */
        if (k === R_WALL && x > 0.1 && x < 0.4 && y > 0.48) { v *= 0.92 + 0.16 * noise(x * 40, y * 30 - t * 1.6); }
        /* l'ombra di Morandin sulla parete, a destra (la finestra è a sinistra) */
        if (!vuoto && k === R_WALL && x > 0.66 && x < 0.73 && y > 0.4) { v *= 0.7 + 0.3 * ss(0.66, 0.73, x); }
        r = v * lr; g = v * lg * 0.97; b = v * lb * 0.92;
      } else if (k === R_RAD) {
        v = 0.3 * (((x - 0.1) / 0.018) % 1 < 0.55 ? 1 : 0.35) * (0.7 + 0.3 * ss(0.68, 0.5, y));
        r = v * lr; g = v * lg; b = v * lb * 0.95;
      } else if (k === R_PFRAME) {
        v = 0.06 * (0.8 + 0.4 * noise(x * 60, y * 60)) + (K[n - C] !== k ? 0.05 : 0); r = v * lr; g = v * lg * 0.9; b = v * lb * 0.75;
      } else if (k === R_PHOTO) {
        v = 0.2 * (0.7 + 0.3 * noise(x * 30, y * 30));
        for (a = 0; a < 6; a++) { if (uomo(x, y, 0.775 + a * 0.028, 0.25, 0.09)) { v = 0.03; } }
        if (y < 0.15) { v *= 1.2; }
        r = v * lr; g = v * lg * 0.95; b = v * lb * 0.85;
      } else if (k === R_CLOCK) {
        dx = (x - 0.571) * A; dy = y - 0.16; d = Math.sqrt(dx * dx + dy * dy);
        v = d > 0.036 ? 0.08 : 0.45;
        if (d < 0.036 && d > 0.03 && (((Math.atan2(dy, dx) / (PI / 6)) % 1) + 1) % 1 < 0.2) { v = 0.05; }
        u = dx * Math.sin(ca) - dy * Math.cos(ca); w = dx * Math.cos(ca) + dy * Math.sin(ca);
        if (u > 0 && u < 0.026 && Math.abs(w) < 0.002) { v = 0.03; }
        u = dx * Math.sin(cm) - dy * Math.cos(cm); w = dx * Math.cos(cm) + dy * Math.sin(cm);
        if (u > 0 && u < 0.032 && Math.abs(w) < 0.0012) { v = 0.04; }
        r = v * lr; g = v * lg; b = v * lb;
      } else if (k === R_FLOOR) {
        /* il parquet a spina, lucido */
        z = 1 / (y - 0.714 + 0.06); xw = (x - 0.5) * z;
        u = xw * 2.6; a = Math.floor(u); e = (Math.floor(u) % 2 ? (u - a) + z * 0.9 : (u - a) - z * 0.9) * 2.4;
        v = 0.12 * (0.6 + 0.5 * h2(Math.floor(e), a + 50)) * (0.75 + 0.5 * noise(xw * 30, z * 8));
        if ((e - Math.floor(e)) < 0.08 || (u - a) < 0.04) { v *= 0.4; }
        /* la luce della finestra stesa sul pavimento */
        w = mix(0.095, 0.167, (y - 0.732) / 0.25); u = mix(0.476, 0.619, (y - 0.732) / 0.25);
        e = ss(w - 0.02, w + 0.02, x) * ss(u + 0.02, u - 0.02, x) * 0.5;
        r = v * (lr + e * 0.85); g = v * (lg + e * 0.93); b = v * (lb + e * 1.05);
        /* i riflessi: la finestra e la lampada, allungati sul lucido */
        if (x > 0.05 && x < 0.47) {
          a = 0.45 * ss(0.05, 0.08, x) * ss(0.47, 0.44, x) * (Math.abs(x - 0.186) < 0.006 || Math.abs(x - 0.326) < 0.006 ? 0.2 : 1);
          a *= Math.exp(-(y - 0.72) * 6) * (0.4 + 0.6 * noise(x * 8, y * 120 + 3)) * 0.35;
          r += a * 0.9; g += a * 0.96; b += a * 1.05;
        }
        dx = (x - 0.94) * 12; a = 0.5 * lamp * Math.exp(-dx * dx) * ss(0.893, 0.92, y) * (0.4 + 0.6 * noise(x * 10, y * 90)); r += a; g += a * 0.66; b += a * 0.32;
        /* le ombre sotto le cose */
        if (!vuoto) { dx = (x - MCX + 0.02) * A; dy = (y - MFY) * 4; v = 1 - 0.65 * Math.exp(-(dx * dx + dy * dy) / 0.004); r *= v; g *= v; b *= v; }
        if (x > 0.67 && y < 0.95) { a = 0.4 + 0.6 * ss(0.893, 0.95, y); r *= a; g *= a; b *= a; }
        if (x > 0.03 && x < 0.42 && y < 0.92) { a = 0.55 + 0.45 * ss(0.86, 0.92, y); r *= a; g *= a; b *= a; }
      } else if (k === R_TABLE) {
        v = (y < 0.826 ? 0.3 : 0.09) * (0.8 + 0.4 * noise(x * 40, y * 200)); r = v * lr; g = v * lg * 0.85; b = v * lb * 0.65;
      } else if (k === R_DOME || k === R_MODEL || k === R_DAM || k === R_GESSO) {
        /* dentro la campana: il plastico, di gesso e cartone */
        v = k === R_DOME ? 0.06 * (0.8 + 0.4 * noise(x * 20, y * 10)) : (k === R_MODEL ? 0.17 * (0.7 + 0.6 * noise(x * 120, y * 120)) : (k === R_DAM ? 0.55 : 0.3 + 0.05 * noise(x * 40, y * 200)));
        if (k === R_MODEL && noise(x * 70, y * 70) > 0.6) { v *= 0.4; }
        r = v * lr; g = v * lg; b = v * lb * (k === R_GESSO ? 1.15 : 1);
        /* il vetro: la finestra ci si specchia, e un riflesso lungo che scorre piano */
        a = 0;
        u = (x - DOME_X0) / (DOME_X1 - DOME_X0); w = (y - DOME_Y0) / (DOME_Y1 - DOME_Y0);
        if (u > 0.06 && u < 0.3 && w > 0.08 && w < 0.6) { a += 0.07 * (0.6 + 0.4 * noise(x * 30 + t * 0.2, y * 10)); }
        e = u + w * 0.35 - 0.2 - 0.6 * ((t * 0.04) % 1.6); a += 0.4 * Math.exp(-e * e / 0.0007) * ss(0.95, 0.6, w);
        e = u + w * 0.35 - 0.92; a += 0.25 * Math.exp(-e * e / 0.0004) * ss(0.9, 0.3, w);
        if (x < DOME_X0 + 0.006 || x > DOME_X1 - 0.006 || y < DOME_Y0 + 0.006) { a += 0.18; }
        r += a * 0.9; g += a * 0.95; b += a;
      } else if (k === R_DESK || k === R_DESKTOP) {
        v = k === R_DESKTOP ? 0.3 * (0.85 + 0.3 * noise(x * 50, y * 300)) : 0.07 * (0.7 + 0.6 * noise(x * 6, y * 120));
        if (k === R_DESK && (Math.abs(y - 0.72) < 0.003 || Math.abs(x - 0.84) < 0.003 || (Math.abs(y - 0.79) < 0.005 && Math.abs(x - 0.76) < 0.02) || (Math.abs(y - 0.79) < 0.005 && Math.abs(x - 0.92) < 0.02))) { v = k === R_DESK && Math.abs(y - 0.79) < 0.005 ? 0.4 : 0.02; }
        r = v * lr; g = v * lg * 0.8; b = v * lb * 0.6;
      } else if (k === R_FILE) {
        v = 0.5 * (0.9 + 0.2 * noise(x * 80, y * 80)); if (((y - 0.622) * 230) % 1 < 0.18 && x > 0.77) { v *= 0.7; }
        r = v * lr; g = v * lg * 0.95; b = v * lb * 0.85;
      } else if (k === R_SHADE) {
        v = 0.04 + (y > 0.552 ? 0.6 * lamp : 0) + (K[n - 1] !== R_SHADE ? 0.05 : 0); r = v * 1.0; g = v * 0.85; b = v * 0.6;
      } else if (k === R_BULB) {
        v = 3.2 * lamp; r = v; g = v * 0.8; b = v * 0.5;
      } else if (k === R_STEM) {
        v = 0.08 + 0.25 * ss(0.62, 0.58, y); r = v; g = v * 0.8; b = v * 0.55;
      } else if (k >= R_COAT) {
        /* Morandin: la finestra lo prende da sinistra, la lampada gli fa un filo caldo a destra */
        ly = (y - MFY) / MS; a = sat(0.5 - (x - MCX) * A / MS * 2.2);
        if (k === R_COAT) { v = 0.42 * (0.8 + 0.4 * noise(x * 90, y * 30)); if (Math.abs((x - MCX) * A / MS + 0.01) < 0.006 && ly > -0.6) { v *= 0.5; } }
        else if (k === R_SCARF) { v = 1.0; }
        else if (k === R_FACE) { v = 0.4; a = sat(a + 0.2); }
        else if (k === R_HAND) { v = 0.45; }
        else if (k === R_HAIR) { v = 0.03; }
        else { v = 0.03; }
        e = v * (0.25 + 0.95 * a);
        r = e * 0.88 * wl * 1.4; g = e * 0.93 * wl * 1.4; b = e * 1.0 * wl * 1.4;
        if (x > MCX && (K[n + 1] < R_COAT)) { a = 0.12 * lamp; r += a; g += a * 0.66; b += a * 0.3; }
        if (x < MCX && (K[n - 1] < R_COAT)) { a = 0.1; r += a * 0.9; g += a * 0.95; b += a; }
        if (k === R_FACE && Math.abs(y - (MFY - 0.885 * MS)) < 0.004 && Math.abs(Math.abs(x - MCX) - 0.012) < 0.004) { r *= 0.3; g *= 0.3; b *= 0.3; }
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* l'aria: il fumo della sigaretta, la brace, il caldo della lampada */
      if (!vuoto) {
        v = fumo(x, y, t * 0.8, ex + 0.004, ey - 0.006, -0.08, 0.2) * 0.05; if (v) { a = 0.5 + wl; AR[n] += v * a * 0.9; AG[n] += v * a * 0.92; AB[n] += v * a; }
        dx = (x - ex) * A; dy = y - ey; d = dx * dx + dy * dy;
        if (d < 0.001) { v = 0.000004 * (0.6 + 1.4 * ember) / (d + 0.000006); AR[n] += v; AG[n] += v * 0.3; AB[n] += v * 0.12; }
      }
      dx = (x - 0.94) * A; dy = y - 0.565; v = 0.00045 * lamp / (dx * dx + dy * dy + 0.0012); if (v > 0.003) { AR[n] += v; AG[n] += v * 0.7; AB[n] += v * 0.4; }
      if (dy > 0 && dy < 0.12) { a = Math.exp(-(dx * dx) / ((0.02 + dy * 0.5) * (0.02 + dy * 0.5))) * 0.06 * lamp; AR[n] += a; AG[n] += a * 0.7; AB[n] += a * 0.4; }
    }
  }

  /* ==================================================================
     LA BARACCA DEL GEOLOGO. Pareti di abete, una finestra sola da cui
     entra una lama di luce con la polvere dentro. La lavagna con le due
     colonne, le carte appese, la stufetta fredda, il tavolo: la custodia
     degli occhiali, il cassetto forzato, il sismografo col tamburo che
     gira e il pennino che trema (ogni tanto un dente).
     ================================================================== */
  var B_WALL = 0, B_FLOOR = 1, B_WIN = 2, B_WFRAME = 3, B_BOARD = 4, B_BFRAME = 5, B_PAPER = 6, B_CAL = 7, B_STOVE = 8, B_PIPE = 9, B_TOP = 10, B_APRON = 11, B_LEG = 12, B_DRAWER = 13,
    B_DIN = 14, B_CASE = 15, B_BASE = 16, B_DRUM = 17, B_POST = 18, B_WEIGHT = 19, B_PIN = 20;
  var BDRUM_X0 = 0.43, BDRUM_X1 = 0.667, BDRUM_Y0 = 0.478, BDRUM_Y1 = 0.612, BPY = 0.546, BPX = 0.662;
  function baraccaMap(x, y) {
    /* il cassetto forzato, tirato fuori di traverso */
    if (y > lin([[0.16, 0.698], [0.381, 0.714]], x) && y < lin([[0.16, 0.804], [0.381, 0.829]], x) && x > 0.16 + (y - 0.7) * -0.05 && x < 0.381) {
      return (x > 0.18 && x < 0.365 && y > lin([[0.16, 0.712], [0.381, 0.727]], x) + 0.004 && y < lin([[0.16, 0.792], [0.381, 0.818]], x)) ? B_DIN : B_DRAWER;
    }
    if (x > 0.143 && x < 0.262 && y > 0.62 && y < 0.656) { return B_CASE; }
    /* il sismografo */
    if (x > BDRUM_X0 && x < BDRUM_X1 && y > BDRUM_Y0 && y < BDRUM_Y1) { return B_DRUM; }
    if ((Math.abs(x - 0.42) < 0.006 || Math.abs(x - 0.678) < 0.006) && y > 0.5 && y < 0.636) { return B_POST; }
    if (Math.abs(x - 0.762) < 0.005 && y > 0.42 && y < 0.636) { return B_POST; }
    if (x > 0.744 && x < 0.78 && y > 0.38 && y < 0.42) { return B_WEIGHT; }
    if (x > 0.393 && x < 0.79 && y > 0.636 && y < 0.656) { return B_BASE; }
    /* il tavolo */
    if (x > 0.07 && x < 0.83 && y > 0.656 && y < 0.678) { return B_TOP; }
    if (x > 0.09 && x < 0.81 && y >= 0.678 && y < 0.78) { return B_APRON; }
    if ((Math.abs(x - 0.116) < 0.01 || Math.abs(x - 0.79) < 0.01) && y >= 0.78) { return B_LEG; }
    /* la stufetta fredda e il suo tubo */
    if (x > 0.905 && x < 0.995 && y > 0.446 && y < 0.8) { return B_STOVE; }
    if ((Math.abs(x - 0.915) < 0.005 || Math.abs(x - 0.985) < 0.005) && y >= 0.8 && y < 0.86) { return B_STOVE; }
    if (x > 0.94 && x < 0.962 && y < 0.446) { return B_PIPE; }
    /* la finestra */
    if (x > 0.718 && x < 0.888 && y > 0.08 && y < 0.35) {
      if (x < 0.726 || x > 0.88 || y < 0.089 || y > 0.34 || Math.abs(x - 0.803) < 0.004 || Math.abs(y - 0.214) < 0.004) { return B_WFRAME; }
      return B_WIN;
    }
    if (x > 0.705 && x < 0.905 && y >= 0.35 && y < 0.362) { return B_WFRAME; }
    /* la lavagna */
    if (x > 0.03 && x < 0.326 && y > 0.064 && y < 0.436) { return (x < 0.04 || x > 0.316 || y < 0.074 || y > 0.426) ? B_BFRAME : B_BOARD; }
    if (x > 0.03 && x < 0.326 && y >= 0.436 && y < 0.448) { return B_BFRAME; }
    /* le carte del versante, appese; il calendario */
    if (ell(x, y, 0.383, 0.1, 0.006, 0.008) || ell(x, y, 0.547, 0.1, 0.006, 0.008) || ell(x, y, 0.637, 0.115, 0.005, 0.007)) { return B_PIN; }
    if (x > 0.37 + (y - 0.09) * 0.02 && x < 0.56 && y > 0.09 && y < 0.375 - (x - 0.37) * 0.06) { return B_PAPER; }
    if (x > 0.595 && x < 0.68 && y > 0.107 && y < 0.268) { return B_CAL; }
    return y > 0.714 ? B_FLOOR : B_WALL;
  }
  /* dentro la lama di luce? (dalla finestra, verso il basso a sinistra) */
  function lama(x, y) {
    var s0 = Math.max(y - 0.34, (0.726 - x) / 0.62, 0), s1 = Math.min(y - 0.089, (0.88 - x) / 0.62);
    if (s1 <= s0) { return 0; }
    return sat((s1 - s0) * 12) * ss(0.95, 0.4, y);
  }
  /* il gesso sulla lavagna: due colonne di numeri, resi come segni */
  function gesso(x, y) {
    var r, c, cx, cy, i, nd, dx, dy;
    if (Math.abs(y - 0.143) < 0.004 && x > 0.05 && x < 0.305) { return 0.8; }
    if (Math.abs(x - 0.179) < 0.003 && y > 0.09 && y < 0.41) { return 0.7; }
    if (y < 0.12 && y > 0.095) { c = x < 0.179 ? 0 : 1; for (i = 0; i < (c ? 2 : 5); i++) { cx = (c ? 0.22 : 0.06) + i * 0.017; if (Math.abs(x - cx) < 0.006) { return 0.6; } } }
    for (r = 0; r < 4; r++) {
      cy = 0.19 + r * 0.06;
      if (Math.abs(y - cy) > 0.017) { continue; }
      for (c = 0; c < 2; c++) {
        nd = c ? (r < 1 ? 1 : 2) : 3;
        if (c && r === 3) { continue; }
        for (i = 0; i < nd; i++) {
          cx = (c ? 0.225 : 0.075) + i * 0.024; dx = (x - cx) * A; dy = (y - cy) * 0.55;
          if (Math.abs(Math.sqrt(dx * dx + dy * dy) - 0.007) < 0.0028) { return 0.75; }
        }
      }
    }
    return 0;
  }
  function baracca(F, t, st) {
    st = st || {};
    var K = F.memo("baracca.mappa", baraccaMap), LM = F.memo("baracca.lama", lama), GS = F.memo("baracca.gesso", gesso), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var ph = t % 6.5, sc = ph > 5.4 && ph < 6.1 ? Math.sin((ph - 5.4) * 27) * 0.03 * Math.sin((ph - 5.4) / 0.7 * PI) : 0, tr = (Math.sin(t * 23) * 0.3 + Math.sin(t * 37 + 1) * 0.2) * 0.006, off = t * 0.06;
    var sun = 0.85 + 0.15 * noise(t * 0.25, 4), pen = BPY - tr - sc;
    var n, x, y, k, r, g, b, v, a, e, dx, dy, d, wl, lm, z, i, q;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; lm = LM[n] * sun;
      /* la luce della stanza: viene tutta dalla finestra */
      dx = (x - 0.8) * A; dy = y - 0.22; wl = 0.06 + 0.55 / (1 + (dx * dx + dy * dy) * 5);
      if (k === B_WIN) {
        /* fuori: cielo grigio, il versante innevato, una striscia di lago */
        if (y < 0.18 - 0.05 * Math.sin(x * 30)) { v = 0.32 + 0.15 * fbm(x * 8 + t * 0.03, y * 10); }
        else if (y < 0.27) { v = 0.42 + 0.06 * noise(x * 60, y * 60); if (noise(x * 40, y * 20) > 0.62) { v = 0.12; } }
        else if (y < 0.3) { v = 0.2 + 0.1 * noise(x * 50 + t * 0.4, y * 200); }
        else { v = 0.45 + 0.05 * noise(x * 50, y * 50); }
        v *= sun; r = v * 0.95; g = v * 0.98; b = v * 1.04;
      } else if (k === B_WALL || k === B_FLOOR) {
        if (k === B_WALL) {
          /* le assi di abete, verticali, coi nodi */
          a = x * 16.8; e = a - Math.floor(a);
          v = 0.13 * (0.6 + 0.4 * h2(Math.floor(a), 3)) * (0.7 + 0.6 * noise(x * 30, y * 3 + Math.floor(a)));
          if (e < 0.06) { v *= 0.3; }
          if (noise(x * 60 + 3, y * 30) > 0.8) { v *= 0.5; }
        } else {
          z = 1 / (y - 0.714 + 0.05); a = z * 1.1; e = a - Math.floor(a);
          v = 0.12 * (0.6 + 0.4 * h2(Math.floor(a), 7)) * (0.7 + 0.5 * noise(x * 6, y * 150)); if (e < 0.07) { v *= 0.35; }
          /* l'ombra sotto il tavolo */
          if (x > 0.08 && x < 0.84) { v *= 0.35 + 0.65 * ss(0.84, 0.97, y); }
          if (x > 0.9) { v *= 0.4 + 0.6 * ss(0.8, 0.9, y); }
        }
        r = v * wl * 0.95; g = v * wl * 0.85; b = v * wl * 0.7;
        if (lm > 0 && k === B_FLOOR) { a = lm * v * 3.2 * (Math.abs(((x + (y - 0.214) * 0.62) - 0.803)) < 0.008 ? 0.3 : 1); r += a; g += a * 0.92; b += a * 0.78; }
      } else if (k === B_WFRAME) {
        v = 0.2 * (0.8 + 0.4 * noise(x * 90, y * 20)); r = v * wl; g = v * wl * 0.88; b = v * wl * 0.72;
      } else if (k === B_BOARD) {
        /* l'ardesia, con le sbavature del cancellino e i segni di gesso */
        v = 0.025 * (0.7 + 0.6 * noise(x * 25, y * 12)) + 0.02 * ss(0.5, 0.8, noise(x * 8 + 2, y * 30));
        a = GS[n]; if (a) { v = 0.38 * a * (0.7 + 0.5 * noise(x * 150, y * 150)); }
        r = v * wl * 1.1; g = v * wl * 1.15; b = v * wl * 1.2;
        /* l'ultima riga: un cerchio di gesso rosso */
        dx = (x - 0.245) * A; dy = (y - 0.37) * 0.8; d = Math.sqrt(dx * dx + dy * dy);
        if (Math.abs(d - 0.022) < 0.003) { v = 0.4 * (0.6 + 0.6 * noise(x * 150, y * 150)) * wl * 1.4; r = v; g = v * 0.2; b = v * 0.14; }
        if (Math.abs(d) < 0.008 && Math.abs(dx) < 0.003) { v = 0.4 * wl; r = v; g = v * 0.95; b = v * 0.9; }
      } else if (k === B_BFRAME) {
        v = 0.18 * (0.8 + 0.4 * noise(x * 100, y * 30)); if (y > 0.436) { v *= 1.4; } r = v * wl; g = v * wl * 0.85; b = v * wl * 0.65;
      } else if (k === B_PAPER) {
        /* le curve di livello, e la crepa segnata */
        v = 0.42 * (0.85 + 0.2 * noise(x * 40, y * 40));
        dx = (x - 0.465) * A * 1.1; dy = (y - 0.215); d = Math.sqrt(dx * dx + dy * dy * 1.2) * 40 + 0.6 * noise(x * 20, y * 20);
        if ((d % 1) < 0.14 && d < 5) { v *= 0.45; }
        if (pdist([[0.43, 0.32], [0.46, 0.29], [0.48, 0.315], [0.505, 0.285], [0.53, 0.325]], x, y) < 0.0035) { v = 0.04; }
        v *= 1 - 0.3 * ss(0.3, 0.375, y) * ss(0.45, 0.55, x);                                     /* l'angolo che si arriccia */
        r = v * wl; g = v * wl * 0.95; b = v * wl * 0.82;
      } else if (k === B_CAL) {
        v = 0.45 * (0.85 + 0.2 * noise(x * 40, y * 40)); if (y < 0.15) { v *= 0.35; }
        if (ell(x, y, 0.637, 0.2, 0.012, 0.028)) { v *= 0.2; }
        r = v * wl; g = v * wl * 0.95; b = v * wl * 0.85;
      } else if (k === B_PIN) {
        v = 0.35; r = v * wl; g = v * wl * 0.9; b = v * wl * 0.7;
      } else if (k === B_STOVE || k === B_PIPE) {
        /* ghisa nera, fredda: solo un filo di cielo sugli spigoli */
        v = 0.025 * (0.7 + 0.6 * noise(x * 50, y * 50));
        if (K[n - 1] !== k || K[n - C] !== k) { v += 0.22; }
        if (k === B_STOVE && x > 0.925 && x < 0.975 && y > 0.53 && y < 0.64) { v = 0.012 + (Math.abs(y - 0.585) < 0.004 ? 0.05 : 0); }
        if (k === B_STOVE && (Math.abs(y - 0.7) < 0.004 || Math.abs(y - 0.735) < 0.004)) { v = 0.08; }
        r = v * wl * 0.9; g = v * wl * 0.95; b = v * wl * 1.1;
      } else if (k === B_TOP || k === B_APRON || k === B_LEG) {
        v = (k === B_TOP ? 0.3 : 0.09) * (0.75 + 0.5 * noise(x * 10, y * 200));
        if (k === B_APRON && Math.abs(x - 0.18) < 0.06 && y < 0.7) { v *= 0.5; }
        r = v * wl * 0.98; g = v * wl * 0.82; b = v * wl * 0.62;
        if (lm > 0 && k === B_TOP) { a = lm * v * 3.4; r += a; g += a * 0.92; b += a * 0.78; }
      } else if (k === B_DRAWER || k === B_DIN) {
        v = k === B_DIN ? 0.015 : 0.14 * (0.75 + 0.5 * noise(x * 8, y * 160));
        /* la serratura scheggiata: legno chiaro, schegge */
        dx = (x - 0.274) * A; dy = y - 0.708;
        if (k === B_DRAWER && dx * dx + dy * dy < 0.0002) { v = 0.4 * (0.6 + 0.6 * noise(x * 200, y * 200)); }
        if (k === B_DIN && noise(x * 80, y * 80) > 0.68) { v = 0.08; }                            /* due carte rimaste, in fondo */
        r = v * wl; g = v * wl * 0.85; b = v * wl * 0.68;
      } else if (k === B_CASE) {
        v = 0.04 + (K[n - C] !== k ? 0.14 : 0) + 0.06 * ss(0.636, 0.625, y);
        if (Math.abs(x - 0.2) < 0.004 && Math.abs(y - 0.637) < 0.004) { v = 0.5; }
        r = v * wl * 0.9; g = v * wl * 0.8; b = v * wl * 0.7;
      } else if (k === B_BASE || k === B_POST || k === B_WEIGHT) {
        v = 0.05 + (K[n - 1] !== k || K[n - C] !== k ? 0.14 : 0); r = v * wl; g = v * wl * 0.95; b = v * wl * 0.9;
      } else if (k === B_DRUM) {
        /* il tamburo: un cilindro (più chiaro in alto), la carta a righe che scorre, il tracciato */
        q = (y - BDRUM_Y0) / (BDRUM_Y1 - BDRUM_Y0); a = Math.sin(q * PI);
        v = 0.34 * (0.35 + 0.65 * Math.pow(a, 0.6)) * (1 - 0.3 * q);
        if (((q * 9 + t * 0.35) % 1) < 0.07) { v *= 0.7; }
        if ((((x - BDRUM_X0) * 60 - off * 60) % 1 + 1) % 1 < 0.06) { v *= 0.8; }
        if (x < BDRUM_X0 + 0.006 || x > BDRUM_X1 - 0.006) { v *= 0.4; }
        if (x < BPX) {
          e = Math.floor((x - off) * 220); d = h2(e, 3) > 0.9 ? (h2(e, 5) - 0.3) * 0.05 : (h2(e, 7) - 0.5) * 0.006;
          if (Math.abs(y - (BPY - d * ss(BDRUM_X0, BDRUM_X0 + 0.03, x))) < 0.0045 + Math.abs(d) * 0.4 * (Math.abs(y - BPY) < Math.abs(d) ? 1 : 0)) { v = 0.03; }
          if (y > Math.min(BPY, BPY - d) && y < Math.max(BPY, BPY - d) && Math.abs(d) > 0.01) { v = 0.03; }
        }
        r = v * wl; g = v * wl * 0.96; b = v * wl * 0.88;
      }
      /* il braccio e il pennino */
      d = seg(x, y, 0.75, 0.43, BPX, pen);
      if (d < 0.0022) { v = 0.06 + 0.12 * wl; r = v; g = v * 0.95; b = v * 0.9; }
      dx = (x - BPX) * A; dy = y - pen;
      if (dx * dx + dy * dy < 0.00002) { v = sc ? 0.6 : 0.3; r = v; g = v * (sc ? 0.4 : 0.9); b = v * (sc ? 0.3 : 0.8); }
      R[n] = r; G[n] = g; B[n] = b;
      /* l'aria: la lama di luce con la polvere dentro */
      if (lm > 0) {
        a = lm * (0.06 + 0.035 * noise(x * 8 - t * 0.05, y * 6)) + lm * Math.pow(noise(x * 70 + t * 0.2, y * 70 - t * 0.3), 12) * 0.9;
        AR[n] += a; AG[n] += a * 0.93; AB[n] += a * 0.8;
      }
      dx = (x - 0.8) * A; dy = y - 0.215; a = 0.0015 * sun / (dx * dx + dy * dy + 0.006); if (a > 0.003) { AR[n] += a * 0.9; AG[n] += a * 0.95; AB[n] += a; }
    }
    /* il dente: quando la montagna si muove il pennino salta, e il braccio prende la luce */
    if (sc) { F.glow(BPX, pen, [1, 0.5, 0.35], Math.abs(sc) * 6, 0.0003); }
  }

  /* ==================================================================
     GLI OCCHIALI DI MALAN. Il tavolo del casello, da sopra. La lampada
     a carburo accesa a destra: la sua luce cade col quadrato della
     distanza, fa le ombre e passa nelle lenti, che la raccolgono in una
     macchia chiara sul legno. La mano di Bepi posa le chiavi.
     ================================================================== */
  var O_TAB = 0, O_LENS = 1, O_RIM = 2, O_TEMP = 3, O_CAP = 4, O_LAMP = 5, O_REFL = 6;
  var OL = [[0.286, 0.464], [0.476, 0.493]], ORX = 0.074 / A, ORY = 0.066, OFX = 0.683, OFY = 0.26;
  function occhialiMap(x, y) {
    var i, dx, dy, d;
    if (x > 0.774 && x < 0.857 && y > 0.17 && y < 0.34) { return O_LAMP; }
    if (x > 0.8 && x < 0.835 && y > 0.135 && y <= 0.17) { return O_LAMP; }
    if (y > 0.255 && y < 0.266 && x > 0.735 && x <= 0.774) { return O_LAMP; }
    if (ell(x, y, 0.726, 0.26, 0.016, 0.046)) { return O_REFL; }
    for (i = 0; i < 2; i++) {
      dx = (x - OL[i][0]) / ORX; dy = (y - OL[i][1]) / ORY; d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.9) { return O_LENS; }
      if (d < 1.04) { return O_RIM; }
    }
    if (seg(x, y, 0.356, 0.468, 0.406, 0.476) < 0.004) { return O_RIM; }
    if (seg(x, y, 0.214, 0.44, 0.162, 0.268) < 0.0035 || seg(x, y, 0.162, 0.268, 0.186, 0.246) < 0.0035) { return O_TEMP; }
    if (seg(x, y, 0.548, 0.468, 0.6, 0.304) < 0.0035 || seg(x, y, 0.6, 0.304, 0.576, 0.282) < 0.0035) { return O_TEMP; }
    if (ell(x, y, 0.198, 0.75, 0.13, 0.09)) { return O_CAP; }
    return O_TAB;
  }
  function occhiali(F, t) {
    var K = F.memo("m_occhiali.mappa", occhialiMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var fl = 0.8 + 0.14 * noise(t * 4.3, 7) + 0.06 * Math.sin(t * 11), kk = 0.5 + 0.5 * Math.sin(t * 0.55), hx = (61 + 3.4 * kk) / 84, hy = (41.4 + 0.5 * kk) / 56;
    var rgx = hx - 0.148, rgy = hy + 0.018, cc = [], i;
    for (i = 0; i < 2; i++) { cc[i] = [OL[i][0] + (OL[i][0] - OFX) * 0.13, OL[i][1] + (OL[i][1] - OFY) * 0.13]; }
    var n, x, y, k, r, g, b, v, a, e, dx, dy, d, I, sx, sy, sk, hand, hd, gx, gy, keys;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      dx = (x - OFX) * A; dy = y - OFY; d = dx * dx + dy * dy; I = fl * 1.3 / (1 + d * 6);
      /* la mano col braccio, e il mazzo di chiavi */
      hand = 0;
      if (x > hx - 0.12 && y > hy - 0.09 && y < hy + 0.2) {
        if (ell(x, y, hx - 0.035, hy + 0.005, 0.07, 0.058)) { hand = 1; }
        else if (seg(x, y, 1.08, hy + 0.09, hx + 0.02, hy + 0.01) < 0.065) { hand = 2; }
      }
      keys = 0;
      if (!hand) {
        dx = (x - rgx) * A; dy = (y - rgy) * 1.1; e = Math.sqrt(dx * dx + dy * dy);
        if (Math.abs(e - 0.03) < 0.004) { keys = 1; }
        else if (seg(x, y, rgx - 0.03, rgy + 0.015, hx - 0.26, hy + 0.1) < 0.006 || seg(x, y, rgx - 0.012, rgy + 0.03, hx - 0.21, hy + 0.15) < 0.006) { keys = 1; }
        else if (x > hx - 0.135 && x < hx - 0.095 && y > hy + 0.055 && y < hy + 0.085) { keys = 2; }
      }
      if (hand) {
        /* la mano grossa di Bepi: pelle, nocche, l'ombra fra le dita */
        v = hand === 2 ? 0.08 * (0.7 + 0.5 * noise(x * 40, y * 40)) : 0.95 * (0.75 + 0.4 * noise(x * 50, y * 50));
        if (hand === 1 && Math.abs(((y - hy + 0.05) * 70) % 1) < 0.12 && x < hx - 0.02) { v *= 0.45; }
        a = sat(0.5 + ((OFX - x) * 3 + (OFY - y) * 2) * 0.5);
        e = I * (0.5 + 0.7 * a);
        if (hand === 2 && (y < hy + 0.03 - (x - hx) * 0.08)) { v += 0.12; }
        r = v * e; g = v * e * 0.68; b = v * e * 0.5;
      } else if (keys) {
        v = keys === 2 ? 0.45 : 0.55 * (0.5 + 0.5 * noise(x * 200, y * 200));
        r = v * I; g = v * I * 0.9; b = v * I * (keys === 2 ? 0.72 : 0.8);
      } else if (k === O_TAB || k === O_LENS) {
        /* il legno: le assi, la venatura; dentro le lenti si vede ingrandito */
        gx = x; gy = y;
        if (k === O_LENS) { i = x < 0.38 ? 0 : 1; gx = OL[i][0] + (x - OL[i][0]) * 0.72; gy = OL[i][1] + (y - OL[i][1]) * 0.72; }
        v = 0.2 * (0.6 + 0.6 * noise(gx * 3 + 0.4 * noise(gx * 2, gy * 9), gy * 70)) * (0.85 + 0.3 * noise(gx * 30, gy * 4));
        if (Math.abs(((gy - 0.143) / 0.232) % 1) < 0.018) { v *= 0.25; }
        /* le ombre portate, lontano dalla lampada */
        sx = x + (OFX - x) * 0.06; sy = y + (OFY - y) * 0.06; sk = K[Math.floor(sat(sy) * 0.9999 * F.rows) * C + Math.floor(sat(sx) * 0.9999 * C)];
        if (k === O_TAB && (sk === O_RIM || sk === O_TEMP)) { v *= 0.35; }
        if (k === O_TAB && sk === O_CAP) { v *= 0.4; }
        if (k === O_TAB && (sk === O_LAMP)) { v *= 0.3; }
        sx = x + (OFX - x) * 0.14; sy = y + (OFY - y) * 0.14;
        if (k === O_TAB && sy > hy - 0.07 && (seg(sx, sy, 1.08, hy + 0.09, hx + 0.02, hy + 0.01) < 0.06 || ell(sx, sy, hx - 0.035, hy + 0.005, 0.07, 0.058))) { v *= 0.3; }
        r = v * I; g = v * I * 0.66; b = v * I * 0.4;
        /* la luce raccolta dalle lenti: una macchia chiara e tremante sul legno */
        if (k === O_TAB) {
          for (i = 0; i < 2; i++) {
            dx = (x - cc[i][0]) * A; dy = y - cc[i][1]; e = Math.exp(-(dx * dx + dy * dy) / (0.0002 * (0.9 + 0.2 * fl))) * 1.4 * I;
            r += e; g += e * 0.85; b += e * 0.55;
          }
        } else {
          /* il riflesso della fiamma sul vetro */
          i = x < 0.38 ? 0 : 1; dx = (x - OL[i][0] - 0.022) * A; dy = y - OL[i][1] + 0.02;
          e = Math.exp(-(dx * dx * 2 + dy * dy * 6) / 0.0006) * 2.2 * fl; r += e; g += e * 0.95; b += e * 0.85;
          e = 0.03 * ss(0.4, 0.9, Math.sqrt(((x - OL[i][0]) / ORX) * ((x - OL[i][0]) / ORX) + ((y - OL[i][1]) / ORY) * ((y - OL[i][1]) / ORY)));
          r += e * 0.8; g += e * 0.9; b += e;
        }
      } else if (k === O_RIM || k === O_TEMP) {
        v = 0.06; a = (K[n + 1] !== k || K[n - C] !== k) ? 0.7 : 0;
        r = (v + a) * I; g = (v + a) * I * 0.85; b = (v + a) * I * 0.6;
      } else if (k === O_CAP) {
        /* il berretto di lana: la maglia, la piega */
        dx = (x - 0.198) / 0.13; dy = (y - 0.75) / 0.09; d = Math.sqrt(dx * dx + dy * dy);
        v = 0.12 * (0.6 + 0.6 * Math.abs(Math.sin((x * 300) + Math.sin(y * 200)))) * (1 - 0.5 * ss(0.5, 1, d)) + (K[n - C] !== k ? 0.08 : 0);
        if (Math.abs(d - 0.55) < 0.05) { v *= 0.4; }
        r = v * I; g = v * I * 0.85; b = v * I * 0.75;
      } else if (k === O_LAMP) {
        v = 0.06 * (0.7 + 0.5 * noise(x * 60, y * 60)) + (K[n - 1] !== k ? 0.25 * fl : 0);
        if (Math.abs(y - 0.24) < 0.004 || Math.abs(y - 0.3) < 0.004) { v += 0.12 * fl; }
        r = v * 1.4; g = v * 1.05; b = v * 0.65;
      } else if (k === O_REFL) {
        dx = (x - 0.726) / 0.016; dy = (y - 0.26) / 0.046; d = dx * dx + dy * dy;
        v = (0.4 + 1.6 * (1 - d)) * fl; r = v; g = v * 0.9; b = v * 0.7;
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* l'aria: la fiamma, il suo alone */
      a = fiamma(x, y, t, OFX + 0.015, OFY, 0.03, -PI / 2);
      if (a) { AR[n] += 3 * a * fl; AG[n] += 2.8 * a * fl; AB[n] += 2.2 * a * fl; }
      dx = (x - OFX) * A; dy = y - OFY; a = 0.0009 * fl / (dx * dx + dy * dy + 0.0015); if (a > 0.003) { AR[n] += a; AG[n] += a * 0.82; AB[n] += a * 0.55; }
    }
  }

  /* ==================================================================
     LA RELAZIONE. Nel cunicolo, alla luce della lampada: il tubo
     stappato, i fogli srotolati con la curva che sale ripida (rossa),
     e sopra il filo del pendolo che oscilla: l'ombra del peso passa
     sulla carta. Gocce lungo la roccia.
     ================================================================== */
  var P0 = [0.2, 0.4], P1 = [0.77, 0.36], P3 = [0.23, 0.86];
  var RLX = 0.85, RLY = 0.68;                                     /* la fiamma */
  var Q_ROCK = 0, Q_PAPER = 1, Q_TUBE = 2, Q_TUBEIN = 3, Q_CAP = 4, Q_LAMP = 5;
  function puv(x, y) {
    var ax = P1[0] - P0[0], ay = P1[1] - P0[1], bx = P3[0] - P0[0], by = P3[1] - P0[1], px = x - P0[0], py = y - P0[1], det = ax * by - ay * bx;
    return [(px * by - py * bx) / det, (ax * py - ay * px) / det];
  }
  function relazioneMap(x, y) {
    var q, d;
    if (x > 0.87 && x < 0.935 && y > 0.6 && y < 0.8) { return Q_LAMP; }
    if (x > 0.89 && x < 0.915 && y > 0.56 && y <= 0.6) { return Q_LAMP; }
    if (ell(x, y, 0.865, 0.68, 0.01, 0.04)) { return Q_LAMP; }
    /* il tubo, di traverso in basso a sinistra, e il tappo più in là */
    d = seg(x, y, 0.0, 0.81, 0.235, 0.7);
    if (ell(x, y, 0.236, 0.698, 0.016, 0.05)) { return Q_TUBEIN; }
    if (d < 0.05) { return Q_TUBE; }
    if (ell(x, y, 0.12, 0.935, 0.035, 0.024)) { return Q_CAP; }
    q = puv(x, y);
    if (q[0] > 0 && q[0] < 1 && q[1] > 0 && q[1] < 1) { return Q_PAPER; }
    return Q_ROCK;
  }
  function curva(u) { var q = sat((u - 0.18) / 0.66); return 0.82 - 0.04 * q - 0.5 * q * q * q * q; }
  function relazione(F, t) {
    var K = F.memo("m_relazione.mappa", relazioneMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var fl = 0.82 + 0.12 * noise(t * 4.3, 3) + 0.06 * Math.sin(t * 9), sw = 0.045 * Math.sin(t * 1.25), wx = 0.56 + sw, wy = 0.3;
    var shx = wx + (wx - RLX) * 0.35, shy = wy + 0.17;                                         /* dove cade l'ombra del peso */
    var n, x, y, k, r, g, b, v, a, e, dx, dy, d, I, q, u, w, cu, i, ph, gy;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      dx = (x - RLX) * A; dy = y - RLY; d = dx * dx + dy * dy; I = fl * 1.3 / (1 + d * 9);
      if (k === Q_ROCK) {
        v = 0.09 * (0.4 + 1.0 * fbm(x * 6, y * 9));
        e = Math.pow(sat(noise(x * 40, y * 34)), 16) * (0.6 + 0.6 * noise(x * 90, t * 1.5 + y * 10)) * 0.45;
        if (pdist([[0.05, 0], [0.095, 0.18], [0.07, 0.32], [0.13, 0.48]], x, y) < 0.004 || pdist([[0.95, 0], [0.91, 0.16], [0.94, 0.3]], x, y) < 0.004) { v *= 0.2; e *= 2; }
        r = (v + e) * I; g = (v + e) * I * 0.92; b = (v + e) * I * 0.8;
        e = 0.004; r += e * 0.6; g += e * 0.75; b += e;
      } else if (k === Q_PAPER) {
        q = puv(x, y); u = q[0]; w = q[1];
        /* la carta: chiara, più calda verso la lampada, arricciata agli orli */
        v = 0.42 * (0.88 + 0.16 * noise(x * 60, y * 60)) * (1 - 0.35 * ss(0.85, 1, w) - 0.25 * ss(0.12, 0, w) - 0.2 * ss(0.05, 0, u));
        /* il titolo, le righe scritte, gli assi, le tacche */
        if (w > 0.05 && w < 0.1 && u > 0.12 && u < 0.42) { v *= 0.35; }
        if (w > 0.14 && w < 0.3 && u > 0.12 && u < 0.85 - (w > 0.26 ? 0.3 : 0)) { e = ((w - 0.14) / 0.04) % 1; if (e < 0.32 && noise(u * 40, w * 30) > 0.25) { v *= 0.55; } }
        if ((Math.abs(u - 0.18) < 0.004 && w > 0.36 && w < 0.86) || (Math.abs(w - 0.86) < 0.005 && u > 0.18 && u < 0.92)) { v *= 0.2; }
        if (Math.abs(w - 0.86) < 0.018 && u > 0.18 && ((u - 0.18) / 0.09) % 1 < 0.08) { v *= 0.3; }
        if (u > 0.18 && u < 0.92 && w > 0.38 && w < 0.86 && ((w - 0.38) / 0.06) % 1 < 0.03) { v *= 0.85; }
        cu = 0;
        if (u > 0.18 && u < 0.86) { gy = curva(u); e = Math.abs(w - gy) / (1 + 7 * Math.abs(curva(u + 0.01) - gy)); if (e < 0.008) { cu = 1; } }
        if (Math.abs(u - 0.84) < 0.003 && w > 0.3 && w < 0.86 && ((w * 60) % 1) < 0.5) { v *= 0.5; }            /* la linea tratteggiata: oggi */
        /* l'ombra del peso del pendolo, che va e viene sulla carta, e quella del filo */
        dx = (x - shx) * A; dy = (y - shy) * 1.4; a = 1 - 0.65 * Math.exp(-(dx * dx + dy * dy) / 0.0009);
        if (seg(x, y, shx, shy, 0.52 + (0.52 - RLX) * 0.35, 0.0) < 0.003) { a *= 0.6; }
        r = v * I * a; g = v * I * a * 0.9; b = v * I * a * 0.74;
        if (cu) { e = 0.55 * I * a; r = e; g = e * 0.16; b = e * 0.1; }
      } else if (k === Q_TUBE || k === Q_TUBEIN || k === Q_CAP) {
        if (k === Q_TUBEIN) { v = 0.015; }
        else { d = seg(x, y, 0.0, 0.81, 0.235, 0.7) / 0.05; v = (k === Q_CAP ? 0.12 : 0.2) * (0.25 + 0.75 * sat(1 - (d * d))) * (0.8 + 0.4 * noise(x * 80, y * 20)); if (k === Q_TUBE && y < 0.81 - x * 0.47 - 0.03) { v *= 1.4; } }
        if (k === Q_TUBE && Math.abs(seg(x, y, 0.0, 0.81, 0.235, 0.7) - 0.0) < 0.003) { v *= 1.3; }
        r = v * I; g = v * I * 0.72; b = v * I * 0.45;
      } else if (k === Q_LAMP) {
        v = 0.05 * (0.7 + 0.5 * noise(x * 60, y * 60)) + (K[n - 1] !== k ? 0.2 * fl : 0);
        if (ell(x, y, 0.865, 0.68, 0.01, 0.04)) { v = (0.6 + 1.2 * fl) * (1 - ((x - 0.865) / 0.01) * ((x - 0.865) / 0.01)); }
        r = v * 1.3; g = v; b = v * 0.62;
      }
      /* il filo del pendolo, e il peso */
      if (seg(x, y, 0.52, 0, wx, wy - 0.03) < 0.003) { e = 0.05 + 0.4 * I; r = e; g = e * 0.92; b = e * 0.8; }
      dx = (x - wx) * A; dy = y - wy; q = dx * dx / 0.00022 + dy * dy / 0.0011;
      if (q < 1 && dy > -0.032 + Math.abs(dx) * 0.2) { e = 0.02 + 0.35 * I * ss(-0.015, 0.012, dx) * (1 - q * 0.5); r = e; g = e * 0.85; b = e * 0.6; }
      R[n] = r; G[n] = g; B[n] = b;
      /* la fiamma, e il velo d'umido nella luce */
      a = fiamma(x, y, t, 0.858, RLY, 0.03, -PI / 2);
      if (a) { AR[n] += 3 * a * fl; AG[n] += 2.8 * a * fl; AB[n] += 2.2 * a * fl; }
      a = 0.0012 * fl / (d + 0.002); if (a > 0.003) { AR[n] += a; AG[n] += a * 0.85; AB[n] += a * 0.62; }
    }
    /* le gocce, lungo la roccia */
    for (i = 0; i < 2; i++) {
      ph = (t * 0.42 + i * 0.55) % 1; x = i ? 0.94 : 0.083; y = i ? 0.46 : 0.59;
      if (ph < 0.7) { q = ph / 0.7; F.glow(x, q * q * y, [0.9, 0.95, 1], 0.35, 0.00006); }
      else { q = (ph - 0.7) / 0.3; F.glow(x, y, [0.9, 0.95, 1], 0.3 * (1 - q), 0.0001 + q * 0.0008); }
    }
  }

  /* ==================================================================
     QUOTA 715. La notte del collaudo. In primo piano l'asta idrometrica
     con le tacche; l'acqua nera sale piano, una tacca ogni tre secondi,
     senza scatti; poi la scena sfuma nel buio e riparte con l'acqua
     bassa. Il riflettore sul coronamento illumina l'asta; in piccolo,
     Morandin di profilo guarda l'acqua.
     ================================================================== */
  var QX0 = 0.238, QX1 = 0.321, QRED = 0.25, QLX = 0.69, QLY = 0.16, QLA = -0.95, QDX = 0.643;
  var QRIDGE = [[0, 0.375], [0.107, 0.286], [0.226, 0.339], [0.369, 0.25], [0.512, 0.321], [0.643, 0.393]];
  var Z_SKY = 0, Z_MTN = 1, Z_DAM = 2, Z_CREST = 3, Z_RAIL = 4, Z_STAFF = 5, Z_MOR = 6, Z_POLE = 7, Z_HEAD = 8;
  function quotaMap(x, y) {
    if (x > QX0 && x < QX1) { return Z_STAFF; }
    if (uomo(x, y, 0.857, 0.345, 0.14)) { return Z_MOR; }
    if (ell(x, y, QLX, QLY, 0.022, 0.016)) { return Z_HEAD; }
    if (Math.abs(x - 0.714) < 0.003 && y > QLY && y < 0.345) { return Z_POLE; }
    if (x > QDX) {
      if (y > 0.345 && y < 0.36) { return Z_CREST; }
      if (y > 0.36) { return Z_DAM; }
      if ((y > 0.29 && y < 0.298) || (y > 0.29 && ((x - QDX) / 0.036) % 1 < 0.08)) { return Z_RAIL; }
    }
    if (x > QDX - 0.017 && x <= QDX && y > 0.34) { return Z_CREST; }
    if (y > lin(QRIDGE, x) && x < QDX) { return Z_MTN; }
    return Z_SKY;
  }
  function quota(F, t) {
    var K = F.memo("m_quota.mappa", quotaMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var P = 34, ph = ((t % P) + P) % P, wy = 0.66 - 0.34 * sat((ph - 1.5) / 30), fade = ss(0, 1.5, ph) * (1 - ss(P - 1.8, P, ph));
    var fl = 0.94 + 0.06 * noise(t * 4.6, 1), hot = 0.8 + 0.2 * Math.sin(t * 2.6), sa = Math.sin(QLA), ca = Math.cos(QLA);
    var n, x, y, k, r, g, b, v, a, e, dx, dy, d, along, across, w, cone, fog, z, xw, wave, spark, yy, m;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* il fascio del riflettore: quanto illumina il punto (sulle cose e nell'aria) */
      dx = (x - QLX) * A; dy = y - QLY; along = dx * sa + dy * ca; cone = 0;
      if (along > 0) { across = dx * ca - dy * sa; w = 0.02 + along * 0.33; cone = fl * Math.exp(-(across * across) / (w * w)) / (1 + along * 1.5); }
      if (y > wy && !(x > QDX && y < 0.36)) {
        /* l'acqua nera: increspata, col fascio che ci si spezza sopra, e l'asta a specchio */
        z = 1 / (y - wy + 0.03); xw = (x - 0.3) * z;
        wave = noise(xw * 2 + t * 0.2, z * 1.4 + t * 0.5); spark = Math.pow(sat(noise(xw * 6 - t * 0.4, z * 3 - t * 1.4)), 4);
        v = 0.005 + 0.01 * wave;
        dx = x - 0.29 + 0.02 * (wave - 0.5); w = 0.03 + (y - wy) * 0.15;
        v += Math.exp(-(dx * dx) / (w * w)) * (0.08 + 1.4 * spark) * 0.6 * Math.exp(-(y - wy) * 4);
        yy = wy - (y - wy) * 1.3; m = x - 0.006 * Math.sin(y * 260 + t * 2.6); e = -1;
        if (m > QX0 && m < QX1 && yy > 0) {
          /* l'asta riflessa, scura e tremolante */
          e = staff(m, yy); v += (e === 2 ? 0.18 : (e ? 0.012 : 0.06)) * (0.3 + 0.9 * wave) * Math.exp(-(y - wy) * 6);
        }
        dx = (x - (QX0 + QX1) / 2) * A; dy = (y - wy) * 4; d = Math.sqrt(dx * dx + dy * dy); a = (t * 0.6) % 1;
        if (Math.abs(d - 0.045 - a * 0.06) < 0.004) { v += 0.12 * (1 - a); }
        r = v * 0.75; g = v * 0.85; b = v * 1.05;
        if (e === 2 && m > QX0 && m < QX1) { r += 0.05 * hot * Math.exp(-(y - wy) * 6); }
      } else if (k === Z_STAFF) {
        e = staff(x, y);
        a = 0.1 + 1.1 * cone;
        if (e === 2) { v = 0.6 * hot; r = v * a * 1.6 + 0.08 * hot; g = v * a * 0.25; b = v * a * 0.16; }
        else { v = e ? 0.012 : 0.5 * (0.85 + 0.3 * noise(x * 60, y * 120)); r = v * a * 0.95; g = v * a; b = v * a * 1.05; }
        /* bagnata dove l'acqua è appena scesa? no: sale. Sotto la superficie è scura */
        if (y > wy - 0.01) { r *= 0.5; g *= 0.5; b *= 0.6; }
        if (x < QX0 + 0.004 || x > QX1 - 0.004) { r *= 0.5; g *= 0.5; b *= 0.5; }
      } else if (k === Z_SKY) {
        v = mix(0.004, 0.018, y / 0.4);
        if (h2(n, 13) > 0.985) { v += (0.15 + 0.2 * h2(n, 14)) * (0.6 + 0.4 * Math.sin(t * (2 + 3 * h2(n, 15)) + n)); }
        r = v * 0.6; g = v * 0.75; b = v * 1.12;
      } else if (k === Z_MTN) {
        v = 0.006 + 0.008 * noise(x * 50, y * 40) + 0.015 * ss(0.012, 0, y - lin(QRIDGE, x)); r = v * 0.65; g = v * 0.8; b = v * 1.15;
      } else if (k === Z_DAM || k === Z_CREST) {
        v = (k === Z_CREST ? 0.05 : 0.02) * (0.7 + 0.6 * noise(x * 40, y * 60));
        if (k === Z_DAM && (((y - 0.36) / 0.107) % 1 < 0.025 || ((x - QDX) / 0.107) % 1 < 0.02)) { v *= 0.5; }
        v += 0.25 * cone; dx = (x - QLX) * A; dy = y - 0.36; v += 0.08 * fl / (1 + (dx * dx + dy * dy) * 80);
        r = v * 0.88; g = v * 0.94; b = v * 1.05;
      } else if (k === Z_RAIL || k === Z_POLE) {
        v = 0.02 + 0.06 * fl / (1 + ((x - QLX) * (x - QLX)) * 60); r = v; g = v; b = v * 1.08;
      } else if (k === Z_MOR) {
        /* il cappotto chiaro prende il riflettore alle spalle */
        v = 0.05; if (y < 0.345 - 0.14 * 0.8) { v = 0.015; }
        if (K[n - 1] !== Z_MOR || K[n - C] !== Z_MOR) { v += 0.18; }
        r = v * 0.95; g = v * 0.95; b = v * 0.92;
      } else if (k === Z_HEAD) {
        v = 4 * fl; r = v * 0.92; g = v * 0.97; b = v;
      }
      R[n] = r * fade; G[n] = g * fade; B[n] = b * fade;
      /* l'aria: il fascio nella foschia, l'alone della lampada, un filo di rosso intorno al segno */
      fog = 0.45 + 0.9 * fbm(x * 4 - t * 0.03, y * 5 + t * 0.012);
      v = (cone * 0.3 + 0.0015 * fl / ((x - QLX) * (x - QLX) * A * A + (y - QLY) * (y - QLY) + 0.0012)) * fog;
      if (k === Z_STAFF && y < wy) { v *= 0.4; }
      dx = (x - (QX0 + QX1) / 2) * A; dy = y - QRED; e = 0.00006 * hot / (dx * dx + dy * dy + 0.0006);
      AR[n] += (v * 0.88 + e) * fade; AG[n] += (v * 0.94 + e * 0.16) * fade; AB[n] += (v + e * 0.1) * fade;
    }
  }
  /* l'asta: 0 bianco, 1 nero (le tacche a E, i metri), 2 il segno rosso */
  function staff(x, y) {
    var u = (x - QX0) / (QX1 - QX0), p, e;
    if (Math.abs(y - QRED) < 0.012) { return 2; }
    p = y / 0.0714; e = p - Math.floor(p);
    if (Math.floor(p) % 5 === 0 && e < 0.12) { return 1; }
    if (u < 0.55 && e < 0.5 && (u < 0.18 || e < 0.12 || e > 0.38)) { return 1; }
    if (u > 0.7 && u < 0.9 && e > 0.55 && e < 0.68) { return 1; }
    return 0;
  }

  Film.add({ diga: diga(false), digaNotte: diga(true), cunicolo: cunicolo, direzione: direzione, baracca: baracca, m_occhiali: occhiali, m_relazione: relazione, m_quota: quota });
})();
