// Testar Redo inför varje del, att komma tillbaka mitt i spelet och att gå med sent.
process.env.TIME_SCALE = process.env.TIME_SCALE || '0.05';
process.env.PORT = process.env.PORT || '3997';
const assert = require('assert');
const { io } = require('socket.io-client');
const { Room, buildPlan } = require('../server/game');
const { server, rooms } = require('../server/index');

const EMOJIS = ['🦊', '🐼', '🐸', '🦄', '🐙', '🐯'];
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

function started(n, segments) {
  const room = new Room('TIL', () => {});
  const ps = EMOJIS.slice(0, n).map((emoji, i) => room.addOrRejoin({ name: 'S' + i, emoji }).player);
  room.startGame();
  // Kingen är pausad i vanliga partier men ska fortfarande fungera, så den hämtas ur testläget.
  if (segments) {
    const ids = ps.map((p) => p.id);
    room.plan = [...buildPlan(ids), ...buildPlan(ids, { segments: ['king'] })].filter((x) => segments.includes(x.type));
  }
  clearTimeout(room.timer);
  room.roundIndex = -1;
  room.nextRound();
  return { room, ps };
}
const stop = (room) => {
  clearTimeout(room.timer);
  clearInterval(room.loop);
};

(async () => {
  // 1. Delen väntar tills alla har tryckt Redo. Den som tappat kontakten räknas inte.
  {
    const { room, ps } = started(3, ['narmast']);
    assert.strictEqual(room.phase, 'segment-intro');
    assert.strictEqual(room.phaseEndsAt, null, 'ingen klocka medan man läser');
    room.setReady(ps[0].id, true);
    room.setReady(ps[1].id, true);
    assert.strictEqual(room.phase, 'segment-intro', 'en har inte tryckt än');
    assert.strictEqual(room.playerView(ps[0]).me.introReady, true);
    assert.strictEqual(room.playerView(ps[2]).me.introReady, false);
    room.forceStart(ps[0].id);
    assert.strictEqual(room.phase, 'segment-intro', 'man kan inte starta ändå direkt');
    room.disconnect(ps[2].id);
    assert.strictEqual(room.phase, 'round-ready', 'alla som är kvar är redo');
    stop(room);
  }
  {
    const { room, ps } = started(3, ['narmast']);
    room.setReady(ps[0].id, true);
    room.round.introAt -= 60000;
    room.forceStart(ps[1].id);
    assert.strictEqual(room.phase, 'segment-intro', 'bara den som själv är redo får starta ändå');
    room.forceStart(ps[0].id);
    assert.strictEqual(room.phase, 'round-ready');
    stop(room);
  }

  // 2. Kommer man tillbaka har man kvar sina poäng och är med direkt.
  {
    const { room, ps } = started(3, ['narmast']);
    ps[1].points = 700;
    room.startRound();
    room.disconnect(ps[1].id);
    const back = room.addOrRejoin({ playerId: ps[1].id }).player;
    assert.strictEqual(back.points, 700);
    assert.strictEqual(back.sitOut, false);
    room.answer(back.id, { value: 10, lock: true });
    assert(room.round.answers.get(back.id).locked);
    stop(room);
  }

  // 3. Går man med mitt i en omgång väntar man till nästa och stör inte den som pågår.
  for (const type of ['narmast', 'swipe', 'pussel', 'snurr', 'zoom', 'skiss', 'ordning', 'emoji', 'king', 'final', 'kanot', 'labyrint', 'bomb', 'maskin']) {
    const { room, ps } = started(4, [type, 'narmast']);
    while (room.round.type !== type) {
      room.startRound();
      room.endPlay();
      room.nextRound();
    }
    room.startRound();
    const late = room.addOrRejoin({ name: 'Sen', emoji: '🐯' }).player;
    assert(late && late.sitOut, `${type}: den nya ska vänta`);
    const v = room.playerView(late);
    assert(v.me.sitOut && !v.round, `${type}: den nya ser inte omgången`);
    room.tvView();
    room.answer(late.id, { value: 1, lock: true });
    room.endPlay();
    if (room.phase === 'vote') {
      room.round.voteDone = true;
      room.endPlay();
    }
    assert.strictEqual(room.phase, 'reveal', type);
    assert(!room.round.results.some((x) => x.id === late.id), `${type}: den nya får inget resultat`);
    assert.strictEqual(room.round.results.length, 4);
    room.playerView(late);
    ps.forEach((p) => room.pressNext(p.id));
    assert.notStrictEqual(room.phase, 'reveal', `${type}: de andra ska inte vänta på den nya`);
    if (room.phase !== 'podium') assert.strictEqual(late.sitOut, false, `${type}: med från nästa omgång`);
    stop(room);
  }

  // 4. Lagen lottas om så att den nya kommer med, och en ny del väntar på hens Redo också.
  {
    const { room, ps } = started(4, ['kanot', 'labyrint', 'king']);
    room.startRound();
    clearInterval(room.loop);
    const a = room.addOrRejoin({ name: 'Ny', emoji: '🐙' }).player;
    const lab = () => room.plan.find((x) => x.type === 'labyrint').teams.flatMap((t) => [t.x, t.y]);
    assert.strictEqual(lab().length, 4, 'fem spelare: en vilar');
    assert(!room.plan.find((x) => x.type === 'kanot').teams.some((t) => t.x === a.id || t.y === a.id), 'det pågående racet rörs inte');
    const b = room.addOrRejoin({ name: 'Ny 2', emoji: '🐯' }).player;
    assert.deepStrictEqual(lab().sort(), [...ps.map((p) => p.id), a.id, b.id].sort(), 'sex spelare: alla är med');
    assert.strictEqual(room.plan.filter((x) => x.type === 'king').length, 3, 'de nya får också vara kingen');
    room.endPlay();
    room.nextRound();
    assert.strictEqual(room.phase, 'segment-intro');
    ps.forEach((p) => room.setReady(p.id, true));
    room.setReady(a.id, true);
    assert.strictEqual(room.phase, 'segment-intro');
    room.setReady(b.id, true);
    assert.strictEqual(room.phase, 'round-ready');
    room.startRound();
    clearInterval(room.loop);
    assert.strictEqual(room.playerView(b).round.myTeam != null, true);
    stop(room);
  }

  // 5. Genom servern: tappad mobil, ny mobil, tryck på sitt namn och ta över.
  {
    const URL = `http://localhost:${process.env.PORT}`;
    const open = () => new Promise((res) => { const s = io(URL, { transports: ['websocket'], forceNew: true }); s.on('connect', () => res(s)); });
    const ask = (s, ev, d) => new Promise((res) => s.emit(ev, d, res));
    const tv = await open();
    const { code } = await ask(tv, 'host:hello', { origin: URL });
    const [m1, m2, m3] = [await open(), await open(), await open()];
    const { playerId } = await ask(m1, 'player:join', { code, name: 'Anna', emoji: '🦊' });
    await ask(m2, 'player:join', { code, name: 'Erik', emoji: '🐼' });
    m1.emit('player:ready', { ready: true });
    m2.emit('player:ready', { ready: true });
    await wait(400);
    const room = rooms.get(code);
    assert.strictEqual(room.phase, 'segment-intro');
    room.players.get(playerId).points = 500;
    const peek = await ask(m3, 'room:peek', { code });
    assert(peek.started && peek.players.length === 2 && peek.players.every((p) => p.connected));
    let kicked = false;
    m1.on('taken-over', () => (kicked = true));
    const got = new Promise((res) => m3.on('state', res));
    const res = await ask(m3, 'player:join', { code, playerId, takeOver: true });
    assert.strictEqual(res.playerId, playerId);
    const st = await got;
    assert.strictEqual(st.me.name, 'Anna');
    assert.strictEqual(st.me.points, 500);
    await wait(100);
    assert(kicked, 'den gamla mobilen ska få veta att den är utbytt');
    m1.emit('player:ready', { ready: true });
    await wait(50);
    assert(!room.round.ready.has(playerId), 'den gamla mobilen styr inte längre');
    m1.close();
    await wait(100);
    assert(room.players.get(playerId).connected, 'spelaren är kvar när den gamla mobilen stängs');
    assert((await ask(m1.connected ? m1 : m3, 'player:join', { code, playerId: 'finns-inte', takeOver: true })).error);
    stop(room);
  }

  console.log('Redo, tillbaka i spelet och gå med sent ok ✔');
  server.close();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
