// Ren poänglogik utan sidoeffekter, så att den går att testa för sig.

const toRad = (d) => (d * Math.PI) / 180;

// Avstånd i km längs jordytan.
function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Skissen: 1000 minus 1 per km utanför de första 100 km och minus 5 per sekund medan bilden ritas.
// En sekund är alltså värd 5 km. Tiden kan kosta högst 225, så rätt plats sent slår alltid fel stad tidigt,
// men bland dem som hittat rätt vinner den snabbaste. Kan bli negativt, då avgör avståndet i praktiken.
const SKISS_FREE_KM = 100;
const SKISS_PER_SECOND = 5;
const SKISS_MAX_SECONDS = 45;
function skissScore(km, seconds) {
  const late = clamp(seconds, 0, SKISS_MAX_SECONDS);
  return Math.round(1000 - Math.max(0, km - SKISS_FREE_KM) - SKISS_PER_SECOND * late);
}

// Ordningen: 30 poäng för exakt rätt plats, 15 för en plats fel.
function ordningScore(order, correctOrder) {
  let score = 0;
  correctOrder.forEach((id, i) => {
    const j = order.indexOf(id);
    if (j === -1) return;
    const diff = Math.abs(i - j);
    if (diff === 0) score += 30;
    else if (diff === 1) score += 15;
  });
  return score;
}

// Närmast vinner: 30 poäng inom 10 från rätt svar, sjunker till 0 vid 300 fel.
function narmastPoints(guess, answer) {
  const d = Math.abs(guess - answer);
  if (d <= 10) return 30;
  if (d >= 300) return 0;
  return Math.round(30 * (1 - (d - 10) / 290));
}

// Höger eller vänster: 6 poäng per rätt, plus 1 per sekund kvar om man hann med alla ord.
function swipeScore(correct, finishedAll, secondsLeft) {
  const bonus = finishedAll ? clamp(Math.floor(secondsLeft), 0, 30) : 0;
  return correct * 6 + bonus;
}

// Sorterar spelarna. Högre perf är bättre, lägre tiebreak (tid) är bättre.
// Exakt lika (samma perf och tiebreak) räknas som delad placering.
function rankGroups(entries) {
  const sorted = [...entries].sort((a, b) => {
    if (b.perf !== a.perf) return b.perf - a.perf;
    return a.tiebreak - b.tiebreak;
  });
  const groups = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1].perf === sorted[i].perf && sorted[j + 1].tiebreak === sorted[i].tiebreak) j++;
    groups.push({ from: i, to: j, items: sorted.slice(i, j + 1) });
    i = j + 1;
  }
  return groups;
}

// Vanliga omgångar: sist får 100, varje plats uppåt ger 100 till.
// Med 6 spelare blir det 600, 500, 400, 300, 200, 100. Delad placering delar på poängen.
const PLACE_STEP = 100;
function placementPoints(entries, n = entries.length) {
  const pointsFor = (i) => (n - i) * PLACE_STEP;
  const out = [];
  for (const g of rankGroups(entries)) {
    let sum = 0;
    for (let k = g.from; k <= g.to; k++) sum += pointsFor(k);
    const pts = Math.round(sum / g.items.length);
    for (const e of g.items) out.push({ ...e, place: g.from + 1, delta: pts });
  }
  return out;
}

// Finalen: snabbast rätt svar får 100 × antal spelare, sedan 100 mindre för varje plats.
// Fel eller inget svar ger 0. entries: [{ id, right, perf, tiebreak }].
function finalPoints(entries) {
  const right = entries.filter((e) => e.right);
  const wrong = entries.filter((e) => !e.right);
  return [...placementPoints(right, entries.length), ...wrong.map((e) => ({ ...e, place: right.length + 1, delta: 0 }))];
}

// Kingen: två svar räknas som samma automatiskt bara om de är lika efter att stora/små
// bokstäver, prickar (å ä ö), skiljetecken och vanliga svenska ändelser tagits bort.
// Allt annat avgörs av en omröstning.
const SUFFIXES = ['arna', 'orna', 'erna', 'na', 'en', 'et', 'ar', 'er', 'or', 'n', 't', 'a', 'e'];
function normAnswer(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
function stemWord(w) {
  for (let round = 0; round < 2; round++) {
    const suf = SUFFIXES.find((x) => w.endsWith(x) && w.length - x.length >= 3);
    if (!suf) break;
    w = w.slice(0, -suf.length);
  }
  return w;
}
function stemAnswer(text) {
  return normAnswer(text).split(' ').filter(Boolean).map(stemWord).join(' ');
}
function answersMatch(a, b) {
  const sa = stemAnswer(a);
  return sa.length > 0 && sa === stemAnswer(b);
}

// Zoomen: stämmer en skriven gissning med något av de godkända namnen?
// Stora/små bokstäver, prickar, ändelser (giraffen, en giraff) och små stavfel spelar ingen roll.
function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...new Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
    {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // Två bokstäver i fel ordning räknas som ett fel (tigre → tiger).
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
    }
  return dp[a.length][b.length];
}
// others: andra djur. Är gissningen ett annat djur, eller mer lik ett annat djur, räknas den inte som
// ett stavfel. Annars skulle björn godkännas för hjort, eftersom det bara skiljer en bokstav i ordstammen.
function guessMatches(guess, names, others = []) {
  const words = (t) => normAnswer(t).replace(/^(en|ett|a|an|the) /, '');
  const g = words(guess);
  if (!g) return false;
  const gs = stemAnswer(g);
  const same = (n) => g === words(n) || gs === stemAnswer(words(n));
  if (names.some(same)) return true;
  if (others.some(same)) return false;
  const dist = (n) => Math.min(editDistance(g, words(n)), editDistance(gs, stemAnswer(words(n))));
  const close = names
    .filter((n) => {
      const len = words(n).length;
      return dist(n) <= (len <= 3 ? 0 : len <= 5 ? 1 : 2);
    })
    .map(dist);
  if (!close.length) return false;
  const best = Math.min(...close);
  return !others.some((n) => !names.includes(n) && dist(n) < best);
}

module.exports = {
  guessMatches,
  haversineKm,
  SKISS_FREE_KM,
  SKISS_PER_SECOND,
  skissScore,
  ordningScore,
  narmastPoints,
  swipeScore,
  rankGroups,
  placementPoints,
  finalPoints,
  normAnswer,
  stemAnswer,
  answersMatch,
  clamp,
};
