/* ==================================================================
   ACQUA CHETA, STILE «FILM»: la correzione colore, come al montaggio.
   Le scene di giorno, con il cielo coperto e la neve a terra, vengono
   chiare e piatte: qui si porta giù l'esposizione e si alza il
   contrasto, perché restino noir anche di giorno. Questo file va
   caricato dopo le scene (il nome comincia per «z» apposta).
   ================================================================== */
(function () {
  "use strict";
  Film.look("fermataGiorno", 0.55, 1.45);
  Film.look("pieveGiorno", 0.5, 1.35);
  Film.look("lagoGiorno", 0.5, 1.5);
  Film.look("diga", 0.5, 1.5);
  Film.look("direzione", 0.6, 1.4);
  Film.look("f_acqua", 0.55, 1.45);
  /* il cunicolo veniva un velo grigio: più contrasto, la lampada stacca dal buio */
  Film.look("cunicolo", 0.85, 1.35, 0.1);
})();
