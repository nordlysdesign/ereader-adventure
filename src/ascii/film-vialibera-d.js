/* ==================================================================
   VIA LIBERA, STILE «FILM»: Punta Cieca.
   Il sentiero del faro (notte e giorno), il faro visto da sotto
   (notte e giorno), la sala della lanterna, la Cala del Morto e la
   stessa cala nel marzo del 1944.
   Fatte come il golfo: una mappa fissa (F.memo) dice che cosa c'è in
   ogni punto, un giro solo sulle celle dà a ogni cosa la sua luce, le
   luci nell'aria vanno in F.AR/AG/AB.
   ================================================================== */
(function () {
  "use strict";
  var A = Film.ASPECT, h2 = Film.h2, noise = Film.noise, fbm = Film.fbm, sat = Film.sat, ss = Film.ss, mix = Film.mix, PI = Math.PI;

  /* il lampo regolare del faro: uno ogni cinque secondi */
  function lampo(t) { var k = t % 5; return k < 0.7 ? Math.sin(k / 0.7 * PI) : 0; }
  function impulso(u) { return u > 0 && u < 0.7 ? Math.sin(u / 0.7 * PI) : 0; }
  function frac(v) { return v - Math.floor(v); }
  /* una stella: poche celle, che tremano ognuna per conto suo */
  function stella(n, t) { var h = h2(n, 91); return h > 0.985 ? (h - 0.985) / 0.015 * (0.55 + 0.45 * Math.sin(t * (1.5 + 4 * h2(n, 5)) + h * 400)) : 0; }
  /* un uomo in piedi: 0 niente, 1 il corpo (cappotto, gambe), 2 la testa e il cappello.
     cx, base: dove poggia; h: quanto è alto; hat: 0 a capo scoperto, 1 feltro, 2 kepi */
  function uomo(x, y, cx, base, h, hat) {
    var lx = (x - cx) * A / h, ly = (y - base) / h, w, dy;
    if (ly > 0 || ly < -1.03 || lx > 0.2 || lx < -0.2) { return 0; }
    if (ly > -0.3) { return Math.abs(Math.abs(lx) - 0.05) < 0.042 ? 1 : 0; }
    if (ly > -0.78) { return Math.abs(lx) < mix(0.155, 0.125, (ly + 0.78) / 0.48) ? 1 : 0; }
    if (ly > -0.845) { return Math.abs(lx) < mix(0.05, 0.155, ss(-0.845, -0.78, ly)) ? 1 : 0; }
    dy = ly + 0.895;
    if (lx * lx + dy * dy < 0.0036) { return 2; }
    if (hat === 1) { if (Math.abs(ly + 0.948) < 0.013 && Math.abs(lx) < 0.11) { return 2; } if (ly < -0.948 && ly > -1.02 && Math.abs(lx) < 0.064) { return 2; } }
    if (hat === 2) { if (ly < -0.935 && ly > -1.01 && Math.abs(lx) < 0.066) { return 2; } if (Math.abs(ly + 0.938) < 0.012 && lx < 0 && lx > -0.115) { return 2; } }
    return 0;
  }
  /* un gabbiano: un segno scuro contro il cielo, con le ali che battono */
  function gabbiano(F, gx, gy, flap, v) {
    var i, ci = Math.round(gx * F.cols), cj, n;
    for (i = -3; i <= 3; i++) {
      cj = Math.round(gy * F.rows - Math.abs(i) * 0.45 * flap); if (ci + i < 0 || ci + i >= F.cols || cj < 0 || cj >= F.rows) { continue; }
      n = cj * F.cols + ci + i; F.R[n] = v; F.G[n] = v; F.B[n] = v * 1.1;
    }
  }

  /* ================= IL SENTIERO DEL FARO ================= */
  var S_YH = 0.44, S_LX = 0.6, S_LY = 0.105, S_TB = 0.325;
  var S_SKY = 0, S_SEA = 1, S_FARC = 2, S_TOWER = 3, S_LANT = 4, S_DOME = 5, S_GALL = 6, S_CLIFF = 10, S_LAND = 11, S_PATH = 12, S_WALL = 13, S_HOUSE = 14, S_ROOF = 15, S_DOOR = 16, S_SEAL = 17, S_WIN = 18, S_TRUNK = 19;
  /* quanto si è vicini: 0 in cima, ai piedi del faro; 1 in primo piano */
  function sS(y) { return sat((y - S_TB) / (1 - S_TB)); }
  function sEdge(y) { var s = sS(y); return 0.46 - 0.4 * Math.pow(s, 0.85) + 0.02 * (noise(y * 11, 4) - 0.5) * s; }
  function sPath(y) { var s = sS(y); return 0.6 + 0.09 * Math.sin(s * 5) * Math.sqrt(s) * (1 - 0.5 * s) - 0.1 * s; }
  function sHill(x) { return S_TB + 0.01 * ss(0.6, 0.46, x) + 0.04 * ss(0.64, 1, x) + 0.006 * noise(x * 22, 2); }
  /* le tamerici: [piede x, y, cima x, y, centro della chioma x, y, raggi lungo il vento e di traverso, spessore del tronco] */
  var S_TREES = [[0.11, 1.02, 0.23, 0.68, 0.33, 0.6, 0.23, 0.115, 0.016], [0.452, 0.52, 0.47, 0.462, 0.497, 0.438, 0.058, 0.028, 0.004], [0.88, 1.02, 0.95, 0.8, 1.0, 0.73, 0.15, 0.09, 0.012], [0.665, 0.475, 0.676, 0.43, 0.7, 0.412, 0.05, 0.024, 0.0035]];
  function sTrunk(x, y) {
    var i, T, u, xc;
    for (i = 0; i < S_TREES.length; i++) {
      T = S_TREES[i]; u = (T[1] - y) / (T[1] - T[3]); if (u < 0 || u > 1.15) { continue; }
      xc = T[0] + (T[2] - T[0]) * u * u;
      if (Math.abs(x - xc) * A < T[8] * (1.3 - 0.7 * u)) { return true; }
      /* un ramo che si stacca a metà */
      if (u > 0.55 && Math.abs(x - (xc + (u - 0.55) * (T[2] - T[0]) * 1.5)) * A < T[8] * 0.5) { return true; }
    }
    return false;
  }
  /* la chioma: una densità, più alta dentro, sfilacciata lungo il vento. Il vento la muove cambiando la soglia */
  function sFronda(x, y) {
    var i, T, dx, dy, u, v, d, q = 0, f, n, c = Math.cos(0.38), s = Math.sin(0.38);
    for (i = 0; i < S_TREES.length; i++) {
      T = S_TREES[i]; dx = (x - T[4]) * A; dy = y - T[5]; u = dx * c - dy * s; v = dx * s + dy * c;
      d = 1 - (u * u) / (T[6] * T[6]) - (v * v) / (T[7] * T[7]); if (d <= 0) { continue; }
      f = 0.2 / T[6]; n = 0.6 * noise(u * 22 * f + i * 9, v * 105 * f) + 0.4 * noise(u * 55 * f + 3, v * 230 * f + i);
      q = Math.max(q, Math.sqrt(d) * (0.58 + 0.75 * n));
    }
    return q;
  }
  function sMap(x, y) {
    var s, e, tw, dxl = (x - S_LX) * A, pw;
    if (sTrunk(x, y)) { return S_TRUNK; }
    /* la casa bassa di pietra, a destra: tetto, muro, porta coi sigilli, finestra */
    if (x > 0.665 && x < 0.995 && y > 0.452 + Math.abs(x - 0.83) * 0.36 && y <= 0.52) { return S_ROOF; }
    if (x > 0.915 && x < 0.94 && y > 0.435 && y <= 0.5) { return S_ROOF; }
    if (x > 0.68 && x < 0.98 && y > 0.52 && y < 0.655) {
      if (x > 0.772 && x < 0.823 && y > 0.555) { return Math.abs(Math.abs((x - 0.7975) / 0.0255) - Math.abs((y - 0.605) / 0.05)) < 0.2 ? S_SEAL : S_DOOR; }
      if (x > 0.885 && x < 0.94 && y > 0.557 && y < 0.61) { return S_WIN; }
      return S_HOUSE;
    }
    /* il faro, in cima */
    if (y < sHill(S_LX) + 0.004) {
      tw = 0.0115 + 0.012 * ss(S_LY, S_TB, y);
      if (Math.abs(dxl) < tw && y > S_LY + 0.03) { return S_TOWER; }
      if (Math.abs(dxl) < 0.027 && y > S_LY + 0.02 && y <= S_LY + 0.03) { return S_GALL; }
      if (Math.abs(dxl) < 0.018 && y > S_LY - 0.022 && y <= S_LY + 0.02) { return S_LANT; }
      if (y > S_LY - 0.052 && y <= S_LY - 0.022 && Math.abs(dxl) < 0.022 - (S_LY - 0.022 - y) * 0.7) { return S_DOME; }
    }
    s = sS(y); e = sEdge(y);
    if (y > S_TB - 0.012) {
      if (x > e && y > sHill(x)) {
        if (x < e + 0.006 + 0.03 * s && !(s > 0.5 && s < 0.63)) { return S_WALL; }
        pw = 0.008 + 0.13 * Math.pow(s, 1.4);
        if (Math.abs(x - sPath(y)) < pw) { return S_PATH; }
        return S_LAND;
      }
      if (x > e - (0.012 + 0.085 * s) && x <= e && y > S_TB + 0.012) { return S_CLIFF; }
    }
    if (y < S_YH) { return x < 0.3 && y > S_YH - 0.01 - 0.02 * noise(x * 9, 5) * ss(0.3, 0.04, x) ? S_FARC : S_SKY; }
    return S_SEA;
  }
  /* quanto si è lontani dal piede dello strapiombo (per la schiuma) */
  function sPiede(x, y) { var s = sS(y); return y < S_TB + 0.012 ? 1 : sEdge(y) - (0.012 + 0.085 * s) - x; }

  function strada(day) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo("strada.mappa", sMap), Q = F.memo("strada.fronda", sFronda), D = F.memo("strada.piede", sPiede), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, cols = F.cols;
      var ser = !!st.sereno, fl = day ? 0 : lampo(t), n, x, y, k, r, g, b, v, s, dx, dy, d, lit, thr, thin, beamV, fog, cloud, z, xw, wave, spark, tex, a, e, w, pud, px, bx, by, c, f;
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; s = sS(y); beamV = 0;
        lit = (fl + 0.035) * (0.14 + 0.86 / (1 + s * s * 7));                    /* il lampo sul terreno: forte in cima, più debole venendo avanti */
        thr = 0.56 + 0.06 * Math.sin(t * 2.1 + x * 13 + y * 7) + 0.04 * Math.sin(t * 4.7 + x * 31 - y * 11);
        if (Q[n] > thr) {
          /* le fronde: nere, sfilacciate; ai bordi sono rade e prendono la luce */
          thin = 1 - sat((Q[n] - thr) * 5);
          if (day) { v = 0.012 + 0.045 * thin * h2(n, 3); r = v * 0.92; g = v * 1.05; b = v * 0.9; }
          else { v = 0.003 + 0.012 * thin; r = v * 0.7; g = v * 0.9; b = v * 1.2; v = lit * (0.05 + 0.34 * thin) * (0.5 + h2(n, 3)); r += v; g += v * 0.88; b += v * 0.62; }
          R[n] = r; G[n] = g; B[n] = b; continue;
        }
        if (!day && k < S_CLIFF && y < 0.52) {
          dx = (x - S_LX) * A; dy = y - S_LY; d = dx * dx + dy * dy;
          fog = 0.55 + 0.9 * fbm(x * 5 - t * 0.05, y * 7 + t * 0.03);
          beamV = (fl * (0.006 / (d + 0.004) + 0.45 * Math.exp(-(dy * dy) / (0.00025 + dx * dx * 0.014)) / (1 + Math.abs(dx) * 3.2)) + 0.00015 / (d + 0.0003)) * fog;
        }
        if (k === S_SKY) {
          if (day) {
            cloud = fbm(x * 2.4 + t * 0.022, y * 6 - t * 0.005);
            v = 0.09 + 0.27 * ss(0.25, 0.75, cloud) + 0.07 * ss(0.1, S_YH, y);
            r = v * 0.94; g = v * 0.98; b = v * 1.04;
          } else {
            cloud = ss(0.3, 0.75, fbm(x * 2.6 + t * 0.012, y * 5.5 - t * 0.004)) * (ser ? 0.25 : 1);
            v = mix(0.008, 0.028, y / S_YH) + cloud * (0.02 + 0.034 * y / S_YH);
            v += cloud * beamV * 0.35 + cloud * 0.016 * Math.exp(-(x - 0.1) * (x - 0.1) * 14) * ss(0.2, S_YH, y);
            r = v * 0.62; g = v * 0.78; b = v * 1.08;
            v = 0.04 * Math.exp(-(S_YH - y) * 22); r += v * 0.5; g += v * 0.6; b += v * 0.75;
            if (ser) { v = stella(n, t) * 0.5 * (1 - cloud * 2); if (v > 0) { r += v * 0.85; g += v * 0.92; b += v; } }
          }
        } else if (k === S_FARC) {
          /* la costa di là dal golfo, con le luci del paese */
          if (day) { v = 0.2; r = v * 0.92; g = v * 0.97; b = v * 1.04; } else { v = 0.006; r = v; g = v * 1.1; b = v * 1.4; }
          e = Math.floor(x * 70);
          if (h2(e, 3) > (day ? 0.86 : 0.78) && Math.abs(y - (S_YH - 0.011 - 0.008 * h2(e, 5))) < 0.5 / F.rows + 0.002) { v = (day ? 0.55 : 1) * (0.5 + 0.5 * noise(t * 2 + e, e)); r += 1.1 * v; g += 0.62 * v; b += 0.22 * v; }
        } else if (k === S_SEA) {
          z = 1 / (y - S_YH + 0.012); xw = (x - 0.15) * z;
          wave = fbm(xw * 2.2 + t * 0.12, z * 1.3 + t * 0.5);
          spark = Math.pow(sat(noise(xw * 9 + t * 0.8, z * 5 - t * 1.6)), 4);
          /* la schiuma al piede dello strapiombo: va e viene */
          f = 0; d = D[n]; w = (0.012 + 0.035 * s) * (0.65 + 0.35 * Math.sin(t * 0.9 + y * 9));
          if (d < w) { f = ss(w, 0, d) * (0.35 + 0.65 * noise(x * 55, y * 45 - t * 0.5)); }
          if (day) {
            v = 0.06 + 0.12 * wave * wave + 0.22 * spark * ss(S_YH, S_YH + 0.25, y) + 0.45 * f;
            v = mix(v, 0.2, Math.exp(-(y - S_YH) * 18) * 0.85);                 /* la foschia mangia l'orizzonte */
            r = v * 0.8; g = v * 0.93; b = v * 1.04;
            e = Math.floor(x * 70); if (x < 0.3 && h2(e, 3) > 0.86) { v = 0.1 * Math.exp(-(y - S_YH) * 70) * (0.4 + spark * 3); r += v; g += v * 0.6; b += v * 0.22; }
          } else {
            v = 0.014 + 0.085 * wave * wave * ss(S_YH, S_YH + 0.2, y) + 0.04 * spark * ss(S_YH, S_YH + 0.3, y) + 0.025 * Math.exp(-(y - S_YH) * 30) + f * (0.1 + 0.3 * fl);
            r = v * 0.45; g = v * 0.72; b = v * 1.1;
            v = (beamV * 0.22 + fl * 0.02) * (0.4 + spark * 2); r += v; g += v * 0.9; b += v * 0.7;
            e = Math.floor(x * 70); if (x < 0.3 && h2(e, 3) > 0.78) { v = 0.22 * Math.exp(-(y - S_YH) * 60) * (0.4 + spark * 3); r += v; g += v * 0.6; b += v * 0.22; }
          }
        } else if (k === S_CLIFF) {
          /* la parete che cade: strati di roccia, più buia verso il basso */
          tex = noise(x * 40 + y * 10, y * 34); a = sat(-D[n] / (0.012 + 0.085 * s));       /* 0 al piede, 1 sotto l'orlo */
          if (day) { v = (0.04 + 0.1 * tex) * (0.45 + 0.55 * a); v = mix(v, 0.2, 0.5 * ss(0.5, 0, s)); r = v * 1.0; g = v * 0.98; b = v * 0.95; }
          else { v = (0.006 + 0.018 * tex) * (0.4 + 0.6 * a) + lit * 0.03 * tex * a; r = v * 0.8; g = v * 0.95; b = v * 1.2; }
        } else if (k === S_LAND) {
          /* erba bassa e terra, pettinate dal vento */
          tex = noise(x * 60 + t * 0.5, y * 90);
          a = y > 0.655 && y < 0.7 && x > 0.67 && x < 0.99 ? 0.45 + 0.55 * ss(0.655, 0.7, y) : 1;    /* l'ombra ai piedi della casa */
          if (day) {
            v = (0.06 + 0.075 * tex) * a; v = mix(v, 0.19, 0.6 * ss(0.5, 0, s));
            r = v * 0.95; g = v * 1.04; b = v * 0.86;
          } else {
            v = (0.018 + 0.035 * tex) * a; r = v * 0.75; g = v * 0.95; b = v * 1.15;
            v = lit * (0.035 + 0.11 * tex) * a + ss(0.03, 0, y - sHill(x)) * (0.025 + 0.25 * fl); r += v; g += v * 0.9; b += v * 0.68;
          }
        } else if (k === S_PATH) {
          /* terra battuta e sassi; nelle carreggiate l'acqua */
          c = 0.35 + s; tex = noise(x * 70 / c, y * 120 / c);
          px = (x - sPath(y)) / (0.008 + 0.13 * Math.pow(s, 1.4));
          pud = s > 0.12 ? ss(0.62, 0.72, noise(x * 30 / c + 4, y * 85 / c)) * ss(0.95, 0.6, Math.abs(px)) : 0;
          a = 1 - 0.3 * Math.exp(-(Math.abs(px) - 0.45) * (Math.abs(px) - 0.45) * 60);
          if (day) {
            v = (0.2 + 0.16 * tex) * a; v = mix(v, 0.3, 0.5 * ss(0.4, 0, s));
            r = v * 1.04; g = v; b = v * 0.9;
            if (pud > 0) { v = 0.4 + 0.06 * noise(x * 60, y * 60 + t); r = mix(r, v * 0.94, pud); g = mix(g, v * 0.98, pud); b = mix(b, v * 1.05, pud); }
          } else {
            v = (0.065 + 0.07 * tex) * a; r = v * 0.7; g = v * 0.9; b = v * 1.2;
            v = lit * (0.1 + 0.2 * tex) * a; r += v; g += v * 0.88; b += v * 0.64;
            if (pud > 0) {
              e = ser ? 0.8 : 0.4 + 0.6 * noise(x * 90, y * 90 + t * 3);       /* la pioggia rompe lo specchio */
              v = pud * (0.07 + 0.03 * e); r += v * 0.6; g += v * 0.8; b += v * 1.1;
              v = pud * lit * 1.3 * e; r += v; g += v * 0.9; b += v * 0.7;
            }
          }
        } else if (k === S_WALL) {
          /* il muretto a secco sull'orlo */
          c = 0.4 + s; bx = Math.floor(x * 60 / c); by = Math.floor(y * 64 / c); tex = 0.35 + 0.65 * h2(bx, by);
          a = K[n - cols] !== S_WALL ? 1 : 0;
          if (day) { v = 0.07 + 0.13 * tex + a * 0.08; v = mix(v, 0.24, 0.5 * ss(0.45, 0, s)); r = v * 1.02; g = v; b = v * 0.95; }
          else { v = 0.03 * tex + a * 0.05; r = v * 0.8; g = v * 0.95; b = v * 1.2; v = lit * (0.1 * tex + a * 0.3); r += v; g += v * 0.88; b += v * 0.64; }
        } else if (k === S_TOWER) {
          a = 0.5 + 0.5 * ((x - S_LX) * A / 0.022); e = Math.floor((y - S_LY - 0.03) / 0.034) % 2;
          if (day) { v = (e ? 0.045 : 0.5) * (0.62 + 0.38 * (1 - a)) * (1 - 0.3 * Math.exp(-(y - S_LY - 0.03) * 60)); v = mix(v, 0.3, 0.3); r = v * 0.97; g = v; b = v * 1.04; }
          else { v = (e ? 0.06 : 0.6) * (0.06 + 0.1 * (1 - a) + 0.2 * Math.exp(-(y - S_LY) * 14) + 0.3 * fl); r = v * 0.95; g = v; b = v * 1.08; }
        } else if (k === S_LANT) {
          a = Math.abs(frac((x - S_LX) * A / 0.012 + 0.5) - 0.5) < 0.12 ? 0.35 : 1;
          if (day) { v = 0.16 * a; r = v * 0.9; g = v; b = v * 1.08; v = 0.7 * a * Math.exp(-((x - S_LX) * A) * ((x - S_LX) * A) / 0.00006) * (0.8 + 0.2 * noise(t * 1.3, 2)); r += v; g += v * 0.66; b += v * 0.26; }
          else { v = (0.5 + 6 * fl) * a; r = v; g = v * 0.86; b = v * 0.58; }
        } else if (k === S_DOME || k === S_GALL) {
          if (day) { v = 0.05; r = v; g = v; b = v * 1.08; } else { v = 0.03 + 0.1 * fl; r = v; g = v; b = v * 1.1; }
        } else if (k === S_HOUSE) {
          /* pietre a corsi sfalsati */
          by = Math.floor(y * 76); bx = Math.floor(x * 46 + (by % 2) * 0.5); tex = 0.45 + 0.55 * h2(bx, by);
          if (frac(y * 76) < 0.2 || frac(x * 46 + (by % 2) * 0.5) < 0.12) { tex *= 0.55; }
          a = (0.55 + 0.45 * ss(0.52, 0.545, y)) * (0.75 + 0.25 * ss(0.655, 0.62, y));              /* l'ombra della gronda, e in basso l'umido */
          if (day) { v = (0.1 + 0.15 * tex) * a; r = v * 1.03; g = v; b = v * 0.94; }
          else { v = 0.055 * tex * a; r = v * 0.8; g = v * 0.95; b = v * 1.2; v = lit * 0.22 * tex * a * (1.2 - (x - 0.68) * 1.6); r += v; g += v * 0.88; b += v * 0.64; }
        } else if (k === S_ROOF) {
          a = K[n - cols] !== S_ROOF ? 1 : 0; tex = 0.6 + 0.4 * Math.sin(y * 560) * Math.sin(x * 300);
          if (day) { v = 0.035 * tex + a * 0.1; r = v * 1.05; g = v * 0.95; b = v * 0.9; }
          else { v = 0.005 + a * (0.04 + 0.3 * lit); r = v * 0.85; g = v * 0.95; b = v * 1.15; }
        } else if (k === S_DOOR) {
          v = day ? 0.022 + 0.012 * noise(x * 300, y * 20) : 0.004 + lit * 0.02; r = v; g = v * 0.95; b = v * 0.9;
        } else if (k === S_SEAL) {
          /* i sigilli: due strisce di carta chiara in croce */
          if (day) { v = 0.46; r = v; g = v * 0.97; b = v * 0.88; } else { v = 0.09 + 0.9 * lit; r = v * 0.9; g = v * 0.95; b = v * 1.05; }
        } else if (k === S_WIN) {
          a = Math.abs(x - 0.9125) < 0.004 || Math.abs(y - 0.5835) < 0.004 ? 0.3 : 1;
          if (day) { v = (0.03 + 0.16 * ss(0.61, 0.557, y) * noise(x * 40 + t * 0.03, y * 30)) * a; r = v * 0.9; g = v; b = v * 1.1; }
          else { v = (0.008 + 0.014 * ss(0.61, 0.557, y) + lit * 0.5 * ss(0.575, 0.557, y)) * a; r = v * 0.8; g = v * 0.95; b = v * 1.2; }
        } else if (k === S_TRUNK) {
          a = K[n + 1] !== S_TRUNK ? 1 : 0;
          if (day) { v = 0.018 + 0.03 * a; r = v * 1.05; g = v; b = v * 0.9; }
          else { v = 0.004 + a * 0.008; r = v * 0.8; g = v * 0.9; b = v * 1.2; v = a * lit * 0.5; r += v; g += v * 0.88; b += v * 0.62; }
        }
        R[n] = r; G[n] = g; B[n] = b;
        if (beamV) { F.AR[n] += beamV; F.AG[n] += beamV * 0.88; F.AB[n] += beamV * 0.64; }
      }
      if (day) {
        gabbiano(F, 0.24 + 0.1 * Math.sin(t * 0.31), 0.16 + 0.04 * Math.sin(t * 0.47), Math.sin(t * 5.2), 0.03);
        gabbiano(F, 0.42 + 0.07 * Math.sin(t * 0.23 + 2), 0.25 + 0.03 * Math.cos(t * 0.4), Math.sin(t * 4.4 + 1), 0.05);
      } else if (!ser) { F.rain(t); }
    };
  }

  /* ================= AI PIEDI DEL FARO ================= */
  var T_CX = 0.5, T_TT = 0.19, T_TB = 0.87, T_LY = 0.1, T_BY = 0.7, T_YH = 0.8;
  var T_SKY = 0, T_SEA = 1, T_BUSH = 2, T_GROUND = 3, T_TOWER = 4, T_SLIT = 5, T_GALL = 6, T_RAIL = 7, T_LANT = 8, T_DOME = 9, T_DOOR = 10, T_FRAME = 11, T_STEP = 12, T_BULB = 13, T_ARM = 14;
  function tHW(y) { return mix(0.085, 0.215, (y - T_TT) / (T_TB - T_TT)); }
  function tArch(dx, y, hw, top) { if (y < top || Math.abs(dx) > hw) { return false; } return y > top + 0.03 || Math.abs(dx) < hw * Math.sqrt(sat(1 - Math.pow((top + 0.03 - y) / 0.03, 2))); }
  function tMap(x, y) {
    var dx = x - T_CX, a, c, yy;
    if (dx * dx * A * A + (y - T_BY) * (y - T_BY) < 0.00012) { return T_BULB; }
    if ((Math.abs(dx) < 0.02 && y > 0.679 && y < 0.688) || (Math.abs(dx) < 0.004 && y >= 0.688 && y < T_BY)) { return T_ARM; }
    a = dx / 0.135;
    if (Math.abs(a) < 1) {
      /* il ballatoio visto da sotto: un arco, più alto al centro */
      c = 0.022 * (1 - Math.sqrt(1 - a * a)); yy = y - c;
      if (yy > 0.158 && yy < 0.192) { return T_GALL; }
      if (yy > 0.118 && yy <= 0.158 && (yy < 0.125 || frac(a * 8.5 + 0.5) < 0.17)) { return T_RAIL; }
    }
    if (Math.abs(dx) < 0.066 && y > 0.046 && y < 0.165) { return T_LANT; }
    if (y <= 0.046 && Math.abs(dx) < 0.08 * (y + 0.004) / 0.05) { return T_DOME; }
    if (y >= T_TT && y < T_TB && Math.abs(dx) < tHW(y)) {
      if (tArch(dx, y, 0.05, 0.745)) { return T_DOOR; }
      if (tArch(dx, y, 0.064, 0.73)) { return T_FRAME; }
      if ((Math.abs(dx - 0.012) < 0.008 && y > 0.345 && y < 0.385) || (Math.abs(dx + 0.02) < 0.011 && y > 0.53 && y < 0.585)) { return T_SLIT; }
      return T_TOWER;
    }
    if (y >= T_TB && y < 0.9 && Math.abs(dx) < 0.1) { return T_STEP; }
    if (y > 0.868 + 0.012 * noise(x * 8, 1)) { return T_GROUND; }
    if (x < 0.4 && y > 0.8 - 0.1 * fbm(x * 9, 2) * ss(0.42, 0.18, x)) { return T_BUSH; }
    if (x > 0.86 && y > 0.82 - 0.06 * fbm(x * 11, 5) * ss(0.84, 1, x)) { return T_BUSH; }
    return y > T_YH ? T_SEA : T_SKY;
  }

  function torre(day) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo("torre.mappa", tMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, cols = F.cols, ser = !!st.sereno, fl = day ? 0 : lampo(t), kk = t % 5;
      var n, x, y, k, r, g, b, v, dx, dxa, dy, d, db, hw, a, ca, v0, vv, H, wh, alb, amb, wash, lampL, lampV, beamV, fog, cloud, z, xw, wave, spark, tex, wet, w, glit, e, lr, lg, lb;
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; dx = x - T_CX; dxa = dx * A; beamV = 0; lampV = 0; lampL = 0;
        if (!day) {
          /* la lampada sopra la porta: l'alone, il cono, e quanta luce arriva su questo punto del muro */
          dy = y - T_BY; db = dxa * dxa + dy * dy; lampV = 0.00045 / (db + 0.0004);
          if (dy > 0) { w = 0.014 + dy * 0.4; lampV += 0.14 * Math.exp(-(dxa * dxa) / (w * w)) / (1 + dy * 9); }
          lampL = (dy > -0.012 ? 1 : 0.25) / (1 + db * 110);
          /* il lampo nella foschia, in cima: un bagliore largo e due lame */
          if (y < 0.62) {
            dy = y - T_LY; d = dxa * dxa + dy * dy;
            fog = 0.55 + 0.9 * fbm(x * 4 - t * 0.05, y * 5 + t * 0.03);
            beamV = (fl * (0.014 / (d + 0.009) + 0.5 * Math.exp(-(dy * dy) / (0.0005 + dxa * dxa * 0.03)) / (1 + Math.abs(dxa) * 2.4)) + 0.0004 / (d + 0.0008)) * fog;
          }
        }
        if (k === T_SKY) {
          if (day) {
            /* le nuvole passano dietro la torre */
            cloud = fbm(x * 2.2 + t * 0.045, y * 3.4 - t * 0.008);
            v = 0.06 + 0.3 * ss(0.3, 0.78, cloud) + 0.06 * ss(0.3, T_YH, y);
            r = v * 0.94; g = v * 0.98; b = v * 1.04;
          } else {
            cloud = ss(0.3, 0.75, fbm(x * 2.4 + t * 0.014, y * 3.6 - t * 0.004)) * (ser ? 0.25 : 1);
            v = mix(0.008, 0.026, y / T_YH) + cloud * 0.03 + cloud * beamV * 0.4;
            r = v * 0.62; g = v * 0.78; b = v * 1.08;
            v = 0.035 * Math.exp(-(T_YH - y) * 16); r += v * 0.5; g += v * 0.6; b += v * 0.75;
            if (ser) { v = stella(n, t) * 0.5 * (1 - cloud * 2); if (v > 0) { r += v * 0.85; g += v * 0.92; b += v; } }
          }
        } else if (k === T_TOWER || k === T_SLIT) {
          /* un cilindro che sale: le fasce si stringono e si incurvano con l'altezza */
          hw = tHW(y); a = dx / hw; ca = Math.sqrt(Math.max(0, 1 - a * a));
          v0 = (T_TB - y) / (T_TB - T_TT); vv = v0 + 0.09 * v0 * (1 - ca); H = vv / (1 - 0.6 * vv) / 2.5;
          wh = Math.min(8, Math.floor(H * 9)) % 2 === 0;
          tex = 0.78 + 0.22 * noise(x * 90, y * 7) - 0.12 * noise(x * 30, y * 40);            /* le colature */
          alb = (wh ? 0.62 : 0.05) * tex; if (k === T_SLIT) { alb = 0.012; }
          if (day) {
            v = alb * Math.max(0.05, 0.3 + 0.5 * ca - 0.42 * a) * (1 - 0.55 * Math.exp(-(y - T_TT) * 16));      /* l'ombra del ballatoio */
            v = mix(v, 0.22, 0.2 * v0);
            r = v * 0.97; g = v; b = v * 1.04;
          } else {
            amb = 0.12 * Math.max(0.1, 0.55 + 0.45 * ca - 0.4 * a) + 0.09 * Math.exp(-(y - T_TT) * 9);
            wash = impulso(kk - (y - T_TT) * 0.42) * Math.exp(-(y - T_TT) * 1.5) * (0.35 + 0.65 * ca);     /* il lampo scende lungo la torre */
            r = alb * (amb * 0.6 + lampL * 1.0 + wash * 0.55); g = alb * (amb * 0.78 + lampL * 0.62 + wash * 0.48); b = alb * (amb * 1.1 + lampL * 0.25 + wash * 0.36);
          }
        } else if (k === T_GALL) {
          a = K[n + cols] !== T_GALL ? 1 : 0;
          if (day) { v = 0.035 + 0.05 * a; r = v; g = v; b = v * 1.06; } else { v = 0.008 + a * 0.02 + fl * (0.03 + a * 0.2); r = v; g = v * 0.92; b = v * 0.85; }
        } else if (k === T_RAIL) {
          if (day) { v = 0.03; r = v; g = v; b = v * 1.06; } else { v = 0.006 + 0.05 * fl; r = v; g = v * 0.9; b = v * 0.8; }
        } else if (k === T_LANT) {
          a = Math.abs(frac(dx / 0.033 + 0.5) - 0.5) < 0.09 || Math.abs(y - 0.105) < 0.004 ? 0.25 : 1;
          e = Math.exp(-(dxa * dxa) / 0.0009 - (y - T_LY) * (y - T_LY) / 0.0012);                       /* la lente, dentro */
          if (day) { v = (0.12 + 0.2 * noise(x * 14 + t * 0.045, y * 20)) * a; r = v * 0.9; g = v; b = v * 1.08; v = 0.75 * e * a * (0.85 + 0.15 * noise(t * 1.2, 5)); r += v; g += v * 0.66; b += v * 0.26; }
          else { v = (0.35 + 0.5 * e + fl * (3 + 6 * e)) * a; r = v; g = v * 0.86; b = v * 0.58; }
        } else if (k === T_DOME) {
          if (day) { v = 0.045 + 0.05 * sat(-dx * 20); r = v; g = v; b = v * 1.08; } else { v = 0.012 + 0.1 * fl; r = v; g = v; b = v * 1.1; }
        } else if (k === T_DOOR) {
          /* ferro a pannelli, con le teste dei chiodi */
          tex = 0.7 + 0.3 * noise(x * 200, y * 30);
          e = Math.abs(frac(dx / 0.025 + 0.5) - 0.5) < 0.16 && Math.abs(frac((y - 0.76) / 0.028) - 0.5) < 0.2 ? 1 : 0;
          alb = (0.1 + 0.3 * e) * tex; if (Math.abs(dx) < 0.003) { alb *= 0.3; }
          if (Math.abs(dx - 0.014) < 0.005 && Math.abs(y - 0.815) < 0.007) { alb = 0.7; }                 /* la maniglia */
          if (day) { v = alb * 0.3 * (0.6 + 0.4 * ss(0.745, 0.8, y)); r = v * 1.02; g = v; b = v * 0.98; }
          else { r = alb * (0.012 + lampL * 1.0); g = alb * (0.016 + lampL * 0.62); b = alb * (0.024 + lampL * 0.25); }
        } else if (k === T_FRAME || k === T_STEP) {
          tex = 0.7 + 0.3 * noise(x * 70, y * 90); alb = 0.42 * tex;
          if (k === T_STEP) { alb *= K[n - cols] !== T_STEP ? 1.25 : 0.6; }
          if (day) { v = alb * (k === T_STEP ? 0.62 : 0.55); r = v * 1.02; g = v; b = v * 0.96; }
          else { a = k === T_STEP ? 1.6 / (1 + dxa * dxa * 260) : lampL; r = alb * (0.02 + a * 1.0); g = alb * (0.026 + a * 0.62); b = alb * (0.036 + a * 0.25); }
        } else if (k === T_BULB) {
          if (day) { v = 0.3; r = v; g = v; b = v; } else { v = 7 * (0.94 + 0.06 * noise(t * 9, 1)); r = v; g = v * 0.8; b = v * 0.46; }
        } else if (k === T_ARM) {
          if (day) { v = 0.03; r = v; g = v; b = v; } else { v = 0.02 + 0.3 * Math.exp(-(y - T_BY) * (y - T_BY) / 0.0003); r = v; g = v * 0.7; b = v * 0.4; }
        } else if (k === T_GROUND) {
          /* terra battuta e lastre, bagnate */
          z = 1 / (y - 0.8); xw = dx * z;
          tex = 0.5 + 0.5 * noise(xw * 12, z * 1.6); wet = 0.35 + 0.65 * noise(xw * 5, z * 0.8);
          if (day) {
            v = (0.085 + 0.025 * tex) * (0.55 + 0.45 * ss(0.87, 0.95, y) + 0.35 * sat(Math.abs(dx) * 3 - 0.5));     /* l'ombra ai piedi della torre */
            r = v * 1.03; g = v; b = v * 0.92;
            e = ss(0.74, 0.84, wet); if (e > 0) { v = 0.17 + 0.04 * noise(xw * 9 + t * 0.4, z * 2); r = mix(r, v * 0.94, e); g = mix(g, v * 0.98, e); b = mix(b, v * 1.05, e); }
          } else {
            dy = (y - 0.905) * 2.4; a = 1 / (1 + (dxa * dxa * (1 + (1 - y) * 6) + dy * dy) * 55);
            a *= y < 0.925 && Math.abs(dx) < 0.1 ? 0.35 + 0.65 * ss(0.9, 0.925, y) : 1;                       /* l'ombra dello scalino */
            r = tex * (0.01 + a * 0.75); g = tex * (0.014 + a * 0.46); b = tex * (0.022 + a * 0.18);
            /* il bagnato riflette la lampadina, e un po' il lampo */
            e = dx + 0.012 * (noise(z * 3, t * 0.4) - 0.5); w = 0.012 + (y - 0.87) * 0.07;
            glit = Math.exp(-(e * e) / (w * w)) * wet * 1.1 * ss(0.9, 0.93, y) * (ser ? 1 : 0.6 + 0.4 * noise(xw * 30, z * 6 + t * 3));
            r += glit; g += glit * 0.66; b += glit * 0.28;
            v = wet * fl * (0.05 + 0.08 * noise(xw * 20, z * 4)); r += v; g += v * 0.9; b += v * 0.7;
          }
        } else if (k === T_BUSH) {
          tex = noise(x * 70, y * 90 + Math.sin(t * 1.3 + x * 20) * 0.4); a = K[n - cols] !== T_BUSH ? 1 : 0;
          if (day) { v = 0.03 + 0.05 * tex + a * 0.03; v = mix(v, 0.22, 0.25); r = v * 0.95; g = v * 1.03; b = v * 0.9; }
          else { v = 0.004 + 0.008 * tex + a * (0.012 + 0.12 * fl); r = v * 0.75; g = v * 0.95; b = v * 1.15; }
        } else if (k === T_SEA) {
          z = 1 / (y - T_YH + 0.008); xw = (x - 0.7) * z;
          wave = fbm(xw * 2.2 + t * 0.12, z * 1.3 + t * 0.5); spark = Math.pow(sat(noise(xw * 9 + t * 0.8, z * 5 - t * 1.6)), 4);
          if (day) { v = 0.1 + 0.12 * wave * wave + 0.3 * spark; v = mix(v, 0.28, Math.exp(-(y - T_YH) * 30) * 0.8); r = v * 0.8; g = v * 0.93; b = v * 1.04; }
          else { v = 0.012 + 0.06 * wave * wave + 0.03 * spark + fl * 0.06 * (0.4 + spark * 2); r = v * 0.45; g = v * 0.72; b = v * 1.1; }
        }
        R[n] = r; G[n] = g; B[n] = b;
        if (!day) {
          lr = 0; lg = 0; lb = 0;
          if (beamV) { a = k === T_SKY || k === T_SEA || k === T_BUSH ? 1 : (k === T_LANT ? 0 : 0.55); lr = beamV * a; lg = beamV * 0.88 * a; lb = beamV * 0.64 * a; }
          if (k !== T_BULB) { lr += lampV; lg += lampV * 0.66; lb += lampV * 0.3; }
          F.AR[n] += lr; F.AG[n] += lg; F.AB[n] += lb;
        }
      }
      if (day) {
        for (n = 0; n < 3; n++) { a = t * (0.5 + n * 0.13) + n * 2.1; gabbiano(F, 0.5 + Math.cos(a) * (0.2 + n * 0.07), 0.11 + n * 0.05 + Math.sin(a) * 0.05, Math.sin(t * (4.6 + n) + n), 0.03 + n * 0.01); }
      } else if (!ser) { F.rain(t); }
    };
  }

  /* ================= LA SALA DELLA LANTERNA ================= */
  var L_CX = 0.47, L_YC = 0.37, L_HH = 0.295, L_YH = 0.47;
  var L_GLASS = 0, L_BAR = 1, L_DADO = 2, L_FLOOR = 3, L_LENS = 4, L_CAP = 5, L_PED = 6, L_HATCH = 7, L_HFRAME = 8, L_KNOB = 9, L_PANEL = 10, L_BTN = 11, L_PLA = 12, L_PLM = 13, L_PIPE = 14, L_RAIL = 15, L_HOLE = 16;
  var L_PX = 0.865, L_PY = 0.47;      /* il perno della leva */
  function lHW(y) { return 0.195 * (1 - 0.5 * Math.pow(Math.abs(y - L_YC) / L_HH, 2.4)); }
  function lJoin(x) { return 0.7 + 0.2 * (x - 0.5) * (x - 0.5); }
  function lMap(x, y) {
    var dxa = (x - L_CX) * A, j = lJoin(x), u1, u2, d;
    /* in primo piano a sinistra: la ringhiera della scala */
    if (x < 0.2 && ((Math.abs(x - 0.045) < 0.006 || Math.abs(x - 0.165) < 0.006) && y > 0.585 + x * 0.22)) { return L_RAIL; }
    if (x < 0.2 && (Math.abs(y - (0.585 + x * 0.22)) < 0.008 || Math.abs(y - (0.76 + x * 0.3)) < 0.005)) { return L_RAIL; }
    /* la lente e il suo basamento */
    if (y > 0.075 && y < 0.665 && Math.abs(dxa) < lHW(y)) { return L_LENS; }
    if ((y > 0.05 && y <= 0.075 && Math.abs(dxa) < 0.1) || (y >= 0.665 && y < 0.692 && Math.abs(dxa) < 0.115) || (y > 0.02 && y <= 0.05 && Math.abs(dxa) < 0.02)) { return L_CAP; }
    if ((y >= 0.692 && y < 0.905 && Math.abs(dxa) < 0.128) || (y >= 0.885 && y < 0.91 && Math.abs(dxa) < 0.15)) {
      d = (dxa - 0.043) * (dxa - 0.043) + (y - 0.8) * (y - 0.8);
      if (d < 0.00009) { return L_KNOB; }
      if (Math.abs(dxa) < 0.058 && y > 0.74 && y < 0.862) { return L_HATCH; }
      if (Math.abs(dxa) < 0.068 && y > 0.729 && y < 0.873) { return L_HFRAME; }
      return L_PED;
    }
    /* il quadro elettrico, col suo tubo */
    if (x > 0.775 && x < 0.955 && y > 0.27 && y < 0.6) {
      if ((x - L_PX) * (x - L_PX) * A * A + (y - 0.553) * (y - 0.553) < 0.00022) { return L_BTN; }
      if (y > 0.292 && y < 0.318) { if (x > 0.792 && x < 0.846) { return L_PLA; } if (x > 0.884 && x < 0.938) { return L_PLM; } }
      return L_PANEL;
    }
    if (Math.abs(x - L_PX) < 0.006 && y <= 0.27) { return L_PIPE; }
    if (y > j) { return x < 0.21 + (y - 0.8) * 0.25 && y > 0.82 - x * 0.12 ? L_HOLE : L_FLOOR; }
    if (y > j - 0.095) { return L_DADO; }
    if (y < 0.03 + 0.1 * (x - 0.5) * (x - 0.5) || Math.abs(y - (j - 0.365)) < 0.007 || Math.abs(y - (j - 0.1)) < 0.006) { return L_BAR; }
    /* la gabbia: vetri a losanghe */
    u1 = (x * A + y * 0.6) * 6.5; u2 = (x * A - y * 0.6) * 6.5;
    if (frac(u1) < 0.05 || frac(u2) < 0.05) { return L_BAR; }
    return L_GLASS;
  }

  function lente(boat) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo("lente.mappa", lMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, cols = F.cols, ferma = !!st.ferma;
      var ph = ferma ? 0.3 : t * 2 * PI / 20, sn = [], cs = [], i, face = 0, Lr, kx = ferma ? 0.915 : 0.815, ky = 0.375, bob = Math.sin(t * 1.2) * 0.006, bx = 0.15, byb = L_YH + 0.04 + bob;
      var n, x, y, k, r, g, b, v, dxa, yy, d, a, e, hw, da, rr, j, sw, refl, fall, tex, z, xw, alb, drop, pane, air, q, w, u, ga;
      for (i = 0; i < 4; i++) { sn[i] = Math.sin(ph + i * PI / 2); cs[i] = Math.cos(ph + i * PI / 2); if (cs[i] > 0) { face += Math.pow(cs[i], 14); } }
      Lr = (0.6 + 0.6 * face) * (0.97 + 0.03 * noise(t * 7, 3));                 /* quanta luce manda nella stanza: di più quando un occhio di bue guarda di qua */
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; dxa = (x - L_CX) * A; yy = y - L_YC; d = dxa * dxa + yy * yy; air = 0;
        /* i fasci che girano: dove battono in questo momento, a destra e a sinistra */
        sw = 0; for (i = 0; i < 4; i++) { if (cs[i] > -0.5) { a = (x - L_CX) * 1.9 - sn[i]; sw += Math.exp(-a * a * 5) * (0.5 + 0.5 * sat(cs[i] + 0.5)); } }
        if (k === L_LENS) {
          hw = lHW(y); a = dxa / hw; v = 0;
          if (Math.abs(yy) < 0.088) {
            /* la fascia centrale: gli occhi di bue, ad anelli; quando uno guarda di qua, abbaglia */
            v = 0.22;
            for (i = 0; i < 4; i++) {
              if (cs[i] < 0.06) { continue; }
              da = (a - sn[i]) / cs[i]; if (Math.abs(da) > 0.74) { continue; }
              rr = Math.sqrt(da * da * 0.036 + yy * yy) / 0.088;
              v += cs[i] * (0.38 * (0.5 + 0.5 * Math.cos(rr * 21)) * ss(1.7, 1.2, rr) + 2.6 * Math.exp(-rr * rr * 8) * (0.3 + 2.2 * Math.pow(cs[i], 14)));
            }
          } else {
            /* sopra e sotto: gli anelli di prismi, ognuno con il suo filo di luce, e i riflessi che girano */
            e = (Math.abs(yy) - 0.088) / 0.0215; j = Math.floor(e); e -= j;
            v = 0.1 + 0.55 * (1 - e) * (1 - e);
            q = 0.4; for (i = 0; i < 4; i++) { if (cs[i] > 0) { da = a - sn[i] * (1 - 0.05 * j); q += 1.9 * cs[i] * Math.exp(-da * da * (12 + j * 3)); } }
            v *= q * (1 - 0.035 * j);
          }
          /* i montanti d'ottone tra un pannello e l'altro, e le due cinture */
          for (i = 0; i < 4; i++) { e = ph + i * PI / 2 + PI / 4; da = Math.cos(e); if (da > 0 && Math.abs(a - Math.sin(e)) < 0.012 + 0.03 * da) { v = 0.05 + 0.1 * da; } }
          if (Math.abs(Math.abs(yy) - 0.088) < 0.006) { v = 0.1; }
          v *= (1 - 0.45 * a * a * a * a) * (ferma ? 1 : 0.94 + 0.06 * noise(t * 8, y * 30));
          r = v; g = v * (0.6 + 0.26 * sat(v - 0.35)); b = v * (0.22 + 0.42 * sat(v - 0.6));
        } else if (k === L_GLASS) {
          /* fuori: il cielo, il mare nero */
          if (y < L_YH) { v = 0.012 + 0.02 * y / L_YH + 0.035 * Math.exp(-(L_YH - y) * 25); }
          else { e = noise(x * 26 + t * 0.2, (y - L_YH) * 160 + t * 0.4); v = 0.012 + 0.07 * e * e; }
          r = v * 0.5; g = v * 0.75; b = v * 1.1;
          if (boat) {
            /* la lanterna che non dovrebbe esserci, e il suo riflesso sull'acqua */
            da = (x - bx) * A; e = y - byb; q = da * da + e * e;
            v = 0.00022 / (q + 0.00006); if (q < 0.00007) { v += 3; }
            if (e > 0.008) { w = 0.004 + e * 0.12; a = (x - bx) + 0.006 * Math.sin(t * 1.7 + y * 90); v += 0.9 * Math.exp(-(a * a) / (w * w)) * Math.exp(-e * 16) * (0.3 + 0.7 * noise(y * 200, t * 2.4)); }
            if (Math.abs(x - bx + 0.012) < 0.022 && Math.abs(y - byb - 0.012) < 0.005) { r *= 0.2; g *= 0.2; b *= 0.2; v *= 0.3; }      /* lo scafo, appena */
            r += v; g += v * 0.66; b += v * 0.28;
          }
          /* i vetri rimandano la luce della lente: una macchia che scorre da un vetro all'altro */
          pane = h2(Math.floor((x * A + y * 0.6) * 6.5), Math.floor((x * A - y * 0.6) * 6.5) + 40);
          refl = sw * Math.exp(-yy * yy / 0.06) * (0.15 + 0.85 * pane) * 0.13 + 0.008 * pane * Lr;
          if (!boat) { j = Math.floor(x * cols); drop = (h2(n, 7) > 0.975 ? 0.6 : 0) + (h2(j, 2) > 0.72 && frac(y * 2.5 + h2(j, 4) * 7 - t * (0.12 + 0.3 * h2(j, 9))) < 0.035 ? 1 : 0); refl += drop * (0.05 + sw * 0.4) * Lr; }     /* le gocce sul vetro */
          r += refl; g += refl * 0.7; b += refl * 0.36;
        } else if (k === L_BAR || k === L_PIPE) {
          v = 0.01 + 0.13 * Lr / (1 + d * 5) + sw * 0.1 * Math.exp(-yy * yy / 0.08);
          r = v; g = v * 0.66; b = v * 0.32;
        } else if (k === L_DADO) {
          /* il parapetto di ferro sotto i vetri, chiodato */
          e = frac(x * 22) < 0.14 ? 1.7 : 1; tex = 0.7 + 0.3 * noise(x * 80, y * 60);
          v = 0.004 + tex * e * (0.07 * Lr + 0.1 * sw) / (1 + d * 3);
          r = v; g = v * 0.66; b = v * 0.34;
        } else if (k === L_FLOOR) {
          /* lamiera bugnata: prende la luce dall'alto, e la perde allontanandosi */
          z = 1 / (y - 0.56); xw = (x - L_CX) * z;
          tex = ((Math.floor(xw * 5 + z * 1.5) + Math.floor(xw * 5 - z * 1.5)) % 2 ? 1 : 0.62) * (0.7 + 0.3 * noise(xw * 30, z * 9));
          e = (y - 0.78) * 2.1; fall = 1 / (1 + (dxa * dxa + e * e) * 5);
          fall *= 0.3 + 0.7 * ss(0.905, 0.99, y + Math.abs(dxa) * 0.9 - 0.1);                 /* l'ombra del basamento, ai suoi piedi */
          v = tex * (0.006 + 0.42 * fall * Lr * (0.7 + 0.5 * face));
          v += tex * 0.12 * face * Math.exp(-(dxa * dxa) / 0.01) * ss(0.9, 1, y);
          /* la ruota dentata del meccanismo, a destra del basamento */
          da = (x - 0.705) * A; e = (y - 0.86) * 1.9; rr = Math.sqrt(da * da + e * e);
          if (rr < 0.05) {
            ga = Math.atan2(e, da) + (ferma ? 0.4 : t * 0.9);
            if (rr < 0.038 + (Math.cos(ga * 11) > 0 ? 0.008 : 0)) { v = (rr < 0.008 ? 0.5 : (rr > 0.028 || Math.abs(Math.sin(ga * 2)) < 0.22 ? 0.16 : 0.012)) * Lr * 0.6; }
          }
          r = v; g = v * 0.68; b = v * 0.36;
          v = 0.006 * tex; r += v * 0.5; g += v * 0.7; b += v;
        } else if (k === L_CAP) {
          v = 0.05 + 0.25 * Lr * (0.4 + 0.6 * Math.exp(-dxa * dxa / 0.003)); r = v; g = v * 0.7; b = v * 0.3;
        } else if (k === L_PED) {
          /* ghisa: la luce le scende addosso dall'orlo */
          a = dxa / 0.128; tex = 0.75 + 0.25 * noise(x * 60, y * 70);
          e = Math.abs(frac(x * 30) - 0.5) < 0.14 && (Math.abs(y - 0.712) < 0.006 || Math.abs(y - 0.893) < 0.006) ? 2.2 : 1;
          v = tex * e * Lr * (0.05 + 0.3 * Math.exp(-(y - 0.692) * 30) + 0.09 * a * a + 0.04 * face);
          r = v; g = v * 0.68; b = v * 0.36;
        } else if (k === L_HATCH) {
          /* lo sportello: lamiera verniciata, più chiara del resto */
          tex = 0.8 + 0.2 * noise(x * 50, y * 200);
          v = tex * Lr * (0.1 + 0.05 * face + 0.05 * ss(0.862, 0.74, y));
          r = v * 0.95; g = v * 0.78; b = v * 0.5;
        } else if (k === L_HFRAME) {
          a = (K[n - cols] === L_PED || K[n - 1] === L_PED) ? 1 : 0.3;
          v = Lr * (0.02 + 0.3 * a); r = v; g = v * 0.7; b = v * 0.36;
        } else if (k === L_KNOB) {
          v = 0.5 + 0.7 * Lr; r = v; g = v * 0.74; b = v * 0.3;
        } else if (k === L_PANEL) {
          /* bachelite nera in una cassa di ferro; la leva d'ottone, col pomo */
          a = (x < 0.787 || x > 0.943 || y < 0.283 || y > 0.588) ? 1 : 0;
          v = (a ? 0.09 : 0.02) * Lr * (0.5 + 0.9 * sw) * (1.25 - (x - 0.775) * 3);
          if (K[n - 1] !== L_PANEL && x < 0.8) { v += 0.2 * Lr * (0.4 + sw); }
          da = (x - L_PX) * A; e = y - L_PY; rr = Math.sqrt(da * da + e * e);
          if (!a && e < 0 && Math.abs(rr - 0.118) < 0.004 && Math.abs(da) < 0.075) { v = 0.07 * Lr; }            /* l'arco della corsa */
          u = sat((da * (kx - L_PX) * A + e * (ky - L_PY)) / ((kx - L_PX) * (kx - L_PX) * A * A + (ky - L_PY) * (ky - L_PY)));
          q = da - u * (kx - L_PX) * A; w = e - u * (ky - L_PY);
          if (q * q + w * w < 0.00004) { v = 0.5 * Lr; }
          if (rr < 0.012) { v = 0.3 * Lr; }
          q = (x - kx) * A; w = y - ky; if (q * q + w * w < 0.0003) { v = (0.8 + 1.4 * Math.exp(-((q + 0.006) * (q + 0.006) + (w + 0.006) * (w + 0.006)) / 0.00006)) * Lr; }
          r = v; g = v * 0.72; b = v * 0.36;
        } else if (k === L_PLA || k === L_PLM) {
          /* le due targhette: quella accesa dice dove sta la leva */
          a = (k === L_PLM) === ferma ? 1 : 0.16; e = frac(x * 130) < 0.3 || Math.abs(y - 0.305) > 0.009 ? 0.5 : 1;
          v = a * e * (0.5 + 0.5 * Lr); r = v; g = v * 0.8; b = v * 0.42;
        } else if (k === L_BTN) {
          v = 1.1 + 0.5 * Lr; r = v; g = v * 0.66; b = v * 0.22;
        } else if (k === L_RAIL) {
          a = K[n + 1] !== L_RAIL ? 1 : 0; e = K[n - cols] !== L_RAIL ? 1 : 0;
          v = 0.004 + (a * 0.3 + e * 0.12) * Lr; r = v; g = v * 0.68; b = v * 0.34;
        } else if (k === L_HOLE) {
          v = 0.002 + (frac(y * 26 + x * 6) < 0.22 ? 0.03 * Lr * ss(0.2, 0.05, x) * ss(0.82, 0.9, y) : 0); r = v; g = v * 0.68; b = v * 0.36;
        }
        R[n] = r; G[n] = g; B[n] = b;
        /* l'aria della stanza: l'alone intorno alla lente, e le lame di luce che ne escono di lato */
        if (k !== L_LENS) {
          air = Lr * 0.0011 / (d + 0.02);
          for (i = 0; i < 4; i++) { if (sn[i] * dxa > 0) { air += 0.07 * Math.abs(sn[i]) * Math.abs(sn[i]) * Math.exp(-(yy * yy) / (0.0012 + dxa * dxa * 0.06)) / (1 + Math.abs(dxa) * 4) * ss(0.15, 0.22, Math.abs(dxa)); } }
          if (k === L_RAIL || k === L_PANEL || k === L_PED || k === L_HATCH) { air *= 0.3; }
          F.AR[n] += air; F.AG[n] += air * 0.74; F.AB[n] += air * 0.4;
        }
        if (k === L_BTN || k === L_PANEL) { q = (x - L_PX) * A; w = y - 0.553; air = 0.00012 / (q * q + w * w + 0.0003); F.AR[n] += air; F.AG[n] += air * 0.6; F.AB[n] += air * 0.2; }
      }
    };
  }

  /* ================= LA CALA DEL MORTO ================= */
  var C_YH = 0.42, C_LX = 0.6, C_LY = 0.452;    /* l'orizzonte; la lanterna della barca */
  var C_SKY = 0, C_SEA = 1, C_HULL = 2, C_MAST = 3, C_ROCK = 4, C_BEACH = 5, C_STONE = 6, C_CAR = 7, C_CARWIN = 8, C_WHEEL = 9, C_HUB = 10, C_CHROME = 11, C_M1 = 12, C_M2 = 13, C_LODI = 14, C_BRC = 15, C_BRH = 16, C_FIG = 17, C_BARCA = 18, C_REMO = 19, C_ORMA = 20;
  var C_E1 = [0.592, 0.637], C_E2 = [0.627, 0.634];     /* le due braci */
  function cShore(x) { return 0.585 + 0.012 * Math.sin(x * 9) + 0.006 * Math.sin(x * 23); }
  function cXL(y) { return y < 0.57 ? 0.2 + 0.13 * (noise(y * 6, 1) - 0.5) - 0.13 * ss(0.5, 0, y) + 0.03 * (noise(y * 30, 2) - 0.5) : 0.2 + 0.13 * (noise(0.57 * 6, 1) - 0.5) - (y - 0.57) * 0.75 + 0.015 * (noise(y * 30, 2) - 0.5); }
  function cXR(y) { return y < 0.57 ? 0.88 - 0.13 * (noise(y * 6, 7) - 0.5) + 0.1 * ss(0.5, 0, y) - 0.03 * (noise(y * 30, 8) - 0.5) : 0.88 - 0.13 * (noise(0.57 * 6, 7) - 0.5) + (y - 0.57) * 0.6 - 0.015 * (noise(y * 30, 8) - 0.5); }
  /* l'automobile: una berlina nera con la coda che scende, vista di fianco, il muso a destra */
  function cCarTop(u) {
    if (u < 0.3) { return 0.767 - 0.075 * ss(-0.03, 0.3, u); }
    if (u < 0.62) { return 0.692; }
    if (u < 0.72) { return 0.692 + 0.053 * ss(0.62, 0.74, u); }
    return 0.744 + 0.022 * ss(0.86, 1, u);
  }
  function cCar(x, y) {
    var u = (x - 0.07) / 0.42, dx, dy, i, wx;
    if (u < -0.03 || u > 1.04 || y < 0.68 || y > 0.87) { return 0; }
    for (i = 0; i < 2; i++) {
      wx = 0.07 + 0.42 * (i ? 0.81 : 0.17); dx = (x - wx) * A; dy = y - 0.828;
      if (dx * dx + dy * dy < 0.00015) { return C_HUB; }
      if (dx * dx + dy * dy < 0.0013) { return C_WHEEL; }
      if (dx * dx + dy * dy < 0.0024 && dy < 0.004 && u > 0 && u < 1) { return C_CAR; }
    }
    if (u > 0.985 && u < 1.03 && y > 0.795 && y < 0.808) { return C_CHROME; }
    dx = (x - (0.07 + 0.42 * 0.965)) * A; dy = y - 0.772; if (dx * dx + dy * dy < 0.00016) { return C_CHROME; }
    if (u < 0 || u > 1) { return 0; }
    if (y > cCarTop(u) && y < 0.826 - 0.012 * ss(0.06, 0, u) - 0.008 * ss(0.94, 1, u)) {
      if (y > 0.705 && y < 0.745 && ((u > 0.3 - (0.745 - y) * 0.2 && u < 0.455) || (u > 0.475 && u < 0.625 + (y - 0.705) * 1.7))) { return C_CARWIN; }
      return C_CAR;
    }
    return 0;
  }
  function cFigure(x, y) {
    var p;
    p = uomo(x, y, 0.745, 0.975, 0.37, 1); if (p) { return p === 1 ? C_BRC : C_BRH; }
    if (uomo(x, y, 0.57, 0.95, 0.36, 1)) { return C_M1; }
    if (uomo(x, y, 0.648, 0.93, 0.34, 1)) { return C_M2; }
    if (uomo(x, y, 0.865, 0.9, 0.3, 2)) { return C_LODI; }
    return 0;
  }
  /* le nove persone del '44, in fila sulla riva, di spalle */
  function cFila(x, y) {
    var i;
    for (i = 0; i < 9; i++) { if (uomo(x, y, 0.36 + i * 0.047 + (i % 2) * 0.006, 0.668 + (i % 3) * 0.013, i === 4 ? 0.082 : 0.118 + (i % 4) * 0.009, i % 3 === 1 ? 0 : 1)) { return true; } }
    return false;
  }
  function cBarca(x, y) {
    var u = (x - 0.115) / 0.23, top, bot;
    if (u < 0 || u > 1) { return false; }
    top = 0.695 - 0.022 * u - 0.012 * Math.pow(Math.abs(u - 0.45) * 2, 2.4); bot = top + 0.012 + 0.04 * Math.pow(Math.sin(sat(u * 0.97 + 0.03) * PI), 0.6);
    return y > top && y < bot;
  }
  function cBase(x, y, old) {
    var s0 = cShore(x), i, px, py;
    if (x < cXL(y) || x > cXR(y)) { return C_ROCK; }
    if (y < C_YH) { return C_SKY; }
    if (!old) {
      /* la barca al largo: lo scafo, l'albero */
      if (Math.abs(x - 0.565) < 0.05 - (y - 0.462) * 1.2 && y > 0.462 && y < 0.478) { return C_HULL; }
      if ((Math.abs(x - 0.56) < 0.003 && y > 0.385 && y <= 0.462) || (Math.abs(y - (0.405 - (x - 0.56) * 0.2)) < 0.004 && Math.abs(x - 0.56) < 0.03)) { return C_MAST; }
    }
    if (y < s0) { return C_SEA; }
    /* qualche sasso più grosso, sulla ghiaia */
    for (i = 0; i < 5; i++) { px = [0.09, 0.93, 0.52, 0.3, 0.97][i]; py = [0.93, 0.8, 0.965, 0.955, 0.95][i]; if ((x - px) * (x - px) * A * A / 0.0011 + (y - py) * (y - py) / 0.00025 < 1) { return C_STONE; } }
    return C_BEACH;
  }
  function cMap(x, y) { var c = cFigure(x, y) || cCar(x, y); return c || cBase(x, y, false); }
  function cMap44(x, y) {
    var i, px, py, k;
    if (cFila(x, y)) { return C_FIG; }
    if (cBarca(x, y)) { return C_BARCA; }
    if (Math.abs(y - (0.7 - (x - 0.33) * 0.42)) < 0.004 && x > 0.3 && x < 0.44) { return C_REMO; }
    k = cBase(x, y, true);
    if (k === C_BEACH) { for (i = 0; i < 13; i++) { px = 0.3 + i * 0.034; py = 0.8 - i * 0.008 + (i % 2) * 0.014; if (Math.abs(x - px) < 0.005 && Math.abs(y - py) < 0.006) { return C_ORMA; } } }
    return k;
  }
  /* la roccia: gli strati, le spaccature, e quanto è vicina all'apertura (dove prende il chiaro del mare) */
  function cRoccia(x, y) {
    var e = x < 0.5 ? cXL(y) - x : x - cXR(y), tex;
    if (e < 0) { return 0; }
    tex = 0.25 + 0.5 * fbm(x * 9 + y * 3, y * 16) + 0.35 * noise(x * 50, y * 14);
    if (noise(x * 14 + Math.sin(y * 22) * 0.4, y * 3) > 0.7) { tex *= 0.3; }
    return tex * (0.45 + 0.9 * Math.exp(-e * 16));
  }
  /* il '44: dove la ghiaia bagnata rimanda le figure */
  function cRifl(x, y) { var i; for (i = 0; i < 3; i++) { if (cFila(x + 0.003 * Math.sin(y * 300), 2 * (0.668 + i * 0.013) - y)) { return 1; } } return 0; }

  function cala(old) {
    return function (F, t, st) {
      var K = F.memo(old ? "cala44.mappa" : "cala.mappa", old ? cMap44 : cMap), RK = F.memo("cala.roccia", cRoccia), RF = old ? F.memo("cala44.riflesso", cRifl) : null, R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, cols = F.cols;
      var bob = Math.sin(t * 1.1) * 0.005, ly = C_LY + bob, lamp = 0.9 + 0.1 * noise(t * 3, 1), k1 = Math.pow(Math.max(0, Math.sin(t * 0.9)), 3), k2 = Math.pow(Math.max(0, Math.sin(t * 0.7 + 2.2)), 3);
      var n, x, y, k, r, g, b, v, dx, dy, d, z, xw, wave, spark, tex, s0, yw, wetK, f, cr, a, e, w, glit, h, cloud, lv, fogv, em, d1, d2, sm, u;
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; lv = 0; fogv = 0; em = 0;
        if (!old) {
          /* la lanterna della barca nell'aria; le braci, e il fumo che sale */
          dx = (x - C_LX) * A; dy = y - ly; d = dx * dx + dy * dy; lv = lamp * 0.00011 / (d + 0.00012);
          dx = (x - C_E1[0]) * A; dy = y - C_E1[1]; d1 = dx * dx + dy * dy; dx = (x - C_E2[0]) * A; dy = y - C_E2[1]; d2 = dx * dx + dy * dy;
          em = (0.2 + k1) * 0.000012 / (d1 + 0.00004) + (0.2 + k2) * 0.000012 / (d2 + 0.00004);
          if (y < 0.64 && y > 0.46 && x > 0.55 && x < 0.67) {
            u = x - (y < 0.636 ? (Math.abs(x - C_E1[0]) < Math.abs(x - C_E2[0]) ? C_E1[0] : C_E2[0]) : 9) - 0.012 * Math.sin(y * 34 + t * 0.9) * (0.64 - y) * 6;
            if (Math.abs(u) < 0.022) { sm = Math.pow(noise(x * 46, y * 30 + t * 0.55), 2) * Math.exp(-(u * u) / 0.00012) * ss(0.46, 0.56, y) * 0.022; fogv = sm; }
          }
        } else {
          /* la foschia dell'alba, che scorre bassa sull'acqua */
          fogv = (0.015 + 0.13 * fbm(x * 3 - t * 0.035, y * 11 + t * 0.01)) * Math.exp(-(y - 0.5) * (y - 0.5) / 0.008) + 0.01;
        }
        if (k === C_SKY) {
          h = y / C_YH;
          if (old) {
            /* un'alba livida: chiara e giallastra in basso, piombo in alto, a banchi */
            cloud = ss(0.38, 0.72, fbm(x * 1.5 + t * 0.012, y * 13 - t * 0.002));
            v = (0.11 + 0.27 * Math.pow(h, 2.2)) * (1 - 0.6 * cloud);
            r = v * mix(0.6, 0.98, h * h); g = v * mix(0.7, 0.95, h * h); b = v * mix(0.95, 0.74, h * h);
          } else {
            cloud = ss(0.4, 0.8, fbm(x * 2 + t * 0.008, y * 7));
            v = 0.016 + 0.03 * h + 0.06 * Math.exp(-(C_YH - y) * 14) + cloud * 0.02;
            r = v * 0.6; g = v * 0.78; b = v * 1.1;
            v = stella(n, t) * 0.55 * (1 - cloud); if (v > 0) { r += v * 0.85; g += v * 0.92; b += v; }
          }
        } else if (k === C_SEA || k === C_BEACH || k === C_ORMA) {
          s0 = cShore(x);
          /* la battigia: l'onda sale sulla ghiaia, si ritira, lascia il bagnato */
          yw = s0 + 0.026 + 0.022 * Math.sin(t * 0.75 + x * 2.6) + 0.006 * Math.sin(t * 1.4 + x * 11);
          if (y < yw) {
            z = 1 / (y - C_YH + 0.02); xw = (x - 0.5) * z;
            wave = fbm(xw * 2.2 + t * 0.1, z * 1.3 + t * 0.5);
            spark = Math.pow(sat(noise(xw * 9 + t * 0.8, z * 5 - t * 1.6)), 4);
            /* i frangenti: righe di schiuma che vengono a riva */
            cr = Math.pow(sat(Math.sin(z * 1.55 + t * 1.1 + wave * 5 + x * 3)), 10) * ss(0.47, 0.54, y) * ss(0.35, 0.75, noise(x * 9 + t * 0.2, z * 0.7));
            f = Math.exp(-(y - yw) * (y - yw) / 0.00006) * (0.55 + 0.45 * noise(x * 70, t * 1.5)) + (y > s0 - 0.01 ? 0.3 * Math.pow(noise(x * 60, y * 110 - t * 0.5), 3) : 0);
            if (old) {
              v = 0.045 + 0.2 * Math.exp(-(y - C_YH) * 11) + 0.09 * wave * wave + 0.2 * spark * Math.exp(-(y - C_YH) * 7) + 0.2 * cr + 0.4 * f;
              a = Math.exp(-(y - C_YH) * 10); r = v * mix(0.78, 0.97, a); g = v * mix(0.88, 0.95, a); b = v * mix(1.0, 0.78, a);
            } else {
              v = 0.028 + 0.15 * wave * wave * ss(C_YH, C_YH + 0.1, y) + 0.07 * spark + 0.06 * Math.exp(-(y - C_YH) * 30) + 0.2 * cr + 0.4 * f;
              r = v * 0.5; g = v * 0.76; b = v * 1.1;
              /* la lanterna si allunga nell'acqua, fino a riva */
              if (y > ly) { w = 0.007 + (y - ly) * 0.2; dx = x - C_LX + 0.02 * (wave - 0.5) * (1 + (y - ly) * 8); glit = lamp * Math.exp(-(dx * dx) / (w * w)) * (0.12 + 2.4 * spark + 0.5 * cr) * 0.9 * Math.exp(-(y - ly) * 6); r += glit; g += glit * 0.66; b += glit * 0.28; }
            }
          } else {
            /* la ghiaia: sassi che crescono venendo avanti, lucidi dove è passata l'onda */
            z = 1 / (y - 0.5); xw = (x - 0.5) * z;
            tex = 0.25 + 0.75 * noise(xw * 46, z * 15);
            wetK = ss(s0 + 0.085, s0 + 0.04, y) * (0.6 + 0.4 * ss(yw + 0.05, yw, y));
            if (old) {
              v = (0.03 + 0.085 * tex) * (1 - 0.45 * wetK) * (1 - 0.45 * ss(0.78, 1, y)); if (k === C_ORMA) { v *= 0.5; }
              a = y > 0.72 && y < 0.75 && x > 0.12 && x < 0.34 ? 0.55 : 1; v *= a;                 /* l'ombra della barca in secco */
              r = v * 1.0; g = v * 0.98; b = v * 0.94;
              v = wetK * 0.16 * (RF[n] ? 0.2 : 1) * (0.8 + 0.2 * tex); r += v * 0.95; g += v * 0.95; b += v * 0.85;
            } else {
              v = (0.03 + 0.05 * tex) * (1 - 0.5 * wetK);
              if (y > 0.826 && y < 0.862 && x > 0.08 && x < 0.5) { v *= 0.3 + 0.7 * ss(0.84, 0.862, y); }      /* sotto l'automobile */
              r = v * 0.7; g = v * 0.9; b = v * 1.15;
              v = wetK * (0.07 + 0.03 * tex); r += v * 0.6; g += v * 0.8; b += v * 1.1;
              dx = x - C_LX; glit = lamp * wetK * 0.2 * Math.exp(-(dx * dx) / 0.004) * tex; r += glit; g += glit * 0.66; b += glit * 0.28;
              v = tex * (k1 / (1 + d1 * 500) + k2 / (1 + d2 * 500)) * 0.02; r += v; g += v * 0.5; b += v * 0.2;
            }
          }
        } else if (k === C_ROCK) {
          tex = RK[n];
          if (old) { v = tex * 0.03; r = v * 0.95; g = v * 0.98; b = v * 1.04; }
          else { v = tex * 0.065; r = v * 0.65; g = v * 0.85; b = v * 1.15; dx = (x - C_LX) * A; dy = y - ly; v = tex * lamp * 0.0012 / (dx * dx + dy * dy + 0.02); r += v; g += v * 0.66; b += v * 0.3; }
        } else if (k === C_STONE) {
          a = K[n - cols] !== C_STONE ? 1 : 0;
          if (old) { v = 0.03 + a * 0.1; r = v; g = v; b = v; } else { v = 0.012 + a * 0.08; r = v * 0.7; g = v * 0.9; b = v * 1.15; }
        } else if (k === C_HULL || k === C_MAST) {
          v = 0.004; dx = (x - C_LX) * A; dy = y - ly; a = lamp * 0.00016 / (dx * dx + dy * dy + 0.0004); r = v + a; g = v + a * 0.66; b = v * 1.3 + a * 0.3;
        } else if (k === C_CAR) {
          /* nera, lucida: prende un filo di cielo sui bordi alti e una riga lungo la fiancata */
          a = K[n - cols] !== C_CAR && K[n - cols] !== C_CARWIN ? 1 : 0; e = K[n + 1] !== C_CAR && K[n + 1] !== C_CARWIN && K[n + 1] !== C_CHROME ? 1 : 0;
          v = 0.004 + a * 0.11 + (Math.abs(y - 0.757) < 0.005 && x > 0.11 && x < 0.47 ? 0.03 : 0);
          r = v * 0.65; g = v * 0.85; b = v * 1.15;
          v = e * 0.03 * lamp; r += v; g += v * 0.66; b += v * 0.3;
        } else if (k === C_CARWIN) {
          v = 0.015 + 0.07 * ss(0.745, 0.705, y) * (0.6 + 0.4 * noise(x * 30, y * 20)); r = v * 0.6; g = v * 0.82; b = v * 1.15;
        } else if (k === C_WHEEL) {
          v = 0.003; r = v; g = v; b = v * 1.2;
        } else if (k === C_HUB || k === C_CHROME) {
          v = 0.035 + 0.1 * lamp; r = v; g = v * 0.8; b = v * 0.55;
        } else if (k === C_M1 || k === C_M2 || k === C_LODI || k === C_BRC || k === C_BRH) {
          /* controluce: neri contro il mare, col freddo del cielo su una spalla e la brace che scalda una faccia */
          a = K[n - 1] !== k && K[n - 1] !== C_BRC && K[n - 1] !== C_BRH ? 1 : 0; e = K[n + 1] !== k && K[n + 1] !== C_BRC && K[n + 1] !== C_BRH ? 1 : 0;
          v = 0.004 + (a * 0.06 + e * 0.02) * ss(0.95, 0.6, y);
          r = v * 0.65; g = v * 0.85; b = v * 1.15;
          if (k === C_BRC) { v = (0.085 + 0.03 * Math.sin(x * 330 + y * 40)) * (0.6 + 0.4 * ss(0.97, 0.7, y)) + a * 0.05; r += v; g += v * 0.84; b += v * 0.6; }   /* il cappotto di cammello */
          v = (k === C_M1 ? k1 * 0.4 / (1 + d1 * 2600) : 0) + (k === C_M2 ? k2 * 0.4 / (1 + d2 * 2600) : 0) + 0.05 / (1 + (k === C_M1 ? d1 : (k === C_M2 ? d2 : 1)) * 9000);
          r += v; g += v * 0.42; b += v * 0.16;
        } else if (k === C_FIG) {
          a = K[n - 1] !== C_FIG ? 1 : 0; v = 0.012 + a * 0.02; r = v * 0.9; g = v; b = v * 1.1;
        } else if (k === C_BARCA) {
          a = K[n - cols] !== C_BARCA ? 1 : 0; v = 0.022 + 0.014 * (frac(y * 70 + x * 6) < 0.3 ? 1 : 0) + a * 0.09; r = v; g = v * 0.98; b = v * 0.95;
        } else if (k === C_REMO) {
          v = 0.07; r = v; g = v * 0.97; b = v * 0.9;
        }
        R[n] = r; G[n] = g; B[n] = b;
        if (old) { a = k === C_FIG || k === C_BARCA || k === C_REMO ? 0.3 : (k === C_ROCK ? 0.25 : 1); F.AR[n] += fogv * a * 0.95; F.AG[n] += fogv * a * 0.97; F.AB[n] += fogv * a * 0.9; }
        else {
          if (k <= C_ROCK) { F.AR[n] += lv; F.AG[n] += lv * 0.66; F.AB[n] += lv * 0.3; }
          if (k >= C_M1 && k <= C_BRH) { em *= 0.25; }
          F.AR[n] += em + fogv * 0.7; F.AG[n] += em * 0.4 + fogv * 0.85; F.AB[n] += em * 0.14 + fogv;
        }
      }
      if (old) {
        gabbiano(F, 0.42 + 0.1 * Math.sin(t * 0.3), 0.2 + 0.04 * Math.sin(t * 0.5), Math.sin(t * 5), 0.05);
        gabbiano(F, 0.64 + 0.07 * Math.sin(t * 0.24 + 1), 0.28 + 0.03 * Math.cos(t * 0.42), Math.sin(t * 4.3 + 2), 0.08);
      } else {
        /* le due braci, e il punto della lanterna */
        n = Math.floor(C_E1[1] * F.rows) * cols + Math.floor(C_E1[0] * cols); v = 0.5 + 5 * k1; R[n] = v; G[n] = v * 0.3; B[n] = v * 0.1;
        n = Math.floor(C_E2[1] * F.rows) * cols + Math.floor(C_E2[0] * cols); v = 0.5 + 5 * k2; R[n] = v; G[n] = v * 0.3; B[n] = v * 0.1;
        n = Math.floor(ly * F.rows) * cols + Math.floor(C_LX * cols); v = 5 * lamp; R[n] = v; G[n] = v * 0.78; B[n] = v * 0.4;
      }
    };
  }

  Film.add({ strada: strada(false), stradaGiorno: strada(true), torre: torre(false), torreGiorno: torre(true),
    lente: lente(false), lente4: lente(true), cala: cala(false), cala44: cala(true) });
})();
