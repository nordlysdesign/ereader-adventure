/* ==================================================================
   ACQUA CHETA, STILE «FILM»: gli interni del paese.
   L'albergo «Alla Posta» (la prima sera e la notte del collaudo),
   la camera 3 (notte, col colpo della montagna, e giorno), la
   cappella della Pieve, la telefonata a Milano, lo stanzino del
   centralino.
   Fatte come il golfo (film-vialibera-golfo.js): una mappa fissa
   (F.memo) dice che cosa c'è in ogni punto, un giro solo sulle celle
   dà a ogni cosa la sua luce (poche sorgenti, che cadono con la
   distanza), le luci nell'aria vanno nei buffer A. Quello che si
   muove (la lampada che dondola, il filo, il pendolo, la carta nella
   macchina da scrivere) si decide dentro il giro.
   ================================================================== */
(function () {
  "use strict";
  var A = Film.ASPECT, h2 = Film.h2, noise = Film.noise, fbm = Film.fbm, sat = Film.sat, ss = Film.ss, mix = Film.mix, PI = Math.PI;

  /* ---------- attrezzi comuni ---------- */
  function seg(x, y, x0, y0, x1, y1) {
    var px = (x - x0) * A, py = y - y0, dx = (x1 - x0) * A, dy = y1 - y0, h = sat((px * dx + py * dy) / (dx * dx + dy * dy));
    px -= dx * h; py -= dy * h; return Math.sqrt(px * px + py * py);
  }
  /* un'ellisse: < 1 dentro */
  function el(x, y, cx, cy, rx, ry) { var dx = (x - cx) / rx, dy = (y - cy) / ry; return dx * dx + dy * dy; }
  function inR(x, y, x0, y0, x1, y1) { return x >= x0 && x < x1 && y >= y0 && y < y1; }
  function grain(x, y) { return fbm(x * 38, y * 30); }
  /* le luci della scena: posizione, colore, forza, quanto cadono (k), e se hanno un paralume (cone: quanto si apre, up: quanto passa sopra) */
  function Lt(x, y, c, p, k, cone, up) { return { x: x, y: y, c: c, p: p, k: k, cone: cone || 0, up: up === undefined ? 1 : up }; }
  var LR = 0, LG = 0, LB = 0;
  /* quanta luce arriva in un punto (fy: quanto schiacciare la distanza in verticale, per il pavimento) */
  function light(Ls, x, y, fy) {
    var i, L, dx, dy, d, f; LR = LG = LB = 0;
    for (i = 0; i < Ls.length; i++) {
      L = Ls[i]; if (L.p <= 0) { continue; }
      dx = (x - L.x) * A; dy = y - L.y; d = dx * dx + dy * dy * (fy || 1); f = L.p / (1 + d * L.k);
      if (L.cone) { f *= dy > 0 ? L.up + (1 - L.up) * ss(L.cone * 1.8, L.cone * 0.6, Math.abs(dx) / (dy + 0.015)) : L.up * 0.6; }
      LR += L.c[0] * f; LG += L.c[1] * f; LB += L.c[2] * f;
    }
  }
  /* un alone nell'aria, calcolato nel giro (costa meno di F.glow) */
  function halo(F, n, x, y, lx, ly, c, p, s) {
    var dx = (x - lx) * A, dy = y - ly, e = p * s / (dx * dx + dy * dy + s);
    F.AR[n] += e * c[0]; F.AG[n] += e * c[1]; F.AB[n] += e * c[2];
  }
  /* il cono di una lampada nella polvere della sala */
  function shaft(F, n, x, y, lx, ly, c, p, spread, hz) {
    var dx = (x - lx) * A, dy = y - ly, w, e;
    if (dy <= 0) { return; }
    w = 0.02 + dy * spread; e = p * Math.exp(-(dx * dx) / (w * w)) / (1 + dy * 3) * hz;
    F.AR[n] += e * c[0]; F.AG[n] += e * c[1]; F.AB[n] += e * c[2];
  }
  var LAMP = [1, 0.68, 0.34], FIRE = [1, 0.46, 0.14], COLD = [0.55, 0.72, 1], CANDLE = [1, 0.6, 0.26];
  /* una figura di spalle (Ada): cappotto, nuca, cappello di feltro */
  function adaAt(x, y, cx, base, s) {
    var lx = (x - cx) * A / s, ly = (y - base) / s, w;
    if (ly > 0.1 || ly < -1) { return false; }
    if (ly > -0.74) { w = mix(0.165, 0.215, (ly + 0.74) / 0.84); if (ly < -0.66) { w *= ss(-0.75, -0.66, ly) * 0.35 + 0.65; } return Math.abs(lx) < w; }
    if (lx * lx + (ly + 0.8) * (ly + 0.8) * 0.8 < 0.0045) { return true; }
    if (Math.abs(ly + 0.862) < 0.014 && Math.abs(lx) < 0.155) { return true; }
    return ly < -0.862 && ly > -0.975 && Math.abs(lx) < 0.078 - 0.012 * ss(-0.9, -0.975, ly);
  }
  /* Olga, di fronte, dalla vita in su: i capelli raccolti, la cuffia (al collo o in testa), il vestito o il cappotto sulle spalle */
  var OL_BODY = 60, OL_FACE = 61, OL_HAIR = 62, OL_CUF = 63, OL_EYE = 64, OL_MIC = 65;
  function olgaAt(x, y, cx, hy, s, inTesta, coat) {
    var dx = (x - cx) * A / s, dy = (y - hy) / s, q, w;
    if (dy < -0.06 || dy > 0.4 || Math.abs(dx) > 0.12) { return 0; }
    if (inTesta) {
      if (el(dx, dy, 0.024, 0.006, 0.009, 0.015) < 1 || el(dx, dy, -0.024, 0.006, 0.009, 0.015) < 1) { return OL_CUF; }
      q = el(dx, dy, 0, 0.002, 0.027, 0.043); if (dy < -0.002 && q < 1 && q > 0.72) { return OL_CUF; }
      if (seg(dx / A, dy, -0.026 / A, 0.016, -0.012 / A, 0.03) < 0.0035) { return OL_MIC; }
      if (el(dx, dy, -0.011, 0.031, 0.006, 0.006) < 1) { return OL_MIC; }
    } else {
      if (el(dx, dy, 0.02, 0.064, 0.009, 0.012) < 1 || el(dx, dy, -0.02, 0.064, 0.009, 0.012) < 1) { return OL_CUF; }
      if (el(dx, dy, 0, 0.092, 0.006, 0.011) < 1) { return OL_MIC; }
      if (Math.abs(dx) < 0.003 && dy > 0.07 && dy < 0.085) { return OL_MIC; }
    }
    if (el(dx, dy, 0, -0.04, 0.013, 0.012) < 1) { return OL_HAIR; }
    q = el(dx, dy, 0, 0, 0.021, 0.036);
    if (q < 1) {
      if (dy < -0.013 || (Math.abs(dx) > 0.016 && dy < 0.012)) { return OL_HAIR; }
      if (Math.abs(dy + 0.001) < 0.0055 && Math.abs(Math.abs(dx) - 0.008) < 0.004) { return OL_EYE; }
      return OL_FACE;
    }
    if (Math.abs(dx) < 0.009 && dy > 0.025 && dy < 0.05) { return coat ? OL_BODY : OL_FACE; }
    if (coat && Math.abs(dx) > 0.01 && Math.abs(dx) < 0.026 && dy > 0.028 && dy < 0.06) { return OL_BODY; }
    if (dy > 0.044) {
      w = 0.024 + 0.04 * ss(0.044, 0.08, dy) + (coat ? 0.012 : 0) + 0.05 * (dy - 0.08);
      if (Math.abs(dx) < w) { return OL_BODY; }
    }
    return 0;
  }
  /* luce su una figura: quasi nera, col filo della sorgente dalla parte giusta */
  function rim(K, n, k0, k1) { var a = K[n - 1], b = K[n + 1]; return [(a < k0 || a > k1) ? 1 : 0, (b < k0 || b > k1) ? 1 : 0]; }

  /* ==================================================================
     L'ALBERGO «ALLA POSTA». Una sala bassa e calda: la stufa di
     maiolica verde col fuoco che respira dietro lo sportello, il banco
     di larice, Olga dietro il banco con la cuffia al collo, alle sue
     spalle il quadro del centralino con le lampadine che si accendono,
     la cabina di legno e vetro, la lampada che dondola sopra il banco,
     Vescovi alla macchina da scrivere, in primo piano.
     La notte del collaudo: sedie sui tavoli, una lampada sola, la
     stufa quasi spenta, la porta dello stanzino aperta.
     ================================================================== */
  var O_WALL = 0, O_FLOOR = 1, O_WAINS = 2, O_BEAM = 3, O_CAB = 4, O_GLASS = 5, O_PHONE = 6, O_SIGN = 7, O_NICHE = 8, O_QUAD = 9, O_QLAMP = 10, O_JACK = 11,
    O_BANCO = 12, O_BTOP = 13, O_STUFA = 14, O_SDOOR = 15, O_PIPE = 16, O_SCAP = 17, O_KETTLE = 18, O_SHELF = 19, O_BOTTLE = 20, O_TABLE = 21, O_LEG = 22,
    O_TYPE = 23, O_VES = 24, O_VFACE = 25, O_VHAIR = 26, O_VGLASS = 27, O_DOOR = 28, O_DLEAF = 29, O_DIN = 30, O_CHAIR = 31, O_HAT = 32, O_KNOB = 33, O_PLATEN = 34;
  var oFY = 0.8;
  function oCommon(x, y, night) {
    var u, v, i;
    /* la stufa: corpo di maiolica, cornice, sportello, tubo, il bricco sopra */
    if (inR(x, y, 0.78, 0.22, 0.93, 0.8)) { return inR(x, y, 0.826, 0.6, 0.884, 0.69) ? O_SDOOR : O_STUFA; }
    if (inR(x, y, 0.77, 0.2, 0.94, 0.222)) { return O_SCAP; }
    if (inR(x, y, 0.775, 0.79, 0.935, 0.805)) { return O_SCAP; }
    if (Math.abs(x - 0.865) < 0.011 && y < 0.2) { return O_PIPE; }
    if (Math.abs(y - 0.075) < 0.008 && x > 0.865 && x < 0.99) { return O_PIPE; }
    if (!night && (el(x, y, 0.81, 0.18, 0.024, 0.022) < 1 && y < 0.2 || seg(x, y, 0.79, 0.18, 0.775, 0.165) < 0.004 || (Math.abs(x - 0.81) < 0.004 && y > 0.15 && y < 0.16))) { return O_KETTLE; }
    /* la cabina del telefono */
    if (inR(x, y, 0.03, 0.12, 0.21, 0.8)) {
      if (inR(x, y, 0.04, 0.125, 0.2, 0.17)) { return O_SIGN; }
      if (inR(x, y, 0.06, 0.22, 0.18, 0.58)) {
        if (inR(x, y, 0.095, 0.3, 0.145, 0.42) || el(x, y, 0.12, 0.33, 0.026, 0.02) < 1) { return O_PHONE; }
        return O_GLASS;
      }
      if (el(x, y, 0.19, 0.5, 0.007, 0.01) < 1) { return O_KNOB; }
      return O_CAB;
    }
    /* le mensole con le bottiglie, ai lati */
    for (i = 0; i < 2; i++) {
      u = i ? 0.66 : 0.235; v = i ? 0.76 : 0.335;
      if (inR(x, y, u, 0.33, v, 0.342) || inR(x, y, u, 0.46, v, 0.472)) { return O_SHELF; }
      if (y < 0.33 && y > 0.25 && x > u && x < v && Math.abs(((x - u) / 0.022) % 1 - 0.5) < 0.26 && y > 0.33 - 0.05 - 0.03 * h2(Math.floor((x - u) / 0.022), i + 3) + 0.012 * ss(0.2, 0.5, Math.abs(((x - u) / 0.022) % 1 - 0.5)) * 4) { return O_BOTTLE; }
      if (y < 0.46 && y > 0.38 && x > u && x < v && Math.abs(((x - u + 0.01) / 0.026) % 1 - 0.5) < 0.24 && y > 0.46 - 0.045 - 0.025 * h2(Math.floor((x - u + 0.01) / 0.026), i + 7)) { return O_BOTTLE; }
    }
    if (y < 0.045) { return Math.abs(((x + 0.02) / 0.16) % 1 - 0.5) < 0.18 ? O_BEAM : O_WALL + 100; }
    if (y > oFY) { return O_FLOOR; }
    if (y > 0.5) { return O_WAINS; }
    return O_WALL;
  }
  function oBanco(x, y) {
    if (inR(x, y, 0.28, 0.612, 0.72, 0.632)) { return O_BTOP; }
    if (inR(x, y, 0.29, 0.632, 0.71, 0.8)) { return O_BANCO; }
    /* due bicchieri sul banco */
    if ((Math.abs(x - 0.36) < 0.007 || Math.abs(x - 0.655) < 0.007) && y > 0.588 && y < 0.612) { return O_BOTTLE; }
    return -1;
  }
  function oMapD(x, y) {
    var k, dx, dy;
    /* Vescovi, di profilo, curvo sulla macchina */
    if (inR(x, y, 0.49, 0.862, 0.81, 0.878)) { return O_TABLE; }
    if ((Math.abs(x - 0.51) < 0.006 || Math.abs(x - 0.79) < 0.006) && y >= 0.878) { return O_LEG; }
    if (inR(x, y, 0.545, 0.81, 0.645, 0.822)) { return O_PLATEN; }
    if (y > 0.822 && y < 0.862 && x > 0.55 + (0.862 - y) * 0.4 && x < 0.64) { return O_TYPE; }
    dx = (x - 0.705) * A; dy = y - 0.72;
    if (el(dx, dy, 0, 0, 0.021, 0.033) < 1) {
      if (dx < -0.012 && Math.abs(dy - 0.002) < 0.006) { return O_VGLASS; }
      if (dx < -0.004 && dy > -0.016) { return O_VFACE; }
      return O_VHAIR;
    }
    if (el(dx, dy, -0.022, 0.008, 0.006, 0.006) < 1) { return O_VFACE; }
    if (y < 0.862 && el(dx, dy, 0.022, 0.115, 0.05, 0.088) < 1) { return O_VES; }
    if (Math.abs(dx - 0.004) < 0.01 && dy > 0.02 && dy < 0.05) { return O_VES; }
    if (seg(x, y, 0.695, 0.785, 0.64, 0.838) < 0.011) { return O_VES; }
    if (el(x, y, 0.633, 0.842, 0.008, 0.008) < 1) { return O_VFACE; }
    k = oBanco(x, y); if (k >= 0) { return k; }
    k = olgaAt(x, y, 0.5, 0.44, 1.6, false, false); if (k) { return k; }
    /* la nicchia col quadro, e la stanza */
    k = oCommon(x, y, false); if (k !== O_WALL && k !== O_WAINS) { return k; }
    if (inR(x, y, 0.35, 0.12, 0.65, 0.612)) {
      if (inR(x, y, 0.37, 0.145, 0.63, 0.415)) {
        dx = (x - 0.392) / 0.0309; dy = (y - 0.18) / 0.06;
        if (Math.abs(dx - Math.round(dx)) < 0.24 && Math.abs(dy - Math.round(dy)) < 0.2 && dx > -0.4 && dx < 7.4 && dy > -0.4 && dy < 3.4) { return O_QLAMP; }
        if (Math.abs(dx - Math.round(dx)) < 0.18 && Math.abs(dy - 0.38 - Math.round(dy - 0.38)) < 0.1 && dx > -0.4 && dx < 7.4 && dy > 0 && dy < 3.6) { return O_JACK; }
        if (x < 0.378 || x > 0.622 || y < 0.153 || y > 0.405) { return O_SHELF; }
        return O_QUAD;
      }
      return O_NICHE;
    }
    return k;
  }
  /* la notte: tavoli con le sedie capovolte, Vescovi accanto alla cabina, la porta dello stanzino */
  function sediaSu(x, y, cx, top) {
    if (inR(x, y, cx - 0.032, top - 0.014, cx + 0.032, top)) { return true; }
    if (y < top - 0.014 && y > top - 0.11 && (Math.abs(x - cx + 0.028) < 0.0042 || Math.abs(x - cx - 0.028) < 0.0042)) { return true; }
    if (y < top - 0.014 && y > top - 0.085 && (Math.abs(x - cx + 0.011) < 0.003 || Math.abs(x - cx - 0.011) < 0.003)) { return true; }
    if (Math.abs(y - top + 0.075) < 0.004 && Math.abs(x - cx) < 0.03) { return true; }
    /* la spalliera, che pende davanti al tavolo */
    if (y >= top && y < top + 0.07 && Math.abs(x - cx + 0.026) < 0.004) { return true; }
    return y >= top + 0.055 && y < top + 0.064 && x > cx - 0.03 && x < cx + 0.03;
  }
  function oMapN(x, y) {
    var k, dx, dy, w;
    /* i tavoli in primo piano */
    if (sediaSu(x, y, 0.49, 0.885) || sediaSu(x, y, 0.61, 0.885) || sediaSu(x, y, 0.79, 0.87) || sediaSu(x, y, 0.92, 0.87)) { return O_CHAIR; }
    if (inR(x, y, 0.42, 0.885, 0.68, 0.9) || inR(x, y, 0.72, 0.87, 1, 0.885)) { return O_TABLE; }
    if (y > 0.9 && (Math.abs(x - 0.44) < 0.006 || Math.abs(x - 0.66) < 0.006)) { return O_LEG; }
    if (y > 0.885 && Math.abs(x - 0.745) < 0.006) { return O_LEG; }
    /* Vescovi seduto, di fronte, col cappello sulle ginocchia */
    dx = (x - 0.315) * A; dy = y - 0.56;
    if (el(dx, dy, 0, 0.215, 0.05, 0.011) < 1 || inR(x, y, 0.29, 0.745, 0.342, 0.775)) { return O_HAT; }
    if (el(dx, dy, 0, 0, 0.02, 0.033) < 1) {
      if (dy < -0.016) { return O_VHAIR; }
      if (Math.abs(dy) < 0.006 && Math.abs(Math.abs(dx) - 0.008) < 0.005) { return O_VGLASS; }
      return O_VFACE;
    }
    if (Math.abs(dx) < 0.008 && dy > 0.028 && dy < 0.045) { return O_VFACE; }
    if (dy > 0.04 && dy < 0.23) { w = 0.03 + 0.016 * ss(0.04, 0.08, dy) + 0.02 * ss(0.18, 0.23, dy); if (Math.abs(dx) < w) { return O_VES; } }
    if (dy >= 0.23 && dy < 0.385 && (Math.abs(dx + 0.019) < 0.011 || Math.abs(dx - 0.019) < 0.011)) { return O_VES; }
    if (dy >= 0.375 && dy < 0.392 && Math.abs(Math.abs(dx) - 0.024) < 0.02) { return O_VES; }
    if (y > 0.75 && y < 0.95 && (Math.abs(x - 0.262) < 0.005 || Math.abs(x - 0.372) < 0.005)) { return O_CHAIR; }
    k = oBanco(x, y); if (k >= 0) { return k; }
    k = olgaAt(x, y, 0.63, 0.44, 1.6, true, true); if (k) { return k; }
    k = oCommon(x, y, true); if (k !== O_WALL && k !== O_WAINS) { return k; }
    /* la porta dello stanzino, aperta: il battente girato verso di noi, dentro il quadro acceso */
    if (y > 0.15 + (x - 0.5) * 0.4 && y < 0.612 && x >= 0.5 && x < 0.55) { return O_DLEAF; }
    if (inR(x, y, 0.37, 0.14, 0.5, 0.612)) {
      if (x < 0.382 || y < 0.152) { return O_DOOR; }
      return O_DIN;
    }
    return k;
  }

  function osteria(night) {
    return function (F, t, st) {
      st = st || {};
      var key = night ? "osteriaNotte" : "osteria", K = F.memo(key + ".mappa", night ? oMapN : oMapD), GR = F.memo(key + ".grana", grain);
      var R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
      var cx = night ? 0.63 : 0.5, sw = Math.sin(t * 0.9) * 0.012 + Math.sin(t * 2.3) * 0.002, lx = cx + sw, ly = 0.122;
      var lf = (night ? 0.86 : 1) * (0.92 + 0.08 * noise(t * 1.7, 6));
      var fire = night ? 0.12 + 0.1 * noise(t * 0.9, 3) : 0.7 + 0.3 * noise(t * 2.4, 3) * (0.8 + 0.2 * noise(t * 7, 1));
      var door = night ? 0.85 + 0.15 * noise(t * 0.9, 11) : 0, cab = !night && st.cabina ? 1 : 0, ves = !st.noVescovi;
      var car = (t * 0.13) % 1, cr = car < 0.93 ? -0.03 * car / 0.93 : -0.03 * (1 - (car - 0.93) / 0.07), key2 = Math.floor(t * 7), strike = h2(key2, 3) > 0.45 && car < 0.93 ? 1 : 0;
      var Ls = [Lt(lx, ly + 0.005, LAMP, (night ? 1.4 : 1.9) * lf, night ? 18 : 12, 0.75, 0.16), Lt(0.855, 0.66, FIRE, 0.75 * fire, 22), Lt(0.12, 0.2, LAMP, 0.5 * cab, 30)];
      if (night) { Ls.push(Lt(0.44, 0.4, LAMP, 0.35 * door, 30)); }
      var n, x, y, k, g, r, gg, b, v, e, a, q, dx, dy, d, u, hz, rm, wx, fy, tu, tv, li, lj, on, steam;
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; g = GR[n]; r = gg = b = 0;
        if (k >= 100) { k = O_WALL; }
        /* chi non c'è: Vescovi */
        if (!ves && ((k >= O_VES && k <= O_VGLASS) || k === O_HAT || (!night && (k === O_TYPE || k === O_PLATEN || k === O_TABLE || k === O_LEG)) || (night && k === O_CHAIR && y > 0.75 && x < 0.4))) {
          k = night ? (y > oFY ? O_FLOOR : (y > 0.5 ? O_WAINS : O_WALL)) : (y > oFY ? O_FLOOR : (oBanco(x, y) >= 0 ? oBanco(x, y) : O_WAINS));
          if (!night && y > oFY) { k = O_FLOOR; }
        }
        /* la lampada che dondola: il filo, il paralume, la lampadina */
        if (y < 0.13 && Math.abs(x - lx) < 0.05) {
          wx = mix(cx, lx, y / 0.095);
          if (y < 0.095 && Math.abs(x - wx) < 0.0035) { k = 90; }
          else if (y >= 0.095 && y < 0.122 && Math.abs(x - lx) < 0.008 + (y - 0.095) * 0.85) { k = 91; }
          else if (y >= 0.122 && y < 0.132 && Math.abs(x - lx) < 0.01) { k = 92; }
        }
        /* la carta nella macchina, che va con il carrello */
        if (!night && ves && y > 0.755 && y < 0.81 && x > 0.57 + cr && x < 0.622 + cr && (k <= O_WAINS || k === O_BTOP || k === O_BANCO)) { k = 93; }
        fy = k === O_FLOOR ? 4 : 1;
        light(Ls, x, y, fy);
        if (k === O_WALL) {
          v = 0.11 * (0.7 + 0.55 * g);
          /* l'ombra della stufa e della cabina sul muro */
          if (x > 0.93 && x < 0.98 && y > 0.2) { v *= 0.55; }
          if (x > 0.21 && x < 0.24 && y > 0.14) { v *= 0.6; }
          r = v * LR; gg = v * LG * 0.92; b = v * LB * 0.78;
        } else if (k === O_WAINS) {
          v = 0.1 * (0.6 + 0.6 * g); if (Math.abs((x * 30) % 1 - 0.5) > 0.42) { v *= 0.4; } if (y < 0.512) { v = 0.24; }
          r = v * LR * 1.1; gg = v * LG * 0.9; b = v * LB * 0.6;
        } else if (k === O_BEAM) {
          v = 0.05 * (0.6 + 0.6 * g) + (y > 0.038 ? 0.06 : 0); r = v * LR * 1.1; gg = v * LG * 0.85; b = v * LB * 0.6;
        } else if (k === O_FLOOR) {
          /* le assi del pavimento, consumate; la stufa ci lascia una striscia rossa */
          q = 1 / (y - oFY + 0.08); u = (x - 0.5) * q * 3; a = u - Math.floor(u);
          v = 0.13 * (0.55 + 0.45 * h2(Math.floor(u), 7)) * (0.6 + 0.5 * g); if (a < 0.07) { v *= 0.35; }
          if (((q * 0.5 + h2(Math.floor(u), 2)) % 1) < 0.04) { v *= 0.5; }
          /* sotto il banco e sotto i tavoli, ombra */
          if (x > 0.28 && x < 0.72 && y < 0.83) { v *= 0.4; }
          if (night && y < 0.93 && ((x > 0.42 && x < 0.68) || x > 0.72)) { v *= 0.55; }
          r = v * LR * 1.1; gg = v * LG * 0.9; b = v * LB * 0.7;
          dx = x - 0.855 + 0.01 * (noise(y * 30, t) - 0.5); e = Math.exp(-(dx * dx) / 0.0015) * fire * 0.12 * (0.4 + 0.8 * noise(u * 2, q * 3)) * ss(oFY, 0.86, y);
          r += e; gg += e * 0.45; b += e * 0.12;
          dx = x - lx; e = Math.exp(-(dx * dx) / 0.004) * 0.05 * lf * (0.3 + 0.7 * noise(u * 3, q * 2)) * ss(0.82, 0.9, y) * (night ? 0.8 : 0.4); r += e; gg += e * 0.68; b += e * 0.35;
        } else if (k === O_CAB || k === O_KNOB) {
          /* il legno della cabina: venato, coi listelli */
          v = 0.13 * (0.6 + 0.7 * g); if (Math.abs(x - 0.06) < 0.004 || Math.abs(x - 0.18) < 0.004 || Math.abs(y - 0.6) < 0.004 || Math.abs(y - 0.2) < 0.004) { v *= 0.4; }
          if (K[n - 1] !== O_CAB && K[n - 1] !== O_KNOB && x < 0.04) { v *= 0.5; }
          if (k === O_KNOB) { v = 0.7; }
          r = v * LR * 1.15; gg = v * LG * 0.85; b = v * LB * 0.55;
        } else if (k === O_GLASS || k === O_PHONE) {
          /* il vetro: dentro buio (o acceso, quando c'è qualcuno), un riflesso di traverso */
          v = k === O_PHONE ? 0.05 + 0.3 * cab : 0.012 + 0.04 * cab * (1 - y);
          r = v * (LR + cab * 1.2); gg = v * (LG + cab * 0.8); b = v * (LB + cab * 0.4);
          e = Math.pow(sat(Math.sin((x * A * 1.4 + y) * 26)), 16) * 0.025 * lf; r += e; gg += e * 0.8; b += e * 0.6;
          if (k === O_PHONE && cab && K[n + 1] !== O_PHONE) { r += 0.3; gg += 0.2; b += 0.1; }
        } else if (k === O_SIGN) {
          /* la targa smaltata: una fascia chiara con una riga scura dove sarebbe la scritta */
          v = 0.5; if (Math.abs(y - 0.148) < 0.007 && x > 0.06 && x < 0.18 && Math.floor(x * C) % 3 !== 0) { v = 0.08; }
          if (y < 0.13 || y > 0.165) { v = 0.12; }
          r = v * (LR + 0.01); gg = v * (LG + 0.012); b = v * (LB + 0.02);
        } else if (k === O_NICHE) {
          v = 0.035 * (0.7 + 0.5 * g); r = v * LR; gg = v * LG; b = v * LB * 0.8;
        } else if (k === O_QUAD || k === O_QLAMP || k === O_JACK) {
          /* il quadro di noce: le lampadine (ambra quando chiamano), le prese, la luce che fanno intorno */
          li = Math.round((x - 0.392) / 0.0309); lj = Math.round((y - 0.18) / 0.06); li = li < 0 ? 0 : (li > 7 ? 7 : li); lj = lj < 0 ? 0 : (lj > 3 ? 3 : lj);
          on = h2(li * 7 + lj * 13, Math.floor(t * 0.7 + h2(li + lj * 5, 1) * 4)) > 0.86 || (st.milano && li === 6 && lj === 1 && Math.floor(t * 3) % 2 === 0) ? 1 : 0;
          dx = (x - 0.392 - li * 0.0309) * A; dy = y - 0.18 - lj * 0.06; d = dx * dx + dy * dy;
          if (k === O_QLAMP) { v = on ? 2.2 : 0.07; r = on ? v : v * (LR + 0.05); gg = on ? v * 0.58 : v * (LG + 0.05); b = on ? v * 0.18 : v * (LB + 0.05); }
          else {
            v = (k === O_JACK ? 0.3 : 0.07 * (0.7 + 0.6 * g)); e = on * 0.5 / (1 + d * 3000);
            r = v * (LR * 0.7 + e); gg = v * (LG * 0.7 + e * 0.6); b = v * (LB * 0.7 + e * 0.2);
          }
          if (on) { halo(F, n, x, y, 0.392 + li * 0.0309, 0.18 + lj * 0.06, AMBc, 0.5, 0.00008); }
        } else if (k === O_BANCO) {
          /* il banco: doghe di larice, verticali */
          v = 0.16 * (0.6 + 0.6 * g); a = (x * 26) % 1; if (a < 0.1) { v *= 0.35; } else if (a < 0.2) { v *= 1.3; }
          v *= 0.55 + 0.45 * ss(0.8, 0.64, y);
          r = v * LR * 1.2; gg = v * LG * 0.85; b = v * LB * 0.55;
          if (night && x > 0.36 && x < 0.52) { e = door * 0.012; r += e; gg += e * 0.6; }
        } else if (k === O_BTOP) {
          v = 0.32 * (0.7 + 0.4 * g); if (y > 0.626) { v *= 1.5; }
          r = v * LR * 1.15; gg = v * LG * 0.9; b = v * LB * 0.6;
          dx = x - lx; e = Math.exp(-(dx * dx) / 0.003) * 0.25 * lf; r += e; gg += e * 0.7; b += e * 0.4;
        } else if (k === O_STUFA || k === O_SCAP) {
          /* la maiolica verde: le piastrelle a cuscino, le fughe, il lustro della lampada, il rosso del fuoco in basso */
          tu = (x - 0.78) / 0.025; tv = (y - 0.22) / 0.048; a = tu - Math.floor(tu); q = tv - Math.floor(tv);
          v = 0.22 * (0.85 + 0.3 * g);
          if (k === O_STUFA) {
            if (a < 0.08 || q < 0.08) { v *= 0.3; }
            else { v *= 0.75 + 0.5 * (1 - Math.abs(a - 0.45) * 1.6) * (1 - Math.abs(q - 0.4) * 1.4); }
            e = Math.pow(sat(1 - el(a, q, 0.36, 0.3, 0.22, 0.2)), 2) * 0.5 * (night ? 0.4 : 1);
          } else { v *= 1.4; e = 0; }
          r = v * (LR * 0.55 + 0.006) + e * LR * 0.35; gg = v * (LG * 0.95 + 0.008) + e * LG * 0.4; b = v * (LB * 0.75 + 0.008) + e * LB * 0.45;
          /* il calore intorno allo sportello */
          dx = (x - 0.855) * A; dy = y - 0.645; e = fire * 0.12 / (1 + (dx * dx + dy * dy) * 300); r += e; gg += e * 0.35; b += e * 0.1;
        } else if (k === O_SDOOR) {
          /* lo sportello aperto: la brace, le fiamme che salgono, la griglia */
          q = (y - 0.6) / 0.09; a = noise(x * 60, y * 30 - t * 3.2) * noise(x * 25 + 3, y * 14 - t * 1.7);
          v = fire * (0.5 + 2.4 * a * ss(0.0, 0.8, q)) * (night ? 0.7 : 1) + (q > 0.82 ? fire * 1.2 * (0.6 + 0.6 * noise(x * 90, t * 2)) : 0);
          if (night) { v = q > 0.7 ? fire * 3 * (0.4 + noise(x * 80 + t * 0.4, y * 40)) : 0.01; }
          if (Math.abs((x * 110) % 1 - 0.5) > 0.38 && q > 0.3) { v *= 0.25; }
          r = v; gg = v * 0.44; b = v * 0.12;
        } else if (k === O_PIPE) {
          v = 0.05; if (K[n - 1] !== O_PIPE) { v = 0.2; } r = v * LR; gg = v * LG * 0.9; b = v * LB * 0.9;
        } else if (k === O_KETTLE) {
          v = 0.18 * (0.7 + 0.5 * g); if (K[n - 1] !== O_KETTLE || K[n - C] !== O_KETTLE) { v = 0.5; }
          r = v * LR * 1.3; gg = v * LG * 0.8; b = v * LB * 0.5;
        } else if (k === O_SHELF) {
          v = 0.22; r = v * LR * 1.1; gg = v * LG * 0.85; b = v * LB * 0.6;
        } else if (k === O_BOTTLE) {
          /* vetro scuro, un filo di luce sul bordo dalla parte della lampada */
          v = 0.05; a = x < lx ? K[n + 1] : K[n - 1]; if (a !== O_BOTTLE) { v = 0.55; } if (K[n - C] !== O_BOTTLE) { v = Math.max(v, 0.3); }
          r = v * LR * 0.8; gg = v * LG * 1.05; b = v * LB * 0.8;
        } else if (k === O_TABLE) {
          v = 0.26 * (0.7 + 0.4 * g); if (night) { v = (y < 0.875 + (x > 0.72 ? 0 : 0.015) ? 0.28 : 0.1) * (0.7 + 0.4 * g); }
          r = v * LR * 1.15; gg = v * LG * 0.85; b = v * LB * 0.6;
        } else if (k === O_LEG || k === O_CHAIR) {
          v = 0.05; rm = rim(K, n, k, k); v += 0.15 * (x < lx ? rm[1] : rm[0]);
          r = v * LR * 1.15; gg = v * LG * 0.85; b = v * LB * 0.6;
        } else if (k === O_TYPE || k === O_PLATEN) {
          /* la macchina: nera, la fila dei tasti che luccica, il rullo */
          v = 0.03; if (k === O_TYPE && Math.abs(y - 0.845) < 0.006 && Math.floor(x * C) % 2) { v = 0.35 + strike * 0.2 * h2(n, key2); } if (k === O_PLATEN) { v = K[n - C] !== k ? 0.4 : 0.08; }
          r = v * LR; gg = v * LG; b = v * LB;
        } else if (k === 93) {
          /* il foglio: bianco, scritto a metà */
          v = 0.5 * (0.85 + 0.2 * g); if (y > 0.78 && Math.floor(y * F.rows) % 2 === 0 && h2(Math.floor(x * C), Math.floor(y * F.rows)) > 0.3) { v *= 0.6; }
          r = v * LR; gg = v * LG * 1.02; b = v * LB * 1.1;
        } else if (k >= O_VES && k <= O_VGLASS || k === O_HAT) {
          /* Vescovi: in controluce, col fuoco della stufa da una parte e la lampada dall'altra */
          rm = rim(K, n, O_VES, O_VGLASS);
          if (k === O_HAT) { rm = [K[n - 1] !== k ? 1 : 0, K[n + 1] !== k ? 1 : 0]; }
          v = k === O_VFACE ? (night ? 0.3 : 0.12) : (night ? 0.04 * (0.7 + 0.6 * g) : 0.012); r = v * LR; gg = v * LG; b = v * LB;
          e = rm[0] * (night ? 0.06 : 0.25) * lf + rm[1] * (night ? 0.25 : 0) * lf + (K[n - C] !== k && k !== O_VFACE ? 0.1 * lf : 0); r += e; gg += e * 0.66; b += e * 0.34;
          e = rm[1] * (night ? 0.04 : 0.4) * fire; r += e; gg += e * 0.45; b += e * 0.14;
          r += 0.004; gg += 0.005; b += 0.008;
          if (k === O_VGLASS) { e = 0.5 + 0.5 * Math.pow(noise(t * 1.3, 5), 3); r = e * (night ? 0.3 : 0.6); gg = r * 0.85; b = r * 0.6; }
          if (k === O_HAT && K[n - C] !== k) { r += 0.06; gg += 0.04; b += 0.02; }
        } else if (k >= OL_BODY && k <= OL_MIC) {
          /* Olga sotto la lampada: la faccia chiara, il vestito scuro, la bachelite che luccica */
          v = k === OL_FACE ? 0.5 : (k === OL_EYE ? 0.06 : (k === OL_CUF ? 0.08 : (k === OL_MIC ? 0.25 : 0.075 * (0.7 + 0.6 * g))));
          if (k === OL_BODY && !night && Math.abs(x - cx) < 0.04 && y > 0.55) { v = 0.2 * (0.8 + 0.4 * g); }
          if (k === OL_FACE) { v *= 0.6 + 0.6 * ss(0.48, 0.4, y); }
          r = v * LR * 1.1; gg = v * LG * 0.95; b = v * LB * 0.85;
          rm = rim(K, n, OL_BODY, OL_MIC);
          if (k === OL_BODY && K[n - C] !== k) { e = 0.25 * lf; r += e; gg += e * 0.66; b += e * 0.34; }
          if (k === OL_CUF && (K[n - C] !== k || rm[0])) { e = 0.5 * lf; r += e; gg += e * 0.7; b += e * 0.45; }
          e = (rm[0] + rm[1]) * 0.04 * lf; r += e; gg += e * 0.6; b += e * 0.3;
          if (night && rm[0] && x < 0.63) { e = door * 0.1; r += e; gg += e * 0.62; b += e * 0.28; }
        } else if (k === O_DOOR || k === O_DLEAF) {
          v = 0.07 * (0.6 + 0.6 * g); if (k === O_DLEAF) { v *= 0.6; if (Math.abs(x - 0.538) < 0.006 && Math.abs(y - 0.4) < 0.01) { v = 0.6; } }
          r = v * LR * 1.2; gg = v * LG * 0.85; b = v * LB * 0.55;
          if (k === O_DOOR && x > 0.37) { e = door * 0.08; r += e; gg += e * 0.6; b += e * 0.25; }
        } else if (k === O_DIN) {
          /* dentro lo stanzino: il muro caldo, il quadro e le sue lampadine */
          v = 0.13 * door * (0.75 + 0.4 * g) * (0.5 + 0.5 * ss(0.62, 0.25, y)) * (0.6 + 0.4 * ss(0.5, 0.4, x));
          r = v; gg = v * 0.6; b = v * 0.26;
          if (inR(x, y, 0.392, 0.19, 0.49, 0.47)) {
            r *= 0.35; gg *= 0.35; b *= 0.35;
            tu = (x - 0.405) / 0.027; tv = (y - 0.215) / 0.05;
            if (Math.abs(tu - Math.round(tu)) < 0.22 && Math.abs(tv - Math.round(tv)) < 0.15 && tu > -0.3 && tu < 3.3 && tv < 4.3) {
              on = h2(Math.round(tu) * 7 + Math.round(tv) * 13, Math.floor(t * 0.8 + h2(Math.round(tu), Math.round(tv)) * 4)) > 0.7;
              v = on ? 1.6 : 0.05; r = v; gg = v * 0.58; b = v * 0.18;
            }
          }
        } else if (k === 90) { r = 0.03; gg = 0.025; b = 0.02; }
        else if (k === 91) { v = 0.04 + 0.6 * ss(0.113, 0.122, y); r = v * lf; gg = v * 0.66 * lf; b = v * 0.34 * lf; }
        else if (k === 92) { v = 7 * lf; r = v; gg = v * 0.8; b = v * 0.46; }
        R[n] = r; G[n] = gg; B[n] = b;
        /* ---- l'aria: la lampada e il suo cono nel fumo della sala, il fuoco, il vapore del bricco ---- */
        hz = 0.55 + 0.9 * noise(x * 5 - t * 0.04, y * 6 + t * 0.03);
        a = (k >= O_VES && k <= O_VGLASS) || k === O_HAT || k === O_TABLE || k === O_TYPE || k === 93 || k === O_CHAIR ? 0.25 : 1;
        halo(F, n, x, y, lx, ly + 0.006, LAMP, 1.1 * lf * a, 0.0006);
        shaft(F, n, x, y, lx, ly + 0.01, LAMP, 0.06 * lf * a, 0.5, hz);
        halo(F, n, x, y, 0.855, 0.645, FIRE, (night ? 0.4 : 0.55) * fire * a, 0.0016);
        if (cab) { halo(F, n, x, y, 0.12, 0.2, LAMP, 0.5, 0.0012); }
        if (night) { halo(F, n, x, y, 0.44, 0.36, LAMP, 0.18 * door * a, 0.012); }
        if (!night && x > 0.75 && x < 0.9 && y < 0.17) {
          wx = 0.802 + 0.012 * Math.sin(y * 22 - t * 1.3) + (0.17 - y) * 0.15;
          steam = ss(0.45, 0.8, noise(x * 30 - t * 0.3, y * 14 + t * 1.2)) * Math.exp(-((x - wx) * (x - wx)) / (0.0002 + (0.17 - y) * 0.003)) * ss(0.0, 0.1, y) * ss(0.17, 0.15, y);
          e = steam * 0.25; AR[n] += e * 0.9; AG[n] += e * 0.75; AB[n] += e * 0.6;
        }
      }
    };
  }
  var AMBc = [1, 0.58, 0.18];


  /* ==================================================================
     LA CAMERA 3. Il letto col piumino alto, la valigia sulla sedia, il
     comodino col lume, un crocifisso; dalla finestra il lago e di là
     la Marcia. Di notte nera, con la neve che cade fuori (o, a cielo
     sereno, la luna); di giorno color peltro, con la crepa a M.
     st.colpo: secondi dall'inizio del colpo della montagna. La lastra
     si stacca sotto la crepa e scivola nel lago, lo sbuffo sale, i
     cerchi si allargano sull'acqua, i vetri tremano. st.buio: il lume
     è spento.
     ================================================================== */
  var cWX0 = 0.322, cWX1 = 0.808, cWY0 = 0.082, cWY1 = 0.628, cMX = 0.565, cMY = 0.357, cHY = 0.464, cFY = 0.76, cLX = 0.93, cLY = 0.712;
  var C_WALL = 0, C_FLOOR = 1, C_SKIRT = 2, C_WIN = 3, C_FRAME = 4, C_SILL = 5, C_CURT = 6, C_ROD = 7, C_BED = 8, C_BEDF = 9, C_PILLOW = 10, C_CASE = 11, C_CHAIR = 12,
    C_NIGHT = 13, C_SHADE = 14, C_LBASE = 15, C_CROSS = 16, C_HANDLE = 17;
  var RIDGE = [[0.28, 0.37], [0.4, 0.25], [0.5, 0.29], [0.595, 0.19], [0.69, 0.235], [0.765, 0.165], [0.86, 0.27]];
  var CREPA = [[0.43, 0.395], [0.5, 0.335], [0.56, 0.392], [0.632, 0.31], [0.714, 0.394]];
  function ridgeAt(x) {
    var i, a, b, k;
    for (i = 0; i < RIDGE.length - 1; i++) { a = RIDGE[i]; b = RIDGE[i + 1]; if (x <= b[0] || i === RIDGE.length - 2) { k = ss(0, 1, sat((x - a[0]) / (b[0] - a[0]))); return mix(a[1], b[1], k) + 0.008 * noise(x * 40, 1) + 0.004 * noise(x * 120, 2); } }
    return 0.3;
  }
  function crepaD(x, y) {
    var i, d = 1, e;
    for (i = 0; i < CREPA.length - 1; i++) { e = seg(x, y, CREPA[i][0], CREPA[i][1], CREPA[i + 1][0], CREPA[i + 1][1]); if (e < d) { d = e; } }
    return d;
  }
  function bedTop(x) { return 0.712 - 0.03 * Math.sin(PI * sat(x / 0.29)) - 0.006 * Math.sin(x * 40); }
  function cameraMap(x, y) {
    var w;
    /* il comodino e il lume */
    if (y > 0.665 && y < 0.72 && Math.abs(x - cLX) < 0.017 + (y - 0.665) * 0.35) { return C_SHADE; }
    if (Math.abs(x - cLX) < 0.0035 && y >= 0.72 && y < 0.785) { return C_LBASE; }
    if (el(x, y, cLX, 0.786, 0.017, 0.007) < 1) { return C_LBASE; }
    if (inR(x, y, 0.862, 0.792, 0.99, 0.806)) { return C_NIGHT; }
    if (inR(x, y, 0.872, 0.806, 0.98, 0.93)) { return C_NIGHT; }
    if (y >= 0.93 && y < 0.985 && (Math.abs(x - 0.878) < 0.005 || Math.abs(x - 0.974) < 0.005)) { return C_NIGHT; }
    /* la sedia con la valigia */
    if (inR(x, y, 0.37, 0.762, 0.397, 0.777) && !(inR(x, y, 0.376, 0.768, 0.391, 0.777))) { return C_HANDLE; }
    if (inR(x, y, 0.335, 0.777, 0.43, 0.842)) { return C_CASE; }
    if (Math.abs(x - 0.437) < 0.005 && y > 0.7 && y < 0.97) { return C_CHAIR; }
    if (inR(x, y, 0.33, 0.842, 0.442, 0.854)) { return C_CHAIR; }
    if (y >= 0.854 && y < 0.97 && Math.abs(x - 0.338) < 0.004) { return C_CHAIR; }
    if (Math.abs(y - 0.72) < 0.006 && x > 0.425 && x < 0.442) { return C_CHAIR; }
    /* il letto: il piumino alto, il cuscino, la sponda */
    if (x < 0.3) {
      if (el(x, y, 0.055, 0.69, 0.04, 0.022) < 1) { return C_PILLOW; }
      if (y > bedTop(x) && y < 0.865) { return C_BED; }
      if (y >= 0.865 && y < 0.9 && x < 0.29) { return C_BEDF; }
      if (y >= 0.9 && Math.abs(x - 0.27) < 0.007) { return C_BEDF; }
      if (x < 0.025 && y > 0.6) { return C_BEDF; }
    }
    /* il crocifisso */
    if ((Math.abs(x - 0.143) < 0.0035 && y > 0.14 && y < 0.27) || (Math.abs(y - 0.176) < 0.0045 && Math.abs(x - 0.143) < 0.022)) { return C_CROSS; }
    /* le tende e il bastone */
    if (Math.abs(y - 0.04) < 0.005 && x > 0.225 && x < 0.905) { return C_ROD; }
    if (y > 0.045 && y < 0.7 + 0.01 * Math.sin(x * 90) && ((x > 0.245 && x < 0.318) || (x > 0.812 && x < 0.885))) { return C_CURT; }
    /* la finestra */
    if (inR(x, y, cWX0 - 0.03, cWY1 + 0.012, cWX1 + 0.03, cWY1 + 0.034)) { return C_SILL; }
    if (inR(x, y, cWX0 - 0.012, cWY0 - 0.012, cWX1 + 0.012, cWY1 + 0.012)) {
      if (x < cWX0 || x > cWX1 || y < cWY0 || y > cWY1 || Math.abs(x - cMX) < 0.006 || Math.abs(y - cMY) < 0.008) { return C_FRAME; }
      return C_WIN;
    }
    if (y > cFY) { return C_FLOOR; }
    if (y > cFY - 0.016) { return C_SKIRT; }
    return C_WALL;
  }
  var OR = 0, OG = 0, OB = 0;
  /* fuori dalla finestra: cielo, Marcia, lago. c: il colpo (o undefined), sh: quanto tremano i vetri */
  function outside(x, y, t, day, sereno, c, sh, dl) {
    var xs = x - sh, rg = ridgeAt(xs), v, a, e, d, dx, dy, q, kk, sx, sy, r, rr, w, tr, rb, xr, cloud, cd, scar, sp = 0;
    kk = c === undefined ? 0 : ss(0, 1, sat((c - 1) / 1.6)); kk *= kk;
    if (y < rg) {
      /* il cielo */
      if (day) {
        cloud = ss(0.3, 0.78, fbm(xs * 3 + t * 0.02, y * 7 - t * 0.006));
        v = dl * (0.1 + 0.1 * cloud + 0.05 * ss(0.1, 0.3, y)); OR = v * 0.93; OG = v * 0.96; OB = v * 1.02;
      } else if (sereno) {
        v = 0.012 + 0.01 * ss(0.08, 0.3, y); OR = v * 0.55; OG = v * 0.72; OB = v * 1.15;
        e = Math.floor(xs * 132) * 7 + Math.floor(y * 88) * 131; if (h2(e, 5) > 0.985) { a = 0.05 + 0.12 * noise(t * 1.5 + e, 1); OR += a * 0.8; OG += a * 0.9; OB += a; }
        dx = (xs - 0.43) * A; dy = y - 0.16; d = dx * dx + dy * dy;
        if (d < 0.00045) { a = 1.6 * (1 - 0.25 * ss(0.0001, 0.00045, d)) * (noise(xs * 200, y * 200) > 0.6 ? 0.85 : 1); OR = a * 0.9; OG = a * 0.95; OB = a; }
        else { a = 0.06 * 0.002 / (d + 0.002); OR += a * 0.75; OG += a * 0.85; OB += a; }
      } else {
        cloud = fbm(xs * 3 + t * 0.015, y * 6 - t * 0.01);
        v = 0.04 + 0.04 * cloud + 0.025 * ss(0.1, 0.35, y); OR = v * 0.6; OG = v * 0.72; OB = v * 1.05;
        /* le luci del paese, sotto, accendono le nuvole basse */
        a = 0.012 * ss(0.15, 0.35, y) * cloud; OR += a; OG += a * 0.7; OB += a * 0.45;
      }
      /* il filo della cresta prende il cielo */
      if (y > rg - 0.006) { a = day ? 0.05 : 0.01; OR += a; OG += a; OB += a * 1.1; }
    } else if (y < cHY + 0.003 * noise(xs * 50, 3)) {
      /* la Marcia: neve a chiazze, gli alberi storti verso il lago, la crepa */
      q = (y - rg) / (cHY - rg);
      a = noise(xs * 16, y * 12); e = 0.5 + 0.5 * ss(0.3, 0.7, a + 0.2 * q);
      xr = xs * 95 + (y - rg) * 55; tr = Math.floor(xr); rb = Math.floor((y - rg) / 0.03);
      if (q > 0.12 && h2(tr, rb + 3) > (day ? 0.62 : 0.85) && Math.abs(xr - tr - 0.5) < 0.24 && ((y - rg) / 0.03 - rb) < 0.75) { e = -1; }
      cd = crepaD(xs, y);
      if (day) {
        v = e < 0 ? 0.012 : 0.02 + 0.05 * e; v *= 0.8 + 0.4 * noise(xs * 60, y * 40);
        if (cd < 0.005) { v = 0.006; } else if (cd < 0.012) { v += 0.07; }
        v = mix(v, 0.07, 0.25 * (1 - q)) * dl; OR = v * 0.94; OG = v * 0.97; OB = v * 1.04;
      } else {
        v = e < 0 ? 0.003 : 0.006 + (sereno ? 0.03 : 0.009) * e * (1 - 0.6 * q);
        if (cd < 0.005) { v = 0.001; } else if (cd < 0.012) { v += sereno ? 0.05 : 0.03; }
        if (y < rg + 0.012) { v += (sereno ? 0.03 : 0.012) * ss(rg + 0.012, rg, y); }
        OR = v * 0.6; OG = v * 0.76; OB = v * 1.1;
      }
      /* il colpo: la cicatrice dove c'era la lastra, e la lastra che scivola */
      if (c !== undefined && c > 1) {
        scar = el(xs, y, 0.66, 0.35, 0.05, 0.03);
        if (scar < 1) { a = 0.004 + 0.012 * noise(xs * 80, y * 60); OR = a * 0.8; OG = a * 0.8; OB = a; if (scar > 0.75) { a = day ? 0.15 : 0.02; OR += a; OG += a; OB += a * 1.1; } }
        if (kk < 1 || c < 2.7) {
          sx = 0.66 + kk * 0.012; sy = 0.35 + kk * 0.118;
          dx = (xs - sx) * A; dy = y - sy - dx * 0.25;
          if (Math.abs(dx + dy * 0.6) < (0.042 - 0.012 * kk) * (0.85 + 0.3 * noise(y * 90, 4)) && Math.abs(dy) < 0.02 * (0.8 + 0.4 * noise(xs * 70, 6)) && y < cHY) {
            a = (day ? 0.22 : (sereno ? 0.2 : 0.14)) * (0.75 + 0.4 * noise(xs * 70, y * 50)) * (dy < -0.012 ? 1.4 : 1);
            OR = a * 0.9; OG = a * 0.95; OB = a * 1.05;
          }
          /* la polvere di neve dietro la lastra */
          if (c < 3.2 && y < sy && y > 0.33 && Math.abs(xs - sx) < 0.05) { a = (day ? 0.12 : 0.08) * ss(0.33, sy, y) * noise(xs * 40, y * 30 - t * 4) * ss(3.2, 2.6, c); OR += a; OG += a; OB += a * 1.05; }
        }
      }
    } else {
      /* il lago: freddo, coi riflessi; i cerchi del colpo */
      q = y - cHY; d = 1 / (q + 0.01); xr = (xs - 0.56) * d;
      a = noise(xr * 1.5 + t * 0.15, d * 0.8 + t * 0.4); e = Math.pow(sat(noise(xr * 5 - t * 0.6, d * 2.5 + t * 0.9)), 4);
      rr = 0;
      if (c !== undefined && c > 2.4) {
        r = (c - 2.4) * 0.055; dx = (xs - 0.67) * A; dy = (y - 0.47) * 4.2; w = Math.sqrt(dx * dx + dy * dy);
        rr = (Math.exp(-((w - r) * (w - r)) / (0.00008 + r * 0.0006)) + 0.6 * Math.exp(-((w - r * 0.62) * (w - r * 0.62)) / (0.00006 + r * 0.0004)) + 0.35 * Math.exp(-((w - r * 0.32) * (w - r * 0.32)) / 0.00005)) * Math.exp(-r * 2.2);
        rr += 0.6 * Math.exp(-w * w / 0.0004) * ss(5.5, 2.6, c);
      }
      if (day) {
        v = dl * (0.06 + 0.05 * a * ss(0.3, 0.8, noise(xs * 6 + t * 0.1, y * 150)) + 0.06 * e + 0.04 * Math.exp(-q * 40));
        /* il riflesso scuro della montagna, rotto dalle onde */
        if (q < 0.07 && noise(xs * 40 + t * 0.3, q * 90) > 0.35 - q * 3) { v *= 0.6; }
        v += rr * 0.25 * dl; OR = v * 0.86; OG = v * 0.94; OB = v * 1.04;
      } else {
        v = 0.012 + 0.03 * a * ss(0.3, 0.8, noise(xs * 6 + t * 0.1, y * 150)) + 0.012 * e + (sereno ? 0.012 : 0.03) * Math.exp(-q * 25);
        if (sereno) { dx = xs - 0.43 + 0.01 * (a - 0.5); w = 0.006 + q * 0.2; v += Math.exp(-(dx * dx) / (w * w)) * (0.12 + 1.2 * e) * Math.exp(-q * 4); }
        OR = v * 0.6; OG = v * 0.75; OB = v * 1.1;
        /* le luci del cantiere sulla riva, che colano nell'acqua */
        for (rb = 0; rb < 3; rb++) {
          dx = xs - (0.35 + rb * 0.045 + 0.003 * (a - 0.5) * (1 + q * 30)); e = Math.exp(-(dx * dx) / 0.00002) * Math.exp(-q * 14) * (0.3 + 1.6 * Math.pow(a, 3) + rr * 3);
          OR += e * 0.45; OG += e * 0.28; OB += e * 0.1;
        }
        v = rr * (sereno ? 0.3 : 0.22); OR += v * 0.8; OG += v * 0.9; OB += v;
      }
      /* le luci del cantiere, sulla riva */
      if (!day && q < 0.006) { for (rb = 0; rb < 3; rb++) { if (Math.abs(xs - 0.35 - rb * 0.045) < 0.004) { OR += 0.9; OG += 0.55; OB += 0.2; } } }
    }
    /* lo sbuffo: acqua e neve polverizzate, che salgono e ricadono */
    if (c !== undefined && c > 2.3 && c < 12) {
      r = c - 2.3; w = 0.07 + 0.13 * sat(r / 1.3) - 0.03 * ss(3, 9, r);
      dx = (xs - 0.67 - r * 0.004) * A; dy = (y - (cHY + 0.005 - w * 0.5)) / (w * 0.55);
      q = dx * dx / Math.pow(0.018 + 0.03 * r, 2) + dy * dy;
      if (q < 2) {
        a = noise(xs * 40 - r * 0.6, y * 30 + r * 1.5);
        sp = sat(1.35 - q - 0.7 * a) * (0.5 + a) * Math.exp(-r * 0.32);
      }
    }
    return sp;
  }
  function camera3(day) {
    return function (F, t, st) {
      st = st || {};
      var K = F.memo("camera3.mappa", cameraMap), GR = F.memo("camera3.grana", grain), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
      var c = day ? undefined : st.colpo, sereno = !!st.sereno, buio = !!st.buio || day;
      var shA = c !== undefined && c > 1.2 && c < 5 ? (1 - (c - 1.2) / 3.8) : 0, sh = shA * 0.007 * Math.sin((c || 0) * 31) * (0.6 + 0.4 * Math.sin((c || 0) * 13));
      var lamp = buio ? 0 : (0.88 + 0.12 * noise(t * 1.6, 9)) * (1 - 0.35 * shA * Math.abs(Math.sin((c || 0) * 23)));
      var dl = day ? 0.85 + 0.2 * noise(t * 0.18, 7) : 0, sw = Math.sin(t * 0.5) + (c !== undefined ? 2.5 * ss(1.2, 2, c) * Math.exp(-Math.max(0, c - 2) * 0.4) * Math.sin(c * 5) : 0);
      /* la luce che entra dalla finestra: di notte poca (neve) o fredda di luna, di giorno tutta */
      var wl = day ? dl * 0.45 : (sereno ? 0.09 : 0.07);
      var Ls = [Lt(cLX, cLY, LAMP, 1.5 * lamp, 22, 0.9, 0.3)];
      var n, x, y, k, g, r, gg, b, v, e, a, q, dx, dy, d, u, z, w, sp, wr, wg, wb, pat, cross, fall;
      for (n = 0; n < F.n; n++) {
        x = X[n]; y = Y[n]; k = K[n]; g = GR[n]; r = gg = b = 0; sp = 0;
        if (k === C_WIN) {
          sp = outside(x, y, t, day, sereno, c, sh, dl); r = OR; gg = OG; b = OB;
          /* il vetro: il riflesso del lume, che trema col colpo */
          if (lamp) { dx = (x - 0.73 - sh * 2) * A; dy = y - 0.56; e = 0.02 * lamp / (1 + (dx * dx + dy * dy) * 900); r += e; gg += e * 0.6; b += e * 0.3; }
          if (shA) { e = shA * 0.012 * (0.5 + 0.5 * Math.sin(c * 47 + (x > cMX ? 1.7 : 0) + (y > cMY ? 2.9 : 0))); r += e; gg += e; b += e * 1.15; }
          /* la neve che scivola dal tetto, dopo il colpo */
          if (c !== undefined && c > 1.5 && c < 4) { fall = y - (c - 1.6) * 0.5; if (fall > -0.16 && fall < 0 && noise(x * 70, fall * 5) > 0.62 && x > 0.4 && x < 0.75) { e = 0.06 * (sereno ? 2 : 1) * (1 + fall * 6); r += e; gg += e; b += e * 1.1; } }
          R[n] = r; G[n] = gg; B[n] = b;
          if (sp) { e = sp * (day ? 0.3 : (sereno ? 0.4 : 0.3)); AR[n] += e * 0.85; AG[n] += e * 0.93; AB[n] += e * 1.05; }
          continue;
        }
        light(Ls, x, y, k === C_FLOOR ? 4 : 1);
        /* la luce della finestra, sulle cose della stanza */
        dx = Math.max(cWX0 - x, x - cWX1, 0) * A; dy = Math.max(cWY0 - y, y - cWY1, 0); d = dx + dy;
        e = wl * (0.25 + 0.75 * Math.exp(-d * 4)) + 0.003; wr = e * 0.78; wg = e * 0.9; wb = e * 1.1;
        if (day) { wr *= 1.08; wg *= 1.04; wb *= 0.98; }
        if (k === C_WALL || k === C_SKIRT) {
          v = (k === C_SKIRT ? 0.06 : 0.12) * (0.72 + 0.4 * g) * (Math.abs((x * 24) % 1 - 0.5) < 0.08 ? 0.8 : 1);
          /* l'ombra del crocifisso, dalla parte opposta al lume (o alla finestra) */
          if (Math.abs(x - 0.135) < 0.004 && y > 0.15 && y < 0.28 && !day) { v *= 0.5; }
          if (x < 0.245 && y > 0.6 && y < 0.75) { v *= 0.5 + 0.5 * ss(0.6, 0.66, y) * 0; }
          r = v * (LR + wr); gg = v * (LG + wg); b = v * (LB + wb);
        } else if (k === C_FLOOR) {
          z = 1 / (y - cFY + 0.09); a = z * 1.25; u = a - Math.floor(a);
          v = 0.15 * (0.55 + 0.45 * h2(Math.floor(a), 7)) * (0.6 + 0.5 * noise(x * 9, y * 130)); if (u < 0.08) { v *= 0.35; }
          /* la finestra stampata sul pavimento, con la croce */
          w = 1 + (y - cFY) * 2.4; u = (x - 0.6 + (y - cFY) * 0.6) / ((cWX1 - cWX0) * w) + 0.5; z = (y - 0.775) / 0.2;
          pat = ss(0, 0.08, u) * ss(1, 0.92, u) * ss(0, 0.12, z) * ss(1, 0.88, z);
          cross = 1 - 0.8 * Math.max(ss(0.035, 0.015, Math.abs(u - 0.5)), ss(0.06, 0.025, Math.abs(z - 0.5)));
          e = pat * cross * (day ? dl * 0.9 : (sereno ? 0.18 : 0.03)); if (shA) { e *= 1 + 0.2 * Math.sin(c * 31); }
          /* sotto il letto, la sedia e il comodino è buio */
          if (x < 0.29 && y < 0.92) { v *= 0.35; } if (x > 0.86 && y < 0.99) { v *= 0.55; }
          if (x > 0.33 && x < 0.44 && y < 0.98) { v *= 0.7; }
          r = v * (LR + wr * 0.6 + e * 0.85) * 1.1; gg = v * (LG + wg * 0.6 + e * 0.92) * 0.95; b = v * (LB + wb * 0.6 + e * 1.05) * 0.8;
        } else if (k === C_FRAME || k === C_SILL || k === C_ROD) {
          v = k === C_SILL ? 0.3 : 0.14; e = k === C_SILL ? wl * 1.6 : wl * 0.25;
          if (k === C_FRAME && day) { v = 0.05; }
          r = v * (LR + e * 0.85); gg = v * (LG + e * 0.92); b = v * (LB + e * 1.05);
        } else if (k === C_CURT) {
          /* le tende: pieghe che respirano; di giorno la luce le attraversa */
          a = 0.5 + 0.5 * Math.sin(x * 280 + Math.sin(t * 0.5 + y * 3) * 0.9 + sw * (y - 0.05) * 3);
          v = 0.2 * (0.3 + 0.7 * a) * ss(0.71, 0.62, y) + 0.02;
          e = wl * (day ? 1.1 : 0.9) * (x < 0.5 ? ss(0.25, 0.32, x) : ss(0.885, 0.81, x));
          r = v * (LR + wr + e * 0.9); gg = v * (LG + wg + e * 0.95); b = v * (LB + wb + e);
        } else if (k === C_BED || k === C_PILLOW) {
          /* il piumino: bianco, gonfio, con le pieghe; prende il caldo del lume e il freddo della finestra */
          q = y - bedTop(x);
          v = (k === C_PILLOW ? 0.45 : 0.42) * (0.75 + 0.3 * noise(x * 30, y * 25)) * (0.55 + 0.45 * ss(0.11, 0.0, q));
          if (k === C_BED && Math.abs(q - 0.08 - 0.01 * Math.sin(x * 30)) < 0.006) { v *= 0.6; }
          r = v * (LR + wr * 1.4); gg = v * (LG + wg * 1.4); b = v * (LB + wb * 1.4);
        } else if (k === C_BEDF || k === C_CHAIR || k === C_NIGHT || k === C_CROSS) {
          v = k === C_NIGHT ? 0.12 : 0.08; v *= 0.7 + 0.5 * g;
          if (k === C_NIGHT && y < 0.806) { v = 0.32; } if (k === C_NIGHT && Math.abs(y - 0.85) < 0.004) { v *= 0.3; }
          if (K[n - 1] !== k && k !== C_NIGHT) { v += 0.1; }
          r = v * (LR + wr) * 1.2; gg = v * (LG + wg) * 0.9; b = v * (LB + wb) * 0.65;
        } else if (k === C_CASE || k === C_HANDLE) {
          v = 0.16 * (0.7 + 0.5 * noise(x * 80, y * 80)); if (y < 0.785 && k === C_CASE) { v *= 1.6; } if (Math.abs(x - 0.36) < 0.004 || Math.abs(x - 0.405) < 0.004) { v *= 0.4; }
          if (k === C_HANDLE) { v = 0.12; }
          r = v * (LR + wr) * 1.3; gg = v * (LG + wg) * 0.9; b = v * (LB + wb) * 0.6;
        } else if (k === C_SHADE) {
          /* il paralume di stoffa: acceso, si accende anche lui */
          v = lamp ? 0.5 * lamp * (0.7 + 0.5 * ss(0.67, 0.72, y)) : 0.12 * (wl * 4 + 0.02);
          r = v; gg = v * (lamp ? 0.62 : 0.95); b = v * (lamp ? 0.3 : 1.05);
        } else if (k === C_LBASE) {
          v = 0.2; r = v * (LR * 1.5 + wr); gg = v * (LG * 1.5 + wg); b = v * (LB * 1.5 + wb);
        }
        R[n] = r; G[n] = gg; B[n] = b;
        /* nell'aria: l'alone del lume; di giorno la polvere nella luce della finestra */
        if (lamp) { halo(F, n, x, y, cLX, cLY - 0.01, LAMP, 0.6 * lamp, 0.002); halo(F, n, x, y, cLX, 0.76, LAMP, 0.25 * lamp, 0.0008); }
        if (day && y > 0.1 && x > 0.2 && x < 0.9) {
          e = Math.pow(noise(x * 70 + t * 0.15, y * 70 - t * 0.25), 14) * 0.25 * dl * Math.exp(-d * 3) + 0.012 * dl * Math.exp(-d * 6);
          AR[n] += e * 0.9; AG[n] += e * 0.95; AB[n] += e;
        }
      }
      /* fuori nevica (a cielo coperto) */
      if (!day && !sereno) { F.snow(t, { x0: cWX0, x1: cWX1, y0: cWY0, y1: cWY1, amb: 0.06, k: 0.9, wind: 0.3 }); }
    };
  }


  /* ==================================================================
     LA CAPPELLA DELLA PIEVE, «la stanza più fredda del paese». Il
     feretro su due cavalletti, quattro ceri con le fiamme che tremano,
     Marta in nero sulla sedia impagliata, la finestra alta da cui entra
     una lama di luce fredda, la croce sul muro di pietra.
     st.notte (capitolo 4): il feretro chiuso coi rami d'abete sopra,
     i ceri a metà, la finestra buia.
     ================================================================== */
  var H_WALL = 0, H_FLOOR = 1, H_WIN = 2, H_WFR = 3, H_CROSS = 4, H_STAND = 5, H_WAX = 6, H_SHEET = 7, H_BIER = 8, H_COFFIN = 9, H_BRANCH = 10, H_TREST = 11,
    H_MARTA = 12, H_MFACE = 13, H_MHAND = 14, H_CHAIR = 15, H_STRAW = 16, H_LID = 17;
  var hFY = 0.714;
  /* i ceri: x, cima del candeliere, piede, quanta cera resta (di giorno e di notte), quanto è grosso */
  var CERI = [[0.274, 0.43, hFY, 0.09, 0.035, 0.005], [0.726, 0.43, hFY, 0.09, 0.035, 0.005], [0.179, 0.55, 0.875, 0.11, 0.05, 0.0068], [0.8, 0.55, 0.875, 0.11, 0.05, 0.0068]];
  function sheetTop(x) { return 0.548 - 0.02 * Math.exp(-Math.pow((x - 0.33) / 0.022, 2)) - 0.012 * Math.exp(-Math.pow((x - 0.52) / 0.035, 2)) - 0.016 * Math.exp(-Math.pow((x - 0.675) / 0.028, 2)); }
  function chiesaMap(night) {
    return function (x, y) {
      var i, c, wax, dx, dy;
      /* Marta, di profilo, sulla sedia: il velo, la faccia, le mani in grembo */
      dx = (x - 0.905) * A; dy = y - 0.475;
      if (el(dx, dy, -0.027, 0.008, 0.007, 0.008) < 1) { return H_MFACE; }
      if (el(dx, dy, 0, 0, 0.027, 0.042) < 1) { return (dx < -0.003 && dy > -0.016) ? H_MFACE : H_MARTA; }
      if (x > 0.895 && x < 0.935 && y > 0.48 && y < 0.56 - (x - 0.895) * 0.2) { return H_MARTA; }
      if (el(x, y, 0.838, 0.702, 0.014, 0.012) < 1) { return H_MHAND; }
      if (y > 0.505 && y < 0.745 && x > 0.868 - 0.02 * ss(0.6, 0.7, y) && x < 0.958 - 0.01 * ss(0.5, 0.52, y) * 0) { return H_MARTA; }
      if (y > 0.69 && y < 0.75 && x > 0.825 && x < 0.95) { return H_MARTA; }
      if (y >= 0.75 && y < 0.868 && x > 0.822 + (y - 0.75) * 0.05 && x < 0.852 + (y - 0.75) * 0.05) { return H_MARTA; }
      if (y >= 0.862 && y < 0.876 && x > 0.818 && x < 0.866) { return H_MARTA; }
      /* la sedia impagliata */
      if (Math.abs(x - 0.971) < 0.005 && y > 0.45 && y < 0.876) { return H_CHAIR; }
      if (y > 0.745 && y < 0.757 && x > 0.86 && x < 0.976) { return H_STRAW; }
      if (Math.abs(x - 0.958) < 0.0045 && y > 0.757 && y < 0.876) { return H_CHAIR; }
      if (x > 0.955 && x < 0.976 && (Math.abs(y - 0.5) < 0.004 || Math.abs(y - 0.55) < 0.004 || Math.abs(y - 0.6) < 0.004)) { return H_CHAIR; }
      /* i ceri */
      for (i = 0; i < 4; i++) {
        c = CERI[i]; wax = night ? c[4] : c[3];
        if (Math.abs(x - c[0]) < c[5] && y > c[1] - wax && y <= c[1]) { return H_WAX; }
        if (Math.abs(x - c[0]) < c[5] * 1.9 && Math.abs(y - c[1] - 0.004) < 0.005) { return H_STAND; }
        if (Math.abs(x - c[0]) < 0.0035 + (i > 1 ? 0.001 : 0) && y > c[1] && y < c[2]) { return H_STAND; }
        if (Math.abs(x - c[0]) < 0.003 + 0.022 * ss(c[2] - 0.03, c[2], y) && y > c[2] - 0.03 && y < c[2]) { return H_STAND; }
        if (el(x, y, c[0], c[1] + (c[2] - c[1]) * 0.45, 0.008, 0.008) < 1) { return H_STAND; }
      }
      /* il feretro */
      if (night) {
        if (y > 0.5 && y < 0.54 && x > 0.29 && x < 0.71 && y > 0.535 - 0.03 * noise(x * 60, 3) - 0.008 * Math.sin(x * 140)) { return H_BRANCH; }
        if (y >= 0.535 && y < 0.56 && x > 0.275 + (0.56 - y) * 0.3 && x < 0.725 - (0.56 - y) * 0.3) { return H_LID; }
        if (y >= 0.56 && y < 0.665 && x > 0.272 + (y - 0.56) * 0.06 && x < 0.728 - (y - 0.56) * 0.06) { return H_COFFIN; }
      } else {
        if (x > 0.27 && x < 0.73 && y > sheetTop(x) && y < 0.675 + 0.008 * Math.sin(x * 70) + 0.006 * Math.sin(x * 160)) { return H_SHEET; }
      }
      if (inR(x, y, 0.28, 0.665, 0.72, 0.68)) { return H_BIER; }
      for (i = 0; i < 2; i++) {
        c = i ? 0.643 : 0.357;
        if (y > 0.68 && y < 0.815 && (seg(x, y, c - 0.04, 0.815, c + 0.035, 0.68) < 0.0045 || seg(x, y, c + 0.04, 0.815, c - 0.035, 0.68) < 0.0045)) { return H_TREST; }
      }
      /* la croce sul muro */
      if ((Math.abs(x - 0.5) < 0.007 && y > 0.1 && y < 0.34) || (Math.abs(y - 0.17) < 0.007 && Math.abs(x - 0.5) < 0.048)) { return H_CROSS; }
      /* la finestra alta, ad arco, coi piombi */
      if ((inR(x, y, 0.083, 0.125, 0.18, 0.375) || (y < 0.125 && el(x, y, 0.1315, 0.125, 0.0485, 0.05) < 1))) {
        if (Math.abs(x - 0.1315) < 0.003 || Math.abs(y - 0.215) < 0.004 || Math.abs(y - 0.3) < 0.004) { return H_WFR; }
        return H_WIN;
      }
      if ((inR(x, y, 0.073, 0.125, 0.19, 0.39) || (y < 0.125 && el(x, y, 0.1315, 0.125, 0.0585, 0.062) < 1))) { return H_WFR; }
      return y > hFY ? H_FLOOR : H_WALL;
    };
  }
  function chiesa(F, t, st) {
    st = st || {};
    var night = !!st.notte, K = F.memo(night ? "chiesa.notte" : "chiesa.giorno", chiesaMap(night)), GR = F.memo("chiesa.grana", grain), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var i, c, Ls = [], FL = [], fl, fx, fy, wax, day = night ? 0.12 : 1, br, breath;
    for (i = 0; i < 4; i++) {
      c = CERI[i]; wax = night ? c[4] : c[3]; fl = 0.75 + 0.25 * noise(t * 3.1 + i * 7, i) * (0.85 + 0.15 * noise(t * 9, i + 3));
      fx = c[0] + 0.0025 * Math.sin(t * 2.3 + i * 2) * (0.5 + noise(t * 1.3, i + 9)); fy = c[1] - wax - 0.016;
      FL.push([fx, fy, fl, c[5]]);
      Ls.push(Lt(fx, fy, CANDLE, (i > 1 ? 0.8 : 0.6) * fl, i > 1 ? 40 : 48));
    }
    br = 0.6 + 0.4 * FL[3][2];
    breath = (t * 0.45) % 3; breath = breath < 1.8 ? breath : -1;
    var n, x, y, k, g, r, gg, b, v, e, a, q, dx, dy, d, u, z, along, across, w, beam, dust, wr, wg, wb;
    var bx0 = 0.135, by0 = 0.26, bdx = 0.3, bdy = 0.29, bl = Math.sqrt(bdx * bdx * A * A + bdy * bdy), dl = 0.85 + 0.15 * noise(t * 0.25, 4);
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; g = GR[n]; r = gg = b = 0;
      light(Ls, x, y, k === H_FLOOR ? 3 : 1);
      /* la lama della finestra: di giorno fredda e piena, di notte un filo di luna */
      dx = (x - bx0) * A; dy = y - by0; along = (dx * bdx * A + dy * bdy) / bl; across = (dx * bdy - dy * bdx * A) / bl;
      w = 0.035 + along * 0.12; beam = along > 0 ? Math.exp(-(across * across) / (w * w)) * ss(0, 0.06, along) * ss(0.5, 0.38, along) / (1 + along * 1.2) * day * dl : 0;
      dx = Math.max(0.083 - x, x - 0.18, 0) * A; dy = Math.max(0.08 - y, y - 0.375, 0); e = 0.05 * day * Math.exp(-(dx + dy) * 6) + 0.004 + 0.006 * day;
      wr = (beam * 0.5 + e) * 0.78; wg = (beam * 0.5 + e) * 0.9; wb = (beam * 0.5 + e) * 1.12;
      if (k === H_WALL) {
        /* la pietra: corsi di conci, la malta scura */
        q = y / 0.058; a = q - Math.floor(q); u = (x + (Math.floor(q) % 2) * 0.055) / 0.11; z = u - Math.floor(u);
        v = 0.075 * (0.6 + 0.6 * g) * (0.8 + 0.4 * h2(Math.floor(u), Math.floor(q)));
        if (a < 0.1 || z < 0.05) { v *= 0.35; }
        if (Math.abs(x - 0.512) < 0.006 && y > 0.11 && y < 0.35) { v *= 0.5; }
        r = v * (LR + wr); gg = v * (LG + wg) * 0.97; b = v * (LB + wb) * 1.02;
      } else if (k === H_FLOOR) {
        /* le lastre in prospettiva, lucide: i ceri ci si specchiano */
        z = 1 / (y - hFY + 0.05); u = (x - 0.5) * z * 0.9; q = z * 0.5;
        a = (Math.floor(u) + Math.floor(q)) % 2 ? 1 : 0.4; v = 0.12 * a * (0.7 + 0.5 * g);
        if (Math.abs(u - Math.round(u)) < 0.03 || Math.abs(q - Math.round(q)) < 0.04) { v *= 0.5; }
        if (y < 0.83 && x > 0.3 && x < 0.7) { v *= 0.6; }
        r = v * (LR + wr); gg = v * (LG + wg); b = v * (LB + wb);
        for (i = 0; i < 4; i++) {
          c = CERI[i]; if (y < c[2]) { continue; }
          dx = x - FL[i][0] + 0.004 * (noise(y * 60, t) - 0.5); e = Math.exp(-(dx * dx) / 0.00008) * Math.exp(-(y - c[2]) * 14) * 0.5 * FL[i][2] * (0.4 + 0.6 * noise(x * 50, z * 3));
          r += e; gg += e * 0.6; b += e * 0.26;
        }
        e = beam * 0.05 * a; r += e * 0.8; gg += e * 0.9; b += e;
      } else if (k === H_WIN) {
        if (night) { v = 0.02 + 0.012 * noise(x * 30, y * 20); r = v * 0.5; gg = v * 0.7; b = v * 1.2; if (h2(Math.floor(x * C), Math.floor(y * F.rows) + 3) > 0.93) { r += 0.06; gg += 0.07; b += 0.09; } }
        else { v = dl * (0.55 + 0.35 * fbm(x * 12 + t * 0.03, y * 10)); r = v * 0.86; gg = v * 0.95; b = v * 1.08; }
      } else if (k === H_WFR) {
        v = 0.1 * (0.7 + 0.5 * g); e = day * 0.3 * dl; r = v * (LR + e * 0.8); gg = v * (LG + e * 0.9); b = v * (LB + e);
      } else if (k === H_CROSS) {
        v = 0.06 + (K[n - 1] !== k ? 0.12 : 0) + (K[n - C] !== k ? 0.08 : 0); r = v * (LR + wr) * 1.2; gg = v * (LG + wg) * 0.85; b = v * (LB + wb) * 0.6;
      } else if (k === H_STAND) {
        /* il ferro dei candelieri: scuro, un filo dove prende la fiamma */
        v = 0.06 + (K[n - 1] !== k || K[n + 1] !== k ? 0.15 : 0); r = v * LR * 1.1; gg = v * LG; b = v * LB;
      } else if (k === H_WAX) {
        /* la cera: chiara, più calda in cima, dove la fiamma la scalda */
        v = 0.5 * (0.8 + 0.3 * g); r = v * (LR * 0.6 + wr) + 0.05; gg = v * (LG * 0.6 + wg) + 0.03; b = v * (LB * 0.6 + wb) + 0.012;
        if (K[n - C] !== k) { r += 0.4; gg += 0.24; b += 0.08; }
      } else if (k === H_SHEET) {
        /* il lenzuolo: bianco, con le pieghe; la lama della finestra ci batte sopra */
        q = y - sheetTop(x);
        v = 0.42 * (0.75 + 0.3 * noise(x * 40, y * 30)) * (1 - 2.2 * q) * (0.8 + 0.2 * Math.sin(x * 70 + y * 30));
        if (q < 0.008) { v *= 1.25; }
        r = v * (LR + wr * 2.2); gg = v * (LG + wg * 2.2); b = v * (LB + wb * 2.2);
      } else if (k === H_BIER || k === H_TREST || k === H_COFFIN || k === H_LID) {
        v = (k === H_LID ? 0.16 : (k === H_COFFIN ? 0.08 : 0.06)) * (0.7 + 0.6 * g);
        if (k === H_COFFIN && (Math.abs(x - 0.5) < 0.004 && y > 0.58 && y < 0.64 || Math.abs(y - 0.6) < 0.004 && Math.abs(x - 0.5) < 0.016)) { v = 0.35; }
        if (k === H_COFFIN && Math.abs(y - 0.61) < 0.006 && (Math.abs(x - 0.32) < 0.012 || Math.abs(x - 0.68) < 0.012)) { v = 0.4; }
        if (K[n - C] !== k && k !== H_TREST) { v *= 2; }
        r = v * (LR + wr) * 1.2; gg = v * (LG + wg) * 0.85; b = v * (LB + wb) * 0.6;
      } else if (k === H_BRANCH) {
        /* i rami d'abete: aghi scuri, qualche punta che prende la fiamma */
        a = noise(x * 160, y * 120); v = 0.05 * (0.4 + a) + (a > 0.75 ? 0.08 : 0);
        r = v * LR * 0.7; gg = v * LG * 1.2; b = v * LB * 0.8;
      } else if (k === H_MARTA || k === H_CHAIR) {
        /* Marta in nero: il filo caldo del cero davanti a lei, il freddo della finestra dietro */
        v = 0.012 * (0.7 + 0.6 * g); r = v * LR; gg = v * LG; b = v * LB;
        if (K[n - 1] !== k && K[n - 1] !== H_MFACE && K[n - 1] !== H_MHAND) { e = 0.22 * br; r += e; gg += e * 0.6; b += e * 0.28; }
        if (K[n - C] !== k && K[n - C] !== H_MFACE) { e = 0.08 * br; r += e; gg += e * 0.6; b += e * 0.28; }
        r += 0.004; gg += 0.005; b += 0.009;
      } else if (k === H_MFACE || k === H_MHAND) {
        v = 0.35 * (0.8 + 0.3 * g); r = v * LR * 1.1; gg = v * LG * 0.95; b = v * LB * 0.9;
        if (K[n - 1] !== k) { r += 0.08 * br; gg += 0.05 * br; b += 0.02 * br; }
      } else if (k === H_STRAW) {
        v = 0.15 * (0.6 + 0.8 * noise(x * 200, y * 40)); r = v * LR * 1.2; gg = v * LG; b = v * LB * 0.5;
      }
      R[n] = r; G[n] = gg; B[n] = b;
      /* ---- nell'aria: le fiamme, i loro aloni; la polvere nella lama; il fiato di Marta ---- */
      a = k === H_MARTA || k === H_MFACE || k === H_CHAIR ? 0.4 : 1;
      for (i = 0; i < 4; i++) {
        dx = (x - FL[i][0]) * A; dy = y - FL[i][1];
        q = dx * dx / (FL[i][3] * FL[i][3] * 0.8) + (dy + 0.004) * (dy + 0.004) / 0.00014 * (dy < 0 ? 0.6 : 1.4);
        if (q < 1) { e = (2.6 + 2 * (1 - q)) * FL[i][2]; R[n] += e; G[n] += e * (0.62 + 0.3 * (1 - q)); B[n] += e * (0.22 + 0.4 * (1 - q)); }
        e = (i > 1 ? 0.6 : 0.45) * FL[i][2] * 0.0009 / (dx * dx + dy * dy + 0.0009) * a; AR[n] += e; AG[n] += e * 0.6; AB[n] += e * 0.26;
      }
      if (beam > 0.01) { dust = 0.4 + 1.2 * Math.pow(noise(x * 60 + t * 0.12, y * 60 - t * 0.2), 6) * 3; e = beam * 0.06 * dust; AR[n] += e * 0.8; AG[n] += e * 0.9; AB[n] += e * 1.1; }
      if (breath >= 0 && x > 0.8 && x < 0.89 && y > 0.45 && y < 0.53) {
        dx = (x - (0.875 - breath * 0.035)) * A; dy = y - (0.49 - breath * 0.01); e = 0.05 * Math.exp(-(dx * dx + dy * dy) / (0.00006 + breath * 0.0002)) * ss(1.8, 0.4, breath) * noise(x * 80, y * 80 + t);
        AR[n] += e * 0.9; AG[n] += e * 0.9; AB[n] += e;
      }
    }
  }


  /* ==================================================================
     LA TELEFONATA A MILANO. Ada di spalle nella cabina di legno e
     vetro, la cornetta all'orecchio, il filo che dondola, la lampadina
     della cabina; di là, nella sala, il quadro del centralino con la
     lampadina di Milano che batte, e Olga con la cuffia che ascolta.
     ================================================================== */
  var T_WALL = 0, T_CAB = 1, T_SIGN = 2, T_INW = 3, T_BULB = 4, T_PHONE = 5, T_BELL = 6, T_DIAL = 7, T_HOOK = 8, T_ADA = 9, T_RECV = 10, T_MULL = 11,
    T_QUAD = 12, T_QLAMP = 13, T_QJACK = 14, T_BANCO = 15, T_BTOP = 16, T_WIN = 17, T_WFR = 18, T_FLOOR = 19, T_SHELF = 20;
  var tGX0 = 0.09, tGX1 = 0.5, tGY0 = 0.14, tGY1 = 0.93;
  function chiamataMap(x, y) {
    var dx, dy, d, a;
    /* dentro la cabina */
    if (inR(x, y, tGX0, tGY0, tGX1, tGY1)) {
      if (seg(x, y, 0.302, 0.57, 0.31, 0.645) < 0.0085) { return T_RECV; }
      if (seg(x, y, 0.312, 0.648, 0.37, 0.7) < 0.018) { return T_ADA; }
      if (adaAt(x, y, 0.26, 1.05, 0.56)) { return T_ADA; }
      if (Math.abs(y - 0.36) < 0.006) { return T_MULL; }
      if (el(x, y, 0.3, 0.17, 0.011, 0.013) < 1) { return T_BULB; }
      if (Math.abs(x - 0.3) < 0.002 && y < 0.16) { return T_HOOK; }
      dx = (x - 0.42) * A; dy = y - 0.45; d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.034) { return d < 0.012 ? T_PHONE : (Math.floor((Math.atan2(dy, dx) + PI) / (PI / 5)) % 2 === 0 && d > 0.018 && d < 0.03 ? T_HOOK : T_DIAL); }
      if (el(x, y, 0.398, 0.35, 0.016, 0.017) < 1 || el(x, y, 0.442, 0.35, 0.016, 0.017) < 1) { return T_BELL; }
      if (inR(x, y, 0.37, 0.37, 0.47, 0.57)) { return T_PHONE; }
      if (inR(x, y, 0.36, 0.4, 0.37, 0.46)) { return T_HOOK; }
      return T_INW;
    }
    /* la cabina, di fuori: il legno, la targa */
    if (inR(x, y, 0.03, 0.035, 0.55, 1)) { return inR(x, y, 0.12, 0.06, 0.46, 0.11) ? T_SIGN : T_CAB; }
    /* la finestrella con la neve */
    if (inR(x, y, 0.9, 0.53, 0.985, 0.7)) { return (Math.abs(x - 0.9425) < 0.004 || Math.abs(y - 0.615) < 0.005 || x < 0.906 || x > 0.979 || y < 0.538 || y > 0.692) ? T_WFR : T_WIN; }
    /* il banco */
    if (inR(x, y, 0.57, 0.786, 1, 0.8)) { return T_BTOP; }
    if (inR(x, y, 0.58, 0.8, 1, 1)) { return T_BANCO; }
    a = olgaAt(x, y, 0.76, 0.555, 1.5, true, false); if (a) { return a; }
    /* il quadro */
    if (inR(x, y, 0.6, 0.1, 0.985, 0.46)) {
      if (x < 0.61 || x > 0.975 || y < 0.11 || y > 0.45) { return T_SHELF; }
      dx = (x - 0.637) / 0.0455; dy = (y - 0.16) / 0.075;
      if (Math.abs(dx - Math.round(dx)) < 0.2 && Math.abs(dy - Math.round(dy)) < 0.16 && dx > -0.4 && dx < 7.4 && dy > -0.4 && dy < 3.4) { return T_QLAMP; }
      if (Math.abs(dx - Math.round(dx)) < 0.14 && Math.abs(dy - 0.36 - Math.round(dy - 0.36)) < 0.08 && dx > -0.4 && dx < 7.4 && dy > 0 && dy < 3.7) { return T_QJACK; }
      return T_QUAD;
    }
    return y > 0.9 ? T_FLOOR : T_WALL;
  }
  function telefonata(F, t, st) {
    st = st || {};
    var K = F.memo("m_chiamata.mappa", chiamataMap), GR = F.memo("m_chiamata.grana", grain), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var bf = 0.9 + 0.1 * noise(t * 2.2, 4), lf = 0.92 + 0.08 * noise(t * 1.6, 8), sw = Math.sin(t * 1.3) * 0.012 + Math.sin(t * 2.1) * 0.004;
    var lx = 0.72 + 0.006 * Math.sin(t * 0.8), ly = 0.06;
    var Lin = [Lt(0.3, 0.172, LAMP, 1.5 * bf, 16, 0, 1)], Lout = [Lt(lx, ly + 0.01, LAMP, 1.6 * lf, 9, 0.9, 0.25)];
    var mil = Math.floor(t * 2.5) % 2 === 0 ? 1 : 0;
    var n, x, y, k, g, r, gg, b, v, e, a, q, dx, dy, d, j, yc, w, on, li, lj, inside, rm, cxq;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; g = GR[n]; r = gg = b = 0;
      inside = inR(x, y, tGX0, tGY0, tGX1, tGY1);
      light(inside ? Lin : Lout, x, y, 1);
      if (!inside) { dx = (x - 0.3) * A; dy = y - 0.5; e = 0.12 * bf / (1 + (dx * dx + dy * dy) * 10) * ss(0.48, 0.6, x); LR += e; LG += e * 0.66; LB += e * 0.34; }
      if (k === T_WALL || k === T_FLOOR) {
        v = (k === T_FLOOR ? 0.1 : 0.09) * (0.7 + 0.5 * g); r = v * LR; gg = v * LG * 0.92; b = v * LB * 0.8;
      } else if (k === T_CAB || k === T_MULL) {
        /* il legno della cabina: le cornici, i pannelli */
        v = 0.12 * (0.6 + 0.7 * g); if (Math.abs(x - 0.06) < 0.004 || Math.abs(x - 0.52) < 0.004 || Math.abs(y - 0.95) < 0.004) { v *= 0.4; }
        if (k === T_MULL) { v = 0.1; }
        if (x > tGX1 && x < tGX1 + 0.006 || y > tGY1 && y < tGY1 + 0.008) { v = 0.3; }
        e = k === T_MULL ? 0.6 * bf : 0;
        r = v * (LR + e) * 1.15; gg = v * (LG + e * 0.66) * 0.85; b = v * (LB + e * 0.34) * 0.55;
      } else if (k === T_SIGN) {
        v = 0.5; if (Math.abs(y - 0.085) < 0.008 && x > 0.15 && x < 0.43 && Math.floor(x * C) % 3 !== 1) { v = 0.08; } if (y < 0.066 || y > 0.104) { v = 0.15; }
        r = v * (LR + 0.03); gg = v * (LG + 0.025); b = v * (LB + 0.02);
      } else if (k === T_INW || k === T_HOOK) {
        /* l'interno: perline di legno, calde sotto la lampadina */
        v = 0.11 * (0.6 + 0.6 * g); if (Math.abs((x * 40) % 1 - 0.5) > 0.42) { v *= 0.45; }
        if (k === T_HOOK) { v = 0.25; }
        /* l'ombra di Ada sul fondo, e quella della cassetta */
        if (x > 0.2 && x < 0.34 && y > 0.68) { v *= 0.5; }
        if (x > 0.47 && x < 0.49 && y > 0.38 && y < 0.58) { v *= 0.5; }
        r = v * LR * 1.15; gg = v * LG * 0.85; b = v * LB * 0.55;
      } else if (k === T_BULB) { v = 6 * bf; r = v; gg = v * 0.8; b = v * 0.45; }
      else if (k === T_PHONE || k === T_BELL || k === T_DIAL) {
        /* l'apparecchio nero: le campane di nichel, il disco */
        v = k === T_BELL ? 0.4 : (k === T_DIAL ? 0.3 : 0.05);
        if (k === T_PHONE && K[n - 1] !== k && K[n - 1] !== T_DIAL) { v = 0.25; }
        if (k === T_BELL && K[n - C] !== k) { v = 0.8; }
        r = v * LR; gg = v * LG; b = v * LB * 1.2;
      } else if (k === T_ADA || k === T_RECV) {
        /* Ada controluce: nera, la lampadina le accende il cappello e la spalla, un filo di freddo dalla sala */
        v = 0.006; r = v; gg = v; b = v * 1.3;
        if (K[n - C] !== T_ADA && K[n - C] !== T_RECV) { e = 0.35 * bf; r += e; gg += e * 0.64; b += e * 0.3; }
        if (K[n + 1] !== T_ADA && K[n + 1] !== T_RECV) { e = 0.18 * bf * ss(1, 0.6, y); r += e; gg += e * 0.64; b += e * 0.3; }
        if (K[n - 1] !== T_ADA && K[n - 1] !== T_RECV) { r += 0.06 * bf; gg += 0.04 * bf; b += 0.02 * bf; }
        e = 0.02 * ss(0.62, 0.5, y) * (0.6 + 0.6 * noise(x * 70, y * 70)); r += e; gg += e * 0.62; b += e * 0.3;
        if (k === T_RECV) { r += 0.03; gg += 0.025; b += 0.02; if (K[n - 1] !== T_RECV) { r += 0.15; gg += 0.1; b += 0.06; } }
      } else if (k === T_QUAD || k === T_QLAMP || k === T_QJACK || k === T_SHELF) {
        li = Math.round((x - 0.637) / 0.0455); lj = Math.round((y - 0.16) / 0.075); li = li < 0 ? 0 : (li > 7 ? 7 : li); lj = lj < 0 ? 0 : (lj > 3 ? 3 : lj);
        on = (li === 5 && lj === 1) ? mil : (h2(li * 3 + lj * 11, Math.floor(t * 0.4 + h2(li, lj) * 3)) > 0.975 ? 1 : 0);
        dx = (x - 0.637 - li * 0.0455) * A; dy = y - 0.16 - lj * 0.075; d = dx * dx + dy * dy;
        if (k === T_QLAMP) { v = on ? 2.3 : 0.08; r = on ? v : v * (LR + 0.04); gg = on ? v * 0.58 : v * (LG + 0.04); b = on ? v * 0.18 : v * (LB + 0.04); }
        else {
          v = k === T_SHELF ? 0.2 : (k === T_QJACK ? 0.3 : 0.07 * (0.7 + 0.6 * g)); e = on * 0.6 / (1 + d * 2500);
          r = v * (LR * 0.8 + e); gg = v * (LG * 0.8 + e * 0.6); b = v * (LB * 0.8 + e * 0.2);
        }
        if (on) { halo(F, n, x, y, 0.637 + li * 0.0455, 0.16 + lj * 0.075, AMBc, 0.55, 0.0001); }
      } else if (k === T_BTOP || k === T_BANCO) {
        v = k === T_BTOP ? 0.35 : 0.12 * (0.6 + 0.6 * g); if (k === T_BANCO && (x * 26) % 1 < 0.1) { v *= 0.4; }
        r = v * LR * 1.2; gg = v * LG * 0.85; b = v * LB * 0.55;
      } else if (k === T_WIN) {
        v = 0.03 + 0.02 * noise(x * 30, y * 20); r = v * 0.55; gg = v * 0.72; b = v * 1.1;
      } else if (k === T_WFR) {
        v = 0.1; r = v * LR; gg = v * LG; b = v * LB;
      } else if (k >= OL_BODY && k <= OL_MIC) {
        /* Olga che ascolta: la faccia sotto la lampada, la cuffia */
        v = k === OL_FACE ? 0.45 : (k === OL_EYE ? 0.05 : (k === OL_CUF ? 0.08 : (k === OL_MIC ? 0.25 : 0.07 * (0.7 + 0.6 * g))));
        if (k === OL_BODY && Math.abs(x - 0.76) < 0.05 && y > 0.66) { v = 0.18 * (0.8 + 0.4 * g); }
        r = v * LR * 1.1; gg = v * LG * 0.95; b = v * LB * 0.85;
        rm = rim(K, n, OL_BODY, OL_MIC);
        if (k === OL_CUF && (K[n - C] !== k || rm[0])) { e = 0.5 * lf; r += e; gg += e * 0.7; b += e * 0.45; }
        if (k === OL_BODY && K[n - C] !== k) { e = 0.2 * lf; r += e; gg += e * 0.66; b += e * 0.34; }
        e = rm[1] * 0.08 * mil; r += e; gg += e * 0.58; b += e * 0.18;
      }
      /* il filo della cornetta: scende dalla mano, fa la pancia, risale all'apparecchio; dondola */
      if (inside && x > 0.305 && x < 0.385 && y > 0.55 && k !== T_RECV) {
        j = (x - 0.31) / (0.375 - 0.31); j = sat(j - sw * Math.sin(j * PI) * 6);
        yc = mix(0.65, 0.56, j) + Math.sin(j * PI) * (0.1 + sw * 1.5); w = 0.006 + 0.016 * Math.abs(Math.cos(j * PI));
        if (Math.abs(y - yc) < w && j > 0 && j < 1) { v = 0.06 + 0.3 * bf * ss(0.75, 0.6, y) + ((Math.floor(x * C * 2 + y * F.rows) % 2) ? 0.04 : 0); r = v * 1.2; gg = v * 0.85; b = v * 0.55; }
      }
      /* il cordone dal quadro alla cuffia di Olga */
      if (!inside && x > 0.79 && x < 0.86 && y > 0.27 && y < 0.6) {
        j = (y - 0.27) / 0.33; cxq = mix(0.855, 0.795, j) + Math.sin(j * PI) * 0.02 + sw * 0.2 * Math.sin(j * PI);
        if (Math.abs(x - cxq) < 0.0035 && (k === T_QUAD || k === T_QJACK || k === T_WALL || k === T_SHELF)) { v = 0.25; r = v * LR; gg = v * LG * 0.9; b = v * LB * 0.8; }
      }
      /* il vetro della cabina: un riflesso di traverso, appena */
      if (inside) { e = Math.pow(sat(Math.sin((x * A * 1.2 + y) * 18 + 0.4)), 20) * 0.03 * lf; r = r * 0.9 + e; gg = gg * 0.9 + e * 0.85; b = b * 0.9 + e * 0.75; }
      R[n] = r; G[n] = gg; B[n] = b;
      /* nell'aria: la lampadina nella cabina, la lampada della sala */
      a = k === T_ADA || k === T_RECV ? 0.15 : 1;
      if (inside) { halo(F, n, x, y, 0.3, 0.172, LAMP, 0.9 * bf * a, 0.0015); }
      else { halo(F, n, x, y, lx, ly + 0.01, LAMP, 0.8 * lf, 0.0008); shaft(F, n, x, y, lx, ly + 0.015, LAMP, 0.05 * lf, 0.5, 0.6 + 0.8 * noise(x * 5 - t * 0.04, y * 6)); }
    }
    /* la lampada della sala, e la neve nella finestrella */
    F.snow(t, { x0: 0.906, x1: 0.979, y0: 0.538, y1: 0.692, amb: 0.06, k: 0.8 });
  }

  /* ==================================================================
     LO STANZINO DEL CENTRALINO, di notte. Il quadro di noce con le
     righe di prese e lampadine (qualcuna batte in ambra), i cordoni,
     la cuffia al gancio, la sedia girevole, la pendola col pendolo,
     una lampada che fa un cono caldo sul quadro.
     st.cuffia: la cuffia non è più al gancio (ce l'ha Ada in testa).
     ================================================================== */
  var Z_WALL = 0, Z_FLOOR = 1, Z_FRAME = 2, Z_PANEL = 3, Z_LAMP4 = 4, Z_TAG = 5, Z_JACK = 6, Z_LAMP16 = 7, Z_SHELF = 8, Z_PLUG = 9, Z_LEG = 10, Z_HOOK = 11, Z_CUF = 12,
    Z_CASE = 13, Z_FACE = 14, Z_CGLASS = 15, Z_CHAIR = 16, Z_SEAT = 17, Z_CABLE = 18;
  var ZL = [0.125, 0.256, 0.387, 0.518], zFY = 0.846, zPX = 0.857, zPY = 0.37;
  function centralinoMap(x, y) {
    var i, dx, dy, d, q;
    /* la sedia girevole */
    if (el(x, y, 0.357, 0.65, 0.065, 0.055) < 1 && y < 0.71) { return Z_CHAIR; }
    if (el(x, y, 0.357, 0.768, 0.09, 0.022) < 1) { return Z_SEAT; }
    if (Math.abs(x - 0.357) < 0.006 && y > 0.7 && y < 0.87) { return Z_CHAIR; }
    if (y > 0.86 && y < 0.93 && (seg(x, y, 0.357, 0.865, 0.28, 0.905) < 0.006 || seg(x, y, 0.357, 0.865, 0.435, 0.905) < 0.006 || seg(x, y, 0.357, 0.865, 0.357, 0.925) < 0.006)) { return Z_CHAIR; }
    /* la cuffia al gancio */
    if (inR(x, y, 0.7, 0.35, 0.73, 0.362)) { return Z_HOOK; }
    /* la pendola */
    if (inR(x, y, 0.775, 0.145, 0.94, 0.162)) { return Z_CASE; }
    if (inR(x, y, 0.786, 0.162, 0.93, 0.355)) {
      dx = (x - zPX) * A; dy = y - 0.26; d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.05) { return Z_FACE; }
      return Z_CASE;
    }
    if (inR(x, y, 0.806, 0.355, 0.909, 0.62)) { return inR(x, y, 0.818, 0.368, 0.897, 0.6) ? Z_CGLASS : Z_CASE; }
    if (inR(x, y, 0.8, 0.62, 0.915, 0.634)) { return Z_CASE; }
    /* il quadro di noce */
    if (inR(x, y, 0.036, 0.125, 0.63, 0.52)) {
      if (!inR(x, y, 0.06, 0.143, 0.607, 0.464)) { return Z_FRAME; }
      for (i = 0; i < 4; i++) {
        if (el(x, y, ZL[i], 0.18, 0.009, 0.012) < 1) { return Z_LAMP4; }
        if (inR(x, y, ZL[i] - 0.045, 0.207, ZL[i] + 0.045, 0.224)) { return Z_TAG; }
        if (el(x, y, ZL[i], 0.25, 0.007, 0.008) < 1) { return Z_JACK; }
      }
      for (i = 0; i < 8; i++) {
        dx = 0.101 + i * 0.0667;
        if (el(x, y, dx, 0.305, 0.007, 0.01) < 1 || el(x, y, dx, 0.395, 0.007, 0.01) < 1) { return Z_LAMP16; }
        if (el(x, y, dx, 0.34, 0.005, 0.007) < 1 || el(x, y, dx, 0.43, 0.005, 0.007) < 1) { return Z_JACK; }
      }
      return Z_PANEL;
    }
    /* la mensola con le spine, e la cassa sotto */
    for (i = 0; i < 8; i++) { if (i !== 5 && Math.abs(x - 0.107 - i * 0.0667) < 0.005 && y > 0.48 && y < 0.52) { return Z_PLUG; } }
    if (inR(x, y, 0.019, 0.517, 0.648, 0.532)) { return Z_SHELF; }
    if (inR(x, y, 0.036, 0.532, 0.63, 0.636)) { return Z_FRAME; }
    if (y >= 0.636 && y < zFY && (Math.abs(x - 0.06) < 0.006 || Math.abs(x - 0.607) < 0.006)) { return Z_LEG; }
    return y > zFY ? Z_FLOOR : Z_WALL;
  }
  function centralino(F, t, st) {
    st = st || {};
    var K = F.memo("centralino.mappa", centralinoMap), GR = F.memo("centralino.grana", grain), R = F.R, G = F.G, B = F.B, X = F.X, Y = F.Y, AR = F.AR, AG = F.AG, AB = F.AB, C = F.cols;
    var lf = 0.92 + 0.08 * noise(t * 1.4, 2), sw = Math.sin(t * 0.7) * 0.008, lx = 0.33 + sw, ly = 0.07, pa = Math.sin(t * PI) * 0.26;
    var bx = zPX + Math.sin(pa) * 0.2 / A, by = zPY + Math.cos(pa) * 0.2, cuf = !st.cuffia, csw = Math.sin(t * 0.9) * 0.008;
    var Ls = [Lt(lx, ly + 0.012, LAMP, 2.2 * lf, 7, 0.75, 0.15), Lt(1.02, 0.55, LAMP, 0.35, 4)];
    var on4 = [], i, a4;
    for (i = 0; i < 4; i++) { on4.push(h2(i * 5 + 3, Math.floor(t * 0.8 + h2(i + 2, 1) * 4)) > 0.8 ? 1 : 0); }
    var am = Math.floor(t) * PI / 30 - PI / 2, mm = -PI / 2 - 0.09 + t * 0.0003, hh = -PI / 2 - 0.02;
    var n, x, y, k, g, r, gg, b, v, e, a, q, dx, dy, d, j, w, on, cx, li, lj, wx, z, u;
    for (n = 0; n < F.n; n++) {
      x = X[n]; y = Y[n]; k = K[n]; g = GR[n]; r = gg = b = 0;
      /* la lampada: il filo, il piatto smaltato, la lampadina */
      if (y < 0.09 && Math.abs(x - lx) < 0.06) {
        wx = mix(0.33, lx, y / 0.06);
        if (y < 0.06 && Math.abs(x - wx) < 0.003) { k = 90; }
        else if (y >= 0.055 && y < 0.078 && Math.abs(x - lx) < 0.01 + (y - 0.055) * 1.6) { k = 91; }
        else if (y >= 0.078 && y < 0.088 && Math.abs(x - lx) < 0.008) { k = 92; }
      }
      /* la cuffia, il microfono a cornetto, il filo che pende */
      if (cuf && x > 0.64 && x < 0.79 && y > 0.36 && y < 0.72) {
        dx = (x - 0.714) * A; dy = y - 0.44;
        q = el(dx, dy, 0, 0, 0.036, 0.075);
        if ((q < 1 && q > 0.5 && dy < 0.01) || el(x, y, 0.674, 0.48, 0.011, 0.024) < 1 || el(x, y, 0.755, 0.48, 0.011, 0.024) < 1) { k = 80; }
        else if (seg(x, y, 0.674, 0.5, 0.682, 0.565) < 0.0035 || el(x, y, 0.686, 0.575, 0.011, 0.012) < 1) { k = 81; }
        else if (y > 0.5) { j = (y - 0.5) / 0.2; cx = 0.758 + Math.sin(j * PI) * (0.025 + csw) - j * 0.03; if (Math.abs(x - cx) < 0.003 && j < 1) { k = 82; } }
      }
      /* il pendolo, dietro il vetro */
      if (k === Z_CGLASS && (seg(x, y, zPX, zPY, bx, by) < 0.0028 || el(x, y, bx, by, 0.017, 0.016) < 1)) { k = 83; }
      light(Ls, x, y, k === Z_FLOOR ? 3 : 1);
      if (k === Z_WALL) {
        v = 0.055 * (0.7 + 0.5 * g); if (Math.abs((x * 18) % 1 - 0.5) > 0.46) { v *= 0.6; }
        /* l'ombra del quadro e della pendola sul muro */
        if (x > 0.63 && x < 0.66 && y > 0.14 && y < 0.64) { v *= 0.5; }
        if (x > 0.93 && x < 0.955 && y > 0.16 && y < 0.64) { v *= 0.5; }
        r = v * LR; gg = v * LG * 0.9; b = v * LB * 0.8;
      } else if (k === Z_FLOOR) {
        z = 1 / (y - zFY + 0.07); a = z * 1.1; u = a - Math.floor(a);
        v = 0.1 * (0.6 + 0.5 * g); if (u < 0.08) { v *= 0.4; } if (x > 0.27 && x < 0.45 && y < 0.94) { v *= 0.5; } if (x < 0.64 && y < 0.88) { v *= 0.6; }
        r = v * LR; gg = v * LG * 0.85; b = v * LB * 0.65;
      } else if (k === Z_FRAME || k === Z_PANEL || k === Z_SHELF || k === Z_LEG) {
        /* il noce: venato, la cornice che prende la lampada sullo spigolo */
        v = (k === Z_PANEL ? 0.06 : 0.14) * (0.6 + 0.7 * g);
        if (k === Z_SHELF) { v = K[n - C] !== k ? 0.45 : 0.15; }
        if (k === Z_FRAME && y > 0.532 && Math.abs((x * 12) % 1 - 0.5) > 0.47) { v *= 0.4; }
        /* le lampadine accese scaldano il legno intorno */
        e = 0;
        if (k === Z_PANEL) {
          for (i = 0; i < 4; i++) { if (on4[i]) { dx = (x - ZL[i]) * A; dy = y - 0.18; e += 0.6 / (1 + (dx * dx + dy * dy) * 2500); } }
          li = Math.round((x - 0.101) / 0.0667); lj = y < 0.35 ? 0 : 1; li = li < 0 ? 0 : (li > 7 ? 7 : li);
          if (h2(li * 7 + lj * 13, Math.floor(t * 0.7 + h2(li + lj * 5, 1) * 4)) > 0.88) { dx = (x - 0.101 - li * 0.0667) * A; dy = y - (lj ? 0.395 : 0.305); e += 0.5 / (1 + (dx * dx + dy * dy) * 2500); }
        }
        r = v * (LR + e) * 1.15; gg = v * (LG + e * 0.6) * 0.82; b = v * (LB + e * 0.2) * 0.55;
      } else if (k === Z_LAMP4 || k === Z_LAMP16) {
        if (k === Z_LAMP4) { li = Math.round((x - 0.125) / 0.131); li = li < 0 ? 0 : (li > 3 ? 3 : li); on = on4[li]; }
        else { li = Math.round((x - 0.101) / 0.0667); lj = y < 0.35 ? 0 : 1; li = li < 0 ? 0 : (li > 7 ? 7 : li); on = h2(li * 7 + lj * 13, Math.floor(t * 0.7 + h2(li + lj * 5, 1) * 4)) > 0.88 ? 1 : 0; }
        v = on ? 2.4 : 0.1; r = on ? v : v * (LR + 0.03); gg = on ? v * 0.58 : v * (LG + 0.03); b = on ? v * 0.18 : v * (LB + 0.03);
        if (on) { halo(F, n, x, y, x, y, AMBc, 0.6, 0.0001); }
      } else if (k === Z_TAG) {
        /* le targhette scritte a mano: cartoncino chiaro, una riga d'inchiostro */
        v = 0.26 * (0.85 + 0.2 * g); if (Math.abs(y - 0.2155) < 0.004 && Math.floor(x * C) % 3 !== 2) { v *= 0.35; }
        r = v * LR; gg = v * LG * 0.98; b = v * LB * 0.92;
      } else if (k === Z_JACK) {
        v = 0.4; if (el(x, y, Math.round((x - 0.101) / 0.0667) * 0.0667 + 0.101, y, 0.003, 1) < 1) { v = 0.02; }
        r = v * LR * 1.2; gg = v * LG; b = v * LB * 0.6;
      } else if (k === Z_PLUG) {
        v = 0.12 + (K[n - C] !== k ? 0.6 : 0); r = v * LR * 1.2; gg = v * LG; b = v * LB * 0.6;
      } else if (k === Z_HOOK) { v = 0.4; r = v * LR; gg = v * LG; b = v * LB; }
      else if (k === Z_CASE) {
        v = 0.12 * (0.6 + 0.7 * g); if (K[n - 1] !== k || K[n - C] !== k) { v = 0.3; }
        r = v * LR * 1.15; gg = v * LG * 0.82; b = v * LB * 0.55;
      } else if (k === Z_FACE) {
        /* il quadrante: smalto chiaro, le ore, le lancette a pochi minuti da mezzanotte, la lancetta dei secondi */
        dx = (x - zPX) * A; dy = y - 0.26; d = Math.sqrt(dx * dx + dy * dy);
        v = 0.42 * (0.85 + 0.2 * g); if (d > 0.044) { v = 0.25; }
        a = Math.atan2(dy, dx); q = (a + PI) / (PI / 6); if (d > 0.034 && d < 0.043 && Math.abs(q - Math.round(q)) < 0.18) { v = 0.03; }
        if (seg(x, y, zPX, 0.26, zPX + Math.cos(mm) * 0.036 / A, 0.26 + Math.sin(mm) * 0.036) < 0.0028) { v = 0.02; }
        if (seg(x, y, zPX, 0.26, zPX + Math.cos(hh) * 0.022 / A, 0.26 + Math.sin(hh) * 0.022) < 0.0045) { v = 0.02; }
        r = v * LR; gg = v * LG * 0.97; b = v * LB * 0.9;
        if (seg(x, y, zPX, 0.26, zPX + Math.cos(am) * 0.04 / A, 0.26 + Math.sin(am) * 0.04) < 0.0018) { r = 0.4; gg = 0.06; b = 0.03; }
      } else if (k === Z_CGLASS) {
        v = 0.025 * (0.7 + 0.5 * g); r = v * LR; gg = v * LG * 0.8; b = v * LB * 0.6;
        e = Math.pow(sat(Math.sin((x * A + y * 0.6) * 40)), 20) * 0.04; r += e; gg += e * 0.8; b += e * 0.6;
      } else if (k === 83) {
        /* l'ottone del pendolo: la lente luccica quando passa sotto la lampada */
        v = 0.35; if (el(x, y, bx - 0.005, by - 0.005, 0.007, 0.006) < 1) { v = 1.2; }
        r = v * LR * 1.3; gg = v * LG; b = v * LB * 0.5;
      } else if (k === Z_CHAIR || k === Z_SEAT) {
        /* la sedia girevole: cuoio scuro, l'orlo del sedile che prende la lampada */
        v = 0.05 * (0.7 + 0.6 * g); if (k === Z_SEAT && y < 0.768) { v = 0.25; } if (k === Z_CHAIR && K[n - C] !== k && y < 0.66) { v = 0.25; }
        if (K[n - 1] !== k && K[n - 1] !== Z_CHAIR && K[n - 1] !== Z_SEAT) { v += 0.1; }
        r = v * LR * 1.2; gg = v * LG * 0.85; b = v * LB * 0.6;
      } else if (k >= 80 && k <= 82) {
        /* la cuffia: bachelite nera e panno, l'archetto lucido */
        v = k === 82 ? 0.1 : 0.12; if (k === 80 && (Y[n - C] < 0 || x < 0.69 || el(x, y, 0.755, 0.48, 0.011, 0.024) < 0.5)) { v = 0.6; }
        if (k === 81) { v = 0.25; }
        r = v * LR; gg = v * LG; b = v * LB * 1.1;
      } else if (k === 90) { r = 0.02; gg = 0.018; b = 0.015; }
      else if (k === 91) { v = 0.05 + 0.5 * ss(0.07, 0.078, y); r = v * lf; gg = v * 0.68 * lf; b = v * 0.36 * lf; }
      else if (k === 92) { v = 7 * lf; r = v; gg = v * 0.8; b = v * 0.46; }
      /* i cordoni che pendono sotto la mensola, coi loro contrappesi */
      if (y > 0.636 && y < 0.8 && x > 0.08 && x < 0.58 && (k === Z_WALL || k === Z_LEG)) {
        for (i = 0; i < 8; i++) {
          cx = 0.107 + i * 0.0667; j = (y - 0.636) / (0.1 + 0.03 * h2(i, 2));
          if (j > 1.08) { continue; }
          dx = x - (cx + Math.sin(j * PI) * (0.012 + 0.006 * h2(i, 5)) + sw * 0.4 * j * (0.6 + 0.4 * h2(i, 7)));
          if (Math.abs(dx) < (j > 0.95 ? 0.007 : 0.0028)) { v = j > 0.95 ? 0.3 : 0.12; r = v * LR; gg = v * LG * 0.8; b = v * LB * 0.6; break; }
        }
      }
      /* il cordone infilato: dalla mensola alla presa della diga */
      if (y > 0.36 && y < 0.6 && x > 0.47 && x < 0.56 && k !== Z_LAMP16) {
        j = (y - 0.36) / 0.24; cx = mix(0.501, 0.53, j) + Math.sin(j * PI) * (0.025 + sw * 0.5);
        if (Math.abs(x - cx) < 0.0032) { v = 0.3; r = v * LR; gg = v * LG * 0.8; b = v * LB * 0.6; }
      }
      R[n] = r; G[n] = gg; B[n] = b;
      /* nell'aria: la lampada e il suo cono sul quadro, polvere */
      halo(F, n, x, y, lx, ly + 0.012, LAMP, 0.9 * lf, 0.0006);
      shaft(F, n, x, y, lx, ly + 0.02, LAMP, 0.07 * lf, 0.6, 0.6 + 0.8 * noise(x * 5 - t * 0.04, y * 6 + t * 0.03));
    }
  }

  Film.add({ osteria: osteria(false), osteriaNotte: osteria(true), camera3: camera3(false), camera3Giorno: camera3(true), chiesa: chiesa, m_chiamata: telefonata, centralino: centralino });
})();
