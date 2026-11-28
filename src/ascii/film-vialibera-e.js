/* ==================================================================
   VIA LIBERA, STILE «FILM»: i momenti e i finali.
     m_confessione  le chiavi di Elia sul banco di zinco
     m_quaderno     lo sportello aperto sotto la lente
     m_foglio       Brandi e il foglio del '44, alla luce di un fiammifero
     f_lavoro       l'alba sul molo, il foglio che brucia
     f_passaporto   il ponte del piroscafo, verso Marsiglia
     f_mare         il mare vuoto, Nives sulla porta
     f_attesa       le cinque e quaranta, la motovedetta
     f_guardiana    la cima del faro, la notte dopo
   Fatte come il golfo (film-vialibera-golfo.js): una mappa fissa che
   dice che cosa c'è in ogni punto, un giro solo sulle celle che dà a
   ogni cosa la sua luce, le luci nell'aria nei buffer A.
   ================================================================== */
(function () {
  "use strict";
  var A = Film.ASPECT, h2 = Film.h2, noise = Film.noise, fbm = Film.fbm, sat = Film.sat, ss = Film.ss, mix = Film.mix;

  /* ---------- attrezzi comuni ---------- */
  /* distanza da un segmento (le x già moltiplicate per A) */
  function sd(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay, k = sat((wx * vx + wy * vy) / (vx * vx + vy * vy));
    wx -= vx * k; wy -= vy * k; return Math.sqrt(wx * wx + wy * wy);
  }
  /* una fiamma: base in (fx, fy), larga w, alta h. Dà 0..1 (1 è il cuore) */
  function flame(x, y, fx, fy, w, h, t, seed) {
    var yy = (fy - y) / h, xx, ww;
    if (yy < -0.2 || yy > 1.25) { return 0; }
    xx = (x - fx) * A + w * 1.3 * (noise(y * 70 + t * 7, seed) - 0.5) * sat(yy);
    ww = w * (1.05 - 0.85 * sat(yy));
    return sat(1.2 - yy - 0.35 * noise(t * 6 + seed, x * 50)) * Math.exp(-(xx * xx) / (ww * ww)) * ss(-0.2, 0.05, yy);
  }
  /* le stelle: poche celle fisse, che tremano */
  function star(F, n, t) {
    var i = n % F.cols, j = (n / F.cols) | 0, h = h2(i * 7 + 3, j * 13 + 1);
    return h > 0.986 ? (h - 0.986) / 0.014 * (0.35 + 0.65 * noise(t * 1.8 + i, j)) : 0;
  }
  /* una figura in piedi vista di spalle (Ada): piedi in (cx, fy), s è la grandezza */
  function figure(x, y, cx, fy, s) {
    var lx = (x - cx) * A / s, ly = (y - fy) / s, w;
    if (ly > 0.1 || ly < -1) { return false; }
    if (ly > -0.74) { w = mix(0.165, 0.215, (ly + 0.74) / 0.84); if (ly < -0.66) { w *= ss(-0.75, -0.66, ly) * 0.35 + 0.65; } return Math.abs(lx) < w; }
    if (lx * lx + (ly + 0.8) * (ly + 0.8) * 0.8 < 0.0045) { return true; }
    if (Math.abs(ly + 0.862) < 0.014 && Math.abs(lx) < 0.155) { return true; }
    return ly < -0.862 && ly > -0.975 && Math.abs(lx) < 0.078 - 0.012 * ss(-0.9, -0.975, ly);
  }

  /* ==================================================================
     LA CONFESSIONE: il banco di zinco da sopra, la fotografia girata,
     le chiavi, la mano di Nives. Una lampada sola, che dondola appena.
     ================================================================== */
  var C_WALL = 0, C_BOT = 1, C_LAB = 2, C_EDGE = 3, C_ZINC = 4, C_PHOTO = 5, C_LINE = 6, C_KEY = 7, C_STAIN = 8;
  var PHX = 0.27, PHY = 0.62, PHC = Math.cos(-0.09), PHS = Math.sin(-0.09);
  function inPhoto(x, y) { var dx = (x - PHX) * A, dy = y - PHY; return Math.abs(dx * PHC + dy * PHS) < 0.15 && Math.abs(-dx * PHS + dy * PHC) < 0.1; }
  var KEYS = [[0.555, 0.585, 0.485, 0.675], [0.572, 0.59, 0.566, 0.71], [0.588, 0.585, 0.645, 0.68]];
  function inKeys(x, y) {
    var px = x * A, i, k, d, dx = (x - 0.572) * A, dy = y - 0.558, ex, ey;
    if (x < 0.45 || x > 0.68 || y < 0.51 || y > 0.73) { return false; }
    d = Math.sqrt(dx * dx + dy * dy); if (Math.abs(d - 0.03) < 0.0065) { return true; }
    for (i = 0; i < 3; i++) {
      k = KEYS[i]; if (sd(px, y, k[0] * A, k[1], k[2] * A, k[3]) < 0.0062) { return true; }
      /* l'ingegno, in fondo al fusto */
      ex = mix(k[0], k[2], 0.84) * A; ey = mix(k[1], k[3], 0.84);
      if (sd(px, y, ex, ey, ex + 0.016, ey + (i === 1 ? 0 : 0.012)) < 0.0062) { return true; }
    }
    return false;
  }
  function confMap(x, y) {
    var i, u, top, dx, dy, pu, pv, ln, d;
    if (y < 0.215) {
      i = Math.floor(x * 9.4 + 0.3); u = x * 9.4 + 0.3 - i - 0.5; top = 0.075 + 0.035 * h2(i, 1);
      if (h2(i, 4) < 0.1) { return C_WALL; }
      if (y > top && Math.abs(u) < 0.3 * ss(top - 0.012, top + 0.022, y)) { return (y > 0.135 && y < 0.178 && Math.abs(u) < 0.26) ? C_LAB : C_BOT; }
      if (y > top - 0.05 && y <= top && Math.abs(u) < 0.085) { return C_BOT; }
      return C_WALL;
    }
    if (y < 0.245) { return C_EDGE; }
    if (inKeys(x, y)) { return C_KEY; }
    dx = (x - PHX) * A; dy = y - PHY; pu = dx * PHC + dy * PHS; pv = -dx * PHS + dy * PHC;
    if (Math.abs(pu) < 0.15 && Math.abs(pv) < 0.1) {
      /* le righe a matita: quattro, di lunghezza diversa, rotte in parole */
      ln = Math.floor((pv + 0.082) / 0.036);
      if (ln >= 0 && ln < 4 && Math.abs(pv + 0.082 - ln * 0.036 - 0.012 - 0.004 * noise(pu * 30, ln)) < 0.0065 && pu > -0.125 && pu < -0.125 + [0.07, 0.22, 0.17, 0.12][ln] && noise(pu * 70, ln * 5 + 2) > 0.24) { return C_LINE; }
      return C_PHOTO;
    }
    dx = (x - 0.83) * A; dy = (y - 0.84) * 1.5; d = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(d - 0.05) < 0.006) { return C_STAIN; }
    return C_ZINC;
  }
  /* la mano: 0 niente, 1 manica, 2 polsino, 3 pelle. hx è dove arriva il polso */
  function hand(x, y, hx) {
    var px, i, dx, dy;
    x = hx + (x - hx) / 1.5; y = 0.6 + (y - 0.6) / 1.5; px = x * A;                 /* la mano è grande: è vicina */
    if (x < hx - 0.06 || y < 0.5 || y > 0.72) { return 0; }
    for (i = 0; i < 4; i++) { if (sd(px, y, (hx + 0.05) * A, 0.578 + i * 0.019, (hx - 0.032 + (i === 0 ? 0.008 : 0) + (i === 3 ? 0.018 : 0)) * A, 0.586 + i * 0.022) < 0.0088) { return 3; } }
    if (sd(px, y, (hx + 0.07) * A, 0.58, (hx + 0.03) * A, 0.553) < 0.0095) { return 3; }
    dx = (x - hx - 0.085) * A; dy = y - 0.61; if (dx * dx / 0.0025 + dy * dy / 0.0017 < 1) { return 3; }
    if (x > hx + 0.115 && sd(px, y, (hx + 0.12) * A, 0.612, 1.1 * A, 0.57) < 0.047 + 0.03 * ss(hx + 0.12, 1, x)) { return x < hx + 0.15 ? 2 : 1; }
    return 0;
  }
  function confessione(F, t) {
    var K = F.memo("vle.conf", confMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, x, y, k, r, g, b, v, dx, dy, d, lit, a, e, i, u, h, sx, sy, sh, sp, gl;
    var sw = Math.sin(t * 0.62) * 0.035 + 0.01 * Math.sin(t * 1.7), lx = 0.5 + sw, ly = 0.58 + 0.008 * Math.cos(t * 0.62), fl = 0.94 + 0.06 * noise(t * 2.1, 5);
    var hx = 0.665 + 0.07 * ss(-0.3, 0.9, Math.sin(t * 0.45)) + 0.003 * Math.sin(t * 2.3);
    var GL = [[0.487, 0.673], [0.572, 0.528], [0.566, 0.705], [0.643, 0.678], [0.546, 0.565]];
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      dx = (x - lx) * A; dy = y - ly; d = dx * dx + dy * dy; lit = fl * 1.25 / (1 + d * 7.5);
      h = hand(x, y, hx);
      if (h) {
        /* la mano: la luce viene da sinistra e dall'alto, il dorso prende l'ambra */
        if (h === 3) { v = lit * (0.34 + 0.2 * noise(x * 60, y * 60)) * (hand(x - 0.012, y - 0.012, hx) === 3 ? 0.62 : 1.25); r = v; g = v * 0.66; b = v * 0.46; }
        else if (h === 2) { v = lit * 0.3; r = v; g = v * 0.82; b = v * 0.62; }
        else { v = lit * (0.07 + 0.06 * noise(x * 90, y * 30)) * (hand(x, y - 0.014, hx) ? 0.7 : 2.4); r = v; g = v * 0.8; b = v * 0.75; }
      } else if (k === C_WALL) {
        v = (0.005 + 0.006 * noise(x * 30, y * 9)) * (0.4 + lit) * ss(0, 0.2, y); r = v; g = v * 0.7; b = v * 0.45;
      } else if (k === C_BOT || k === C_LAB) {
        i = Math.floor(x * 9.4 + 0.3); u = x * 9.4 + 0.3 - i - 0.5;
        /* vetro scuro: una lama di lampada che si sposta con la lampada, e un filo freddo dall'altra parte */
        a = Math.exp(-Math.pow(u + 0.13 - sw * 2.2, 2) / 0.004) * (0.6 + 0.4 * noise(y * 50, i));
        v = 0.035 + 0.05 * ss(0.3, 0.0, Math.abs(u)) * fl + 0.34 * a * fl * ss(0.02, 0.12, y);
        e = h2(i, 8); r = v; g = v * (0.6 + 0.3 * e); b = v * (0.22 + 0.3 * e);
        v = 0.03 * Math.exp(-Math.pow(u - 0.24, 2) / 0.002); r += v * 0.5; g += v * 0.7; b += v;
        if (y > 0.11 + 0.05 * e && k === C_BOT) { v = 0.012 * (1 + 2 * a); r += v; g += v * 0.5; b += v * 0.12; }      /* quel che resta dentro */
        if (k === C_LAB) { v = (0.09 + 0.2 * a) * (0.7 + 0.3 * noise(x * 80, y * 40)); r = v; g = v * 0.84; b = v * 0.6; }
      } else if (k === C_EDGE) {
        v = y < 0.228 ? 0.16 * lit * (0.7 + 0.3 * noise(x * 40, 2)) : 0.006; r = v; g = v * 0.72; b = v * 0.42;
      } else {
        /* lo zinco: spazzolato per il lungo, con la macchia di luce e la lampada che ci si specchia */
        a = 0.55 + 0.45 * noise(x * 5 + 3, y * 150); e = 0.7 + 0.3 * noise(x * 14, y * 11);
        v = 0.2 * a * e * lit; r = v; g = v * 0.74; b = v * 0.47;
        dx = x - lx - 0.03; dy = y - 0.4; sp = Math.exp(-(dx * dx) / 0.035 - (dy * dy) / 0.0045) * (0.25 + 0.75 * noise(x * 7, y * 210)) * 0.5 * fl;
        r += sp; g += sp * 0.8; b += sp * 0.52;
        v = 0.012 * a; r += v * 0.5; g += v * 0.7; b += v;                                   /* un filo di freddo, perché il buio non sia morto */
        /* le ombre portate: scappano dalla lampada */
        d = Math.sqrt(d) + 0.001; sx = (x - lx) / d; sy = (y - ly) / d; sh = 1;
        if (inPhoto(x - sx * 0.012, y - sy * 0.014) && k !== C_PHOTO && k !== C_LINE) { sh = 0.3; }
        if (k !== C_KEY && inKeys(x - sx * 0.011 - 0.004, y - sy * 0.012 - 0.006)) { sh = 0.28; }
        if (hand(x - sx * 0.035 - 0.012, y - sy * 0.03 - 0.022, hx)) { sh *= 0.38; }
        if (k === C_STAIN) { sh *= 0.72; }
        if (k === C_PHOTO || k === C_LINE) {
          dx = (x - PHX) * A; dy = y - PHY; u = dx * PHC + dy * PHS;
          v = lit * (0.5 + 0.1 * noise(x * 50, y * 50)) * (0.9 + 0.1 * noise(x * 6, y * 5)) * (Math.abs(u) > 0.14 ? 0.8 : 1);
          if (k === C_LINE) { v *= 0.36; }
          r = v; g = v * 0.84; b = v * 0.62; sh = sh < 0.5 ? 0.45 : 1;
        } else if (k === C_KEY) {
          /* ferro e ottone: scuri, col bordo acceso dalla parte della lampada */
          a = K[n - 1] !== C_KEY || K[n - F.cols] !== C_KEY ? 1 : 0.3;
          v = lit * (0.16 + 0.75 * a) * (0.6 + 0.4 * noise(x * 120, y * 120 + t * 0.4)); r = v; g = v * 0.74; b = v * 0.36; sh = 1;
        }
        r *= sh; g *= sh; b *= sh;
      }
      /* i luccichii sulle chiavi: si accendono a turno, quando la lampada passa */
      if (x > 0.44 && x < 0.69 && y > 0.5 && y < 0.74 && !h) {
        for (i = 0; i < 5; i++) {
          gl = Math.pow(sat(Math.sin(t * (0.9 + 0.23 * i) + i * 2.1 + sw * 30)), 8);
          if (gl > 0.02) { dx = (x - GL[i][0]) * A; dy = y - GL[i][1]; v = gl * 0.00016 / (dx * dx + dy * dy + 0.00005); if (v > 0.01) { F.AR[n] += v; F.AG[n] += v * 0.88; F.AB[n] += v * 0.6; } }
        }
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* l'aria sotto la lampada: un cono largo, e la polvere */
      dx = (x - lx) * A; v = 0.022 * fl * Math.exp(-(dx * dx) / (0.02 + y * 0.12)) * ss(0.95, 0.1, y) * (h ? 0.3 : 1);
      v += Math.pow(noise(x * 70 + t * 0.2, y * 70 - t * 0.25), 12) * lit * 0.2;
      F.AR[n] += v; F.AG[n] += v * 0.7; F.AB[n] += v * 0.38;
    }
  }

  /* ==================================================================
     LO SPORTELLO APERTO: sotto la lente. In alto i prismi e la lama di
     luce che passa e ripassa; sotto, il basamento di ghisa, lo
     sportello spalancato, il quaderno nella tela cerata. Una lampada a
     mano fuori campo, in basso a destra, scalda il vano.
     ================================================================== */
  var Q_CEIL = 0, Q_LENS = 1, Q_RIM = 2, Q_BASE = 3, Q_RIVET = 4, Q_HOLE = 5, Q_FLOOR = 6, Q_BOOK = 7, Q_STRING = 8, Q_PAPER = 9, Q_DOOR = 10, Q_PANEL = 11, Q_LOCK = 12, Q_BRASS = 13, Q_JAMB = 14;
  var HX0 = 0.43, HX1 = 0.79, HY0 = 0.41, HY1 = 0.85, BKX = 0.615, BKY = 0.685, BKC = Math.cos(0.11), BKS = Math.sin(0.11);
  function quadMap(x, y) {
    var yy = y + 0.1 * (x - 0.5) * (x - 0.5), k, dx, dy, u, v, top, bot;
    if (yy < 0.05) { return Q_CEIL; }
    if (yy < 0.255) { return Q_LENS; }
    if (yy < 0.29) { return Q_RIM; }
    /* lo sportello, spalancato verso sinistra: il bordo libero viene avanti, quindi è più alto */
    if (x > 0.25 && x < HX0) {
      k = (HX0 - x) / (HX0 - 0.25); top = HY0 - 0.035 * k; bot = HY1 + 0.04 * k;
      if (y > top && y < bot) {
        dx = (x - 0.305) * A; dy = y - 0.63;
        if (dx * dx + dy * dy < 0.00016) { return Q_BRASS; }
        if (Math.abs(dx) < 0.017 && Math.abs(dy) < 0.03) { return Q_LOCK; }
        return (k > 0.14 && k < 0.86 && y > top + 0.035 && y < bot - 0.035) ? Q_PANEL : Q_DOOR;
      }
    }
    if (x > HX0 && x < HX1 && y > HY0 && y < HY1) {
      if (x < HX0 + 0.014 || y < HY0 + 0.022) { return Q_JAMB; }                       /* lo spessore della ghisa */
      dx = (x - BKX) * A; dy = y - BKY; u = dx * BKC + dy * BKS; v = -dx * BKS + dy * BKC;
      if (u > -0.085 && u < -0.03 && v > 0.07 && v < 0.105) { return Q_PAPER; }      /* un angolo di carta che esce */
      if (Math.abs(u) < 0.118 && Math.abs(v) < 0.088) { return (Math.abs(u - 0.052) < 0.0055 || Math.abs(v + 0.02 - u * 0.1) < 0.0055) ? Q_STRING : Q_BOOK; }
      return y > 0.63 ? Q_FLOOR : Q_HOLE;
    }
    if (x > 0.1 && x < 0.9 && (Math.abs(y - 0.335) < 0.007 || Math.abs(y - 0.93) < 0.007) && ((x * 16) % 1) < 0.2) { return Q_RIVET; }
    return Q_BASE;
  }
  function quaderno(F, t) {
    var K = F.memo("vle.quad", quadMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, x, y, k, r, g, b, v, dx, dy, d, a, e, u, w, yy, blade, warm, top, air, sh, px, kx, ky;
    var ang = t * 0.8, bx = 0.5 + 0.62 * Math.sin(ang), face = mix(0.38, 1, ss(-0.35, 0.35, Math.cos(ang))), spill = face * Math.exp(-(bx - 0.6) * (bx - 0.6) / 0.09);
    var fl = 0.9 + 0.1 * noise(t * 2.6, 3), WX = 0.82, WY = 1.0, swg = 0.014 * Math.sin(t * 1.7) + 0.005 * Math.sin(t * 2.9);
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* la lama dall'alto: quanto arriva in questo punto (cade con la distanza dalla lente) */
      dx = x - bx; top = face * Math.exp(-(dx * dx) / (0.012 + y * 0.09)) / (1 + Math.max(0, y - 0.25) * 3.2);
      /* la lampada a mano */
      dx = (x - WX) * A; dy = y - WY; warm = fl * 1.1 / (1 + (dx * dx + dy * dy) * 5);
      if (k === Q_CEIL) {
        v = 0.006 + 0.05 * top; r = v * 0.9; g = v; b = v * 1.15;
      } else if (k === Q_LENS) {
        /* i prismi: anelli di vetro, ognuno col suo filo chiaro in alto; la luce ci passa dentro */
        yy = y + 0.1 * (x - 0.5) * (x - 0.5); e = (yy - 0.05) / 0.0228; a = e - Math.floor(e);
        dx = (x - bx) * A; blade = face * (0.012 / (dx * dx + 0.012) + 1.6 * Math.exp(-(dx * dx) / 0.0016));
        v = (0.02 + 0.05 * (1 - a)) * (0.7 + 0.3 * noise(x * 40, Math.floor(e) * 3)) + blade * (0.25 + 0.75 * (1 - a) * (1 - a)) * (0.6 + 0.4 * noise(x * 26 + t * 0.6, Math.floor(e)));
        v *= ss(0.255, 0.23, yy) * 0.6 + 0.4;
        r = v; g = v * 0.9; b = v * 0.7; v = 0.02 * (1 - a); b += v; g += v * 0.6;
      } else if (k === Q_RIM) {
        /* la ghiera d'ottone, coi bulloni */
        a = ((x * 22) % 1) < 0.16 ? 1.8 : 1; yy = y + 0.1 * (x - 0.5) * (x - 0.5);
        v = (0.035 + 0.5 * top) * a * ss(0.29, 0.262, yy) + 0.02 * warm; r = v; g = v * 0.74; b = v * 0.36;
      } else if (k === Q_BASE || k === Q_RIVET) {
        /* la ghisa: grana grossa, un tondo (più scura ai lati), la lama che la striscia dall'alto */
        a = 0.55 + 0.45 * noise(x * 55, y * 60); e = 1 - 0.75 * Math.pow(Math.abs(x - 0.5) * 2, 2.2);
        if (k === Q_RIVET) { a *= 2.4; }
        /* l'ombra dello sportello sul basamento, alla sua sinistra, quando la lama è a destra */
        sh = (x < 0.25 && x > 0.25 - 0.14 * sat((bx - 0.3) * 1.4) && y > 0.4 && y < 0.88) ? 0.35 : 1;
        v = a * e * (0.012 + 0.2 * top * sh); r = v * 0.9; g = v * 0.95; b = v * 1.1;
        v = a * (0.3 + 0.7 * e) * 0.2 * warm; r += v; g += v * 0.6; b += v * 0.28;
        /* il filo dell'apertura: lo spigolo che prende luce */
        if (x > HX0 - 0.012 && x < HX1 + 0.012 && y > HY0 - 0.014 && y < HY1 + 0.014) { v = 0.05 * warm + 0.12 * top; r += v; g += v * 0.8; b += v * 0.6; }
      } else if (k === Q_DOOR || k === Q_PANEL || k === Q_LOCK) {
        a = 0.6 + 0.4 * noise(x * 60, y * 50); e = k === Q_PANEL ? 0.6 : (k === Q_LOCK ? 1.5 : 1);
        v = a * e * (0.014 + 0.3 * top * sat(1.2 - bx)); r = v * 0.9; g = v * 0.95; b = v * 1.1;
        v = a * e * 0.42 * warm; r += v; g += v * 0.62; b += v * 0.3;
        if (K[n + 1] !== k && k !== Q_PANEL && x > HX0 - 0.012) { v = 0.25 * warm; r += v; g += v * 0.7; b += v * 0.4; }
      } else if (k === Q_BRASS) {
        v = 0.5 * warm + 0.9 * top + 0.06; r = v; g = v * 0.76; b = v * 0.3;
      } else {
        /* dentro il vano. La lama ci entra di sbieco: lo stipite fa un'ombra che cammina */
        sh = ss(0, 0.03, (x - HX0) - (0.6 - bx) * 0.3) * ss(0, 0.03, (HX1 - x) - (bx - 0.6) * 0.3) * ss(HY0 + 0.05, HY0 + 0.11, y);
        blade = spill * sh * 0.6;
        dx = (x - WX) * A; dy = y - WY; w = fl * 1.5 / (1 + (dx * dx + dy * dy) * 5) * ss(HY0, HY0 + 0.2, y + (x - HX0) * 0.3);
        if (k === Q_JAMB) {
          v = (0.5 + 0.5 * noise(x * 60, y * 60)) * (0.02 + 0.16 * w + 0.1 * top); r = v; g = v * 0.75; b = v * 0.5;
        } else if (k === Q_HOLE) {
          v = 0.003 + (0.5 + 0.5 * noise(x * 40, y * 40)) * (0.012 * w + 0.02 * blade) * ss(0.4, 0.63, y); r = v; g = v * 0.8; b = v * 0.7;
        } else if (k === Q_FLOOR) {
          a = 0.5 + 0.5 * noise(x * 70, y * 40);
          /* l'ombra del quaderno sul fondo */
          dx = (x - BKX - 0.014) * A; dy = y - BKY - 0.02; u = dx * BKC + dy * BKS; e = -dx * BKS + dy * BKC; e = (Math.abs(u) < 0.125 && Math.abs(e) < 0.092) ? 0.3 : 1;
          v = a * e * (0.004 + 0.07 * w); r = v; g = v * 0.68; b = v * 0.4; v = a * e * 0.09 * blade; r += v; g += v; b += v * 1.05;
        } else if (k === Q_PAPER) {
          v = 0.5 * w + 0.4 * blade + 0.01; r = v; g = v * 0.85; b = v * 0.62;
        } else if (k === Q_STRING) {
          v = 0.3 * w + 0.25 * blade + 0.008; r = v; g = v * 0.8; b = v * 0.5;
        } else {
          /* la tela cerata: nera, ma lucida. Le pieghe prendono la lampada, e la lama quando passa */
          dx = (x - BKX) * A; dy = y - BKY; u = dx * BKC + dy * BKS; e = -dx * BKS + dy * BKC;
          a = Math.pow(noise(u * 38 + 4, e * 15 + (bx - 0.5) * 1.6), 3) + 0.5 * Math.pow(noise(u * 12, e * 44 + 9), 4);
          v = 0.022 * w + a * (0.2 * w + 0.3 * blade); r = v; g = v * 0.8; b = v * 0.56;
          v = a * 0.15 * blade + ((Math.abs(u) > 0.108 || Math.abs(e) > 0.078) ? 0.08 * w + 0.07 * blade : 0); r += v * 0.8; g += v * 0.9; b += v * 1.1;
        }
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* nell'aria: la lama che esce dalla lente (un alone, una striscia), e la polvere che ci passa dentro */
      dx = (x - bx) * A; dy = y - 0.15; d = dx * dx + dy * dy;
      air = face * (0.004 / (d + 0.006) + 0.3 * Math.exp(-(dy * dy) / (0.0005 + dx * dx * 0.03)) / (1 + Math.abs(dx) * 5)) * ss(0.36, 0.2, y);
      air += top * 0.05 * (0.4 + 0.6 * fbm(x * 6 + t * 0.07, y * 6 - t * 0.05)) + Math.pow(noise(x * 64 + t * 0.15, y * 64 + t * 0.3), 12) * (top * 0.9 + warm * 0.25);
      F.AR[n] += air; F.AG[n] += air * 0.9; F.AB[n] += air * 0.68;
    }
    /* il mazzo che dondola sotto la chiavetta: un anello, due chiavi */
    kx = 0.305; ky = 0.645;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; if (x < 0.26 || x > 0.36 || y < ky || y > 0.8) { continue; }
      px = x * A; a = (y - ky) / 0.12; dx = (x - kx - swg * a) * A; dy = y - ky - 0.022;
      d = Math.abs(Math.sqrt(dx * dx + dy * dy) - 0.017) < 0.0055 || sd(px, y, (kx + swg * 0.5 - 0.004) * A, ky + 0.04, (kx + swg * 1.2 - 0.014) * A, ky + 0.125) < 0.0055 || sd(px, y, (kx + swg * 0.5 + 0.005) * A, ky + 0.04, (kx + swg * 1.1 + 0.02) * A, ky + 0.105) < 0.005;
      if (d) {
        dx = (x - WX) * A; dy = y - WY; v = 0.06 + 0.7 * fl / (1 + (dx * dx + dy * dy) * 5) * (0.5 + 0.5 * noise(x * 150 + swg * 90, y * 150)) + 0.5 * face * Math.exp(-(x - bx) * (x - bx) / 0.08);
        R[n] = v; G[n] = v * 0.78; B[n] = v * 0.34;
      }
    }
  }

  /* ==================================================================
     BRANDI E IL FOGLIO DEL '44: alla cala, di notte. Tutta la luce è
     un fiammifero: sul foglio, sul cappotto chiaro, sul viso dal basso.
     ================================================================== */
  var B_SKY = 0, B_SEA = 1, B_BEACH = 2, B_CAR = 3, B_CARW = 4, B_WHEEL = 5, B_CHROME = 6, B_HAT = 10, B_BAND = 11, B_BRIM = 12, B_FACE = 13, B_SCARF = 14, B_COAT = 15, B_LAPEL = 16, B_BUTTON = 17, B_ARM = 18, B_GLOVE = 19, B_PAPER = 20, B_FOLD = 21, B_INK = 22, B_HAND = 23, B_MATCH = 24;
  var BRX = 0.25, FYH = 0.3, FMX = 0.705, FMY = 0.815;
  function carTop(x) { return 0.385 - 0.07 * ss(0.6, 0.66, x) - 0.085 * ss(0.68, 0.74, x) * ss(0.99, 0.9, x) + 0.02 * ss(0.92, 1, x); }
  function foglioMap(x, y) {
    var dx = (x - BRX) * A, ax = Math.abs(dx), px = x * A, w, u, v, ln, d;
    /* la mano di Ada col fiammifero, dal basso */
    if (sd(px, y, FMX * A, FMY + 0.012, (FMX - 0.012) * A, 0.93) < 0.0045) { return B_MATCH; }
    if (y > 0.9) { d = (x - 0.69) * A; if (d * d / 0.006 + (y - 1.0) * (y - 1.0) / 0.008 < 1 || sd(px, y, 0.675 * A, 0.93, 0.7 * A, 1) < 0.02) { return B_HAND; } }
    /* il foglio, piegato in quattro, appena di sbieco */
    u = (x - 0.725) * A; v = y - 0.57 - u * 0.07;
    if (Math.abs(u) < 0.148 && Math.abs(v) < 0.15) {
      if (Math.abs(u + 0.004) < 0.0045 || Math.abs(v) < 0.0065) { return B_FOLD; }
      ln = Math.floor((v + 0.125) / 0.03);
      if (ln >= 0 && ln < 8 && ln !== 3 && Math.abs(v + 0.125 - ln * 0.03 - 0.014) < 0.006 && u > -0.12 && u < -0.12 + 0.24 * (0.45 + 0.55 * h2(ln, 5)) && noise(u * 60, ln * 7) > 0.27) { return B_INK; }
      return B_PAPER;
    }
    /* il guanto che lo tiene, il braccio */
    d = (x - 0.565) * A; if (d * d / 0.0011 + (y - 0.625) * (y - 0.625) / 0.0019 < 1) { return B_GLOVE; }
    if (sd(px, y, 0.42 * A, 0.6, 0.55 * A, 0.635) < 0.05) { return B_ARM; }
    /* Brandi: cappello, viso, sciarpa, cappotto */
    if (y > 0.19 && y < 0.3 && ax < 0.066 + 0.012 * ss(0.19, 0.3, y) - 0.02 * ss(0.215, 0.19, y)) { return y > 0.275 ? B_BAND : B_HAT; }
    if (y >= 0.3 && y < 0.318 && ax < 0.128) { return B_BRIM; }
    if (y >= 0.318 && dx * dx / 0.0036 + (y - 0.355) * (y - 0.355) / 0.0052 < 1) { return B_FACE; }
    if (y > 0.4 && y < 0.465 && ax < 0.082 + 0.02 * ss(0.4, 0.465, y)) { return B_SCARF; }
    if (y >= 0.44 && dx > -0.075 && dx < -0.03 && y < 0.6) { return B_SCARF; }
    if (y > 0.435) {
      w = 0.085 + 0.17 * ss(0.435, 0.53, y) + 0.035 * ss(0.5, 1, y);
      if (ax < w) {
        if (y > 0.465 && y < 0.7 && Math.abs(ax - (0.7 - y) * 0.3) < 0.0065) { return B_LAPEL; }
        if (y >= 0.7 && Math.abs(dx) < 0.004) { return B_LAPEL; }
        if (Math.abs(dx - 0.03) < 0.008 && (Math.abs(y - 0.76) < 0.009 || Math.abs(y - 0.88) < 0.009)) { return B_BUTTON; }
        return B_COAT;
      }
    }
    /* l'automobile nera, dietro */
    if (x > 0.6 && y < 0.4 && y > carTop(x)) {
      d = (x - 0.69) * A; if (d * d + (y - 0.4) * (y - 0.4) < 0.0012) { return B_WHEEL; }
      d = (x - 0.92) * A; if (d * d + (y - 0.4) * (y - 0.4) < 0.0012) { return B_WHEEL; }
      if (y > carTop(x) + 0.014 && y < 0.3 && ((x > 0.745 && x < 0.81) || (x > 0.825 && x < 0.9))) { return B_CARW; }
      d = (x - 0.625) * A; if (d * d + (y - 0.335) * (y - 0.335) < 0.00016) { return B_CHROME; }
      return B_CAR;
    }
    if (y < FYH) { return B_SKY; }
    return y < 0.385 + 0.012 * noise(x * 5, 2) ? B_SEA : B_BEACH;
  }
  function foglio(F, t) {
    var K = F.memo("vle.foglio", foglioMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, x, y, k, r, g, b, v, dx, dy, d, lit, a, e, u, z, f, cloud, wave, edge;
    var fl = 0.7 + 0.3 * noise(t * 5, 2) + 0.08 * Math.sin(t * 23), wob = 0.012 * (noise(t * 4, 7) - 0.5), mx = FMX + wob * 0.6, my = FMY - 0.03, flut = Math.sin(t * 2.1);
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      dx = (x - mx) * A; dy = y - my; d = dx * dx + dy * dy; lit = fl / (1 + d * 8);
      if (k === B_SKY) {
        cloud = ss(0.35, 0.8, fbm(x * 2.4 + t * 0.01, y * 6 - t * 0.003));
        v = mix(0.006, 0.022, y / FYH) + cloud * 0.022 + 0.03 * Math.exp(-(FYH - y) * 24); r = v * 0.6; g = v * 0.78; b = v * 1.1;
        v = star(F, n, t) * (1 - cloud) * 0.6; r += v * 0.8; g += v * 0.9; b += v;
      } else if (k === B_SEA) {
        z = 1 / (y - FYH + 0.008); u = (x - 0.4) * z; wave = fbm(u * 1.6 + t * 0.1, z * 0.9 + t * 0.4);
        v = 0.01 + 0.06 * wave * wave + 0.05 * Math.pow(sat(noise(u * 7 + t * 0.7, z * 3 - t * 1.2)), 4);
        /* la risacca: un filo chiaro che va e viene */
        e = 0.385 + 0.012 * noise(x * 5, 2) - y; v += 0.1 * Math.exp(-e * e / 0.00012) * (0.5 + 0.5 * Math.sin(t * 0.9 + x * 9)) * noise(x * 40, t * 0.6);
        r = v * 0.5; g = v * 0.75; b = v * 1.1;
      } else if (k === B_BEACH) {
        /* la ghiaia: sassi che prendono il cielo, e il fiammifero solo da vicino */
        a = noise(x * 85, y * 62); e = 0.3 + 0.7 * a * a;
        v = e * (0.012 + 0.012 * ss(0.38, 0.5, y)); r = v * 0.7; g = v * 0.85; b = v * 1.1;
        v = e * 0.5 * lit * ss(0.5, 0.95, y); r += v; g += v * 0.62; b += v * 0.3;
        if (x < 0.56 && x > 0.02 && y > 0.5) { r *= 0.5; g *= 0.5; b *= 0.5; }                       /* la sua ombra, larga, dietro di lui */
      } else if (k === B_CAR || k === B_WHEEL) {
        /* nera: solo i fili del cielo sugli spigoli, e un sospetto di fiammifero sul fianco */
        edge = y - carTop(x); v = 0.004 + 0.05 * Math.exp(-edge * 190) + 0.012 * Math.exp(-Math.pow(y - 0.335, 2) / 0.00008);
        r = v * 0.6; g = v * 0.8; b = v * 1.1;
        v = 0.03 * fl * Math.exp(-Math.pow(y - 0.35, 2) / 0.0006) * Math.exp(-Math.pow(x - 0.76, 2) / 0.02); r += v; g += v * 0.6; b += v * 0.3;
        if (k === B_WHEEL) { r = 0.003; g = 0.003; b = 0.004; }
      } else if (k === B_CARW) {
        v = 0.02 + 0.03 * noise(x * 20 + t * 0.02, y * 30); r = v * 0.55; g = v * 0.75; b = v * 1.1;
      } else if (k === B_CHROME) {
        v = 0.25 + 0.5 * fl; r = v; g = v * 0.8; b = v * 0.55;
      } else if (k === B_PAPER || k === B_FOLD || k === B_INK) {
        /* il foglio: quattro quarti che prendono la luce ognuno a modo suo, e tremano */
        u = (x - 0.725) * A; e = y - 0.57 - u * 0.07;
        a = (u < 0 ? 0.82 : 1.05) * (e < 0 ? 0.9 + 0.08 * flut : 1.06) * (0.9 + 0.1 * noise(x * 40, y * 40));
        if (k === B_FOLD) { a *= 0.62; } else if (k === B_INK) { a *= 0.3; }
        v = a * (0.72 * lit + 0.012); r = v; g = v * 0.82; b = v * 0.56;
        /* la carta è sottile: vicino alla fiamma la luce le passa dentro */
        v = 0.5 * fl * a * Math.exp(-d * 60); r += v; g += v * 0.7; b += v * 0.3;
      } else if (k === B_COAT || k === B_LAPEL || k === B_BUTTON || k === B_ARM) {
        /* cammello: chiaro, con le pieghe; più luce dalla parte del fiammifero, e l'ombra del braccio sotto */
        a = 0.5 + 0.5 * noise(x * 9, y * 26) * noise(x * 40, y * 14); e = ss(-0.3, 0.3, (x - BRX) * A + (y - 0.6) * 0.5);
        if (k === B_ARM) { a *= y < 0.615 ? 0.65 : 1.5; e = 1; }
        else if (y > 0.655 && y < 0.72 && x > 0.4 && x < 0.56) { a *= 0.45; }
        if (k === B_LAPEL) { a *= 0.35; } else if (k === B_BUTTON) { a *= 0.25; }
        v = a * (0.25 + 0.75 * e) * 0.62 * lit; r = v; g = v * 0.76; b = v * 0.5;
        v = 0.012 * (0.4 + a) * ss(0.35, 0.0, x); r += v * 0.6; g += v * 0.8; b += v * 1.1;             /* il freddo del mare, da sinistra */
        if (K[n - 1] < B_HAT) { v = 0.035; r += v * 0.6; g += v * 0.8; b += v * 1.1; }
      } else if (k === B_FACE) {
        /* il viso, dal basso: mento e guancia accesi, gli occhi nell'ombra della tesa */
        dx = (x - BRX) * A; a = ss(0.33, 0.39, y) * (0.45 + 0.55 * ss(-0.05, 0.05, dx));
        if (Math.abs(y - 0.375) < 0.006 && dx > -0.012 && dx < 0.03) { a *= 0.4; }                    /* il mezzo sorriso */
        if (Math.abs(dx - 0.008) < 0.007 && y > 0.335 && y < 0.36) { a *= 1.5; }                        /* il naso */
        v = a * 2.3 * lit + 0.004; r = v; g = v * 0.68; b = v * 0.45;
      } else if (k === B_BRIM) {
        v = 0.9 * lit * ss(-0.13, 0.1, (x - BRX) * A) + 0.006; r = v; g = v * 0.7; b = v * 0.42;       /* il sotto della tesa */
      } else if (k === B_HAT || k === B_BAND) {
        a = K[n + 1] !== k && K[n + 1] !== B_BAND && K[n + 1] !== B_HAT ? 1 : 0;
        v = (k === B_BAND ? 0.004 : 0.012 + 0.012 * noise(x * 60, y * 60)) + a * 0.4 * lit; r = v; g = v * 0.75; b = v * 0.55;
        if (K[n - 1] < B_HAT) { v = 0.03; r += v * 0.6; g += v * 0.8; b += v * 1.1; }
      } else if (k === B_SCARF) {
        v = (0.05 + 0.05 * Math.sin(y * 260 + x * 60)) * lit * 1.2 + 0.004; r = v; g = v * 0.5; b = v * 0.4;
      } else if (k === B_GLOVE) {
        v = 0.004 + (K[n + 1] !== k || K[n + F.cols] !== k ? 0.3 * lit : 0.04 * lit); r = v; g = v * 0.7; b = v * 0.45;
      } else if (k === B_HAND) {
        /* la mano di Ada: in controluce, col filo d'ambra in alto */
        v = 0.004 + (K[n - F.cols] !== k ? 0.7 * lit : 0.05 * lit); r = v; g = v * 0.68; b = v * 0.45;
      } else if (k === B_MATCH) {
        v = y < FMY + 0.03 ? 0.02 : 0.25 * lit; r = v; g = v * 0.75; b = v * 0.5;
      }
      /* la fiamma, sopra tutto */
      if (y < FMY + 0.03 && y > FMY - 0.09 && x > FMX - 0.05 && x < FMX + 0.05) {
        f = flame(x - wob, y, FMX, FMY + 0.012, 0.011, 0.062 * (0.8 + 0.4 * fl), t, 3);
        if (f > 0.02) { v = f * 5; r += v; g += v * (0.5 + 0.4 * f); b += v * (0.12 + 0.5 * f * f); }
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* nell'aria: l'alone del fiammifero, e il filo di fumo che sale storto */
      v = fl * 0.0009 / (d + 0.0012);
      dy = my - 0.03 - y;
      if (dy > 0 && dy < 0.42) { dx = x - mx - 0.05 * dy - 0.03 * dy * Math.sin(y * 16 + t * 1.6); a = 0.006 + dy * 0.06; v += 0.11 * fl * Math.exp(-(dx * dx) / (a * a)) * fbm(x * 16, y * 12 + t * 1.3) * ss(0.42, 0.1, dy) * ss(0, 0.03, dy); }
      F.AR[n] += v; F.AG[n] += v * 0.68; F.AB[n] += v * 0.36;
    }
  }

  /* ==================================================================
     IL LAVORO: l'alba sul molo, lo stesso posto del golfo. Luce livida,
     il faro spento, il piroscafo che arriva. Per terra il foglio che
     brucia: l'unico caldo.
     ================================================================== */
  var YH = 0.5, LX = 0.705, LY = 0.168, VPX = 0.47, FX = 0.665, FY = 0.87;
  function ridge(x) { return YH - 0.012 - 0.15 * ss(0.36, 0.9, x) - 0.012 * noise(x * 14, 3) - 0.02 * ss(0.9, 1, x); }
  function coast(x) { return YH - 0.012 - 0.022 * noise(x * 7, 9) * ss(0.36, 0.0, x); }
  function pierTop(x) { return 0.775 - 0.05 * x; }
  var L_SKY = 0, L_SEA = 1, L_LAND = 2, L_TOWER = 3, L_LANT = 4, L_DOME = 5, L_HOUSE = 6, L_FAR = 8, L_PIER = 10, L_POLE = 11, L_ADA = 13, L_BITT = 14, L_CASE = 15, L_SHEET = 16, L_CHAR = 17;
  function lavoroMap(x, y) {
    var tw, k, u, v;
    if (figure(x, y, 0.385, 0.985, 0.3)) { return L_ADA; }
    if (x > 0.5 && x < 0.565 && y > 0.885 && y < 0.97) { return L_CASE; }
    /* il foglio per terra: una metà è già nera */
    u = (x - FX) * A; v = y - FY - u * 0.12;
    if (Math.abs(u) < 0.05 && Math.abs(v) < 0.016) { return u < -0.012 + 0.012 * noise(y * 90, 4) ? L_CHAR : L_SHEET; }
    if (Math.abs(x - 0.163) < 0.0045 && y > 0.3 && y < pierTop(x) + 0.03) { return L_POLE; }
    if (y > 0.292 && y < 0.303 && x > 0.163 && x < 0.225 && Math.abs(y - (0.3 - (x - 0.163) * 0.1)) < 0.0045) { return L_POLE; }
    if (y > 0.292 && y < 0.312 && x > 0.196 && x < 0.236) { return L_POLE; }
    k = (x - 0.635) * A;
    if (y > 0.725 && y < 0.79 && Math.abs(k) < 0.017 + 0.004 * ss(0.74, 0.725, y)) { return L_BITT; }
    if (y > pierTop(x) && x < 0.7 + (y - 0.74) * 0.62) { return L_PIER; }
    if (y < YH) {
      tw = 0.0105 + 0.013 * ss(LY, ridge(LX), y);
      if (Math.abs(x - LX) < tw / A && y > LY + 0.018 && y < ridge(LX) + 0.004) { return L_TOWER; }
      if (Math.abs(x - LX) < 0.017 / A && y > LY - 0.02 && y <= LY + 0.018) { return L_LANT; }
      if (y > LY - 0.047 && y <= LY - 0.02 && Math.abs(x - LX) < (0.02 - (LY - 0.02 - y) * 0.7) / A) { return L_DOME; }
      if (x > 0.79 && x < 0.86 && y > ridge(0.825) - 0.04 && y < ridge(x) + 0.004) { return L_HOUSE; }
      if (x > 0.78 && x < 0.87 && y > ridge(0.825) - 0.04 - (0.045 - Math.abs(x - 0.825)) * 0.55 && y <= ridge(0.825) - 0.04) { return L_HOUSE; }
      if (x > 0.34 && y > ridge(x)) { return L_LAND; }
      if (x <= 0.4 && y > coast(x)) { return L_FAR; }
      return L_SKY;
    }
    if (x > 0.3 && y < YH + 0.018 + 0.03 * ss(0.4, 1, x) + 0.006 * noise(x * 30, 1)) { return L_LAND; }
    return L_SEA;
  }
  /* il piroscafo, di fianco, piccolo sull'orizzonte: 0 niente, 1 scafo, 2 oblò, 3 fumaiolo. px è la prua */
  function steamer(x, y, px) {
    var u = (x - px) / 0.26, h = YH + 0.004 - y;
    if (u < 0 || u > 1 || h < -0.004 || h > 0.13) { return 0; }
    if (h < 0.036 && u > 0.05 * (1 - h / 0.036) && u < 0.93 + 0.07 * h / 0.036) { return (h > 0.016 && h < 0.027 && u > 0.25 && u < 0.8 && ((u * 10) % 1) < 0.25) ? 2 : 1; }
    if (h < 0.062 && u > 0.32 && u < 0.72) { return 1; }
    if (h < 0.105 && Math.abs(u - 0.5) < 0.04) { return 3; }
    if (h < 0.12 && (Math.abs(u - 0.14) < 0.012 || Math.abs(u - 0.88) < 0.012)) { return 1; }
    return 0;
  }
  function finLavoro(F, t) {
    var K = F.memo("vle.lavoro", lavoroMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, x, y, k, r, g, b, v, dx, dy, d, a, e, w, z, xw, wave, spark, cloud, fire, wet, s, glit, f, sm, haze, i, j;
    var fl = 0.68 + 0.32 * noise(t * 4.2, 5) + 0.06 * Math.sin(t * 19), px = 0.07 + 0.13 * Math.exp(-t / 45), fx = px + 0.13, fy = YH - 0.1;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      dx = (x - FX) * A; dy = y - FY + 0.03; d = dx * dx + dy * dy;
      s = (k < L_PIER && y > YH - 0.13 && y < YH + 0.01 && x < 0.5) ? steamer(x, y, px) : 0;
      haze = 0.11 * Math.exp(-Math.abs(YH - y) * 13) * (0.7 + 0.6 * fbm(x * 4 + t * 0.03, y * 9));
      if (s) {
        if (s === 2) { v = 0.6 + 0.2 * noise(t * 2, x * 90); r = v; g = v * 0.66; b = v * 0.3; }
        else { v = s === 3 ? 0.03 + 0.05 * ss(0.01, -0.02, x - fx) : 0.02; r = v * 0.8; g = v * 0.9; b = v * 1.05; }
        r += haze * 0.35; g += haze * 0.4; b += haze * 0.45;
      } else if (k === L_SKY) {
        /* il cielo dell'alba: banchi scuri col ventre chiaro, e in basso a sinistra una riga livida, appena rosa */
        cloud = ss(0.32, 0.72, fbm(x * 2.4 + t * 0.012, y * 6 - t * 0.004));
        v = mix(0.045, 0.24, ss(0.0, YH, y)) * (1 - 0.55 * cloud) + 0.05 * cloud * ss(0.2, YH, y);
        r = v * 0.78; g = v * 0.94; b = v * 1.1;
        v = 0.2 * Math.exp(-(YH - y) * 13) * ss(0.75, 0.0, x) * (1 - 0.5 * cloud); r += v; g += v * 0.78; b += v * 0.66;
        /* il fumo del piroscafo: scuro contro il chiaro, piega a destra */
        dy = fy - y;
        if (dy > -0.01 && dy < 0.3) {
          dx = x - fx - 0.55 * dy - 0.5 * dy * dy; w = 0.012 + dy * 0.22;
          sm = Math.exp(-(dx * dx) / (w * w)) * (0.25 + 1.1 * fbm(x * 9 - t * 0.12, y * 12 + t * 0.2)) * ss(0.3, 0.1, dy) * ss(-0.01, 0.02, dy);
          sm = sat(sm * 0.8); r *= 1 - sm; g *= 1 - sm; b *= 1 - 0.95 * sm;
        }
      } else if (k === L_FAR) {
        v = 0.03; r = v * 0.8 + haze * 0.5; g = v * 0.95 + haze * 0.55; b = v * 1.15 + haze * 0.6;
        e = Math.floor(x * 70); if (h2(e, 3) > 0.86 && Math.abs(y - (YH - 0.014 - 0.012 * h2(e, 5))) < 0.5 / F.rows + 0.002) { v = 0.35; r += v; g += v * 0.62; b += v * 0.25; }
      } else if (k === L_LAND) {
        v = 0.014 + 0.014 * noise(x * 60, y * 90) + 0.03 * ss(0.03, 0.0, y - ridge(x)); r = v * 0.82 + haze * 0.4; g = v * 0.95 + haze * 0.45; b = v * 1.1 + haze * 0.5;
      } else if (k === L_TOWER) {
        /* spento: le fasce bianche prendono il cielo da sinistra */
        a = 0.5 + 0.5 * ((x - LX) * A / 0.02);
        v = (Math.floor((y - LY) / 0.036) % 2 ? 0.03 : 0.3) * (0.35 + 0.65 * (1 - a)); r = v * 0.85; g = v * 0.95; b = v * 1.05;
      } else if (k === L_LANT) {
        v = 0.03 + 0.1 * (Math.abs(((x - LX) * A / 0.017 * 2) % 1) < 0.12 ? 0 : 1) * ss(LY + 0.018, LY - 0.02, y); r = v * 0.8; g = v * 0.95; b = v * 1.1;
      } else if (k === L_DOME || k === L_HOUSE) {
        v = 0.03; r = v * 0.85; g = v * 0.95; b = v * 1.1;
      } else if (k === L_SEA) {
        z = 1 / (y - YH + 0.006); xw = (x - VPX) * z;
        wave = fbm(xw * 2.2 + t * 0.1, z * 1.3 + t * 0.45); spark = Math.pow(sat(noise(xw * 9 + t * 0.7, z * 5 - t * 1.4)), 4);
        /* il mare rende il cielo: più chiaro in fondo, e una strada pallida sotto la riga dell'alba */
        v = 0.035 + 0.11 * wave * wave + 0.13 * Math.exp(-(y - YH) * 9) + 0.1 * spark * ss(YH, YH + 0.25, y);
        r = v * 0.7; g = v * 0.9; b = v * 1.08;
        v = (0.1 + 0.5 * spark) * Math.exp(-Math.pow(x - 0.2, 2) / 0.05) * Math.exp(-(y - YH) * 5) * 0.4; r += v; g += v * 0.8; b += v * 0.7;
        /* lo scafo si specchia, e gli oblò colano */
        if (x > px && x < px + 0.26 && y < YH + 0.05) { e = Math.exp(-(y - YH) * 60); r *= 1 - 0.7 * e; g *= 1 - 0.7 * e; b *= 1 - 0.7 * e; v = 0.25 * e * (0.3 + 2 * spark) * (((x - px) / 0.26 * 10) % 1 < 0.3 ? 1 : 0.15); r += v; g += v * 0.6; b += v * 0.25; }
      } else if (k === L_PIER) {
        z = 1 / (y - YH + 0.02); xw = (x - VPX) * z;
        a = xw * 3.1; e = a - Math.floor(a);
        v = (0.55 + 0.45 * h2(Math.floor(a), 7)) * (0.5 + 0.5 * noise(xw * 40, z * 2.5));
        if (e < 0.07 || e > 0.95) { v *= 0.25; }
        if (((z * 0.42 + h2(Math.floor(a), 2)) % 1) < 0.03) { v *= 0.4; }
        wet = 0.35 + 0.65 * noise(xw * 6, z * 1.1);
        /* la luce del cielo sulle assi bagnate, e quella del fuoco che cade con la distanza */
        fire = fl / (1 + d * 55);
        r = v * (0.07 + 0.08 * wet + fire * 0.85); g = v * (0.085 + 0.1 * wet + fire * 0.5); b = v * (0.1 + 0.12 * wet + fire * 0.18);
        /* il bagnato specchia la fiamma: una striscia che viene verso di noi */
        dx = x - FX + 0.008 * (noise(z * 3, t * 0.5) - 0.5);
        if (y > FY) { w = 0.014 + (y - FY) * 0.1; glit = Math.exp(-(dx * dx) / (w * w)) * wet * 1.1 * fl * Math.exp(-(y - FY) * 7); r += glit; g += glit * 0.6; b += glit * 0.22; }
        /* l'ombra di Ada e quella della valigia scappano dal fuoco */
        if (x < 0.34 && y > 0.86 && Math.abs(y - 0.985 - (0.34 - x) * 0.25) < 0.07 + (0.34 - x) * 0.25) { r = mix(r, r * 0.3, sat(fire * 6)); g = mix(g, g * 0.4, sat(fire * 6)); }
      } else if (k === L_SHEET) {
        v = 0.45 + 1.4 * fl * Math.exp(-Math.pow(x - FX + 0.01, 2) / 0.0004); r = v; g = v * 0.78; b = v * 0.5;
      } else if (k === L_CHAR) {
        /* la parte già bruciata: nera, con l'orlo di brace */
        v = K[n + 1] === L_SHEET ? 1.6 * (0.6 + 0.4 * noise(t * 5, y * 80)) : 0.01 + 0.25 * Math.pow(noise(x * 130, y * 90 + t * 0.7), 5); r = v; g = v * 0.3; b = v * 0.08;
      } else if (k === L_POLE) {
        v = 0.02; r = v * 0.8; g = v * 0.9; b = v * 1.05; if (K[n - 1] !== k) { v = 0.07; r += v * 0.8; g += v * 0.95; b += v * 1.1; }
      } else {
        /* Ada, la valigia, la bitta: contro il chiaro. Il filo d'ambra dalla parte del fuoco, il livido dall'altra */
        fire = fl / (1 + d * 30); v = 0.01; r = v; g = v * 1.05; b = v * 1.2;
        if (K[n + 1] !== k) { v = (k === L_ADA ? 1.5 : 1.1) * fire * (k === L_ADA ? ss(0.62, 0.9, y) * 0.8 + 0.2 : 1); r += v; g += v * 0.62; b += v * 0.3; }
        if (k === L_BITT && K[n + F.cols] !== k) { v = 0.4 * fire; r += v; g += v * 0.6; b += v * 0.3; }
        if (K[n - 1] !== k) { v = 0.07; r += v * 0.75; g += v * 0.92; b += v * 1.1; }
      }
      /* le fiamme sul foglio: cinque lingue */
      if (y < FY + 0.02 && y > FY - 0.13 && x > FX - 0.07 && x < FX + 0.08) {
        f = 0;
        for (i = 0; i < 5; i++) { f += flame(x, y, FX - 0.012 + i * 0.012, FY + 0.006 + i * 0.0012, 0.0085, 0.05 + 0.07 * noise(t * 3.1 + i * 1.7, i + 2), t, i * 3 + 1); }
        if (f > 0.02) { v = sat(f) * 4.5; r = r * (1 - sat(f)) + v; g = g * (1 - sat(f)) + v * (0.42 + 0.4 * sat(f)); b = b * (1 - sat(f)) + v * (0.08 + 0.4 * f * f * 0.5); }
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* nell'aria: l'alone del fuoco, il fumo che sale e prende l'alba, la foschia sull'acqua */
      v = fl * 0.0011 / (d + 0.0016) * (k === L_ADA ? 0.2 : 1); F.AR[n] += v; F.AG[n] += v * 0.6; F.AB[n] += v * 0.26;
      dy = FY - 0.08 - y;
      if (dy > 0) {
        dx = x - FX - 0.16 * dy - 0.035 * Math.sin(y * 9 + t * 0.8) * dy * 3; w = 0.012 + dy * 0.14;
        sm = Math.exp(-(dx * dx) / (w * w)) * fbm(x * 9 + t * 0.1, y * 8 + t * 0.75) * ss(0, 0.06, dy) * ss(0.8, 0.3, dy) * 0.3;
        F.AR[n] += sm * (0.5 + 1.2 * fl * Math.exp(-dy * 12)); F.AG[n] += sm * (0.56 + 0.6 * fl * Math.exp(-dy * 12)); F.AB[n] += sm * 0.62;
      }
      if (k < L_PIER && !s) { F.AR[n] += haze * 0.3; F.AG[n] += haze * 0.35; F.AB[n] += haze * 0.4; }
    }
    /* le faville: tre punti che salgono e si spengono */
    for (i = 0; i < 4; i++) {
      a = (t * 0.33 + i * 0.27) % 1; x = FX + 0.03 * Math.sin(t * 1.3 + i * 2.1) + 0.05 * a; y = FY - 0.06 - a * 0.3;
      j = Math.floor(y * F.rows) * F.cols + Math.floor(x * F.cols);
      if (j >= 0 && j < F.n) { v = 2.2 * (1 - a) * (1 - a) * ss(0, 0.08, a); F.AR[j] += v; F.AG[j] += v * 0.5; F.AB[j] += v * 0.12; }
    }
  }

  /* ==================================================================
     IL PASSAPORTO: il ponte del piroscafo, di giorno, grigio. La costa
     col faro si allontana nella foschia; il fumo resta indietro; in
     primo piano il passaporto aperto, col timbro rosso.
     ================================================================== */
  var P_SKY = 0, P_SEA = 1, P_RAIL = 2, P_POST = 3, P_DECK = 4, P_WOOD = 5, P_EDGE = 6, P_COVER = 7, P_PAGE = 8, P_PHOTO = 9, P_HEAD = 10, P_INK = 11, P_STAMP = 12, P_STAFF = 13;
  var PYH = 0.36, PVX = 0.4, PPX = 0.6, PPY = 0.865, PPC = Math.cos(0.07), PPS = Math.sin(0.07);
  function passMap(x, y) {
    var dx = (x - PPX) * A, dy = y - PPY, u = dx * PPC + dy * PPS, v = -dx * PPS + dy * PPC, au = Math.abs(u), ln, e, k, top = 0.735 + 0.02 * x;
    if (au < 0.222 && Math.abs(v) < 0.108) {
      if (au > 0.212 || Math.abs(v) > 0.098) { return P_COVER; }
      if (u < 0) {
        if (u > -0.185 && u < -0.115 && v > -0.06 && v < 0.035) { e = (u + 0.15); return (e * e / 0.0004 + (v + 0.025) * (v + 0.025) / 0.0005 < 1 || (v > 0.005 && Math.abs(e) < 0.026)) ? P_HEAD : P_PHOTO; }
        ln = Math.floor((v + 0.07) / 0.027);
        if (u > -0.095 && u < -0.095 + 0.075 * (0.5 + 0.5 * h2(ln, 3)) && ln >= 0 && ln < 5 && Math.abs(v + 0.07 - ln * 0.027 - 0.013) < 0.0055) { return P_INK; }
        if (v > 0.055 && v < 0.066 && u > -0.185 && u < -0.03 && noise(u * 80, 4) > 0.3) { return P_INK; }
      } else {
        /* il timbro: un ovale, una fascia in mezzo, l'inchiostro che ha preso male */
        e = Math.sqrt((u - 0.108) * (u - 0.108) / 0.0055 + (v - 0.012) * (v - 0.012) / 0.0036);
        if ((Math.abs(e - 0.93) < 0.13 || (Math.abs(v - 0.012) < 0.0075 && Math.abs(u - 0.108) < 0.045) || (Math.abs(v + 0.016) < 0.005 && Math.abs(u - 0.108) < 0.03)) && noise(u * 110, v * 110) > 0.2) { return P_STAMP; }
        if (v < -0.062 && v > -0.073 && u > 0.03 && u < 0.14 && noise(u * 80, 9) > 0.35) { return P_INK; }
      }
      return P_PAGE;
    }
    if (y > top) { return y < top + 0.016 ? P_EDGE : P_WOOD; }
    /* il ponte di sotto, e la ringhiera di poppa */
    if (Math.abs(x - 0.9) < 0.0045 && y > 0.3 && y < 0.64) { return P_STAFF; }
    if (y > 0.495 && y < 0.64) {
      if (Math.abs(y - 0.5) < 0.0062 || Math.abs(y - 0.545) < 0.004 || Math.abs(y - 0.59) < 0.004) { return P_RAIL; }
      k = (x + 0.04) * 8.2; if (k - Math.floor(k) < 0.045) { return P_POST; }
    }
    if (y > 0.628) { return P_DECK; }
    return y < PYH ? P_SKY : P_SEA;
  }
  function finPassaporto(F, t) {
    var K = F.memo("vle.pass", passMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, x, y, k, r, g, b, v, dx, dy, a, e, u, w, z, xw, wave, spark, cloud, sm, cy, foam, haze, cv, h, lift;
    var sc = 0.62 + 0.38 * Math.exp(-t / 50), cx = 0.3, tx = cx + 0.07 * sc, blink = Math.pow(sat(Math.sin(t * 1.25)), 10);
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      if (k === P_SKY) {
        /* cielo coperto, a banchi; un chiaro caldo dove il sole non riesce a uscire */
        cloud = fbm(x * 2.6 + t * 0.016, y * 6.5 - t * 0.004);
        v = mix(0.09, 0.2, ss(0.0, PYH, y)) * (0.55 + 0.9 * cloud);
        r = v * 0.9; g = v * 0.97; b = v * 1.06;
        dx = (x - 0.1) * A; dy = y - 0.13; a = 0.12 * Math.exp(-(dx * dx + dy * dy * 3) * 16) * (0.5 + cloud); r += a; g += a * 0.86; b += a * 0.62;
        /* la costa: il promontorio e il faro, quasi del colore del cielo */
        u = (x - cx) / sc; h = PYH - y;
        cv = (0.055 * ss(-0.2, -0.02, u) * ss(0.3, 0.1, u) + 0.012 * ss(-0.34, -0.2, u) * ss(0.3, 0.1, u) + 0.006 * noise(u * 30, 2)) * sc;
        if ((u > -0.34 && u < 0.3 && h < cv) || (Math.abs(x - tx) < 0.008 && h < 0.13 * sc && h > 0)) {
          haze = 0.2 + 0.35 * (1 - sc) / 0.38; a = mix(0.02, v, haze); r = a * 0.88; g = a * 0.98; b = a * 1.1;
          if (Math.abs(x - tx) < 0.008 && h > 0.112 * sc) { a = 0.25 + 1.6 * blink; r += a; g += a * 0.84; b += a * 0.55; }
        }
        /* il fumo del fumaiolo: scuro, largo sopra di noi, stretto verso l'orizzonte */
        if (x > 0.36) {
          cy = 0.33 - (x - 0.4) * 0.5 + 0.02 * Math.sin(x * 9 - t * 0.5); w = 0.012 + (x - 0.4) * 0.19; dy = y - cy;
          sm = Math.exp(-(dy * dy) / (w * w)) * (0.2 + 1.15 * fbm(x * 6 + t * 0.55, y * 9 - t * 0.12)) * ss(0.38, 0.55, x);
          sm = sat(sm * 1.4); r *= 1 - 0.9 * sm; g *= 1 - 0.9 * sm; b *= 1 - 0.87 * sm;
        }
      } else if (k === P_SEA) {
        /* il mare che scorre via verso l'orizzonte, con la scia */
        z = 1 / (y - PYH + 0.012); xw = (x - PVX) * z;
        wave = fbm(xw * 2 + 3, z * 1.2 - t * 1.1); spark = Math.pow(sat(noise(xw * 8, z * 4 - t * 3.2)), 3);
        v = 0.04 + 0.09 * wave * wave + 0.12 * Math.exp(-(y - PYH) * 14) + 0.06 * spark * ss(PYH, PYH + 0.2, y);
        a = Math.abs(xw); foam = (Math.exp(-Math.pow(a - 0.55 - 0.02 * z, 2) / 0.02) * 0.8 + Math.exp(-(xw * xw) / 0.08) * 0.6) * (0.25 + 1.2 * noise(xw * 6, z * 2.2 - t * 2.4)) * ss(PYH, PYH + 0.07, y);
        v += 0.4 * foam * foam;
        r = v * 0.8; g = v * 0.95; b = v * 1.05;
        a = 0.1 * Math.exp(-Math.pow(x - 0.1, 2) / 0.02) * Math.exp(-(y - PYH) * 8) * (0.5 + 1.5 * spark); r += a; g += a * 0.86; b += a * 0.62;
      } else if (k === P_RAIL || k === P_POST || k === P_STAFF) {
        /* ferro bagnato, contro il mare: scuro, col filo di cielo sopra */
        v = 0.02 + (K[n - F.cols] !== k && k === P_RAIL ? 0.16 : 0) + (k !== P_RAIL && K[n - 1] !== k ? 0.07 : 0); r = v * 0.85; g = v * 0.95; b = v * 1.08;
      } else if (k === P_DECK) {
        /* il ponte di sotto: tavole che vanno a poppa, lucide di spruzzi */
        z = 1 / (y - 0.52); xw = (x - PVX) * z; a = xw * 5; e = a - Math.floor(a);
        v = (0.06 + 0.08 * noise(xw * 30, z * 2)) * (e < 0.1 ? 0.4 : 1) * ss(0.74, 0.63, y) + 0.05 * ss(0.66, 0.63, y) * noise(x * 30, t * 0.3);
        r = v * 0.85; g = v * 0.95; b = v * 1.05;
      } else if (k === P_EDGE) {
        v = 0.24 * (0.6 + 0.4 * noise(x * 50, 3)); r = v * 0.95; g = v; b = v * 1.05;
      } else if (k === P_WOOD) {
        /* il parapetto: legno verniciato, venato per il lungo, con le gocce; e l'ombra morbida del libretto */
        a = 0.45 + 0.55 * noise(x * 7, y * 170); e = Math.pow(noise(x * 90, y * 75), 16);
        dx = (x - PPX - 0.012) * A; dy = y - PPY - 0.02; u = dx * PPC + dy * PPS; w = -dx * PPS + dy * PPC;
        w = 1 - 0.7 * ss(0.26, 0.2, Math.abs(u)) * ss(0.135, 0.1, Math.abs(w));
        v = (0.13 * a + 0.5 * e) * w; r = v * 1.05; g = v * 0.8; b = v * 0.58;
        v = 0.035 * a * w * noise(x * 3 + t * 0.05, y * 4); r += v * 0.85; g += v * 0.95; b += v * 1.1;       /* il cielo nella vernice */
      } else if (k === P_COVER) {
        v = 0.035; r = v * 1.2; g = v * 0.6; b = v * 0.5;
      } else {
        /* le pagine: carta chiara, più scura verso la piega; quella di destra si alza col vento */
        dx = (x - PPX) * A; dy = y - PPY; u = dx * PPC + dy * PPS; w = -dx * PPS + dy * PPC;
        lift = u > 0 ? 0.88 + 0.12 * Math.sin(t * 1.9 + u * 22) * ss(0.02, 0.2, u) + 0.06 * noise(t * 3, 4) * ss(0.1, 0.2, u) : 1;
        v = 0.5 * (0.55 + 0.45 * ss(0.0, 0.07, Math.abs(u))) * (0.92 + 0.08 * noise(x * 60, y * 60)) * lift;
        r = v * 0.98; g = v * 0.96; b = v * 0.86;
        if (k === P_INK) { r *= 0.3; g *= 0.32; b *= 0.4; }
        else if (k === P_PHOTO) { v = 0.08 + 0.05 * noise(x * 50, y * 50); r = v; g = v * 0.95; b = v * 0.9; }
        else if (k === P_HEAD) { v = 0.3; r = v; g = v * 0.92; b = v * 0.82; }
        else if (k === P_STAMP) { v = 0.62 * lift; r = v; g = v * 0.1; b = v * 0.08; }                  /* l'unico rosso */
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* la foschia: mangia l'orizzonte, e si muove */
      if (k <= P_SEA) { v = 0.03 * Math.exp(-Math.abs(y - PYH) * 16) * (0.5 + fbm(x * 3 + t * 0.05, y * 8 + 5)); F.AR[n] += v * 0.9; F.AG[n] += v * 0.97; F.AB[n] += v * 1.05; }
    }
  }

  /* ==================================================================
     MARE VUOTO: di notte. A sinistra la locanda, la porta accesa e
     Nives in controluce; la luce esce sul selciato bagnato. A destra il
     mare, e una lanterna di barca che se ne va.
     ================================================================== */
  var M_SKY = 0, M_SEA = 1, M_WALL = 2, M_DOOR = 3, M_NIVES = 4, M_SIGN = 5, M_WIN = 6, M_JAMB = 7, M_GROUND = 8, M_BOLL = 9, M_STEP = 10, M_EAVE = 11;
  var MYH = 0.43, DX0 = 0.095, DX1 = 0.245, DY0 = 0.42, DY1 = 0.745, GY = 0.76, NX = 0.172;
  function nives(x, y) {
    var dx = (x - NX) * A, ax = Math.abs(dx), dy = y - 0.492;
    if (y > DY1 + 0.012 || y < 0.46) { return false; }
    if (dx * dx / 0.00042 + dy * dy / 0.00075 < 1) { return true; }                                   /* la testa */
    if (y < 0.482 && y > 0.462 && Math.abs(dx + 0.006) < 0.017) { return true; }                       /* i capelli raccolti */
    if (y > 0.512 && y < 0.535) { return ax < 0.012 + (y - 0.512) * 1.3; }
    if (y >= 0.535 && y < 0.63) { return ax < 0.043 - 0.01 * ss(0.56, 0.63, y); }                      /* le spalle, la vita */
    if (y >= 0.63) { return ax < 0.033 + 0.03 * ss(0.63, 0.75, y); }                                    /* la gonna */
    return false;
  }
  function quayX(y) { return 0.56 + (y - GY) * 0.75; }
  function mareMap(x, y) {
    var dx, d;
    if (x < 0.36) {
      if (y < GY - 0.012 || x < 0.3) {
        if (y < GY) {
          if (x > DX0 && x < DX1 && y > DY0 && y < DY1) {
            if (nives(x, y)) { return M_NIVES; }
            if (sd(x * A, y, (NX + 0.04) * A, 0.56, (DX1 - 0.004) * A, 0.535) < 0.0075) { return M_NIVES; }   /* il braccio verso lo stipite */
            return M_DOOR;
          }
          if (x > DX0 - 0.016 && x < DX1 + 0.016 && y > DY0 - 0.02 && y < DY1) { return M_JAMB; }
          if (x > 0.07 && x < 0.27 && y > 0.325 && y < 0.375) { return M_SIGN; }
          if (x > 0.05 && x < 0.13 && y > 0.12 && y < 0.24) { return M_WIN; }
          if (x > 0.2 && x < 0.28 && y > 0.12 && y < 0.24) { return M_WIN; }
          if (y < 0.05 + 0.03 * (0.36 - x)) { return M_EAVE; }
          if (y < DY1 + 0.02 && x < 0.34) { return y > DY1 && x > DX0 - 0.03 && x < DX1 + 0.03 ? M_STEP : M_WALL; }
          if (x < 0.34) { return M_WALL; }
        }
      }
    }
    if (y > GY - 0.012 && x < 0.34) { return y < GY && !(x > DX0 - 0.03 && x < DX1 + 0.03) ? M_WALL : (y < GY ? M_STEP : M_GROUND); }
    if (y > GY && x < quayX(y)) { return M_GROUND; }
    dx = (x - 0.5) * A;
    if (y > 0.7 && y < 0.775 && Math.abs(dx) < 0.016 + 0.005 * ss(0.72, 0.7, y)) { return M_BOLL; }
    d = y - GY; if (d > -0.004 && x < quayX(y) + 0.0) { return M_GROUND; }
    return y < MYH ? M_SKY : M_SEA;
  }
  function finMare(F, t) {
    var K = F.memo("vle.mare", mareMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, x, y, k, r, g, b, v, dx, dy, d, a, e, w, z, xw, wave, spark, cloud, door, wet, glit, lv, fan, sh;
    var fl = 0.88 + 0.12 * noise(t * 2.2, 6), kk = (t % 44) / 44, fade = ss(0, 0.08, kk) * ss(1, 0.86, kk), s = 1 - 0.75 * kk;
    var bx = 0.6 + 0.3 * kk, by = MYH + 0.012 + 0.1 * s * s + 0.004 * Math.sin(t * 1.1) * s, lp = fade * (0.4 + 0.5 * s) * (0.85 + 0.15 * noise(t * 3, 2)), dcx = (DX0 + DX1) / 2;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      /* la luce della porta su ciò che le sta intorno */
      dx = (x - dcx) * A; dy = y - 0.62; d = dx * dx + dy * dy; door = fl / (1 + d * 26);
      dx = (x - bx) * A; dy = y - by; lv = lp * 0.00006 * (0.3 + s) / (dx * dx + dy * dy + 0.00004);
      if (k === M_SKY) {
        cloud = ss(0.45, 0.85, fbm(x * 2.2 + t * 0.008, y * 5));
        v = mix(0.006, 0.02, y / MYH) + cloud * 0.016 + 0.026 * Math.exp(-(MYH - y) * 26); r = v * 0.55; g = v * 0.75; b = v * 1.1;
        v = star(F, n, t) * (1 - cloud) * 0.9 * ss(MYH, MYH - 0.08, y); r += v * 0.85; g += v * 0.92; b += v;
      } else if (k === M_SEA) {
        z = 1 / (y - MYH + 0.008); xw = (x - 0.66) * z;
        wave = fbm(xw * 2 + t * 0.1, z * 1.2 + t * 0.4); spark = Math.pow(sat(noise(xw * 8 + t * 0.7, z * 4.5 - t * 1.4)), 4);
        v = 0.014 + 0.085 * wave * wave * ss(MYH, MYH + 0.2, y) + 0.035 * spark + 0.03 * Math.exp(-(y - MYH) * 30);
        r = v * 0.45; g = v * 0.72; b = v * 1.1;
        /* il riflesso della lanterna: una colonna rotta sotto la barca */
        if (y > by) { dx = x - bx + 0.008 * (wave - 0.5); w = 0.005 + (y - by) * 0.07; glit = lp * Math.exp(-(dx * dx) / (w * w)) * (0.2 + 2.6 * spark) * Math.exp(-(y - by) * (13 + 16 * (1 - s))) * 0.9; r += glit; g += glit * 0.68; b += glit * 0.3; }
        /* lo scafo: un'ombra corta sotto la luce */
        dx = (x - bx) * A; dy = y - by - 0.012 * s; if (Math.abs(dx) < 0.03 * s && dy > 0 && dy < 0.012 * s + 0.004) { r *= 0.2; g *= 0.2; b *= 0.2; }
        /* la porta arriva fin qui, appena, sull'acqua sotto la banchina */
        v = 0.05 * door * (0.3 + 2 * spark) * ss(GY - 0.1, 1, y); r += v; g += v * 0.62; b += v * 0.26;
      } else if (k === M_WALL || k === M_EAVE) {
        /* l'intonaco: quasi nero, con la luce che gli striscia addosso intorno alla porta */
        a = 0.5 + 0.5 * noise(x * 34, y * 26) * (0.6 + 0.4 * noise(x * 6, y * 9)); e = Math.max(DX0 - x, x - DX1, 0) * A; w = Math.max(DY0 - y, y - DY1, 0);
        v = a * (0.012 + 0.24 * fl * Math.exp(-(e + w) * 20) * (y > DY0 ? 1 : 0.6));
        if (k === M_EAVE) { v = 0.004; }
        r = v; g = v * 0.66; b = v * 0.36; v = a * 0.012 * ss(0.1, 0.36, x); r += v * 0.6; g += v * 0.8; b += v * 1.15;      /* il freddo del mare sullo spigolo */
        if (x > 0.325) { v = 0.03; r += v * 0.6; g += v * 0.8; b += v * 1.15; }
      } else if (k === M_WIN) {
        v = 0.006 + 0.014 * noise(x * 20, y * 30 + t * 0.03); if (Math.abs(((x - 0.05) % 0.15) - 0.04) < 0.004 || Math.abs(y - 0.18) < 0.005) { v = 0.02; }
        r = v * 0.6; g = v * 0.8; b = v * 1.15;
      } else if (k === M_SIGN) {
        /* l'insegna: una tavola chiara con le lettere scrostate (righe, non lettere), accesa da sotto */
        a = (y > 0.338 && y < 0.362 && ((x * 52) % 1) < 0.62 && h2(Math.floor(x * 52), 7) > 0.2) ? 0.25 : 1;
        v = a * (0.03 + 0.26 * fl * ss(0.32, 0.38, y)) * (0.7 + 0.3 * noise(x * 60, y * 40)); r = v; g = v * 0.72; b = v * 0.42;
      } else if (k === M_JAMB) {
        v = 0.02 + 0.5 * fl * ((K[n + 1] === M_DOOR || K[n - 1] === M_DOOR || K[n + F.cols] === M_DOOR) ? 1 : 0.12); r = v; g = v * 0.66; b = v * 0.32;
      } else if (k === M_DOOR) {
        /* dentro: la sala accesa. Più chiara in alto dove c'è la lampada, una parete, il banco in fondo */
        dx = (x - 0.2) * A; dy = y - 0.47; v = fl * (0.7 + 1.5 / (1 + (dx * dx + dy * dy) * 160));
        if (y > 0.6 && y < 0.66 && x < NX - 0.02) { v *= 0.45; }                                       /* il banco */
        if (y > 0.5 && y < 0.585 && x < 0.125) { v *= 0.6 + 0.3 * (((y * 88) | 0) % 2); }              /* le bottiglie dietro */
        v *= 0.85 + 0.15 * noise(x * 40, y * 30);
        r = v; g = v * 0.66; b = v * 0.3;
      } else if (k === M_NIVES) {
        v = 0.005; r = v; g = v * 0.8; b = v * 0.7;                                                     /* controluce: nera */
      } else if (k === M_STEP) {
        v = 0.05 + 0.9 * fl * Math.exp(-Math.pow(x - dcx, 2) / 0.006) * (Math.abs(x - NX - 0.004) < 0.03 ? 0.25 : 1); r = v; g = v * 0.66; b = v * 0.32;
      } else if (k === M_GROUND) {
        /* il selciato bagnato: i sassi in fuga, e il ventaglio di luce che esce dalla porta con l'ombra di lei in mezzo */
        z = 1 / (y - GY + 0.05); xw = (x - dcx) * z;
        a = xw * 2.6; e = z * 0.9; w = Math.abs((a - Math.floor(a)) - 0.5) * 2; d = Math.abs((e - Math.floor(e)) - 0.5) * 2;
        v = (0.55 + 0.45 * h2(Math.floor(a), Math.floor(e))) * (1 - 0.6 * ss(0.72, 1, Math.max(w, d)));
        wet = 0.3 + 0.7 * noise(xw * 3.3, z * 0.8);
        dy = y - GY; fan = Math.exp(-Math.pow((x - dcx) / (0.075 + dy * 0.62), 2) * 1.6) * fl / (1 + dy * 4.5);
        sh = 1 - 0.85 * Math.exp(-Math.pow((x - NX - dy * 0.1) / (0.028 + dy * 0.16), 2)) * ss(0.3, 0.0, dy);
        r = v * (0.008 + fan * sh * 0.75); g = v * (0.011 + fan * sh * 0.47); b = v * (0.018 + fan * sh * 0.2);
        /* il bagnato specchia la porta: due strisce ai lati dell'ombra */
        glit = fan * sh * wet * 0.9 * Math.exp(-dy * 3.5) * (0.4 + 0.6 * noise(xw * 14, z * 3 + t * 0.2)); r += glit; g += glit * 0.7; b += glit * 0.36;
        v = wet * 0.02 * ss(0.2, 0.7, x); r += v * 0.5; g += v * 0.75; b += v * 1.1;
        if (x > quayX(y) - 0.012) { v = 0.04 + 0.2 * fan; r += v * 0.8; g += v * 0.8; b += v * 0.8; }   /* il ciglio della banchina */
      } else if (k === M_BOLL) {
        v = 0.006 + (K[n - 1] !== k ? 0.5 * door : 0); r = v; g = v * 0.66; b = v * 0.36;
      }
      /* la lanterna stessa: un punto */
      if (lv > 0.5 && k <= M_SEA) { v = Math.min(lv, 5); r += v; g += v * 0.74; b += v * 0.36; }
      R[n] = r; G[n] = g; B[n] = b;
      /* nell'aria: il chiarore che esce dalla porta, e l'alone piccolo della lanterna */
      dx = (x - dcx) * A; dy = y - 0.6; v = fl * 0.0035 / (dx * dx + dy * dy * 0.5 + 0.012) * (k === M_NIVES ? 0.15 : 1) * (x > DX0 - 0.02 ? 1 : 0.5);
      v += lv * 0.5 * (k <= M_SEA ? 1 : 0);
      F.AR[n] += v; F.AG[n] += v * 0.68; F.AB[n] += v * 0.34;
    }
  }

  /* ==================================================================
     NESSUNA DECISIONE: le cinque e quaranta. Luce livida, foschia. La
     barca ferma al largo, la motovedetta che arriva e la inquadra col
     riflettore; davanti, la cala vuota.
     ================================================================== */
  var T_SKY = 0, T_SEA = 1, T_HULL = 2, T_PEOPLE = 3, T_BEACH = 4, T_ROCK = 5;
  var TYH = 0.4, TBX = 0.215, TBY = 0.525;
  function shore(x) { return 0.765 - 0.03 * Math.sin(x * 4.2 + 0.4) + 0.2 * ss(0.5, 1.05, x) * ss(0.5, 1.05, x) + 0.006 * noise(x * 22, 5); }
  function attesaMap(x, y) {
    var u = (x - TBX) / 0.085, h = TBY - y, i, dx, c;
    if (y > shore(x)) { return T_BEACH; }
    if (Math.abs(u) < 1) {
      if (h > -0.024 && h <= 0.004 && Math.abs(u) < 1 - (0.004 - h) * 9 * (u < 0 ? 1 : 0.6)) { return T_HULL; }
      /* sei persone strette, sedute: teste e spalle */
      for (i = 0; i < 6; i++) {
        c = TBX - 0.056 + i * 0.0225; dx = (x - c) * A;
        if (dx * dx + (h - 0.028 - 0.006 * h2(i, 2)) * (h - 0.028 - 0.006 * h2(i, 2)) * 0.8 < 0.00005) { return T_PEOPLE; }
        if (h > 0 && h < 0.024 + 0.006 * h2(i, 2) && Math.abs(dx) < 0.0085) { return T_PEOPLE; }
      }
    }
    return y < TYH ? T_SKY : T_SEA;
  }
  /* la motovedetta, prua a sinistra: 0 niente, 1 scafo, 2 cabina, 3 finestrini, 4 albero, 5 fanale rosso, 6 la fascia chiara */
  function patrol(x, y, mx, my) {
    var u = (x - mx) / 0.33, h = my - y, dx;
    if (u < -0.02 || u > 1.1 || h < -0.01 || h > 0.2) { return 0; }
    dx = (x - mx - 0.03) * A; if (dx * dx + (h - 0.05) * (h - 0.05) < 0.00007) { return 5; }
    if (h < 0.062 + 0.02 * ss(0.3, 0, u) && h > 0 && u > (0.062 - h) * 2.2 * 0 + ss(0.07, 0, h) * 0.07 && u > 0) { return (h > 0.03 && h < 0.04 && u > 0.1) ? 6 : 1; }
    if (u > 0.36 && u < 0.72 && h >= 0.062 && h < 0.118) { return (h > 0.085 && h < 0.105 && ((u - 0.36) * 9.5) % 1 > 0.25 && u < 0.69) ? 3 : 2; }
    if (Math.abs(u - 0.56) < 0.012 && h >= 0.118 && h < 0.195) { return 4; }
    if (Math.abs(h - 0.165) < 0.004 && Math.abs(u - 0.56) < 0.07) { return 4; }
    return 0;
  }
  function finAttesa(F, t) {
    var K = F.memo("vle.attesa", attesaMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, x, y, k, r, g, b, v, dx, dy, d, a, e, w, z, xw, wave, spark, fog, p, along, across, beam, pool, sy, edge;
    var mx = 0.56 + 0.16 * Math.exp(-t / 28), my = 0.6 + 0.005 * Math.sin(t * 0.9), on = 0.85 + 0.15 * noise(t * 3, 8);
    var sx = mx + 0.33 * 0.44, sy0 = my - 0.128, tx = TBX + 0.012 * Math.sin(t * 0.37), ty = TBY - 0.012 + 0.006 * Math.sin(t * 0.53);
    var ux = (tx - sx) * A, uy = ty - sy0, ul = Math.sqrt(ux * ux + uy * uy); ux /= ul; uy /= ul;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      fog = 0.45 + 1.1 * fbm(x * 4 - t * 0.04, y * 7 + t * 0.02);
      /* il fascio: stretto alla lampada, largo sulla barca */
      dx = (x - sx) * A; dy = y - sy0; along = dx * ux + dy * uy; across = dx * uy - dy * ux; beam = 0;
      if (along > 0) { w = 0.006 + along * 0.05; beam = on * Math.exp(-(across * across) / (w * w)) / (1 + along * 2.4) * ss(ul * 2.3, ul * 0.9, along); }
      dx = (x - tx) * A; dy = (y - ty) * 1.6; pool = on * Math.exp(-(dx * dx + dy * dy) / 0.007);
      p = (y > my - 0.2 && y < my + 0.012 && x > mx - 0.01) ? patrol(x, y, mx, my) : 0;
      if (p && k !== T_BEACH && k !== T_ROCK) {
        if (p === 5) { v = 2.2; r = v; g = v * 0.16; b = v * 0.1; }
        else if (p === 3) { v = 0.75 * (0.85 + 0.15 * noise(t * 2, x * 40)); r = v; g = v * 0.64; b = v * 0.28; }
        else if (p === 6) { v = 0.16; r = v * 0.85; g = v * 0.95; b = v * 1.05; }
        else { v = (p === 1 ? 0.07 : 0.11) * (0.8 + 0.2 * noise(x * 60, y * 20)) + 0.02 * ss(my, my - 0.2, y) + (patrol(x, y - 0.012, mx, my) ? 0 : 0.07); r = v * 0.8; g = v * 0.93; b = v * 1.08; }
      } else if (k === T_SKY) {
        /* il cielo prima dell'alba: grigio di piombo, più chiaro in basso, a banchi */
        e = fbm(x * 2.3 + t * 0.01, y * 6.2 - t * 0.003);
        v = mix(0.045, 0.15, ss(0.0, TYH, y)) * (0.55 + 0.9 * e); r = v * 0.74; g = v * 0.93; b = v * 1.08;
        v = 0.07 * Math.exp(-(TYH - y) * 12) * ss(1, 0.2, x); r += v; g += v * 0.9; b += v * 0.8;
      } else if (k === T_SEA) {
        z = 1 / (y - TYH + 0.01); xw = (x - 0.45) * z;
        wave = fbm(xw * 1.8 + t * 0.07, z * 1.1 + t * 0.3); spark = Math.pow(sat(noise(xw * 7 + t * 0.5, z * 4 - t * 1.1)), 4);
        v = 0.03 + 0.085 * wave * wave + 0.07 * Math.exp(-(y - TYH) * 11) + 0.05 * spark; r = v * 0.7; g = v * 0.92; b = v * 1.06;
        /* il riflettore sull'acqua intorno alla barca, e il rosso del fanale che cola */
        v = pool * (0.12 + 1.5 * spark + 0.4 * wave); r += v; g += v * 0.9; b += v * 0.7;
        if (y > TBY && y < TBY + 0.035 && Math.abs(x - TBX) < 0.08) { e = 1 - 0.6 * Math.exp(-(y - TBY) * 70); r *= e; g *= e; b *= e; }
        dx = x - mx - 0.03 + 0.006 * (wave - 0.5); if (y > my) { v = 0.5 * Math.exp(-(dx * dx) / 0.0001) * Math.exp(-(y - my) * 22) * (0.3 + 2.5 * spark); r += v; g += v * 0.16; b += v * 0.1; }
        /* sotto la motovedetta: l'ombra dello scafo, i finestrini che colano, e i baffi di prua */
        if (y > my && x > mx && x < mx + 0.36) { e = Math.exp(-(y - my) * 40); r *= 1 - 0.6 * e; g *= 1 - 0.6 * e; b *= 1 - 0.6 * e; if (x > mx + 0.12 && x < mx + 0.235) { v = 0.25 * Math.exp(-(y - my) * 18) * (0.2 + 2.5 * spark); r += v; g += v * 0.64; b += v * 0.28; } }
        dx = mx - x; if (dx > -0.02 && dx < 0.09) { v = 0.3 * Math.exp(-Math.pow(y - my - 0.002 - dx * 0.12, 2) / 0.00012) * ss(0.09, 0.0, dx) * noise(x * 60 + t * 3, y * 30); r += v * 0.85; g += v * 0.95; b += v; }
        /* la risacca alla cala: un orlo chiaro che va e viene */
        edge = shore(x) - y; v = 0.16 * Math.exp(-Math.pow(edge - 0.008 - 0.008 * Math.sin(t * 0.8 + x * 5), 2) / 0.00009) * (0.3 + noise(x * 50, t * 0.5)); r += v * 0.85; g += v * 0.95; b += v;
      } else if (k === T_HULL || k === T_PEOPLE) {
        /* la barca nel fascio: nera, ma il fianco e le facce verso la luce sono bianchi */
        a = (K[n + 1] !== k && K[n + 1] !== T_HULL && K[n + 1] !== T_PEOPLE) ? 1 : (k === T_PEOPLE ? 0.3 : 0.12 + 0.2 * ss(TBX - 0.08, TBX + 0.08, x));
        if (k === T_PEOPLE && K[n - F.cols] !== k) { a = Math.max(a, 0.6); }
        v = 0.012 + a * 1.5 * pool; r = v; g = v * 0.92; b = v * 0.74;
      } else if (k === T_BEACH || k === T_ROCK) {
        /* la cala vuota: ghiaia scura, bagnata vicino all'acqua, col cielo dentro */
        edge = y - shore(x); a = noise(x * 80, y * 58); e = 0.25 + 0.75 * a * a;
        v = e * (0.09 + 0.05 * ss(0.3, 0, edge)) * (0.6 + 0.4 * noise(x * 6, y * 9)) + 0.1 * Math.exp(-edge * 40) * (0.5 + 0.5 * noise(x * 20, y * 70 + t * 0.2));
        if (k === T_ROCK) { v = 0.008 + (K[n - F.cols] !== k ? 0.06 : 0); }
        r = v * 0.75; g = v * 0.92; b = v * 1.06;
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* nell'aria: la foschia che prende il fascio, la lampada, e il grigio sull'orizzonte */
      dx = (x - sx) * A; dy = y - sy0; d = dx * dx + dy * dy;
      v = (beam * 0.2 * fog + on * 0.0005 / (d + 0.0003)) * (k >= T_BEACH ? 0.25 : 1);
      F.AR[n] += v; F.AG[n] += v * 0.92; F.AB[n] += v * 0.74;
      v = 0.035 * Math.exp(-Math.abs(y - TYH) * 11) * fog * (k >= T_BEACH ? 0 : 1); F.AR[n] += v * 0.78; F.AG[n] += v * 0.93; F.AB[n] += v * 1.05;
    }
  }

  /* ==================================================================
     LA GUARDIANA: la cima del faro, la notte dopo. Sereno. La lanterna
     col lampo ogni cinque secondi, le stelle, il mare; Ada sul
     ballatoio in controluce, che fuma.
     ================================================================== */
  var G_SKY = 0, G_SEA = 1, G_TOWER = 2, G_ROOF = 3, G_GLASS = 4, G_LENS = 5, G_BAR = 6, G_WALL = 7, G_DECK = 8, G_RAIL = 9, G_ADA = 10, G_BALL = 11, G_STRUT = 12;
  var GX = 0.41, GLY = 0.275, GYH = 0.73, AX = 0.655, AFY = 0.462, EX = 0.692, EY = 0.276;
  function guardMap(x, y) {
    var dx = (x - GX) * A, ax = Math.abs(dx), k;
    /* la ringhiera davanti a tutto */
    if (x > 0.135 && x < 0.735) {
      if (Math.abs(y - 0.372) < 0.0055) { return G_RAIL; }
      if (y > 0.372 && y < 0.458) { k = (x - 0.135) / 0.04; if (k - Math.floor(k) < 0.13 || Math.abs(y - 0.415) < 0.003) { return G_RAIL; } }
      if (y >= 0.458 && y < 0.49) { return G_DECK; }
    }
    if (figure(x, y, AX, AFY, 0.25)) { return G_ADA; }
    if (sd(x * A, y, (AX + 0.02) * A, 0.33, (EX - 0.004) * A, EY + 0.005) < 0.0062) { return G_ADA; }           /* l'avambraccio verso la bocca */
    if (y < 0.065 && y > 0.045 && ax < 0.008) { return G_BALL; }
    if (y >= 0.065 && y < 0.165 && ax < 0.012 + (y - 0.065) * 1.32) { return G_ROOF; }
    if (y >= 0.165 && y < 0.178 && ax < 0.152) { return G_ROOF; }
    if (y >= 0.178 && y < 0.458 && ax < 0.125) {
      if (y > 0.385) { return G_WALL; }
      k = (dx + 0.125) / 0.0625; if (k - Math.floor(k) < 0.09 || k - Math.floor(k) > 0.94) { return G_BAR; }
      if (dx * dx / 0.0036 + (y - GLY) * (y - GLY) / 0.0068 < 1) { return G_LENS; }
      return G_GLASS;
    }
    if (y >= 0.49) {
      if (ax < 0.1 + (y - 0.49) * 0.09) { return G_TOWER; }
      if (y < 0.56 && ax < 0.26 - (y - 0.49) * 2.3 && ax > 0.1) { return Math.abs(ax - (0.26 - (y - 0.49) * 2.3)) < 0.03 ? G_STRUT : (y < GYH ? G_SKY : G_SEA); }
    }
    return y < GYH ? G_SKY : G_SEA;
  }
  function gflash(t) { var k = t % 5; return k < 0.8 ? Math.sin(k / 0.8 * Math.PI) : 0; }
  function finGuardiana(F, t) {
    var K = F.memo("vle.guard", guardMap), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, n, x, y, k, r, g, b, v, dx, dy, d, a, e, w, z, xw, wave, spark, beamV, lamp, sm, mw, glit;
    var fl = gflash(t), on = 0.5 + 0.06 * noise(t * 2, 3), L = on + 5.5 * fl, puff = Math.pow(sat(Math.sin(t * 1.1)), 8), em = 0.55 + 2.2 * puff + 0.15 * noise(t * 6, 1);
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; r = g = b = 0;
      dx = (x - GX) * A; dy = y - GLY; d = dx * dx + dy * dy;
      /* la luce della lanterna su quel che le sta intorno, e nell'aria (sereno: poca aria, una lama sottile) */
      lamp = L * 0.02 / (d + 0.02);
      beamV = fl * (0.006 / (d + 0.006) + 0.5 * Math.exp(-(dy * dy) / (0.00025 + dx * dx * 0.01)) / (1 + Math.abs(dx) * 2.2)) * (0.35 + 0.5 * noise(x * 9 - t * 0.1, y * 30)) + on * 0.0016 / (d + 0.003);
      if (k === G_SKY) {
        /* sereno: il blu della notte, la via lattea di traverso, le stelle */
        mw = fbm(x * 3 + y * 2.4, y * 3 - x * 1.6 + t * 0.004); a = Math.exp(-Math.pow(y - 0.55 + x * 0.5, 2) / 0.03);
        v = mix(0.009, 0.03, y / GYH) + 0.03 * a * mw * mw + 0.03 * Math.exp(-(GYH - y) * 20); r = v * 0.5; g = v * 0.7; b = v * 1.15;
        v = star(F, n, t) * (0.6 + 0.9 * a) * ss(GYH, GYH - 0.06, y) * (1 - 0.8 * fl * Math.exp(-d * 9)); r += v * 0.9; g += v * 0.95; b += v;
        e = h2(n, 91); if (e > 0.93 && y < GYH - 0.03) { v = 0.06 * (0.4 + a) * noise(t * 1.3 + e * 90, e * 40); r += v * 0.8; g += v * 0.9; b += v; }   /* la polvere di stelle più piccole */
      } else if (k === G_SEA) {
        z = 1 / (y - GYH + 0.012); xw = (x - GX) * z;
        wave = fbm(xw * 1.6 + t * 0.08, z * 0.9 + t * 0.32); spark = Math.pow(sat(noise(xw * 7 + t * 0.6, z * 3.5 - t * 1.2)), 4);
        v = 0.018 + 0.08 * wave * wave + 0.03 * spark + 0.04 * Math.exp(-(y - GYH) * 22); r = v * 0.42; g = v * 0.7; b = v * 1.12;
        /* il lampo sul mare: tutto il mare si accende di scaglie, per un momento */
        glit = fl * (0.05 + 0.8 * spark) * (0.25 + 0.3 * wave) * Math.exp(-(y - GYH) * 2.5) + on * 0.03 * spark; r += glit; g += glit * 0.86; b += glit * 0.58;
      } else if (k === G_LENS) {
        /* la lente: anelli di vetro, il cuore bianco */
        e = (y - GLY) / 0.0165; a = e - Math.floor(e);
        v = L * (1.2 + 2.5 * Math.exp(-d * 900)) * (0.55 + 0.45 * (1 - a)); r = v; g = v * 0.87; b = v * 0.58;
      } else if (k === G_GLASS) {
        v = L * (0.16 + 0.004 / (d + 0.004)) * (0.8 + 0.2 * noise(x * 30, y * 40)); r = v; g = v * 0.8; b = v * 0.46;
      } else if (k === G_BAR) {
        v = 0.008 + 0.02 * L; r = v; g = v * 0.75; b = v * 0.5;
      } else if (k === G_WALL) {
        /* il parapetto di ghisa sotto i vetri: prende la luce di striscio dall'alto */
        v = (0.5 + 0.5 * noise(x * 50, y * 40)) * (0.012 + 0.09 * L * ss(0.46, 0.385, y)); r = v; g = v * 0.75; b = v * 0.46;
        v = 0.012; r += v * 0.5; g += v * 0.7; b += v * 1.1;
      } else if (k === G_ROOF || k === G_BALL) {
        /* il tetto di rame: nero contro le stelle, il bordo sotto acceso, un filo di cielo a sinistra */
        v = 0.01 + 0.2 * L * ss(0.15, 0.178, y) + (K[n - 1] === G_SKY ? 0.035 : 0); r = v * (y > 0.15 ? 1 : 0.6); g = v * 0.8; b = v * (y > 0.15 ? 0.5 : 1.15);
      } else if (k === G_DECK) {
        /* il ballatoio: il bordo di ferro, acceso da sopra vicino alla lanterna */
        v = (y < 0.47 ? 0.03 + 0.5 * lamp : 0.008 + 0.04 * lamp) * (0.6 + 0.4 * noise(x * 60, 4)); r = v; g = v * 0.76; b = v * 0.46;
        if (Math.abs(x - AX - 0.045) < 0.035 && y < 0.47) { r *= 0.3; g *= 0.3; b *= 0.3; }                  /* l'ombra di Ada, che scappa dalla luce */
      } else if (k === G_RAIL) {
        /* la ringhiera: nera davanti ai vetri, col filo d'ambra altrove */
        v = 0.006 + (ax(x) > 0.125 ? 0.16 * lamp + 0.014 : 0.0); r = v; g = v * 0.78; b = v * 0.5 + (ax(x) > 0.125 ? 0.01 : 0);
      } else if (k === G_TOWER) {
        /* la torre sotto: un cilindro a fasce, che scende nel buio */
        a = dx / (0.1 + (y - 0.49) * 0.09); e = Math.sqrt(sat(1 - a * a));
        v = (Math.floor((y - 0.49) / 0.085) % 2 ? 0.035 : 0.3) * (0.25 + 0.75 * e) * (0.5 + 0.5 * noise(x * 40, y * 30)) * (0.22 + 0.03 * L * Math.exp(-(y - 0.49) * 9) + 0.2 * ss(0.3, -0.9, a));
        r = v * 0.75; g = v * 0.88; b = v * 1.15; v = v * L * 0.5 * Math.exp(-(y - 0.49) * 9); r += v; g += v * 0.7; b += v * 0.4;
      } else if (k === G_STRUT) {
        v = 0.006 + 0.02 * lamp; r = v; g = v * 0.8; b = v * 0.6;
      } else if (k === G_ADA) {
        /* Ada: nera, col filo d'ambra dalla parte della lanterna e un po' di notte dall'altra */
        v = 0.005; r = v; g = v; b = v * 1.2;
        if (K[n - 1] !== k) { v = (0.22 + 0.5 * fl) * (0.4 + 0.6 * ss(0.47, 0.3, y)); r += v; g += v * 0.7; b += v * 0.36; }
        if (K[n + 1] !== k) { v = 0.03; r += v * 0.5; g += v * 0.7; b += v * 1.15; }
        /* la brace le accende appena la mano e il viso */
        dx = (x - EX) * A; dy = y - EY; v = em * 0.00002 / (dx * dx + dy * dy + 0.0002); r += v; g += v * 0.3; b += v * 0.12;
      }
      R[n] = r; G[n] = g; B[n] = b;
      /* nell'aria: il lampo, la brace, il fumo che sale e prende la luce */
      if (k !== G_ADA && k !== G_RAIL && k !== G_BAR) { F.AR[n] += beamV; F.AG[n] += beamV * 0.86; F.AB[n] += beamV * 0.6; }
      dx = (x - EX) * A; dy = y - EY; d = dx * dx + dy * dy;
      v = em * 0.00003 / (d + 0.00003); if (v > 0.004) { F.AR[n] += v; F.AG[n] += v * 0.24; F.AB[n] += v * 0.1; }
      dy = EY - 0.012 - y;
      if (dy > 0 && dy < 0.3 && x > EX - 0.05) {
        dx = x - EX - 0.012 - 0.32 * dy - 0.018 * Math.sin(y * 34 + t * 1.5) * dy * 6; w = 0.005 + dy * 0.1;
        sm = Math.exp(-(dx * dx) / (w * w)) * fbm(x * 15 - t * 0.2, y * 13 + t * 0.9) * ss(0.3, 0.12, dy) * ss(0, 0.02, dy) * (0.5 + 0.5 * puff);
        v = sm * (0.05 + 0.1 * on + 0.55 * fl); F.AR[n] += v; F.AG[n] += v * 0.82; F.AB[n] += v * 0.62;
        v = sm * 0.035; F.AR[n] += v * 0.5; F.AG[n] += v * 0.7; F.AB[n] += v * 1.1;
      }
    }
    function ax(xx) { return Math.abs((xx - GX) * A); }
  }

  Film.add({ m_confessione: confessione, m_quaderno: quaderno, m_foglio: foglio,
    f_lavoro: finLavoro, f_passaporto: finPassaporto, f_mare: finMare, f_attesa: finAttesa, f_guardiana: finGuardiana });
})();
