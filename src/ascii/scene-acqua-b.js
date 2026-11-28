/* ==================================================================
   PER TELEFONO: le scene di Acqua Cheta, parte B.
   Gli stessi posti del capitolo 1 visti di giorno (la fermata, la
   piazza, la camera 3), la sala dell'albergo la notte del capitolo 4,
   e tre interni nuovi: la cappella, la Direzione lavori, la baracca.
   Ogni scena è una funzione (F, t, st): F è la griglia di Ascii.Field
   (84 x 56 celle), t il tempo in secondi, st lo stato (facoltativo).
   Le celle sono alte quasi il doppio di quanto sono larghe: un cerchio
   si scrive con rx circa 1,7 volte ry.
   Tinte: 0 grigio-azzurro, 1 ambra, 2 rosso, 3 bianco caldo, 4 blu notte, 5 verde spento.
   Le chiavi di cache di questo file cominciano per "ab".
   ================================================================== */
(function () {
  "use strict";
  var A = Ascii, K = A.kit, noise = A.noise, fbm = A.fbm, hash = A.hash, clamp = A.clamp, mix = A.mix, smooth = A.smooth;
  var PI = Math.PI;

  /* ---------- attrezzi ---------- */
  /* un carattere, in coordinate di scena */
  function pt(F, x, y, l, tint, mode, ch) { F.put(Math.round(F.X(x)), Math.round(F.Y(y)), l, tint || 0, mode === undefined ? 2 : mode, 0, ch || 0); }
  /* scatola: fondo scuro e filo di contorno */
  function box(F, x0, y0, x1, y1, l, rim, tint, rt) {
    F.rect(x0, y0, x1, y1, l, tint || 0);
    F.path([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], rim, rt === undefined ? (tint || 0) : rt);
  }
  /* la luce non deve bruciare: tetto a 1,3 */
  function cap(F) { var a = F.lum, i; for (i = 0; i < a.length; i++) { if (a[i] > 1.3) { a[i] = 1.3; } } }
  /* fascio in una direzione qualsiasi (ang in radianti, 0 = verso destra, positivo = verso il basso).
     Parte largo w0 e si apre di `spread` per cella; si somma a quello che c'è, con la sua polvere */
  function beam(F, ax, ay, ang, len, w0, spread, p, tint, t) {
    var X = F.X(ax), Y = F.Y(ay), s = F.s, ca = Math.cos(ang), sa = Math.sin(ang), x, y, dx, dy, al, pe, hw, d;
    var y0 = Math.max(0, Math.floor(Y - len * s)), y1 = Math.min(F.H - 1, Math.ceil(Y + len * s));
    if (p <= 0.01) { return; }
    for (y = y0; y <= y1; y++) {
      dy = (y - Y) / s * 1.7;
      for (x = 0; x < F.W; x++) {
        dx = (x - X) / s;
        al = dx * ca + dy * sa; if (al <= 0 || al > len) { continue; }
        pe = Math.abs(dy * ca - dx * sa); hw = w0 + al * spread; if (pe >= hw) { continue; }
        d = pe / hw;
        F.put(x, y, p * (1 - d * d) * (0.35 + 0.65 * (1 - al / len)) * (0.7 + 0.3 * noise(x * 0.3 + t * 0.4, y * 0.35 - t * 0.3)), tint, 1);
      }
    }
  }
  /* fumo che sale e si allarga: n sbuffi, alto h righe, piegato dal vento w */
  function fumo(F, x, y, t, n, h, l, w, seed, pieno) {
    var i, a, px, k;
    for (i = 0; i < n; i++) {
      a = (t * 1.1 + i * h / n + (seed || 0)) % h; k = l * (1 - a / h * 0.75);
      px = x + Math.sin(t * 0.7 + i * 1.3 + (seed || 0)) * (0.4 + a * 0.22) + a * (w || 0);
      if (pieno) { pt(F, px, y - a, k, 0, 2, 0); if (a > 1.5) { pt(F, px + 1, y - a, k * 0.8, 0, 2, 0); } if (a > 4) { pt(F, px - 1, y - a, k * 0.6, 0, 2, 0); } }
      else { pt(F, px, y - a, k, 0, 2, i % 3 === 0 ? 39 : (i % 3 === 1 ? 126 : 58)); }
    }
  }
  /* il cielo di giorno: latta chiara, a bande di nuvole che scorrono */
  function cielo(F, t, y1, key, base) {
    base = base === undefined ? 0.2 : base;
    F.shade(0, 0, 84, y1, function (x, y) {
      var b = fbm(x * 0.035 + t * 0.03, y * 0.22 + 1);
      return base - 0.1 + 0.27 * smooth(0.3, 0.72, b) + 0.05 * noise(x * 0.09 + t * 0.05, y * 0.6 + 4);
    }, 0, 0, key, 8);
  }
  /* una montagna di giorno: corpo scuro contro il cielo, cresta chiara, neve sulle cime e nei canaloni */
  function monte(F, p, body, ridge, seed) {
    var i, j, x, y;
    K.mountain(F, p, body, ridge, 0);
    for (i = 1; i < p.length - 1; i++) {
      if (p[i][1] < p[i - 1][1] && p[i][1] < p[i + 1][1]) {
        for (j = 0; j < 3; j++) { x = p[i][0] - 3 + j * 3 + hash(seed + i + j); y = p[i][1] + 4.4 + 1.6 * hash(seed + i * 5 + j); F.line(x, y, x + (j - 1) * 1.2, y + 2.6 + 2 * hash(seed + j), ridge * 0.6, 0); }
      }
    }
  }
  /* la crepa a forma di M, chiara, con un filo d'ombra sotto */
  function crepa(F, x, y, sx, sy, l) {
    var p = [[x, y + 5 * sy], [x + 6 * sx, y + 0.6 * sy], [x + 12 * sx, y + 4.4 * sy], [x + 19 * sx, y], [x + 27 * sx, y + 5.6 * sy]], q = [], i;
    for (i = 0; i < p.length; i++) { q.push([p[i][0], p[i][1] + 1]); }
    F.path(q, 0.03, 0, { mode: 0 });
    F.path(p, l, 3, { mode: 0 });
  }
  /* un busto seduto o in piedi dietro qualcosa: spalle, testa. Ritorna niente; x centro, y base, w mezza larghezza */
  function busto(F, x, y, w, h, l, rim, rt) {
    var d = [[x - w, y], [x - w * 0.86, y - h * 0.78], [x - w * 0.45, y - h], [x + w * 0.45, y - h], [x + w * 0.86, y - h * 0.78], [x + w, y]];
    F.poly(d, l, 0); F.path(d, rim, rt || 0);
  }

  /* ================= LA FERMATA, DI GIORNO ================= */
  /* st.disgelo: capitolo 3, la neve gocciola di più */
  function fermataGiorno(F, t, st) {
    st = st || {};
    var i, x, y, a;
    cielo(F, t, 36, "ab1", 0.2);
    monte(F, [[0, 21], [7, 13], [12, 17], [19, 8], [26, 17], [32, 25], [38, 33]], 0.07, 0.62, 1);
    monte(F, [[46, 33], [51, 25], [58, 14], [64, 9], [69, 15], [76, 7], [84, 13]], 0.07, 0.62, 31);
    /* il muro della diga: bianco, più chiaro del cielo, chiude la valle come un coperchio */
    F.poly([[35.4, 20], [48.6, 20], [46, 34], [38, 34]], function (px, py) { return 0.62 + 0.1 * noise(px * 0.9, py * 0.3) - 0.012 * (py - 20); }, 3, { st: 2 });
    F.rect(34.6, 19, 49.4, 19.6, 1, 3, { st: 6 });
    F.line(35.4, 20, 38, 34, 0.08, 0, { mode: 0, st: 3 }); F.line(48.6, 20, 46, 34, 0.08, 0, { mode: 0, st: 1 });
    /* il casello sul coronamento: una stufa accesa anche di giorno */
    F.rect(47.4, 17.6, 48.6, 18.4, 0.8 + 0.2 * noise(t * 1.5, 2), 1); F.glow(48, 18, 3.4, 1.8, 0.3, 1);
    fumo(F, 48.4, 16.6, t, 4, 5, 0.42, 0.25, 3);
    /* neve a terra, chiara; la strada è una riga sporca */
    F.shade(0, 34, 84, 56, function (px, py) { return 0.36 + 0.12 * noise(px * 0.2, py * 0.8) + 0.004 * (py - 34); }, 0, 0, "ab2", 400);
    F.line(0, 34, 38, 34, 0.6, 0); F.line(46, 34, 84, 34, 0.6, 0);
    F.poly([[38.5, 34], [45.5, 34], [74, 56], [10, 56]], function (px, py) { return 0.07 + 0.1 * noise(px * 0.5, py * 0.6); }, 0);
    F.line(38.5, 34, 10, 56, 0.55, 0); F.line(45.5, 34, 74, 56, 0.55, 0);
    /* i solchi della corriera, nella neve sporca */
    F.line(40.8, 35, 30, 56, 0.24, 0); F.line(43.4, 35, 55, 56, 0.24, 0);
    for (i = 0; i < 14; i++) { y = 37 + hash(i + 2) * 18; x = 42 + (hash(i + 20) - 0.5) * (y - 33) * 1.6; pt(F, x, y, 0.3, 0, 2, i % 2 ? 44 : 58); }
    /* il lampione, spento, e la sua ombra lunga sulla neve */
    F.line(14, 46.6, 33, 49.4, 0.12, 0, { mode: 0, st: 4 });
    F.line(13, 13, 13, 46, 0.06, 0, { st: 2, mode: 0 }); F.line(13, 13, 18, 12, 0.06, 0, { mode: 0 });
    F.line(12, 13, 12, 46, 0.7, 0, { st: 2 });
    F.rect(16.5, 12.4, 20, 13.2, 0.05, 0); F.path([[16.2, 13.4], [16.2, 12], [20.2, 12], [20.2, 13.4]], 0.6, 0);
    F.rect(15.8, 11.2, 20.6, 11.4, 0.85, 3, { st: 5 });
    /* la palina e la tabella dell'orario, scure contro il cielo */
    F.line(67.4, 46.4, 83, 48.6, 0.12, 0, { mode: 0, st: 4 });
    F.line(66.5, 21, 66.5, 46, 0.05, 0, { st: 2, mode: 0 }); F.line(65.6, 21, 65.6, 46, 0.7, 0, { st: 2 });
    box(F, 59, 17, 74, 21, 0.04, 0.7, 0);
    F.rect(59, 16.2, 74, 16.4, 0.9, 3, { st: 5 });
    F.text(63, 19, "FERMATA", 1, 3);
    box(F, 62, 25, 71, 31, 0.04, 0.55, 0);
    F.text(63, 27, "7.10", 0.8, 0); F.text(63, 29, "18.40", 0.8, 0);
    /* la neve gocciola dalla palina */
    for (i = 0; i < (st.disgelo ? 5 : 2); i++) {
      a = (t * (1.3 + 0.3 * i) + i * 2.1) % 5;
      if (a < 2.6) { pt(F, 60.4 + i * 3.2, 22 + a * a * 1.6, 0.95, 3, 0, a < 0.4 ? 39 : 58); }
    }
    /* due corvi sopra la valle */
    for (i = 0; i < 2; i++) {
      x = 30 + i * 9 + Math.sin(t * 0.21 + i * 2) * 9; y = 9 + i * 3 + Math.cos(t * 0.3 + i) * 2.4;
      pt(F, x - 1, y, 0.02, 0, 0, Math.floor(t * 2 + i) % 2 ? 92 : 95); pt(F, x, y, 0.02, 0, 0, 118); pt(F, x + 1, y, 0.02, 0, 0, Math.floor(t * 2 + i) % 2 ? 47 : 95);
      pt(F, x - 1, y, 0.9, 0, 2, Math.floor(t * 2 + i) % 2 ? 92 : 95); pt(F, x, y, 0.9, 0, 2, 118); pt(F, x + 1, y, 0.9, 0, 2, Math.floor(t * 2 + i) % 2 ? 47 : 95);
    }
    /* il vento alza la neve dalle creste */
    for (i = 0; i < 7; i++) { a = (t * 0.8 + i * 0.9) % 6; pt(F, 19 + a * 1.5, 7.6 - a * 0.3 + Math.sin(t + i) * 0.4, 0.8 - a * 0.1, 0, 2, 39); pt(F, 76 + a * 1.3, 6.6 - a * 0.25, 0.75 - a * 0.1, 0, 2, 96); }
  }

  /* ================= LA PIAZZA, DI GIORNO ================= */
  function pieveGiorno(F, t, st) {
    st = st || {};
    var i, x, y, a;
    cielo(F, t, 30, "ab3", 0.22);
    /* la Marcia dietro i tetti: scura, coi suoi alberi storti e la crepa */
    K.mountain(F, [[0, 16], [10, 9], [22, 6], [36, 10], [50, 5], [64, 9], [74, 6], [84, 12]], 0.07, 0.6, 0);
    for (i = 0; i < 30; i++) { x = 2 + i * 2.8; y = 13 + 6 * hash(i) + 4 * noise(i * 0.4, 2); F.line(x, y, x + (hash(i + 9) > 0.5 ? 0.9 : -0.9), y + 2, 0.2, 0); }
    crepa(F, 38, 11.4, 1.1, 0.9, 0.95);
    /* la chiesa, a ovest: muri in ombra, neve sul tetto */
    F.rect(2, 27, 24, 44, 0.13, 0); F.poly([[1, 27], [13, 19], [25, 27]], 0.16, 0);
    F.path([[0.4, 27], [13, 18.4], [25.6, 27]], 0.95, 3); F.path([[1, 27.8], [13, 19.6], [25, 27.8]], 0.7, 3);
    F.line(2, 28, 2, 44, 0.5, 0); F.line(24, 28, 24, 44, 0.5, 0);
    F.ell(13, 28.6, 2.2, 1.3, 0.03, 0); F.path([[10.8, 28.6], [13, 27.2], [15.2, 28.6], [13, 30], [10.8, 28.6]], 0.45, 0);
    F.rect(10, 36, 16, 44, 0.03, 0); F.path([[10, 44], [10, 36], [13, 34.6], [16, 36], [16, 44]], 0.5, 0);
    /* dietro i vetri della cappella, i ceri */
    F.rect(5.4, 32, 7, 36, 0.5 * (0.85 + 0.15 * noise(t * 3, 5)), 1); F.path([[5, 36.4], [5, 31.6], [7.4, 31.6], [7.4, 36.4]], 0.4, 0); F.glow(6.2, 34, 4, 2.6, 0.16, 1);
    F.line(13, 14.6, 13, 18.4, 0.03, 0, { st: 2, mode: 0 }); F.line(11.6, 15.8, 14.4, 15.8, 0.03, 0, { mode: 0 });
    /* il campanile */
    F.rect(27, 10, 35, 44, 0.14, 0); F.line(27, 10, 27, 44, 0.6, 0); F.line(35, 10, 35, 44, 0.42, 0);
    F.poly([[26, 10], [31, 1], [36, 10]], 0.1, 0); F.path([[26, 10], [31, 1], [36, 10]], 0.95, 3); F.line(26, 10, 36, 10, 0.5, 0);
    F.rect(29, 13, 33, 18, 0.03, 0); F.path([[29, 18], [29, 13], [31, 12], [33, 13], [33, 18]], 0.5, 0);
    F.ell(31 + Math.sin(t * 0.8) * 0.3, 15.6, 1.4, 1.5, 0.4, 0);
    F.ell(31, 24.6, 2.6, 1.6, 0.6, 3); F.line(31, 24.6, 31, 23.4, 0.03, 0, { mode: 0, st: 2 }); F.line(31, 24.6, 32.4, 24.6, 0.03, 0, { mode: 0 });
    /* l'albergo, a est: finestre spente, neve sul tetto, i camini che tirano */
    F.rect(50, 20, 84, 44, 0.15, 0);
    F.rect(49, 17.8, 84, 19.4, 0.9, 3); F.line(49, 20, 84, 20, 0.4, 0, { st: 6, mode: 0 }); F.line(50, 21, 50, 44, 0.55, 0);
    box(F, 76, 13, 79, 17.4, 0.08, 0.5, 0); F.rect(75.6, 12.2, 79.4, 12.6, 0.9, 3, { st: 5 });
    box(F, 57, 14, 59.4, 17.4, 0.08, 0.5, 0); F.rect(56.6, 13.2, 59.8, 13.6, 0.9, 3, { st: 5 });
    for (i = 0; i < 3; i++) { box(F, 54 + i * 10, 23, 59 + i * 10, 28, 0.03, 0.5, 4, 0); F.line(56.5 + i * 10, 23, 56.5 + i * 10, 28, 0.4, 0, { st: 2 }); F.rect(53.6 + i * 10, 28.6, 59.4 + i * 10, 28.8, 0.8, 3, { st: 5 }); }
    box(F, 74, 36, 79, 41, 0.03, 0.5, 4, 0); F.line(76.5, 36, 76.5, 41, 0.4, 0, { st: 2 });
    /* la cucina: l'unico vetro caldo */
    F.rect(54, 36, 59, 41, 0.55 * (0.9 + 0.1 * noise(t * 1.3, 7)), 1); F.path([[54, 36], [59, 36], [59, 41], [54, 41], [54, 36]], 0.5, 0); F.line(56.5, 36, 56.5, 41, 0.1, 0, { st: 2, mode: 0 });
    F.glow(56.5, 38.5, 6, 3.6, 0.2, 1);
    box(F, 53, 30.6, 80, 33.4, 0.04, 0.6, 0);
    F.text(61, 32, "ALLA  POSTA", 1, 3);
    F.rect(63, 36, 69, 44, 0.04, 0); F.path([[63, 44], [63, 36], [69, 36], [69, 44]], 0.55, 0); F.line(66, 37, 66, 44, 0.3, 0, { st: 2 });
    fumo(F, 77.5, 11.4, t, 12, 11, 1, 0.5, 0, 1); fumo(F, 58.2, 12.4, t, 9, 9, 0.95, 0.5, 4, 1);
    /* neve a terra, chiara; le ombre corte dei muri */
    F.shade(0, 44, 84, 56, function (px, py) { return 0.4 + 0.12 * noise(px * 0.2, py * 0.8); }, 0, 0, "ab4", 400);
    F.line(0, 44, 84, 44, 0.03, 0, { mode: 0 });
    F.poly([[2, 44.6], [24, 44.6], [27, 46.4], [5, 46.4]], 0.14, 0); F.poly([[27, 44.6], [35, 44.6], [40, 47.6], [32, 47.6]], 0.14, 0); F.poly([[50, 44.6], [84, 44.6], [84, 46.6], [53, 46.6]], 0.14, 0);
    /* la traccia battuta, dalla chiesa all'albergo */
    for (i = 0; i < 16; i++) { x = 14 + i * 3.4; y = 47.6 + Math.sin(i * 0.45) * 1.2 + (i % 2) * 0.5; if (x > 29 && x < 51) { continue; } pt(F, x, y, 0.12, 0, 0, i % 2 ? 96 : 39); }
    /* la fontana gelata */
    F.ell(40, 50.4, 9, 2, 0.6, 3); F.path([[31, 50.4], [33.5, 52.2], [40, 52.6], [46.5, 52.2], [49, 50.4]], 0.08, 0, { mode: 0 }); F.path([[31, 50.4], [34, 49], [40, 48.6], [46, 49], [49, 50.4]], 0.14, 0, { mode: 0 });
    F.poly([[33, 52.8], [47, 52.8], [51, 54.4], [37, 54.4]], 0.16, 0);
    F.rect(39, 43, 41, 50, 0.1, 0); F.line(39, 43, 39, 50, 0.03, 0, { mode: 0, st: 2 }); F.rect(38, 41.8, 42, 42.4, 0.95, 3, { st: 5 });
    F.line(42.6, 45, 42.6, 49.4, 0.95, 4, { st: 2, mode: 0 }); F.line(41, 45, 42.6, 45, 0.1, 0, { mode: 0 });
    /* la neve gocciola dalla gronda */
    for (i = 0; i < (st.disgelo ? 7 : 3); i++) {
      a = (t * (1.2 + 0.23 * i) + i * 1.7) % 4.4;
      if (a < 2.2) { pt(F, 52 + i * 4.6, 20.6 + a * a * 1.3, 0.95, 3, 0, a < 0.4 ? 39 : 58); }
    }
  }

  /* ================= LA CAMERA 3, DI GIORNO ================= */
  function camera3Giorno(F, t, st) {
    st = st || {};
    var i, x, y, sw = Math.sin(t * 0.7) * 0.5;
    /* la stanza, in penombra: la luce è tutta fuori */
    F.shade(0, 0, 84, 42, function (px, py) { return 0.04 + 0.04 * noise(px * 0.14, py * 0.2) + 0.05 * Math.max(0, 1 - Math.abs(px - 47) / 34); }, 0, 0, "ab5", 400);
    F.shade(0, 42, 84, 56, function (px, py) { return 0.06 + 0.04 * noise(px * 0.2, py * 1.5); }, 0, 0, "ab6", 400);
    F.line(0, 42, 84, 42, 0.26, 0);
    for (i = 0; i < 3; i++) { F.line(0, 46 + i * 4, 84, 46 + i * 4, 0.12, 0, { st: 4 }); }
    /* fuori dalla finestra: cielo di latta, la Marcia, il lago */
    F.setClip(27, 5, 68, 35);
    F.shade(26, 4, 70, 27, function (px, py) { return 0.14 + 0.3 * smooth(0.3, 0.72, fbm(px * 0.05 + t * 0.03, py * 0.24)) + 0.05 * noise(px * 0.1 + t * 0.05, py * 0.6); }, 0, 0, "ab7", 4);
    K.mountain(F, [[26, 20], [34, 14], [42, 16], [50, 10], [58, 13], [64, 9], [70, 15]], 0.07, 0.7, 0);
    /* gli alberi storti, e la riga chiara di traverso */
    for (i = 0; i < 16; i++) { x = 28 + i * 2.6; y = 22.4 + 2 * hash(i + 3) + (i % 3) * 0.6; F.line(x, y, x + (hash(i) > 0.45 ? 1 : -1), y - 1.8, 0.34, 0); }
    crepa(F, 33.6, 16.4, 0.98, 0.8, 1);
    /* il lago, color peltro */
    F.shade(26, 26.6, 70, 36, function (px, py) {
      return 0.3 + 0.2 * noise(px * 0.2 + t * 0.3, py * 1.7 + t * 0.05) + 0.16 * smooth(0.62, 0.8, noise(px * 0.5 - t * 0.5, py * 2.3));
    }, 0, 0, "ab8", 2);
    F.line(26, 26.4, 70, 26.4, 0.04, 0, { mode: 0 });
    /* il riflesso scuro della montagna */
    F.shade(30, 27, 66, 30, function (px, py) { return noise(px * 0.6 + t * 0.4, py * 3) > 0.42 ? 0.12 : null; }, 0, 0, "ab9", 2);
    F.setClip();
    /* il telaio, con la croce: scuro in controluce */
    F.path([[26, 4], [69, 4], [69, 36], [26, 36], [26, 4]], 0.7, 0);
    F.line(47.5, 4, 47.5, 36, 0.06, 0, { st: 2, mode: 0 }); F.line(26.6, 20, 68.4, 20, 0.06, 0, { mode: 0 });
    F.line(46.6, 5, 46.6, 35, 0.7, 0, { st: 2 });
    F.rect(24, 36.6, 71, 37.4, 0.75, 3, { st: 6 });
    /* le tende, che il giorno imbianca */
    for (i = 0; i < 4; i++) { F.line(21 + i * 1.4, 3, 21.4 + i * 1.4 + (i > 1 ? sw : 0), 38, 0.24 + 0.14 * (i % 2) + (i === 3 ? 0.2 : 0), 0, { st: 2 }); F.line(70.6 + i * 1.4, 3, 71 + i * 1.4 - (i < 2 ? sw : 0), 38, 0.24 + 0.14 * (i % 2) + (i === 0 ? 0.2 : 0), 0, { st: 2 }); }
    F.line(19, 2.4, 77, 2.4, 0.5, 0);
    /* la luce fredda che cade sul pavimento */
    F.poly([[25, 43], [66, 43], [58, 55], [9, 55]], function (px, py) { return 0.2 + 0.06 * noise(px * 0.3, py); }, 0, { st: 4 });
    F.line(41.6, 43, 30, 55, 0.07, 0, { mode: 0 }); F.poly([[25, 48.4], [63, 48.4], [62, 49.6], [22, 49.6]], 0.08, 0);
    F.glow(47, 38, 30, 7, 0.14, 0);
    /* un crocifisso, tra la tenda e il muro */
    F.line(12, 8, 12, 15, 0.5, 0, { st: 2 }); F.line(10, 10, 14, 10, 0.5, 0);
    /* il letto, col piumino alto */
    F.rect(0, 37, 2, 52, 0.12, 0); F.line(2, 37, 2, 52, 0.45, 0);
    F.poly([[2, 47], [3, 42.6], [8, 41], [16, 41.6], [22, 43.6], [23, 47]], 0.34, 3); F.path([[2, 47], [3, 42.6], [8, 41], [16, 41.6], [22, 43.6], [23, 47]], 0.75, 3);
    F.path([[6, 45], [10, 43.4], [15, 44.4], [20, 45.6]], 0.2, 0, { mode: 0 });
    F.rect(2, 47, 23, 52, 0.1, 0); F.line(2, 47, 23, 47, 0.3, 0); F.line(23, 44, 23, 54, 0.5, 0);
    /* la valigia sulla sedia */
    box(F, 8, 37.4, 16, 41, 0.05, 0.5, 0); F.line(11, 36.6, 13, 36.6, 0.5, 0);
    /* il comodino con il lume, spento */
    F.rect(73, 44, 82, 45, 0.45, 0, { st: 6 }); F.line(75, 45, 75, 56, 0.3, 0, { st: 2 }); F.line(80, 45, 80, 56, 0.3, 0, { st: 2 });
    F.poly([[76.4, 43.6], [79.6, 43.6], [79, 40.4], [77, 40.4]], 0.05, 0); F.path([[76.4, 43.6], [77, 40.4], [79, 40.4], [79.6, 43.6]], 0.5, 0);
    F.rect(77.4, 38.6, 78.6, 40, 0.1, 0); F.path([[77.2, 40], [77.2, 38.4], [78.8, 38.4], [78.8, 40]], 0.4, 0);
    /* la polvere, nella luce della finestra */
    for (i = 0; i < 9; i++) { x = 30 + hash(i + 50) * 34 + Math.sin(t * 0.4 + i) * 1.6; y = 38 + ((hash(i + 70) * 12 + t * (0.3 + 0.2 * hash(i))) % 12); pt(F, x, y, 0.55, 3, 2, 46); }
  }

  /* ================= L'ALBERGO, LA NOTTE DEL COLLAUDO ================= */
  function sediaSu(F, x, y) {
    /* una sedia capovolta sul tavolo: il sedile appoggiato, le gambe in aria, la spalliera che pende */
    F.rect(x, y - 1, x + 5, y - 0.4, 0.5, 0, { st: 6 });
    F.line(x + 0.4, y - 1.6, x - 0.2, y - 6, 0.5, 0, { st: 2 }); F.line(x + 4.6, y - 1.6, x + 5.2, y - 6, 0.5, 0, { st: 2 });
    F.line(x + 1.8, y - 1.6, x + 1.6, y - 4.6, 0.3, 0, { st: 2 }); F.line(x + 3.4, y - 1.6, x + 3.6, y - 4.6, 0.3, 0, { st: 2 });
    F.line(x + 0.2, y - 4, x + 5, y - 4, 0.26, 0);
    F.line(x - 0.2, y + 1, x - 0.2, y + 4.4, 0.4, 0, { st: 2 }); F.line(x + 5.2, y + 1, x + 5.2, y + 4.4, 0.4, 0, { st: 2 }); F.line(x, y + 3.4, x + 5, y + 3.4, 0.34, 0);
  }
  function osteriaNotte(F, t, st) {
    st = st || {};
    var i, j, x, y, d, fire = 0.5 + 0.5 * noise(t * 1.1, 3), sw = Math.sin(t * 0.9) * 0.6, lamp = 0.86 + 0.14 * noise(t * 1.7, 6), door = 0.85 + 0.15 * noise(t * 0.9, 11);
    /* pareti e pavimento: più bui che la prima sera */
    F.shade(0, 0, 84, 40, function (px, py) { return 0.02 + 0.035 * noise(px * 0.12, py * 0.2); }, 1, 0, "ab10", 400);
    F.shade(0, 40, 84, 56, function (px, py) { return 0.035 + 0.03 * noise(px * 0.15, py * 2); }, 1, 0, "ab11", 400);
    for (i = 0; i < 4; i++) { F.line(0, 43 + i * 4, 84, 43 + i * 4, 0.09, 1, { st: 4 }); }
    F.line(0, 40, 84, 40, 0.18, 1);
    /* la cabina del telefono, buia */
    F.rect(3, 6, 20, 46, 0.05, 0); F.path([[3, 46], [3, 6], [20, 6], [20, 46]], 0.36, 0);
    F.rect(3, 6, 20, 9, 0.09, 0); F.text(4, 7.5, "TELEFONO", 0.7, 3); F.line(3, 9.6, 20, 9.6, 0.3, 0);
    F.rect(6, 13, 17, 32, 0.03, 4); F.path([[6, 13], [17, 13], [17, 32], [6, 32], [6, 13]], 0.26, 0);
    F.rect(9.4, 17, 13.6, 24, 0.12, 0); F.ell(11.5, 19.6, 1.6, 1, 0.34, 0); F.line(8, 18, 8, 24, 0.26, 0, { st: 2 });
    F.ell(18.2, 28, 0.6, 0.5, 0.5, 1);
    /* la porta dello stanzino del centralino, aperta: dentro il quadro è acceso */
    F.rect(31, 8, 41, 35, 0.5 * door, 1);
    for (j = 0; j < 5; j++) {
      for (i = 0; i < 3; i++) {
        x = 33.4 + i * 2.8; y = 11 + j * 3;
        pt(F, x, y, hash(i * 7 + j * 13 + Math.floor(t * 0.8 + hash(i + j * 5) * 4)) > 0.7 ? 1.2 : 0.14, 1, 0, 111);
      }
    }
    F.path([[34.6, 26], [35.4 + sw * 0.3, 30], [34, 35]], 0.1, 0, { mode: 0 }); F.path([[38, 26], [37.2, 31], [38.6, 35]], 0.1, 0, { mode: 0 });
    F.path([[30.4, 35], [30.4, 7.4], [41.6, 7.4], [41.6, 35]], 0.7, 1);
    /* il battente, girato contro il muro */
    F.poly([[41.8, 7.6], [46, 9.4], [46, 35], [41.8, 35]], 0.04, 0); F.path([[41.8, 7.6], [46, 9.4], [46, 35]], 0.4, 0); pt(F, 45, 23, 0.8, 1, 0, 111);
    /* la luce che esce: sul muro, sul banco, sul pavimento davanti */
    F.glow(36, 21, 16, 12, 0.34 * door, 1);
    /* Olga, dietro il banco: il cappotto sulle spalle, la cuffia ancora in testa */
    F.poly([[45.6, 37], [47, 29.6], [50.4, 27.2], [55.6, 27.2], [59, 29.6], [60.4, 37]], 0.03, 0);
    F.path([[45.6, 37], [47, 29.6], [50.4, 27.2]], 0.7, 1); F.path([[55.6, 27.2], [59, 29.6], [60.4, 37]], 0.42, 0);
    F.path([[50.4, 27.2], [52, 31], [51.4, 36]], 0.4, 0); F.path([[55.6, 27.2], [54, 31], [54.6, 36]], 0.4, 0);
    /* le maniche vuote, che pendono */
    F.line(46.6, 31, 46.2, 36, 0.3, 0, { st: 2 }); F.line(59.6, 31, 60, 36, 0.3, 0, { st: 2 });
    F.ell(53, 24, 2.5, 2.2, 0.5, 3); F.ell(53, 22.2, 2.7, 1, 0.03, 0);
    pt(F, 50.6, 24, 1, 1, 0, 40);
    F.path([[50.2, 24.4], [50.6, 21.4], [53, 20.2], [55.4, 21.4], [55.8, 24.4]], 0.7, 0); F.ell(50.2, 24.6, 0.8, 0.9, 0.85, 0); F.ell(55.8, 24.6, 0.8, 0.9, 0.7, 0);
    /* il banco di larice */
    F.rect(26, 36, 62, 46, 0.06, 1); F.rect(26, 35, 62, 36, 0.4, 1, { st: 6 });
    F.rect(30, 35, 44, 36, 0.85 * door, 1, { st: 6 });
    for (i = 0; i < 4; i++) { F.line(30 + i * 9, 37, 30 + i * 9, 46, 0.16, 1, { st: 2 }); }
    F.line(26, 46, 62, 46, 0.24, 1);
    /* la lampada sola, bassa sul banco */
    F.line(53 + sw, 0, 53 + sw, 4, 0.3, 0, { st: 2 });
    F.poly([[50 + sw, 6], [56 + sw, 6], [54.4 + sw, 4], [51.6 + sw, 4]], 0.16, 0); F.path([[50 + sw, 6], [51.6 + sw, 4], [54.4 + sw, 4], [56 + sw, 6]], 0.4, 0);
    F.rect(51.6 + sw, 6, 54.4 + sw, 6.4, 1 * lamp, 1);
    F.cone(53 + sw, 6.6, 43, 63, 35, 0.2 * lamp, 1, t);
    F.glow(53 + sw, 6.4, 5, 2.4, 0.6 * lamp, 1);
    /* la stufa di maiolica, quasi spenta: una brace dietro lo sportello */
    F.rect(66, 12, 79, 46, 0.04, 5);
    for (y = 14; y < 44; y += 4) { F.line(66, y, 79, y, 0.18, 5, { st: 4 }); }
    for (x = 69.2; x < 79; x += 3.3) { F.line(x, 12, x, 46, 0.15, 5, { st: 2 }); }
    F.path([[66, 46], [66, 12], [79, 12], [79, 46]], 0.34, 5); F.rect(65, 10.6, 80, 12, 0.24, 5, { st: 6 });
    F.rect(70, 37, 75, 42, 0.03, 0); F.path([[70, 37], [75, 37], [75, 42], [70, 42], [70, 37]], 0.3, 0);
    for (i = 0; i < 5; i++) { pt(F, 70.6 + i, 41, 0.3 + 0.6 * fire * hash(i + Math.floor(t * 1.5)), 2, 0, i % 2 ? 46 : 58); }
    F.glow(72.5, 41, 6, 3, 0.2 * fire, 1);
    F.rect(71.6, 0, 73, 10.6, 0.1, 0);
    /* i tavoli, con le sedie capovolte sopra */
    F.rect(58, 49, 84, 50, 0.4, 1, { st: 6 }); F.line(61, 50, 61, 56, 0.26, 1, { st: 2 });
    sediaSu(F, 64, 49); sediaSu(F, 75, 49);
    F.rect(35, 50, 55, 51, 0.5, 1, { st: 6 }); F.line(38, 51, 38, 56, 0.26, 1, { st: 2 }); F.line(52, 51, 52, 56, 0.26, 1, { st: 2 });
    sediaSu(F, 37.6, 50); sediaSu(F, 47, 50);
    /* Vescovi, seduto accanto alla cabina, col cappello in mano: come si aspetta un treno */
    if (!st.noVescovi) {
      /* la sedia */
      F.line(20.4, 31, 20.4, 53, 0.4, 0, { st: 2 }); F.line(20.4, 45.4, 29, 45.4, 0.4, 0); F.line(28.6, 46, 28.6, 53, 0.4, 0, { st: 2 });
      /* il cappotto addosso, il bavero alzato */
      d = [[20.8, 45], [21.2, 36], [23, 33.4], [28, 33.4], [30, 36], [30.6, 45]];
      F.poly(d, 0.13, 0); F.path([[20.8, 45], [21.2, 36], [23, 33.4], [28, 33.4]], 0.5, 0); F.path([[28, 33.4], [30, 36], [30.6, 41.6]], 0.7, 1);
      F.path([[24.2, 33.6], [25.6, 37], [27, 33.6]], 0.55, 0); F.line(25.6, 37, 25.6, 41, 0.03, 0, { st: 2, mode: 0 });
      /* le ginocchia e le gambe */
      F.poly([[23, 43.4], [33.6, 43.4], [34.2, 45.6], [33.2, 53], [30.6, 53], [30.4, 46.6], [23, 46.6]], 0.1, 0);
      F.path([[30.6, 43.4], [33.6, 43.4], [34.2, 45.6], [33.2, 53]], 0.6, 1); F.line(30.4, 47, 30.6, 53, 0.36, 0, { st: 2 }); F.line(30.6, 53.4, 35, 53.4, 0.5, 0);
      /* il cappello, tenuto per la tesa sulle ginocchia */
      F.rect(28.4, 40.4, 32.4, 42, 0.05, 0); F.path([[28.4, 42], [28.4, 40.2], [32.4, 40.2], [32.4, 42]], 0.62, 0);
      F.line(26.6, 42.6, 34.4, 42.6, 0.7, 1, { st: 6 }); F.ell(27.4, 42, 0.8, 0.5, 0.6, 3);
      /* la testa: capelli radi, occhiali */
      F.ell(25.6, 30.6, 2.4, 2.1, 0.5, 3); F.ell(25.2, 28.8, 2.4, 0.8, 0.04, 0); F.path([[23.2, 29.8], [24, 28.4], [27, 28.4], [28, 29.8]], 0.4, 0);
      pt(F, 25.2, 30.6, 1, 0, 0, 111); pt(F, 26.2, 30.6, 1, 0, 0, 45); pt(F, 27.2, 30.6, 1, 1, 0, 111);
    }
    cap(F);
  }

  /* ================= LA CAPPELLA ================= */
  /* un cero: candeliere, cera, fiamma che trema e il suo alone. wax: quanta cera resta (righe) */
  function cero(F, x, base, top, wax, t, k, big) {
    var fl = noise(t * 3.1 + k * 7, k), fy = top - wax - 0.8, dx = Math.round(Math.sin(t * 2.3 + k * 2) * 0.55);
    F.line(x, top, x, base, 0.5, 0, { st: 2 });
    F.line(x - (big ? 2.4 : 1.6), base, x + (big ? 2.4 : 1.6), base, 0.55, 0, { st: 6 });
    F.line(x - 1, top, x + 1, top, 0.6, 0, { st: 6 });
    F.line(x, top - wax, x, top - 0.6, 0.85, 3, { st: 2, mode: 0 });
    F.glow(x, fy, big ? 8 : 6.4, big ? 4.6 : 3.8, 0.34 + 0.2 * fl, 1);
    pt(F, x, fy, 1.15, 1, 0, fl > 0.55 ? 64 : 42);
    pt(F, x + dx, fy - 1, 0.6 + 0.4 * fl, 1, 0, dx > 0 ? 96 : (dx < 0 ? 39 : 94));
  }
  function chiesa(F, t, st) {
    st = st || {};
    var n = !!st.notte, i, x, y, a, wax = n ? 2 : 5, br = 0.85 + 0.15 * noise(t * 1.9, 2);
    /* muro di pietra e pavimento: freddi */
    F.shade(0, 0, 84, 40, function (px, py) { return 0.025 + 0.04 * noise(px * 0.13, py * 0.25); }, 4, 0, "ab12", 400);
    for (y = 6; y < 40; y += 6) { for (x = ((y / 6) % 2 ? 5 : 0); x < 84; x += 10) { F.line(x, y, x + 3.4, y, 0.1, 4, { st: 5 }); } }
    F.shade(0, 40, 84, 56, function (px, py) {
      var u = (px - 42) / (0.5 + (py - 39) * 0.09), q = (Math.floor(u / 7 + 100) + Math.floor(Math.pow(py - 39.5, 0.62) * 1.5)) % 2;
      return q ? 0.15 : 0.05;
    }, 4, 0, "ab13", 400);
    F.line(0, 40, 84, 40, 0.24, 0);
    /* la finestra alta */
    if (n) {
      F.rect(7, 7, 15, 21, 0.03, 4); F.ell(11, 7, 4, 2.4, 0.03, 4);
      for (i = 0; i < 5; i++) { pt(F, 8 + hash(i + 3) * 6, 6 + hash(i + 9) * 13, hash(i + Math.floor(t * 1.5)) > 0.25 ? 0.6 : 0.25, 0, 2, 46); }
      F.path([[7, 21], [7, 7], [8.4, 5.2], [11, 4.4], [13.6, 5.2], [15, 7], [15, 21], [7, 21]], 0.3, 0);
      F.line(11, 4.6, 11, 21, 0.2, 0, { st: 2 }); F.line(7, 12, 15, 12, 0.2, 0);
    } else {
      F.rect(7, 7, 15, 21, 0.62, 0); F.ell(11, 7, 4, 2.4, 0.62, 0);
      F.shade(7, 5, 15, 21, function (px, py) { var d = (px - 11) * (px - 11) / 16 + (py - 7) * (py - 7) / 5.8; return py < 7 && d > 1 ? null : 0.5 + 0.3 * fbm(px * 0.1 + t * 0.05, py * 0.2); }, 0, 0, "ab14", 4);
      F.path([[7, 21], [7, 7], [8.4, 5.2], [11, 4.4], [13.6, 5.2], [15, 7], [15, 21], [7, 21]], 0.9, 3);
      F.line(11, 4.6, 11, 21, 0.1, 0, { st: 2, mode: 0 }); F.line(7, 12, 15, 12, 0.1, 0, { mode: 0 }); F.line(7, 17, 15, 17, 0.1, 0, { mode: 0 });
      /* la sua luce fredda, di traverso fino al feretro */
      beam(F, 12, 13, 0.6, 56, 4.4, 0.06, 0.5, 0, t);
      F.glow(11, 13, 9, 9, 0.2, 0);
    }
    /* la croce */
    F.line(42, 6, 42, 19, 0.5, 0, { st: 2 }); F.line(41, 6, 41, 19, 0.2, 0, { st: 2 }); F.line(37.6, 10, 46.4, 10, 0.5, 0);
    /* i due ceri dietro */
    cero(F, 23, 40, 24 + (n ? 0 : 0), wax, t, 1); cero(F, 61, 40, 24, wax, t, 2);
    /* i cavalletti */
    for (i = 0; i < 2; i++) { x = 30 + i * 24; F.line(x - 3.4, 45.6, x + 3, 36.6, 0.5, 0); F.line(x + 3.4, 45.6, x - 3, 36.6, 0.5, 0); F.line(x - 2.4, 42.6, x + 2.4, 42.6, 0.3, 0); }
    /* il feretro */
    if (n) {
      /* chiuso, coi rami d'abete sopra */
      F.poly([[24.6, 31], [59.4, 31], [61, 32.4], [60.4, 36.6], [23.6, 36.6], [23, 32.4]], 0.07, 1);
      F.path([[23.6, 36.6], [23, 32.4], [24.6, 31], [59.4, 31], [61, 32.4], [60.4, 36.6], [23.6, 36.6]], 0.6, 1);
      F.line(23, 32.6, 61, 32.6, 0.4, 1); F.rect(25.6, 29.8, 58.4, 30.4, 0.5, 1, { st: 6 });
      F.line(42, 33.4, 42, 36, 0.5, 1, { st: 2 }); F.line(40.6, 34.2, 43.4, 34.2, 0.5, 1);
      pt(F, 28, 34.6, 0.8, 1, 0, 111); pt(F, 56, 34.6, 0.8, 1, 0, 111);
      for (i = 0; i < 15; i++) {
        x = 28 + i * 2; a = hash(i + 4);
        F.line(x, 29.6, x + (i % 2 ? 1.6 : -1.6), 28.4 - a * 0.9, 0.5 + 0.3 * a, 5);
        if (i % 3 === 0) { F.line(x - 1, 29.4, x + 2.6, 29, 0.6, 5, { st: 4 }); }
      }
    } else {
      /* aperto, sotto un lenzuolo: la luce della finestra ci batte sopra */
      F.poly([[23.4, 37.4], [23, 32.6], [25, 31], [30, 29.6], [34, 30.2], [48, 30.6], [54, 30], [57, 29.4], [59.6, 31], [61, 32.6], [60.6, 37.4], [56, 38.2], [50, 37.2], [44, 38.4], [37, 37.2], [30, 38.4]],
        function (px, py) { return 0.42 + 0.14 * noise(px * 0.3, py * 0.8) - 0.008 * (px - 23); }, 3);
      F.path([[23, 32.6], [25, 31], [30, 29.6], [34, 30.2], [48, 30.6], [54, 30], [57, 29.4], [59.6, 31], [61, 32.6]], 0.95, 3);
      F.path([[23.4, 37.4], [30, 38.4], [37, 37.2], [44, 38.4], [50, 37.2], [56, 38.2], [60.6, 37.4]], 0.12, 0, { mode: 0 });
      F.line(23, 32.6, 23.4, 37.4, 0.8, 3); F.line(61, 32.6, 60.6, 37.4, 0.5, 3);
      /* sotto il lenzuolo, la forma: i piedi, le mani */
      F.path([[27, 31.4], [29, 30.4], [31, 31.4]], 0.7, 0, { mode: 0 }); F.path([[40, 31.6], [43, 30.8], [46, 31.6]], 0.7, 0, { mode: 0 });
    }
    /* i due ceri davanti, più grandi */
    cero(F, 15, 49, 31, wax + 1, t, 3, true); cero(F, 67, 49, 31, wax + 1, t, 4, true);
    /* Marta, in nero, sulla sedia impagliata: fa la guardia */
    if (!st.noMarta) {
      F.line(82, 26.4, 82, 49, 0.45, 1, { st: 2 }); F.line(72.6, 41.4, 82, 41.4, 0.45, 1); F.line(73.4, 42, 73.4, 49, 0.45, 1, { st: 2 });
      for (y = 28; y < 34; y += 2) { F.line(80.6, y, 82, y, 0.3, 1); }
      /* un po' di luce dei ceri sul muro, perché il nero si stacchi */
      F.glow(76, 33, 12, 10, 0.1, 1);
      /* il cappotto abbottonato fino al mento, le ginocchia, le gambe */
      F.poly([[72.6, 40.8], [73, 33], [74.2, 30.4], [79.6, 30.4], [81, 34], [80.8, 40.8]], 0.02, 0);
      F.poly([[68.6, 39.6], [80.6, 39.6], [80.6, 42.6], [71.6, 42.6], [71, 49], [67.8, 49], [68.2, 41.6]], 0.02, 0);
      F.path([[74.2, 30.4], [73, 33], [72.6, 39.4]], 0.7 * br, 1); F.path([[72.6, 39.4], [68.6, 39.6], [68.2, 41.6], [67.8, 48.6]], 0.62 * br, 1);
      F.path([[80.4, 30.4], [81, 34], [80.8, 40.8]], 0.45, 0); F.line(71.6, 43, 71, 49, 0.4, 0); F.line(66.4, 49.2, 71, 49.2, 0.5, 0);
      for (i = 0; i < 4; i++) { pt(F, 73.8, 32 + i * 1.8, 0.8 * br, 1, 0, 46); }
      /* la testa sotto il velo, che le scende sulle spalle */
      F.poly([[74.2, 30.6], [74.4, 26.6], [75.6, 25], [77.6, 24.6], [79.6, 25.8], [80.6, 28], [81.2, 32.4], [78.6, 30.6]], 0.02, 0);
      F.path([[74.4, 26.6], [75.6, 25], [77.6, 24.6], [79.6, 25.8], [80.6, 28], [81.2, 32.4]], 0.5, 0);
      /* il viso: un profilo chiaro */
      F.rect(74.6, 27.2, 75.8, 29.4, 0.62 * br, 3); pt(F, 74, 28.4, 0.7 * br, 1, 0, 60);
      for (i = 0; i < 3; i++) { pt(F, 77 + i * 1.2, 27 + (i % 2), 0.24, 0, 2, 58); }
      /* le mani in grembo */
      F.ell(71.6, 38.8, 1.3, 0.7, 0.6, 3);
      /* il fiato, nel freddo */
      for (i = 0; i < 3; i++) { a = (t * 0.5 + i * 0.5) % 3; if ((t * 0.5) % 3 < 1.6) { pt(F, 72.6 - a * 1.5, 29.4 - a * 0.5, 0.36 - a * 0.1, 0, 2, i % 2 ? 126 : 39); } }
    }
    /* i ceri si riflettono sul pavimento */
    F.glow(15, 50.4, 7, 2, 0.24, 1); F.glow(67, 50.4, 7, 2, 0.24, 1); F.glow(42, 41, 22, 2.4, n ? 0.14 : 0.08, 1);
    cap(F);
  }

  /* ================= LA DIREZIONE LAVORI ================= */
  function direzione(F, t, st) {
    st = st || {};
    var i, x, y, a, lamp = 0.9 + 0.1 * noise(t * 1.4, 8), k;
    /* pareti chiare, zoccolo di legno, parquet lucido */
    F.shade(0, 0, 84, 30, function (px, py) { return 0.05 + 0.035 * noise(px * 0.1, py * 0.2); }, 1, 0, "ab15", 400);
    F.shade(0, 30, 84, 40, function (px, py) { return 0.085 + 0.03 * noise(px * 0.2, py * 0.4); }, 1, 0, "ab16", 400);
    F.line(0, 30, 84, 30, 0.3, 1);
    for (x = 3; x < 84; x += 9) { F.line(x, 31, x, 39.6, 0.14, 1, { st: 2 }); }
    F.shade(0, 40, 84, 56, function (px, py) { return 0.07 + 0.04 * noise(px * 0.3, py * 0.6); }, 1, 0, "ab17", 400);
    F.line(0, 40, 84, 40, 0.34, 1);
    /* il parquet, a spina */
    for (y = 42; y < 56; y += 2.8) { for (x = ((Math.round(y / 2.8)) % 2 ? 0 : 3); x < 84; x += 6) { F.line(x, y + 1, x + 2.4, y, 0.2, 1, { st: (Math.round(x / 6) + Math.round(y / 2.8)) % 2 ? 1 : 3 }); } }
    /* la finestra grande: il lago, e la diga che lo chiude */
    F.setClip(5, 5, 38, 25);
    F.shade(4, 4, 39, 19, function (px, py) { return 0.14 + 0.3 * smooth(0.3, 0.72, fbm(px * 0.05 + t * 0.03, py * 0.24 + 2)) + 0.05 * noise(px * 0.1 + t * 0.05, py * 0.6); }, 0, 0, "ab18", 4);
    F.poly([[4, 26], [4, 9], [10, 12], [15, 17], [18, 19], [4, 19]], 0.07, 0); F.path([[4, 9], [10, 12], [15, 17], [18, 19]], 0.7, 0);
    F.poly([[39, 26], [39, 7], [33, 11], [28, 16], [25, 19], [39, 19]], 0.07, 0); F.path([[39, 7], [33, 11], [28, 16], [25, 19]], 0.7, 0);
    for (i = 0; i < 6; i++) { F.line(5 + i * 1.8, 12.6 + i * 1, 6 + i * 1.8, 14.4 + i * 1, 0.4, 0); F.line(38 - i * 1.9, 11 + i * 1.2, 37 - i * 1.9, 12.8 + i * 1.2, 0.4, 0); }
    /* il muro bianco */
    F.poly([[15, 14.4], [28.4, 14.4], [26.6, 19.4], [17, 19.4]], function (px, py) { return 0.75 + 0.1 * noise(px, py * 0.3); }, 3, { st: 2 });
    F.rect(14.4, 13.6, 29, 14, 1.05, 3, { st: 6 });
    /* l'acqua, ferma */
    F.shade(4, 19.6, 39, 26, function (px, py) { return 0.3 + 0.2 * noise(px * 0.22 + t * 0.3, py * 1.8 + t * 0.05) + 0.2 * Math.max(0, 1 - Math.abs(px - 21.6) / 6) * noise(px * 0.7, py * 2.2 - t * 0.6); }, 0, 0, "ab19", 2);
    F.line(4, 19.6, 39, 19.6, 0.05, 0, { mode: 0 });
    F.setClip();
    F.path([[4.4, 4.4], [38.6, 4.4], [38.6, 25.6], [4.4, 25.6], [4.4, 4.4]], 0.7, 3);
    F.line(15.6, 5, 15.6, 25, 0.06, 0, { st: 2, mode: 0 }); F.line(27.4, 5, 27.4, 25, 0.06, 0, { st: 2, mode: 0 });
    F.rect(3, 26.2, 40, 26.8, 0.8, 3, { st: 6 });
    /* il giorno entra e si stende sul parquet */
    F.glow(21, 22, 30, 14, 0.12, 0);
    F.poly([[8, 41], [40, 41], [52, 55], [14, 55]], function (px, py) { return 0.16 + 0.05 * noise(px * 0.3, py); }, 0, { mode: 1 });
    /* il termosifone sotto la finestra */
    for (x = 9; x <= 33; x += 1.5) { F.line(x, 28.6, x, 38, 0.36 + 0.14 * (Math.round(x / 1.5) % 2), 0, { st: 2, mode: 0 }); }
    F.line(8.4, 28.2, 33.6, 28.2, 0.6, 0, { st: 5 }); F.line(8.4, 38.4, 33.6, 38.4, 0.3, 0); F.line(34.4, 37, 34.4, 40, 0.4, 0, { st: 2 });
    /* il caldo che sale: l'aria trema */
    for (i = 0; i < 5; i++) { a = (t * 0.9 + i * 0.8) % 4; pt(F, 11 + i * 5 + Math.sin(t * 1.3 + i) * 0.7, 27.4 - a * 0.5, 0.3 - a * 0.06, 1, 2, a % 1 > 0.5 ? 41 : 40); }
    /* l'orologio */
    F.ell(48, 9, 3.6, 2.2, 0.05, 0); a = t * 0.35;
    for (i = 0; i < 12; i++) { pt(F, 48 + 3.6 * Math.cos(i * PI / 6), 9 + 2.2 * Math.sin(i * PI / 6), i % 3 ? 0.6 : 1, 3, 0, i % 3 ? 46 : 111); }
    F.line(48, 9, 48 + 2.6 * Math.sin(a), 9 - 1.6 * Math.cos(a), 0.9, 3, { mode: 0 }); F.line(48, 9, 49.4, 8.2, 0.5, 0, { mode: 0 });
    /* la fotografia della prima pietra: molte autorità */
    box(F, 62, 5, 80, 16, 0.03, 0.7, 0, 1); F.rect(64, 6.6, 78, 14.4, 0.16, 0);
    for (i = 0; i < 5; i++) { x = 66 + i * 2.6; pt(F, x, 9.6, 0.8, 3, 0, 111); F.line(x, 10.6, x, 13.4, 0.06, 0, { st: 2, mode: 0 }); pt(F, x, 11, 0.5, 0, 0, i === 2 ? 86 : 72); }
    F.line(64, 14, 78, 14, 0.4, 0); F.line(66, 4.4, 71, 2.6, 0.3, 0); F.line(76, 4.4, 71, 2.6, 0.3, 0);
    /* il plastico sotto la campana di vetro, in primo piano */
    F.rect(3, 46, 35, 47, 0.5, 1, { st: 6 }); F.line(6, 47, 6, 56, 0.3, 1, { st: 2 }); F.line(32, 47, 32, 56, 0.3, 1, { st: 2 }); F.rect(3, 47.4, 35, 48.6, 0.07, 1);
    F.rect(6, 36, 32, 45.6, 0.045, 4);
    F.poly([[6, 45.6], [6, 38.4], [10, 39.6], [14, 43], [16, 45.6]], 0.1, 5); F.path([[6, 38.4], [10, 39.6], [14, 43], [16, 45.6]], 0.6, 5);
    F.poly([[32, 45.6], [32, 37.8], [27.4, 39.4], [24, 42.6], [22.4, 45.6]], 0.1, 5); F.path([[32, 37.8], [27.4, 39.4], [24, 42.6], [22.4, 45.6]], 0.6, 5);
    /* il laghetto di gesso, e il suo muro bianco */
    for (i = 0; i < 3; i++) { F.line(13 + i, 40.4 + i * 0.3, 25 - i, 40.4 + i * 0.3, 0.34, 4, { st: i % 2 ? 4 : 5, mode: 0 }); }
    F.poly([[15, 41.6], [23.4, 41.6], [22.4, 45.6], [16, 45.6]], 0.85, 3, { st: 2 }); F.rect(14.6, 41, 23.8, 41.2, 1.05, 3, { st: 6 });
    F.text(8, 44.6, "M.", 0.5, 0);
    /* il vetro: contorno, e due riflessi che scorrono */
    F.path([[5.4, 45.8], [5.4, 35.4], [32.6, 35.4], [32.6, 45.8]], 0.75, 0);
    k = (t * 0.25) % 1;
    F.line(8 + k * 3, 36.4, 6.4, 38.4 + k * 2, 0.95, 3); F.line(29 + k * 2, 36.4, 26 + k * 2, 39.6, 0.6, 3);
    /* la scrivania, col fascicolo sotto la lampada */
    F.rect(56, 37, 84, 38, 0.6, 1, { st: 6 }); F.rect(57, 38.4, 84, 50, 0.07, 1); F.path([[57, 50], [57, 38.6]], 0.36, 1);
    box(F, 60, 40.4, 70, 44.4, 0.05, 0.3, 1); box(F, 73, 40.4, 83, 44.4, 0.05, 0.3, 1); pt(F, 65, 42.4, 0.8, 1, 0, 45); pt(F, 78, 42.4, 0.8, 1, 0, 45);
    F.line(57, 50, 84, 50, 0.3, 1);
    /* la lampada da tavolo */
    F.line(79, 31.6, 79, 36.6, 0.5, 0, { st: 2 }); F.line(77.4, 36.6, 80.6, 36.6, 0.5, 0, { st: 6 });
    F.poly([[75.4, 31.4], [82.6, 31.4], [81, 28.6], [77, 28.6]], 0.34, 5); F.path([[75.4, 31.4], [77, 28.6], [81, 28.6], [82.6, 31.4]], 0.7, 5);
    F.rect(76.4, 31.6, 81.6, 32, 1.1 * lamp, 1);
    F.cone(79, 32.2, 66, 84, 36.4, 0.5 * lamp, 1, t);
    F.glow(79, 32, 9, 4.6, 0.5 * lamp, 1); F.glow(74, 37, 13, 2.6, 0.4 * lamp, 1);
    /* il fascicolo */
    F.poly([[62.4, 36.4], [72.4, 36.4], [73.6, 34.4], [64, 34.4]], 0.8, 3); F.path([[62.4, 36.4], [64, 34.4], [73.6, 34.4]], 0.5, 0, { mode: 0 });
    F.text(66, 35.4, "SIMA", 0.12, 0);
    /* Morandin, in piedi: cappotto chiaro, sciarpa bianca */
    if (!st.noMorandin) {
      F.poly([[44.4, 52], [43.4, 30], [45, 25.6], [47.6, 23.8], [54.4, 23.8], [57, 25.6], [58.6, 30], [57.6, 52]], function (px, py) { return 0.3 + 0.06 * noise(px * 0.4, py * 0.3) + (px > 54 ? 0.12 : 0); }, 3);
      F.path([[44.4, 52], [43.4, 30], [45, 25.6], [47.6, 23.8]], 0.8, 0); F.path([[54.4, 23.8], [57, 25.6], [58.6, 30], [57.6, 52]], 0.95, 1);
      F.line(44.4, 52, 57.6, 52, 0.5, 0);
      /* i risvolti, i bottoni, le maniche */
      F.path([[48.6, 24.6], [50.4, 31], [50.2, 51]], 0.06, 0, { mode: 0 }); F.path([[53.4, 24.6], [51.6, 31]], 0.06, 0, { mode: 0 });
      pt(F, 52, 35, 0.06, 0, 0, 111); pt(F, 52, 40, 0.06, 0, 0, 111);
      F.line(45.6, 28, 46, 41, 0.08, 0, { st: 2, mode: 0 }); F.line(56.4, 28, 56, 37, 0.08, 0, { st: 2, mode: 0 });
      /* i calzoni scuri, le scarpe */
      F.rect(47, 52.4, 50, 56, 0.04, 0); F.rect(52, 52.4, 55, 56, 0.04, 0); F.line(47, 52.4, 47, 56, 0.4, 0, { st: 2 }); F.line(55, 52.4, 55, 56, 0.4, 0, { st: 2 });
      /* la sciarpa bianca */
      F.poly([[48.8, 23.6], [53.2, 23.6], [52.6, 26.4], [51.6, 30.4], [50, 30.4], [49.6, 26.4]], 1, 3);
      /* la testa: capelli lisciati, viso in luce dalla finestra */
      F.ell(51, 20.6, 2.5, 2.4, 0.62, 3); F.ell(51.2, 18.6, 2.6, 1, 0.04, 0); F.path([[48.6, 19.6], [49.4, 18], [52.6, 17.8], [53.6, 19.6]], 0.5, 0);
      pt(F, 50, 20.6, 0.05, 0, 0, 45); pt(F, 52, 20.6, 0.05, 0, 0, 45); pt(F, 51, 22, 0.1, 0, 0, 95);
      /* la mano con la sigaretta: l'unico rosso */
      F.ell(57.6, 37.6, 1, 0.7, 0.6, 3);
      k = 0.5 + 0.5 * Math.sin(t * 0.7); pt(F, 59.4, 37.4, 0.6 + 0.6 * k, 2, 0, 42); F.glow(59.4, 37.4, 2.4, 1.4, 0.24 * k, 2);
      fumo(F, 59.6, 36.4, t * 0.8, 7, 12, 0.6, -0.08, 5);
    }
    cap(F);
  }

  /* ================= LA BARACCA DEL GEOLOGO ================= */
  function baracca(F, t, st) {
    st = st || {};
    var i, x, y, a, tr = Math.sin(t * 23) * 0.3 + Math.sin(t * 37 + 1) * 0.2, ph = t % 6.5, sc = ph > 5.4 && ph < 6.1 ? Math.sin((ph - 5.4) * 27) * 2.2 : 0, off = t * 2.2, d, n, yy, py0;
    /* quattro pareti di abete */
    F.shade(0, 0, 84, 40, function (px, py) { return 0.035 + 0.035 * noise(px * 0.5, py * 0.07); }, 1, 0, "ab20", 400);
    for (x = 2; x < 84; x += 5) { F.line(x, 0, x, 39.6, 0.13 + 0.05 * hash(x), 1, { st: 2 }); }
    for (i = 0; i < 9; i++) { pt(F, 6 + i * 9.4, 4 + ((i * 37) % 30), 0.3, 1, 0, 111); }
    F.shade(0, 40, 84, 56, function (px, py) { return 0.05 + 0.04 * noise(px * 0.12, py * 2); }, 1, 0, "ab21", 400);
    F.line(0, 40, 84, 40, 0.3, 1);
    for (i = 0; i < 4; i++) { F.line(0, 43.4 + i * 3.6, 84, 43.4 + i * 3.6, 0.13, 1, { st: 4 }); }
    /* la finestra sola: fuori, la neve e un pezzo di lago */
    F.shade(61, 5, 74, 13, function (px, py) { return 0.3 + 0.3 * fbm(px * 0.08 + t * 0.04, py * 0.25); }, 0, 0, "ab22", 4);
    F.poly([[61, 13], [61, 10], [66, 8.4], [70, 10.4], [74, 9.4], [74, 13]], 0.16, 0); F.path([[61, 10], [66, 8.4], [70, 10.4], [74, 9.4]], 0.95, 3, { mode: 0 });
    F.shade(61, 13.4, 74, 17, function (px, py) { return 0.4 + 0.25 * noise(px * 0.3 + t * 0.3, py * 1.7); }, 0, 0, "ab23", 2);
    F.rect(61, 17.4, 74, 19, 0.9, 3);
    F.path([[60.4, 4.4], [74.6, 4.4], [74.6, 19.4], [60.4, 19.4], [60.4, 4.4]], 0.7, 3);
    F.line(67.5, 5, 67.5, 19, 0.06, 0, { st: 2, mode: 0 }); F.line(61, 12, 74, 12, 0.06, 0, { mode: 0 });
    F.rect(59, 20, 76, 20.6, 0.7, 3, { st: 6 });
    /* la lavagna, con la tabella */
    box(F, 3, 4, 27, 24, 0.03, 0.6, 0, 1); F.rect(3, 24.6, 27, 25.2, 0.4, 1, { st: 6 });
    F.text(5, 6, "QUOTA", 0.9, 3); F.text(19, 6, "MM", 0.9, 3);
    F.line(4.4, 8, 25.6, 8, 0.5, 3); F.line(15, 5.4, 15, 22.6, 0.4, 3, { st: 2 });
    F.text(7, 10.6, "680", 0.85, 3); F.text(20, 10.6, "3", 0.85, 3);
    F.text(7, 13.6, "700", 0.85, 3); F.text(19, 13.6, "12", 0.85, 3);
    F.text(7, 16.6, "710", 0.85, 3); F.text(19, 16.6, "35", 0.85, 3);
    F.text(7, 20, "715", 1, 3); F.text(20, 20, "?", 1.1, 2);
    /* il punto di domanda, cerchiato */
    F.path([[17.4, 20], [18.4, 18.6], [21.6, 18.6], [22.6, 20], [21.6, 21.4], [18.4, 21.4], [17.4, 20]], 0.7, 2);
    pt(F, 9, 24, 0.9, 3, 0, 61);
    /* le carte del versante: curve di livello, e la crepa segnata */
    box(F, 31, 5, 47, 21, 0.2, 0.7, 3, 3); pt(F, 32, 6, 0.03, 0, 0, 46); pt(F, 46, 6, 0.03, 0, 0, 46);
    for (i = 0; i < 3; i++) { for (n = 0; n < 12; n++) { a = n * PI / 6; pt(F, 37 + (5 - i * 1.6) * Math.cos(a), 12 + (4.4 - i * 1.4) * Math.sin(a), 0.03, 0, 0, n % 3 === 0 ? 45 : (n % 3 === 1 ? 47 : 92)); } }
    F.path([[39, 17.6], [41, 15.4], [42.6, 17.4], [44.4, 15], [46, 18]], 1, 2, { mode: 0 });
    F.line(33, 19.4, 38, 19.4, 0.03, 0, { mode: 0 });
    /* il calendario a blocchetto: fermo all'otto */
    box(F, 50, 6, 57, 15, 0.07, 0.7, 3, 3); F.line(50, 8.4, 57, 8.4, 0.5, 3);
    F.text(52, 7, "FEB", 0.9, 3); F.text(53, 11, "8", 1.1, 3); F.line(51.6, 13.4, 55.4, 13.4, 0.3, 0);
    pt(F, 53.5, 5, 0.8, 0, 0, 39);
    /* la stufetta, fredda: ghisa nera, nessuna brace */
    F.rect(79.4, 0, 80.6, 24, 0.07, 0); F.line(79, 0, 79, 24, 0.34, 0, { st: 2 });
    box(F, 76, 25, 83.6, 45, 0.04, 0.62, 0); F.rect(75, 23.8, 84, 24.6, 0.5, 0, { st: 6 });
    box(F, 77.6, 30, 82, 36, 0.03, 0.34, 0); pt(F, 81, 33, 0.5, 0, 0, 111); F.line(78, 39, 82, 39, 0.26, 0); F.line(78, 41, 82, 41, 0.26, 0);
    F.line(76.6, 45, 76.6, 48, 0.4, 0, { st: 2 }); F.line(83, 45, 83, 48, 0.4, 0, { st: 2 });
    /* il tavolo */
    F.rect(6, 37, 70, 38, 0.6, 1, { st: 6 }); F.rect(8, 38.4, 68, 43.6, 0.07, 1); F.line(8, 43.8, 68, 43.8, 0.3, 1);
    F.rect(9, 44, 10.6, 56, 0.07, 1); F.line(9, 44, 9, 56, 0.34, 1, { st: 2 }); F.rect(65.4, 44, 67, 56, 0.07, 1); F.line(67, 44, 67, 56, 0.34, 1, { st: 2 });
    box(F, 46, 39.4, 62, 43, 0.05, 0.3, 1); pt(F, 54, 41.2, 0.7, 1, 0, 45);
    /* il cassetto forzato: tirato fuori di traverso, la serratura scheggiata */
    F.poly([[14, 39.2], [32, 40], [32, 46.4], [13.4, 45]], 0.03, 0); F.path([[14, 39.2], [32, 40], [32, 46.4], [13.4, 45], [14, 39.2]], 0.7, 1);
    F.poly([[15.6, 40.6], [30.4, 41.2], [30.4, 44.8], [15.2, 44]], 0.1, 1);
    pt(F, 23, 40, 0.03, 0, 0, 0); F.line(22, 39.4, 20.6, 37.6, 0.95, 3); F.line(23.4, 39.6, 24.4, 37.8, 0.95, 3); F.line(25, 39.8, 26.6, 38.6, 0.8, 3);
    pt(F, 23, 41.4, 1, 3, 0, 120);
    /* la custodia degli occhiali */
    F.poly([[12, 36.4], [22, 36.4], [21.4, 34.6], [12.6, 34.6]], 0.14, 4); F.path([[12, 36.4], [12.6, 34.6], [21.4, 34.6], [22, 36.4]], 0.7, 0); F.line(12, 36.4, 22, 36.4, 0.4, 0);
    pt(F, 15.4, 35.6, 0.9, 3, 0, 111); pt(F, 16.4, 35.6, 0.9, 3, 0, 45); pt(F, 17.4, 35.6, 0.9, 3, 0, 111);
    /* il sismografo: base, tamburo di carta che gira, pennino che trema */
    F.rect(33, 35.6, 61, 36.4, 0.3, 0, { st: 6 });
    F.line(35, 28, 35, 35.4, 0.5, 0, { st: 2 }); F.line(57, 28, 57, 35.4, 0.5, 0, { st: 2 });
    F.rect(36, 26.6, 56, 34.4, 0.1, 3); F.line(36, 26.6, 36, 34.4, 0.6, 3, { st: 2 }); F.line(56, 26.6, 56, 34.4, 0.6, 3, { st: 2 });
    F.line(36, 26.2, 56, 26.2, 0.8, 3, { st: 5 }); F.line(36, 34.8, 56, 34.8, 0.5, 3, { st: 5 });
    /* le righe della carta scorrono: è così che si vede girare */
    for (i = 0; i < 4; i++) { yy = 26.8 + ((i * 2 + t * 1.3) % 8); for (x = 37; x < 56; x += 3) { pt(F, x, yy, 0.3, 3, 0, 46); } }
    /* il tracciato: una riga con i suoi denti, che viene avanti da destra */
    py0 = 30.6;
    for (x = 37; x <= 55; x++) {
      n = Math.floor(x + off); d = hash(n * 1.37) > 0.82 ? (hash(n + 0.5) - 0.3) * 3.4 : (hash(n * 3.1) - 0.5) * 0.5;
      if (x === 55) { d = tr + sc; }
      y = py0 - d;
      if (Math.abs(d) > 0.8) { F.line(x, py0, x, y, 1, 3, { st: 2, mode: 0 }); pt(F, x, y, 1, 3, 0, d > 0 ? 94 : 118); } else { pt(F, x, py0, 0.9, 3, 0, Math.abs(d) > 0.18 ? (d > 0 ? 39 : 46) : 45); }
    }
    /* il braccio col pennino, e il peso */
    F.line(64, 23.6, 64, 35.4, 0.5, 0, { st: 2 }); box(F, 62.6, 21.4, 65.4, 23.4, 0.1, 0.6, 0);
    F.line(63, 24.4, 56, py0 - tr - sc, 0.85, 0, { mode: 0 });
    pt(F, 55.4, py0 - tr - sc, 1.1, sc ? 2 : 3, 0, 60);
    if (sc) { F.glow(55, py0, 4, 2.4, 0.3, 2); }
    /* la luce della finestra, di traverso sul tavolo */
    beam(F, 67, 13, 2.45, 46, 4, 0.06, 0.42, 3, t);
    F.glow(67.5, 12, 12, 9, 0.16, 0);
    F.poly([[30, 46], [52, 46], [44, 55], [20, 55]], 0.1, 3, { mode: 1 });
    /* il fiato della stanza: polvere nella luce */
    for (i = 0; i < 8; i++) { x = 40 + hash(i + 11) * 26 + Math.sin(t * 0.35 + i) * 1.4; y = 20 + ((hash(i + 31) * 16 + t * (0.25 + 0.2 * hash(i))) % 16); pt(F, x, y, 0.6, 3, 2, 46); }
    cap(F);
  }

  A.add({ fermataGiorno: fermataGiorno, pieveGiorno: pieveGiorno, camera3Giorno: camera3Giorno, osteriaNotte: osteriaNotte, chiesa: chiesa, direzione: direzione, baracca: baracca });
})();
