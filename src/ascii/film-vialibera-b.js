/* ==================================================================
   VIA LIBERA, STILE «FILM»: il molo di giorno, Piazza della Dogana
   (notte e giorno), la locanda «Al Fanale» (aperta, e a sedie
   capovolte). Fatte come la scena modello (film-vialibera-golfo.js):
   una mappa fissa dice che cosa c'è in ogni punto, un giro solo sulle
   celle dà a ogni cosa la sua luce, le luci nell'aria vanno nei
   buffer A, la pioggia le prende da lì.
   Ogni superficie ha un suo chiaro (alb) e prende tre luci: quella
   diffusa del cielo o della stanza (amb, con le sue ombre morbide),
   quella della lampada (che cade con la distanza) e, nella locanda,
   quella del fuoco.
   ================================================================== */
(function () {
  "use strict";
  var A = Film.ASPECT, h2 = Film.h2, noise = Film.noise, fbm = Film.fbm, sat = Film.sat, ss = Film.ss, mix = Film.mix;

  /* ---------- cose in comune ---------- */
  /* un uomo in piedi, visto da lontano: cappotto, testa, cappello. (cx, fy) sono i piedi, s l'altezza */
  function uomo(x, y, cx, fy, s) {
    var lx = (x - cx) * A / s, ly = (y - fy) / s, ax = Math.abs(lx);
    if (ly > 0 || ly < -1) { return false; }
    if (ly > -0.3) { return Math.abs(ax - 0.062) < 0.05; }
    if (ly > -0.8) { return ax < mix(0.17, 0.14, (ly + 0.8) / 0.5) * (ly < -0.74 ? 0.7 + 0.3 * ss(-0.8, -0.74, ly) : 1); }
    if (lx * lx + (ly + 0.865) * (ly + 0.865) < 0.0056) { return true; }
    if (Math.abs(ly + 0.925) < 0.014 && ax < 0.135) { return true; }
    return ly < -0.925 && ax < 0.078;
  }
  /* un filo di fumo che sale da (ex, ey), piegato dal vento (lean), lungo len: quanto ce n'è nel punto */
  function fumo(x, y, t, ex, ey, lean, len) {
    var u = ey - y, cx, w;
    if (u <= 0 || u > len) { return 0; }
    cx = ex + lean * u + 0.014 * Math.sin(u * 38 - t * 1.4) * (u / len + 0.2);
    w = 0.004 + u * 0.09; cx = (x - cx) * A;
    if (Math.abs(cx) > w * 2.5) { return 0; }
    return Math.exp(-(cx * cx) / (w * w)) * (1 - u / len) * (0.35 + noise(x * 55, y * 45 + t * 1.1));
  }
  /* il cielo coperto: di notte quasi niente, di giorno a banchi, più chiaro delle cose */
  function cielo(x, y, t, yh, giorno) {
    var c = fbm(x * 2.6 + t * 0.012, y * 5.5 / (yh * 2) - t * 0.004), k = ss(0.3, 0.75, c);
    if (!giorno) { return mix(0.008, 0.028, y / yh) + k * (0.02 + 0.034 * y / yh); }
    return 0.1 + 0.25 * ss(0.25, 0.75, c) + 0.08 * Math.exp(-(y - yh * 0.8) * (y - yh * 0.8) / (yh * yh * 0.02)) * (0.4 + c);
  }
  function grana(x, y) { return (0.75 + 0.5 * noise(x * 70, y * 90)) * (0.85 + 0.3 * noise(x * 120, y * 6)); }

  /* ==================================================================
     IL MOLO, DI GIORNO. Lo stesso posto e la stessa inquadratura della
     scena «faro»: stesso orizzonte, stesso promontorio, stesse assi.
     ================================================================== */
  var YH = 0.5, LX = 0.705, LY = 0.168, BX = 0.215, BY = 0.31, VPX = 0.47;
  var U1X = 0.455, U1Y = 0.835, U1S = 0.21, U2X = 0.528, U2Y = 0.842, U2S = 0.2;      /* i due uomini in fondo al molo */
  function ridge(x) { return YH - 0.012 - 0.15 * ss(0.36, 0.9, x) - 0.012 * noise(x * 14, 3) - 0.02 * ss(0.9, 1, x); }
  function coast(x) { return YH - 0.012 - 0.022 * noise(x * 7, 9) * ss(0.36, 0.0, x); }
  function pierTop(x) { return 0.775 - 0.05 * x; }
  var SKY = 0, SEA = 1, LAND = 2, TOWER = 3, LANT = 4, DOME = 5, HOUSE = 6, WIN = 7, FAR = 8, ROOF = 9, PIER = 10, POLE = 11, BULB = 12, MAN = 13, BITT = 14, NPOLE = 15;
  function mfar(x, y) {
    var tw;
    if (y < YH) {
      tw = 0.0105 + 0.013 * ss(LY, ridge(LX), y);
      if (Math.abs(x - LX) < tw / A && y > LY + 0.018 && y < ridge(LX) + 0.004) { return TOWER; }
      if (Math.abs(x - LX) < 0.017 / A && y > LY - 0.02 && y <= LY + 0.018) { return LANT; }
      if (y > LY - 0.047 && y <= LY - 0.02 && Math.abs(x - LX) < (0.02 - (LY - 0.02 - y) * 0.7) / A) { return DOME; }
      if (x > 0.79 && x < 0.86 && y > ridge(0.825) - 0.04 && y < ridge(x) + 0.004) { return x > 0.805 && x < 0.822 && y > ridge(0.825) - 0.027 && y < ridge(0.825) - 0.011 ? WIN : HOUSE; }
      if (x > 0.78 && x < 0.87 && y > ridge(0.825) - 0.04 - (0.045 - Math.abs(x - 0.825)) * 0.55 && y <= ridge(0.825) - 0.04) { return ROOF; }
      if (x > 0.34 && y > ridge(x)) { return LAND; }
      if (x <= 0.4 && y > coast(x)) { return FAR; }
      return SKY;
    }
    if (x > 0.3 && y < YH + 0.018 + 0.03 * ss(0.4, 1, x) + 0.006 * noise(x * 30, 1)) { return LAND; }
    return SEA;
  }
  function mmolo(x, y) {
    var dxb = (x - BX) * A, dyb = y - BY, k;
    if (dxb * dxb + dyb * dyb < 0.00016) { return BULB; }
    if (uomo(x, y, U1X, U1Y, U1S) || uomo(x, y, U2X, U2Y, U2S)) { return MAN; }
    if (Math.abs(x - 0.163) < 0.0045 && y > 0.3 && y < pierTop(x) + 0.03) { return POLE; }
    if (y > 0.292 && y < 0.303 && x > 0.163 && x < 0.225 && Math.abs(y - (0.3 - (x - 0.163) * 0.1)) < 0.0045) { return POLE; }
    if (y > 0.292 && y < 0.305 && x > 0.196 && x < 0.236) { return POLE; }
    if ((Math.abs(x - 0.045) < 0.005 && y > 0.4 && y < pierTop(x) + 0.02) || (Math.abs(x - 0.375) < 0.005 && y > 0.4 && y < pierTop(x) + 0.03)) { return NPOLE; }
    k = (x - 0.635) * A;
    if (y > 0.725 && y < 0.79 && Math.abs(k) < 0.017 + 0.004 * ss(0.74, 0.725, y)) { return BITT; }
    if (y > pierTop(x) && x < 0.7 + (y - 0.74) * 0.62) { return PIER; }
    return mfar(x, y);
  }
  /* le reti stese tra due pali: quanto coprono (1 è la lima coi sugheri, in alto) */
  function rete(x, y) {
    var u = (x - 0.045) / 0.33, top, bot, d;
    if (u < 0 || u > 1) { return 0; }
    top = 0.425 + 0.2 * u * (1 - u); bot = 0.705 + 0.022 * Math.sin(u * 11) + 0.016 * noise(x * 40, 2);
    if (y < top - 0.006 || y > bot) { return 0; }
    if (y < top + 0.006) { return 1; }
    d = 0.3 + (Math.abs(Math.sin((x * A + y) * 105)) < 0.45 || Math.abs(Math.sin((x * A - y) * 105)) < 0.45 ? 0.5 : 0);
    return Math.min(0.95, d * (0.65 + 0.7 * noise(x * 25, y * 3)));
  }

  function moloGiorno(F, t) {
    var K = F.memo("moloGiorno.k", mmolo), NET = F.memo("moloGiorno.rete", rete), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, C = F.cols;
    var n, x, y, k, r, g, b, v, a, e, dx, dy, z, xw, w, wave, spark, wet, tw, i, net, d;
    var ex = U1X + 0.017, ey = U1Y - U1S * 0.85, puls = 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.6));
    var gx = [], gy = [], gs = [], gf = [];
    for (i = 0; i < 3; i++) { gx[i] = ((0.15 + i * 0.37 + t * (0.026 + i * 0.011)) % 1.2) - 0.1; gy[i] = 0.1 + i * 0.075 + 0.02 * Math.sin(t * 0.7 + i * 2); gs[i] = 0.019 + 0.007 * i; gf[i] = Math.sin(t * (5 - i) + i * 2); }
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      if (k === SKY) {
        v = cielo(x, y, t, YH, true);
        v = mix(v, 0.27, Math.exp(-(YH - y) * 16) * 0.8);                                   /* la foschia sull'orizzonte */
        r = v * 0.93; g = v * 0.98; b = v * 1.05;
        for (i = 0; i < 3; i++) {                                                            /* i gabbiani */
          dx = Math.abs((x - gx[i]) * A);
          if (dx < gs[i] && Math.abs(y - gy[i] + dx * gf[i] * 0.8 - gs[i] * 0.3 * gf[i]) < 0.007) { r = g = b = 0.035; }
        }
      } else if (k === FAR) {
        v = 0.17 + 0.04 * noise(x * 60, y * 40); r = v * 0.9; g = v * 0.97; b = v * 1.06;       /* il paese, nella foschia */
      } else if (k === LAND) {
        v = mix(0.11, 0.03, ss(0.36, 0.8, x)) * (0.75 + 0.5 * noise(x * 60, y * 90));
        v += 0.04 * ss(0.025, 0.0, y - ridge(x));                                            /* la cresta contro il cielo */
        r = v * 0.9; g = v * 0.98; b = v * 1.02;
        if (y > YH) { v = 0.04 + 0.16 * Math.pow(noise(x * 40 + t * 0.5, y * 60 - t * 0.3), 3); r = v; g = v; b = v * 1.04; }   /* la risacca */
      } else if (k === TOWER) {
        tw = Math.floor((y - LY) / 0.036) % 2; a = 0.5 + 0.5 * ((x - LX) * A / 0.02);
        v = (tw ? 0.05 : 0.5) * (0.6 + 0.4 * (1 - a)); r = v * 0.97; g = v; b = v * 1.03;
      } else if (k === LANT) {
        v = 0.09 + 0.1 * ss(LY + 0.018, LY - 0.02, y); if (Math.abs(((x - LX) * A / 0.017 * 2) % 1) < 0.14) { v = 0.04; }   /* spento: vetro e montanti */
        r = v * 0.9; g = v; b = v * 1.1;
      } else if (k === DOME || k === ROOF) {
        v = k === DOME ? 0.06 : 0.075; r = v; g = v * 0.95; b = v;
      } else if (k === HOUSE) {
        v = 0.26 * (0.85 + 0.3 * noise(x * 90, y * 60)) * (1 - 0.3 * ss(ridge(0.825) - 0.03, ridge(0.825) - 0.04, y)); r = v; g = v * 0.98; b = v * 0.95;
      } else if (k === WIN) {
        v = 0.03; r = v; g = v; b = v * 1.2;
      } else if (k === SEA) {
        z = 1 / (y - YH + 0.006); xw = (x - VPX) * z;
        wave = fbm(xw * 2.2 + t * 0.12, z * 1.3 + t * 0.5);
        spark = Math.pow(sat(noise(xw * 9 + t * 0.8, z * 5 - t * 1.6)), 4);
        v = mix(0.23, 0.085, ss(YH, YH + 0.36, y)) * (0.55 + 0.9 * wave);
        v += 0.3 * spark * ss(YH + 0.34, YH, y) * (0.25 + Math.exp(-(x - 0.22) * (x - 0.22) * 9));    /* dove il cielo si apre, l'acqua luccica */
        if (x > 0.34) { v *= 1 - 0.55 * ss(0.34, 0.6, x) * Math.exp(-(y - YH) * 8) * (0.7 + 0.5 * wave); }   /* il promontorio, a specchio */
        dx = x - LX + 0.02 * (wave - 0.5) * (1 + (y - YH) * 8); w = 0.012 + (y - YH) * 0.1;
        v += 0.1 * Math.exp(-(dx * dx) / (w * w)) * Math.exp(-(y - YH - 0.04) * 9) * ss(YH + 0.03, YH + 0.06, y);   /* e la torre bianca */
        r = v * 0.86; g = v * 0.96; b = v * 1.04;
      } else if (k === PIER) {
        z = 1 / (y - YH + 0.02); xw = (x - VPX) * z;
        a = xw * 3.1; e = a - Math.floor(a);
        v = (0.55 + 0.45 * h2(Math.floor(a), 7)) * (0.5 + 0.5 * noise(xw * 40, z * 2.5));
        if (e < 0.07 || e > 0.95) { v *= 0.3; }
        if (((z * 0.42 + h2(Math.floor(a), 2)) % 1) < 0.03) { v *= 0.45; }
        wet = 0.3 + 0.7 * noise(xw * 6, z * 1.1);
        v = v * 0.085 + wet * wet * (0.03 + 0.15 * ss(0.98, pierTop(x), y)) * (0.6 + 0.4 * v);            /* il legno bagnato rimanda il cielo */
        /* le ombre morbide sotto le cose */
        dx = (x - U1X) * A; dy = (y - U1Y - 0.006) * 2.6; v *= 1 - 0.6 * Math.exp(-(dx * dx + dy * dy) / 0.0014);
        dx = (x - U2X) * A; dy = (y - U2Y - 0.006) * 2.6; v *= 1 - 0.6 * Math.exp(-(dx * dx + dy * dy) / 0.0014);
        dx = (x - 0.635) * A; dy = (y - 0.795) * 2.6; v *= 1 - 0.55 * Math.exp(-(dx * dx + dy * dy) / 0.0012);
        r = v * 0.95; g = v * 0.98; b = v * 1.04;
      } else if (k === POLE || k === NPOLE) {
        v = (K[n - 1] !== k ? 0.11 : 0.03) * (k === NPOLE ? 1.3 : 1); r = v; g = v * 0.97; b = v * (k === NPOLE ? 0.85 : 1.05);
      } else if (k === BULB) {
        v = 0.3; r = v; g = v; b = v * 0.95;                                                     /* il globo spento */
      } else if (k === MAN || k === BITT) {
        v = 0.012 + (K[n - C] !== k ? 0.06 : 0); r = v * 0.9; g = v; b = v * 1.15;                   /* controluce: neri, con un po' di cielo sulle spalle */
      }
      /* le reti: lasciano passare quello che c'è dietro, e ondeggiano appena */
      net = NET[n];
      if (net > 0 && k < PIER) {
        if (net === 1) { v = h2(Math.floor(x * 66), 1) > 0.55 ? 0.3 : 0.04; r = v; g = v * 0.85; b = v * 0.62; }
        else { net *= 0.72 + 0.34 * Math.sin(x * 70 + 1.6 * Math.sin(t * 0.6 + y * 6)); a = 1 - net * 0.8; r = r * a + net * 0.04; g = g * a + net * 0.034; b = b * a + net * 0.026; }
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* la brace, e il fumo che il vento porta via */
      dx = (x - ex) * A; dy = y - ey; d = dx * dx + dy * dy;
      if (d < 0.0006) { v = 0.00001 * (1 + 1.4 * puls) / (d + 0.00001); F.AR[n] += v; F.AG[n] += v * 0.24; F.AB[n] += v * 0.12; }
      v = fumo(x, y, t, ex, ey - 0.004, 0.3, 0.17) * 0.11; if (v) { F.AR[n] += v; F.AG[n] += v; F.AB[n] += v * 1.04; }
    }
  }

  /* ==================================================================
     PIAZZA DELLA DOGANA. Di fronte il municipio col frontone, i portici
     e le tre bandiere; a sinistra la polizia portuale, buia; a destra
     la locanda, col suo fanale e le finestre accese.
     ================================================================== */
  var GY = 0.72, LNX = 0.767, LNY = 0.548;                 /* dove comincia il selciato; il fanale della locanda */
  var UPX = 0.613, UPY = GY + 0.012, UPS = 0.17;            /* l'uomo sotto il portico, contro un pilastro */
  var LWIN = [[0.817, 0.874, 0.375, 0.468], [0.912, 0.969, 0.375, 0.468], [0.94, 0.992, 0.6, 0.695]];
  var FLAGT = [0.6, 0.3, 0.46], FLAGC = [[1, 0.88, 0.8], [0.72, 0.85, 1.15], [0.86, 1, 0.84]];
  var P_BACK = 1, P_POL = 2, P_PWIN = 3, P_PSIGN = 4, P_PDOOR = 5, P_MUN = 6, P_PED = 7, P_CORN = 8, P_MWIN = 9, P_ARCH = 10, P_BALC = 11, P_FPOLE = 12, P_POSTER = 13, P_LOC = 14, P_LW = 15,
    P_SIGN = 18, P_LDOOR = 19, P_CHIM = 20, P_IRON = 21, P_LANT = 22, P_MAN = 23, P_GROUND = 24, P_EAVE = 25;
  function arco(x, y) {
    var i, dx, ry = 0.034;
    if (y < 0.53 || y > GY) { return false; }
    for (i = 0; i < 4; i++) { dx = (x - 0.3155 - i * 0.119) / 0.0355; if (Math.abs(dx) < 1) { return y > 0.53 + ry || dx * dx + (0.53 + ry - y) * (0.53 + ry - y) / (ry * ry) < 1; } }
    return false;
  }
  function pmap(x, y) {
    var i, w, dx = (x - LNX) * A, dy = y - LNY;
    if (uomo(x, y, UPX, UPY, UPS)) { return P_MAN; }
    if (Math.abs(dx) < 0.0095 && Math.abs(dy) < 0.015) { return P_LANT; }
    if ((y > 0.512 && y < 0.522 && x > LNX - 0.008 && x < 0.785) || (Math.abs(x - LNX) < 0.0035 && y > 0.512 && y < LNY)) { return P_IRON; }
    if (y > GY) { return P_GROUND; }
    if (x > 0.785) {                                                                    /* la locanda */
      if (y < 0.32) { return x > 0.925 && x < 0.957 && y > 0.24 ? P_CHIM : SKY; }
      if (y < 0.334) { return P_EAVE; }
      for (i = 0; i < 3; i++) { w = LWIN[i]; if (x > w[0] && x < w[1] && y > w[2] && y < w[3]) { return P_LW + i; } }
      if (x > 0.812 && x < 0.975 && y > 0.512 && y < 0.554) { return P_SIGN; }
      if (x > 0.853 && x < 0.915 && y > 0.585) { return P_LDOOR; }
      return P_LOC;
    }
    if (x > 0.26 && x < 0.74) {                                                         /* il municipio */
      if (y < 0.25) { return Math.abs(x - 0.5) < 0.25 && y > 0.085 + Math.abs(x - 0.5) * 0.66 ? P_PED : SKY; }
      if (y < 0.27) { return P_CORN; }
      for (i = 0; i < 3; i++) { if (Math.abs(x - 0.44 - i * 0.06) < 0.004 && y < 0.47) { return P_FPOLE; } }
      if (y > 0.47 && y < 0.492 && x > 0.415 && x < 0.585) { return P_BALC; }
      if (y > 0.432 && y <= 0.47 && x > 0.418 && x < 0.582 && (y < 0.442 || Math.floor(x * 132) % 2 === 0)) { return P_BALC; }
      for (i = 0; i < 4; i++) { w = [0.285, 0.355, 0.597, 0.667][i]; if (x > w && x < w + 0.048 && y > 0.31 && y < 0.42) { return P_MWIN; } }
      if (x > 0.474 && x < 0.526 && y > 0.33 && y < 0.47) { return P_MWIN; }
      if (y > 0.5 && y < 0.513) { return P_CORN; }
      if (arco(x, y)) { return P_ARCH; }
      if (x > 0.364 && x < 0.39 && y > 0.58 && y < 0.662) { return P_POSTER; }
      return P_MUN;
    }
    if (x < 0.215) {                                                                    /* la polizia portuale */
      if (y < 0.36) { return SKY; }
      if (y < 0.373) { return P_CORN; }
      if (((x > 0.025 && x < 0.085) || (x > 0.125 && x < 0.185)) && y > 0.41 && y < 0.505) { return P_PWIN; }
      if (x > 0.045 && x < 0.165 && y > 0.537 && y < 0.572) { return P_PSIGN; }
      if (x > 0.076 && x < 0.136 && y > 0.607) { return P_PDOOR; }
      return P_POL;
    }
    /* tra una casa e l'altra: i tetti del paese, più indietro */
    if (y > (x < 0.3 ? 0.44 + 0.03 * (h2(Math.floor(x * 60), 4) > 0.5 ? 1 : 0) : 0.4 + 0.035 * (h2(Math.floor(x * 70), 6) > 0.5 ? 1 : 0))) { return P_BACK; }
    return SKY;
  }
  function pozze(x, y) { var z; if (y <= GY) { return 0; } z = 1 / (y - GY + 0.035); return ss(0.42, 0.62, noise((x - 0.5) * z * 1.2 + 4, z * 0.5)); }

  function piazza(night) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo("piazza.k", pmap), GR = F.memo("piazza.g", grana), PZ = F.memo("piazza.p", pozze), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, C = F.cols;
      var n, x, y, k, r, g, b, v, a, e, q, i, w, dx, dy, d, z, xw, row, alb, occ, lk, lit, er, eg, eb, gr, sh, wet, lx, px, f, tone, lampV, re;
      var amb = night ? 0.035 : 1, aR = night ? 0.6 : 0.93, aG = night ? 0.78 : 0.98, aB = night ? 1.1 : 1.04;
      var lampP = night ? 0.88 + 0.12 * noise(t * 2, 8) : 0, puls = 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.6));
      var wf = [0.85 + 0.15 * noise(t * 1.3, 1), 0.85 + 0.15 * noise(t * 1.1, 4), 0.82 + 0.18 * noise(t * 1.7, 6)];
      var ex = UPX + 0.017, ey = UPY - UPS * 0.85;
      /* le luci che colano sul bagnato: dove, quanto larghe, quanto forti, da che riga cominciano */
      var SRC = night ? [[LNX, 0.011, 2.4 * lampP, 0], [0.845, 0.024, 0.75 * wf[0], 0.05], [0.94, 0.024, 0.75 * wf[1], 0.05], [0.966, 0.02, 0.6 * wf[2], 0], [0.884, 0.02, 0.45, 0]] : [[0.966, 0.02, 0.2 * wf[2], 0]];
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; gr = GR[n]; r = g = b = 0; alb = 0; occ = 1; lk = 1; er = eg = eb = 0;
        dx = (x - LNX) * A; dy = y - LNY; d = dx * dx + dy * dy; lit = lampP / (1 + d * 28);
        lampV = night ? 0.0006 * lampP / (d + 0.0004) + (dy > 0 ? 0.12 * lampP * Math.exp(-(dx * dx) / ((0.02 + dy * 0.5) * (0.02 + dy * 0.5))) / (1 + dy * 9) : 0) : 0;
        if (k === SKY) {
          v = cielo(x, y, t, 0.45, !night);
          if (night) { v += ss(0.3, 0.75, v * 14) * 0.02 * Math.exp(-(x - 0.92) * (x - 0.92) * 9) * ss(0.0, 0.32, y); }      /* le nuvole basse sopra la locanda */
          er = v * aR; eg = v * aG; eb = v * aB;
        } else if (k === P_BACK) {
          alb = 0.12 * gr; if (!night) { er = 0.11; eg = 0.118; eb = 0.128; }
          else if (x < 0.26 && Math.abs(x - 0.236) < 0.004 && Math.abs(y - 0.56) < 0.007) { v = 0.5 + 0.2 * noise(t * 1.5, 2); er = v; eg = v * 0.6; eb = v * 0.22; }
        } else if (k === P_POL) {
          alb = 0.11 * gr; occ = (0.55 + 0.45 * ss(0.373, 0.4, y)) * (1 - 0.3 * ss(0.6, GY, y)); lk = 0.5; lit = lampP / (1 + d * 5);
        } else if (k === P_PWIN) {
          a = ((x - 0.025) % 0.1) / 0.06; e = (y - 0.41) / 0.095;
          if (Math.abs(a - 0.5) < 0.08 || a < 0.1 || a > 0.9 || e < 0.1 || e > 0.9) { alb = 0.13; lk = 0.5; lit = lampP / (1 + d * 5); }
          else { alb = 0.02; v = (night ? 0.008 : 0.13) * ss(0.9, 0.2, e) * (0.6 + 0.4 * noise(x * 50, y * 20)); er = v * aR; eg = v * aG; eb = v * aB; }   /* i vetri bui rimandano un po' di cielo */
        } else if (k === P_PSIGN) {
          alb = 0.36; lk = 0.6; lit = lampP / (1 + d * 5); if (y > 0.548 && y < 0.561 && x > 0.06 && x < 0.15 && h2(Math.floor(x * 66), 3) > 0.3) { alb = 0.1; }
        } else if (k === P_PDOOR) {
          alb = 0.03; occ = 0.6;
        } else if (k === P_MUN) {
          alb = 0.21 * gr; lk = 1.4;
          if (y > 0.513 && Math.floor(y * 88) % 3 === 0) { alb *= 0.78; }                           /* il bugnato dei portici */
          occ = (0.5 + 0.5 * ss(0.27, 0.3, y)) * (1 - 0.3 * ss(0.6, GY, y));
          if (y > 0.492 && y < 0.5 && x > 0.415 && x < 0.585) { occ *= 0.5; }
        } else if (k === P_PED) {
          e = y - (0.085 + Math.abs(x - 0.5) * 0.66); dx = (x - 0.5) * A; dy = y - 0.185;
          if (e < 0.018 || y > 0.236) { alb = 0.3; lk = 1.2; if (night) { er = 0.014; eg = 0.018; eb = 0.026; } }      /* lo spigolo bagnato prende il cielo */
          else if (dx * dx + dy * dy < 0.0005) { alb = 0.03; }
          else { alb = 0.19 * gr; occ = 0.72; lk = 0.9; }
        } else if (k === P_CORN) {
          alb = 0.28; lk = x < 0.215 ? 0.5 : 1.3; if (x < 0.215) { lit = lampP / (1 + d * 5); } if (night) { er = 0.006; eg = 0.008; eb = 0.012; }
        } else if (k === P_MWIN) {
          a = x > 0.474 && x < 0.526 ? (x - 0.474) / 0.052 : ((x - 0.285 + (x > 0.5 ? 0.002 : 0)) % 0.07) / 0.048; e = y > 0.42 ? 0.5 : (y - 0.31) / 0.11;
          if (Math.abs(a - 0.5) < 0.09 || a < 0.1 || a > 0.9) { alb = 0.15; }
          else { alb = 0.02; v = (night ? 0.006 : 0.15) * ss(1, 0.1, e) * (0.6 + 0.4 * noise(x * 50, y * 20)); er = v * aR; eg = v * aG; eb = v * aB; if (night && a > 0.72) { er += lit * 0.12; eg += lit * 0.075; eb += lit * 0.03; } }
        } else if (k === P_ARCH) {
          a = (x - 0.28) % 0.119;
          alb = 0.2 * gr; occ = 0.1 + 0.28 * ss(GY - 0.1, GY, y); lk = a < 0.013 ? 1.1 : 0.05 + 0.3 * ss(GY - 0.07, GY, y);        /* la spalla dell'arco che guarda il fanale */
        } else if (k === P_BALC) {
          alb = y > 0.47 ? 0.24 : 0.09; lk = 1.3;
        } else if (k === P_FPOLE) {
          alb = 0.14; lk = 1.5;
        } else if (k === P_POSTER) {
          alb = 0.5 * gr; if (h2(Math.floor(x * 132), Math.floor(y * 88)) > 0.6 && y > 0.6) { alb *= 0.5; }
          if (x > 0.38 && y < 0.597 && noise(t * 0.8, 3) > 0.5) { alb *= 0.35; }                    /* l'angolo che si scolla */
        } else if (k === P_LOC) {
          alb = 0.17 * gr; occ = (0.5 + 0.5 * ss(0.334, 0.37, y)) * (1 - 0.3 * ss(0.62, GY, y)); lk = 1.5;
          if (night) { for (i = 0; i < 3; i++) { w = LWIN[i]; dx = Math.max(w[0] - x, x - w[1], 0) * A; dy = Math.max(w[2] - y, y - w[3], 0); v = 0.035 * wf[i] / (1 + (dx * dx + dy * dy) * 2500); er += v; eg += v * 0.62; eb += v * 0.24; } }   /* il davanzale e il muro intorno alle finestre */
        } else if (k === P_EAVE || k === P_CHIM) {
          alb = 0.07; lk = 0.6;
        } else if (k >= P_LW && k < P_LW + 3) {
          i = k - P_LW; w = LWIN[i]; a = (x - w[0]) / (w[1] - w[0]); e = (y - w[2]) / (w[3] - w[2]);
          if (night || i === 2) {
            v = wf[i] * (night ? 1.25 : 0.8);
            if (Math.abs(a - 0.5) < 0.09 || Math.abs(e - 0.5) < 0.07) { v *= 0.1; }
            else {
              if (e > 0.5) { v *= 0.55 + 0.25 * Math.sin(x * 420); }                                /* le tendine */
              v *= 1 - 0.55 * Math.exp(-Math.pow((a - noise(t * 0.22 + i * 5, i)) * 4, 2));        /* qualcuno passa, dentro */
            }
            er = v; eg = v * 0.66; eb = v * 0.26;
          } else {
            alb = 0.02; if (Math.abs(a - 0.5) < 0.09 || Math.abs(e - 0.5) < 0.07) { alb = 0.14; } else { v = 0.14 * ss(1, 0.1, e); er = v * aR; eg = v * aG; eb = v * aB; }
          }
        } else if (k === P_SIGN) {
          alb = 0.52 * (0.85 + 0.15 * gr); lk = 1.2; e = Math.floor((x - 0.812) / 0.0152);
          if (y < 0.522 || y > 0.545 || x < 0.82 || x > 0.968) { alb *= 0.45; } else if (h2(e, 5) < 0.3 || e === 6) { alb *= 0.3; }   /* l'insegna: una fascia chiara, e una lettera persa */
        } else if (k === P_LDOOR) {
          alb = 0.05; lk = 1;
          if (y < 0.668 && x > 0.862 && x < 0.906 && y > 0.6) { v = night ? 0.4 * wf[2] : 0.16; if (Math.abs(x - 0.884) < 0.004) { v *= 0.2; } er = v; eg = v * 0.64; eb = v * 0.26; }
          else if (night && y > GY - 0.012) { er = 0.8; eg = 0.5; eb = 0.2; }
        } else if (k === P_IRON) {
          alb = 0.04;
        } else if (k === P_LANT) {
          if (night) { v = 6.5 * lampP * (Math.abs(dx) > 0.006 ? 0.5 : 1); er = v; eg = v * 0.84; eb = v * 0.52; } else { alb = 0.26; er = 0.03; eg = 0.03; eb = 0.03; }
        } else if (k === P_MAN) {
          alb = 0.02; lk = 0;
          if (night) {
            if (K[n + 1] !== k) { v = 0.5 * lit; er = v; eg = v * 0.64; eb = v * 0.3; }             /* il filo d'ambra dalla parte del fanale */
            else if (K[n - 1] !== k) { er = 0.012; eg = 0.016; eb = 0.026; }
          } else if (K[n - C] !== k) { er = 0.05; eg = 0.055; eb = 0.065; }
        } else if (k === P_GROUND) {
          z = 1 / (y - GY + 0.035); xw = (x - 0.5) * z;
          a = xw * 5; q = z * 1.7; row = Math.floor(q); a += (row & 1) * 0.5; e = a - Math.floor(a); q -= row;
          tone = 0.7 + 0.5 * h2(Math.floor(a), row); if (e < 0.12 || q < 0.14) { tone *= 0.45; }
          tone = mix(gr, tone, ss(22, 7, z));                                                     /* le selci: da lontano solo grana */
          wet = PZ[n]; sh = 0.5 + noise(xw * 14, z * 5 - t * (night && !st.sereno ? 2.2 : 0.8));
          alb = 0.1 * tone; lk = 1.5;
          occ = 0.5 + 0.5 * ss(GY, GY + 0.07, y);
          dx = (x - LNX) * A * (1 + (1 - y) * 1.2); dy = (y - GY - 0.03) * 2.4; lit = lampP / (1 + (dx * dx + dy * dy) * 60);
          if (night) {
            dx = x - 0.884 - (y - GY) * 0.1; w = 0.035 + (y - GY) * 0.3; lit += 0.3 * Math.exp(-(dx * dx) / (w * w)) * Math.exp(-(y - GY) * 5);       /* la porta della locanda */
            dx = UPX - x; if (dx > 0 && dx < 0.3 && Math.abs(y - UPY - 0.004 - dx * 0.1) < 0.009 + dx * 0.035) { lit *= 0.3 + 0.7 * ss(0.12, 0.3, dx); }   /* l'ombra dell'uomo, lunga */
          } else { dx = (x - UPX) * A; dy = (y - UPY - 0.004) * 2.6; occ *= 1 - 0.6 * Math.exp(-(dx * dx + dy * dy) / 0.001); }
          /* il bagnato: di giorno rimanda il cielo, di notte le luci, in strisce lunghe e rotte */
          v = (night ? 0.03 : 0.1 + 0.07 * ss(GY, 1, y)) * wet * wet * (0.55 + 0.6 * sh) * occ; er = v * aR; eg = v * aG; eb = v * aB;
          re = 0; lx = 0.014 * (noise(z * 3, t * 0.4) - 0.5) * (1 + (y - GY) * 5);
          for (i = 0; i < SRC.length; i++) {
            f = SRC[i]; dx = x - f[0] + lx; w = f[1] + (y - GY) * 0.05;
            if (Math.abs(dx) < w * 2.6) { re += f[2] * Math.exp(-(dx * dx) / (w * w)) * Math.exp(-(y - GY) * 3.4) * (f[3] ? ss(GY + 0.02, GY + f[3] + 0.04, y) : 1); }
          }
          re *= (0.3 + 0.7 * wet) * sh * (0.7 + 0.5 * tone); er += re; eg += re * 0.64; eb += re * 0.27;
        }
        r = alb * (amb * occ * aR + lit * lk) + er; g = alb * (amb * occ * aG + lit * lk * 0.64) + eg; b = alb * (amb * occ * aB + lit * lk * 0.27) + eb;
        /* le tre bandiere fradice: pendono, e si muovono appena */
        if (y > 0.262 && y < 0.41 && x > 0.44 && x < 0.61) {
          for (i = 0; i < 3; i++) {
            px = x - 0.444 - i * 0.06;
            if (px > 0 && px < 0.037 + 0.005 * Math.sin(t * 1.3 + i * 1.9 + y * 25) && y > 0.27 + px * 0.3 && y < 0.39 - px * 0.6 + 0.007 * Math.sin(t * 1.1 + i * 2.6 + px * 90)) {
              f = FLAGC[i]; v = FLAGT[i] * (0.55 + 0.45 * Math.sin(px * 330 + y * 40 + 0.9 * Math.sin(t * 1.2 + i * 1.9 + y * 12))) * (night ? 0.014 + 0.42 * lit : 0.34);
              r = v * f[0] * (night ? 1 : 0.95); g = v * f[1] * (night ? 0.7 : 1); b = v * f[2] * (night ? 0.4 : 1.04);
              if (night) { b += FLAGT[i] * 0.012; }
            }
          }
        }
        R[n] = r; G[n] = g; B[n] = b;
        /* nell'aria: l'alone del fanale, il chiarore davanti alla locanda, la brace, il fumo */
        if (night && k !== P_LANT) {
          v = lampV + 0.03 * Math.exp(-(x - 0.9) * (x - 0.9) / 0.02 - (y - 0.52) * (y - 0.52) / 0.05);
          F.AR[n] += v; F.AG[n] += v * 0.66; F.AB[n] += v * 0.3;
        }
        dx = (x - ex) * A; dy = y - ey; d = dx * dx + dy * dy;
        if (d < 0.0006) { v = 0.00001 * (1 + 1.5 * puls) / (d + 0.00001); F.AR[n] += v; F.AG[n] += v * 0.24; F.AB[n] += v * 0.12; }
        v = fumo(x, y, t, ex, ey - 0.004, 0.12, 0.15); if (v) { v *= night ? 0.02 + 0.5 * lit : 0.09; F.AR[n] += v; F.AG[n] += v * (night ? 0.75 : 1); F.AB[n] += v * (night ? 0.5 : 1.04); }
        if (y < 0.26 && x > 0.6) { v = fumo(x, y, t * 0.6, 0.941, 0.243, -0.55, 0.22) * (night ? 0.022 : 0.085); if (v) { F.AR[n] += v * aR; F.AG[n] += v * aG; F.AB[n] += v * aB; } }
      }
      if (night && !st.sereno) { F.rain(t); }
    };
  }

  /* ==================================================================
     LA LOCANDA «AL FANALE». Una lampada appesa sopra il banco di zinco,
     Nives dietro, le bottiglie che prendono la luce; a destra la stufa
     e, al tavolo d'angolo, Kessel dietro il giornale.
     vuoto: sedie capovolte, stufa spenta, Nives col cappotto.
     ================================================================== */
  var FLY = 0.77;                                /* dove il muro tocca il pavimento */
  var LPX = 0.3, LPY = 0.124;                    /* la lampadina (ferma: poi dondola) */
  var NX = 0.265, KX = 0.893;                    /* Nives, Kessel */
  var FX = 0.762, FY = 0.67;                     /* il fuoco nella stufa */
  var B_WALL = 0, B_SHELF = 1, B_BOARD = 2, B_BOTT = 3, B_CLOCK = 4, B_PLATE = 5, B_PHONE = 6, B_DIAL = 7, B_PIPE = 8, B_STOVE = 9, B_FIRE = 10, B_ZINC = 11, B_FRONT = 12, B_GRAPPA = 13,
    B_NFACE = 14, B_NHAIR = 15, B_NBODY = 16, B_KBODY = 17, B_KFACE = 18, B_KHAT = 19, B_PAPER = 20, B_TABLE = 21, B_CHAIR = 22, B_FLOOR = 23, B_RAIL = 24, B_WAINS = 25, B_NBIB = 26;
  function bott(x, y) {
    var j, i, fx, hgt, u;
    if (x < 0.1 || x > 0.465 || y < 0.1 || y > 0.336) { return false; }
    j = y < 0.176 ? 0 : (y < 0.256 ? 1 : 2); i = Math.floor((x - 0.1) / 0.0304); fx = (x - 0.1) / 0.0304 - i;
    if (h2(i * 7 + 3, j * 31 + 1) < 0.12) { return false; }
    hgt = 0.044 + 0.022 * h2(i, j + 40); u = (0.176 + j * 0.08 - y) / hgt;
    if (u < 0 || u > 1) { return false; }
    return Math.abs(fx - 0.5) < (u < 0.6 ? 0.37 : (u < 0.72 ? 0.37 - (u - 0.6) * 1.7 : 0.16));
  }
  /* una sedia capovolta su un tavolo (ty è il piano): il sedile appoggiato, le gambe in aria, lo schienale che pende davanti */
  function sediaSu(x, y, c, ty) {
    var u = ty - y, ax = Math.abs(x - c);
    if (u < -0.08 || u > 0.105) { return false; }
    if (u < 0) { return Math.abs(ax - 0.031) < 0.0045 || (u < -0.055 && ax < 0.034); }
    if (u < 0.013) { return ax < 0.037; }
    return Math.abs(ax - 0.029 - u * 0.07) < 0.0045 || (Math.abs(u - 0.062) < 0.006 && ax < 0.034);
  }
  function kessel(x, y) {
    var dx = (x - KX) * A, dy = y - 0.655;
    if (Math.abs(y - 0.622) < 0.0075 && Math.abs(dx) < 0.05) { return B_KHAT; }
    if (y > 0.568 && y < 0.618 && Math.abs(dx) < 0.03) { return B_KHAT; }
    if (dx * dx + dy * dy < 0.00078) { return B_KFACE; }
    if (y > 0.69 && y < 0.86 && Math.abs(dx) < mix(0.03, 0.085, ss(0.69, 0.75, y))) { return B_KBODY; }
    return -1;
  }
  function bmap(vuoto) {
    return function (x, y) {
      var dx, dy, k;
      /* in primo piano: il tavolo in mezzo alla sala, con le sedie */
      if (y > 0.9 && y < 0.916 && x > 0.43 && x < 0.68) { return B_TABLE; }
      if (vuoto) { if (sediaSu(x, y, 0.5, 0.9) || sediaSu(x, y, 0.612, 0.9)) { return B_CHAIR; } }
      else {
        if ((Math.abs(x - 0.383) < 0.005 && y > 0.79) || (Math.abs(x - 0.727) < 0.005 && y > 0.79)) { return B_CHAIR; }
        if (((x > 0.383 && x < 0.43) || (x > 0.68 && x < 0.727)) && ((y > 0.905 && y < 0.918) || (y > 0.8 && y < 0.814 && (x < 0.4 || x > 0.71)))) { return B_CHAIR; }
        if ((Math.abs(x - 0.426) < 0.0045 || Math.abs(x - 0.684) < 0.0045) && y > 0.918) { return B_CHAIR; }
      }
      if ((Math.abs(x - 0.452) < 0.0055 || Math.abs(x - 0.658) < 0.0055) && y > 0.916) { return B_TABLE; }
      /* il tavolo d'angolo */
      if (y > 0.855 && y < 0.872 && x > 0.75) { return B_TABLE; }
      if (Math.abs(x - 0.79) < 0.0055 && y > 0.872) { return B_TABLE; }
      if (vuoto) { if (sediaSu(x, y, 0.875, 0.855)) { return B_CHAIR; } }
      else {
        if (x > 0.822 && x < 0.965 && y > 0.672 && y < 0.836) { return B_PAPER; }
        if ((Math.abs(x - 0.822) < 0.007 || Math.abs(x - 0.965) < 0.007) && Math.abs(y - 0.775) < 0.013) { return B_KFACE; }
        k = kessel(x, y); if (k >= 0) { return k; }
      }
      /* la stufa col suo tubo */
      if (x > 0.74 && x < 0.785 && y > 0.63 && y < 0.712) { return B_FIRE; }
      if ((x > 0.715 && x < 0.81 && y > 0.5 && y < 0.8) || (x > 0.705 && x < 0.82 && y > 0.488 && y <= 0.5) || ((Math.abs(x - 0.725) < 0.006 || Math.abs(x - 0.8) < 0.006) && y >= 0.8 && y < 0.825)) { return B_STOVE; }
      if ((Math.abs(x - FX) < 0.0115 && y > 0.13 && y < 0.49) || (y > 0.118 && y < 0.144 && x > FX - 0.0115)) { return B_PIPE; }
      /* il banco: il piano di zinco, la fronte di legno, il poggiapiedi d'ottone */
      if (x > 0.468 && x < 0.486 && y > 0.515 && y < 0.6 && (y > 0.545 || Math.abs(x - 0.477) < 0.004)) { return B_GRAPPA; }
      if (y > 0.585 && y < 0.627 && x > 0.06 - (y - 0.585) * 0.5 && x < 0.53 + (y - 0.585) * 0.5) { return B_ZINC; }
      if (y >= 0.627 && y < 0.835 && x > 0.04 && x < 0.55) { return y > 0.79 && y < 0.801 ? B_RAIL : B_FRONT; }
      /* Nives */
      dx = (x - NX) * A; dy = y - 0.395;
      if (!vuoto && Math.abs(dx) < 0.02 + (y - 0.475) * 0.1 && y > 0.475 && y < 0.585) { return B_NBIB; }
      if ((dx * dx + (y - 0.385) * (y - 0.385) < 0.0018 && (y < 0.37 || Math.abs(dx) > 0.03) && y < 0.42) || (dx - 0.038) * (dx - 0.038) + (y - 0.378) * (y - 0.378) < 0.0003) { return B_NHAIR; }
      if (dx * dx + dy * dy < 0.0013 || (Math.abs(dx) < 0.013 && y > 0.42 && y < 0.465)) { return vuoto && y > 0.44 ? B_NBODY : B_NFACE; }
      if (vuoto ? (y > 0.438 && y < 0.585 && Math.abs(dx) < mix(0.035, 0.1, ss(0.438, 0.5, y))) : (y > 0.455 && y < 0.585 && Math.abs(dx) < mix(0.035, 0.085, ss(0.455, 0.5, y)))) { return B_NBODY; }
      if (y > FLY) { return B_FLOOR; }
      /* sul muro: il telefono con la sua targa, l'orologio, lo scaffale */
      if (x > 0.6 && x < 0.666 && y > 0.196 && y < 0.222) { return B_PLATE; }
      dx = (x - 0.633) * A; dy = y - 0.33;
      if (dx * dx + dy * dy < 0.00048) { return B_DIAL; }
      if ((x > 0.6 && x < 0.666 && y > 0.25 && y < 0.47) || (x > 0.574 && x < 0.59 && y > 0.275 && y < 0.41 && (y < 0.305 || y > 0.38 || x > 0.58)) || (y > 0.285 && y < 0.297 && x >= 0.59 && x <= 0.6)) { return B_PHONE; }
      dx = (x - 0.535) * A; dy = y - 0.15;
      if (dx * dx + dy * dy < 0.0009) { return B_CLOCK; }
      if (x > 0.088 && x < 0.477 && y > 0.09 && y < 0.35) {
        if (x < 0.097 || x > 0.468 || y < 0.1 || (y > 0.176 && y < 0.187) || (y > 0.256 && y < 0.267) || y > 0.336) { return B_BOARD; }
        return bott(x, y) ? B_BOTT : B_SHELF;
      }
      return y > 0.56 ? B_WAINS : B_WALL;
    };
  }
  var BTINT = [[1, 0.55, 0.16], [0.42, 0.85, 0.38], [0.85, 0.93, 1], [0.9, 0.32, 0.14]];

  function bar(vuoto) {
    var key = vuoto ? "barVuoto" : "bar", map = bmap(vuoto);
    return function (F, t, st) {
      var K = F.memo(key + ".k", map), GR = F.memo(key + ".g", grana), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, C = F.cols;
      var n, x, y, k, r, g, b, v, a, e, i, j, u, w, dx, dy, d, fd, z, xw, alb, lk, fk, wl, fl, er, eg, eb, gr, strat, cone, c, hl, ak;
      var lx = LPX + 0.014 * Math.sin(t * 0.9), lampP = (vuoto ? 0.7 : 1) * (0.9 + 0.1 * noise(t * 1.7, 2));
      var fireP = vuoto ? 0 : (0.7 + 0.3 * noise(t * 2.4, 3)) * (0.82 + 0.18 * Math.sin(t * 0.7));
      var amb = vuoto ? 0.2 : 0.05, aR = vuoto ? 0.6 : 1, aG = vuoto ? 0.78 : 0.85, aB = vuoto ? 1.1 : 0.7;
      var ptop = 0.672 + 0.017 * ss(0.5, 0.72, noise(t * 0.45, 7));                            /* Kessel abbassa il giornale, ogni tanto */
      var gx = 0.3 + 0.008 * Math.sin(t * 2.6), gy = 0.548 + 0.006 * Math.cos(t * 2.6);         /* lo stesso bicchiere, da un po' */
      var sa = Math.floor(t) * 0.1047, hs = Math.sin(sa), hc = Math.cos(sa);
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; gr = GR[n]; alb = 0; lk = 1; fk = 1; er = eg = eb = 0; ak = 1;
        if (k === B_PAPER && y < ptop) { k = kessel(x, y); if (k < 0) { k = y > FLY ? B_FLOOR : B_WAINS; } }
        dx = (x - lx) * A; dy = y - LPY; d = dx * dx + dy * dy;
        wl = lampP * ss(-0.03, 0.05, dy + 0.3 * Math.abs(dx)) / (1 + d * 14);                    /* il paralume taglia la luce verso l'alto */
        e = (x - FX) * A; fd = e * e + (y - FY) * (y - FY); fl = fireP / (1 + fd * 45);
        if (k === B_WALL || k === B_WAINS) {
          alb = 0.115 * gr;
          if (k === B_WAINS) { alb = 0.05 * gr * (Math.floor(x * 132) % 4 === 0 ? 0.55 : 1); if (y < 0.572) { alb = 0.09; } }      /* lo zoccolo di legno */
          if (y > 0.35 && y < 0.38 && x > 0.088 && x < 0.49) { lk = 0.45; }                       /* le ombre portate: sotto lo scaffale, di fianco al telefono, al tubo */
          if (x > 0.666 && x < 0.69 && y > 0.25 && y < 0.49) { lk = 0.5; }
          if (x > FX + 0.0115 && x < FX + 0.03 && y > 0.144 && y < 0.49) { lk = 0.6; }
        } else if (k === B_SHELF) {
          alb = 0.035; lk = 0.8;
        } else if (k === B_BOARD) {
          alb = 0.15 * (0.8 + 0.2 * gr); lk = 1.1;
        } else if (k === B_BOTT) {
          j = y < 0.176 ? 0 : (y < 0.256 ? 1 : 2); i = Math.floor((x - 0.1) / 0.0304); a = (x - 0.1) / 0.0304 - i;
          u = (0.176 + j * 0.08 - y) / (0.044 + 0.022 * h2(i, j + 40));
          c = BTINT[Math.floor(h2(i * 3 + 5, j * 17) * 3.99)];
          v = (u < 0.3 + 0.5 * h2(i + 9, j) ? 0.12 : 0.035);                                      /* fin dove arriva il liquido */
          hl = 0.5 + Math.max(-0.22, Math.min(0.22, (lx - x) * 1.6));
          if (Math.abs(a - hl) < 0.15) { v += 0.75 + 1.6 * Math.pow(noise(i * 3.1 + t * 0.6, j * 5.3 + 2), 6); }     /* il riflesso della lampada: si sposta con lei */
          v *= wl; er = v * c[0]; eg = v * c[1]; eb = v * c[2];
          if (u > 0.18 && u < 0.42 && h2(i, j + 7) > 0.45) { v = 0.22 * wl; er += v; eg += v * 0.8; eb += v * 0.5; }        /* l'etichetta */
        } else if (k === B_CLOCK) {
          dx = (x - 0.535) * A; dy = y - 0.15; e = Math.sqrt(dx * dx + dy * dy) / 0.03;
          alb = e > 0.8 ? 0.16 : 0.5;
          if (e <= 0.8) { u = dx * hs - dy * hc; v = dx * hc + dy * hs; if ((u > 0 && u < 0.022 && Math.abs(v) < 0.005) || (dx > 0 && dx < 0.013 && Math.abs(dy + dx * 0.4) < 0.005)) { alb = 0.04; } }
        } else if (k === B_PLATE) {
          alb = 0.42; if (y > 0.203 && y < 0.215 && h2(Math.floor(x * 66), 2) > 0.35) { alb = 0.12; }
        } else if (k === B_PHONE) {
          alb = 0.025; if (K[n - 1] !== k && K[n - 1] !== B_DIAL) { er = 0.3 * wl; eg = er * 0.72; eb = er * 0.42; } else if (K[n - C] !== k) { er = 0.14 * wl; eg = er * 0.72; eb = er * 0.42; }   /* bachelite: nera, coi fili di luce */
        } else if (k === B_DIAL) {
          dx = (x - 0.633) * A; dy = y - 0.33; alb = dx * dx + dy * dy < 0.00009 ? 0.04 : 0.36;
        } else if (k === B_PIPE) {
          a = y > 0.144 ? (x - FX + 0.0115) / 0.023 : 0.2; alb = 0.045 + 0.2 * Math.exp(-(a - 0.25) * (a - 0.25) * 30); lk = 0.9; fk = 0.3;
        } else if (k === B_STOVE) {
          a = (x - 0.715) / 0.095; alb = 0.035 * gr + 0.12 * Math.exp(-(a - 0.12) * (a - 0.12) * 80); fk = 0.5;
          if (y < 0.5) { alb = 0.14; }
          v = Math.max(0.74 - x, x - 0.785, 0) * A; e = Math.max(0.63 - y, y - 0.712, 0); v = fireP * 0.1 / (1 + (v * v + e * e) * 3000); er = v; eg = v * 0.36; eb = v * 0.1;    /* la ghisa intorno allo sportello */
        } else if (k === B_FIRE) {
          if (vuoto) { alb = 0.02; }
          else {
            v = fireP * (0.45 + 1.5 * noise(x * 60, y * 40 - t * 3)) * (0.5 + 0.9 * (y - 0.63) / 0.082);
            if (Math.floor(x * 132) % 2 === 0) { v *= 0.2; }                                      /* la griglia dello sportello */
            er = v * 1.6; eg = v * 0.75; eb = v * 0.2;
          }
        } else if (k === B_ZINC) {
          a = 0.6 + 0.4 * noise(x * 220, 1);                                                      /* lo zinco, spazzolato */
          alb = 0.22 * a; lk = 3;
          v = 1.5 * lampP * Math.exp(-((x - lx) * (x - lx)) / 0.0011) * a * (0.6 + 0.6 * (y - 0.585) / 0.042);      /* la lampada, a specchio */
          v += 0.1 * wl * noise(x * 40, 2);                                                       /* le bottiglie, più confuse */
          if (Math.abs(x - NX) < 0.06 && y < 0.6) { v *= 0.35; }                                  /* Nives ci si riflette scura */
          er = v; eg = v * 0.8; eb = v * 0.55;
          if (K[n + C] !== k) { er += 0.16 * wl + 0.05 * amb; eg += 0.12 * wl + 0.05 * amb; eb += 0.08 * wl + 0.06 * amb; }       /* lo spigolo */
          v = 0.2 * fl; er += v; eg += v * 0.4; eb += v * 0.12;
        } else if (k === B_FRONT) {
          alb = 0.09 * gr; lk = 0.9 * ss(0.627, 0.7, y); fk = 0.6;
          wl = lampP / (1 + (x - lx) * (x - lx) * 14);
          a = ((x - 0.04) % 0.102) / 0.102; if (a < 0.07 || a > 0.93) { alb *= 0.45; } else if (a < 0.14) { lk *= 1.6; }
        } else if (k === B_RAIL) {
          alb = 0.1; v = 0.5 * lampP * Math.exp(-((x - lx) * (x - lx)) / 0.006) + 0.08; er = v; eg = v * 0.7; eb = v * 0.3; fk = 4;
        } else if (k === B_GRAPPA) {
          v = (0.07 + (K[n - 1] !== k ? 0.9 : 0)) * wl * 2; er = v; eg = v * 0.95; eb = v * 0.85;
        } else if (k === B_NFACE) {
          alb = 0.45; lk = 2.6 * (0.5 + 0.5 * ss(0.44, 0.375, y)) * (0.7 + 0.6 * sat((x - NX + 0.04) / 0.08));    /* la luce le cade dall'alto */
          if (y > 0.428) { lk *= 0.45; }
          fk = 0.4;
        } else if (k === B_NHAIR) {
          alb = 0.03; if (K[n - C] !== k) { er = 0.3 * wl; eg = er * 0.68; eb = er * 0.36; }
        } else if (k === B_NBODY) {
          alb = vuoto ? 0.035 : 0.05; fk = 0.3;
          if (K[n - C] !== k && K[n - C] !== B_NFACE && K[n - C] !== B_NBIB) { er = 0.55 * wl; eg = er * 0.68; eb = er * 0.36; }   /* le spalle */
          else if (K[n + 1] !== k && K[n + 1] !== B_NBIB) { er = 0.1 * wl; eg = er * 0.68; eb = er * 0.36; }
          else if (vuoto && K[n - 1] !== k) { er = 0.012; eg = 0.016; eb = 0.024; }
        } else if (k === B_NBIB) {
          alb = 0.34 * (0.85 + 0.15 * gr); lk = 2.6 * ss(0.66, 0.47, y); fk = 0.3;
          dx = (x - gx) * A; dy = y - gy; if (dx * dx + dy * dy < 0.00022) { alb = 0.6; lk = 1.6; }                 /* lo strofinaccio */
        } else if (k === B_KBODY || k === B_KHAT) {
          alb = 0.022; lk = 0.5;
          if (K[n - 1] !== k && K[n - 1] !== B_PAPER && K[n - 1] !== B_KFACE) { er = 0.3 * fireP + 0.04 * lampP; eg = er * 0.42; eb = er * 0.14; }       /* il fuoco gli disegna un fianco */
          else if (K[n - C] !== k && K[n - C] !== B_PAPER && K[n - C] !== B_KFACE && K[n - C] !== B_KHAT) { er = 0.14 * lampP; eg = er * 0.7; eb = er * 0.4; }
        } else if (k === B_KFACE) {
          alb = 0.34; lk = 0.6; fk = 1.2 * (1 - 0.7 * sat((x - KX + 0.03) / 0.06)); if (y > 0.7) { fk = 0.8; }
          if (y < 0.7 && y > 0.648 && y < 0.659) { fk *= 0.35; }
        } else if (k === B_PAPER) {
          alb = 0.5 * (0.9 + 0.1 * gr); fk = 0.6; lk = 3.5;
          a = ((x - 0.826) % 0.0345) / 0.0345;
          if (y - ptop < 0.022) { if (y - ptop > 0.008 && h2(Math.floor(x * 44), 9) > 0.3) { alb *= 0.3; } }        /* la testata */
          else if (a > 0.14 && Math.floor(y * 88) % 2 === 0) { alb *= 0.5 + 0.2 * h2(Math.floor(x * 132), Math.floor(y * 88)); }   /* le colonne */
          if (Math.abs(x - KX) < 0.004) { alb *= 0.6; }
          alb *= 1 - 0.25 * sat((x - 0.822) / 0.143);
        } else if (k === B_TABLE) {
          alb = 0.14; lk = y < 0.9 ? 2.2 : 2.6; fk = 0.8;
          if (y > 0.872 && (y < 0.9 || y > 0.916)) { alb = 0.03; lk = 1; }
          if (vuoto) { er = 0.004; eg = 0.006; eb = 0.009; }
        } else if (k === B_CHAIR) {
          alb = 0.04; lk = 1;
          if (K[n - 1] !== k) { er = (vuoto ? 0.3 : 0.16) * lampP; eg = er * 0.68; eb = er * 0.36; }                                 /* il filo di luce dalla parte della lampada */
          if (K[n + 1] !== k) { if (vuoto) { er += 0.012; eg += 0.017; eb += 0.026; } else { v = 0.5 * fl; er += v; eg += v * 0.4; eb += v * 0.12; } }
        } else if (k === B_FLOOR) {
          z = 1 / (y - 0.5); xw = (x - 0.5) * z;
          a = xw * 4.2; e = a - Math.floor(a);
          alb = 0.085 * (0.6 + 0.4 * h2(Math.floor(a), 7)) * (0.6 + 0.4 * noise(xw * 30, z * 3));
          if (e < 0.06 || e > 0.95) { alb *= 0.35; }
          if (((z * 0.5 + h2(Math.floor(a), 2)) % 1) < 0.04) { alb *= 0.5; }
          wl = lampP * 1.3 * ss(0.835, 0.97, y) / (1 + (x - lx) * (x - lx) * 7);                                    /* la lampada arriva oltre il banco */
          dx = (x - FX) * A * 1.5; dy = (y - 0.86) * 2.4; fl = fireP * 1.5 / (1 + (dx * dx + dy * dy) * 38); fk = 1;
          /* le ombre: sotto i tavoli, al piede del banco e della stufa */
          if (x > 0.43 && x < 0.68 && y > 0.916) { lk = 0.35; fk = 0.4; ak = 0.5; }
          if (x > 0.75 && y > 0.872) { lk = 0.5; fk = 0.3; ak = 0.5; }
          if (y < 0.852 && x < 0.57) { lk = 0.2; ak = 0.4; }
          if (y < 0.845 && x > 0.7 && x < 0.83) { fk = 0.25; }
          /* il fuoco, lucido sulle assi */
          v = fireP * 0.1 * Math.exp(-((x - FX) * (x - FX)) / 0.0007) * Math.exp(-(y - 0.82) * 7) * (0.4 + noise(xw * 20, z * 4 + t)); er = v; eg = v * 0.4; eb = v * 0.12;
          /* a locale chiuso: la luce di fuori passa dalle imposte, a righe */
          if (vuoto) { v = 0.05 * ss(0.3, 0.75, Math.sin((x * 0.9 + y * 0.55) * 95)) * ss(0.46, 0.2, x - (y - 0.86) * 0.5) * ss(0.85, 0.9, y) * (0.85 + 0.15 * noise(t * 0.8, 5)); er += v * 0.6; eg += v * 0.8; eb += v * 1.1; }
        }
        r = alb * (amb * ak * aR + wl * lk + fl * fk) + er; g = alb * (amb * ak * aG + wl * lk * 0.68 + fl * fk * 0.4) + eg; b = alb * (amb * ak * aB + wl * lk * 0.34 + fl * fk * 0.12) + eb;
        /* la lampada appesa, che dondola: il filo, il paralume di latta, la lampadina */
        if (y < 0.135 && Math.abs(x - lx) < 0.07) {
          dx = (x - lx) * A; dy = y - LPY;
          if (y < 0.085) { if (Math.abs(x - LPX - (lx - LPX) * y / 0.085) < 0.0042) { r = 0.03; g = 0.026; b = 0.02; } }
          else if (y < 0.118 && Math.abs(dx) < 0.012 + (y - 0.085) * 1.1) { v = y > 0.106 ? 0.3 * lampP : 0.03; r = v; g = v * 0.7; b = v * 0.36; }
          else if (y >= 0.118 && y < 0.132 && Math.abs(dx) < 0.011) { v = 7 * lampP; r = v; g = v * 0.84; b = v * 0.52; }
        }
        R[n] = r; G[n] = g; B[n] = b;
        /* nell'aria: l'alone e il cono della lampada, e il fumo a strati che li attraversa */
        dx = (x - lx) * A; dy = y - LPY;
        strat = vuoto ? 0.28 + 0.14 * noise(x * 6 + t * 0.03, y * 9) : fbm(x * 2.4 + t * 0.05, y * 13 - t * 0.012);
        w = 0.03 + dy * 0.55; cone = dy > 0 ? Math.exp(-(dx * dx) / (w * w)) / (1 + dy * 3.5) : 0;
        v = lampP * (0.0005 / (d + 0.0004) + (0.03 + 0.2 * strat * strat) * cone * 0.6 + 0.045 * strat * strat * strat / (1 + d * 7));
        if (k === B_NFACE || k === B_NBIB || k === B_NHAIR || k === B_NBODY) { v *= 0.3; }
        F.AR[n] += v; F.AG[n] += v * 0.68; F.AB[n] += v * 0.33;
        if (!vuoto) {
          /* il fiato della stufa, e il fumo che perde dal tubo */
          if (k !== B_FIRE) { v = fireP * 0.0011 / (fd + 0.0022) * (k === B_PAPER || k === B_KBODY ? 0.4 : 1); F.AR[n] += v; F.AG[n] += v * 0.4; F.AB[n] += v * 0.12; }
          if (y < 0.5 && x > 0.66 && x < 0.9) { v = fumo(x, y, t, FX + 0.016, 0.49, -0.1, 0.36) * (0.025 + 0.5 * wl + 0.1 * fl); F.AR[n] += v; F.AG[n] += v * 0.72; F.AB[n] += v * 0.45; }
          /* il bicchiere che Nives asciuga */
          dx = (x - gx - 0.012) * A; dy = y - gy + 0.012; e = dx * dx + dy * dy;
          if (e < 0.003) { v = 0.000022 * lampP * (1.2 + Math.sin(t * 2.6)) / (e + 0.00003); F.AR[n] += v; F.AG[n] += v * 0.9; F.AB[n] += v * 0.7; }
        }
      }
    };
  }

  Film.add({ moloGiorno: moloGiorno, piazza: piazza(true), piazzaGiorno: piazza(false), bar: bar(false), barVuoto: bar(true) });
})();
