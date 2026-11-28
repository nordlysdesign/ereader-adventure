/* ==================================================================
   PER TELEFONO: «Acqua Cheta», tutta.
   Quello che l'interfaccia a tocchi deve sapere di una storia: quale
   scena sta in quale stanza, i filmati, i suoni. Il motore resta
   quello di sempre.
   Un filmato è una fila di inquadrature: scena, stato e camera che
   cambiano col tempo, e una didascalia che si scrive da sola.
   u = secondi dall'inizio dell'inquadratura, tt = dall'inizio del
   filmato. I suoni (cues) partono a un tempo del filmato.
   ================================================================== */
var AsciiStory = (function () {
  "use strict";
  var mix = Ascii.mix, smooth = Ascii.smooth;
  function ease(u, d) { return smooth(0, d, u); }

  /* il prologo: la corriera che sale, Ada che resta, poi il coronamento della notte dell'8 */
  function prologo(pages) {
    var a = pages[0].split("\n\n"), b = pages[1].split("\n\n");
    return { name: "prologo", cues: [{ t: 0.2, snd: "corriera" }], steps: [
      { scene: "fermata", text: a[0], st: function (u) { return { bus: Math.max(0.02, 1 - u / 10), noAda: true }; }, cam: function (u) { var k = ease(u, 11); return [42, mix(27, 28, k), mix(1.7, 1, k)]; } },
      { scene: "fermata", text: a[1], st: function (u) { return { bus: u / 15 }; }, cam: function () { return [42, 28, 1]; }, snd: "riparte" },
      { scene: "digaMorto", text: b[0], st: function () { return {}; }, cam: function (u) { var k = ease(u, 14); return [mix(42, 50, k), mix(28, 36, k), mix(1, 1.35, k)]; } },
      { scene: "digaMorto", text: b[1], st: function () { return {}; }, cam: function (u) { var k = ease(u, 14); return [mix(50, 56, k), mix(36, 42, k), mix(1.35, 1.7, k)]; } }
    ] };
  }
  /* la telefonata: una battuta per inquadratura; alla fine la camera va su chi ascolta */
  function chiamata(text, note) {
    var lines = text.split("\n"), steps = [], i;
    for (i = 0; i < lines.length; i++) {
      (function (i) {
        var last = i === lines.length - 1;
        steps.push({ scene: "m_chiamata", text: lines[i], st: function () { return {}; },
          cam: function (u) { var k = ease(u, 3); return last ? [mix(30, 64, k), mix(30, 32, k), mix(1.15, 1.7, k)] : (i === 0 ? [mix(42, 28, k), mix(28, 32, k), mix(1, 1.2, k)] : [28 + (i % 2) * 2, 32, 1.2]); } });
      })(i);
    }
    if (note) { steps.push({ scene: "m_chiamata", text: note, st: function () { return {}; }, cam: function () { return [64, 32, 1.7]; } }); }
    return { name: "chiamata", loop: "linea", cues: [], steps: steps };
  }
  /* il colpo: comincia tre secondi dopo l'inizio, qualunque cosa si stia leggendo */
  function colpo(text) {
    var lines = text.split("\n");
    function st(u, tt) { return { buio: true, colpo: tt > 3 ? tt - 3 : undefined }; }
    return { name: "colpo", cues: [{ t: 4.2, snd: "colpo" }], steps: [
      { scene: "camera3", text: lines[0], st: st, cam: function (u) { var k = ease(u, 5); return [mix(42, 47, k), mix(28, 22, k), mix(1, 1.2, k)]; }, min: 7 },
      { scene: "camera3", text: lines[1] || "", st: st, cam: function (u) { var k = ease(u, 6); return [mix(47, 50, k), mix(22, 22, k), mix(1.2, 1.5, k)]; } },
      { scene: "camera3", text: lines.slice(2).join(" "), st: st, cam: function (u) { var k = ease(u, 6); return [mix(50, 52, k), mix(22, 27, k), mix(1.5, 1.8, k)]; } }
    ].filter(function (s) { return s.text; }) };
  }
  /* un finale: prima la spina infilata nel quadro, poi quello che ne viene */
  function finale(tx, fin, text) {
    var lines = text.split("\n").filter(function (x) { return x; }), steps = [], i;
    for (i = 0; i < lines.length; i++) {
      (function (i) {
        steps.push(i === 0 ?
          { scene: tx, text: lines[0], st: function () { return {}; }, min: 6, cam: function (u) { var k = ease(u, 8); return [42, 28, mix(1, 1.25, k)]; } } :
          { scene: fin, text: lines[i], st: function () { return {}; }, cam: function (u) { var k = ease(u, 10), z = 1 + 0.1 * Math.min(i - 1, 4); return [42, 28, mix(z, z + 0.12, k)]; } });
      })(i);
    }
    return { name: "finale", loop: "linea", cues: [{ t: 0.1, snd: "scatto" }], steps: steps };
  }
  function fin(blocks, i) {
    var f = blocks[i + 2] && blocks[i + 2].t === "img" ? blocks[i + 2].id : blocks[i].id;
    return { def: finale(blocks[i].id, f, blocks[i + 1].s), take: f === blocks[i].id ? 2 : 3 };
  }
  function night(ch) { return ch === 1 || ch === 4; }
  /* nel capitolo 4 è sereno: le scene di notte smettono di nevicare */
  function notte(id, ch) { return ch === 4 ? [id, { sereno: true }] : id; }
  var ROOM = {
    "Fermata della corriera": function (ch) { return night(ch) ? notte("fermata", ch) : "fermataGiorno"; },
    "Piazza della Pieve": function (ch) { return night(ch) ? notte("pieve", ch) : "pieveGiorno"; },
    "Albergo «Alla Posta»": function (ch) { return ch <= 3 ? "osteria" : "osteriaNotte"; },
    "Camera 3": function (ch) { return night(ch) ? "camera3" : "camera3Giorno"; },
    "La Pieve, cappella laterale": function (ch) { return ch === 4 ? ["chiesa", { notte: true }] : "chiesa"; },
    "Strada del lago": function (ch) { return ch === 4 ? "lago" : "lagoGiorno"; },
    "Direzione lavori S.I.M.A.": function () { return "direzione"; },
    "Baracca del geologo": function () { return "baracca"; },
    "Coronamento della diga": function (ch) { return ch === 4 ? "digaNotte" : "diga"; },
    "Cunicolo d'ispezione n. 2": function () { return "cunicolo"; },
    "Il centralino": function () { return "centralino"; }
  };

  return {
    trial: 0,
    /* la scena di una stanza: un id, oppure [id, stato] */
    scene: function (room, ch) { return ROOM[room] ? ROOM[room](ch) : "fermata"; },
    map: "mappa",
    prologo: prologo,
    /* un filmato comincia da una tavola del motore: riceve i blocchi del turno e l'indice della tavola,
       e dice quali blocchi si è preso (take) e cosa dire dopo */
    films: {
      m_chiamata: function (blocks, i) {
        var note = blocks[i + 2] && blocks[i + 2].t === "note" ? blocks[i + 2].s : "";
        return { def: chiamata(blocks[i + 1].s, note), take: note ? 3 : 2, after: "Esci dalla cabina. Olga sta già guardando altrove." };
      },
      m_colpo: function (blocks, i) { return { def: colpo(blocks[i + 1].s), take: 2 }; },
      tx_milano: fin, tx_giornale: fin, tx_diga: fin, tx_paese: fin
    },
    /* l'ambiente: quanto vento, quanta sala, quanta pioggia, da 0 a 1 */
    ambience: function (room, ch) {
      if (/Albergo/.test(room)) { return { vento: 0.12, sala: 1, pioggia: 0 }; }
      if (/centralino/.test(room)) { return { vento: 0.05, sala: 0.5, pioggia: 0 }; }
      if (/Camera|Direzione|Baracca/.test(room)) { return { vento: 0.35, sala: /Direzione/.test(room) ? 0.5 : 0, pioggia: 0 }; }
      if (/Pieve, cappella/.test(room)) { return { vento: 0.15, sala: 0.1, pioggia: 0 }; }
      if (/Cunicolo/.test(room)) { return { vento: 0.05, sala: 0.35, pioggia: 0 }; }
      return { vento: ch === 3 ? 0.7 : 1, sala: 0, pioggia: 0 };
    },
    /* i rumori che capitano ogni tanto, stanza per stanza */
    random: function (room, ch) {
      if (/Albergo/.test(room)) { return ch === 4 ? ["legna"] : ["macchina", "legna"]; }
      if (/Cunicolo/.test(room)) { return ["goccia", "goccia", "goccia"]; }
      if (/centralino/.test(room)) { return ["scatto"]; }
      if (/Coronamento|Strada/.test(room) && ch >= 3) { return ["onda", "goccia"]; }
      return [];
    },
    /* la musica: un tema per zona */
    music: function (room, ch, end) {
      if (end) { return "fine"; }
      if (/centralino/.test(room) || (ch === 4 && /Coronamento|Strada/.test(room))) { return "tensione"; }
      if (/Albergo|Camera|cappella|Direzione|Baracca/.test(room)) { return "interno"; }
      if (/Coronamento|Cunicolo|Strada/.test(room)) { return "alto"; }
      return ch === 4 ? "tensione" : "esterno";
    },
    /* parole del testo che fanno partire un suono */
    cues: [[/Milano in cabina/, "squillo"], [/La chiavetta di Marta entra/, "ferro"], [/La chiave grossa gira/, "ferro"], [/Il tappo di latta viene via/, "scatto"], [/Metti la cuffia/, "scatto"]]
  };
})();
