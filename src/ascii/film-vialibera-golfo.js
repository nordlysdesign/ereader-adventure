/* ==================================================================
   VIA LIBERA, STILE «FILM»: il golfo di Porto Scuro.
   È la scena modello: le altre sono fatte allo stesso modo.
   1. una mappa fissa (F.memo) dice che cosa c'è in ogni punto, dal più
      vicino al più lontano;
   2. un giro solo sulle celle dà a ogni cosa la sua luce: un colore di
      fondo quasi nero, più le luci della scena che cadono con la
      distanza, più i riflessi sul bagnato;
   3. le luci nell'aria (aloni, fasci) vanno in F.AR/AG/AB, e la
      pioggia le prende da lì.
   Varianti: il lampo regolare del faro, i segnali (due lampi e uno…),
   e la stessa veduta dalla finestra della camera 7.
   ================================================================== */
(function () {
  "use strict";
  var A = Film.ASPECT, h2 = Film.h2, noise = Film.noise, fbm = Film.fbm, sat = Film.sat, ss = Film.ss, mix = Film.mix;
  var YH = 0.5;                       /* l'orizzonte */
  var LX = 0.705, LY = 0.168;         /* la lanterna del faro */
  var BX = 0.215, BY = 0.31;          /* la lampadina del lampione */
  var VPX = 0.47;                     /* il punto di fuga delle assi */
  function ridge(x) { return YH - 0.012 - 0.15 * ss(0.36, 0.9, x) - 0.012 * noise(x * 14, 3) - 0.02 * ss(0.9, 1, x); }
  function coast(x) { return YH - 0.012 - 0.022 * noise(x * 7, 9) * ss(0.36, 0.0, x); }
  function pierTop(x) { return 0.775 - 0.05 * x; }
  /* Ada di spalle: cappotto, nuca, cappello di feltro */
  function ada(x, y) {
    var s = 0.3, lx = (x - 0.385) * A / s, ly = (y - 0.985) / s, w;
    if (ly > 0.1 || ly < -1) { return false; }
    if (ly > -0.74) { w = mix(0.165, 0.215, (ly + 0.74) / 0.84); if (ly < -0.66) { w *= ss(-0.75, -0.66, ly) * 0.35 + 0.65; } return Math.abs(lx) < w; }
    if (lx * lx + (ly + 0.8) * (ly + 0.8) * 0.8 < 0.0045) { return true; }
    if (Math.abs(ly + 0.862) < 0.014 && Math.abs(lx) < 0.155) { return true; }
    return ly < -0.862 && ly > -0.975 && Math.abs(lx) < 0.078 - 0.012 * ss(-0.9, -0.975, ly);
  }
  var SKY = 0, SEA = 1, LAND = 2, TOWER = 3, LANT = 4, DOME = 5, HOUSE = 6, WIN = 7, FAR = 8, PIER = 10, POLE = 11, BULB = 12, ADA = 13, BITT = 14, CASE = 15, WALL = 20, FRAME = 21;
  /* che cosa c'è in un punto, lontano: cielo, mare, promontorio, faro, casa del guardiano, il paese in fondo */
  function far(x, y) {
    var tw;
    if (y < YH) {
      tw = 0.0105 + 0.013 * ss(LY, ridge(LX), y);
      if (Math.abs(x - LX) < tw / A && y > LY + 0.018 && y < ridge(LX) + 0.004) { return TOWER; }
      if (Math.abs(x - LX) < 0.017 / A && y > LY - 0.02 && y <= LY + 0.018) { return LANT; }
      if (y > LY - 0.047 && y <= LY - 0.02 && Math.abs(x - LX) < (0.02 - (LY - 0.02 - y) * 0.7) / A) { return DOME; }
      if (x > 0.79 && x < 0.86 && y > ridge(0.825) - 0.04 && y < ridge(x) + 0.004) { return x > 0.805 && x < 0.822 && y > ridge(0.825) - 0.027 && y < ridge(0.825) - 0.011 ? WIN : HOUSE; }
      if (x > 0.78 && x < 0.87 && y > ridge(0.825) - 0.04 - (0.045 - Math.abs(x - 0.825)) * 0.55 && y <= ridge(0.825) - 0.04) { return HOUSE; }
      if (x > 0.34 && y > ridge(x)) { return LAND; }
      if (x <= 0.4 && y > coast(x)) { return FAR; }
      return SKY;
    }
    if (x > 0.3 && y < YH + 0.018 + 0.03 * ss(0.4, 1, x) + 0.006 * noise(x * 30, 1)) { return LAND; }
    return SEA;
  }
  /* dal molo: in primo piano il lampione, Ada, la valigia, la bitta, le assi */
  function fromPier(x, y) {
    var dxb = (x - BX) * A, dyb = y - BY, k;
    if (dxb * dxb + dyb * dyb < 0.00013) { return BULB; }
    if (ada(x, y)) { return ADA; }
    if (x > 0.515 && x < 0.585 && y > 0.875 && y < 0.965) { return CASE; }
    if (Math.abs(x - 0.163) < 0.0045 && y > 0.3 && y < pierTop(x) + 0.03) { return POLE; }
    if (y > 0.292 && y < 0.303 && x > 0.163 && x < 0.225 && Math.abs(y - (0.3 - (x - 0.163) * 0.1)) < 0.0045) { return POLE; }
    if (y > 0.292 && y < 0.305 && x > 0.196 && x < 0.236) { return POLE; }
    k = (x - 0.635) * A;
    if (y > 0.725 && y < 0.79 && Math.abs(k) < 0.017 + 0.004 * ss(0.74, 0.725, y)) { return BITT; }
    if (y > pierTop(x) && x < 0.7 + (y - 0.74) * 0.62) { return PIER; }
    return far(x, y);
  }
  /* dalla finestra della camera: il muro, il telaio con la croce, e fuori il golfo (un po' più stretto) */
  var WX0 = 0.2, WX1 = 0.86, WY0 = 0.1, WY1 = 0.72;
  function fromWindow(x, y) {
    if (x < WX0 || x > WX1 || y < WY0 || y > WY1) { return (x > WX0 - 0.018 && x < WX1 + 0.018 && y > WY0 - 0.014 && y < WY1 + 0.03) ? FRAME : WALL; }
    if (Math.abs(x - (WX0 + WX1) / 2) < 0.008 || Math.abs(y - (WY0 + WY1) / 2) < 0.006) { return FRAME; }
    return far(x, y);
  }
  /* quando è acceso il faro: il lampo regolare (uno ogni cinque secondi), oppure un segnale di a lampi e b lampi */
  function flash(t, code) {
    var k, T, u, i;
    if (!code) { k = t % 5; return k < 0.7 ? Math.sin(k / 0.7 * Math.PI) : 0; }
    T = (code[0] + code[1]) * 0.9 + 0.9 + 2.6; u = t % T;
    for (i = 0; i < code[0]; i++) { if (u >= i * 0.9 && u < i * 0.9 + 0.45) { return Math.sin((u - i * 0.9) / 0.45 * Math.PI); } }
    u -= code[0] * 0.9 + 0.9;
    for (i = 0; i < code[1]; i++) { if (u >= i * 0.9 && u < i * 0.9 + 0.45) { return Math.sin((u - i * 0.9) / 0.45 * Math.PI); } }
    return 0;
  }

  function golfo(code, win) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo(win ? "golfo.finestra" : "golfo.molo", win ? fromWindow : fromPier), fl = flash(t, st.code || code), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y;
      var n, x, y, k, r, g, b, v, dx, dy, d, z, xw, w, wave, spark, lampV, beamV, fog, cloud, wet, tw, a, e, glit;
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
        /* la luce del lampione nell'aria: l'alone, e il cono sotto la lampadina */
        lampV = 0;
        if (!win) {
          dx = (x - BX) * A; dy = y - BY; d = dx * dx + dy * dy; lampV = 0.00055 / (d + 0.0004);
          if (dy > 0) { w = 0.014 + dy * 0.36; lampV += 0.2 * Math.exp(-(dx * dx) / (w * w)) / (1 + dy * 7); }
        }
        /* il lampo del faro nella foschia: un alone, e una lama orizzontale */
        dx = (x - LX) * A; dy = y - LY; d = dx * dx + dy * dy;
        fog = 0.55 + 0.9 * fbm(x * 5 - t * 0.05, y * 7 + t * 0.03);
        beamV = (fl * (0.0045 / (d + 0.004) + 0.4 * Math.exp(-(dy * dy) / (0.0002 + dx * dx * 0.012)) / (1 + Math.abs(dx) * 3.5)) + 0.00012 / (d + 0.0003)) * fog;

        if (k === SKY) {
          cloud = ss(0.3, 0.75, fbm(x * 2.6 + t * 0.012, y * 5.5 - t * 0.004));
          v = mix(0.008, 0.028, y / YH) + cloud * (0.02 + 0.034 * y / YH);
          v += cloud * beamV * 0.35 + cloud * 0.02 * Math.exp(-(x - 0.1) * (x - 0.1) * 14) * ss(0.2, YH, y);     /* le nuvole basse prendono il lampo, e le luci del paese */
          r = v * 0.62; g = v * 0.78; b = v * 1.08;
          v = 0.04 * Math.exp(-(YH - y) * 22); r += v * 0.5; g += v * 0.6; b += v * 0.75;                          /* la foschia sull'orizzonte */
        } else if (k === FAR) {
          v = 0.006; r = v; g = v * 1.1; b = v * 1.4;
          e = Math.floor(x * 70);
          if (h2(e, 3) > 0.72 && Math.abs(y - (YH - 0.014 - 0.012 * h2(e, 5))) < 0.5 / F.rows + 0.002) { v = 0.5 + 0.5 * noise(t * 2 + e, e); r += 1.1 * v; g += 0.62 * v; b += 0.22 * v; }
        } else if (k === LAND) {
          v = 0.007 + 0.012 * noise(x * 60, y * 90) * ss(YH - 0.2, YH + 0.03, y);
          a = ss(0.03, 0.0, y - ridge(x)); v += a * (0.035 + beamV * 0.5);          /* la cresta prende il lampo */
          r = v * 0.8; g = v * 0.95; b = v * 1.15;
          if (y > YH) { v = 0.02 * noise(x * 40 + t * 0.5, y * 60); r += v; g += v * 1.1; b += v * 1.3; }
        } else if (k === TOWER) {
          tw = Math.floor((y - LY) / 0.036) % 2;
          a = 0.5 + 0.5 * ((x - LX) * A / 0.02);                                   /* un cilindro: più chiaro da una parte */
          v = (tw ? 0.06 : 0.6) * (0.07 + 0.1 * (1 - a) + 0.2 * Math.exp(-(y - LY) * 14) + 0.3 * fl);
          r = v * 0.95; g = v; b = v * 1.08;
        } else if (k === LANT) {
          v = 0.5 + 6 * fl; if (Math.abs(((x - LX) * A / 0.017 * 2) % 1) < 0.12) { v *= 0.4; }
          r = v; g = v * 0.86; b = v * 0.58;
        } else if (k === DOME) {
          v = 0.03 + 0.1 * fl; r = v; g = v; b = v * 1.1;
        } else if (k === HOUSE) {
          v = 0.012 + 0.03 * fl; r = v; g = v; b = v * 1.15;
        } else if (k === WIN) {
          v = 1.3 * (0.85 + 0.15 * noise(t * 1.7, 4)); r = v; g = v * 0.6; b = v * 0.2;
        } else if (k === SEA) {
          z = 1 / (y - YH + 0.006); xw = (x - VPX) * z;
          wave = fbm(xw * 2.2 + t * 0.12, z * 1.3 + t * 0.55);
          spark = Math.pow(sat(noise(xw * 9 + t * 0.8, z * 5 - t * 1.6)), 4);
          v = 0.01 + 0.07 * wave * wave * ss(YH, YH + 0.2, y) + 0.03 * spark * ss(YH, YH + 0.3, y) + 0.02 * Math.exp(-(y - YH) * 30);
          r = v * 0.45; g = v * 0.72; b = v * 1.1;
          /* il sentiero di luce sotto il faro: più largo e più rotto venendo avanti */
          w = 0.01 + (y - YH) * 0.22; dx = x - LX + 0.02 * (wave - 0.5) * (1 + (y - YH) * 8);
          glit = Math.exp(-(dx * dx) / (w * w)) * (0.25 + 2.2 * spark) * (0.1 + 1.6 * fl) * Math.exp(-(y - YH) * 2.2);
          r += glit; g += glit * 0.84; b += glit * 0.55;
          v = beamV * 0.22 * (0.4 + spark * 2); r += v; g += v * 0.9; b += v * 0.7;
          /* le luci del paese che colano nell'acqua, e la finestra del guardiano */
          e = Math.floor(x * 70); if (x < 0.36 && h2(e, 3) > 0.72) { v = 0.28 * Math.exp(-(y - YH) * 22) * (0.4 + spark * 3); r += v; g += v * 0.6; b += v * 0.22; }
          dx = x - 0.813; if (y > YH + 0.03) { v = 0.2 * Math.exp(-(dx * dx) / 0.00012) * Math.exp(-(y - YH - 0.03) * 14) * (0.3 + spark * 3); r += v; g += v * 0.6; b += v * 0.2; }
        } else if (k === PIER) {
          z = 1 / (y - YH + 0.02); xw = (x - VPX) * z;
          /* le assi: corrono verso il punto di fuga, con le fughe scure e le teste delle tavole */
          a = xw * 3.1; e = a - Math.floor(a);
          v = (0.55 + 0.45 * h2(Math.floor(a), 7)) * (0.5 + 0.5 * noise(xw * 40, z * 2.5));
          if (e < 0.07 || e > 0.95) { v *= 0.25; }
          if (((z * 0.42 + h2(Math.floor(a), 2)) % 1) < 0.03) { v *= 0.4; }
          /* la luce del lampione sulle assi: cade con la distanza dal piede del palo */
          dx = (x - 0.2) * A * (1 + (0.9 - y) * 1.6); dy = (y - 0.83) * 2.3; a = 1 / (1 + (dx * dx + dy * dy) * 75);
          wet = 0.35 + 0.65 * noise(xw * 6, z * 1.1);
          r = v * (0.01 + a * 0.7); g = v * (0.014 + a * 0.43); b = v * (0.022 + a * 0.17);
          /* il bagnato riflette la lampadina: una striscia lunga sotto il lampione */
          dx = x - BX + 0.01 * (noise(z * 3, t * 0.4) - 0.5); w = 0.012 + (y - pierTop(x)) * 0.05;
          glit = Math.exp(-(dx * dx) / (w * w)) * wet * 1.5 * ss(pierTop(x), pierTop(x) + 0.03, y) * Math.exp(-(y - 0.8) * 2.4);
          r += glit; g += glit * 0.66; b += glit * 0.28;
          v = wet * 0.05 * fl * (0.5 + noise(xw * 20, z * 4)); r += v; g += v * 0.9; b += v * 0.7;     /* e il faro, più debole */
          /* l'ombra di Ada, lunga, che scappa dal lampione */
          dx = x - (0.385 + (y - 0.985) * -0.55); if (y > 0.93 && Math.abs(dx) < 0.06 && x > 0.385) { r *= 0.35; g *= 0.35; b *= 0.4; }
        } else if (k === POLE) {
          a = Math.exp(-((y - BY) * (y - BY)) / 0.004); v = 0.02 + 0.5 * a; r = v; g = v * 0.75; b = v * 0.5;
        } else if (k === BULB) {
          v = 7; r = v; g = v * 0.82; b = v * 0.5;
        } else if (k === ADA || k === CASE || k === BITT) {
          /* controluce: nera, col filo d'ambra dalla parte del lampione, e dall'altra il freddo del faro */
          a = K[n - 1] !== k ? 1 : 0; if (k === BITT) { a = K[n - 1] !== k || K[n - F.cols] !== k ? 0.5 : 0; }
          v = 0.006 + a * (k === ADA ? 0.5 + 0.5 * ss(1, 0.55, y) : 0.4);
          r = v; g = v * 0.66; b = v * 0.34;
          if (k === ADA && K[n + 1] !== k) { e = 0.03 + 0.08 * fl; r += e * 0.8; g += e * 0.9; b += e * 1.2; }
        } else if (k === WALL) {
          /* la camera, al buio: la carta da parati si indovina appena, e prende il lampo vicino alla finestra */
          dx = Math.max(WX0 - x, x - WX1, 0); dy = Math.max(WY0 - y, y - WY1, 0);
          v = 0.004 + 0.004 * noise(x * 50, y * 8) + (0.012 + 0.05 * fl) * Math.exp(-(dx + dy) * 9);
          r = v * 0.8; g = v * 0.9; b = v * 1.2;
          /* le tende, ai lati */
          if ((x < WX0 - 0.018 && x > WX0 - 0.1) || (x > WX1 + 0.018 && x < WX1 + 0.1)) { v = (0.012 + 0.05 * fl) * (0.5 + 0.5 * Math.sin(x * 260 + Math.sin(t * 0.5 + y * 3) * 0.6)) * ss(0.86, 0.7, y) * (y > WY0 - 0.03 ? 1 : 0); r += v * 0.9; g += v; b += v * 1.2; }
        } else if (k === FRAME) {
          v = 0.014 + 0.05 * fl; r = v; g = v; b = v * 1.15;
        }
        R[n] = r; G[n] = g; B[n] = b;
        /* le luci nell'aria: il lampione davanti a tutto (meno su Ada), il faro solo dietro il primo piano */
        if (k < PIER) { F.AR[n] += beamV; F.AG[n] += beamV * 0.88; F.AB[n] += beamV * 0.64; }
        if (lampV && k !== BULB) { a = k === ADA || k === CASE ? 0.25 : 1; F.AR[n] += lampV * a; F.AG[n] += lampV * 0.66 * a; F.AB[n] += lampV * 0.3 * a; }
      }
      if (!st.sereno) { if (win) { F.rain(t, { x0: WX0, x1: WX1, y0: WY0, y1: WY1 }); } else { F.rain(t); } }
    };
  }

  Film.add({ faro: golfo(null, false), finestra: golfo(null, true), finestra21: golfo([2, 1], true),
    tx13: golfo([1, 3], false), tx21: golfo([2, 1], false), tx22: golfo([2, 2], false), tx31: golfo([3, 1], false) });
})();
