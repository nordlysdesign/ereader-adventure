/* ==================================================================
   ACQUA CHETA, STILE «FILM»: la fermata della corriera (notte e
   giorno), Piazza della Pieve (notte e giorno), il coronamento la
   notte dell'8 febbraio, la strada del lago (giorno, e la notte del
   collaudo). Fatte come la scena modello (film-vialibera-golfo.js):
   una mappa fissa dice che cosa c'è in ogni punto, un giro solo sulle
   celle dà a ogni cosa la sua luce, le luci nell'aria vanno nei
   buffer A, e la neve (F.snow) le prende da lì.
   Stati: fermata { bus: 0..1 dove sta la corriera, noAda, sereno }
   (con noAda la corriera arriva: la si vede di fronte, coi fari);
   pieve { sereno }; fermataGiorno e pieveGiorno { disgelo }.
   ================================================================== */
(function () {
  "use strict";
  var A = Film.ASPECT, h2 = Film.h2, noise = Film.noise, fbm = Film.fbm, sat = Film.sat, ss = Film.ss, mix = Film.mix, COLS = Film.COLS;

  /* ---------- cose in comune ---------- */
  /* una spezzata: l'altezza in x (i punti in ordine di x) */
  function lin(P, x) {
    var i;
    if (x <= P[0][0]) { return P[0][1]; }
    for (i = 1; i < P.length; i++) { if (x <= P[i][0]) { return mix(P[i - 1][1], P[i][1], (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0])); } }
    return P[P.length - 1][1];
  }
  /* quanto dista un punto da una spezzata (in unità d'altezza) */
  function dpoly(P, x, y) {
    var i, ax, ay, bx, by, k, dx, dy, d, best = 9;
    for (i = 1; i < P.length; i++) {
      ax = P[i - 1][0] * A; ay = P[i - 1][1]; bx = P[i][0] * A; by = P[i][1];
      dx = bx - ax; dy = by - ay; k = sat(((x * A - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
      dx = x * A - ax - k * dx; dy = y - ay - k * dy; d = dx * dx + dy * dy; if (d < best) { best = d; }
    }
    return Math.sqrt(best);
  }
  /* Ada di spalle: cappotto, nuca, cappello di feltro. (cx, fy) i piedi, s l'altezza */
  function ada(x, y, cx, fy, s) {
    var lx = (x - cx) * A / s, ly = (y - fy) / s, w;
    if (ly > 0.1 || ly < -1) { return false; }
    if (ly > -0.74) { w = mix(0.165, 0.215, (ly + 0.74) / 0.84); if (ly < -0.66) { w *= ss(-0.75, -0.66, ly) * 0.35 + 0.65; } return Math.abs(lx) < w; }
    if (lx * lx + (ly + 0.8) * (ly + 0.8) * 0.8 < 0.0045) { return true; }
    if (Math.abs(ly + 0.862) < 0.014 && Math.abs(lx) < 0.155) { return true; }
    return ly < -0.862 && ly > -0.975 && Math.abs(lx) < 0.078 - 0.012 * ss(-0.9, -0.975, ly);
  }
  /* un filo di fumo che sale da (ex, ey), piegato dal vento (lean), lungo len */
  function fumo(x, y, t, ex, ey, lean, len) {
    var u = ey - y, cx, w;
    if (u <= 0 || u > len) { return 0; }
    cx = ex + lean * u + 0.012 * Math.sin(u * 34 - t * 1.3) * (u / len + 0.2);
    w = 0.004 + u * 0.12; cx = (x - cx) * A;
    if (Math.abs(cx) > w * 2.5) { return 0; }
    return Math.exp(-(cx * cx) / (w * w)) * (1 - u / len) * (0.35 + noise(x * 50, y * 40 + t * 1.1));
  }
  /* una stella, se nella cella ce n'è una: tremola piano */
  function stella(n, t) {
    var i = n % COLS, j = (n - i) / COLS, h = h2(i * 3 + 1, j * 7 + 2);
    if (h < 0.982) { return 0; }
    return (h - 0.982) / 0.018 * (0.55 + 0.45 * Math.sin(t * (1.5 + h * 3) + h * 90)) * 0.3;
  }
  /* il cielo di giorno, coperto: a banchi, più chiaro delle cose */
  function cieloG(c, y, yh) { return 0.13 + 0.2 * ss(0.25, 0.75, c) + 0.08 * ss(0, yh, y); }
  /* gli alberi di un versante: abeti in file irregolari. top(x): la cresta; crk(x): sotto questa riga sono inclinati di lean */
  function alberi(x, y, top, crk, sx, th, lean) {
    var sy = th * 0.62, gi = Math.floor(x / sx), gj = Math.floor(y / sy), a, b, i, j, bx, by, h, u, cx, w, k;
    for (b = 0; b <= 2; b++) {
      for (a = -1; a <= 1; a++) {
        i = gi + a; j = gj + b;
        if (h2(i, j * 7 + 3) < 0.3) { continue; }
        bx = (i + 0.15 + 0.7 * h2(i, j)) * sx; by = (j + 0.2 + 0.6 * h2(j + 11, i + 5)) * sy;
        if (by < top(bx) + th * 0.5) { continue; }
        h = th * (0.55 + 0.6 * h2(i + 9, j));
        u = (by - y) / h; if (u < 0 || u > 1) { continue; }
        k = crk && by > crk(bx) + 0.004 ? lean : 0;
        cx = bx + k * (by - y);
        w = (0.34 * (1 - u) + 0.05) * h / A;
        if (Math.abs(x - cx) < w) { return 1; }
      }
    }
    return 0;
  }

  /* ==================================================================
     LA FERMATA. Il capolinea in cima alla salita: la strada che viene
     su dalla valle a tornanti, il lampione col suo cono, la palina, la
     valigia, Ada di spalle; in fondo, tra i due fianchi della valle,
     il muro chiaro della diga.
     ================================================================== */
  var FY = 0.6;                                   /* dove la neve del piazzale incontra il fondo */
  var FLX = [[0, 0.31], [0.07, 0.21], [0.13, 0.255], [0.22, 0.13], [0.3, 0.265], [0.37, 0.37], [0.42, 0.455], [0.47, 0.6]];
  var FRX = [[0.53, 0.6], [0.575, 0.455], [0.625, 0.37], [0.69, 0.235], [0.76, 0.15], [0.83, 0.255], [0.9, 0.115], [1, 0.2]];
  var FFAR = [[0.3, 0.4], [0.37, 0.33], [0.43, 0.37], [0.5, 0.3], [0.56, 0.345], [0.63, 0.31], [0.72, 0.37]];
  var BX = 0.215, BY = 0.243;                     /* la lampadina del lampione, ferma */
  var ACX = 0.64, ACY = 1.07, ACS = 0.38;         /* Ada */
  var CAX = 0.578;                                /* il casello in cima alla diga */
  function fnear(x) { return (x < 0.5 ? lin(FLX, x) : lin(FRX, x)) + 0.008 * (noise(x * 34, 1) - 0.5); }
  function fdamTop(x) { return 0.432 + 0.008 * (1 - sat(Math.pow((x - 0.5) / 0.09, 2))); }
  /* la strada: centro e mezza larghezza a una certa altezza (sale a tornanti verso la valle) */
  function fu(y) { return sat((y - FY) / (1 - FY)); }
  function froadC(y) { var u = fu(y); return 0.5 + 0.035 * Math.sin(2.1 / (u + 0.1)) * (0.25 + u) * (1 - u * 0.7) + 0.02 * u; }
  function froadW(y) { return 0.008 + fu(y) * 0.33; }
  var F_SKY = 0, F_FAR = 1, F_MT = 2, F_DAM = 3, F_CREST = 4, F_CAS = 5, F_GND = 6, F_POLE = 10, F_ARM = 11, F_PAL = 12, F_SIGN = 13, F_TT = 14, F_CASE = 15, F_ADA = 16;
  function fmap(x, y) {
    if (ada(x, y, ACX, ACY, ACS)) { return F_ADA; }
    if (x > 0.8 && x < 0.878 && y > 0.905 && y < 0.99) { return F_CASE; }
    if (x > 0.822 && x < 0.856 && y > 0.893 && y <= 0.905 && (x < 0.828 || x > 0.85 || y < 0.899)) { return F_CASE; }
    if (x > 0.715 && x < 0.865 && y > 0.29 && y < 0.36) { return F_SIGN; }
    if (x > 0.745 && x < 0.835 && y > 0.42 && y < 0.525) { return F_TT; }
    if (Math.abs(x - 0.79) < 0.0045 && y > 0.29 && y < 0.83) { return F_PAL; }
    if (Math.abs(x - 0.155) < 0.0055 && y > 0.215 && y < 0.84) { return F_POLE; }
    if (x > 0.15 && x < 0.218 && Math.abs(y - (0.222 - 0.0004 / (x - 0.145) * 0 - 0.012 * ss(0.155, 0.2, x) + 0.012 * ss(0.19, 0.218, x))) < 0.0045) { return F_ARM; }
    if (y >= FY) { return F_GND; }
    if (y > fnear(x)) { return F_MT; }
    if (y > fdamTop(x)) { return F_DAM; }
    if (y > fdamTop(x) - 0.007 && x > 0.4 && x < 0.6) { return Math.abs(x - CAX) < 0.008 && y > fdamTop(x) - 0.007 ? F_CAS : F_CREST; }
    if (Math.abs(x - CAX) < 0.008 && y > fdamTop(x) - 0.02) { return F_CAS; }
    if (y > lin(FFAR, x) + 0.01 * noise(x * 40, 4)) { return F_FAR; }
    return F_SKY;
  }
  /* quanta neve e quale (chiaro): i versanti hanno bosco e canaloni, il piazzale ha le carreggiate e le orme */
  function falb(x, y) {
    var v, u, e, c, w, d, i, px, py;
    if (y < FY) {
      v = fbm(x * 9, y * 16);
      v = 0.25 + 0.75 * ss(0.42, 0.62, v + 0.25 * (noise(x * 70, y * 5) - 0.5));       /* il bosco e la neve, a chiazze lunghe giù per i canaloni */
      return v;
    }
    u = fu(y); c = froadC(y); w = froadW(y); e = (x - c) / w;
    v = 0.86 + 0.14 * noise(x * 30, y * 50);
    if (Math.abs(e) < 1) {
      v *= 0.78;                                                                         /* la neve battuta della strada */
      d = Math.min(Math.abs(e - 0.42), Math.abs(e + 0.42));
      if (d < 0.11) { v *= 0.45 + 0.35 * (d / 0.11); }                                    /* le carreggiate */
      else if (d < 0.17) { v *= 1.08; }
    } else if (Math.abs(e) < 1.25) { v *= 1.06 + 0.1 * noise(x * 90, y * 20); }          /* il cumulo dello spazzaneve */
    /* le orme di Ada, dalla corriera a dove sta */
    for (i = 0; i < 7; i++) {
      px = 0.57 + i * 0.012 + (i % 2) * 0.012; py = 0.83 + i * 0.03;
      d = Math.pow((x - px) * A / 0.009, 2) + Math.pow((y - py) / 0.007, 2);
      if (d < 1) { v *= 0.5 + 0.4 * d; }
    }
    return v;
  }
  function fermata(day) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo("fermata.k", fmap), AL = F.memo("fermata.alb", falb), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, C = F.cols, AR = F.AR, AG = F.AG, AB = F.AB;
      var n, x, y, k, r, g, b, v, a, e, dx, dy, d, w, fog, alb, lit, sh, i, cl, q, u;
      var sereno = !!st.sereno, snowy = !day && !sereno, noA = day || !!st.noAda;
      /* la lampadina dondola appena nel vento, e la luce con lei */
      var sw = day ? 0 : 0.0035 * Math.sin(t * 0.9) + 0.0015 * Math.sin(t * 2.3), bx = BX + sw, by = BY, lampP = day ? 0 : 0.92 + 0.08 * noise(t * 2.2, 5);
      var cas = 0.8 + 0.2 * noise(t * 1.6, 2);
      /* la corriera: p = 0 vicina, 1 in fondo ai tornanti. Con noAda arriva (di fronte, coi fari), altrimenti riparte (di schiena, i fanalini) */
      var p = day ? -1 : (st.bus === undefined ? (t % 50) / 17 : st.bus), on = p >= 0 && p < 1.02, front = !!st.noAda;
      var s = 1 - 0.84 * p, yb = 0.9 - 0.27 * p, bc = froadC(yb), bw = 0.088 * s, bh = 0.155 * s, vis = 1 - 0.55 * ss(0.7, 1.02, p);
      var l1x = bc - bw * 0.8, l2x = bc + bw * 0.8, ly = yb - bh * (front ? 0.22 : 0.21), lsz = 0.00012 * s * s + 0.000004;
      var amb = day ? 1 : 0.032, aR = day ? 0.92 : 0.55, aG = day ? 0.97 : 0.72, aB = day ? 1.05 : 1.08;
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; alb = AL[n]; r = g = b = 0;
        if (noA && (k === F_ADA || k === F_CASE)) { k = F_GND; }
        /* la foschia della neve che cade: veli che passano (o, di giorno, la foschia della valle) */
        fog = fbm(x * 3.2 - t * 0.06, y * 4.5 - t * 0.11);
        dx = (x - bx) * A; dy = y - by; d = dx * dx + dy * dy;
        if (k === F_SKY) {
          if (day) { v = cieloG(fog, y, FY) * 0.8; r = v * 0.92; g = v * 0.97; b = v * 1.04; }
          else {
            v = sereno ? mix(0.004, 0.016, y / FY) : mix(0.014, 0.034, y / FY) + ss(0.35, 0.75, fog) * 0.02;
            r = v * 0.6; g = v * 0.76; b = v * 1.12;
            if (sereno) { v = stella(n, t); r += v * 0.85; g += v * 0.9; b += v; }
          }
        } else if (k === F_FAR) {
          /* le montagne di là dalla diga: quasi cielo */
          v = day ? 0.22 + 0.06 * alb * noise(x * 30, y * 30) : 0.014 + 0.008 * noise(x * 40, y * 30) + (sereno ? 0.006 : 0);
          r = v * 0.9; g = v * 0.97; b = v * 1.08;
        } else if (k === F_MT) {
          /* i fianchi della valle: neve e bosco. Di notte appena, di giorno grigi nella foschia che li schiarisce verso il fondo */
          a = ss(0.02, 0.0, y - fnear(x));                                                   /* la cresta, un filo più chiara */
          if (day) {
            v = (0.025 + 0.3 * alb * alb) * (0.8 + 0.3 * noise(x * 50, y * 70)) + 0.06 * a;
            v = mix(v, 0.22, 0.12 + 0.3 * ss(0.15, 0.6, y) * (1 - Math.abs(x - 0.5) * 1.4));
            r = v * 0.93; g = v * 0.97; b = v * 1.03;
          } else {
            v = (0.003 + 0.05 * alb * alb) * (0.8 + 0.3 * noise(x * 50, y * 70)) + 0.02 * a;
            if (!sereno) { v = mix(v, 0.026, 0.3 * ss(0.2, 0.6, y)); }
            r = v * 0.62; g = v * 0.78; b = v * 1.12;
          }
        } else if (k === F_DAM) {
          /* il muro della diga: un arco di calcestruzzo, più chiaro del cielo, coi giunti e le colature */
          a = (x - 0.5) / 0.09; e = Math.floor((x - 0.4) * 160);
          v = (0.75 + 0.2 * noise(x * 120, y * 14)) * (1 - 0.25 * a * a) * (Math.abs(((x - 0.4) * 160) - e - 0.5) > 0.44 ? 0.75 : 1);
          v *= 1 - 0.3 * ss(fdamTop(x) + 0.006, FY, y);
          if (day) { v = 0.42 * v + 0.12; r = v * 0.97; g = v; b = v * 1.03; }
          else { v *= sereno ? 0.13 : 0.11; r = v * 0.66; g = v * 0.8; b = v * 1.08; v = 0.15 * cas / (1 + Math.pow((x - CAX) * A * 60, 2) + Math.pow((y - fdamTop(x)) * 60, 2)); r += v; g += v * 0.6; b += v * 0.25; }
        } else if (k === F_CREST) {
          v = day ? 0.62 : 0.14; r = v * 0.9; g = v * 0.97; b = v * 1.06;
        } else if (k === F_CAS) {
          /* il casello: una finestrina accesa (la stufa del guardiano) */
          if (Math.abs(x - CAX) < 0.003 && y > fdamTop(x) - 0.015 && y < fdamTop(x) - 0.006) { v = (day ? 0.5 : 1.4) * cas; r = v; g = v * 0.6; b = v * 0.22; }
          else { v = day ? 0.1 : 0.012; r = v; g = v; b = v * 1.1; }
        } else if (k === F_GND) {
          /* la neve del piazzale */
          lit = 0;
          if (!day) {
            dx = (x - bx) * A * (1 + (1 - y) * 1.1); dy = (y - 0.86) * 2.5; lit = lampP * 0.8 / (1 + (dx * dx + dy * dy) * 85);
            dx = x - 0.21; if (x > 0.17 && Math.abs(y - 0.845 - dx * 0.05) < 0.006 && x < 0.3) { lit *= 0.5; }      /* la neve sotto il palo */
          }
          sh = 1;
          /* le ombre: sotto la valigia, dietro la palina, ai piedi del lampione */
          dx = (x - 0.84) * A; dy = (y - 0.993) * 3; sh *= 1 - 0.6 * Math.exp(-(dx * dx + dy * dy) / 0.0016);
          dx = (x - 0.155) * A; dy = (y - 0.842) * 3; sh *= 1 - 0.5 * Math.exp(-(dx * dx + dy * dy) / 0.0006);
          if (!day) {
            dx = x - 0.79; if (dx > 0 && dx < 0.21 && Math.abs(y - 0.832 - dx * 0.08) < 0.004 + dx * 0.012) { lit *= 0.35 + 0.65 * ss(0.05, 0.21, dx); }
            dx = x - 0.875; if (dx > -0.01 && dx < 0.14 && y > 0.94 && y < 0.995 + dx * 0.1 && !noA) { lit *= 0.4 + 0.6 * ss(0, 0.14, dx); }
          } else {
            dx = x - 0.79; if (dx > 0 && dx < 0.19 && Math.abs(y - 0.832 - dx * 0.06) < 0.003 + dx * 0.01) { sh *= 0.62 + 0.38 * ss(0, 0.19, dx); }
            dx = x - 0.158; if (dx > 0 && dx < 0.24 && Math.abs(y - 0.842 - dx * 0.05) < 0.004 + dx * 0.012) { sh *= 0.6 + 0.4 * ss(0, 0.24, dx); }
          }
          a = 0.82 + 0.18 * ss(FY, FY + 0.06, y);
          if (day) {
            v = alb * (0.24 + 0.06 * fu(y)) * sh * a;
            u = (x - froadC(y)) / froadW(y);
            if (Math.abs(u) < 1) { v = v * 0.5 + 0.015; r = v * 1.0; g = v * 0.95; b = v * 0.9; }        /* la neve sporca della strada */
            else { r = v * 0.88 + 0.01 * (1 - sh); g = v * 0.95 + 0.012 * (1 - sh); b = v * 1.05 + 0.03 * (1 - sh); }   /* le ombre si fanno azzurre */
            v = mix(0, 0.12, ss(FY + 0.08, FY, y)); r = mix(r, 0.2, v); g = mix(g, 0.21, v); b = mix(b, 0.22, v);
          } else {
            r = alb * (amb * sh * aR * a + lit); g = alb * (amb * sh * aG * a + lit * 0.62); b = alb * (amb * sh * aB * a + lit * 0.26);
            /* i cristalli che brillano nella luce */
            if (lit > 0.05) { e = h2(n, 5); if (e > 0.93) { v = lit * (e - 0.93) * 30 * Math.max(0, Math.sin(t * 3 + e * 60)); r += v; g += v * 0.8; b += v * 0.55; } }
          }
          /* la corriera sulla neve: i fanalini (o i fari) e il rosso che ci cola */
          if (on) {
            dy = y - yb;
            if (!front && dy > -0.01) { for (i = 0; i < 2; i++) { dx = (x - (i ? l2x : l1x)) / (0.02 + dy * 0.6 + 0.02 * s); v = 0.14 * vis * s * Math.exp(-dx * dx) * Math.exp(-dy * 22 / (s + 0.2)) * (0.6 + 0.4 * alb); r += v; g += v * 0.18; b += v * 0.1; } }
            if (front && dy > -0.01) { dx = (x - bc) / (bw * 1.2 + dy * 0.7); v = 0.6 * vis * s * Math.exp(-dx * dx) * Math.exp(-dy * 7 / (s + 0.2)) * alb; r += v; g += v * 0.9; b += v * 0.72; }
            if (!front && dy < -bh * 0.5 && dy > -bh * 3) { dx = (x - bc) / (bw * (1.1 - dy * 3)); v = 0.18 * vis * s * Math.exp(-dx * dx) * ss(-bh * 3, -bh * 0.9, dy) * alb; r += v; g += v * 0.88; b += v * 0.7; }
          }
        } else if (k === F_POLE || k === F_ARM) {
          /* il lampione: ghisa nera, con la luce che ci scivola sopra vicino alla lampadina e un filo di neve dalla parte del vento */
          v = 0.008 + (day ? 0.035 : 0) + (day ? (K[n - 1] !== k ? 0.03 : 0) : 0.45 * lampP * Math.exp(-d * 120) + (K[n - 1] !== k ? 0.04 * lampP / (1 + d * 30) : 0));
          if (K[n + 1] !== k && k === F_POLE) { v += day ? 0.12 : 0.012; }
          r = v; g = v * (day ? 0.97 : 0.7); b = v * (day ? 1.02 : 0.45);
        } else if (k === F_PAL) {
          v = day ? 0.03 + (K[n + 1] !== k ? 0.1 : 0) : 0.006 + (K[n - 1] !== k ? 0.03 : 0);
          r = v; g = v * (day ? 0.98 : 0.8); b = v * (day ? 1.02 : 0.7);
        } else if (k === F_SIGN || k === F_TT) {
          /* la tabella FERMATA e l'orario: smalto chiaro con le righe scure (le lettere non si leggerebbero) */
          if (k === F_SIGN) {
            a = (x - 0.715) / 0.15; e = (y - 0.29) / 0.07;
            v = (a < 0.04 || a > 0.96 || e < 0.1 || e > 0.88) ? 0.25 : 0.62;
            if (e > 0.33 && e < 0.66 && a > 0.14 && a < 0.86 && h2(Math.floor(a * 26), 3) > 0.25 && (a * 26) % 1 < 0.72) { v = 0.08; }
            if (e < 0.1) { v = day ? 0.95 : 0.5; }                                          /* la neve in cima */
          } else {
            a = (x - 0.745) / 0.09; e = (y - 0.42) / 0.105;
            v = (a < 0.05 || a > 0.95 || e < 0.06 || e > 0.94) ? 0.15 : 0.45;
            if (e > 0.2 && e < 0.85 && (e * 7) % 1 < 0.38 && a > 0.12 && a < 0.88 && h2(Math.floor(a * 12), Math.floor(e * 7)) > 0.3) { v = 0.09; }
          }
          v *= day ? 0.62 : 0.035 + 0.03 * ss(0.95, 0.6, x);
          r = v * (day ? 0.96 : 0.75); g = v * (day ? 0.98 : 0.85); b = v * (day ? 1.02 : 1.05);
        } else if (k === F_CASE) {
          /* la valigia, contro la neve: nera, il bordo d'ambra e un velo di neve sopra */
          if (noA) { k = F_GND; v = alb * amb; r = v * aR; g = v * aG; b = v * aB; }
          else { v = 0.006 + (K[n - C] !== k ? 0.05 : 0) + (K[n - 1] !== k ? 0.03 : 0); r = v * 0.95; g = v * 0.78; b = v * 0.7; if (K[n - C] !== k) { b += 0.03; g += 0.012; } }
        } else if (k === F_ADA) {
          if (noA) { v = alb * amb; r = v * aR; g = v * aG; b = v * aB; }
          else {
            /* controluce: nera, il filo d'ambra dalla parte del lampione, e la neve che le si posa sul cappello e sulle spalle */
            a = K[n - 1] !== k ? 1 : (K[n - 2] !== k ? 0.35 : 0);
            v = 0.005 + a * 0.38 * lampP * (0.4 + 0.6 * ss(1, 0.72, y));
            r = v; g = v * 0.64; b = v * 0.32;
            if (K[n - C] !== k) { v = 0.035 + 0.06 * lampP; r += v * 0.85; g += v * 0.9; b += v * 1.05; }
            if (K[n + 1] !== k) { r += 0.008; g += 0.012; b += 0.02; }
          }
        }
        /* la corriera, sopra il fondo: una scatola nera coi vetri accesi, i fanalini rossi (o i fari), la neve sul tetto */
        if (on && Math.abs(x - bc) < bw * 1.05 && y < yb + 0.004 && y > yb - bh * 1.05 && !(k === F_ADA && !noA) && !(k === F_CASE && !noA) && k !== F_POLE && k !== F_PAL && k !== F_SIGN && k !== F_TT) {
          u = (x - bc) / bw; q = (yb - y) / bh;
          if (Math.abs(u) < 1 && q > 0 && q < 1 - 0.1 * Math.pow(Math.abs(u), 6)) {
            cl = 1;
            if (q < 0.11 && Math.abs(Math.abs(u) - 0.66) < 0.2) { v = 0.003; r = g = b = v; cl = 0; }                       /* le ruote */
            else if (q < 0.11) { v = 0.006; r = g = b = v; cl = 0; }
            if (cl) {
              v = 0.01 + 0.1 * lampP * ss(-0.6, -1, u) * (front ? 0.5 : 1);                        /* la carrozzeria, col lampione sul fianco */
              r = v * 0.9; g = v * 0.75; b = v * 0.6;
              if (q > 0.95) { v = 0.04 + 0.05 * lampP; r = v * 0.85; g = v * 0.92; b = v * 1.05; }  /* la neve sul tetto */
              if (front) {
                if (q > 0.5 && q < 0.88 && Math.abs(u) < 0.88 && Math.abs(u) > 0.04) { v = 0.12 + 0.05 * noise(t * 2, 3); r = v; g = v * 0.75; b = v * 0.45; if (q > 0.8) { r *= 0.4; g *= 0.4; b *= 0.4; } }   /* il parabrezza, e l'autista dietro */
                if (Math.abs(Math.abs(u) - 0.72) < 0.14 && q > 0.15 && q < 0.3) { v = 7 * vis; r = v; g = v * 0.92; b = v * 0.75; }       /* i fari */
                if (Math.abs(u) < 0.5 && q > 0.36 && q < 0.44) { v = 0.5 * vis; r = v; g = v * 0.8; b = v * 0.5; }                       /* la tabella della linea */
              } else {
                if (q > 0.55 && q < 0.86 && Math.abs(u) < 0.85 && Math.abs(u) > 0.06) { v = 0.22 * (0.9 + 0.1 * noise(t * 1.7, 9)); r = v; g = v * 0.68; b = v * 0.34; if (Math.abs(u) > 0.3 && Math.abs(u) < 0.36) { r *= 0.2; g *= 0.2; b *= 0.2; } }   /* il lunotto, coi passeggeri */
                if (Math.abs(Math.abs(u) - 0.8) < 0.1 && q > 0.16 && q < 0.26) { v = 2.4 * vis; r = v; g = v * 0.16; b = v * 0.08; }       /* i fanalini */
                if (Math.abs(u) < 0.17 && q > 0.12 && q < 0.2) { v = 0.25; r = v; g = v * 0.9; b = v * 0.7; }                           /* la targa, col suo lumino */
              }
            }
            r *= vis; g *= vis; b *= vis;
            if (vis < 1) { v = (1 - vis) * 0.02; r += v * 0.6; g += v * 0.76; b += v; }
          }
        }
        R[n] = r; G[n] = g; B[n] = b;
        /* nell'aria: il lampione (alone e cono), i veli di neve, la corriera */
        if (!day) {
          v = lampP * (0.0006 / (d + 0.0005));
          if (dy > 0) { w = 0.016 + dy * 0.42; v += lampP * 0.24 * Math.exp(-(dx * dx) / (w * w)) / (1 + dy * 5.5); }
          a = (k === F_ADA || k === F_CASE) && !noA ? 0.3 : 1;
          AR[n] += v * a; AG[n] += v * 0.64 * a; AB[n] += v * 0.3 * a;
          if (snowy) { v = (0.004 + 0.012 * ss(0.4, 0.8, fog)) * (0.3 + 0.7 * ss(0.95, FY, y)); AR[n] += v * 0.6; AG[n] += v * 0.76; AB[n] += v; }
          v = 0.08 * cas / (1 + Math.pow((x - CAX) * A * 90, 2) + Math.pow((y - 0.428) * 90, 2)); AR[n] += v; AG[n] += v * 0.6; AB[n] += v * 0.25;
          if (on) {
            if (front) {
              for (i = 0; i < 2; i++) { dx = (x - (i ? l2x : l1x)) * A; dy = y - ly; e = dx * dx + dy * dy; v = 0.9 * vis * lsz / (e + lsz); AR[n] += v; AG[n] += v * 0.92; AB[n] += v * 0.75; }
              dx = (x - bc) * A; dy = y - ly; if (dy > -0.02) { w = bw * 0.9 + Math.max(0, dy) * 0.5; v = 0.3 * vis * s * Math.exp(-(dx * dx) / (w * w)) / (1 + Math.max(0, dy) * 14 / s); AR[n] += v; AG[n] += v * 0.9; AB[n] += v * 0.75; }
            } else {
              for (i = 0; i < 2; i++) { dx = (x - (i ? l2x : l1x)) * A; dy = y - ly; e = dx * dx + dy * dy; v = 0.55 * vis * lsz / (e + lsz * 0.7); AR[n] += v; AG[n] += v * 0.16; AB[n] += v * 0.1; }
              /* i fari, davanti a lei: frugano la neve oltre il tetto */
              dx = (x - bc) * A; dy = yb - bh - y; if (dy > -0.01) { w = bw * 0.6 + Math.max(0, dy) * 0.7; v = 0.07 * vis * s * Math.exp(-(dx * dx) / (w * w)) / (1 + Math.max(0, dy) * 10 / s); AR[n] += v; AG[n] += v * 0.9; AB[n] += v * 0.74; }
              /* il fumo dello scarico, rosso dei fanalini */
              v = fumo(x, y, t, bc - bw * 0.45, yb - 0.01 * s, -0.25, 0.14 * s + 0.02); if (v) { v *= 0.05 * vis * s; AR[n] += v; AG[n] += v * 0.35; AB[n] += v * 0.3; }
            }
          }
        } else {
          /* di giorno: la foschia della valle, il fumo del casello, la neve alzata dal vento sulle creste */
          v = 0.035 * ss(0.3, 0.6, y) * ss(0.75, FY, y) * (0.6 + 0.6 * fog); AR[n] += v * 0.9; AG[n] += v * 0.95; AB[n] += v;
          v = fumo(x, y, t, CAX + 0.002, 0.418, 0.25, 0.09); if (v) { v *= 0.07; AR[n] += v; AG[n] += v; AB[n] += v * 1.04; }
          if (y < 0.3) { v = Math.pow(sat(noise(x * 22 - t * 0.9, y * 30) * 1.25 - 0.25), 3) * 0.12 * (Math.exp(-Math.pow((x - 0.22 - (y - 0.13) * -1.5) * 10, 2)) + Math.exp(-Math.pow((x - 0.9 - (y - 0.115) * -1.2) * 10, 2))) * ss(0.3, 0.1, y); AR[n] += v; AG[n] += v; AB[n] += v * 1.04; }
        }
      }
      /* di notte, la lampadina e il piattello sopra tutto */
      if (!day) {
        for (n = 0; n < F.n; n++) {
          x = X[n]; y = Y[n]; if (Math.abs(x - bx) > 0.03 || Math.abs(y - by) > 0.025) { continue; }
          dx = (x - bx) * A; dy = y - by;
          if (dy < -0.003 && dy > -0.012 && Math.abs(dx) < 0.018 - (dy + 0.012) * 0.6) { v = 0.02 + 0.06 * lampP; R[n] = v; G[n] = v * 0.7; B[n] = v * 0.45; }
          else if (dx * dx + dy * dy < 0.00004) { v = 8 * lampP; R[n] = v; G[n] = v * 0.8; B[n] = v * 0.5; }
        }
      } else {
        /* il lampione spento: il globo, freddo */
        for (n = 0; n < F.n; n++) {
          x = X[n]; y = Y[n]; if (Math.abs(x - bx) > 0.03 || Math.abs(y - by) > 0.025) { continue; }
          dx = (x - bx) * A; dy = y - by;
          if (dy < -0.003 && dy > -0.012 && Math.abs(dx) < 0.018 - (dy + 0.012) * 0.6) { v = dy < -0.009 ? 0.6 : 0.05; R[n] = v; G[n] = v; B[n] = v * 1.04; }
          else if (dx * dx + dy * dy < 0.00004) { R[n] = 0.16; G[n] = 0.17; B[n] = 0.18; }
        }
        /* due corvi che girano sopra la valle, e la neve che gocciola dalla tabella */
        for (i = 0; i < 2; i++) {
          a = 0.32 + i * 0.12 + Math.sin(t * 0.21 + i * 2) * 0.1; e = 0.17 + i * 0.05 + Math.cos(t * 0.3 + i) * 0.04; q = Math.sin(t * 6 + i * 2);
          for (n = 0; n < F.n; n++) { x = X[n]; y = Y[n]; dx = Math.abs(x - a) * A; if (dx > 0.014 || Math.abs(y - e) > 0.015) { continue; } if (Math.abs(y - e + dx * q * 0.7 - 0.004 * q) < 0.0055) { R[n] = G[n] = B[n] = 0.012; } }
        }
        for (i = 0; i < (st.disgelo ? 5 : 2); i++) {
          a = (t * (1.3 + 0.3 * i) + i * 2.1) % 5;
          if (a < 2.6) { x = 0.725 + i * 0.03; y = 0.365 + a * a * 0.028; if (y < 0.82) { n = Math.floor(y * F.rows) * C + Math.floor(x * C); R[n] += 0.3; G[n] += 0.31; B[n] += 0.33; } }
        }
      }
      if (snowy) { F.snow(t, { k: 1, amb: 0.03, wind: 0.35 }); }
      else if (!day) { F.snow(t, { k: 0.06, amb: 0.01 }); }
    };
  }

  /* ==================================================================
     PIAZZA DELLA PIEVE. A sinistra la chiesa e il campanile, a destra
     l'albergo «Alla Posta», in mezzo la fontana gelata col ghiacciolo;
     dietro i tetti la Marcia, scura (di giorno con la crepa a M).
     ================================================================== */
  var PG = 0.786;                                 /* dove comincia la neve della piazza */
  var PMAR = [[0, 0.29], [0.12, 0.17], [0.26, 0.11], [0.43, 0.18], [0.6, 0.095], [0.76, 0.16], [0.88, 0.11], [1, 0.2]];
  var PCRK = [[0.35, 0.265], [0.405, 0.2], [0.45, 0.245], [0.505, 0.178], [0.56, 0.24]];
  var PW = [[0.643, 0.703, 0.41, 0.5], [0.762, 0.822, 0.41, 0.5], [0.881, 0.941, 0.41, 0.5], [0.643, 0.703, 0.643, 0.732], [0.881, 0.941, 0.643, 0.732]];
  var P_SKY = 0, P_MAR = 1, P_BACK = 2, P_BROOF = 3, P_CH = 4, P_CHROOF = 5, P_ROSE = 6, P_CDOOR = 7, P_CWIN = 8, P_CROSS = 9, P_CAMP = 10, P_SPIRE = 11, P_BELF = 12, P_CLOCK = 13,
    P_ALB = 14, P_AROOF = 15, P_CHIM = 16, P_SIGN = 17, P_ADOOR = 18, P_GND = 19, P_RIM = 20, P_ICE = 21, P_BASIN = 22, P_COL = 23, P_ICICLE = 24, P_BWIN = 25, P_W = 30;
  function pbackTop(x) { var e = Math.floor(x * 38); return 0.46 + 0.04 * h2(e, 3) - 0.025 * ss(0.3, 0.7, h2(e, 9)); }
  function pmar(x) { return lin(PMAR, x) + 0.01 * (noise(x * 30, 2) - 0.5); }
  function pmap(x, y) {
    var i, w, dx, dy, rr;
    /* la fontana */
    dx = (x - 0.476) / 0.107; dy = (y - 0.9) / 0.036; rr = dx * dx + dy * dy;
    if (x > 0.502 && x < 0.512 && y > 0.802 && y < 0.88 - 0.06 * Math.abs(x - 0.507) / 0.005 && Math.abs(x - 0.507) < 0.005 * (1 - (y - 0.802) / 0.08)) { return P_ICICLE; }
    if (x > 0.488 && x < 0.508 && Math.abs(y - 0.802) < 0.004) { return P_COL; }
    if (x > 0.464 && x < 0.488 && y > 0.766 && y < 0.9 - 0.01) { return P_COL; }
    if (x > 0.452 && x < 0.5 && y > 0.752 && y <= 0.766) { return P_COL; }
    if (rr < 0.72) { return P_ICE; }
    if (rr < 1) { return P_RIM; }
    if (Math.abs(dx) < 1 && y > 0.9 && y < 0.9 + 0.036 * Math.sqrt(1 - dx * dx) + 0.034) { return P_BASIN; }
    if (y >= PG) { return P_GND; }
    /* l'albergo */
    if (x >= 0.595) {
      if (x > 0.905 && x < 0.94 && y > 0.255 && y < 0.34) { return P_CHIM; }
      if (x > 0.68 && x < 0.708 && y > 0.27 && y < 0.34) { return P_CHIM; }
      if (y < 0.332) { return pmar(x) < y ? P_MAR : P_SKY; }
      if (y < 0.36) { return P_AROOF; }
      for (i = 0; i < 5; i++) { w = PW[i]; if (x > w[0] && x < w[1] && y > w[2] && y < w[3]) { return P_W + i; } }
      if (x > 0.631 && x < 0.952 && y > 0.546 && y < 0.596) { return P_SIGN; }
      if (x > 0.75 && x < 0.821 && y > 0.643) { return P_ADOOR; }
      return P_ALB;
    }
    /* il campanile */
    if (x > 0.321 && x < 0.417 && y > 0.18) {
      dx = (x - 0.369) * A; dy = y - 0.44;
      if (dx * dx + dy * dy < 0.00072) { return P_CLOCK; }
      if (x > 0.345 && x < 0.393 && y < 0.32 && (y > 0.238 || Math.pow((x - 0.369) / 0.024, 2) + Math.pow((y - 0.238) / 0.022, 2) < 1)) { return P_BELF; }
      return P_CAMP;
    }
    if (y <= 0.18 && y > 0.018 + Math.abs(x - 0.369) * 2.7 && Math.abs(x - 0.369) < 0.06) { return P_SPIRE; }
    if (y <= 0.18 && y > 0.17 && Math.abs(x - 0.369) < 0.062) { return P_SPIRE; }
    /* la chiesa */
    if (Math.abs(x - 0.155) < 0.0025 && y > 0.27 && y < 0.345) { return P_CROSS; }
    if (Math.abs(y - 0.293) < 0.004 && Math.abs(x - 0.155) < 0.014) { return P_CROSS; }
    if (x > 0.012 && x < 0.298 && y > 0.34 + Math.abs(x - 0.155) * 0.98 && y < 0.49) { return y < 0.355 + Math.abs(x - 0.155) * 0.98 ? P_CHROOF : (y > 0.475 ? P_CHROOF : P_CH); }
    if (x > 0.024 && x < 0.286 && y >= 0.49) {
      dx = (x - 0.155) * A; dy = y - 0.53;
      if (dx * dx + dy * dy < 0.0006) { return P_ROSE; }
      if (x > 0.12 && x < 0.19 && y > 0.645 - 0.025 * (1 - Math.abs(x - 0.155) / 0.035)) { return P_CDOOR; }
      if (x > 0.062 && x < 0.085 && y > 0.575 && y < 0.65) { return P_CWIN; }
      return P_CH;
    }
    /* le case dietro, tra la chiesa e l'albergo */
    if (y > pbackTop(x) && x > 0.286) {
      i = Math.floor(x * 38);
      if (y < pbackTop(x) + 0.016) { return P_BROOF; }
      if (h2(i, 21) > 0.5 && (x * 38) % 1 > 0.3 && (x * 38) % 1 < 0.7 && y > pbackTop(x) + 0.05 && y < pbackTop(x) + 0.09) { return P_BWIN; }
      return P_BACK;
    }
    if (x > 0.44 && x < 0.455 && y > pbackTop(0.447) - 0.04 && y <= pbackTop(0.447)) { return P_CHIM; }
    if (x > 0.53 && x < 0.543 && y > pbackTop(0.536) - 0.035 && y <= pbackTop(0.536)) { return P_CHIM; }
    if (y > pmar(x)) { return P_MAR; }
    return P_SKY;
  }
  /* la Marcia, vista dal paese: bosco, chiazze di neve, la crepa e gli alberi storti sotto la crepa */
  function pmarTex(x, y) {
    var crk, d, tr;
    if (y < pmar(x) - 0.002) { return 0; }
    crk = function (bx) { return lin(PCRK, bx); };
    d = dpoly(PCRK, x, y);
    if (d < 0.0045 && x > 0.35 && x < 0.56) { return 2; }                                  /* la crepa, terra viva */
    if (d < 0.01 && x > 0.35 && x < 0.56 && y > lin(PCRK, x)) { return 3; }                 /* il gradino sotto la crepa, in ombra */
    tr = alberi(x, y, pmar, function (bx) { return bx > 0.34 && bx < 0.57 ? crk(bx) : 9; }, 0.0085, 0.022, -0.5);
    return tr ? 1 : -ss(0.4, 0.7, fbm(x * 12, y * 20)) * 0.9 - 0.1;
  }
  function pgrana(x, y) { return (0.75 + 0.5 * noise(x * 70, y * 90)) * (0.85 + 0.3 * noise(x * 120, y * 6)); }
  function pieve(day) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo("pieve.k", pmap), MT = F.memo("pieve.marcia", pmarTex), GR = F.memo("pieve.grana", pgrana), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, C = F.cols, AR = F.AR, AG = F.AG, AB = F.AB;
      var n, x, y, k, r, g, b, v, a, e, i, w, dx, dy, d, alb, occ, er, eg, eb, lit, gr, c, sh, q;
      var sereno = !!st.sereno, snowy = !day && !sereno;
      var amb = day ? 0.55 : (sereno ? 0.065 : 0.08), aR = day ? 0.92 : 0.55, aG = day ? 0.97 : 0.72, aB = day ? 1.05 : 1.1;
      var wf = [], cand = 0.8 + 0.2 * noise(t * 3.1, 5), bell = Math.sin(t * 0.8) * 0.004;
      for (i = 0; i < 5; i++) { wf[i] = day ? (i === 3 ? 0.62 * (0.9 + 0.1 * noise(t * 1.3, 7)) : 0) : (0.85 + 0.15 * noise(t * (1.1 + i * 0.2), i * 3)); }
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; gr = GR[n]; r = g = b = 0; alb = 0; occ = 1; er = eg = eb = 0;
        c = noise(x * 4 - t * 0.04, y * 6 + t * 0.02);
        /* la luce delle finestre sulle facciate e sulla neve (di notte) */
        lit = 0;
        if (!day && (x > 0.42 || y > PG)) {
          for (i = 0; i < 5; i++) {
            w = PW[i];
            if (y > PG) { dx = (x - (w[0] + w[1]) / 2) * A * (1 + (1 - y) * 2); dy = (y - (i < 3 ? 0.86 : 0.81)) * (i < 3 ? 2.6 : 3.4); lit += wf[i] * (i < 3 ? 0.2 : 0.45) / (1 + (dx * dx + dy * dy) * 160); }
            else { dx = Math.max(w[0] - x, x - w[1], 0) * A; dy = Math.max(w[2] - y, y - w[3], 0); lit += wf[i] * 0.06 / (1 + (dx * dx + dy * dy) * 2500); }
          }
          if (y > PG) { dx = (x - 0.785) * A * (1 + (1 - y) * 2); dy = (y - 0.8) * 4; lit += 0.6 * wf[3] / (1 + (dx * dx + dy * dy) * 400); }
        }
        if (k === P_SKY) {
          if (day) { v = cieloG(fbm(x * 2.6 + t * 0.012, y * 5 - t * 0.004), y, 0.35); er = v * 0.92; eg = v * 0.97; eb = v * 1.04; }
          else { v = sereno ? mix(0.004, 0.012, y / 0.35) : mix(0.01, 0.024, y / 0.35) + ss(0.4, 0.8, c) * 0.014; er = v * 0.6; eg = v * 0.76; eb = v * 1.12; if (sereno) { v = stella(n, t); er += v * 0.85; eg += v * 0.9; eb += v; } }
        } else if (k === P_MAR) {
          /* la Marcia: una massa senza una luce. Di giorno bosco scuro e neve, la crepa chiara come una cicatrice */
          e = MT[n];
          if (day) {
            v = e === 1 ? 0.035 : (e === 2 ? 0.34 : (e === 3 ? 0.05 : 0.09 - e * 0.18));
            v = mix(v, 0.17, 0.12 + 0.18 * ss(0.1, 0.3, y));
            er = v * 0.93; eg = v * 0.97; eb = v * 1.04;
          } else {
            v = e === 1 ? 0.004 : (e === 2 ? 0.016 : (e === 3 ? 0.003 : 0.007 - e * 0.014));
            er = v * 0.6; eg = v * 0.75; eb = v * 1.1;
          }
        } else if (k === P_BACK) {
          alb = 0.16 * gr; occ = 0.55 + 0.45 * ss(pbackTop(x) + 0.016, pbackTop(x) + 0.04, y);
        } else if (k === P_BROOF) {
          alb = 0.85; occ = 1.1;                                                              /* la neve sui tetti */
        } else if (k === P_BWIN) {
          if (!day && h2(Math.floor(x * 38), 22) > 0.55) { v = 0.25 * (0.85 + 0.15 * noise(t * 1.4, x * 40)); er = v; eg = v * 0.6; eb = v * 0.22; }
          else { alb = 0.02; v = day ? 0.08 : 0.004; er = v * aR; eg = v * aG; eb = v * aB; }
        } else if (k === P_CH) {
          alb = 0.24 * gr; occ = 0.6 + 0.4 * ss(0.49, 0.53, y);
          if (y > 0.49 && (x < 0.03 || x > 0.28)) { alb *= 1.3; }
          if (y > 0.49 && Math.floor(y * 88) % 4 === 0 && y < 0.6) { alb *= 0.85; }
        } else if (k === P_CHROOF) {
          alb = 0.85; occ = 1.05;
        } else if (k === P_CROSS) {
          alb = 0.04; occ = 1; if (day) { er = 0.01; eg = 0.01; eb = 0.012; }
        } else if (k === P_ROSE) {
          dx = (x - 0.155) * A; dy = y - 0.53; a = Math.atan2(dy, dx); e = Math.sqrt(dx * dx + dy * dy) / 0.0245;
          alb = (Math.abs(Math.sin(a * 4)) < 0.25 || e > 0.82 || e < 0.25) ? 0.3 : 0.02;
          if (alb < 0.1) { v = day ? 0.03 : 0.04 * cand; er = v; eg = v * 0.62; eb = v * 0.3; }  /* il lume dentro, appena */
        } else if (k === P_CDOOR) {
          alb = 0.03; occ = 0.4;
          if (Math.abs(x - 0.155) < 0.002) { alb = 0.01; }
        } else if (k === P_CWIN) {
          /* la cappella laterale: un lume solo */
          a = (x - 0.062) / 0.023; e = (y - 0.575) / 0.075;
          v = (day ? 0.5 : 0.85) * cand * (Math.abs(a - 0.5) < 0.1 || Math.abs(e - 0.45) < 0.05 ? 0.15 : 1) * (0.6 + 0.4 * e);
          er = v; eg = v * 0.6; eb = v * 0.22;
        } else if (k === P_CAMP) {
          alb = 0.22 * gr; occ = 1;
          if (x > 0.413 || x < 0.326) { alb *= day ? (x > 0.4 ? 0.65 : 1.25) : 1.1; }
          if (Math.abs(y - 0.2) < 0.008 || Math.abs(y - 0.355) < 0.005) { alb = 0.32; }         /* le cornici */
          if (Math.abs(y - 0.2) < 0.003 || Math.abs(y - 0.35) < 0.002) { alb = 0.7; }           /* la neve sulle cornici */
        } else if (k === P_SPIRE) {
          alb = Math.abs(Math.abs(x - 0.369) * 2.7 - (y - 0.018)) < 0.012 ? 0.8 : 0.12; occ = 0.9;
          if (y > 0.17) { alb = 0.8; }
        } else if (k === P_BELF) {
          /* la cella campanaria, e la campana che si muove appena */
          dx = (x - 0.369 - bell) * A; dy = y - 0.282;
          if (Math.abs(dx) < 0.012 * (0.55 + 0.6 * sat((dy + 0.02) / 0.04)) && dy > -0.02 && dy < 0.02) { alb = 0.14; occ = 0.5; if (!day) { er = 0.004; eg = 0.003; eb = 0.002; } }
          else { alb = 0.008; occ = 0.2; }
        } else if (k === P_CLOCK) {
          dx = (x - 0.369) * A; dy = y - 0.44; e = Math.sqrt(dx * dx + dy * dy) / 0.0268;
          alb = e > 0.85 ? 0.12 : 0.55;
          if ((Math.abs(dx) < 0.0018 && dy < 0 && dy > -0.018) || (Math.abs(dy) < 0.0025 && dx > 0 && dx < 0.014)) { alb = 0.04; }   /* le lancette, ferme */
        } else if (k === P_ALB) {
          alb = 0.2 * gr; occ = 0.55 + 0.45 * ss(0.36, 0.4, y);
          if (Math.abs(y - 0.6) < 0.004 || x < 0.6) { alb *= 0.6; }
          er += lit * alb * 2.5; eg += lit * alb * 1.5; eb += lit * alb * 0.6;
        } else if (k === P_AROOF) {
          alb = y < 0.348 ? 0.85 : 0.1; occ = 1;
        } else if (k === P_CHIM) {
          alb = y < pbackTop(x) - 0.03 && x < 0.6 ? 0.8 : 0.1; if (x > 0.6 && y < 0.265) { alb = 0.8; }
        } else if (k === P_SIGN) {
          /* «Alla Posta»: una fascia chiara con le lettere come segni scuri */
          a = (x - 0.631) / 0.321; e = (y - 0.546) / 0.05;
          alb = (e < 0.12 || e > 0.88 || a < 0.015 || a > 0.985) ? 0.12 : 0.55;
          if (e > 0.3 && e < 0.72 && a > 0.08 && a < 0.92 && !(a > 0.38 && a < 0.43) && (a * 40) % 1 < 0.66 && h2(Math.floor(a * 40), 1) > 0.15) { alb = 0.06; }
          if (!day) { er += lit * alb * 9; eg += lit * alb * 5.5; eb += lit * alb * 2; }
        } else if (k === P_ADOOR) {
          a = (x - 0.75) / 0.071;
          alb = 0.04; occ = 0.6;
          if (a > 0.12 && a < 0.88 && y > 0.66 && y < 0.72 && Math.abs(a - 0.5) > 0.05) { v = day ? 0.06 : 0.42 * wf[3]; er = v; eg = v * 0.62; eb = v * 0.25; }   /* il vetro della porta */
          if (!day && y > 0.778) { er = 0.7 * wf[3]; eg = 0.42 * wf[3]; eb = 0.16 * wf[3]; }                       /* la luce sotto la porta */
        } else if (k >= P_W) {
          i = k - P_W; w = PW[i]; a = (x - w[0]) / (w[1] - w[0]); e = (y - w[2]) / (w[3] - w[2]);
          if (wf[i] > 0) {
            v = wf[i] * (day ? 1 : 1.2);
            if (Math.abs(a - 0.5) < 0.07 || Math.abs(e - 0.42) < 0.06 || a < 0.06 || a > 0.94 || e < 0.06 || e > 0.94) { v *= 0.08; }
            else {
              if (e > 0.42) { v *= 0.6 + 0.25 * Math.sin(x * 400); }                                                  /* le tendine */
              v *= 1 - 0.5 * Math.exp(-Math.pow((a - noise(t * 0.2 + i * 5, i)) * 4, 2)) * (i === 3 ? 1 : 0.5);         /* qualcuno passa, dentro */
            }
            er = v; eg = v * 0.64; eb = v * 0.25;
          } else {
            /* i vetri spenti rimandano il cielo, e le persiane */
            alb = 0.02;
            if (a < 0.06 || a > 0.94 || Math.abs(a - 0.5) < 0.06 || e < 0.06) { alb = 0.22; }
            else { v = 0.12 * ss(1, 0.1, e) * (0.6 + 0.4 * noise(x * 60, y * 20)); er = v * aR; eg = v * aG; eb = v * aB; }
          }
          if (e > 0.94) { alb = 0.85; er = eg = eb = 0; }                                                               /* la neve sui davanzali */
        } else if (k === P_GND) {
          /* la neve della piazza: la traccia battuta dalla chiesa all'albergo, le ombre sotto i muri */
          alb = 0.85 * (0.88 + 0.14 * noise(x * 40, y * 60));
          q = y - 0.83 - 0.012 * Math.sin(x * 14) - (x - 0.155) * 0.03;
          if (Math.abs(q) < 0.012 + (y - PG) * 0.1 && x > 0.15 && x < 0.8) { alb *= 0.7 + 0.25 * noise(x * 160, y * 30); }
          occ = 0.55 + 0.45 * ss(PG, PG + 0.05, y);
          dx = (x - 0.476) * A; dy = (y - 0.94) * 3; occ *= 1 - 0.45 * Math.exp(-(dx * dx + dy * dy) / 0.008);
          if (!day) { er = alb * lit; eg = alb * lit * 0.62; eb = alb * lit * 0.26; }
          else { er = (1 - occ) * 0.035; eg = (1 - occ) * 0.04; eb = (1 - occ) * 0.06; }
          if (!day && lit > 0.03) { e = h2(n, 5); if (e > 0.94) { v = lit * (e - 0.94) * 24 * Math.max(0, Math.sin(t * 3 + e * 60)); er += v; eg += v * 0.8; eb += v * 0.55; } }
        } else if (k === P_RIM) {
          alb = 0.8; occ = 1;
          if (!day) { er = lit * 0.6; eg = lit * 0.38; eb = lit * 0.16; }
        } else if (k === P_ICE) {
          /* il ghiaccio della vasca: rimanda le finestre in strisce, o il cielo */
          dx = (x - 0.476) / 0.107; dy = (y - 0.9) / 0.036;
          alb = 0.12; occ = 0.7;
          v = Math.pow(sat(noise(x * 30, y * 90)), 2);
          if (day) { er = 0.08 + 0.12 * v; eg = er * 1.04; eb = er * 1.1; }
          else {
            a = 0;
            for (i = 0; i < 5; i++) { w = PW[i]; e = x - (w[0] + w[1]) / 2 * 0.6 - 0.2; a += wf[i] * Math.exp(-(e * e) / 0.0012) * 0.1; }
            a += 0.15 * Math.exp(-Math.pow((x - 0.52) / 0.02, 2)); a *= 0.4 + v * 1.2;
            er = a; eg = a * 0.62; eb = a * 0.3;
          }
        } else if (k === P_BASIN) {
          alb = 0.16 * gr; occ = 0.5; if (y < 0.93 && Math.abs((x - 0.476) / 0.107) < 0.95 && y < 0.9 + 0.036 * Math.sqrt(1 - Math.pow((x - 0.476) / 0.107, 2)) + 0.004) { alb = 0.7; }
          if (!day) { er = alb * lit * 0.6; eg = alb * lit * 0.37; eb = alb * lit * 0.15; }
        } else if (k === P_COL) {
          alb = 0.17 * gr; occ = 0.8; if (y < 0.757 || (y < 0.805 && y > 0.798)) { alb = 0.75; }
          if (x > 0.482 && !day) { er = lit * 0.15; eg = lit * 0.09; eb = lit * 0.04; }
        } else if (k === P_ICICLE) {
          /* il ghiacciolo: vetro, col filo della luce */
          alb = 0.25; occ = 1;
          v = day ? 0.18 + 0.2 * Math.max(0, Math.sin(t * 1.5 + y * 60)) : 0.08 + 0.25 * lit + 0.06 * Math.max(0, Math.sin(t * 1.3 + y * 50));
          er = v * (day ? 0.9 : 1); eg = v * (day ? 0.97 : 0.8); eb = v * (day ? 1.08 : 0.7);
        }
        r = alb * amb * occ * aR + er; g = alb * amb * occ * aG + eg; b = alb * amb * occ * aB + eb;
        if (day && (k === P_BACK || k === P_ALB || k === P_CH || k === P_CAMP)) { v = 0.04 * (1 - ss(0.3, 0.8, y)); r = mix(r, 0.2, v); g = mix(g, 0.21, v); b = mix(b, 0.23, v); }
        R[n] = r; G[n] = g; B[n] = b;
        /* nell'aria: il chiarore davanti all'albergo (di notte), il fumo dei camini */
        if (!day) {
          v = 0;
          for (i = 0; i < 5; i++) { w = PW[i]; dx = (x - (w[0] + w[1]) / 2) * A; dy = y - (w[2] + w[3]) / 2; v += wf[i] * 0.00045 / (dx * dx + dy * dy + 0.0018); }
          dx = (x - 0.062) * A; dy = y - 0.61; v += 0.0002 * cand / (dx * dx + dy * dy + 0.001);
          if (k >= P_W && k < P_W + 5) { v *= 0.2; }
          AR[n] += v; AG[n] += v * 0.62; AB[n] += v * 0.28;
          if (snowy) { v = 0.003 + 0.01 * ss(0.4, 0.8, c) * ss(0.2, 0.7, y); AR[n] += v * 0.6; AG[n] += v * 0.76; AB[n] += v; }
        }
        if (y < 0.4) {
          v = fumo(x, y, t, 0.922, 0.255, -0.3, 0.2) + fumo(x, y, t * 0.9 + 3, 0.694, 0.27, -0.35, 0.18) * 0.8 + fumo(x, y, t * 1.1 + 7, 0.447, pbackTop(0.447) - 0.04, -0.3, 0.13) * 0.6;
          if (v) { v *= day ? 0.11 : 0.01 + 0.012 * snowy; AR[n] += v * (day ? 0.95 : 0.7); AG[n] += v * (day ? 0.97 : 0.75); AB[n] += v; }
        }
      }
      /* di giorno: la neve che gocciola dalla gronda dell'albergo */
      if (day) {
        for (i = 0; i < (st.disgelo ? 7 : 3); i++) {
          a = (t * (1.2 + 0.23 * i) + i * 1.7) % 4.4;
          if (a < 2.2) { x = 0.625 + i * 0.054; y = 0.37 + a * a * 0.09; if (y < PG) { n = Math.floor(y * F.rows) * C + Math.floor(x * C); R[n] += 0.35; G[n] += 0.36; B[n] += 0.38; } }
        }
      }
      if (snowy) { F.snow(t, { k: 0.9, amb: 0.03, wind: -0.2 }); }
    };
  }

  /* ==================================================================
     IL CORONAMENTO, LA NOTTE DELL'8 FEBBRAIO. Il camminamento in
     prospettiva, coi due parapetti; una lampada sola, dalla parte del
     vuoto; il lago nero a sinistra, la gola a destra; in fondo la
     spalla di roccia col portello. Sulla neve, le impronte che arrivano
     al parapetto di destra e lì finiscono.
     ================================================================== */
  var DVY = 0.3, DW = 0.49, DH = 0.5, DT = 0.11, DZ = 17;     /* il punto di fuga, la mezza larghezza, l'altezza e lo spessore dei parapetti, dove finisce */
  var DLAT = 0.37, DLZ = 3.15, DLH = 1.42;                    /* la lampada: di lato, quanto lontana, quanto alta (in altezze dell'occhio) */
  var DML = [[0, 0.25], [0.11, 0.145], [0.2, 0.21], [0.3, 0.11], [0.39, 0.26], [0.44, 0.3], [0.5, 0.33]];
  var DMR = [[0.5, 0.33], [0.56, 0.3], [0.62, 0.215], [0.71, 0.125], [0.81, 0.215], [0.9, 0.09], [1, 0.18]];
  var D_SKY = 0, D_MT = 1, D_LAKE = 2, D_VOID = 3, D_FLOOR = 4, D_PIN = 5, D_PTOP = 6, D_ROCK = 7, D_DOOR = 8, D_POST = 9, D_ARM = 10;
  /* le orme, nel mondo: (di lato, lontano) */
  var DPR = (function () { var o = [], i, k; for (i = 0; i < 10; i++) { k = i / 9; o.push([mix(-0.04, 0.45, k * k * 0.45 + k * 0.55) + (i % 2 ? 0.035 : -0.035), mix(1.42, 2.25, k)]); } return o; })();
  function dmap(x, y) {
    var dx = x - 0.5, ax = Math.abs(dx), z, lat, ym = x < 0.5 ? lin(DML, x) : lin(DMR, x);
    ym += 0.008 * (noise(x * 30, 7) - 0.5);
    /* il palo della lampada, sul parapetto di destra, e il braccio */
    if (Math.abs(x - 0.675) < 0.004 && y > 0.155 && y < 0.462) { return D_POST; }
    if (x > 0.615 && x < 0.679 && Math.abs(y - 0.155 + 0.01 * ss(0.66, 0.615, x)) < 0.0035) { return D_ARM; }
    if (y > DVY) {
      z = 1 / (y - DVY); lat = ax * z;
      if (z < DZ && lat < DW) { return D_FLOOR; }
      z = DW / Math.max(ax, 1e-4);
      if (z < DZ && y > DVY + (1 - DH) / z && y <= DVY + 1 / z + 0.002) { return D_PIN; }
      z = (1 - DH) / (y - DVY); lat = ax * z;
      if (z < DZ && lat >= DW - 0.01 && lat < DW + DT) { return D_PTOP; }
    }
    /* la spalla in fondo, col portello */
    if (ax < 0.06 && y > 0.255 && y < DVY + 1 / DZ + 0.002) { return ax < 0.016 && y > 0.3 ? D_DOOR : D_ROCK; }
    if (y > ym) { return D_MT; }
    if (y > 0.3 + 0.03 && y > ym - 0.0) { return D_MT; }
    if (y > 0.335 && x < 0.5) { return D_LAKE; }
    if (y > 0.335) { return D_VOID; }
    return D_SKY;
  }
  function dprints(x, y) {
    var dx = x - 0.5, z, lat, i, e, best = 0, p;
    if (y <= DVY + 0.02) { return 0; }
    z = 1 / (y - DVY); lat = dx * z;
    for (i = 0; i < DPR.length; i++) { p = DPR[i]; e = Math.pow((lat - p[0]) / 0.045, 2) + Math.pow((z - p[1]) / 0.1, 2); if (e < 1) { best = Math.max(best, 1 - e); } }
    return best;
  }
  function digaMorto(F, t, st) {
    st = st || {};
    var K = F.memo("digaMorto.k", dmap), PR = F.memo("digaMorto.orme", dprints), GR = F.memo("pieve.grana", pgrana), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, C = F.cols, AR = F.AR, AG = F.AG, AB = F.AB;
    var n, x, y, k, r, g, b, v, a, e, dx, dy, d, z, lat, lit, fog, w, q, pr;
    /* la lampada dondola nel vento, e la sua pozza con lei */
    var sw = 0.006 * Math.sin(t * 0.85) + 0.002 * Math.sin(t * 2.1), lx = 0.618 + sw, ly = 0.17 + Math.abs(sw) * 0.3, lp = 0.9 + 0.1 * noise(t * 2.5, 3), llat = DLAT + sw * DLZ;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0; dx = x - 0.5;
      fog = fbm(x * 3 - t * 0.05, y * 4.5 - t * 0.12);
      if (k === D_SKY) {
        v = mix(0.01, 0.024, y / 0.33) + ss(0.35, 0.8, fog) * 0.016; r = v * 0.6; g = v * 0.76; b = v * 1.12;
      } else if (k === D_MT) {
        v = 0.006 + 0.018 * ss(0.4, 0.65, noise(x * 22, y * 30) + 0.2 * noise(x * 80, y * 6)) + 0.01 * ss(0.015, 0, y - (x < 0.5 ? lin(DML, x) : lin(DMR, x)));
        v = mix(v, 0.018, 0.4); r = v * 0.6; g = v * 0.76; b = v * 1.1;
        if (x > 0.5 && y > 0.3) { v *= ss(0.42, 0.33, y); r *= v / 0.02; g *= v / 0.02; b *= v / 0.02; }
      } else if (k === D_LAKE) {
        /* il lago, nero: ondine che prendono un po' di cielo, e i cerchi della neve che ci cade */
        z = 1 / (y - DVY + 0.004); xw = dx * z;
        w = noise(xw * 3 + t * 0.15, z * 0.9 - t * 0.3);
        v = 0.004 + 0.016 * Math.pow(w, 3) * ss(0.33, 0.6, y) + 0.01 * Math.exp(-(y - 0.335) * 60);
        e = Math.pow(sat(noise(xw * 14 + t * 0.5, z * 3 - t)), 6); v += 0.02 * e;
        r = v * 0.55; g = v * 0.72; b = v * 1.1;
        dx = (x - 0.5) * A; v = 0.03 * lp * Math.exp(-((x - 0.47) * (x - 0.47)) / 0.004) * ss(0.34, 0.6, y) * (0.3 + 2 * e); r += v; g += v * 0.62; b += v * 0.3;
      } else if (k === D_VOID) {
        /* il vuoto: la gola, buia, con la foschia che sale */
        v = 0.003 + 0.01 * ss(0.65, 0.35, y) * (0.5 + fog); r = v * 0.6; g = v * 0.75; b = v * 1.1;
      } else if (k === D_ROCK || k === D_DOOR) {
        /* la spalla di roccia, e il portello: lamiera, con la neve sul gradino */
        if (k === D_DOOR) { v = 0.006 + (Math.abs(Math.abs(dx) - 0.014) < 0.003 || Math.abs(y - 0.3) < 0.003 ? 0.012 : 0); }
        else { v = 0.008 + 0.012 * noise(x * 90, y * 60); if (y > DVY + 1 / DZ - 0.004) { v = 0.03; } }
        v += 0.02 * lp / (1 + Math.pow((x - lx) * A * 8, 2));
        r = v * 0.7; g = v * 0.8; b = v * 1.05;
      } else if (k === D_FLOOR || k === D_PTOP || k === D_PIN) {
        /* la neve del camminamento e dei parapetti: la luce della lampada cade col cubo della distanza */
        if (k === D_FLOOR) { z = 1 / (y - DVY); lat = dx * z; q = 0; }
        else if (k === D_PTOP) { z = (1 - DH) / (y - DVY); lat = dx * z; q = DH; }
        else { z = DW / Math.max(Math.abs(dx), 1e-4); lat = dx > 0 ? DW : -DW; q = 1 - (y - DVY) * z; }
        d = Math.pow(lat - llat, 2) + Math.pow(z - DLZ, 2) + Math.pow(DLH - q, 2);
        if (k === D_PIN) { lit = (dx < 0 ? Math.max(0, llat - lat) : Math.max(0, lat - llat) * 0.15 + 0.02) / Math.pow(d, 1.5) * 0.9; }
        else { lit = (DLH - q) / Math.pow(d, 1.5) * 1.1; }
        lit *= lp * 0.3;
        a = 0.85 + 0.15 * noise(lat * 20, z * 6);
        if (k === D_FLOOR) {
          pr = PR[n];
          if (pr > 0) { a *= 1 - 0.9 * Math.sqrt(pr); e = PR[n - C] < pr - 0.15 ? 1.2 : 0; a += e * 0.3; lit *= 1 + e; }        /* le orme: buche d'ombra, il bordo lontano preso dalla luce */
          a *= 0.9 + 0.1 * noise(lat * 3 + 5, z * 0.6);
        } else if (k === D_PIN) { a = 0.18 * GR[n] + (Math.floor((y - DVY) * z * 6) % 2 ? 0.02 : 0); }
        else { a *= 1.05; }
        v = a * 0.028; r = v * 0.55 + a * lit; g = v * 0.72 + a * lit * 0.62; b = v * 1.1 + a * lit * 0.27;
        e = h2(n, 5); if (lit > 0.08 && e > 0.93 && k !== D_PIN) { v = lit * (e - 0.93) * 25 * Math.max(0, Math.sin(t * 3 + e * 60)); r += v; g += v * 0.8; b += v * 0.55; }
        v = 0.012 * ss(0.5, 0.33, y); r = mix(r, 0.012, v * 20 * 0.03); g = mix(g, 0.016, v * 20 * 0.03); b = mix(b, 0.024, v * 20 * 0.03);
      } else if (k === D_POST || k === D_ARM) {
        v = 0.006 + 0.25 * lp * Math.exp(-((x - lx) * (x - lx) * A * A + (y - ly) * (y - ly)) * 200);
        if (K[n - 1] !== k && k === D_POST) { v += 0.02; }
        r = v; g = v * 0.7; b = v * 0.45;
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* nell'aria: l'alone e il cono della lampada, i veli di neve */
      dx = (x - lx) * A; dy = y - ly; d = dx * dx + dy * dy;
      v = lp * 0.0006 / (d + 0.0005);
      if (dy > 0) { w = 0.016 + dy * 0.45; v += lp * 0.26 * Math.exp(-(dx * dx) / (w * w)) / (1 + dy * 5); }
      AR[n] += v; AG[n] += v * 0.64; AB[n] += v * 0.3;
      v = (0.004 + 0.012 * ss(0.4, 0.8, fog)) * (0.4 + 0.6 * ss(0.9, 0.3, y)); AR[n] += v * 0.6; AG[n] += v * 0.76; AB[n] += v;
    }
    /* la lampada sopra tutto */
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; if (Math.abs(x - lx) > 0.03 || Math.abs(y - ly) > 0.025) { continue; }
      dx = (x - lx) * A; dy = y - ly;
      if (dy < -0.003 && dy > -0.012 && Math.abs(dx) < 0.017 - (dy + 0.012) * 0.6) { v = 0.02 + 0.05 * lp; R[n] = v; G[n] = v * 0.7; B[n] = v * 0.45; }
      else if (dx * dx + dy * dy < 0.00004) { v = 8 * lp; R[n] = v; G[n] = v * 0.8; B[n] = v * 0.5; }
    }
    F.snow(t, { k: 1.1, amb: 0.03, wind: 0.5 });
  }
  var xw;

  /* ==================================================================
     LA STRADA DEL LAGO. La strada corre sul bordo dell'acqua tra i
     paracarri; di fronte la Marcia con la crepa a M e gli alberi
     inclinati; in fondo la diga; a destra la villetta della Società;
     a sinistra, sul versante, la baracca e il sentiero che ci sale.
     Di notte (il collaudo) il lago è altissimo e nero, e la diga è
     accesa dai riflettori.
     ================================================================== */
  var LH = 0.454;                                   /* la riva di là, l'orizzonte dell'acqua */
  var LFAR = [[0.24, 0.47], [0.3, 0.37], [0.345, 0.293], [0.417, 0.346], [0.488, 0.225], [0.571, 0.321], [0.643, 0.268], [0.74, 0.47]];
  var LCOSTA = [[0, 0.125], [0.095, 0.186], [0.202, 0.279], [0.31, 0.375], [0.393, 0.454]];
  var LMAR = [[0.53, 0.47], [0.548, 0.454], [0.595, 0.368], [0.679, 0.261], [0.786, 0.171], [0.893, 0.118], [1, 0.089]];
  var LCRK = [[0.6, 0.41], [0.69, 0.3], [0.762, 0.371], [0.845, 0.243], [0.955, 0.335]];
  var LSHD = [[0.39, 0.457], [0.488, 0.482], [0.643, 0.571], [0.786, 0.671], [1, 0.707]];
  var LSHN = [[0.39, 0.46], [0.536, 0.571], [0.631, 0.668], [0.738, 0.721], [1, 0.739]];
  var LDX0 = 0.357, LDX1 = 0.619, LDY0 = 0.35;      /* la diga */
  var L_SKY = 0, L_FAR = 1, L_DAM = 2, L_CREST = 3, L_COSTA = 4, L_MAR = 5, L_LAKE = 6, L_SHORE = 7, L_ROAD = 8, L_BAR = 9, L_BROOF = 10, L_BDOOR = 11, L_BWIN = 12,
    L_VIL = 13, L_VROOF = 14, L_VCHIM = 15, L_VWIN = 16, L_VDOOR = 18, L_VSIGN = 19, L_PARA = 20, L_PTOP = 21;
  function lroadL(y) { return 0.374 - (y - 0.457) * 0.425; }
  function lroadR(y) { return 0.405 + (y - 0.457) * 0.394; }
  function lmar(x) { return lin(LMAR, x) + 0.01 * (noise(x * 26, 3) - 0.5); }
  function lcosta(x) { return lin(LCOSTA, x) + 0.008 * (noise(x * 30, 5) - 0.5); }
  function lmap(night) {
    return function (x, y) {
      var i, k, py, px, hp, wp, sh = night ? LSHN : LSHD, dx;
      /* i paracarri */
      for (i = 0; i < 6; i++) {
        k = i / 5; k = k * k; py = 0.5 + k * 0.39; px = lroadR(py) + 0.006 + 0.012 * k; hp = 0.02 + 0.085 * k; wp = 0.006 + 0.03 * k;
        if (x > px && x < px + wp && y > py - hp && y < py) { return y < py - hp + 0.005 + 0.01 * k ? L_PTOP : L_PARA; }
      }
      /* la villetta della Società */
      if (x > 0.893 && x < 0.921 && y > 0.543 && y < 0.62) { return L_VCHIM; }
      if (x > 0.711 && x < 0.971 && y > 0.546 + Math.abs(x - 0.84) * 0.76 && y < 0.656) { return L_VROOF; }
      if (x > 0.726 && x < 0.952 && y >= 0.656 && y < 0.84) {
        if (y > 0.686 && y < 0.742 && ((x > 0.75 && x < 0.793) || (x > 0.886 && x < 0.929))) { return x < 0.8 ? L_VWIN : L_VWIN + 1; }
        if (x > 0.816 && x < 0.862 && y > 0.775) { return L_VDOOR; }
        if (x > 0.79 && x < 0.89 && y > 0.752 && y < 0.768) { return L_VSIGN; }
        return L_VIL;
      }
      /* la baracca di assi */
      if (x > 0.057 && x < 0.19 && y > 0.275 - (0.066 - Math.abs(x - 0.123)) * 0.9 && y < 0.284) { return L_BROOF; }
      if (x > 0.071 && x < 0.174 && y >= 0.284 && y < 0.36) {
        if (x > 0.114 && x < 0.133 && y > 0.305) { return L_BDOOR; }
        if (x > 0.148 && x < 0.162 && y > 0.297 && y < 0.315) { return L_BWIN; }
        return L_BAR;
      }
      /* la strada */
      if (y > 0.457 && x > lroadL(y) && x < lroadR(y)) { return L_ROAD; }
      if (y > 0.457 && x <= lroadL(y)) { return L_COSTA; }
      if (y > 0.457 && x >= lroadR(y)) { return y > lin(sh, x) ? L_SHORE : L_LAKE; }
      /* sopra la riva: il versante di qua, la Marcia, le montagne in fondo, la diga */
      if (x < 0.4 && y > lcosta(x)) { return L_COSTA; }
      if (x > 0.53 && y > lmar(x)) { return L_MAR; }
      if (y > LH) { return L_LAKE; }
      dx = (x - 0.488) / 0.131;
      if (y > LDY0 - 0.004 && y < LDY0 + 0.004 && x > LDX0 - 0.005 && x < LDX1 + 0.005) { return L_CREST; }
      if (y > LDY0 && Math.abs(dx) < 1 - (y - LDY0) * 1.3 + 0.03 * (y - LDY0) / 0.1) { return L_DAM; }
      if (y > lin(LFAR, x) + 0.006 * noise(x * 40, 2) && x > 0.24 && x < 0.74) { return L_FAR; }
      return L_SKY;
    };
  }
  /* i versanti: alberi, neve, la crepa; il sentiero della baracca */
  function lmarTex(x, y) {
    var d;
    if (x > 0.53 && y > lmar(x) - 0.002 && y < LH + 0.01) {
      d = dpoly(LCRK, x, y);
      if (d < 0.006) { return 2; }
      if (d < 0.016 && y > lin(LCRK, x)) { return 3; }
      return alberi(x, y, lmar, function (bx) { return lin(LCRK, bx); }, 0.0105, 0.03, -0.55) ? 1 : -ss(0.4, 0.7, fbm(x * 10, y * 16)) * 0.9 - 0.1;
    }
    if (x < 0.42 && y > lcosta(x) - 0.002) {
      for (d = 0; d < 13; d++) {
        var k = d / 12, px = 0.129 + k * 0.195 + Math.sin(k * 5) * 0.026, py = 0.371 + k * 0.189;
        if (Math.pow((x - px) * A / 0.009, 2) + Math.pow((y - py) / 0.008, 2) < 1) { return 4; }
      }
      return alberi(x, y, lcosta, null, 0.012, 0.036, 0) && y < 0.62 ? 1 : -ss(0.45, 0.7, fbm(x * 10, y * 16)) * 0.9 - 0.1;
    }
    return 0;
  }
  function lago(night) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo(night ? "lago.kn" : "lago.kd", lmap(night)), MT = F.memo("lago.tex", lmarTex), GR = F.memo("pieve.grana", pgrana), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, C = F.cols, AR = F.AR, AG = F.AG, AB = F.AB;
      var n, x, y, k, r, g, b, v, a, e, i, dx, dy, d, z, w, alb, occ, er, eg, eb, wave, spark, c, f, sh = night ? LSHN : LSHD, ang, along, across;
      var amb = night ? 0.05 : 0.4, aR = night ? 0.55 : 0.92, aG = night ? 0.72 : 0.97, aB = night ? 1.1 : 1.05;
      var lit = 0.8 + 0.2 * noise(t * 1.4, 3), pad = h2(Math.floor(t * 1.6), 4) > 0.45 ? 1 : 0.3;
      /* i riflettori: due fasci che salgono nella foschia, e si spostano appena */
      var b1 = Math.PI + 0.36 - 0.05 * Math.sin(t * 0.4), b2 = Math.PI - 0.3 + 0.05 * Math.sin(t * 0.33 + 2);
      var s1 = Math.sin(b1), c1 = Math.cos(b1), s2 = Math.sin(b2), c2 = Math.cos(b2);
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; e = MT[n]; r = g = b = 0; alb = 0; occ = 1; er = eg = eb = 0;
        c = fbm(x * 3 - t * 0.03, y * 5 + t * 0.015);
        if (k === L_SKY) {
          if (night) { v = mix(0.003, 0.012, y / LH); er = v * 0.6; eg = v * 0.76; eb = v * 1.15; v = stella(n, t); er += v * 0.85; eg += v * 0.9; eb += v; }
          else { v = cieloG(c, y, LH) * 0.8; er = v * 0.92; eg = v * 0.97; eb = v * 1.04; }
        } else if (k === L_FAR) {
          /* le montagne che chiudono la valle dietro la diga */
          a = ss(0.4, 0.7, noise(x * 26, y * 30) + 0.2 * noise(x * 70, y * 8));
          if (night) { v = 0.006 + 0.014 * a; v += 0.04 * Math.exp(-Math.pow((x - 0.488) * 5, 2)) * ss(0.25, 0.4, y); er = v * 0.7; eg = v * 0.8; eb = v * 1.05; }
          else { v = mix(0.05 + 0.2 * a, 0.2, 0.3); er = v * 0.93; eg = v * 0.97; eb = v * 1.04; }
        } else if (k === L_DAM) {
          /* la diga: una vela di calcestruzzo tra due montagne. Di notte i riflettori ne fanno un palcoscenico */
          a = (x - 0.488) / 0.131; f = Math.floor((x - LDX0) * 120);
          v = (0.8 + 0.2 * noise(x * 100, y * 12)) * (1 - 0.3 * a * a) * (((x - LDX0) * 120) % 1 < 0.12 ? 0.8 : 1) * (1 - 0.35 * ss(LDY0, LH, y));
          if (night) { v *= 0.55 + 0.3 * (Math.exp(-Math.pow((x - 0.43) / 0.04, 2)) + Math.exp(-Math.pow((x - 0.536) / 0.04, 2))) * ss(LH, LDY0, y); er = v * 0.92; eg = v * 0.97; eb = v * 1.04; }
          else { v = 0.36 * v + 0.14; er = v * 0.97; eg = v; eb = v * 1.03; }
        } else if (k === L_CREST) {
          v = night ? 0.9 : 0.55; er = v * 0.95; eg = v; eb = v * 1.03;
          if (night && (Math.abs(x - 0.43) < 0.006 || Math.abs(x - 0.536) < 0.006)) { er = 6; eg = 6; eb = 5.8; }
        } else if (k === L_MAR || k === L_COSTA) {
          /* i versanti: bosco scuro, neve, la crepa chiara; sotto la crepa gli alberi pendono verso il lago */
          if (night) {
            v = e === 1 ? 0.003 : (e === 2 ? 0.035 : (e === 3 ? 0.002 : (e === 4 ? 0.03 : 0.006 - e * 0.035)));
            if (k === L_MAR) { v += 0.004 * ss(0.4, 0.2, y); }
            er = v * 0.6; eg = v * 0.75; eb = v * 1.1;
          } else {
            v = e === 1 ? 0.025 : (e === 2 ? 0.42 : (e === 3 ? 0.03 : (e === 4 ? 0.12 : 0.03 - e * 0.15)));
            v *= 0.85 + 0.3 * GR[n] - 0.15;
            v = mix(v, 0.2, k === L_MAR ? 0.08 + 0.22 * ss(0.4, 0.1, y) : 0.05);
            er = v * 0.93; eg = v * 0.97; eb = v * 1.04;
          }
        } else if (k === L_LAKE) {
          /* il lago: di giorno color peltro, coi riflessi; di notte nero, con le colonne lunghe dei riflettori */
          z = 1 / (y - LH + 0.008); xw = (x - 0.45) * z;
          wave = fbm(xw * 1.6 + t * 0.1, z * 0.9 + t * 0.4);
          spark = Math.pow(sat(noise(xw * 8 + t * 0.7, z * 4 - t * 1.4)), 4);
          dy = y - LH;
          if (night) {
            v = 0.004 + 0.012 * wave * wave * ss(LH, LH + 0.2, y);
            er = v * 0.5; eg = v * 0.68; eb = v * 1.1;
            for (i = 0; i < 2; i++) {
              dx = x - (i ? 0.536 : 0.43) + 0.02 * (wave - 0.5) * (1 + dy * 10); w = 0.008 + dy * 0.05;
              v = 1.3 * Math.exp(-(dx * dx) / (w * w)) * (0.15 + 2.4 * spark) * Math.exp(-dy * 2); er += v * 0.95; eg += v; eb += v * 1.03;
            }
            dx = x - 0.488 + 0.03 * (wave - 0.5) * (1 + dy * 8); w = 0.08 + dy * 0.1;
            v = 0.35 * Math.exp(-(dx * dx) / (w * w)) * (0.2 + 1.5 * spark) * Math.exp(-dy * 5); er += v * 0.9; eg += v * 0.96; eb += v * 1.04;
            v = stella(n, t) * 0.4 * spark; er += v; eg += v; eb += v;
          } else {
            v = mix(0.17, 0.08, ss(LH, LH + 0.3, y)) * (0.6 + 0.8 * wave);
            if (x > 0.53 && dy < 0.12) { v *= 1 - 0.55 * ss(0.12, 0.0, dy) * ss(0.53, 0.62, x) * (0.6 + 0.5 * wave); }      /* la Marcia, a specchio */
            dx = x - 0.488 + 0.03 * (wave - 0.5) * (1 + dy * 8); w = 0.07 + dy * 0.06;
            v += 0.16 * Math.exp(-(dx * dx) / (w * w)) * Math.exp(-dy * 9) * (0.4 + wave);                                    /* la diga bianca */
            v += 0.22 * spark * ss(LH + 0.25, LH, y);
            er = v * 0.86; eg = v * 0.95; eb = v * 1.04;
            /* la finestra accesa della villetta, che cola nell'acqua */
            dx = x - 0.907 + 0.01 * (wave - 0.5); if (dy > 0.18) { v = 0.12 * lit * Math.exp(-(dx * dx) / 0.0002) * (0.3 + 2 * spark); er += v; eg += v * 0.62; eb += v * 0.25; }
          }
          if (Math.abs(y - lin(sh, x)) < 0.006 && y > LH + 0.004) { v = night ? 0.04 : 0.1; er += v * 0.8; eg += v * 0.9; eb += v; }         /* la battigia, coi suoi ghiaccioli */
        } else if (k === L_SHORE || k === L_ROAD) {
          /* la neve della riva e la strada battuta, coi solchi delle ruote */
          alb = 0.85 * (0.88 + 0.14 * noise(x * 40, y * 60));
          if (k === L_ROAD) {
            a = (x - lroadL(y)) / (lroadR(y) - lroadL(y));
            alb *= 0.5; d = Math.min(Math.abs(a - 0.3), Math.abs(a - 0.7)); if (d < 0.06) { alb *= 0.55 + 0.4 * d / 0.06; }
            if (a < 0.04 || a > 0.96) { alb *= 1.15; }
          } else {
            if (!night && y < lin(sh, x) + 0.03) { alb *= 0.45 + 0.3 * h2(Math.floor(x * 120), Math.floor(y * 90)); }    /* i sassi della riva scoperta */
          }
          occ = 1;
          dx = (x - 0.84) * A; dy = (y - 0.85) * 3; occ *= 1 - 0.5 * Math.exp(-(dx * dx + dy * dy) / 0.012);           /* l'ombra della villetta */
          if (!night) { er = (1 - occ) * 0.035; eg = (1 - occ) * 0.04; eb = (1 - occ) * 0.06; dx = (x - 0.907) * A; dy = (y - 0.86) * 3; v = 0.25 * lit / (1 + (dx * dx + dy * dy) * 300); er += alb * v; eg += alb * v * 0.62; eb += alb * v * 0.25; }
          else { v = 0.035 * Math.exp(-Math.pow((x - 0.49) * 3, 2)) * ss(0.5, 0.75, y); er = alb * v * 0.9; eg = alb * v * 0.95; eb = alb * v * 1.05; }
        } else if (k === L_BAR || k === L_BDOOR || k === L_BWIN) {
          /* la baracca: assi verticali, la porta col lucchetto */
          alb = (Math.floor((x - 0.071) * 115) % 2 ? 0.14 : 0.2) * GR[n]; occ = 0.6 + 0.4 * ss(0.284, 0.3, y);
          if (k === L_BDOOR) { alb = 0.06; if (Math.abs(x - 0.13) < 0.003 && Math.abs(y - 0.33) < 0.004) { v = night ? 0.06 : 0.5 * pad; er = v; eg = v * 0.9; eb = v * 0.75; } }
          if (k === L_BWIN) { alb = 0.02; v = night ? 0.003 : 0.1; er = v * aR; eg = v * aG; eb = v * aB; }
        } else if (k === L_BROOF) {
          alb = 0.85; occ = 1;
        } else if (k === L_VIL) {
          alb = 0.24 * GR[n]; occ = 0.55 + 0.45 * ss(0.656, 0.68, y);
          if (x > 0.94) { alb *= 0.7; }
          if (!night) { dx = Math.max(0.886 - x, x - 0.929, 0) * A; dy = Math.max(0.686 - y, y - 0.742, 0); v = 0.05 * lit / (1 + (dx * dx + dy * dy) * 2500); er += v; eg += v * 0.62; eb += v * 0.25; }
          else { v = 0.012 * Math.exp(-Math.pow((x - 0.75) * 6, 2)); er = v * 0.9; eg = v * 0.95; eb = v; }
        } else if (k === L_VROOF) {
          alb = y < 0.546 + Math.abs(x - 0.84) * 0.76 + 0.014 ? 0.85 : 0.1; occ = 1;
        } else if (k === L_VCHIM) {
          alb = y < 0.552 ? 0.85 : 0.12; occ = 1;
        } else if (k === L_VWIN || k === L_VWIN + 1) {
          /* le persiane: di notte chiuse; di giorno aperte, e una finestra accesa */
          i = k - L_VWIN; a = (x - (i ? 0.886 : 0.75)) / 0.043; e = (y - 0.686) / 0.056;
          if (night) { alb = (a * 8) % 1 < 0.5 || e < 0.08 ? 0.12 : 0.06; er = alb * 0.004; eg = alb * 0.008; }
          else if (i === 1) { v = 0.9 * lit; if (Math.abs(a - 0.5) < 0.08 || Math.abs(e - 0.45) < 0.08) { v *= 0.1; } else { v *= 1 - 0.4 * Math.exp(-Math.pow((a - noise(t * 0.25, 2)) * 4, 2)); } er = v; eg = v * 0.64; eb = v * 0.26; }
          else { alb = 0.02; v = Math.abs(a - 0.5) < 0.08 ? 0 : 0.1 * ss(1, 0.1, e); er = v * aR; eg = v * aG; eb = v * aB; }
          if (e > 0.92) { alb = 0.85; er = eg = eb = 0; }
        } else if (k === L_VDOOR) {
          alb = 0.05; occ = 0.6;
        } else if (k === L_VSIGN) {
          /* la targa della Società: una fascia chiara con dei segni */
          a = (x - 0.79) / 0.1; alb = (a * 12) % 1 < 0.6 && a > 0.06 && a < 0.94 && h2(Math.floor(a * 12), 2) > 0.2 ? 0.12 : 0.5;
          if (night) { alb *= 0.6; }
        } else if (k === L_PARA) {
          /* i paracarri: pietra imbiancata, scura dalla parte dell'ombra */
          alb = (K[n - 1] !== k ? 0.75 : 0.45) * GR[n]; occ = 0.8;
          if (night) { er = alb * 0.004; eg = alb * 0.005; eb = alb * 0.007; }
        } else if (k === L_PTOP) {
          alb = 0.9; occ = 1.1;
        }
        r = alb * amb * occ * aR + er; g = alb * amb * occ * aG + eg; b = alb * amb * occ * aB + eb;
        R[n] = r; G[n] = g; B[n] = b;
        /* nell'aria */
        if (night) {
          /* i fasci dei riflettori nella foschia, e il chiarore intorno alla diga */
          if (y < 0.5) {
            for (i = 0; i < 2; i++) {
              dx = (x - (i ? 0.536 : 0.43)) * A; dy = y - 0.343;
              along = dx * (i ? s2 : s1) + dy * (i ? c2 : c1); if (along <= 0) { continue; }
              across = dx * (i ? c2 : c1) - dy * (i ? s2 : s1); w = 0.012 + along * 0.16;
              v = 0.22 * Math.exp(-(across * across) / (w * w)) / (1 + along * 2.2) * (0.45 + 0.9 * c);
              AR[n] += v * 0.92; AG[n] += v * 0.98; AB[n] += v * 1.05;
            }
          }
          dx = (x - 0.488) * A; dy = (y - 0.4) * 1.6; v = 0.06 / (1 + (dx * dx + dy * dy) * 120) * (0.6 + 0.6 * c);
          dx = (x - 0.43) * A; dy = y - 0.343; v += 0.0004 / (dx * dx + dy * dy + 0.0004);
          dx = (x - 0.536) * A; v += 0.0004 / (dx * dx + dy * dy + 0.0004);
          AR[n] += v * 0.92; AG[n] += v * 0.98; AB[n] += v * 1.05;
          v = 0.006 * ss(0.3, 0.46, y) * ss(0.6, 0.46, y) * (0.4 + c); AR[n] += v * 0.7; AG[n] += v * 0.82; AB[n] += v;
        } else {
          /* la foschia sul lago e in fondo alla valle, il fumo della villetta, il fumo del casello */
          v = 0.05 * ss(0.25, 0.46, y) * ss(0.62, 0.46, y) * (0.5 + 0.8 * c); AR[n] += v * 0.92; AG[n] += v * 0.96; AB[n] += v;
          if (y < 0.62 && x > 0.75) { v = fumo(x, y, t, 0.907, 0.545, -0.45, 0.22) * 0.1; if (v) { AR[n] += v; AG[n] += v; AB[n] += v * 1.04; } }
        }
      }
    };
  }

  Film.add({ fermata: fermata(false), fermataGiorno: fermata(true), pieve: pieve(false), pieveGiorno: pieve(true), digaMorto: digaMorto, lagoGiorno: lago(false), lago: lago(true) });
})();
