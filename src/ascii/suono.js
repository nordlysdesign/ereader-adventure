/* ==================================================================
   PER TELEFONO: il suono e la musica. Tutto sintetizzato, nessun file.
   Parte al primo tocco (i telefoni non lasciano fare altrimenti); suoni
   e musica si spengono ognuno per conto suo da Aa, e la scelta resta
   in memoria.
   ================================================================== */
var Suono = (function () {
  "use strict";
  var ac = null, master = null, on = true, noiseBuf = null, amb = {}, loops = {}, KEY = "ascii.suono", want = { vento: 1, sala: 0, pioggia: 0 }, randoms = [];
  try { on = localStorage.getItem(KEY) !== "no"; } catch (e) { on = true; }

  function init() {
    var AC = window.AudioContext || window.webkitAudioContext, d, i, last = 0;
    if (ac || !AC) { if (ac && ac.state === "suspended") { ac.resume(); } return; }
    try {
      ac = new AC(); master = ac.createGain(); master.gain.value = on ? 0.9 : 0; master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); d = noiseBuf.getChannelData(0);
      for (i = 0; i < d.length; i++) { d[i] = Math.random() * 2 - 1; }
      /* vento: rumore in una banda che si sposta piano */
      amb.vento = band(520, 0.7, 0); lfo(amb.vento.f.frequency, 0.11, 260); lfo(amb.vento.g.gain, 0.07, 0.012);
      /* la sala: un fondo basso, caldo */
      amb.sala = band(140, 0.5, 0);
      /* la pioggia: un soffio alto, fitto */
      amb.pioggia = band(5200, 0.3, 0, "highpass");
      setAmb(want);
      musicSetup();
    } catch (e) { ac = null; }
  }
  function src() { var s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.start(0, Math.random() * 1.5); return s; }
  function band(freq, q, gain, type) {
    var s = src(), f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = type || "bandpass"; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(master);
    return { s: s, f: f, g: g };
  }
  function lfo(param, hz, depth) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); }
  function ramp(param, v, sec) { var n = ac.currentTime; param.cancelScheduledValues(n); param.setValueAtTime(param.value, n); param.linearRampToValueAtTime(v, n + (sec || 0.8)); }
  /* un colpetto di rumore: tasti, legna, vetri */
  function click(freq, dur, gain, when) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime + (when || 0);
    s.buffer = noiseBuf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 2;
    g.gain.setValueAtTime(gain, n); g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(n, Math.random()); s.stop(n + dur + 0.02);
  }
  function tone(type, f0, f1, dur, gain, when) {
    var o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + (when || 0);
    o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), n + dur);
    g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(gain, n + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, n + dur);
    o.connect(g); g.connect(master); o.start(n); o.stop(n + dur + 0.05);
  }
  /* l'ambiente segue il luogo: quanto vento, quanta sala, quanta pioggia (da 0 a 1). Lo decide la storia */
  function setAmb(o, list) {
    want = o || want; if (list) { randoms = list; }
    if (!ac) { return; }
    ramp(amb.vento.g.gain, 0.085 * (want.vento || 0), 1.2);
    ramp(amb.sala.g.gain, 0.16 * (want.sala || 0), 1.2);
    ramp(amb.pioggia.g.gain, 0.05 * (want.pioggia || 0), 1.2);
  }
  var LOOP = {
    /* il fruscio della linea per Milano */
    linea: function () { var b = band(2600, 0.4, 0.0001); ramp(b.g.gain, 0.03, 0.6); return b; }
  };
  var PLAY = {
    tocco: function () { click(1800, 0.03, 0.05); },
    tasto: function () { click(3200 + Math.random() * 900, 0.012, 0.018); },
    /* la corriera: un motore basso che arriva, o che se ne va */
    corriera: function () { tone("sawtooth", 46, 62, 9, 0.07); tone("square", 31, 41, 9, 0.03); click(180, 9, 0.05); },
    riparte: function () { tone("sawtooth", 70, 34, 11, 0.07); tone("square", 47, 23, 11, 0.03); click(160, 10, 0.05); },
    /* due squilli del quadro: Milano in cabina */
    squillo: function () { var i, k; for (k = 0; k < 2; k++) { for (i = 0; i < 9; i++) { tone("square", 880, 880, 0.035, 0.035, k * 0.75 + i * 0.05); tone("sine", 1320, 1320, 0.035, 0.03, k * 0.75 + i * 0.05); } } },
    macchina: function () { var i, n = 3 + Math.floor(Math.random() * 6); for (i = 0; i < n; i++) { click(2400, 0.018, 0.022, i * (0.09 + Math.random() * 0.05)); } },
    legna: function () { click(700 + Math.random() * 600, 0.05, 0.03); },
    bicchiere: function () { tone("sine", 2300, 2250, 0.25, 0.012); click(5200, 0.02, 0.012); },
    /* un gettone che scende: tre note di metallo */
    gettone: function () { tone("triangle", 1900, 1700, 0.09, 0.05); tone("triangle", 2500, 2300, 0.09, 0.04, 0.09); click(900, 0.08, 0.06, 0.22); },
    ferro: function () { click(420, 0.18, 0.12); tone("square", 140, 90, 0.2, 0.04); click(1500, 0.05, 0.05, 0.16); },
    goccia: function () { tone("sine", 1400 + Math.random() * 500, 600, 0.09, 0.03); },
    scatto: function () { click(1100, 0.04, 0.09); click(600, 0.07, 0.07, 0.05); },
    /* la sirena di un piroscafo, lontana */
    sirena: function () { tone("sawtooth", 104, 98, 2.6, 0.035); tone("sine", 156, 150, 2.6, 0.03); },
    onda: function () { var b = band(700, 0.4, 0.0001); ramp(b.g.gain, 0.05, 1.4); setTimeout(function () { ramp(b.g.gain, 0.0001, 1.8); setTimeout(function () { try { b.s.stop(); } catch (e) { /* già ferma */ } }, 2200); }, 1500); },
    /* il colpo: un tonfo grave e lungo, poi i vetri */
    colpo: function () {
      var i;
      tone("sine", 58, 24, 3.4, 0.9); tone("sine", 38, 19, 4.2, 0.7, 0.15); tone("triangle", 90, 30, 1.2, 0.3);
      click(90, 2.6, 0.5); click(60, 3.6, 0.4, 0.3);
      for (i = 0; i < 14; i++) { click(4200 + Math.random() * 1500, 0.03, 0.03, 0.5 + i * 0.11 + Math.random() * 0.05); }
    }
  };
  function play(name) { if (ac && on && PLAY[name]) { try { PLAY[name](); } catch (e) { /* un suono in meno non ferma il gioco */ } } }
  function loop(name, yes) {
    if (!ac) { return; }
    if (yes && !loops[name] && LOOP[name]) { loops[name] = LOOP[name](); }
    if (!yes && loops[name]) { var b = loops[name]; ramp(b.g.gain, 0.0001, 0.4); setTimeout(function () { try { b.s.stop(); } catch (e) { /* già fermo */ } }, 600); loops[name] = null; }
  }
  /* i rumori di fondo che capitano ogni tanto: quali, lo dice la storia */
  setInterval(function () {
    if (!ac || !on || !randoms.length) { return; }
    if (Math.random() < 0.4) { play(randoms[Math.floor(Math.random() * randoms.length)]); }
  }, 2600);
  function setOn(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? "si" : "no"); } catch (e) { /* non indispensabile */ }
    if (ac) { ramp(master.gain, on ? 0.9 : 0, 0.2); }
  }

  /* ==================================================================
     LA MUSICA. Generativa: un tema per zona (lo sceglie la storia), fatto
     di accordi lenti (un tappeto di oscillatori filtrati), un basso
     morbido, e note sparse che cadono a caso dalla scala del tema. Non
     si ripete mai uguale. Tutto passa per un riverbero lungo e un filtro
     che toglie gli acuti, a volume basso: accompagna, non suona.
     Cambiando zona i temi si incrociano in dissolvenza.
     ================================================================== */
  var musicOn = true, MKEY = "ascii.musica", mOut = null, mVerb = null, mDry = null, themes = {}, current = null, wantTheme = null;
  try { musicOn = localStorage.getItem(MKEY) !== "no"; } catch (e) { musicOn = true; }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  /* i temi. chords: gli accordi in note MIDI, uno ogni `bar` battiti; beat: secondi per battito;
     notes: la scala delle note sparse, p: quanto spesso cadono; voice: il loro timbro; bass, pulse, drone: le parti in più */
  var THEMES = {
    /* il porto, il paese, all'aperto: noir notturno in re minore */
    esterno: { beat: 1.15, bar: 8, cut: 760, pad: 0.016, chords: [[50, 53, 57, 60, 64], [46, 50, 53, 57, 60], [43, 50, 53, 58, 62], [45, 49, 52, 57, 64]],
      notes: [62, 64, 65, 67, 69, 72, 74, 76, 77], p: 0.2, voice: "vibra", bass: true },
    /* dentro: locande, camere, uffici, chiese. Più raccolto, arpeggi di pianoforte */
    interno: { beat: 1.3, bar: 8, cut: 950, pad: 0.011, chords: [[48, 55, 58, 62, 63], [44, 51, 55, 58, 60], [46, 53, 56, 60, 62], [43, 50, 55, 58, 62]],
      notes: "accordo", p: 0.34, voice: "piano", bass: true },
    /* in alto e da soli: il faro, il sentiero, la diga. Una quinta vuota tenuta, e vetri */
    alto: { beat: 1.6, bar: 12, cut: 520, pad: 0.012, chords: [[45, 52, 57, 64], [45, 52, 59, 64], [43, 50, 57, 62], [45, 52, 57, 64]],
      notes: [76, 79, 81, 84, 86, 88, 91], p: 0.13, voice: "vetro", drone: [33, 40] },
    /* la notte della decisione: grappoli stretti e un battito sordo */
    tensione: { beat: 1.0, bar: 8, cut: 460, pad: 0.014, chords: [[41, 48, 49, 56], [41, 48, 51, 55], [40, 47, 48, 55], [41, 48, 49, 53]],
      notes: [65, 66, 68, 71, 72, 77], p: 0.08, voice: "vibra", pulse: true },
    /* dopo un finale: lento, e si risolve (o quasi) */
    fine: { beat: 1.55, bar: 8, cut: 820, pad: 0.014, chords: [[50, 57, 62, 65, 69], [46, 53, 58, 62, 65], [48, 55, 60, 64, 67], [45, 52, 57, 61, 64]],
      notes: [69, 72, 74, 76, 77, 81], p: 0.12, voice: "piano", bass: true }
  };
  function musicSetup() {
    var len = Math.floor(ac.sampleRate * 3.2), imp = ac.createBuffer(2, len, ac.sampleRate), c, d, i;
    /* un riverbero fatto a mano: rumore che si spegne piano */
    for (c = 0; c < 2; c++) { d = imp.getChannelData(c); for (i = 0; i < len; i++) { d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); } }
    mOut = ac.createGain(); mOut.gain.value = musicOn ? 0.75 : 0; mOut.connect(ac.destination);
    mVerb = ac.createConvolver(); mVerb.buffer = imp; var wet = ac.createGain(); wet.gain.value = 0.55; mVerb.connect(wet); wet.connect(mOut);
    mDry = ac.createGain(); mDry.gain.value = 0.6; mDry.connect(mOut);
    if (wantTheme) { setTheme(wantTheme); }
  }
  /* un tema in corso: il suo volume (per le dissolvenze), il suo filtro, e dove è arrivato */
  function makeTheme(name) {
    var T = THEMES[name], th = { name: name, T: T, g: ac.createGain(), f: ac.createBiquadFilter(), beat: 0, next: ac.currentTime + 0.3, live: true, drone: null };
    th.f.type = "lowpass"; th.f.frequency.value = T.cut; th.f.Q.value = 0.4;
    th.g.gain.value = 0.0001; th.g.connect(th.f); th.f.connect(mDry); th.f.connect(mVerb);
    if (T.drone) {
      th.drone = T.drone.map(function (m, k) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = k ? "triangle" : "sine"; o.frequency.value = hz(m); o.detune.value = k ? 4 : -3; g.gain.value = k ? 0.018 : 0.03;
        o.connect(g); g.connect(th.g); o.start(); lfo(g.gain, 0.05 + k * 0.03, 0.01); return o;
      });
    }
    return th;
  }
  function setTheme(name) {
    wantTheme = name;
    if (!ac || !mOut || !THEMES[name]) { return; }
    if (current && current.name === name) { return; }
    if (current) {
      var old = current;
      old.live = false; ramp(old.g.gain, 0.0001, 3.5);
      setTimeout(function () { if (old.drone) { old.drone.forEach(function (o) { try { o.stop(); } catch (e) { /* già fermo */ } }); } try { old.g.disconnect(); } catch (e) { /* già staccato */ } }, 12000);
    }
    current = makeTheme(name); ramp(current.g.gain, 1, 4);
  }
  /* una nota: il suo timbro, quando, quanto forte, quanto lunga */
  function note(th, m, when, gain, dur, voice) {
    var o = ac.createOscillator(), g = ac.createGain(), o2, g2, f = hz(m);
    o.frequency.value = f;
    if (voice === "piano") {
      /* un pianoforte lontano: attacco netto, coda morbida, un'armonica che si spegne prima */
      o.type = "triangle"; o2 = ac.createOscillator(); o2.type = "sine"; o2.frequency.value = f * 2; g2 = ac.createGain();
      g2.gain.setValueAtTime(gain * 0.35, when); g2.gain.exponentialRampToValueAtTime(0.0001, when + dur * 0.4);
      o2.connect(g2); g2.connect(th.g); o2.start(when); o2.stop(when + dur);
    } else if (voice === "vetro") {
      o.type = "sine"; o2 = ac.createOscillator(); o2.type = "sine"; o2.frequency.value = f * 2.76; g2 = ac.createGain();
      g2.gain.setValueAtTime(gain * 0.25, when); g2.gain.exponentialRampToValueAtTime(0.0001, when + dur * 0.5);
      o2.connect(g2); g2.connect(th.g); o2.start(when); o2.stop(when + dur);
    } else {
      /* un vibrafono: seno puro col suo tremolo lento */
      o.type = "sine"; lfoAt(g.gain, 4.5, gain * 0.25, when, dur);
    }
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(gain, when + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(th.g); o.start(when); o.stop(when + dur + 0.05);
  }
  function lfoAt(param, hz2, depth, when, dur) { var o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz2; g.gain.value = depth; o.connect(g); g.connect(param); o.start(when); o.stop(when + dur); }
  /* il tappeto: le note dell'accordo, oscillatori un po' stonati tra loro, che salgono e scendono piano */
  function pad(th, chord, when, dur) {
    chord.forEach(function (m, k) {
      [-6, 6].forEach(function (det) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = k === 0 ? "triangle" : "sawtooth"; o.frequency.value = hz(m); o.detune.value = det + (Math.random() - 0.5) * 4;
        g.gain.setValueAtTime(0.0001, when); g.gain.linearRampToValueAtTime(th.T.pad, when + dur * 0.3); g.gain.linearRampToValueAtTime(th.T.pad * 0.8, when + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, when + dur + 2.5);
        o.connect(g); g.connect(th.g); o.start(when); o.stop(when + dur + 2.6);
      });
    });
  }
  function beatOf(th, when) {
    var T = th.T, b = th.beat, chord = T.chords[Math.floor(b / T.bar) % T.chords.length], m, list;
    if (b % T.bar === 0) { pad(th, chord, when, T.bar * T.beat); }
    if (T.bass && b % 4 === 0) { note(th, chord[0] - 12, when, 0.05, T.beat * 3.5, "piano"); }
    if (T.pulse) { note(th, chord[0] - 12, when, b % 2 ? 0.025 : 0.05, 0.5, "vibra"); }
    if (Math.random() < T.p) {
      list = T.notes === "accordo" ? chord.map(function (x) { return x + 12; }) : T.notes;
      m = list[Math.floor(Math.random() * list.length)];
      note(th, m, when + (Math.random() < 0.3 ? T.beat / 2 : 0), 0.035 + Math.random() * 0.02, T.beat * (2 + Math.random() * 2), T.voice);
    }
    th.beat++;
  }
  /* il direttore: ogni quarto di secondo prepara i battiti del prossimo secondo e mezzo */
  setInterval(function () {
    if (!ac || !mOut || !current || !musicOn || ac.state !== "running") { return; }
    while (current.next < ac.currentTime + 1.5) { beatOf(current, current.next); current.next += current.T.beat; }
    if (current.next < ac.currentTime) { current.next = ac.currentTime + 0.1; }
  }, 250);
  function setMusic(v) {
    musicOn = !!v;
    try { localStorage.setItem(MKEY, musicOn ? "si" : "no"); } catch (e) { /* non indispensabile */ }
    if (mOut) { ramp(mOut.gain, musicOn ? 0.75 : 0, 1); }
    if (current) { current.next = ac.currentTime + 0.2; }
  }
  /* il telefono va in tasca: tutto si ferma, e riparte quando si torna */
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", function () { if (!ac) { return; } if (document.hidden) { ac.suspend(); } else { ac.resume(); } });
  }

  return { init: init, play: play, loop: loop, amb: setAmb, setOn: setOn, isOn: function () { return on; },
    music: setTheme, setMusic: setMusic, isMusicOn: function () { return musicOn; },
    /* per le prove: quale tema suona, e a che battito è */
    theme: function () { return current ? current.name + " " + current.beat : ""; } };
})();
