// Ett spelrum: håller spelare, spelplan och fas. Servern äger klockan;
// TV och mobiler visar bara det rummet skickar ut.

const S = require('./scoring');
const landmarks = require('../content/landmarks');
const inventions = require('../content/inventions');
const narmastQs = require('../content/narmast');
const swipePairs = require('../content/swipe');
const finalQs = require('../content/final');
const warmups = require('../content/warmup');
const kingPrompts = require('../content/king');
const puzzles = require('../content/puzzles');
const M = require('./maze');
const K = require('./kanot');
const B = require('./bomb');
const X = require('./maskin');
const TW = require('./twemoji');
const zoomAnimals = require('../content/zoom');
const knownAnimals = require('../content/djurlista');
const spinPictures = require('../content/snurr');
const emojiRiddles = require('../content/emojigator');

const SCALE = Number(process.env.TIME_SCALE || 1);
const T = (ms) => Math.round(ms * SCALE);

const DUR = {
  countdown: 3000,
  roundReady: 3500,
  forceStart: 30000, // efter så här lång väntan på Redo får de som är redo starta ändå
  skissDraw: 45000,
  skissGrace: 10000,
  ordning: 45000,
  narmast: 20000,
  swipeCountdown: 3000,
  swipe: 30000,
  finalQuestion: 12000,
  kingWrite: 45000,
  pussel: 120000,
  snurr: 90000,
  labyrint: 90000,
  kanot: 100000,
  zoom: 22000,
  zoomGrace: 3000,
  emojiStep: 3500,
  emojiGrace: 7000,
  bomb: 150000,
  bombFlash: 1500,
  maskin: X.ROUND,
  kingVote: 30000,
  warmup: 20000,
  reveal: 30000,
  lobbyDropMs: 60000,
};

const START_POINTS = 0;
const SWIPE_WORDS_PER_SIDE = 10;

// Labyrinten
const MAZE_W = 17;
const MAZE_H = 10;
const BALL_SPEED = 3.5; // rutor per sekund
const MAZE_TICK = 50; // ms mellan varje fysiksteg
const MACHINE_TICK = 100; // ms mellan kontrollerna i Maskinrummet
const TEAM_COLORS = [
  { color: '#ffb547', name: 'Orange' },
  { color: '#4fe3b0', name: 'Gröna' },
  { color: '#8d7dff', name: 'Lila' },
  { color: '#ff6b7a', name: 'Röda' },
  { color: '#5cc8ff', name: 'Blå' },
];

const SEGMENTS = {
  warmup: { title: 'Uppvärmning', rules: ['En fråga utan poäng', 'Svara i mobilen så ser ni hur det funkar'] },
  skiss: {
    title: 'Skissen',
    rules: [
      'En känd plats ritas upp streck för streck',
      'Sätt din nål på kartan och tryck Lås när du tror att du vet',
      `Du börjar på 1000. Varje sekund kostar ${S.SKISS_PER_SECOND} och varje km bort kostar 1, men de första ${S.SKISS_FREE_KM} km är gratis`,
    ],
  },
  ordning: {
    title: 'Ordningen',
    rules: ['Fem uppfinningar per omgång', 'Dra dem i ordning från äldst till nyast', 'Flest på rätt plats vinner, vid lika vinner den som var klar först'],
  },
  narmast: {
    title: 'Mellan 0–1000',
    rules: ['Svaret ligger alltid mellan 0 och 1000', 'Dra reglaget och lås ditt svar', 'Närmast vinner, vid lika vinner den som låste först'],
  },
  pussel: {
    title: 'Pusslet',
    rules: [
      'Alla får samma bild i nio rutor, en är tom',
      'Tryck eller dra brickorna till den tomma rutan tills bilden är hel',
      'Snabbast löst vinner. Hinner ingen, vinner den med flest brickor på rätt plats',
    ],
  },
  snurr: {
    title: 'Snurrpusslet',
    rules: [
      'Pusslet en gång till, men nu ligger alla sexton brickor på rätt plats. De är bara snurrade åt fel håll',
      'Tryck på en bricka så vrids den ett kvarts varv',
      'Snabbast löst vinner. Hinner ingen, vinner den med flest brickor rätt vända',
    ],
  },
  labyrint: {
    title: 'Labyrinten',
    rules: [
      'Ni spelar i lag om två, lagen lottas',
      'En i laget styr bollen åt vänster och höger, den andra upp och ner',
      'Först i mål vinner. Hinner ingen, vinner laget som kom närmast målet',
    ],
  },
  zoom: {
    title: 'Zoomen',
    rules: ['Ett djur visas extremt inzoomat och zoomar sakta ut', 'Skriv vilket djur det är i mobilen. Du har en gissning', 'Rätt svar vinner, och ju tidigare desto bättre'],
  },
  emoji: {
    title: 'Emojigåtan',
    rules: ['Emojis dyker upp en i taget och blir tydligare och tydligare', 'Välj rätt svar i mobilen', 'Rätt svar vinner, och ju tidigare desto bättre'],
  },
  kanot: {
    title: 'Kanotracet',
    rules: [
      'Ni spelar i lag om två, lagen lottas',
      'En paddlar på vänster sida och en på höger. Tryck i mobilen för varje paddeltag',
      'Fåran slingrar sig och det ligger stenar i vägen. Mer paddling på höger sida svänger åt vänster, och tvärtom',
      'Kör ni in i kanten eller en sten sitter kanoten fast en stund. Först i mål vinner',
    ],
  },
  bomb: {
    title: 'Bombdesarmeringen',
    rules: [
      'Ni spelar i lag om två, lagen lottas',
      'En ser bomben och klipper. Den andra har manualen och säger vilken tråd. Ni byter efter varje bomb',
      'Flest desarmerade bomber vinner. Fel tråd får bomben att smälla',
    ],
  },
  maskin: {
    title: 'Maskinrummet',
    rules: [
      'Alla får en egen panel i mobilen med knappar, reglage och vred',
      'Ordern överst på skärmen gäller oftast någon annans panel. Ropa ut den så att alla hör!',
      'Ropar någon efter en sak på din panel, tryck på den. Då får ni ett poäng var',
      'Trycker du på något som ingen har bett om låser sig panelen en stund',
      'Går larmet ska alla trycka på röda knappen. Ibland byter panelerna plats',
    ],
  },
  swipe: {
    title: 'Höger eller vänster',
    rules: ['20 ord på 30 sekunder', 'Flest rätt vinner, vid lika vinner den som var klar först', 'Fel svar skakar till och kostar en sekund'],
  },
  king: {
    title: 'Kingen',
    rules: [
      'Alla blir kingen en gång',
      'Kingen skriver det hen tror att någon annan också skriver',
      'Kingen får +100 per spelare som skrev samma, de får −100. Alla andra får +100',
      'Svaret måste passa uppmaningen. Röstar de andra att det inte passar blir det −100',
    ],
  },
  final: {
    title: 'Finalen',
    rules: [
      'Fem frågor med fyra svar att välja mellan',
      'Snabbast rätt svar får mest poäng, sedan 100 mindre för varje plats',
      'Fel svar ger 0 poäng',
    ],
  },
};

// Hur mycket spelat innehåll som minns per TV.
const SEEN_MAX = 800;

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = (arr, n) => shuffle(arr).slice(0, n);

