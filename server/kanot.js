// Kanotracet: varje lag har en kanot i en egen fåra. En paddlar på vänster sida och en på höger.
// Ett paddeltag ger fart framåt och vrider kanoten bort från den sidan, så man måste paddla i takt
// på raksträckorna och olika mycket i svängarna.
//
// x = sträcka framåt (0 till LENGTH), y = sidled (positivt är nedåt på TV:n),
// th = kurs i radianer (0 är rakt mot mål, positivt svänger nedåt).

const LENGTH = 100;
const HALF = 2.6; // halva fårans bredd
const REACH = 4.2; // hur långt från mitten fåran svänger som mest
const IMPULSE = 0.5; // fart per paddeltag
const TURN = 0.35; // vridning per paddeltag
const DRAG = 0.8; // vattnets broms per sekund
const TURN_DAMP = 3; // hur fort vridningen avtar
const MIN_GAP = 150; // ms mellan två paddeltag för samma spelare
const MAX_TH = 1.2;
const ROCK_R = 0.6;
const HULL = 0.45; // kanotens halva bredd mot stenarna
const STUCK = 900; // ms som kanoten står still efter en krock

// Banan: fårans mitt i punkter [x, y] med mjuka svängar emellan, och stenar { x, y } i vattnet.
// Den lottas en gång per race, så alla lag kör samma bana.
function makeCourse(rnd = Math.random) {
  const bends = [[0, 0], [8, 0]];
  let side = rnd() < 0.5 ? -1 : 1;
  for (let x = 24; x <= 88; x += 16) {
    bends.push([x + (rnd() - 0.5) * 4, side * REACH * (0.6 + 0.4 * rnd())]);
    side = -side;
  }
  bends.push([LENGTH, 0]);
  const course = { bends, rocks: [] };
  // En sten i tre av svängarna, en bit från mitten så att det alltid finns en väg förbi.
  const at = [2, 3, 4, 5, 6].sort(() => rnd() - 0.5).slice(0, 3).sort((a, b) => a - b);
  for (const i of at) {
    const x = (bends[i][0] + bends[i + 1][0]) / 2;
    if (x > LENGTH - 6) continue;
    course.rocks.push({ x, y: centre(course, x) + (rnd() < 0.5 ? -1 : 1) * (0.9 + 0.5 * rnd()) });
  }
  return course;
}

// Fårans mitt vid x.
function centre(course, x) {
  const b = course.bends;
  if (x <= b[0][0]) return b[0][1];
  for (let i = 1; i < b.length; i++) {
    if (x > b[i][0]) continue;
    const t = (x - b[i - 1][0]) / (b[i][0] - b[i - 1][0]);
    return b[i - 1][1] + (b[i][1] - b[i - 1][1]) * (0.5 - 0.5 * Math.cos(Math.PI * t));
  }
  return b[b.length - 1][1];
}
const slope = (course, x) => Math.atan((centre(course, x + 0.25) - centre(course, x - 0.25)) / 0.5);

const newBoat = () => ({ x: 0, y: 0, th: 0, v: 0, w: 0, nL: 0, nR: 0, bump: 0, stuck: 0, finishedAt: null });

// Paddlar man på vänster sida svänger kanoten åt höger (nedåt på TV:n), och tvärtom.
// Har man precis krockat ger taget ingen fart, kanoten måste först komma loss.
function stroke(boat, side) {
  if (side === 'L') boat.nL++;
  else boat.nR++;
  if (boat.stuck > 0) return;
  boat.v += IMPULSE;
  boat.w += side === 'L' ? TURN : -TURN;
}

function crash(boat, y, th) {
  boat.y = y;
  boat.th = th;
  boat.v = 0;
  boat.w = 0;
  boat.stuck = STUCK;
  boat.bump++;
}

// Hur mycket kanoten pekar fel jämfört med en punkt lite längre fram i fåran.
// Positivt betyder att den måste svänga uppåt på TV:n (vänster), alltså fler tag på höger sida.
function steerError(course, boat) {
  const ahead = 6;
  return boat.th - Math.atan2(centre(course, boat.x + ahead) - boat.y, ahead);
}

function step(course, boat, dtMs) {
  const s = Math.min(dtMs, 250) / 1000;
  boat.stuck = Math.max(0, boat.stuck - dtMs);
  boat.th = Math.max(-MAX_TH, Math.min(MAX_TH, boat.th + boat.w * s));
  boat.w -= boat.w * Math.min(1, TURN_DAMP * s);
  boat.v -= boat.v * Math.min(1, DRAG * s);
  boat.x += boat.v * Math.cos(boat.th) * s;
  boat.y += boat.v * Math.sin(boat.th) * s;
  // Stenar: kanoten stannar, knuffas åt sidan och måste ta ny fart.
  for (const k of course.rocks) {
    const dx = boat.x - k.x;
    const dy = boat.y - k.y;
    const min = ROCK_R + HULL;
    if (Math.hypot(dx, dy) >= min) continue;
    // Förbi på den sida där det finns mest vatten, om man inte redan är på väg runt på den andra.
    const up = Math.abs(dy) > 0.5 ? Math.sign(dy) : Math.sign(centre(course, k.x) - k.y) || 1;
    crash(boat, k.y + up * (min + 0.05), slope(course, boat.x));
  }
  // Strandkanten: kanoten går på grund och glider sedan ut en bit i fåran igen.
  const off = boat.y - centre(course, boat.x);
  if (Math.abs(off) > HALF) {
    const sg = Math.sign(off);
    crash(boat, centre(course, boat.x) + sg * (HALF - 0.6), slope(course, boat.x) - sg * 0.1);
  }
  boat.x = Math.max(0, boat.x);
}

module.exports = { LENGTH, HALF, REACH, ROCK_R, MIN_GAP, makeCourse, centre, steerError, newBoat, stroke, step };
