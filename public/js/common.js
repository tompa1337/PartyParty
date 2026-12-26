// Delade hjälpfunktioner för TV och mobil.
(function () {
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // Klocka: servern skickar hur många ms som återstår, vi räknar ner lokalt.
  const clock = {
    endsAt: null,
    total: null,
    set(remainingMs, key) {
      if (remainingMs == null) {
        this.endsAt = null;
        this.total = null;
        this.key = key;
        return;
      }
      const endsAt = performance.now() + remainingMs;
      if (this.key !== key) this.total = remainingMs;
      this.key = key;
      this.endsAt = endsAt;
    },
    left() {
      return this.endsAt == null ? null : Math.max(0, this.endsAt - performance.now());
    },
    frac() {
      const l = this.left();
      return l == null || !this.total ? 0 : l / this.total;
    },
  };

  // Uppdatera alla element med data-timer (stapel) och data-seconds (siffror) varje bildruta.
  function tick() {
    const l = clock.left();
    document.querySelectorAll('[data-timer] > i').forEach((el) => {
      el.style.transform = `scaleX(${l == null ? 0 : clock.frac()})`;
    });
    document.querySelectorAll('[data-seconds]').forEach((el) => {
      el.textContent = l == null ? '' : Math.ceil(l / 1000);
    });
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // Skissen: ritar strecken i ordning och tonar in färgen mot slutet. setProgress(0..1) styr hur mycket som syns.
  // paths: SVG-sträng eller [sträng, tjocklek]. fills: [sträng, färg, täckning, fyllregel].
  function createSketch(container, paths, fills = []) {
    const NS = 'http://www.w3.org/2000/svg';
    const el = (name, attrs) => {
      const e = document.createElementNS(NS, name);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      return e;
    };
    const svg = el('svg', { viewBox: '0 0 400 300', class: 'sketch' });
    // Färgytorna tonas ut mot kanterna, så att mark och himmel inte slutar tvärt.
    svg.innerHTML = `<defs>
      <linearGradient id="skX"><stop offset="0" stop-color="#000"/><stop offset=".12" stop-color="#fff"/><stop offset=".88" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <linearGradient id="skY" x2="0" y2="1"><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
      <mask id="skMX" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="300"><rect width="400" height="300" fill="url(#skX)"/></mask>
      <mask id="skMY" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="300"><rect width="400" height="300" fill="url(#skY)"/></mask></defs>`;
    const fade = el('g', { mask: 'url(#skMX)' });
    const colour = el('g', { mask: 'url(#skMY)' });
    fade.appendChild(colour);
    const glow = el('g', {});
    const ink = el('g', {});
    svg.append(fade, glow, ink);
    container.innerHTML = '';
    container.appendChild(svg);

    const layers = fills.map(([d, fill, opacity, rule]) => {
      const e = el('path', { d, fill, 'fill-rule': rule || 'nonzero', class: 'fill' });
      e.style.opacity = 0;
      colour.appendChild(e);
      return { e, opacity };
    });

    // Varje delstreck ritas för sig, ett i taget. Tunna detaljer går fortare än konturerna.
    const strokes = [];
    for (const p of paths) {
      const [d, width] = Array.isArray(p) ? p : [p, 2];
      for (const sub of d.split(/(?=M)/)) {
        if (!sub.trim()) continue;
        const main = el('path', { d: sub, class: width < 1.5 ? 'main fine' : 'main', 'stroke-width': width });
        ink.appendChild(main);
        const ghost = width < 1.5 ? null : el('path', { d: sub, class: 'ghost' });
        if (ghost) glow.appendChild(ghost);
        const len = main.getTotalLength() || 1;
        const parts = ghost ? [main, ghost] : [main];
        for (const e of parts) {
          e.style.strokeDasharray = `${len} ${len + 8}`;
          e.style.strokeDashoffset = len;
          e.style.visibility = 'hidden'; // runda ändar syns annars som prickar innan strecket ritas
        }
        strokes.push({ parts, len, fine: width < 1.5, shown: 0 });
      }
    }
    // Detaljerna får alltid ungefär en tredjedel av tiden, hur många de än är.
    const sum = (fine) => strokes.reduce((a, s) => a + (s.fine === fine ? s.len : 0), 0) || 1;
    const fineSpeed = Math.min(1, (0.5 * sum(false)) / sum(true));
    for (const s of strokes) s.cost = s.len * (s.fine ? fineSpeed : 1);
    const total = strokes.reduce((a, s) => a + s.cost, 0);

    function setProgress(p) {
      const t = Math.max(0, Math.min(1, p));
      let left = t * total;
      for (const s of strokes) {
        const shown = Math.max(0, Math.min(1, left / s.cost));
        left -= s.cost;
        if (shown === s.shown) continue;
        s.shown = shown;
        for (const e of s.parts) {
          e.style.visibility = shown > 0 ? 'visible' : 'hidden';
          e.style.strokeDashoffset = s.len * (1 - shown);
        }
      }
      layers.forEach((l, i) => {
        const from = 0.62 + (0.3 * i) / Math.max(1, layers.length);
        l.e.style.opacity = l.opacity * Math.max(0, Math.min(1, (t - from) / 0.08));
      });
    }
    setProgress(0);
    return { svg, setProgress };
  }

  // Egen världskarta utan kartbilder från nätet: länderna ritas från en fil som följer med appen.
  let worldPromise = null;
  function loadWorld() {
    if (!worldPromise) {
      worldPromise = fetch('/vendor/world/countries-50m.json')
        .then((r) => r.json())
        .then((topo) => {
          const geo = topojson.feature(topo, topo.objects.countries);
          // Antarktis tas bort (inga platser där), och länder som korsar datumlinjen
          // (Ryssland, Fiji) räknas om så att de inte ritar streck tvärs över kartan.
          geo.features = geo.features.filter((f) => f.id !== '010' && f.geometry);
          const unwrapRing = (ring) => {
            let shift = 0;
            return ring.map((pt, i) => {
              if (i > 0) {
                const prev = ring[i - 1][0];
                if (pt[0] - prev > 180) shift -= 360;
                else if (prev - pt[0] > 180) shift += 360;
              }
              return [pt[0] + shift, pt[1]];
            });
          };
          for (const f of geo.features) {
            const g = f.geometry;
            if (g.type === 'Polygon') g.coordinates = g.coordinates.map(unwrapRing);
            if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map((poly) => poly.map(unwrapRing));
          }
          return geo;
        });
    }
    return worldPromise;
  }

  function worldMap(el, opts = {}) {
    const map = L.map(el, {
      preferCanvas: true,
      zoomControl: opts.zoomControl !== false,
      attributionControl: false,
      minZoom: 1,
      maxZoom: 9,
      zoomSnap: 0.25,
      maxBounds: [[-88, -200], [88, 200]],
      maxBoundsViscosity: 0.8,
      worldCopyJump: false,
    });
    map.getContainer().style.background = '#16123a';
    map.setView([30, 10], 1);
    L.polyline([[0, -180], [0, 180]], { color: '#3a3378', weight: 1, dashArray: '4 6', interactive: false }).addTo(map);
    // Hoppar man vidare innan kartan är klar är den redan borttagen, då ska inget ritas.
    map.on('unload', () => (map.gone = true));
    loadWorld().then((geo) => {
      if (map.gone) return;
      L.geoJSON(geo, {
        interactive: false,
        style: { color: '#7a6fd0', weight: 0.7, fillColor: '#2c2660', fillOpacity: 1 },
      }).addTo(map);
      if (opts.onReady) opts.onReady(map);
    });
    return map;
  }

  const fmt = (n) => Math.round(n).toLocaleString('sv-SE');
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + fmt(Math.abs(n));

  // Håller skärmen tänd medan spelet är i gång. Anropas vid varje uppdatering från servern.
  // Händer inget på en halvtimme släpps låset, så att en glömd mobil inte laddar ur.
  // Webbläsaren släpper låset själv när sidan göms, så det tas om när man kommer tillbaka.
  const awake = { until: 0, lock: null, asking: false };
  async function holdScreen() {
    if (!navigator.wakeLock || awake.lock || awake.asking || document.hidden || Date.now() > awake.until) return;
    awake.asking = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      awake.lock = lock;
      lock.addEventListener('release', () => {
        if (awake.lock === lock) awake.lock = null;
      });
    } catch {
      // Nekas till exempel i strömsparläge. Nytt försök görs vid nästa tryck eller uppdatering.
    }
    awake.asking = false;
  }
  function keepAwake() {
    awake.until = Date.now() + 30 * 60 * 1000;
    holdScreen();
  }
  document.addEventListener('visibilitychange', holdScreen);
  document.addEventListener('pointerup', holdScreen);
  setInterval(() => {
    if (awake.lock && Date.now() > awake.until) awake.lock.release();
  }, 60 * 1000);

  window.PP = { esc, clock, createSketch, fmt, signed, worldMap, loadWorld, keepAwake };
})();
