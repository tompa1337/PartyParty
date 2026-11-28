// Variation: det som redan spelats på TV:n ska inte komma tillbaka förrän det nya tagit slut.
const assert = require('assert');
const { buildPlan, Room } = require('../server/game');

// Tre partier i rad med fyra spelare: Skissen, Zoomen, Mellan 0–1000, Emojigåtan, Kingen och Finalen ska inte upprepas.
let seen = [];
for (let k = 0; k < 3; k++) {
  const mem = { seen, used: [] };
  buildPlan(['a', 'b', 'c', 'd'], null, mem);
  const again = mem.used.filter((x) => seen.includes(x) && !x.startsWith('ordning:'));
  assert.deepStrictEqual(again, [], `parti ${k + 1} upprepade ${again.join(', ')}`);
  const used = new Set(mem.used);
  seen = [...seen.filter((x) => !used.has(x)), ...used];
}

// När allt i en del är spelat kommer det som spelades längst sedan tillbaka först.
const final = require('../content/final');
const all = final.map((q) => `final:${q.q}`);
const oldest = all.slice(0, 5);
const mem = { seen: [...oldest, ...all.slice(5)], used: [] };
buildPlan(['a', 'b'], { segments: ['final'] }, mem);
assert.ok(oldest.includes(mem.used[0]), 'äldst spelade finalfrågan ska väljas först');

// Rummet minns det som spelats och berättar för TV:n.
const room = new Room('TEST', () => {});
let told = null;
room.onPlayed = (_r, keys) => (told = keys);
room.seen = ['skiss:eiffel'];
room.players.set('a', { id: 'a', connected: true, points: 0 });
room.players.set('b', { id: 'b', connected: true, points: 0 });
room.startGame();
clearTimeout(room.timer);
assert.ok(Array.isArray(told) && told.length > 10, 'TV:n ska få veta vad som spelats');
assert.ok(room.seen.length > told.length - 1, 'rummet ska minnas det spelade');
assert.ok(!told.includes('skiss:eiffel'), 'redan sedd skiss ska inte väljas');

console.log('Variation ok ✔');
process.exit(0);
