(function () {
  const { esc, clock, fmt, signed } = window.PP;
  const $ = (s) => document.querySelector(s);
  const app = $('#app');
  const meEl = $('#me');
  const timerEl = $('#timer');
  const socket = io();

  const EMOJIS = ['🦊', '🐼', '🐸', '🦄', '🐙', '🦁', '🐧', '🐝', '🦖', '🐢', '🦉', '🐳'];
  const params = new URLSearchParams(location.search);
  const urlCode = (params.get('rum') || '').toUpperCase();

  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem('pp-player') || 'null');
  } catch {
    saved = null;
  }
  let joined = false;
  let replaced = null; // någon fortsätter spela som mig på en annan mobil
  let state = null;
  let screenKey = null;
  let ui = {}; // tillstånd för den aktuella skärmen (karta, swipe och så vidare)

  // ---------- anslutning ----------
  socket.on('connect', () => {
    if (replaced) return;
    if (saved && saved.playerId && (!urlCode || urlCode === saved.code)) join(saved.code, saved.name, saved.emoji, saved.playerId, true);
    else if (!joined) showJoin();
  });
  socket.on('state', (s) => {
    state = s;
    window.PP.keepAwake();
    render();
  });

  // Någon tryckte på mitt namn på en annan mobil. Den här slutar styra, men det går att ta tillbaka.
  socket.on('taken-over', () => {
    replaced = saved;
    joined = false;
    screenKey = 'replaced';
    teardown();
    timerEl.classList.remove('on');
    app.innerHTML = `<div class="center"><h1 class="title-sm">Du spelar på en annan mobil nu</h1><p class="lead">Någon valde ${esc((replaced && replaced.name) || 'ditt namn')} på en annan mobil.</p></div>
      <button class="full" id="back">Fortsätt här i stället</button>`;
    $('#back').addEventListener('click', () => {
      const r = replaced;
      replaced = null;
      if (r) join(r.code, r.name, r.emoji, r.playerId, true, true);
      else showJoin();
    });
  });

  function join(code, name, emoji, playerId, silent, takeOver) {
    socket.emit('player:join', { code, name, emoji, playerId, takeOver }, (res) => {
      if (res.error) {
        if (silent) {
          localStorage.removeItem('pp-player');
          saved = null;
          return showJoin();
        }
        const e = $('#err');
        if (e) e.textContent = res.error;
        if (res.emojiTaken && ui.refreshTaken) ui.refreshTaken();
        return;
      }
      joined = true;
      saved = { code: res.code, playerId: res.playerId, name, emoji };
      localStorage.setItem('pp-player', JSON.stringify(saved));
      if (urlCode !== res.code) history.replaceState(null, '', `/spela?rum=${res.code}`);
    });
  }

  function showJoin() {
    screenKey = 'join';
    meEl.innerHTML = '<span class="hand title-sm">PartyParty</span>';
    timerEl.classList.remove('on');
    let emoji = (saved && saved.emoji) || EMOJIS[Math.floor(Math.random() * EMOJIS.length)];
    app.innerHTML = `
      <h1 class="title"><span class="mark">Gå med</span></h1>
      <div id="again" hidden></div>
      <div><label for="code">Rumskod</label><input id="code" class="code" type="text" maxlength="4" autocomplete="off" value="${esc(urlCode || (saved && saved.code) || '')}"></div>
      <div><label for="name">Ditt namn</label><input id="name" type="text" maxlength="16" autocomplete="nickname" value="${esc((saved && saved.name) || '')}"></div>
      <div><label>Välj figur</label><div class="emojis">${EMOJIS.map((e) => `<button type="button" data-e="${e}" class="${e === emoji ? 'on' : ''}">${e}</button>`).join('')}</div></div>
      <p class="err" id="err"></p>
      <button class="full" id="go">Gå med</button>`;
    const buttons = [...app.querySelectorAll('.emojis button')];
    const choose = (e) => {
      emoji = e;
      buttons.forEach((x) => x.classList.toggle('on', x.dataset.e === e));
    };
    buttons.forEach((b) => b.addEventListener('click', () => choose(b.dataset.e)));

    // Spelet är redan i gång, eller någon har tappat sin plats: tryck på sitt namn för att fortsätta med sina poäng.
    let sure = null; // spelare som är inne på en annan mobil, tryck en gång till för att ta över
    let last = {};
    const drawAgain = (res) => {
      last = res;
      const box = $('#again');
      if (!box) return;
      const list = (res.players || [])
        .filter((p) => res.started || !p.connected)
        .sort((a, b) => a.connected - b.connected);
      const html = list.length
        ? `<p class="lead"><b>${res.started ? 'Spelet är i gång.' : 'Har du redan gått med?'}</b> Tryck på ditt namn för att fortsätta${res.started ? ' med dina poäng' : ''}.</p>
          <div class="again-list">${list
            .map(
              (p) => `<button type="button" data-id="${esc(p.id)}" class="${p.connected ? 'in' : ''}"><span class="em">${esc(p.emoji)}</span><span class="nm">${esc(p.name)}</span><span class="info">${
                sure === p.id ? 'Tryck igen för att ta över' : p.connected ? 'är inne nu' : res.started ? `${fmt(p.points)} poäng` : 'fortsätt'
              }</span></button>`
            )
            .join('')}</div>
          ${res.full ? '' : `<p class="lead" style="margin-top:22px"><b>Ny i spelet?</b> ${res.started ? 'Du är med från nästa steg och börjar på 0 poäng.' : ''}</p>`}`
        : '';
      if (box.dataset.html === html) return;
      box.dataset.html = html;
      box.innerHTML = html;
      box.hidden = !html;
      box.querySelectorAll('button').forEach((b) =>
        b.addEventListener('click', () => {
          const p = list.find((x) => x.id === b.dataset.id);
          if (p.connected && sure !== p.id) {
            sure = p.id;
            return drawAgain(last);
          }
          join($('#code').value.trim().toUpperCase(), p.name, p.emoji, p.id, false, true);
        })
      );
    };

    // Figurer som någon annan redan valt går inte att välja.
    const refreshTaken = () => {
      const code = $('#code') && $('#code').value.trim().toUpperCase();
      if (!code || code.length !== 4) return;
      socket.emit('room:peek', { code }, (res) => {
        if (screenKey !== 'join' || !res) return;
        drawAgain(res);
        const taken = new Set(res.taken || []);
        buttons.forEach((b) => {
          b.disabled = taken.has(b.dataset.e);
          b.classList.toggle('taken', taken.has(b.dataset.e));
          b.setAttribute('aria-label', taken.has(b.dataset.e) ? `${b.dataset.e} är redan tagen` : `Välj ${b.dataset.e}`);
        });
        if (taken.has(emoji)) {
          const free = EMOJIS.find((e) => !taken.has(e));
          if (free) choose(free);
        }
      });
    };
    ui.refreshTaken = refreshTaken;
    $('#code').addEventListener('input', refreshTaken);
    refreshTaken();
    const peek = setInterval(() => (screenKey === 'join' ? refreshTaken() : clearInterval(peek)), 3000);
    $('#go').addEventListener('click', () => {
      const code = $('#code').value.trim().toUpperCase();
      const name = $('#name').value.trim();
      if (code.length !== 4) return ($('#err').textContent = 'Rumskoden har fyra bokstäver. Den står på TV:n.');
      if (!name) return ($('#err').textContent = 'Skriv ditt namn så att de andra vet vem du är.');
      join(code, name, emoji, null, false);
    });
    if (!urlCode) $('#code').focus();
  }

  // ---------- rendering ----------
  function render() {
    const s = state;
    if (!s || !s.me) return;
    const key = `${s.phase}:${s.roundIndex}${s.me.sitOut ? ':vilar' : ''}`;
    clock.set(s.remainingMs, key);
    timerEl.classList.toggle('on', s.remainingMs != null && !s.me.sitOut && !['lobby', 'podium', 'countdown', 'segment-intro', 'round-ready'].includes(s.phase));
    meEl.innerHTML = `<span class="em">${esc(s.me.emoji)}</span><span class="nm">${esc(s.me.name)}</span>${
      s.phase === 'lobby' ? '' : `<span class="pts">${fmt(s.me.points)}</span>`
    }`;
    if (key !== screenKey) {
      screenKey = key;
      teardown();
      build(s);
    } else {
      update(s);
    }
  }

  // Långa namn i ett enda ord (Bombdesarmeringen) kan inte radbrytas och får mindre text så att de ryms på mobilen.
  function segTitle(s) {
    const t = s.segment.title;
    const long = t.split(/\s+/).some((w) => w.length > 13);
    return `<h1 class="title${long ? ' title-long' : ''}"><span class="mark">${esc(t)}</span></h1>`;
  }

  function teardown() {
    if (ui.map) ui.map.remove();
    if (ui.sortable) ui.sortable.destroy();
    if (ui.raf) cancelAnimationFrame(ui.raf);
    if (ui.timeouts) ui.timeouts.forEach(clearTimeout);
    ui = { timeouts: [] };
  }

  function build(s) {
    if (s.me.sitOut) {
      return waitingScreen(
        '<span class="mark">Du är med!</span>',
        s.phase === 'podium' ? 'Spelet är precis slut. Du är med från början i nästa.' : 'Du kommer in när nästa steg börjar. Titta på TV:n så länge.'
      );
    }
    switch (s.phase) {
      case 'lobby':
        return buildLobby(s);
      case 'countdown':
        app.innerHTML = `<div class="center"><h1 class="title">Nu kör vi!</h1><p class="lead">Titta på TV:n.</p></div>`;
        return;
      case 'warmup':
      case 'warmup-reveal':
        return buildWarmup(s);
      case 'segment-intro':
        if (s.segment.type === 'labyrint' && s.round && s.round.mate) return labyrintIntro(s);
        if ((s.segment.type === 'kanot' || s.segment.type === 'bomb') && s.round && s.round.mate) return teamIntro(s);
        if (s.round && s.round.type === 'snurr') new Image().src = animalImg(s.round.img);
        return introScreen(s, '');
      case 'round-ready':
        app.innerHTML = `<div class="center"><p class="lead soft">${esc(s.segment.title)}</p><h1 class="title"><span class="mark">${s.segment.count > 1 ? `Omgång ${s.segment.index} av ${s.segment.count}` : 'Nu kör vi!'}</span></h1><p class="lead">Titta på TV:n.</p></div>`;
        return;
      case 'play':
        return buildPlay(s);
      case 'vote':
        return buildVote(s);
      case 'reveal':
        return buildReveal(s);
      case 'podium':
        return buildPodium(s);
      default:
        app.innerHTML = '';
    }
  }

  // Ny del: läs reglerna i lugn och ro. Delen börjar när alla har tryckt Redo.
  function introScreen(s, personal) {
    app.innerHTML = `<div class="intro-phone">
        <p class="lead soft" style="margin:0">Nästa del</p>
        ${segTitle(s)}
        ${personal}
        <ul class="rules">${s.segment.rules.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      </div>
      <div class="intro-foot">
        <button class="ready-btn" id="ready"></button>
        <p class="soft" id="readyinfo"></p>
        <button class="quiet" id="force" hidden>Starta utan dem som inte svarar</button>
      </div>`;
    $('#ready').addEventListener('click', () => {
      if (navigator.vibrate) navigator.vibrate(30);
      socket.emit('player:ready', { ready: !state.me.introReady });
    });
    $('#force').addEventListener('click', () => socket.emit('player:force-start'));
    updateIntro(s);
  }

  function updateIntro(s) {
    const b = $('#ready');
    if (!b) return;
    const ps = s.players.filter((p) => p.connected && !p.sitOut);
    const waiting = ps.filter((p) => p.status !== 'done');
    const me = !!s.me.introReady;
    b.classList.toggle('is-ready', me);
    b.textContent = me ? '✓ Redo!' : 'Jag är redo';
    $('#readyinfo').textContent = me
      ? `Väntar på ${waiting.length > 3 ? `${waiting.length} spelare` : waiting.map((p) => p.name).join(', ').replace(/, ([^,]*)$/, ' och $1')}.`
      : 'Tryck när du har läst klart. Det börjar när alla är redo.';
    $('#force').hidden = !(me && s.canForceStart && waiting.length);
  }

  function update(s) {
    if (s.me.sitOut) return;
    if (s.phase === 'segment-intro') return updateIntro(s);
    if (s.phase === 'lobby') return buildLobby(s);
    if (s.phase === 'play' && s.round && s.round.type === 'labyrint') return updateLabyrint(s);
    if (s.phase === 'play' && s.round && s.round.type === 'kanot') return updateKanot(s);
    if (s.phase === 'play' && s.round && s.round.type === 'bomb') return updateBomb(s);
    if (s.phase === 'play' && s.round && s.round.type === 'maskin') return updateMaskin(s);
    if (s.phase === 'reveal' || s.phase === 'warmup-reveal') {
      const b = $('#next');
      if (b && s.me.pressedNext) {
        b.disabled = true;
        b.textContent = 'Väntar på de andra…';
      }
    }
  }

  function waitingScreen(title, text) {
    app.innerHTML = `<div class="center"><h1 class="title-sm">${title}</h1><p class="lead">${text}</p></div>`;
  }

  // ---------- lobby ----------
  function buildLobby(s) {
    const others = s.players.filter((p) => p.id !== s.me.id);
    app.innerHTML = `
      <div class="center">
        <p class="lead">Du är med i rum <b class="hand" style="font-size:30px">${esc(s.code)}</b></p>
      </div>
      <button class="ready-btn ${s.me.ready ? 'is-ready' : ''}" id="ready">${s.me.ready ? '✓ Redo! (tryck för att ångra)' : 'Jag är redo'}</button>
      <p class="soft" style="text-align:center">Spelet startar när alla har tryckt Redo. Minst två spelare.</p>
      <div class="others">${others
        .map((p) => `<span class="chip sheet ${p.status === 'ready' ? 'done' : ''}">${esc(p.emoji)} ${esc(p.name)}</span>`)
        .join('')}</div>
      <button class="quiet" id="leave" style="margin-top:auto">Byt namn eller rum</button>`;
    $('#ready').addEventListener('click', () => socket.emit('player:ready', { ready: !s.me.ready }));
    $('#leave').addEventListener('click', () => {
      localStorage.removeItem('pp-player');
      location.href = '/spela';
    });
  }

  // ---------- uppvärmning ----------
  function buildWarmup(s) {
    const w = s.warmup;
    const reveal = s.phase === 'warmup-reveal';
    app.innerHTML = `
      <p class="soft">Uppvärmning, inga poäng</p>
      <p class="lead"><b>${esc(w.q)}</b></p>
      <div class="opts-phone">${w.options
        .map((o, i) => {
          let c = '';
          if (reveal) c = i === w.correct ? 'right' : 'wrong';
          else if (w.myChoice === i) c = 'picked';
          return `<button data-i="${i}" class="${c}" ${reveal || w.myChoice != null ? 'disabled' : ''}>${'ABCD'[i]}. ${esc(o)}</button>`;
        })
        .join('')}</div>
      ${
        reveal
          ? `<p class="lead">${w.myChoice === w.correct ? '<b class="ok">Rätt!</b>' : 'Inte riktigt, men nu vet du hur det funkar.'}</p><button class="full" id="next">Nästa</button>`
          : w.myChoice != null
            ? '<p class="lead">Svar skickat. Så här svarar du hela kvällen.</p>'
            : ''
      }`;
    app.querySelectorAll('.opts-phone button').forEach((b) =>
      b.addEventListener('click', () => {
        socket.emit('player:answer', { choice: Number(b.dataset.i) });
        b.classList.add('picked');
        app.querySelectorAll('.opts-phone button').forEach((x) => (x.disabled = true));
      })
    );
    const n = $('#next');
    if (n) n.addEventListener('click', () => pressNext(n));
    if (s.me.pressedNext) update(s);
  }

  function pressNext(btn) {
    socket.emit('player:next');
    btn.disabled = true;
    btn.textContent = 'Väntar på de andra…';
  }

  // ---------- spel ----------
  function buildPlay(s) {
    const r = s.round;
    if (!r) return;
    const a = s.myAnswer;
    if (a && a.locked && r.type !== 'swipe') return lockedScreen(r, a);
    if (r.type === 'skiss') return playSkiss(s);
    if (r.type === 'ordning') return playOrdning(s);
    if (r.type === 'narmast') return playNarmast(s);
    if (r.type === 'swipe') return playSwipe(s);
    if (r.type === 'final') return playFinal(s);
    if (r.type === 'king') return playKing(s);
    if (r.type === 'pussel') return playPussel(s);
    if (r.type === 'snurr') return playSnurr(s);
    if (r.type === 'labyrint') return playLabyrint(s);
    if (r.type === 'kanot') return playKanot(s);
    if (r.type === 'zoom') return playZoom(s);
    if (r.type === 'emoji') return playChoice(s);
    if (r.type === 'bomb') return playBomb(s);
    if (r.type === 'maskin') return playMaskin(s);
  }

  // Zoomen: skriv vilket djur det är. Tre gissningar, svaret rättas direkt.
  function playZoom(s) {
    const r = s.round;
    const a = s.myAnswer || { guesses: [] };
    let left = r.guessesMax - a.guesses.length;
    app.innerHTML = `
      <p class="lead" style="margin:0"><b>Vilket djur är det?</b> Titta på TV:n.</p>
      <p class="soft" style="margin:0" id="zl">${left > 1 ? `${left} gissningar kvar.` : 'En gissning, så var säker!'} Tidigt rätt svar slår sent.</p>
      <input id="zg" type="text" maxlength="30" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" placeholder="Skriv ett djur">
      <p class="err" id="zf">${a.guesses.length ? `Inte ${esc(a.guesses[a.guesses.length - 1])}.` : ''}</p>
      <div class="guesses" id="zp">${a.guesses.map((g) => `<s>${esc(g)}</s>`).join(' ')}</div>
      <button class="full" id="zs" style="margin-top:auto" disabled>Gissa</button>`;
    const input = $('#zg');
    const send = $('#zs');
    input.addEventListener('input', () => (send.disabled = !input.value.trim()));
    const submit = () => {
      const text = input.value.trim();
      if (!text) return;
      send.disabled = true;
      socket.emit('player:guess', { text }, (res) => {
        if (!res) return;
        if (res.right) {
          if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
          return waitingScreen('<span class="mark">Rätt!</span>', `Det var <b>${esc(text)}</b>. Väntar på de andra.`);
        }
        if (navigator.vibrate) navigator.vibrate(150);
        if (res.left <= 0) return waitingScreen('Fel', `Det var inte ${esc(text)}. Svaret visas snart på TV:n.`);
        left = res.left;
        $('#zf').textContent = `Inte ${text}. Försök igen!`;
        $('#zl').textContent = `${left} ${left === 1 ? 'gissning' : 'gissningar'} kvar.`;
        $('#zp').insertAdjacentHTML('beforeend', ` <s>${esc(text)}</s>`);
        input.value = '';
        input.focus();
      });
    };
    send.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    input.focus();
  }

  // Emojigåtan: fyra alternativ, svaret låses direkt.
  function playChoice(s) {
    const r = s.round;
    const q = `${esc(r.category)}: vad är det?`;
    app.innerHTML = `
      <p class="lead" style="margin:0"><b>${q}</b></p>
      <p class="soft" style="margin:0">Titta på TV:n. Tidigt rätt svar slår sent, men fel svar ger sista plats.</p>
      <div class="opts-phone">${r.options.map((o, i) => `<button data-i="${i}">${'ABCD'[i]}. ${esc(o)}</button>`).join('')}</div>`;
    app.querySelectorAll('.opts-phone button').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.i);
        socket.emit('player:answer', { choice: i });
        waitingScreen('Låst!', `Du svarade <b>${esc(r.options[i])}</b>. Väntar på de andra.`);
      })
    );
  }

  function teamIntro(s) {
    const r = s.round;
    const text =
      r.type === 'kanot'
        ? `Du paddlar på <b>${r.mySide === 'L' ? 'vänster' : 'höger'}</b> sida och ${esc(r.mate.name)} på ${r.mySide === 'L' ? 'höger' : 'vänster'}. När du paddlar svänger kanoten åt <b>${r.mySide === 'L' ? 'höger' : 'vänster'}</b>.`
        : `Du och ${esc(r.mate.name)} turas om att klippa och läsa manualen.`;
    introScreen(s, `${teamHead(r)}<p class="lead">${text}</p>`);
  }

  // ---------- Kanotracet ----------
  function kanotKey(r) {
    const b = r.boats && r.boats[r.myTeam];
    return `${(r.mySides || []).join('')}|${b && b.finished ? 1 : 0}`;
  }

  // Tips utifrån hur fåran svänger en bit fram. err > 0 betyder att kanoten måste svänga åt vänster.
  function kanotHint(r) {
    const b = r.boats[r.myTeam];
    const sides = r.mySides || [r.mySide];
    if (b.stuck) return 'Krock! <b>Kanoten sitter fast en liten stund.</b>';
    if (Math.abs(b.err) < 0.15) return 'Bra kurs! Håll takten.';
    const left = b.err > 0;
    const turn = `Ni ska svänga åt ${left ? 'vänster' : 'höger'}.`;
    if (sides.length > 1) return `${turn} <b>Paddla mer på ${left ? 'höger' : 'vänster'} sida.</b>`;
    return `${turn} <b>${(sides[0] === 'R') === left ? 'Paddla mer!' : 'Vänta lite.'}</b>`;
  }

  function updateKanot(s) {
    const r = s.round;
    if (r.myTeam == null || !r.boats) return;
    if (kanotKey(r) !== ui.kanotKey) {
      teardown();
      return playKanot(s);
    }
    const b = r.boats[r.myTeam];
    const d = $('#kdist');
    if (d) d.textContent = `${Math.round(b.x)} av ${r.length} m`;
    const h = $('#khint');
    if (h) {
      const html = kanotHint(r);
      if (h.dataset.html !== html) {
        h.innerHTML = html;
        h.dataset.html = html;
      }
    }
  }

  function playKanot(s) {
    const r = s.round;
    if (r.myTeam == null || !r.boats) return waitingScreen('Kanotracet', 'Titta på TV:n.');
    const b = r.boats[r.myTeam];
    ui.kanotKey = kanotKey(r);
    if (b.finished) {
      if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
      return waitingScreen('<span class="mark">I mål! 🏁</span>', `Ni paddlade i mål på ${(b.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} sekunder. Väntar på de andra lagen.`);
    }
    const sides = r.mySides || [r.mySide];
    const both = sides.length > 1;
    app.innerHTML = `
      ${teamHead(r)}
      <p class="lead" style="margin:0">${both ? 'Din lagkamrat har lämnat, så du paddlar på <b>båda</b> sidorna.' : `Du paddlar på <b>${sides[0] === 'L' ? 'vänster' : 'höger'}</b> sida. Tryck för varje tag.`}</p>
      <p class="khint" id="khint">${kanotHint(r)}</p>
      <div class="pad ${both ? 'pad-x' : ''}">${sides
        .map((sd) => `<button class="lab-btn paddle" data-side="${sd}"><span class="sym">${sd === 'L' ? '⟵' : '⟶'}</span><span class="lbl">Paddla ${sd === 'L' ? 'vänster' : 'höger'}</span></button>`)
        .join('')}</div>
      <p class="count" id="kdist">${Math.round(b.x)} av ${r.length} m</p>`;
    app.querySelectorAll('.paddle').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        socket.emit('player:paddle', { side: btn.dataset.side });
        if (navigator.vibrate) navigator.vibrate(20);
        btn.classList.remove('stroke');
        void btn.offsetWidth;
        btn.classList.add('stroke');
      });
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  // ---------- Bombdesarmeringen ----------
  const WIRE_COLORS = { röd: '#ff4d5e', blå: '#4d8bff', gul: '#ffd24d', vit: '#f4f1ff', svart: '#0d0b18' };
  const ORD = ['första', 'andra', 'tredje', 'fjärde', 'femte', 'sjätte'];

  function bombKey(r) {
    return `${r.role}|${r.idx}|${r.flash ? r.flash.kind : ''}`;
  }

  function updateBomb(s) {
    const r = s.round;
    if (r.myTeam == null) return;
    if (bombKey(r) !== ui.bombKey) {
      const keepManual = ui.manualOpen;
      teardown();
      ui.manualOpen = keepManual;
      return playBomb(s);
    }
  }

  function manualHtml(manual) {
    return `<div class="manual">${manual
      .map((sec) => `<details ${sec.wires === 3 ? '' : ''} open><summary>${sec.wires} trådar</summary><ol>${sec.rules.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></details>`)
      .join('')}</div>`;
  }

  function playBomb(s) {
    const r = s.round;
    if (r.myTeam == null || !r.role) return waitingScreen('Bombdesarmeringen', 'Titta på TV:n.');
    ui.bombKey = bombKey(r);
    if (r.flash) {
      const ok = r.flash.kind === 'ok';
      if (navigator.vibrate) navigator.vibrate(ok ? [60, 40, 120] : [300, 80, 300]);
      app.innerHTML = `<div class="center bomb-res ${ok ? 'ok' : 'boom'}">
        <div class="big-ico">${ok ? '✅' : '💥'}</div>
        <h1 class="title">${ok ? 'Desarmerad!' : 'PANG!'}</h1>
        <p class="lead">${ok ? 'Snyggt jobbat.' : `Rätt var den ${ORD[r.flash.right]} tråden.`}</p>
        <p class="soft">${r.role === 'solo' ? 'Nästa bomb kommer…' : 'Nu byter ni. Nästa bomb kommer…'}</p></div>`;
      return;
    }
    const head = `${teamHead(r)}<p class="bomb-n">Bomb ${r.n}</p>`;
    if (r.role === 'expert') {
      app.innerHTML = `${head}
        <p class="lead" style="margin:0"><b>Du har manualen.</b> ${esc(r.mate.emoji)} ${esc(r.mate.name)} ser bomben. Fråga hur många trådar och vilka färger, och säg vilken som ska klippas.</p>
        ${manualHtml(r.manual)}`;
      return;
    }
    const b = r.bomb;
    app.innerHTML = `${head}
      <p class="lead" style="margin:0">${
        r.role === 'solo' ? 'Du gör båda delarna själv. Läs manualen och klipp rätt tråd.' : `<b>Du ser bomben.</b> Beskriv den för ${esc(r.mate.emoji)} ${esc(r.mate.name)} som har manualen.`
      }</p>
      <div class="bomb-box">
        <div class="serial">Serienummer <b>${esc(b.serial)}</b></div>
        <div class="wires">${b.wires
          .map(
            (c, i) => `<button class="wire" data-i="${i}" style="--wc:${WIRE_COLORS[c]}" aria-label="Klipp den ${ORD[i]} tråden (${c})">
              <span class="no">${i + 1}</span><span class="cable"></span><span class="cn">${c}</span></button>`
          )
          .join('')}</div>
        <p class="soft" style="margin:0;text-align:center">Tryck på en tråd för att klippa. Det går inte att ångra!</p>
      </div>
      ${r.role === 'solo' ? `<button class="quiet" id="man">${ui.manualOpen ? 'Dölj manualen' : 'Visa manualen'}</button>${ui.manualOpen ? manualHtml(r.manual) : ''}` : ''}`;
    app.querySelectorAll('.wire').forEach((w) =>
      w.addEventListener('click', () => {
        app.querySelectorAll('.wire').forEach((x) => (x.disabled = true));
        w.classList.add('cut');
        socket.emit('player:cut', { bomb: r.idx, wire: Number(w.dataset.i) });
      })
    );
    const m = $('#man');
    if (m)
      m.addEventListener('click', () => {
        ui.manualOpen = !ui.manualOpen;
        const keep = ui.manualOpen;
        teardown();
        ui.manualOpen = keep;
        playBomb(s);
      });
  }

  // ---------- Labyrinten ----------
  const AXIS_TEXT = {
    x: 'Du styr <b>vänster och höger</b>.',
    y: 'Du styr <b>upp och ner</b>.',
    xy: 'Din lagkamrat har lämnat, så du styr <b>åt alla håll</b>.',
  };

  function teamHead(r) {
    const t = r.teams[r.myTeam];
    return `<div class="lab-head" style="--team:${esc(t.color)}"><span class="dot"></span><span><b>Lag ${esc(t.name)}</b> med ${esc(r.mate.emoji)} ${esc(r.mate.name)}</span></div>`;
  }

  function labyrintIntro(s) {
    const r = s.round;
    introScreen(
      s,
      `${teamHead(r)}<p class="lead">${AXIS_TEXT[r.myAxis]} ${esc(r.mate.name)} styr ${r.myAxis === 'x' ? 'upp och ner' : 'vänster och höger'}. Prata med varandra!</p>`
    );
  }

  function labKey(r) {
    const ball = r.balls && r.balls[r.myTeam];
    return `${(r.myAxes || []).join('')}|${ball && ball.finished ? 1 : 0}`;
  }

  function updateLabyrint(s) {
    const r = s.round;
    if (labKey(r) !== ui.labKey) {
      teardown();
      return playLabyrint(s);
    }
    const ball = r.balls && r.balls[r.myTeam];
    const el = $('#lableft');
    if (el && ball) el.textContent = `${ball.left} steg kvar till målet`;
  }

  function playLabyrint(s) {
    const r = s.round;
    if (r.myTeam == null) return waitingScreen('Labyrinten', 'Titta på TV:n.');
    const ball = r.balls[r.myTeam];
    ui.labKey = labKey(r);
    if (ball.finished) {
      if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
      return waitingScreen('<span class="mark">I mål! 🏁</span>', `Ni klarade det på ${(ball.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} sekunder. Väntar på de andra lagen.`);
    }
    const axes = r.myAxes || [r.myAxis];
    const both = axes.length > 1;
    const btn = (axis, dir, sym, label, cls = '') =>
      `<button class="lab-btn ${cls}" data-axis="${axis}" data-dir="${dir}"><span class="sym">${sym}</span><span class="lbl">${label}</span></button>`;
    let pad;
    if (both) {
      pad = `<div class="pad pad-all">
        ${btn('y', -1, '▲', 'Upp', 'u')}${btn('x', -1, '◀', 'Vänster', 'l')}${btn('x', 1, '▶', 'Höger', 'r')}${btn('y', 1, '▼', 'Ner', 'd')}
      </div>`;
    } else if (axes[0] === 'x') {
      pad = `<div class="pad pad-x">${btn('x', -1, '◀', 'Vänster')}${btn('x', 1, '▶', 'Höger')}</div>`;
    } else {
      pad = `<div class="pad pad-y">${btn('y', -1, '▲', 'Upp')}${btn('y', 1, '▼', 'Ner')}</div>`;
    }
    app.innerHTML = `
      ${teamHead(r)}
      <p class="lead" style="margin:0">${both ? AXIS_TEXT.xy : AXIS_TEXT[axes[0]]} Håll in knappen. Titta på TV:n.</p>
      ${pad}
      <p class="count" id="lableft">${ball.left} steg kvar till målet</p>`;

    // Håll in för att rulla, släpp för att stanna. Bara en riktning per axel åt gången.
    const active = { x: 0, y: 0 };
    const send = (axis, dir) => {
      active[axis] = dir;
      socket.emit('player:steer', { axis, dir });
    };
    app.querySelectorAll('.lab-btn').forEach((b) => {
      const axis = b.dataset.axis;
      const dir = Number(b.dataset.dir);
      const press = (e) => {
        e.preventDefault();
        if (e.pointerId != null && b.setPointerCapture) b.setPointerCapture(e.pointerId);
        b.classList.add('on');
        if (navigator.vibrate) navigator.vibrate(15);
        send(axis, dir);
      };
      const release = () => {
        if (!b.classList.contains('on')) return;
        b.classList.remove('on');
        if (active[axis] === dir) send(axis, 0);
      };
      b.addEventListener('pointerdown', press);
      b.addEventListener('pointerup', release);
      b.addEventListener('pointercancel', release);
      b.addEventListener('lostpointercapture', release);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    // Om mobilen låses eller man byter app ska bollen inte fortsätta rulla.
    const stopAll = () => app.querySelectorAll('.lab-btn.on').forEach((b) => b.dispatchEvent(new Event('pointercancel')));
    document.addEventListener('visibilitychange', stopAll, { once: true });
  }

  // Pusslet: 3 × 3 brickor, en tom. Tryck eller dra en bricka bredvid den tomma rutan.
  function playPussel(s) {
    const r = s.round;
    const mine = r.mine;
    if (!mine) return waitingScreen('Pusslet', 'Titta på TV:n.');
    if (mine.solved) return pusselDone(r, mine);
    let board = [...mine.board];
    let moves = mine.moves;
    app.innerHTML = `
      <div class="pz-head">
        <div class="pz-thumb"><svg viewBox="0 0 300 300">${r.svg}</svg></div>
        <div><p class="lead" style="margin:0"><b>Lägg ihop bilden</b></p><p class="soft" style="margin:4px 0 0">Tryck på en bricka bredvid den tomma rutan.</p></div>
      </div>
      <div class="pz" id="pz">${[0, 1, 2, 3, 4, 5, 6, 7]
        .map(
          (t) => `<div class="pz-tile" data-t="${t}"><svg viewBox="${(t % 3) * 100} ${Math.floor(t / 3) * 100} 100 100" preserveAspectRatio="none">${r.svg}</svg></div>`
        )
        .join('')}</div>
      <p class="count" id="mv">0 drag</p>`;
    const tiles = [...app.querySelectorAll('.pz-tile')];
    const place = () => {
      tiles.forEach((el) => {
        const pos = board.indexOf(Number(el.dataset.t));
        el.style.transform = `translate(${(pos % 3) * 100}%, ${Math.floor(pos / 3) * 100}%)`;
        el.classList.toggle('home', pos === Number(el.dataset.t));
      });
      $('#mv').textContent = `${moves} drag`;
    };
    const adjacent = (a, b) => (Math.abs(a - b) === 3) || (Math.abs(a - b) === 1 && Math.floor(a / 3) === Math.floor(b / 3));
    const tryMove = (t) => {
      const pos = board.indexOf(t);
      const blank = board.indexOf(8);
      if (!adjacent(pos, blank)) return;
      [board[pos], board[blank]] = [board[blank], board[pos]];
      moves++;
      place();
      socket.emit('player:puzzle', { tile: t }, (res) => {
        if (!res) return;
        if (!res.ok && res.board) {
          board = [...res.board];
          place();
        }
        if (res.solved) {
          if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
          ui.timeouts.push(setTimeout(() => pusselDone(r, { moves, ms: null, solved: true }), 450));
        }
      });
    };
    // Både tryck och dragning flyttar brickan, så länge den ligger bredvid den tomma rutan.
    tiles.forEach((el) => {
      el.addEventListener('pointerdown', (e) => el.setPointerCapture(e.pointerId));
      el.addEventListener('pointerup', () => tryMove(Number(el.dataset.t)));
    });
    place();
  }

  function pusselDone(r, mine) {
    app.innerHTML = `
      <div class="center">
        <h1 class="title-sm"><span class="mark">Löst!</span></h1>
        <div class="pz-full"><svg viewBox="0 0 300 300">${r.svg}</svg></div>
        <p class="lead">${mine.ms != null ? `${(mine.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} sekunder, ` : ''}${mine.moves} drag. Väntar på de andra.</p>
      </div>`;
  }

  // Snurrpusslet: alla brickor ligger rätt men är snurrade. Tryck för att vrida ett kvarts varv.
  const animalImg = (img) => `/animals/${encodeURIComponent(img)}-0.webp`;
  function playSnurr(s) {
    const r = s.round;
    const mine = r.mine;
    if (!mine) return waitingScreen('Snurrpusslet', 'Titta på TV:n.');
    if (mine.solved) return snurrDone(r, mine);
    const src = animalImg(r.img);
    const n = r.size;
    let turns = [...mine.rot]; // antal kvarts varv, räknas bara uppåt så att brickan alltid vrids medurs
    let moves = mine.moves;
    let done = false;
    app.innerHTML = `
      <div class="pz-head">
        <div class="pz-thumb"><img src="${src}" alt=""></div>
        <div><p class="lead" style="margin:0"><b>Vrid brickorna rätt</b></p><p class="soft" style="margin:4px 0 0">Tryck på en bricka så snurrar den ett kvarts varv.</p></div>
      </div>
      <div class="sn" id="sn" style="--n:${n}">${turns
        .map((_, i) => `<div class="sn-tile" data-i="${i}" style="background-image:url('${src}');background-position:${((i % n) * 100) / (n - 1)}% ${(Math.floor(i / n) * 100) / (n - 1)}%"></div>`)
        .join('')}</div>
      <p class="count" id="mv"></p>`;
    const tiles = [...app.querySelectorAll('.sn-tile')];
    const place = () => {
      tiles.forEach((el, i) => (el.style.transform = `rotate(${turns[i] * 90}deg)`));
      $('#mv').textContent = `${moves} tryck`;
    };
    place();
    const free = new Set(r.tiles);
    tiles.forEach((el, i) => {
      if (!free.has(i)) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (done) return;
        turns[i]++;
        moves++;
        place();
        done = r.tiles.every((x) => turns[x] % 4 === 0);
        socket.emit('player:spin', { i }, (res) => {
          if (!res) return;
          if (!res.ok && res.rot && !res.solved) {
            turns = [...res.rot];
            done = false;
            place();
          }
          if (res.solved) {
            if (navigator.vibrate) navigator.vibrate([60, 40, 120]);
            $('#sn').classList.add('solved');
            ui.timeouts.push(setTimeout(() => snurrDone(r, { moves, ms: null }), 700));
          }
        });
      });
    });
  }

  function snurrDone(r, mine) {
    app.innerHTML = `
      <div class="center">
        <h1 class="title-sm"><span class="mark">Löst!</span></h1>
        <div class="pz-full"><img src="${animalImg(r.img)}" alt="${esc(r.name)}"></div>
        <p class="lead">${mine.ms != null ? `${(mine.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} sekunder, ` : ''}${mine.moves} tryck. Väntar på de andra.</p>
      </div>`;
  }

  // Maskinrummet: ordern överst gäller oftast någon annans panel. Ens egen panel ligger under.
  function playMaskin(s) {
    if (!s.round.panel) return waitingScreen('Maskinrummet', 'Titta på TV:n.');
    app.innerHTML = `
      <div class="mx-order" id="mxo"><p class="mx-k">Ropa ut!</p><p class="mx-t" id="mxt"></p><div class="mx-bar"><i id="mxb"></i></div></div>
      <div class="mx-panel" id="mxp"></div>
      <p class="mx-foot"><span id="mxs"></span><span id="mxl"></span></p>
      <div class="mx-over" id="mxe" hidden></div>`;
    const panel = $('#mxp');
    const lock = (ms) => {
      if (!(ms > 0)) return;
      ui.lockUntil = performance.now() + ms;
      panel.classList.remove('locked');
      void panel.offsetWidth;
      panel.classList.add('locked');
      $('#mxl').textContent = 'Fel! Det har ingen ropat.';
      clearTimeout(ui.lockT);
      ui.lockT = setTimeout(() => {
        panel.classList.remove('locked');
        const l = $('#mxl');
        if (l) l.textContent = '';
      }, ms);
      ui.timeouts.push(ui.lockT);
    };
    ui.lock = lock;
    panel.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button[data-id]');
      if (!b) return;
      e.preventDefault();
      if (ui.lockUntil && performance.now() < ui.lockUntil) return;
      b.classList.add('down');
      setTimeout(() => b.classList.remove('down'), 140);
      const box = b.closest('.mx-c');
      socket.emit('player:machine', { id: b.dataset.id, value: b.dataset.v ? Number(b.dataset.v) : undefined }, (res) => {
        if (!res) return;
        if (res.ok) {
          if (navigator.vibrate) navigator.vibrate(40);
          box.classList.remove('hit');
          void box.offsetWidth;
          box.classList.add('hit');
        } else {
          if (navigator.vibrate) navigator.vibrate([90, 40, 90]);
          lock(res.lockMs);
        }
      });
    });
    panel.addEventListener('contextmenu', (e) => e.preventDefault());
    $('#mxe').addEventListener('pointerdown', (e) => {
      if (!e.target.closest('#mxred')) return;
      e.preventDefault();
      if (navigator.vibrate) navigator.vibrate(60);
      socket.emit('player:machine', { alarm: true });
    });
    lock(s.round.lockMs);
    updateMaskin(s);
  }

  function updateMaskin(s) {
    const r = s.round;
    if (!r.panel || !$('#mxp')) return playMaskin(s);
    // Panelen byggs bara om när den har bytts, annars ändras lägena på plats så att inga tryck tappas.
    const key = r.panel.map((c) => c.id).join();
    if (ui.panelKey !== key) {
      ui.panelKey = key;
      $('#mxp').innerHTML = r.panel
        .map((c) => {
          if (c.kind === 'button') return `<div class="mx-c"><button data-id="${c.id}" class="mx-btn"><small>${esc(c.verb)}</small>${esc(c.name)}</button></div>`;
          if (c.kind === 'switch') return `<div class="mx-c"><button data-id="${c.id}" class="mx-sw"><span>${esc(c.name)}</span><i></i><b></b></button></div>`;
          return `<div class="mx-c wide"><span class="mx-n">${esc(c.name)}</span><div class="mx-dial">${Array.from({ length: r.dialMax }, (_, i) => `<button data-id="${c.id}" data-v="${i + 1}">${i + 1}</button>`).join('')}</div></div>`;
        })
        .join('');
    }
    for (const c of r.panel) {
      if (c.kind === 'switch') {
        const b = app.querySelector(`.mx-sw[data-id="${c.id}"]`);
        b.classList.toggle('on', c.value);
        b.querySelector('b').textContent = c.value ? 'PÅ' : 'AV';
      }
      if (c.kind === 'dial') app.querySelectorAll(`.mx-dial [data-id="${c.id}"]`).forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === c.value));
    }
    $('#mxs').textContent = `${r.score} poäng`;
    const o = r.order;
    const orderKey = `${o ? o.n : 0}|${r.event ? 1 : 0}`;
    if (ui.orderKey !== orderKey) {
      const isNew = ui.orderN !== (o && o.n);
      ui.orderKey = orderKey;
      ui.orderN = o && o.n;
      $('#mxt').textContent = o ? o.text : 'Vänta på nästa order…';
      const bar = $('#mxb');
      bar.style.transition = 'none';
      bar.style.width = o ? `${(o.msLeft / o.ms) * 100}%` : '0';
      if (o && !r.event) {
        void bar.offsetWidth;
        bar.style.transition = `width ${o.msLeft}ms linear`;
        bar.style.width = '0';
      }
      if (isNew && o && o.prev) {
        const box = $('#mxo');
        box.classList.remove('done', 'missed');
        void box.offsetWidth;
        box.classList.add(o.prev);
      }
    }
    const e = r.event;
    const over = $('#mxe');
    const html = !e
      ? ''
      : e.kind === 'alarm'
        ? e.mine
          ? `<p class="big-ico">🚨</p><h1 class="title-sm">Bra!</h1><p class="lead">${e.pressed} av ${e.of} har tryckt.${e.pressed < e.of ? ' Skrik på de andra!' : ''}</p>`
          : '<h1 class="title-sm">LARM!</h1><button id="mxred">TRYCK!</button><p class="lead">Alla måste trycka</p>'
        : e.kind === 'swap'
          ? '<p class="big-ico">🔄</p><h1 class="title-sm">Panelerna byter plats!</h1><p class="lead">Du får någon annans knappar.</p>'
          : '<p class="big-ico">💥</p><h1 class="title-sm">PANG!</h1><p class="lead">Maskinen kokade över och startar om. Ni får nya paneler.</p>';
    if (over.dataset.html !== html) {
      if (html && !over.dataset.html && navigator.vibrate) navigator.vibrate([120, 60, 120]);
      over.dataset.html = html;
      over.innerHTML = html;
      over.hidden = !html;
      over.className = `mx-over ${e ? e.kind : ''}`;
    }
  }

  function playKing(s) {
    const r = s.round;
    app.innerHTML = `
      ${
        r.isKing
          ? `<h1 class="title-sm"><span class="mark">👑 Du är kingen!</span></h1>
             <p class="lead" style="margin:0">Skriv det du tror att någon annan också skriver. Du får <b class="ok">+100</b> för varje spelare som skriver samma.</p>`
          : `<p class="lead" style="margin:0">Kingen är <b>👑 ${esc(r.kingEmoji)} ${esc(r.kingName)}</b></p>
             <p class="soft" style="margin:0">Skriv något som passar, men inte samma som kingen. Samma ger <b class="bad">−100</b>, annat ger <b class="ok">+100</b>. Passar det inte blir det <b class="bad">−100</b>.</p>`
      }
      <p class="king-prompt">${esc(r.prompt)}</p>
      <input id="kt" type="text" maxlength="40" autocomplete="off" autocapitalize="sentences" enterkeyhint="send" placeholder="Skriv ditt svar">
      <button class="full" id="send" style="margin-top:auto" disabled>Skicka</button>`;
    const input = $('#kt');
    const send = $('#send');
    input.addEventListener('input', () => (send.disabled = !input.value.trim()));
    const submit = () => {
      const text = input.value.trim();
      if (!text) return;
      socket.emit('player:answer', { text });
      waitingScreen('Skickat!', `Ditt svar: <b>${esc(text)}</b>. Väntar på de andra.`);
    };
    send.addEventListener('click', submit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
    });
    input.focus();
  }

  // Kingen: för varje svar väljer man Annat, Samma (som kingens) eller Passar inte (uppmaningen).
  function buildVote(s) {
    const r = s.round;
    if (r.myVote) return waitingScreen('Röstat!', 'Väntar på de andra.');
    const choice = new Map();
    const CH = [
      ['other', 'Annat'],
      ['same', 'Samma'],
      ['bad', 'Passar inte'],
    ];
    app.innerHTML = `
      <p class="soft" style="margin:0">${esc(r.prompt)}</p>
      <p class="soft" style="margin:0">👑 ${esc(r.kingName)} skrev</p>
      <h1 class="title"><span class="mark">${esc(r.kingText)}</span></h1>
      <p class="lead" style="margin:0"><b>Samma</b> om det betyder samma sak som kingens svar. <b>Passar inte</b> om det inte hör till uppmaningen.</p>
      <div class="votes">${r.candidates
        .map((c) =>
          c.id === s.me.id
            ? `<div class="vote3 mine"><span class="txt">${esc(c.text)}</span><span class="soft">Ditt svar</span></div>`
            : `<div class="vote3" data-id="${esc(c.id)}"><span class="txt">${esc(c.text)}</span><div class="seg">${CH.map(
                ([k, label]) => `<button data-k="${k}" class="${k === 'other' ? 'on' : ''} k-${k}">${label}</button>`
              ).join('')}</div></div>`
        )
        .join('')}</div>
      <button class="full" id="done" style="margin-top:auto">Klar</button>`;
    app.querySelectorAll('.vote3[data-id]').forEach((row) =>
      row.querySelectorAll('button').forEach((b) =>
        b.addEventListener('click', () => {
          choice.set(row.dataset.id, b.dataset.k);
          row.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        })
      )
    );
    $('#done').addEventListener('click', () => {
      const pick = (k) => [...choice].filter(([, v]) => v === k).map(([id]) => id);
      socket.emit('player:vote', { yes: pick('same'), bad: pick('bad') });
      waitingScreen('Röstat!', 'Väntar på de andra.');
    });
  }

  function lockedScreen(r, a) {
    let txt = 'Väntar på de andra.';
    if (r.type === 'final') txt = `Du svarade ${'ABCD'[a.choice]}. Väntar på de andra.`;
    if (r.type === 'emoji' && r.options) txt = `Du svarade <b>${esc(r.options[a.choice])}</b>. Väntar på de andra.`;
    if (r.type === 'zoom') {
      if (a.right) return waitingScreen('<span class="mark">Rätt!</span>', 'Väntar på de andra.');
      return waitingScreen('Fel', 'Svaret visas snart på TV:n.');
    }
    if (r.type === 'narmast') txt = `Ditt svar: ${a.value}. Väntar på de andra.`;
    if (r.type === 'king') txt = `Ditt svar: <b>${esc(a.text)}</b>. Väntar på de andra.`;
    waitingScreen('Låst!', txt);
  }

  function playSkiss(s) {
    const r = s.round;
    app.innerHTML = `
      <p class="lead" style="margin:0">Titta på TV:n. Var ligger platsen?</p>
      <div class="mapwrap"><div class="map" id="map"></div><div class="maphint" id="hint">Tryck på kartan för att sätta din nål</div></div>
      <button class="full" id="lock" disabled>Lås nålen</button>`;
    const map = window.PP.worldMap('map');
    ui.map = map;
    let marker = null;
    let pos = null;
    map.on('click', (e) => {
      pos = e.latlng.wrap();
      if (marker) marker.setLatLng(e.latlng);
      else
        marker = L.marker(e.latlng, {
          icon: L.divIcon({ className: '', html: `<div style="font-size:34px;line-height:1;transform:translate(-2px,-6px)">📍</div>`, iconSize: [34, 34], iconAnchor: [17, 34] }),
        }).addTo(map);
      $('#lock').disabled = false;
      $('#hint').textContent = 'Flytta nålen genom att trycka igen';
      socket.emit('player:answer', { lat: pos.lat, lon: pos.lng, lock: false });
    });
    $('#lock').addEventListener('click', () => {
      if (!pos) return;
      socket.emit('player:answer', { lat: pos.lat, lon: pos.lng, lock: true });
      const pct = Math.min(100, Math.round(((r.drawElapsedMs + (performance.now() - ui.t0)) / r.drawMs) * 100));
      waitingScreen('Låst!', `Du låste när ungefär ${pct} % av teckningen syntes.`);
      teardownMapOnly();
    });
    ui.t0 = performance.now();
    setTimeout(() => map.invalidateSize(), 60);
  }

  function teardownMapOnly() {
    if (ui.map) {
      ui.map.remove();
      ui.map = null;
    }
  }

  function playOrdning(s) {
    const r = s.round;
    const items = s.myAnswer && s.myAnswer.order ? s.myAnswer.order.map((id) => r.items.find((i) => i.id === id)) : r.items;
    app.innerHTML = `
      <p class="lead" style="margin:0"><b>Dra i ordning, äldst överst</b></p>
      <div class="axis-label"><span>Äldst ↑</span></div>
      <ul class="sortlist" id="list">${items
        .map((i, n) => `<li class="sheet" data-id="${esc(i.id)}"><span class="num">${n + 1}</span><span class="grow">${esc(i.name)}</span><span class="grip">☰</span></li>`)
        .join('')}</ul>
      <div class="axis-label"><span>Nyast ↓</span></div>
      <button class="full" id="lock" style="margin-top:auto">Klar</button>`;
    const list = $('#list');
    const order = () => [...list.children].map((li) => li.dataset.id);
    const renumber = () => [...list.children].forEach((li, n) => (li.querySelector('.num').textContent = n + 1));
    ui.sortable = Sortable.create(list, {
      animation: 150,
      ghostClass: 'ghosting',
      chosenClass: 'chosen',
      delay: 0,
      onEnd: () => {
        renumber();
        socket.emit('player:answer', { order: order(), lock: false });
      },
    });
    socket.emit('player:answer', { order: order(), lock: false });
    $('#lock').addEventListener('click', () => {
      socket.emit('player:answer', { order: order(), lock: true });
      waitingScreen('Klart!', 'Väntar på de andra.');
    });
  }

  function playNarmast(s) {
    const r = s.round;
    let v = s.myAnswer ? s.myAnswer.value : 500;
    app.innerHTML = `
      <p class="lead" style="margin:0"><b>${esc(r.q)}</b></p>
      <div class="value pts" id="val">${v}</div>
      <input type="range" id="rng" min="0" max="1000" step="1" value="${v}" aria-label="Ditt svar">
      <div class="axis-label"><span>0</span><span>500</span><span>1000</span></div>
      <div class="nudge"><button data-d="-10">−10</button><button data-d="-1">−1</button><button data-d="1">+1</button><button data-d="10">+10</button></div>
      <button class="full" id="lock" style="margin-top:auto">Lås ${v}</button>`;
    let sendT = null;
    const set = (x) => {
      v = Math.max(0, Math.min(1000, Math.round(x)));
      $('#val').textContent = v;
      $('#rng').value = v;
      $('#lock').textContent = `Lås ${v}`;
      clearTimeout(sendT);
      sendT = setTimeout(() => socket.emit('player:answer', { value: v, lock: false }), 250);
    };
    $('#rng').addEventListener('input', (e) => set(Number(e.target.value)));
    app.querySelectorAll('.nudge button').forEach((b) => b.addEventListener('click', () => set(v + Number(b.dataset.d))));
    $('#lock').addEventListener('click', () => {
      clearTimeout(sendT);
      socket.emit('player:answer', { value: v, lock: true });
      waitingScreen('Låst!', `Ditt svar: ${v}. Väntar på de andra.`);
    });
  }

  function playFinal(s) {
    const r = s.round;
    app.innerHTML = `
      <p class="soft" style="margin:0">${esc(r.category)}</p>
      <p class="lead"><b>${esc(r.q)}</b></p>
      <div class="opts-phone">${r.options.map((o, i) => `<button data-i="${i}">${'ABCD'[i]}. ${esc(o)}</button>`).join('')}</div>
      <p class="count"><span data-seconds></span> s</p>`;
    app.querySelectorAll('.opts-phone button').forEach((b) =>
      b.addEventListener('click', () => {
        socket.emit('player:answer', { choice: Number(b.dataset.i) });
        waitingScreen('Låst!', `Du svarade ${'ABCD'[Number(b.dataset.i)]}. Väntar på de andra.`);
      })
    );
  }

  // Höger eller vänster: mobilen visar nästa ord direkt och servern rättar i bakgrunden.
  function playSwipe(s) {
    const r = s.round;
    const words = r.words || [];
    const st = r.progress || { i: 0, finished: false };
    if (st.finished) return waitingScreen('Klar!', 'Väntar på de andra.');
    let i = st.i;
    let lockedUntil = 0;
    const startAt = performance.now() + Math.max(0, r.startInMs);
    const endAt = startAt + r.durationMs;

    app.innerHTML = `
      <div class="count" id="cnt"></div>
      <div class="swipe-area"><div class="word-card sheet" id="card"></div></div>
      <div class="sides"><button id="L">← ${esc(r.left)}</button><button id="R">${esc(r.right)} →</button></div>`;
    const card = $('#card');
    const cnt = $('#cnt');

    const showWord = () => {
      if (i >= words.length) {
        waitingScreen('Klar!', 'Väntar på de andra.');
        return;
      }
      card.textContent = words[i];
      card.style.transform = '';
    };

    const loop = () => {
      const now = performance.now();
      if (now < startAt) {
        card.textContent = Math.ceil((startAt - now) / 1000);
        cnt.textContent = 'Gör dig redo';
      } else {
        if (card.dataset.started !== '1') {
          card.dataset.started = '1';
          showWord();
        }
        const left = Math.max(0, endAt - now);
        cnt.textContent = `${i}/${words.length} · ${Math.ceil(left / 1000)} s`;
        card.classList.toggle('locked', now < lockedUntil);
        if (left <= 0) return;
      }
      ui.raf = requestAnimationFrame(loop);
    };
    ui.raf = requestAnimationFrame(loop);

    const go = (dir) => {
      const now = performance.now();
      if (now < startAt || now > endAt || now < lockedUntil || i >= words.length) return;
      const idx = i;
      socket.emit('player:swipe', { i: idx, dir }, (res) => {
        if (res && res.correct === false) {
          lockedUntil = performance.now() + 1000;
          card.classList.remove('shake');
          void card.offsetWidth;
          card.classList.add('shake');
          if (navigator.vibrate) navigator.vibrate(120);
        }
      });
      i++;
      card.style.transition = 'transform .15s';
      card.style.transform = `translateX(${dir === 'R' ? 120 : -120}%) rotate(${dir === 'R' ? 8 : -8}deg)`;
      ui.timeouts.push(
        setTimeout(() => {
          card.style.transition = '';
          showWord();
        }, 150)
      );
    };

    $('#L').addEventListener('click', () => go('L'));
    $('#R').addEventListener('click', () => go('R'));

    // Svep med fingret.
    let x0 = null;
    card.addEventListener('pointerdown', (e) => {
      x0 = e.clientX;
      card.setPointerCapture(e.pointerId);
    });
    card.addEventListener('pointermove', (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0;
      card.style.transform = `translateX(${dx}px) rotate(${dx / 20}deg)`;
    });
    const release = (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 70) go(dx > 0 ? 'R' : 'L');
      else card.style.transform = '';
    };
    card.addEventListener('pointerup', release);
    card.addEventListener('pointercancel', release);
  }

  // ---------- resultat ----------
  function buildReveal(s) {
    const r = s.round;
    const res = s.myResult;
    const isFinal = r.type === 'final';
    let what = '';
    if (res && res.detail) {
      const d = res.detail;
      if (r.type === 'skiss') what = `${esc(r.name)}. Du var ${fmt(d.km)} km bort efter ${d.seconds} s. Det ger ${fmt(d.score)} av 1 000.`;
      if (r.type === 'ordning') what = `${d.exact} av 5 på rätt plats.`;
      if (r.type === 'narmast') what = `Rätt svar: ${r.answer}. Du svarade ${d.value}.`;
      if (r.type === 'swipe') what = `${d.correct} rätt och ${d.wrong} fel.`;
      if (r.type === 'pussel') {
        what = d.solved
          ? `Löst på ${(d.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} sekunder med ${d.moves} drag.`
          : `${d.correct} av 8 brickor på rätt plats.`;
      }
      if (r.type === 'snurr') {
        what = d.solved
          ? `Löst på ${(d.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} sekunder med ${d.moves} tryck.`
          : `${d.correct} av ${d.total} brickor rätt vända.`;
      }
      if (r.type === 'zoom' || r.type === 'emoji') {
        const facit = esc(r.type === 'zoom' ? r.name : r.answer);
        what = d.right
          ? `Rätt, det var <b>${facit}</b>! Du svarade efter ${(d.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} s.`
          : `Fel, det var <b>${facit}</b>.`;
      }
      if (r.type === 'kanot') {
        what = d.finished
          ? `Ni paddlade i mål på ${(d.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} sekunder.`
          : `Ni hann ${d.dist} av ${r.length} meter.`;
      }
      if (r.type === 'maskin') what = `Du fick ${d.score} poäng i maskinen: ${d.done} rätt tryck, ${d.given} lyckade rop${d.alarms ? ` och ${d.alarms} larm` : ''}. ${d.wrong ? `${d.wrong} fel tryck.` : 'Inget fel tryck!'}`;
      if (r.type === 'bomb') what = `Ni desarmerade ${d.defused} ${d.defused === 1 ? 'bomb' : 'bomber'} och det small ${d.booms} ${d.booms === 1 ? 'gång' : 'gånger'}.`;
      if (r.type === 'labyrint') {
        what = d.finished
          ? `Ni gick i mål på ${(d.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} sekunder.`
          : `Ni hann inte i mål. ${d.left} steg kvar.`;
      }
      if (r.type === 'king') {
        if (d.verdict === 'king') what = `Du skrev <b>${esc(d.text || '–')}</b> och ${d.same} skrev samma.`;
        else if (d.verdict === 'invalid') what = `Du skrev <b>${esc(d.text)}</b>, men de andra tyckte inte att det passade.`;
        else if (d.verdict === 'same') what = `Du skrev <b>${esc(d.text)}</b>, samma som kingens <b>${esc(r.kingText)}</b>.`;
        else if (d.verdict === 'none') what = 'Inget svar den här gången.';
        else what = `Du skrev <b>${esc(d.text)}</b>, inte samma som kingens <b>${esc(r.kingText || '–')}</b>.`;
      }
      if (r.type === 'final') what = d.right ? `Rätt svar! Du svarade efter ${(d.ms / 1000).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} s.` : `Fel. Rätt svar var ${'ABCD'[r.correct]}. ${esc(r.options[r.correct])}.`;
    } else {
      what = r.type === 'final' ? `Inget svar. Rätt svar var ${esc(r.options[r.correct])}.` : 'Inget svar den här gången.';
    }
    const n = s.results && s.results.rows ? s.results.rows.length : s.players.length;
    app.innerHTML = `
      <div class="center">
        ${isFinal && !(res && res.detail && res.detail.right) ? '' : `<p class="lead">Plats ${res ? res.place : n} av ${n}</p>`}
        <div class="result-big pts ${res && res.delta > 0 ? 'ok' : res && res.delta < 0 ? 'bad' : ''}">${res ? signed(res.delta) : '±0'}</div>
        <p class="lead">${what}</p>
      </div>
      <div class="facts">
        <div class="fact-box sheet"><b>${fmt(s.me.points)}</b><span>poäng totalt</span></div>
        <div class="fact-box sheet"><b>${s.myPlace || '–'}</b><span>plats totalt</span></div>
      </div>
      <button class="full" id="next" style="margin-top:auto">Nästa</button>`;
    $('#next').addEventListener('click', () => pressNext($('#next')));
    if (s.me.pressedNext) update(s);
  }

  function buildPodium(s) {
    const st = s.standings || [];
    const place = st.findIndex((x) => x.id === s.me.id) + 1;
    app.innerHTML = `<div class="center">
      <p class="lead">Slutställning</p>
      <div class="result-big pts">${place}:${place <= 2 ? 'a' : 'e'}</div>
      <p class="lead">${place === 1 ? '<span class="mark">Du vann!</span>' : `med ${fmt(s.me.points)} poäng`}</p>
      <p class="soft">Starta en ny omgång från TV:n.</p></div>`;
  }
})();
