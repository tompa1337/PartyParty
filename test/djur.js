// Zoomens rättning: rätt djur, nära släktingar och stavfel godkänns, men aldrig ett annat djur.
const assert = require('assert');
const { guessMatches } = require('../server/scoring');
const animals = require('../content/zoom');
const known = require('../content/djurlista');
const spin = require('../content/snurr');

const byName = (n) => animals.find((a) => a.name === n);
const ok = (guess, name) => {
  const a = byName(name);
  return guessMatches(guess, [a.name, ...(a.alt || [])], known);
};

for (const g of ['hjort', 'Hjorten', 'en hjort', 'hjårt', 'ren', 'Renen', 'rådjur', 'radjur', 'kronhjort']) assert(ok(g, 'Hjort'), `${g} ska godkännas för hjort`);
for (const g of ['björn', 'Björnen', 'bjorn', 'häst', 'älg', 'räv', 'get']) assert(!ok(g, 'Hjort'), `${g} ska inte godkännas för hjort`);
for (const [g, n] of [['girraf', 'Giraff'], ['kannin', 'Kanin'], ['noshorning', 'Noshörning'], ['grevling', 'Grävling'], ['papegoya', 'Papegoja'], ['fjärill', 'Fjäril'], ['humla', 'Bi'], ['krokodill', 'Krokodil'], ['pingvinen', 'Pingvin'], ['flodhest', 'Flodhäst'], ['skorpjon', 'Skorpion'], ['elefanten', 'Elefant'], ['kossan', 'Ko'], ['schimpans', 'Apa']])
  assert(ok(g, n), `${g} ska godkännas för ${n}`);

let pairs = 0;
for (const a of animals) {
  const names = [a.name, ...(a.alt || [])];
  for (const n of names) assert(guessMatches(n, names, known), `${n} ska godkännas för ${a.name}`);
  const low = names.map((n) => n.toLowerCase());
  for (const other of known) {
    if (low.includes(other)) continue;
    pairs++;
    assert(!guessMatches(other, names, known), `${other} ska inte godkännas för ${a.name}`);
  }
}

for (const p of spin) {
  assert(animals.some((a) => a.img === p.img), `${p.img} saknas bland djurbilderna`);
  assert(p.tiles.length >= 10 && p.tiles.every((i) => i >= 0 && i < 16));
}
console.log(`✔ Djursvaren: ${pairs} felaktiga svar nekas, släktingar och stavfel godkänns`);
