// Maskinrummet: alla har en egen panel, men ordern man får gäller oftast någon annans panel.
// Man ropar ut sin order, och den som har rätt knapp trycker. Båda får ett poäng.
// Alla tider är i ms och skickas in utifrån, så att det går att testa utan att vänta.

const things = require('../content/maskin');

const ROUND = 100000;
const ORDER_FROM = 14000; // tid för en order i början
const ORDER_TO = 9000; // och i slutet, när det går fortare
const LOCK = 1500; // panelen låser sig så länge efter ett tryck som ingen har bett om
const DIAL_MAX = 4;
const EVENT_MS = { alarm: 5000, swap: 3000, boom: 4000 };
// Vad som händer och när, som andel av tiden.
const EVENTS = [[0.2, 'alarm'], [0.4, 'swap'], [0.6, 'alarm'], [0.8, 'swap']];
// Trycket: missade ordrar och fel tryck höjer, klara ordrar sänker, och det stiger sakta av sig självt.
const MISSED = 16;
const WRONG = 8;
const DONE = -5;
const DRIFT = 0.9; // per sekund
const OWN_ORDER = 0.12; // så ofta gäller ordern ens egen panel, utan att man får veta det

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Varje panel har två knappar, två reglage och ett vred.
function create(ids, now, scale = 1) {
  const buttons = shuffle(things.buttons);
  const switches = shuffle(things.switches);
  const dials = shuffle(things.dials);
  const controls = [];
  const add = (owner, c) => controls.push({ id: 'k' + controls.length, owner, ...c });
  for (const pid of ids) {
    for (let i = 0; i < 2; i++) {
      const [verb, name] = buttons.pop();
      add(pid, { kind: 'button', verb, name, value: null });
    }
    for (let i = 0; i < 2; i++) add(pid, { kind: 'switch', name: switches.pop(), value: Math.random() < 0.5 });
    add(pid, { kind: 'dial', name: dials.pop(), value: 1 + Math.floor(Math.random() * DIAL_MAX) });
  }
  return {
    ids: [...ids],
    controls,
    scale,
    start: now,
    orders: new Map(),
    stats: new Map(ids.map((id) => [id, { done: 0, given: 0, alarms: 0, wrong: 0, missed: 0, lockUntil: 0 }])),
    seq: 0,
    heat: 15,
    last: now,
    total: 0,
    booms: 0,
    event: null,
    schedule: EVENTS.map(([at, kind]) => ({ at: at * ROUND * scale, kind })),
  };
}

const points = (st) => st.done + st.given + st.alarms;

function orderText(c, value) {
  if (c.kind === 'button') return `${c.verb} ${c.name}`;
  if (c.kind === 'switch') return `${value ? 'Slå på' : 'Stäng av'} ${c.name}`;
  return `Sätt ${c.name} på ${value}`;
}

// En ny order till en spelare. Två ordrar gäller aldrig samma sak samtidigt.
function newOrder(m, pid, now, live, prev = null) {
  const old = m.orders.get(pid);
  const busy = new Set([...m.orders.values()].map((o) => o.control));
  const free = m.controls.filter((c) => live(c.owner) && !busy.has(c.id) && !(old && old.control === c.id));
  const others = free.filter((c) => c.owner !== pid);
  const own = free.filter((c) => c.owner === pid);
  const pool = others.length && (!own.length || Math.random() >= OWN_ORDER) ? others : own.length ? own : others;
  if (!pool.length) return m.orders.delete(pid);
  const c = pool[Math.floor(Math.random() * pool.length)];
  let value = null;
  if (c.kind === 'switch') value = !c.value;
  if (c.kind === 'dial') {
    const steps = Array.from({ length: DIAL_MAX }, (_, i) => i + 1).filter((v) => v !== c.value);
    value = steps[Math.floor(Math.random() * steps.length)];
  }
  const gone = clamp((now - m.start) / (ROUND * m.scale), 0, 1);
  const ms = (ORDER_FROM + (ORDER_TO - ORDER_FROM) * gone) * m.scale;
  m.orders.set(pid, { n: ++m.seq, control: c.id, value, text: orderText(c, value), ms, until: now + ms, prev });
}

// Trycket i pannan. Delas med antalet spelare, så att många spelare inte får det att koka över fortare.
function heat(m, amount) {
  m.heat = clamp(m.heat + (amount * 4) / Math.max(2, m.ids.length), 0, 100);
}

