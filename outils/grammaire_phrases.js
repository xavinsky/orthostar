/* Relecture des phrases de grammaire.
   Vérifie le vocabulaire de grammaire.js (chaque adjectif a au moins un nom
   possible, un adjectif placé avant le nom ne commence pas par une voyelle),
   puis tire chaque règle de nombreuses fois et écrit les phrases distinctes,
   bonne réponse en place, pour qu'on puisse les relire à l'œil.

   node outils/grammaire_phrases.js            toutes les règles
   node outils/grammaire_phrases.js nomAdj     une seule règle
   Code de sortie 1 si une vérification échoue. */
'use strict';
global.CONJ = require('../conjugaison.js');
var GRAM = require('../grammaire.js');

var errors = [];
GRAM.ADJS.forEach(function (a) {
  if (!GRAM.NOUNS.some(function (n) { return GRAM.fits(a, n); })) errors.push('aucun nom possible pour « ' + a.f[0] + ' »');
  if (a.avant && /^[aeéèêiîouyh]/i.test(a.f[0])) errors.push('« ' + a.f[0] + ' » placé avant le nom commence par une voyelle');
});

// Hasard reproductible, pour que deux lancements donnent la même liste.
function seeded(seed) {
  return function () { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
}

var only = process.argv[2], rnd = seeded(1);
GRAM.RULES.filter(function (r) { return !only || r.id === only; }).forEach(function (r) {
  var seen = {};
  for (var i = 0; i < 3000; i++) {
    var q = GRAM.make(r, rnd);
    if (q.q.indexOf('___') < 0) errors.push(r.id + ' : pas de trou dans « ' + q.q + ' »');
    seen[q.q.replace('___', '[' + q.o[q.ok[0]] + ']')] = true;
  }
  var list = Object.keys(seen).sort();
  console.log('\n== ' + r.id + ' (' + list.length + ' phrases) ==');
  list.forEach(function (s) { console.log(s); });
});

if (errors.length) { console.error('\n' + errors.join('\n')); process.exit(1); }
