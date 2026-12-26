// Maskinrummet: ordrar, poäng, fel tryck, larm, byten och att maskinen går att hålla i gång.
const assert = require('assert');
const X = require('../server/maskin');
const things = require('../content/maskin');

const names = [...things.buttons.map((b) => b[1]), ...things.switches, ...things.dials];
assert.strictEqual(new Set(names).size, names.length, 'alla saker ska ha olika namn');
assert(things.buttons.length >= 20 && things.switches.length >= 10 && things.dials.length >= 10, 'det ska räcka till tio spelare');

const all = () => true;
const ids = (n) => Array.from({ length: n }, (_, i) => 'p' + i);

for (let n = 2; n <= 10; n++) {
  const m = X.create(ids(n), 0);
  X.tick(m, 0, all);
  for (const id of m.ids) assert.strictEqual(m.controls.filter((c) => c.owner === id).length, 5);
  const targets = [...m.orders.values()].map((o) => o.control);
  assert.strictEqual(targets.length, n, 'alla ska ha en order');
  assert.strictEqual(new Set(targets).size, n, 'två ordrar ska inte gälla samma sak');
}

// Rätt tryck ger poäng till båda, fel tryck låser panelen.
{
  const m = X.create(ids(4), 0);
  X.tick(m, 0, all);
  let [giver, o] = [...m.orders].find(([id, x]) => m.controls.find((c) => c.id === x.control).owner !== id);
  const c = m.controls.find((x) => x.id === o.control);
  const seq = o.n;
  assert.strictEqual(X.act(m, giver, { id: c.id, value: o.value }, 100, all), null, 'man kan bara trycka på sin egen panel');
  assert.strictEqual(X.act(m, c.owner, { id: c.id, value: o.value }, 100, all).ok, true);
  assert.deepStrictEqual([X.points(m.stats.get(c.owner)), X.points(m.stats.get(giver))], [1, 1]);
  assert(m.orders.get(giver).n > seq && m.orders.get(giver).prev === 'done', 'en ny order direkt');
  const asked = new Set([...m.orders.values()].map((x) => x.control));
  const idle = m.controls.find((x) => !asked.has(x.id) && x.kind !== 'dial');
  const before = idle.value;
  const miss = X.act(m, idle.owner, { id: idle.id }, 200, all);
  assert(miss.ok === false && miss.lockMs === X.LOCK);
  assert.strictEqual(idle.value, before, 'ett fel tryck ändrar inget');
  const mine = m.controls.find((x) => x.owner === idle.owner && x.kind === 'button');
  assert.strictEqual(X.act(m, idle.owner, { id: mine.id }, 300, all).ok, false, 'panelen är låst');
  assert.strictEqual(m.stats.get(idle.owner).wrong, 1, 'tryck under låsningen räknas inte som fler fel');
}

// Den som lämnar: ordrar som gäller hens panel byts ut.
{
  const m = X.create(ids(3), 0);
  X.tick(m, 0, all);
  const live = (id) => id !== 'p2';
  X.tick(m, 100, live);
  assert(!m.orders.has('p2'));
  for (const o of m.orders.values()) assert.notStrictEqual(m.controls.find((c) => c.id === o.control).owner, 'p2');
}

// Hela omgångar med spelare som hör varandra olika bra. skill = sekunder från rop till tryck.
function play(n, skill, wrong, presses) {
  const m = X.create(ids(n), 0);
  const seen = new Map();
  const kinds = [];
  const owners = () => m.controls.map((c) => c.owner).join();
  for (let t = 0; t < X.ROUND; t += 100) {
    const had = m.event;
    const was = owners();
    X.tick(m, t, all);
    if (m.event && !had) {
      kinds.push(m.event.kind);
      if (m.event.kind !== 'alarm') assert.notStrictEqual(owners(), was, 'panelerna ska byta ägare');
    }
    if (m.event) {
      if (m.event.kind === 'alarm' && presses && t - m.event.from > 1500) m.ids.forEach((id) => X.alarm(m, id));
      continue;
    }
    for (const [id, o] of [...m.orders]) {
      if (!seen.has(o.n)) seen.set(o.n, t + skill * 1000 * (0.6 + Math.random() * 0.8));
      const c = m.controls.find((x) => x.id === o.control);
      if (t >= seen.get(o.n)) X.act(m, c.owner, { id: c.id, value: o.value }, t, all);
    }
    if (Math.random() < wrong) {
      const c = m.controls[Math.floor(Math.random() * m.controls.length)];
      X.act(m, c.owner, { id: c.id, value: 1 }, t, all);
    }
    assert(m.heat >= 0 && m.heat <= 100);
  }
  return { m, kinds };
}
for (const n of [2, 3, 4, 6, 10]) {
  const good = play(n, 3.5, 0.003 * n, true);
  assert(good.kinds.filter((k) => k === 'alarm').length === 2 && good.kinds.filter((k) => k === 'swap').length === 2, 'två larm och två byten');
  assert(good.m.booms === 0, `ett vaket gäng med ${n} ska hålla maskinen i gång`);
  assert(good.m.total > n * 12, `${n} spelare hann bara ${good.m.total} order`);
  const slow = play(n, 13, 0.012 * n, false);
  assert(slow.m.booms >= 1, `det ska smälla för ett gäng som inte hör varandra (${n})`);
  assert(slow.m.booms <= 8, `men inte hela tiden (${slow.m.booms} gånger med ${n})`);
}

console.log('Maskinrummet ok ✔');