function startEvent(m, kind, now) {
  m.event = { kind, from: now, until: now + EVENT_MS[kind] * m.scale, pressed: new Set() };
  // Panelerna flyttar till nästa spelare i en lottad ring, så att ingen behåller sin egen.
  if (kind === 'swap' || kind === 'boom') {
    const ring = shuffle(m.ids);
    const next = new Map(ring.map((id, i) => [id, ring[(i + 1) % ring.length]]));
    for (const c of m.controls) c.owner = next.get(c.owner);
  }
  if (kind === 'boom') {
    m.booms++;
    m.orders.clear();
  }
}

function endEvent(m, now, live) {
  const e = m.event;
  m.event = null;
  if (e.kind === 'boom') m.heat = 20;
  if (e.kind === 'alarm') {
    const all = m.ids.filter(live).every((id) => e.pressed.has(id));
    m.heat = clamp(m.heat + (all ? -30 : 20), 0, 95);
  }
  // Klockan för ordrarna stod still medan det pågick.
  for (const o of m.orders.values()) o.until += now - e.from;
}

// Kallas ofta. Svarar true om något har ändrats som ska visas.
function tick(m, now, live) {
  const s = Math.max(0, now - m.last) / 1000 / m.scale;
  m.last = now;
  if (m.event) {
    const all = m.event.kind === 'alarm' && m.ids.filter(live).every((id) => m.event.pressed.has(id));
    if (now < m.event.until && !all) return false;
    endEvent(m, now, live);
    for (const id of m.ids) if (live(id) && !m.orders.has(id)) newOrder(m, id, now, live);
    return true;
  }
  if (m.heat >= 100) {
    startEvent(m, 'boom', now);
    return true;
  }
  if (m.schedule.length && now - m.start >= m.schedule[0].at) {
    startEvent(m, m.schedule.shift().kind, now);
    return true;
  }
  const before = Math.round(m.heat);
  m.heat = clamp(m.heat + DRIFT * s, 0, 100);
  let changed = Math.round(m.heat) !== before;
  const owner = new Map(m.controls.map((c) => [c.id, c.owner]));
  for (const id of m.ids) {
    const o = m.orders.get(id);
    if (!live(id)) {
      if (o) {
        m.orders.delete(id);
        changed = true;
      }
    } else if (!o || !live(owner.get(o.control))) {
      newOrder(m, id, now, live);
      changed = true;
    } else if (now >= o.until) {
      m.stats.get(id).missed++;
      heat(m, MISSED);
      newOrder(m, id, now, live, 'missed');
      changed = true;
    }
  }
  return changed;
}

// Någon trycker på något på sin panel.
function act(m, pid, { id, value }, now, live) {
  const st = m.stats.get(pid);
  const c = m.controls.find((x) => x.id === id);
  if (!st || !c || c.owner !== pid || m.event) return null;
  if (now < st.lockUntil) return { ok: false, lockMs: st.lockUntil - now };
  const to = c.kind === 'switch' ? !c.value : c.kind === 'dial' ? Number(value) : null;
  if (c.kind === 'dial' && (to === c.value || !(to >= 1 && to <= DIAL_MAX))) return null;
  const hit = [...m.orders].find(([, o]) => o.control === c.id);
  if (!hit || hit[1].value !== to) {
    // Ingen har bett om det här. Panelen låser sig en stund, så att det inte lönar sig att trycka på allt.
    st.wrong++;
    st.lockUntil = now + LOCK * m.scale;
    heat(m, WRONG);
    return { ok: false, lockMs: LOCK * m.scale };
  }
  if (to !== null) c.value = to;
  const giver = hit[0];
  st.done++;
  if (giver !== pid) m.stats.get(giver).given++;
  m.total++;
  heat(m, DONE);
  newOrder(m, giver, now, live, 'done');
  return { ok: true };
}

// Den röda knappen under ett larm.
function alarm(m, pid) {
  if (!m.event || m.event.kind !== 'alarm' || !m.stats.has(pid) || m.event.pressed.has(pid)) return null;
  m.event.pressed.add(pid);
  m.stats.get(pid).alarms++;
  return { ok: true };
}

module.exports = { ROUND, LOCK, DIAL_MAX, EVENT_MS, create, tick, act, alarm, points, newOrder };