// Minne av vad som spelats på den här TV:n. seen är nycklar, äldst först.
// Osett innehåll väljs först, sedan det som spelades längst sedan. Slumpen avgör inom samma nivå.
function freshOrder(arr, keyOf, mem) {
  if (!mem || !mem.seen || !mem.seen.length) return shuffle(arr);
  const rank = mem.rank || (mem.rank = new Map(mem.seen.map((k, i) => [k, i])));
  return shuffle(arr)
    .map((x, i) => ({ x, r: rank.has(keyOf(x)) ? rank.get(keyOf(x)) : -1, i }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((o) => o.x);
}
function freshPick(arr, n, keyOf, mem) {
  const chosen = freshOrder(arr, keyOf, mem).slice(0, n);
  if (mem && mem.used) for (const x of chosen) mem.used.push(keyOf(x));
  return chosen;
}

function pickInventions(n, pool = inventions) {
  // Fem uppfinningar med minst fem års mellanrum, så att facit är tydligt.
  for (let attempt = 0; attempt < 400; attempt++) {
    const chosen = pick(pool, n).sort((a, b) => a.year - b.year);
    const ok = chosen.every((it, i) => i === 0 || it.year - chosen[i - 1].year >= 5);
    if (ok) return chosen;
  }
  return pick(pool, n).sort((a, b) => a.year - b.year);
}

// Flera omgångar Ordningen utan att samma uppfinning dyker upp två gånger.
function pickInventionRounds(rounds, n, mem) {
  // Börja från de uppfinningar som spelats minst nyligen, med marginal så att årtalskravet går att uppfylla.
  const key = (i) => `ordning:${i.id}`;
  let pool = freshOrder(inventions, key, mem).slice(0, Math.max(rounds * n * 2, 24));
  const out = [];
  for (let k = 0; k < rounds; k++) {
    const set = pickInventions(n, pool);
    out.push(set);
    const used = new Set(set.map((i) => i.id));
    pool = pool.filter((i) => !used.has(i.id));
    if (mem && mem.used) for (const i of set) mem.used.push(key(i));
  }
  return out;
}

// Pusslet: brädet är en lista med 9 platser. Bricka i hör hemma på plats i, 8 är den tomma rutan.
const BLANK = 8;
const neighbours = (pos) => {
  const r = Math.floor(pos / 3);
  const c = pos % 3;
  const out = [];
  if (r > 0) out.push(pos - 3);
  if (r < 2) out.push(pos + 3);
  if (c > 0) out.push(pos - 1);
  if (c < 2) out.push(pos + 1);
  return out;
};
const correctTiles = (board) => board.filter((t, i) => t !== BLANK && t === i).length;

// Blandar genom slumpade lagliga drag från löst läge, så att pusslet alltid går att lösa.
function scramble() {
  for (let attempt = 0; attempt < 50; attempt++) {
    const board = [0, 1, 2, 3, 4, 5, 6, 7, BLANK];
    let blank = 8;
    let prev = -1;
    for (let i = 0; i < 120; i++) {
      const options = neighbours(blank).filter((x) => x !== prev);
      const next = options[Math.floor(Math.random() * options.length)];
      [board[blank], board[next]] = [board[next], board[blank]];
      prev = blank;
      blank = next;
    }
    if (correctTiles(board) <= 2) return board;
  }
  return [7, 6, 5, 4, 3, 2, 1, 0, BLANK]; // reserv om slumpen aldrig gav en bra blandning
}

// Snurrpusslet: 4 × 4 brickor som ligger rätt men är vridna 0–3 kvarts varv. Bara brickorna i picture.tiles
// räknas och går att vrida. De andra är för enfärgade för att man ska se vilket håll som är rätt.
const SPIN_SIZE = 4;
const spinStart = (picture) => Array.from({ length: SPIN_SIZE * SPIN_SIZE }, (_, i) => (picture.tiles.includes(i) ? 1 + Math.floor(Math.random() * 3) : 0));
const spinCorrect = (picture, rot) => picture.tiles.filter((i) => rot[i] === 0).length;

// Alla delar i programordning. Uppvärmningen ligger utanför planen.
const SEGMENT_ORDER = ['skiss', 'ordning', 'kanot', 'zoom', 'narmast', 'pussel', 'snurr', 'labyrint', 'emoji', 'bomb', 'swipe', 'maskin', 'king', 'final'];

// Delar som är pausade och inte kommer med i vanliga partier. Ta bort namnet härifrån (och lägg tillbaka
// raden i private/test.html) för att slå på delen igen.
const PAUSED = ['king'];

// test = null för ett vanligt parti. I testläget: { segments: [...], humanIds: [...] }, en omgång per del.
// mem = { seen: [...], used: [] }: seen är det TV:n redan spelat, used fylls med det som väljs nu.
function buildPlan(playerIds = [], test = null, mem = null) {
  const plan = [];
  const want = (type) => (test ? test.segments.includes(type) : !PAUSED.includes(type));
  const n = (normal) => (test ? 1 : normal);
  if (want('skiss')) for (const lm of freshPick(landmarks, n(3), (x) => `skiss:${x.id}`, mem)) plan.push({ type: 'skiss', landmark: lm });
  if (want('ordning')) for (const items of pickInventionRounds(n(3), 5, mem)) plan.push({ type: 'ordning', items });
  // Lagspelen kräver jämnt antal spelare. Lagen lottas om inför varje lagspel, med nya par varje gång.
  const metBefore = new Set();
  const even = playerIds.length >= 2 && playerIds.length % 2 === 0;
  if (want('kanot') && even) plan.push({ type: 'kanot', course: K.makeCourse(), teams: makeTeams(playerIds, metBefore) });
  if (want('zoom')) for (const a of freshPick(zoomAnimals, n(3), (x) => `zoom:${x.name}`, mem)) plan.push({ type: 'zoom', ...zoomRound(a) });
  if (want('narmast')) for (const q of freshPick(narmastQs, n(3), (x) => `narmast:${x.id}`, mem)) plan.push({ type: 'narmast', q });
  if (want('pussel')) plan.push({ type: 'pussel', puzzle: freshPick(puzzles, 1, (x) => `pussel:${x.id}`, mem)[0], start: scramble() });
  if (want('snurr')) {
    // Inte ett djur som redan har varit med i Zoomen i samma parti.
    const zoomed = new Set(plan.filter((x) => x.type === 'zoom').map((x) => x.img));
    const picture = freshPick(spinPictures.filter((x) => !zoomed.has(x.img)), 1, (x) => `snurr:${x.img}`, mem)[0];
    plan.push({ type: 'snurr', picture, start: spinStart(picture) });
  }
  if (want('labyrint') && even) {
    plan.push({ type: 'labyrint', maze: M.generate(MAZE_W, MAZE_H), teams: makeTeams(playerIds, metBefore) });
  }
  if (want('emoji')) for (const g of freshPick(emojiRiddles, n(3), (x) => `emoji:${x.answer}`, mem)) plan.push({ type: 'emoji', ...emojiRound(g) });
  if (want('bomb') && even) plan.push({ type: 'bomb', teams: makeTeams(playerIds, metBefore) });
  if (want('swipe')) {
    const pair = freshPick(swipePairs, 1, (x) => `swipe:${x.id}`, mem)[0];
    const words = shuffle([
      ...pick(pair.leftWords, SWIPE_WORDS_PER_SIDE).map((w) => ({ w, side: 'L' })),
      ...pick(pair.rightWords, SWIPE_WORDS_PER_SIDE).map((w) => ({ w, side: 'R' })),
    ]);
    plan.push({ type: 'swipe', pair, words });
  }
  if (want('maskin') && playerIds.length >= 2) plan.push({ type: 'maskin' });
  if (want('king')) {
    // Kingen: en omgång per spelare. I testläget en omgång där du själv är kingen.
    const kings = test ? [(test.humanIds && test.humanIds[0]) || playerIds[0]].filter(Boolean) : shuffle(playerIds);
    const prompts = freshPick(kingPrompts, Math.max(1, kings.length), (x) => `king:${x}`, mem);
    kings.forEach((kingId, i) => plan.push({ type: 'king', kingId, prompt: prompts[i % prompts.length] }));
  }
  if (want('final')) for (const q of freshPick(finalQs, n(5), (x) => `final:${x.q}`, mem)) plan.push({ type: 'final', q });
  return plan;
}

// Fyra alternativ där ett är rätt. Felaktiga tas helst från samma grupp, så att de liknar det rätta.
function fourOptions(right, pool, sameGroup) {
  const near = shuffle(pool.filter((x) => x !== right && sameGroup(x)));
  const rest = shuffle(pool.filter((x) => x !== right && !sameGroup(x)));
  const options = shuffle([right, ...[...near, ...rest].slice(0, 3)]);
  return { options, correct: options.indexOf(right) };
}

const ZOOM_GUESSES = 1;
function zoomRound(animal) {
  return { animal, img: animal.img, names: [animal.name, ...(animal.alt || [])] };
}

function emojiRound(riddle) {
  const { options, correct } = fourOptions(riddle, emojiRiddles, (x) => x.cat === riddle.cat);
  return { riddle, imgs: riddle.emojis.map(TW.file), options: options.map((x) => x.answer), correct };
}

// Lottar lag om två. I varje lag styr den ena vänster–höger (x) och den andra upp–ner (y).
// metBefore: par som redan spelat ihop. Lottningen görs om tills så få som möjligt av dem återkommer,
// och de nya paren läggs till. Med minst fyra spelare räcker det till nya par i alla tre lagspelen.
function makeTeams(playerIds, metBefore = new Set()) {
  const key = (a, b) => [a, b].sort().join('|');
  const pairKeys = (ids) => ids.flatMap((id, i) => (i % 2 ? [key(ids[i - 1], id)] : []));
  const repeats = (ids) => pairKeys(ids).filter((k) => metBefore.has(k)).length;
  let ids = shuffle(playerIds);
  for (let i = 0; i < 300 && repeats(ids); i++) {
    const next = shuffle(playerIds);
    if (repeats(next) < repeats(ids)) ids = next;
  }
  pairKeys(ids).forEach((k) => metBefore.add(k));
  const teams = [];
  for (let i = 0; i + 1 < ids.length; i += 2) {
    const c = TEAM_COLORS[teams.length % TEAM_COLORS.length];
    teams.push({ id: teams.length, color: c.color, name: c.name, x: ids[i], y: ids[i + 1] });
  }
  return teams;
}

class Room {
  constructor(code, onChange) {
    this.code = code;
    this.onChange = onChange; // anropas när något ändrats och alla vyer ska skickas om
    this.players = new Map();
    this.test = null; // testläge: { segments: [...] }
    this.phase = 'lobby';
    this.plan = [];
    this.roundIndex = -1;
    this.round = null;
    this.timer = null;
    this.phaseEndsAt = null;
    this.joinUrl = null;
    this.qr = null;
    this.hostConnected = false;
    this.lastActivity = Date.now();
    this.lastResults = null;
    this.seen = []; // nycklar för innehåll som redan spelats på TV:n, äldst först
    this.onPlayed = null; // anropas med nya nycklar när ett parti planerats
    this.isLive = (id) => !!(this.players.get(id) || {}).connected;
  }

  // ---------- spelare ----------

  connectedPlayers() {
    return [...this.players.values()].filter((p) => p.connected);
  }

  // De som är med i den pågående omgången. Den som kom in mitt i en omgång väntar till nästa (sitOut).
  activePlayers() {
    return this.connectedPlayers().filter((p) => !p.sitOut);
  }

  addOrRejoin({ playerId, name, emoji }) {
    let p = playerId && this.players.get(playerId);
    if (p) {
      p.connected = true;
      p.dropAt = null;
      if (name && this.phase === 'lobby') p.name = this.uniqueName(name, p.id);
      if (emoji && this.phase === 'lobby' && !this.takenEmojis(p.id).includes(emoji)) p.emoji = emoji;
      return { player: p };
    }
    if (emoji && this.takenEmojis().includes(emoji)) return { error: 'Den figuren är redan tagen. Välj en annan.', emojiTaken: true };
    if (this.players.size >= 10) return { error: 'Rummet är fullt (max 10 spelare).' };
    const id = 'p' + Math.random().toString(36).slice(2, 10);
    p = {
      id,
      name: this.uniqueName(name || 'Spelare', id),
      emoji: emoji || '🙂',
      points: START_POINTS,
      ready: false,
      connected: true,
      dropAt: null,
      sitOut: false,
    };
    this.players.set(id, p);
    if (this.phase !== 'lobby') this.joinLate(p);
    return { player: p };
  }

  // Någon ny går med när spelet redan är i gång. Man börjar på 0 poäng och är med från nästa omgång,
  // eller direkt om omgången inte har börjat än.
  joinLate(p) {
    p.history = [];
    const waiting = ['countdown', 'segment-intro', 'round-ready'].includes(this.phase);
    p.sitOut = !waiting;
    if (this.phase === 'podium') return;
    // Lagen i de lagspel som är kvar lottas om, så att den nya kommer med. Är antalet udda vilar en spelare,
    // i första hand någon som inte är uppkopplad och annars den som kom sist.
    const from = this.phase === 'segment-intro' ? this.roundIndex : this.roundIndex + 1;
    const met = new Set();
    this.plan.forEach((spec, i) => {
      if (!spec.teams) return;
      if (i < from) return spec.teams.forEach((t) => met.add([t.x, t.y].sort().join('|')));
      let ids = [...this.players.keys()];
      if (ids.length % 2) {
        const rest = [...this.players.values()].reverse().find((x) => !x.connected) || p;
        ids = ids.filter((id) => id !== rest.id);
      }
      spec.teams = makeTeams(ids, met);
    });
    // Den nya får också vara kingen en gång, om Kingen inte redan är över.
    const last = this.plan.map((x) => x.type).lastIndexOf('king');
    if (!this.test && last >= from) {
      const used = new Set(this.plan.filter((x) => x.type === 'king').map((x) => x.prompt));
      const prompt = shuffle(kingPrompts.filter((x) => !used.has(x)))[0] || kingPrompts[0];
      this.plan.splice(last + 1, 0, { type: 'king', kingId: p.id, prompt });
    }
  }

  takenEmojis(selfId) {
    return [...this.players.values()].filter((p) => p.id !== selfId).map((p) => p.emoji);
  }

  uniqueName(name, selfId) {
    const base = String(name).trim().slice(0, 16) || 'Spelare';
    const taken = new Set([...this.players.values()].filter((p) => p.id !== selfId).map((p) => p.name.toLowerCase()));
    if (!taken.has(base.toLowerCase())) return base;
    for (let i = 2; i < 100; i++) if (!taken.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`;
    return base;
  }

  disconnect(playerId) {
    const p = this.players.get(playerId);
    if (!p) return;
    p.connected = false;
    if (this.round && this.round.inputs && this.round.inputs.has(playerId)) this.round.inputs.set(playerId, { x: 0, y: 0 });
    if (this.phase === 'lobby') {
      p.ready = false;
      p.dropAt = Date.now() + DUR.lobbyDropMs;
      setTimeout(() => {
        if (!p.connected && p.dropAt && Date.now() >= p.dropAt && this.phase === 'lobby') {
          this.players.delete(p.id);
          this.changed();
        }
      }, DUR.lobbyDropMs + 50);
    }
    this.checkProgress();
    this.changed();
  }

  // Redo: i lobbyn för att starta spelet, och inför varje ny del när man har läst reglerna.
  setReady(playerId, ready) {
    const p = this.players.get(playerId);
    if (p && this.phase === 'segment-intro' && !p.sitOut) {
      if (ready) this.round.ready.add(playerId);
      else this.round.ready.delete(playerId);
      this.changed();
      return this.checkProgress();
    }
    if (!p || this.phase !== 'lobby') return;
    p.ready = !!ready;
    this.changed();
    this.maybeStart();
  }

  maybeStart() {
    const ps = this.connectedPlayers();
    // I testläget räcker det med en spelare.
    const min = this.test ? 1 : 2;
    if (this.phase === 'lobby' && ps.length >= min && ps.some((p) => !p.bot) && ps.every((p) => p.ready)) this.startGame();
  }

  // Någon svarar inte: efter en stund får den som själv är redo starta delen ändå.
  canForceStart() {
    return this.phase === 'segment-intro' && Date.now() - this.round.introAt >= T(DUR.forceStart);
  }

  forceStart(playerId) {
    if (this.canForceStart() && this.round.ready.has(playerId)) this.beginSegment();
  }

  // ---------- fasstyrning ----------

  setPhase(phase, ms, next) {
    clearTimeout(this.timer);
    this.phase = phase;
    this.phaseEndsAt = ms != null ? Date.now() + ms : null;
    if (ms != null && next) this.timer = setTimeout(next, ms);
    this.changed();
  }

  changed() {
    this.lastActivity = Date.now();
    if (this.onChange) this.onChange(this);
  }

  startGame() {
    for (const p of this.players.values()) {
      p.points = START_POINTS;
      p.history = [];
    }
    // Spelare som inte är anslutna när spelet startar tas bort.
    for (const p of [...this.players.values()]) if (!p.connected) this.players.delete(p.id);
    const test = this.test
      ? { segments: this.test.segments, humanIds: [...this.players.values()].filter((p) => !p.bot).map((p) => p.id) }
      : null;
    const mem = { seen: this.seen, used: [] };
    this.plan = buildPlan([...this.players.keys()], test, mem);
    const used = new Set(mem.used);
    this.seen = [...this.seen.filter((k) => !used.has(k)), ...used].slice(-SEEN_MAX);
    if (this.onPlayed && used.size) this.onPlayed(this, [...used]);
    this.roundIndex = -1;
    this.lastResults = null;
    // Uppvärmningsfrågan finns bara kvar som val på testsidan. Vanliga partier börjar direkt.
    const skipWarmup = !this.test || !this.test.segments.includes('warmup');
    this.setPhase('countdown', T(DUR.countdown), () => (skipWarmup ? this.nextRound() : this.startWarmup()));
  }

  startWarmup() {
    this.round = { type: 'warmup', q: pick(warmups, 1)[0], answers: new Map(), next: new Set() };
    this.setPhase('warmup', T(DUR.warmup), () => this.revealWarmup());
  }

  revealWarmup() {
    this.round.next = new Set();
    this.setPhase('warmup-reveal', T(DUR.reveal), () => this.nextRound());
  }

  nextRound() {
    for (const p of this.players.values()) p.sitOut = false;
    const prevType = this.roundIndex >= 0 ? this.plan[this.roundIndex].type : 'warmup';
    this.roundIndex++;
    // En king som lämnat spelet hoppas över.
    while (
      this.roundIndex < this.plan.length &&
      this.plan[this.roundIndex].type === 'king' &&
      !(this.players.get(this.plan[this.roundIndex].kingId) || {}).connected
    ) {
      this.roundIndex++;
    }
    if (this.roundIndex >= this.plan.length) return this.finish();
    const spec = this.plan[this.roundIndex];
    this.round = {
      type: spec.type,
      spec,
      answers: new Map(),
      next: new Set(),
      votes: new Map(),
      ready: new Set(),
      introAt: Date.now(),
      results: null,
    };
    if (spec.type !== prevType) {
      // Ny del: reglerna visas tills alla har tryckt Redo i mobilen.
      const r = this.round;
      setTimeout(() => {
        if (this.round === r && this.phase === 'segment-intro') this.changed();
      }, T(DUR.forceStart) + 50);
      this.setPhase('segment-intro', null, null);
    } else {
      // En kort nedräkning mellan omgångar av samma del, så att alla hinner titta upp.
      this.setPhase('round-ready', T(DUR.roundReady), () => this.startRound());
    }
  }

  // Alla är redo för en ny del. En kort nedräkning innan det börjar.
  beginSegment() {
    if (this.phase !== 'segment-intro') return;
    this.setPhase('round-ready', T(DUR.roundReady), () => this.startRound());
  }

  startRound() {
    return this.startPlay();
  }

  startPlay() {
    const r = this.round;
    const now = Date.now();
    r.playStart = now;
    switch (r.type) {
      case 'skiss':
        r.drawMs = T(DUR.skissDraw);
        this.setPhase('play', T(DUR.skissDraw + DUR.skissGrace), () => this.endPlay());
        break;
      case 'ordning':
        r.startOrder = shuffle(r.spec.items.map((i) => i.id));
        this.setPhase('play', T(DUR.ordning), () => this.endPlay());
        break;
      case 'narmast':
        this.setPhase('play', T(DUR.narmast), () => this.endPlay());
        break;
      case 'swipe':
        r.swipeStart = now + T(DUR.swipeCountdown);
        r.swipeMs = T(DUR.swipe);
        r.orders = new Map();
        for (const p of this.players.values()) {
          r.orders.set(p.id, shuffle(r.spec.words.map((_, i) => i)));
          r.answers.set(p.id, { i: 0, correct: 0, wrong: 0, finishedAt: null });
        }
        this.setPhase('play', T(DUR.swipeCountdown + DUR.swipe), () => this.endPlay());
        break;
      case 'final':
        this.setPhase('play', T(DUR.finalQuestion), () => this.endPlay());
        break;
      case 'zoom':
        this.setPhase('play', T(DUR.zoom + DUR.zoomGrace), () => this.endPlay());
        break;
      case 'emoji':
        this.setPhase('play', T(DUR.emojiStep * (r.spec.imgs.length - 1) + DUR.emojiGrace), () => this.endPlay());
        break;
      case 'king':
        this.setPhase('play', T(DUR.kingWrite), () => this.endPlay());
        break;
      case 'pussel':
        r.boards = new Map();
        for (const p of this.players.values()) r.boards.set(p.id, { board: [...r.spec.start], moves: 0, solvedAt: null });
        this.setPhase('play', T(DUR.pussel), () => this.endPlay());
        break;
      case 'snurr':
        r.spins = new Map();
        for (const p of this.players.values()) r.spins.set(p.id, { rot: [...r.spec.start], moves: 0, solvedAt: null });
        this.setPhase('play', T(DUR.snurr), () => this.endPlay());
        break;
      case 'kanot': {
        r.boats = r.spec.teams.map(() => K.newBoat());
        r.lastStroke = new Map();
        r.lastTick = now;
        this.setPhase('play', T(DUR.kanot), () => this.endPlay());
        clearInterval(this.loop);
        this.loop = setInterval(() => this.kanotTick(), MAZE_TICK);
        break;
      }
      case 'bomb':
        r.bombState = r.spec.teams.map(() => ({ idx: 0, defused: 0, booms: 0, lastAt: null, flash: null, bombs: [] }));
        this.setPhase('play', T(DUR.bomb), () => this.endPlay());
        break;
      case 'maskin':
        r.machine = X.create([...this.players.keys()], now, SCALE);
        X.tick(r.machine, now, this.isLive);
        this.setPhase('play', T(DUR.maskin), () => this.endPlay());
        clearInterval(this.loop);
        this.loop = setInterval(() => {
          if (this.phase !== 'play' || !this.round || this.round.type !== 'maskin') return clearInterval(this.loop);
          if (X.tick(this.round.machine, Date.now(), this.isLive)) this.changed();
        }, MACHINE_TICK);
        break;
      case 'labyrint': {
        const mz = r.spec.maze;
        r.balls = r.spec.teams.map((t) => ({ x: mz.start.x + 0.5, y: mz.start.y + 0.5, finishedAt: null }));
        r.inputs = new Map();
        for (const t of r.spec.teams) for (const id of [t.x, t.y]) r.inputs.set(id, { x: 0, y: 0 });
        r.lastTick = now;
        this.setPhase('play', T(DUR.labyrint), () => this.endPlay());
        clearInterval(this.loop);
        this.loop = setInterval(() => this.labyrintTick(), MAZE_TICK);
        break;
      }
      default:
        this.endPlay();
    }
  }

  // ---------- svar ----------

  answer(playerId, data) {
    const p = this.players.get(playerId);
    if (!p || !data || p.sitOut) return;
    const r = this.round;
    const now = Date.now();

    if (this.phase === 'warmup') {
      if (!r.answers.has(playerId)) r.answers.set(playerId, { choice: Number(data.choice), at: now });
      this.changed();
      return this.checkProgress();
    }
    if (this.phase !== 'play') return;

    const prev = r.answers.get(playerId);
    if (prev && prev.locked) return;

    switch (r.type) {
      case 'skiss': {
        const lat = Number(data.lat);
        const lon = Number(data.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
        r.answers.set(playerId, { lat: S.clamp(lat, -90, 90), lon: normLon(lon), at: now, locked: !!data.lock });
        break;
      }
      case 'ordning': {
        const ids = r.spec.items.map((i) => i.id);
        const order = Array.isArray(data.order) ? data.order.filter((x) => ids.includes(x)) : [];
        if (order.length !== ids.length || new Set(order).size !== ids.length) return;
        r.answers.set(playerId, { order, at: now, locked: !!data.lock });
        break;
      }
      case 'narmast': {
        const v = Math.round(Number(data.value));
        if (!Number.isFinite(v)) return;
        r.answers.set(playerId, { value: S.clamp(v, 0, 1000), at: now, locked: !!data.lock });
        break;
      }
      case 'emoji': {
        const c = Number(data.choice);
        if (!(c >= 0 && c < r.spec.options.length)) return;
        r.answers.set(playerId, { choice: c, at: now, locked: true });
        break;
      }
      case 'final': {
        const c = Number(data.choice);
        if (!(c >= 0 && c < r.spec.q.options.length)) return;
        r.answers.set(playerId, { choice: c, at: now, locked: true });
        break;
      }
      case 'king': {
        const text = String(data.text || '').replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!text) return;
        r.answers.set(playerId, { text, at: now, locked: true });
        break;
      }
      default:
        return;
    }
    this.changed();
    this.checkProgress();
  }

  // Ett swipe räknas på servern. Svaret går tillbaka direkt så att mobilen kan skaka vid fel.
  swipe(playerId, { i, dir }) {
    const r = this.round;
    if (this.phase !== 'play' || r.type !== 'swipe') return null;
    const st = r.answers.get(playerId);
    if (!st || st.finishedAt) return null;
    const now = Date.now();
    if (now < r.swipeStart || now > r.swipeStart + r.swipeMs + 500) return null;
    if (i !== st.i) return null;
    const order = r.orders.get(playerId);
    const word = r.spec.words[order[i]];
    const correct = word.side === dir;
    if (correct) st.correct++;
    else {
      st.wrong++;
      if (!r.misses) r.misses = new Map();
      r.misses.set(order[i], (r.misses.get(order[i]) || 0) + 1);
    }
    st.i++;
    if (st.i >= order.length) st.finishedAt = now;
    this.checkProgress();
    this.changed();
    return { i, correct };
  }

  // Pusslet: flytta en bricka till den tomma rutan om den ligger bredvid.
  puzzleMove(playerId, { tile }) {
    const r = this.round;
    if (this.phase !== 'play' || !r || r.type !== 'pussel') return null;
    const st = r.boards.get(playerId);
    if (!st) return null;
    if (st.solvedAt) return { ok: false, board: st.board, solved: true };
    const pos = st.board.indexOf(Number(tile));
    const blank = st.board.indexOf(BLANK);
    if (pos < 0 || Number(tile) === BLANK || !neighbours(blank).includes(pos)) return { ok: false, board: st.board };
    [st.board[pos], st.board[blank]] = [st.board[blank], st.board[pos]];
    st.moves++;
    if (correctTiles(st.board) === 8) st.solvedAt = Date.now();
    this.changed();
    if (st.solvedAt) this.checkProgress();
    return { ok: true, board: st.board, solved: !!st.solvedAt };
  }

  // Snurrpusslet: vrid en bricka ett kvarts varv medurs.
  spinTile(playerId, { i }) {
    const r = this.round;
    if (this.phase !== 'play' || !r || r.type !== 'snurr') return null;
    const st = r.spins.get(playerId);
    if (!st) return null;
    const n = Number(i);
    if (st.solvedAt || !r.spec.picture.tiles.includes(n)) return { ok: false, rot: st.rot, solved: !!st.solvedAt };
    st.rot[n] = (st.rot[n] + 1) % 4;
    st.moves++;
    if (spinCorrect(r.spec.picture, st.rot) === r.spec.picture.tiles.length) st.solvedAt = Date.now();
    this.changed();
    if (st.solvedAt) this.checkProgress();
    return { ok: true, solved: !!st.solvedAt };
  }

  // ---------- labyrinten ----------

  teamOf(playerId) {
    const r = this.round;
    if (!r || !r.spec || !r.spec.teams) return null;
    return r.spec.teams.find((t) => t.x === playerId || t.y === playerId) || null;
  }

  // Vilka axlar spelaren får styra. Har lagkamraten lämnat tar man över båda.
  axesFor(playerId) {
    const t = this.teamOf(playerId);
    if (!t) return [];
    const own = t.x === playerId ? 'x' : 'y';
    const mate = this.players.get(own === 'x' ? t.y : t.x);
    return mate && mate.connected ? [own] : ['x', 'y'];
  }

  // Mobilen skickar riktningen när en knapp trycks ner (−1 eller 1) och släpps (0).
  steer(playerId, { axis, dir }) {
    const r = this.round;
    if (this.phase !== 'play' || !r || r.type !== 'labyrint' || !r.inputs || !r.inputs.has(playerId)) return null;
    const axes = this.axesFor(playerId);
    const a = axes.includes(axis) ? axis : axes[0];
    const d = Math.sign(Number(dir)) || 0;
    r.inputs.get(playerId)[a] = d;
    return { ok: true };
  }

  labyrintTick(now = Date.now()) {
    const r = this.round;
    if (this.phase !== 'play' || !r || r.type !== 'labyrint') return clearInterval(this.loop);
    this.labyrintStep(now - r.lastTick, now);
    r.lastTick = now;
    if (r.balls.every((b) => b.finishedAt)) return this.endPlay();
    this.changed();
  }

  labyrintStep(dtMs, now = Date.now()) {
    const r = this.round;
    const mz = r.spec.maze;
    const live = (id) => (this.players.get(id) || {}).connected;
    r.spec.teams.forEach((t, i) => {
      const ball = r.balls[i];
      if (ball.finishedAt) return;
      // Varje axel styrs av sin spelare, eller av lagkamraten om den spelaren har lämnat.
      const xIn = live(t.x) ? r.inputs.get(t.x).x : r.inputs.get(t.y).x;
      const yIn = live(t.y) ? r.inputs.get(t.y).y : r.inputs.get(t.x).y;
      M.step(mz, ball, { x: xIn, y: yIn }, Math.min(dtMs, 250), BALL_SPEED);
      if (M.inGoal(mz, ball)) ball.finishedAt = now;
    });
  }

  // ---------- zoomen ----------

  // En skriven gissning. Svaret går direkt tillbaka så att mobilen kan säga rätt eller fel.
  zoomGuess(playerId, { text }) {
    const r = this.round;
    if (this.phase !== 'play' || !r || r.type !== 'zoom' || !this.players.has(playerId) || this.players.get(playerId).sitOut) return null;
    const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!t) return null;
    const a = r.answers.get(playerId) || { guesses: [], right: false, locked: false, at: null };
    if (a.locked) return { right: a.right, left: 0 };
    a.guesses.push(t);
    a.at = Date.now();
    a.right = S.guessMatches(t, r.spec.names, knownAnimals);
    a.locked = a.right || a.guesses.length >= ZOOM_GUESSES;
    r.answers.set(playerId, a);
    this.changed();
    this.checkProgress();
    return { right: a.right, left: ZOOM_GUESSES - a.guesses.length };
  }

  // ---------- kanotracet ----------

  // Vilka sidor spelaren paddlar på. Har lagkamraten lämnat paddlar man på båda.
  sidesFor(playerId) {
    return this.axesFor(playerId).map((a) => (a === 'x' ? 'L' : 'R'));
  }

  paddle(playerId, { side }) {
    const r = this.round;
    if (this.phase !== 'play' || !r || r.type !== 'kanot' || !r.boats) return null;
    const t = this.teamOf(playerId);
    if (!t) return null;
    const boat = r.boats[t.id];
    if (boat.finishedAt) return null;
    const sides = this.sidesFor(playerId);
    const sd = sides.includes(side) ? side : sides[0];
    // Man kan inte spamma: minst MIN_GAP ms mellan två tag på samma sida.
    const key = `${playerId}:${sd}`;
    const now = Date.now();
    if (now - (r.lastStroke.get(key) || 0) < K.MIN_GAP) return { ok: false };
    r.lastStroke.set(key, now);
    K.stroke(boat, sd);
    return { ok: true };
  }

  kanotTick(now = Date.now()) {
    const r = this.round;
    if (this.phase !== 'play' || !r || r.type !== 'kanot') return clearInterval(this.loop);
    this.kanotStep(now - r.lastTick, now);
    r.lastTick = now;
    if (r.boats.every((b) => b.finishedAt)) return this.endPlay();
    this.changed();
  }

  kanotStep(dtMs, now = Date.now()) {
    for (const boat of this.round.boats) {
      if (boat.finishedAt) continue;
      K.step(this.round.spec.course, boat, dtMs);
      if (boat.x >= K.LENGTH) {
        boat.x = K.LENGTH;
        boat.finishedAt = now;
      }
    }
  }

  // ---------- bombdesarmeringen ----------

  // Den som klipper byts efter varje bomb. Har lagkamraten lämnat, eller är en bot,
  // får man göra båda delarna själv och ser både bomben och manualen.
  bombRole(playerId) {
    const r = this.round;
    const t = this.teamOf(playerId);
    if (!t || !r.bombState) return null;
    const mate = this.players.get(t.x === playerId ? t.y : t.x);
    const me = this.players.get(playerId);
    if (!mate || !mate.connected || (mate.bot && me && !me.bot)) return 'solo';
    const st = r.bombState[t.id];
    const defuser = st.idx % 2 === 0 ? t.x : t.y;
    return defuser === playerId ? 'defuser' : 'expert';
  }

  bombAt(st, i) {
    while (st.bombs.length <= i) st.bombs.push(B.generate(st.bombs.length));
    return st.bombs[i];
  }

  cut(playerId, { bomb, wire }) {
    const r = this.round;
    if (this.phase !== 'play' || !r || r.type !== 'bomb') return null;
    const t = this.teamOf(playerId);
    if (!t) return null;
    const st = r.bombState[t.id];
    const now = Date.now();
    if (Number(bomb) !== st.idx || (st.flash && now < st.flash.until)) return null;
    const role = this.bombRole(playerId);
    if (role !== 'defuser' && role !== 'solo') return null;
    const b = this.bombAt(st, st.idx);
    const w = Number(wire);
    if (!(w >= 0 && w < b.wires.length)) return null;
    const right = B.solution(b);
    const correct = w === right;
    if (correct) {
      st.defused++;
      st.lastAt = now;
    } else st.booms++;
    st.flash = { kind: correct ? 'ok' : 'boom', until: now + T(DUR.bombFlash), wire: w, right, n: st.idx + 1 };
    st.idx++;
    this.changed();
    setTimeout(() => this.changed(), T(DUR.bombFlash) + 30);
    return { correct, right };
  }

  // ---------- maskinrummet ----------

  machineAct(playerId, d) {
    const r = this.round;
    if (this.phase !== 'play' || !r || r.type !== 'maskin') return null;
    const res = d.alarm ? X.alarm(r.machine, playerId) : X.act(r.machine, playerId, d, Date.now(), this.isLive);
    if (res) this.changed();
    return res;
  }

  // Kingen: varje spelare skickar vilka svar som betyder samma som kingens (yes)
  // och vilka som inte passar uppmaningen alls (bad). Man röstar inte på sitt eget svar.
  vote(playerId, data) {
    const r = this.round;
    if (this.phase !== 'vote' || !r || r.type !== 'king' || !this.players.has(playerId) || this.players.get(playerId).sitOut) return;
    const allowed = new Set(r.candidates.map((c) => c.id).filter((id) => id !== playerId));
    const list = (k) => (Array.isArray(data && data[k]) ? data[k].filter((x) => allowed.has(x)) : []);
    const bad = new Set(list('bad'));
    const yes = new Set(list('yes').filter((x) => !bad.has(x)));
    r.votes.set(playerId, { yes, bad });
    this.changed();
    this.checkProgress();
  }

  startKingVote() {
    const r = this.round;
    const kingA = r.answers.get(r.spec.kingId);
    r.candidates = [];
    if (kingA) {
      for (const [pid, a] of r.answers) {
        if (pid === r.spec.kingId) continue;
        if (!S.answersMatch(kingA.text, a.text)) r.candidates.push({ id: pid, text: a.text });
      }
    }
    // Ingen omröstning behövs om alla svar redan är exakt samma eller helt saknas.
    if (!r.candidates.length) {
      r.voteDone = true;
      return this.endPlay();
    }
    r.candidates = shuffle(r.candidates);
    this.setPhase('vote', T(DUR.kingVote), () => {
      r.voteDone = true;
      this.endPlay();
    });
  }

  pressNext(playerId) {
    if (this.phase !== 'reveal' && this.phase !== 'warmup-reveal') return;
    this.round.next.add(playerId);
    this.changed();
    this.checkProgress();
  }

  hostNext() {
    if (this.phase === 'reveal' || this.phase === 'warmup-reveal') return this.nextRound();
    if (this.phase === 'segment-intro') return this.beginSegment();
    if (this.phase === 'round-ready') return this.startRound();
    // I testläget kan man hoppa förbi en pågående del direkt. Botarna hinner svara först.
    if (!this.test) return;
    if (this.beforeSkip) this.beforeSkip();
    if (this.phase === 'countdown') return this.test.segments.includes('warmup') ? this.startWarmup() : this.nextRound();
    if (this.phase === 'warmup') return this.revealWarmup();
    if (this.phase === 'play') return this.endPlay();
    if (this.phase === 'vote') {
      this.round.voteDone = true;
      return this.endPlay();
    }
  }

  // Går vidare direkt när alla anslutna är klara.
  checkProgress() {
    const ps = this.activePlayers();
    if (!ps.length) return;
    const r = this.round;
    if (this.phase === 'lobby') return this.maybeStart();
    if (this.phase === 'segment-intro') {
      if (ps.every((p) => r.ready.has(p.id))) this.beginSegment();
      return;
    }
    if (this.phase === 'warmup' && ps.every((p) => r.answers.has(p.id))) return this.revealWarmup();
    if (this.phase === 'warmup-reveal' && ps.every((p) => r.next.has(p.id))) return this.nextRound();
    if (this.phase === 'play') {
      if (r.type === 'pussel') {
        if (ps.every((p) => r.boards.get(p.id) && r.boards.get(p.id).solvedAt)) return this.endPlay();
        return;
      }
      if (r.type === 'snurr') {
        if (ps.every((p) => r.spins.get(p.id) && r.spins.get(p.id).solvedAt)) return this.endPlay();
        return;
      }
      if (r.type === 'swipe') {
        if (ps.every((p) => r.answers.get(p.id) && r.answers.get(p.id).finishedAt)) return this.endPlay();
      } else if (ps.every((p) => r.answers.get(p.id) && r.answers.get(p.id).locked)) {
        return this.endPlay();
      }
    }
    if (this.phase === 'vote' && ps.every((p) => r.votes.has(p.id))) {
      r.voteDone = true;
      return this.endPlay();
    }
    if (this.phase === 'reveal' && ps.every((p) => r.next.has(p.id))) return this.nextRound();
  }

  // ---------- resultat ----------

  endPlay() {
    if (this.phase !== 'play' && this.phase !== 'vote') return;
    const r = this.round;
    if (r.type === 'king' && !r.voteDone) return this.startKingVote();
    clearInterval(this.loop);
    const end = Date.now();
    const players = [...this.players.values()].filter((p) => !p.sitOut);
    let rows;

    if (r.type === 'king') {
      rows = this.kingResults(r, players);
    } else if (r.type === 'final') {
      const correct = r.spec.q.correct;
      rows = S.finalPoints(
        players.map((p) => {
          const a = r.answers.get(p.id);
          const right = !!a && a.choice === correct;
          return {
            id: p.id,
            right,
            perf: right ? 1 : 0,
            tiebreak: a ? a.at - r.playStart : Infinity,
            detail: { choice: a ? a.choice : null, right, ms: a ? a.at - r.playStart : null },
          };
        })
      );
    } else {
      const entries = players.map((p) => {
        const a = r.answers.get(p.id);
        const base = { id: p.id };
        switch (r.type) {
          case 'skiss': {
            if (!a) return { ...base, perf: -Infinity, tiebreak: Infinity, detail: null };
            const km = S.haversineKm(a.lat, a.lon, r.spec.landmark.lat, r.spec.landmark.lon);
            const at = a.locked ? a.at : end;
            const seconds = (at - r.playStart) / SCALE / 1000;
            const perf = S.skissScore(km, seconds);
            return {
              ...base,
              perf,
              tiebreak: at - r.playStart,
              detail: { lat: a.lat, lon: a.lon, km: Math.round(km), seconds: Math.round(seconds), score: Math.max(0, perf) },
            };
          }
          case 'ordning': {
            if (!a) return { ...base, perf: -1, tiebreak: Infinity, detail: null };
            const correctOrder = r.spec.items.map((i) => i.id);
            const exact = a.order.filter((id, i) => id === correctOrder[i]).length;
            const near = S.ordningScore(a.order, correctOrder);
            const at = a.locked ? a.at : end;
            // Flest på exakt rätt plats först, sedan flest nära, sist tiden.
            return { ...base, perf: exact * 1000 + near, tiebreak: at - r.playStart, detail: { order: a.order, exact } };
          }
          case 'narmast': {
            if (!a) return { ...base, perf: -Infinity, tiebreak: Infinity, detail: null };
            const dist = Math.abs(a.value - r.spec.q.answer);
            const at = a.locked ? a.at : end;
            return {
              ...base,
              perf: -dist,
              tiebreak: at - r.playStart,
              detail: { value: a.value, dist, score: S.narmastPoints(a.value, r.spec.q.answer) },
            };
          }
          case 'swipe': {
            if (!a || a.i === 0) return { ...base, perf: -1, tiebreak: Infinity, detail: null };
            const finished = !!a.finishedAt;
            // Flest rätt vinner. Vid lika antal rätt vinner den som var klar först.
            return {
              ...base,
              perf: a.correct,
              tiebreak: finished ? a.finishedAt - r.swipeStart : r.swipeMs + 1,
              detail: { correct: a.correct, wrong: a.wrong, answered: a.i, finished },
            };
          }
          case 'pussel': {
            const st = r.boards.get(p.id);
            if (!st) return { ...base, perf: -1, tiebreak: 0, detail: null };
            const correct = correctTiles(st.board);
            const ms = st.solvedAt ? st.solvedAt - r.playStart : null;
            // Löst går alltid före olöst. Bland lösta vinner snabbast, bland olösta flest brickor rätt.
            return {
              ...base,
              perf: st.solvedAt ? 100 : correct,
              tiebreak: st.solvedAt ? ms : 0,
              detail: { solved: !!st.solvedAt, ms: ms == null ? null : Math.round(ms / SCALE), correct, moves: st.moves },
            };
          }
          case 'snurr': {
            const st = r.spins.get(p.id);
            if (!st) return { ...base, perf: -1, tiebreak: 0, detail: null };
            const correct = spinCorrect(r.spec.picture, st.rot);
            const ms = st.solvedAt ? st.solvedAt - r.playStart : null;
            return {
              ...base,
              perf: st.solvedAt ? 100 : correct,
              tiebreak: st.solvedAt ? ms : 0,
              detail: { solved: !!st.solvedAt, ms: ms == null ? null : Math.round(ms / SCALE), correct, total: r.spec.picture.tiles.length, moves: st.moves },
            };
          }
          case 'zoom': {
            // Rätt svar går alltid före fel. Bland rätt svar vinner den som gissade rätt tidigast.
            if (!a) return { ...base, perf: -1, tiebreak: Infinity, detail: null };
            const ms = a.at - r.playStart;
            return {
              ...base,
              perf: a.right ? 1 : 0,
              tiebreak: a.right ? ms : 0,
              detail: { guesses: a.guesses, right: a.right, ms: Math.round(ms / SCALE) },
            };
          }
          case 'emoji': {
            // Rätt svar går alltid före fel. Bland rätt svar vinner den som svarade tidigast.
            if (!a) return { ...base, perf: -1, tiebreak: Infinity, detail: null };
            const right = a.choice === r.spec.correct;
            const ms = a.at - r.playStart;
            return { ...base, perf: right ? 1 : 0, tiebreak: right ? ms : 0, detail: { choice: a.choice, right, ms: Math.round(ms / SCALE) } };
          }
          case 'kanot': {
            const t = this.teamOf(p.id);
            if (!t) return { ...base, perf: -1e9, tiebreak: Infinity, detail: null };
            const boat = r.boats[t.id];
            const ms = boat.finishedAt ? boat.finishedAt - r.playStart : null;
            return {
              ...base,
              perf: boat.finishedAt ? 1e6 : Math.round(boat.x * 10),
              tiebreak: boat.finishedAt ? ms : 0,
              detail: { team: t.id, finished: !!boat.finishedAt, ms, dist: Math.round(boat.x), mate: t.x === p.id ? t.y : t.x, bumps: boat.bump },
            };
          }
          case 'bomb': {
            const t = this.teamOf(p.id);
            if (!t) return { ...base, perf: -1e9, tiebreak: Infinity, detail: null };
            const st = r.bombState[t.id];
            // Flest desarmerade, sedan minst smällar, sist den som blev klar först.
            return {
              ...base,
              perf: st.defused * 1000 - st.booms,
              tiebreak: st.lastAt ? st.lastAt - r.playStart : 0,
              detail: { team: t.id, defused: st.defused, booms: st.booms, mate: t.x === p.id ? t.y : t.x },
            };
          }
          case 'maskin': {
            const st = r.machine.stats.get(p.id);
            if (!st) return { ...base, perf: -1e9, tiebreak: Infinity, detail: null };
            // Flest poäng, sedan minst fel.
            const score = X.points(st);
            return { ...base, perf: score, tiebreak: st.wrong, detail: { score, done: st.done, given: st.given, alarms: st.alarms, wrong: st.wrong } };
          }
          case 'labyrint': {
            const t = this.teamOf(p.id);
            if (!t) return { ...base, perf: -1e9, tiebreak: Infinity, detail: null };
            const ball = r.balls[t.id];
            const left = M.stepsLeft(r.spec.maze, ball);
            const ms = ball.finishedAt ? ball.finishedAt - r.playStart : null;
            const mateId = t.x === p.id ? t.y : t.x;
            // Lagkamraterna får exakt samma resultat och delar därför placering och poäng.
            return {
              ...base,
              perf: ball.finishedAt ? 1e6 : -left,
              tiebreak: ball.finishedAt ? ms : 0,
              detail: { team: t.id, finished: !!ball.finishedAt, ms, left, mate: mateId, axis: t.x === p.id ? 'x' : 'y' },
            };
          }
          default:
            return { ...base, perf: 0, tiebreak: 0, detail: null };
        }
      });
      rows = S.placementPoints(entries);
    }

    for (const row of rows) {
      const p = this.players.get(row.id);
      if (!p) continue;
      row.before = p.points;
      p.points = Math.max(0, p.points + row.delta);
      row.after = p.points;
    }
    r.results = rows;
    r.extra = this.revealExtra(r);
    this.lastResults = rows;
    this.setPhase('reveal', T(DUR.reveal), () => this.nextRound());
  }

  // Kingen: +100 per spelare som skrev samma. De som skrev samma får −100, alla andra +100.
  kingResults(r, players) {
    const kingId = r.spec.kingId;
    const kingA = r.answers.get(kingId);
    // Röster på ett svar räknas bara från de andra, inte från den som skrev det.
    const votersFor = (pid) => Math.max(1, this.activePlayers().filter((x) => x.id !== pid).length);
    const countVotes = (pid, key) => [...r.votes.entries()].filter(([voter, v]) => voter !== pid && v[key].has(pid)).length;
    let same = 0;
    const rows = [];
    for (const p of players) {
      if (p.id === kingId) continue;
      const a = r.answers.get(p.id);
      if (!a) {
        rows.push({ id: p.id, delta: 0, detail: { text: null, verdict: 'none' } });
        continue;
      }
      let match = false;
      let invalid = false;
      let voted = null;
      if (kingA) {
        if (S.answersMatch(kingA.text, a.text)) match = true;
        else {
          const n = votersFor(p.id);
          const bad = countVotes(p.id, 'bad');
          const yes = countVotes(p.id, 'yes');
          voted = { yes, bad, n };
          // Passar svaret inte uppmaningen enligt majoriteten blir det −100 och räknas inte som träff.
          if (bad > n / 2) invalid = true;
          else match = yes > n / 2;
        }
      }
      if (match) same++;
      const verdict = invalid ? 'invalid' : match ? 'same' : 'different';
      rows.push({ id: p.id, delta: match || invalid ? -100 : 100, detail: { text: a.text, verdict, voted } });
    }
    rows.push({ id: kingId, delta: 100 * same, detail: { text: kingA ? kingA.text : null, verdict: 'king', same } });
    // Placering efter vem som tjänade mest i omgången.
    const ranked = S.rankGroups(rows.map((x) => ({ ...x, perf: x.delta, tiebreak: 0 })));
    const out = [];
    for (const g of ranked) for (const e of g.items) out.push({ ...e, place: g.from + 1 });
    return out;
  }

  revealExtra(r) {
    if (r.type !== 'swipe' || !r.misses) return null;
    // Orden som flest swipade fel på.
    const top = [...r.misses.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    return { misses: top.map(([idx, n]) => ({ w: r.spec.words[idx].w, side: r.spec.words[idx].side, n })) };
  }

  finish() {
    clearTimeout(this.timer);
    clearInterval(this.loop);
    this.round = null;
    this.setPhase('podium', null, null);
  }

  restart() {
    clearTimeout(this.timer);
    clearInterval(this.loop);
    for (const p of this.players.values()) {
      p.ready = !!p.bot;
      p.points = START_POINTS;
      p.sitOut = false;
    }
    this.plan = [];
    this.roundIndex = -1;
    this.round = null;
    this.setPhase('lobby', null, null);
  }

  // ---------- vyer ----------

  remainingMs() {
    return this.phaseEndsAt ? Math.max(0, this.phaseEndsAt - Date.now()) : null;
  }

  playerStatus(p) {
    const r = this.round;
    if (p.sitOut) return null;
    switch (this.phase) {
      case 'segment-intro':
        return r.ready.has(p.id) ? 'done' : 'waiting';
      case 'lobby':
        return p.ready ? 'ready' : 'waiting';
      case 'warmup':
        return r.answers.has(p.id) ? 'done' : 'waiting';
      case 'round-ready':
        return null;
      case 'play': {
        const a = r.answers.get(p.id);
        if (r.type === 'pussel') return r.boards && r.boards.get(p.id) && r.boards.get(p.id).solvedAt ? 'done' : 'waiting';
        if (r.type === 'snurr') return r.spins && r.spins.get(p.id) && r.spins.get(p.id).solvedAt ? 'done' : 'waiting';
        if (r.type === 'labyrint') {
          const t = this.teamOf(p.id);
          return t && r.balls && r.balls[t.id].finishedAt ? 'done' : 'waiting';
        }
        if (r.type === 'kanot') {
          const t = this.teamOf(p.id);
          return t && r.boats && r.boats[t.id].finishedAt ? 'done' : 'waiting';
        }
        if (r.type === 'bomb' || r.type === 'maskin') return null;
        if (r.type === 'swipe') return a && a.finishedAt ? 'done' : 'waiting';
        return a && a.locked ? 'done' : 'waiting';
      }
      case 'vote':
        return r.votes.has(p.id) ? 'done' : 'waiting';
      case 'reveal':
      case 'warmup-reveal':
        return r.next.has(p.id) ? 'done' : 'waiting';
      default:
        return null;
    }
  }

  publicPlayers() {
    return [...this.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      emoji: p.emoji,
      points: p.points,
      connected: p.connected,
      bot: !!p.bot,
      sitOut: !!p.sitOut,
      status: this.playerStatus(p),
    }));
  }

  standings() {
    return [...this.players.values()]
      .filter((p) => !(this.phase === 'podium' && p.sitOut))
      .map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, points: p.points }))
      .sort((a, b) => b.points - a.points);
  }

  segmentInfo() {
    const r = this.round;
    if (!r) return null;
    const seg = SEGMENTS[r.type];
    if (!seg) return null;
    const ofType = this.plan.filter((x) => x.type === r.type);
    const idx = this.plan.slice(0, this.roundIndex + 1).filter((x) => x.type === r.type).length;
    return { type: r.type, title: seg.title, rules: seg.rules, index: idx, count: ofType.length };
  }

  base() {
    return {
      code: this.code,
      phase: this.phase,
      remainingMs: this.remainingMs(),
      players: this.publicPlayers(),
      segment: this.segmentInfo(),
      roundIndex: this.roundIndex,
      roundTotal: this.plan.length,
      test: !!this.test,
    };
  }

  // Det TV:n får se.
  tvView() {
    const v = { ...this.base(), joinUrl: this.joinUrl, qr: this.qr };
    const r = this.round;
    if (this.phase === 'podium' || this.phase === 'reveal') v.standings = this.standings();
    if (!r) return v;
    if (r.type === 'warmup') {
      v.warmup = { q: r.q.q, options: r.q.options };
      if (this.phase === 'warmup-reveal') v.warmup.correct = r.q.correct;
      return v;
    }
    v.round = this.roundPublic(r, true);
    if (this.phase === 'reveal') v.results = this.resultsPublic(r);
    return v;
  }

  // Det en enskild spelare får se.
  playerView(p) {
    const v = { ...this.base(), me: { id: p.id, name: p.name, emoji: p.emoji, points: p.points, ready: p.ready } };
    const r = this.round;
    if (this.phase === 'podium') v.standings = this.standings();
    // Kom in mitt i en omgång: man ser inget av den, bara att man är med från nästa.
    v.me.sitOut = !!p.sitOut;
    if (p.sitOut) return v;
    if (!r) return v;
    if (r.type === 'warmup') {
      const a = r.answers.get(p.id);
      v.warmup = { q: r.q.q, options: r.q.options, myChoice: a ? a.choice : null };
      if (this.phase === 'warmup-reveal') v.warmup.correct = r.q.correct;
      v.me.pressedNext = r.next.has(p.id);
      return v;
    }
    v.round = this.roundPublic(r, false, p);
    if (this.phase === 'segment-intro') {
      v.me.introReady = r.ready.has(p.id);
      v.canForceStart = this.canForceStart();
    }
    if (this.phase === 'play') {
      const a = r.answers.get(p.id);
      v.myAnswer = a ? { ...a } : null;
    }
    if (this.phase === 'reveal') {
      v.results = this.resultsPublic(r);
      v.myResult = v.results.rows.find((x) => x.id === p.id) || null;
      v.me.pressedNext = r.next.has(p.id);
      v.myPlace = this.standings().findIndex((s) => s.id === p.id) + 1;
    }
    return v;
  }

  roundPublic(r, forTv, p) {
    const spec = r.spec;
    const reveal = this.phase === 'reveal';
    const now = Date.now();
    switch (r.type) {
      case 'skiss': {
        const o = { type: 'skiss' };
        if (this.phase === 'play' || reveal) {
          o.drawElapsedMs = this.phase === 'play' ? now - r.playStart : r.drawMs;
          o.drawMs = r.drawMs;
          if (forTv || reveal) {
            o.paths = spec.landmark.paths;
            o.fills = spec.landmark.fills;
          }
        }
        if (reveal) Object.assign(o, pickKeys(spec.landmark, ['name', 'place', 'lat', 'lon', 'fact']));
        return o;
      }
      case 'ordning': {
        const o = { type: 'ordning' };
        if (this.phase === 'play' || reveal) {
          const byId = Object.fromEntries(spec.items.map((i) => [i.id, i]));
          o.items = r.startOrder.map((id) => ({ id, name: byId[id].name }));
        }
        if (reveal) o.correct = spec.items.map((i) => ({ id: i.id, name: i.name, year: i.year, note: i.note }));
        return o;
      }
      case 'narmast': {
        const o = { type: 'narmast' };
        if (this.phase === 'play' || reveal) o.q = spec.q.q;
        if (reveal) {
          o.answer = spec.q.answer;
          o.unit = spec.q.unit;
        }
        return o;
      }
      case 'swipe': {
        const o = { type: 'swipe', left: spec.pair.left, right: spec.pair.right };
        if (this.phase === 'play') {
          o.startInMs = r.swipeStart - now;
          o.durationMs = r.swipeMs;
          if (p) {
            o.words = r.orders.get(p.id).map((i) => spec.words[i].w);
            const st = r.answers.get(p.id);
            o.progress = st ? { i: st.i, correct: st.correct, wrong: st.wrong, finished: !!st.finishedAt } : null;
          } else {
            o.total = spec.words.length;
            o.progress = Object.fromEntries([...r.answers].map(([pid, st]) => [pid, { i: st.i, correct: st.correct }]));
          }
        }
        if (reveal) o.words = spec.words.map((x) => ({ w: x.w, side: x.side }));
        return o;
      }
      case 'pussel': {
        const o = { type: 'pussel', name: spec.puzzle.name };
        if (this.phase === 'play' || reveal) o.svg = spec.puzzle.svg;
        if (this.phase === 'play') {
          if (p) {
            const st = r.boards.get(p.id);
            if (st) o.mine = { board: st.board, moves: st.moves, solved: !!st.solvedAt, ms: st.solvedAt ? Math.round((st.solvedAt - r.playStart) / SCALE) : null };
          } else {
            o.progress = Object.fromEntries(
              [...r.boards].map(([pid, st]) => [pid, { correct: correctTiles(st.board), solved: !!st.solvedAt, ms: st.solvedAt ? Math.round((st.solvedAt - r.playStart) / SCALE) : null }])
            );
          }
        }
        return o;
      }
      case 'snurr': {
        // Bilden skickas redan när reglerna visas, så att alla har hunnit ladda den när det börjar.
        const o = { type: 'snurr', img: spec.picture.img };
        if (this.phase === 'play' || reveal) Object.assign(o, { name: spec.picture.name, size: SPIN_SIZE, total: spec.picture.tiles.length });
        if (this.phase === 'play') {
          const ms = (st) => (st.solvedAt ? Math.round((st.solvedAt - r.playStart) / SCALE) : null);
          if (p) {
            const st = r.spins.get(p.id);
            o.tiles = spec.picture.tiles;
            if (st) o.mine = { rot: st.rot, moves: st.moves, solved: !!st.solvedAt, ms: ms(st) };
          } else {
            o.progress = Object.fromEntries([...r.spins].map(([pid, st]) => [pid, { correct: spinCorrect(spec.picture, st.rot), solved: !!st.solvedAt, ms: ms(st) }]));
          }
        }
        return o;
      }
      case 'zoom': {
        const o = { type: 'zoom', guessesMax: ZOOM_GUESSES };
        if (this.phase === 'play') {
          o.elapsedMs = Math.round((now - r.playStart) / SCALE);
          o.zoomMs = DUR.zoom;
          if (forTv) Object.assign(o, { img: spec.img, focus: spec.animal.focus });
        }
        if (reveal) Object.assign(o, { img: spec.img, name: spec.animal.name });
        return o;
      }
      case 'emoji': {
        const o = { type: 'emoji', category: spec.riddle.cat };
        if (this.phase === 'play' || reveal) o.options = spec.options;
        if (this.phase === 'play') {
          o.elapsedMs = Math.round((now - r.playStart) / SCALE);
          o.stepMs = DUR.emojiStep;
          o.count = spec.imgs.length;
          if (forTv) o.imgs = spec.imgs;
        }
        if (reveal) Object.assign(o, { imgs: spec.imgs, correct: spec.correct, answer: spec.riddle.answer });
        return o;
      }
      case 'kanot': {
        const o = { type: 'kanot', teams: this.teamsPublic(spec.teams), length: K.LENGTH, half: K.HALF, reach: K.REACH, rockR: K.ROCK_R };
        if (forTv && (this.phase === 'play' || reveal)) o.course = spec.course;
        if (this.phase === 'play' || reveal) {
          o.boats = r.boats.map((b) => ({
            x: Math.round(b.x * 100) / 100,
            y: Math.round(b.y * 100) / 100,
            th: Math.round(b.th * 1000) / 1000,
            nL: b.nL,
            nR: b.nR,
            stuck: b.stuck > 0,
            // Hur mycket kanoten pekar fel. Positivt: den måste svänga åt vänster.
            err: Math.round(K.steerError(spec.course, b) * 100) / 100,
            finished: !!b.finishedAt,
            ms: b.finishedAt ? b.finishedAt - r.playStart : null,
          }));
        }
        if (p) {
          const t = this.teamOf(p.id);
          if (t) {
            o.myTeam = t.id;
            o.mate = this.teamsPublic([t])[0][t.x === p.id ? 'y' : 'x'];
            o.mySide = t.x === p.id ? 'L' : 'R';
            o.mySides = this.phase === 'play' ? this.sidesFor(p.id) : [o.mySide];
          }
        }
        return o;
      }
      case 'bomb': {
        const o = { type: 'bomb', teams: this.teamsPublic(spec.teams) };
        if ((this.phase === 'play' || reveal) && r.bombState) {
          o.progress = r.bombState.map((st, i) => {
            const t = spec.teams[i];
            const fl = st.flash && st.flash.until > now ? { kind: st.flash.kind, n: st.flash.n } : null;
            const solo = this.bombRole(t.x) === 'solo' ? t.x : this.bombRole(t.y) === 'solo' ? t.y : null;
            return { defused: st.defused, booms: st.booms, n: st.idx + 1, defuser: st.idx % 2 === 0 ? t.x : t.y, solo, flash: fl };
          });
        }
        if (p) {
          const t = this.teamOf(p.id);
          if (t) {
            o.myTeam = t.id;
            o.mate = this.teamsPublic([t])[0][t.x === p.id ? 'y' : 'x'];
            if (this.phase === 'play' && r.bombState) {
              const st = r.bombState[t.id];
              o.role = this.bombRole(p.id);
              o.n = st.idx + 1;
              o.idx = st.idx;
              if (st.flash && st.flash.until > now) o.flash = { ...st.flash, msLeft: st.flash.until - now };
              if (o.role !== 'expert') {
                const b = this.bombAt(st, st.idx);
                o.bomb = { wires: b.wires, serial: b.serial };
              }
              if (o.role !== 'defuser') o.manual = B.MANUAL;
            }
          }
        }
        return o;
      }
      case 'maskin': {
        const o = { type: 'maskin' };
        const m = r.machine;
        if (!m || !(this.phase === 'play' || reveal)) return o;
        const left = (until) => Math.max(0, until - now);
        const live = m.ids.filter(this.isLive);
        const e = m.event;
        if (this.phase === 'play' && e) o.event = { kind: e.kind, msLeft: left(e.until), pressed: live.filter((id) => e.pressed.has(id)).length, of: live.length };
        o.heat = Math.round(m.heat);
        if (p) {
          const st = m.stats.get(p.id);
          if (this.phase !== 'play' || !st) return o;
          const ord = m.orders.get(p.id);
          if (ord) o.order = { n: ord.n, text: ord.text, ms: ord.ms, msLeft: left(e ? ord.until + now - e.from : ord.until), prev: ord.prev };
          o.panel = m.controls.filter((c) => c.owner === p.id).map(({ id, kind, verb, name, value }) => ({ id, kind, verb, name, value }));
          o.dialMax = X.DIAL_MAX;
          o.score = X.points(st);
          o.lockMs = left(st.lockUntil);
          if (e) o.event.mine = e.pressed.has(p.id);
        } else {
          o.total = m.total;
          o.booms = m.booms;
          o.scores = Object.fromEntries([...m.stats].map(([id, st]) => [id, X.points(st)]));
          // Botar kan inte ropa. I testläget visas deras ordrar på TV:n i stället.
          if (this.test && !reveal) o.shouts = [...m.orders].filter(([id]) => (this.players.get(id) || {}).bot).map(([id, ord]) => ({ id, text: ord.text }));
        }
        return o;
      }
      case 'labyrint': {
        const mz = spec.maze;
        const who = (id) => {
          const pl = this.players.get(id) || { name: '?', emoji: '🙂', connected: false };
          return { id, name: pl.name, emoji: pl.emoji, connected: !!pl.connected };
        };
        const o = {
          type: 'labyrint',
          teams: spec.teams.map((t) => ({ id: t.id, color: t.color, name: t.name, x: who(t.x), y: who(t.y) })),
        };
        if (this.phase === 'play' || reveal) {
          o.maze = { w: mz.w, h: mz.h, cells: mz.cells, start: mz.start, goal: mz.goal };
          o.balls = r.balls.map((b, i) => ({
            x: Math.round(b.x * 1000) / 1000,
            y: Math.round(b.y * 1000) / 1000,
            finished: !!b.finishedAt,
            ms: b.finishedAt ? b.finishedAt - r.playStart : null,
            left: M.stepsLeft(mz, b),
            team: i,
          }));
        }
        if (p) {
          const t = this.teamOf(p.id) || spec.teams.find((x) => x.x === p.id || x.y === p.id);
          if (t) {
            o.myTeam = t.id;
            o.mate = who(t.x === p.id ? t.y : t.x);
            o.myAxis = t.x === p.id ? 'x' : 'y';
            o.myAxes = this.phase === 'play' ? this.axesFor(p.id) : [o.myAxis];
          }
        }
        return o;
      }
      case 'king': {
        const k = this.players.get(spec.kingId) || { name: '?', emoji: '👑' };
        const o = { type: 'king', kingId: spec.kingId, kingName: k.name, kingEmoji: k.emoji, prompt: spec.prompt };
        if (p) o.isKing = p.id === spec.kingId;
        if (this.phase === 'vote' || reveal) {
          const ka = r.answers.get(spec.kingId);
          o.kingText = ka ? ka.text : null;
        }
        if (this.phase === 'vote') {
          o.candidates = r.candidates;
          if (p) o.myVote = r.votes.has(p.id) ? { yes: [...r.votes.get(p.id).yes], bad: [...r.votes.get(p.id).bad] } : null;
        }
        return o;
      }
      case 'final': {
        const o = { type: 'final', category: spec.q.category };
        if (this.phase === 'play' || reveal) {
          o.q = spec.q.q;
          o.options = spec.q.options;
        }
        if (reveal) o.correct = spec.q.correct;
        return o;
      }
      default:
        return { type: r.type };
    }
  }

  teamsPublic(teams) {
    const who = (id) => {
      const pl = this.players.get(id) || { name: '?', emoji: '🙂', connected: false };
      return { id, name: pl.name, emoji: pl.emoji, connected: !!pl.connected };
    };
    return teams.map((t) => ({ id: t.id, color: t.color, name: t.name, x: who(t.x), y: who(t.y) }));
  }

  resultsPublic(r) {
    const extra = r.extra || null;
    const byId = Object.fromEntries([...this.players.values()].map((p) => [p.id, p]));
    const rows = (r.results || []).map((row) => ({
      id: row.id,
      name: byId[row.id] ? byId[row.id].name : '?',
      emoji: byId[row.id] ? byId[row.id].emoji : '',
      place: row.place || null,
      delta: row.delta,
      before: row.before,
      after: row.after,
      detail: row.detail,
    }));
    rows.sort((a, b) => (a.place || 99) - (b.place || 99));
    return { type: r.type, rows, extra };
  }
}

function normLon(lon) {
  let x = ((((lon + 180) % 360) + 360) % 360) - 180;
  if (x === -180) x = 180;
  return x;
}

function pickKeys(obj, keys) {
  return Object.fromEntries(keys.map((k) => [k, obj[k]]));
}

module.exports = { SEEN_MAX, freshPick, Room, DUR, SEGMENTS, SEGMENT_ORDER, START_POINTS, buildPlan, scramble, correctTiles, neighbours, BLANK, makeTeams, BALL_SPEED, spinStart, spinCorrect, PAUSED };
