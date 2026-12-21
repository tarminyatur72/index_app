(function () {
  'use strict';

  const STORAGE_KEY = 'app-index-prefs';
  const VERSION = '1.3.0';
  const DEFAULT_THEME = 'dark';
  const DEFAULT_PALETTE = 'glacier-nord';
  const POLL_MS = 30000;
  const CHECK_TIMEOUT_MS = 5000;
  const MAX_BODY_CHARS = 4096;

  const APPS = [
    { id: 'billard',    name: 'Billard',    port: 81, health: '/health/billard',    desc: 'Pool scorekeeper with game history and stats.' },
    { id: 'crib-score', name: 'Crib Score', port: 82, health: '/health/crib-score', desc: 'Cribbage score tracking for two players.' },
    { id: 'mordor',     name: 'Mordor',     port: 83, health: '/health/mordor',     desc: 'Checklist for a Tolkien book collection.' },
    { id: 'factures',   name: 'Factures',   port: 84, health: '/health/factures',   desc: 'Shared bill splitting and payment history.' },
    { id: 'motorcycle', name: 'Motorcycle', port: 85, health: '/health/motorcycle', desc: 'Sportbike research, shortlist and comparison.' },
  ];

  const STATUS_LABELS = {
    checking: 'Checking\u2026',
    online: 'Online',
    degraded: 'Degraded',
    offline: 'Offline',
    unknown: 'Unknown',
  };

  // Based on Billard's palettes (English names).
  const PALETTES = {
    'lavande-pop': {
      name: 'Deep Navy', swatch: '#1F4F99',
      light: { page: '#2F66B0', bg: '#D0DFF3', card: '#EAF1FC', card2: '#DDE8F8', text: '#17253E', text2: '#4C6287', accent: '#163E7A', accent2: '#1F4F99', border: '#C7D6EE', shadow: 'rgba(22,62,122,0.18)', danger: '#C34A7F', spot1: 'rgba(58,108,179,0.20)', spot2: 'rgba(22,62,122,0.14)' },
      dark:  { page: '#0F1A2A', bg: '#0F1A2A', card: '#18263A', card2: '#223149', text: '#EAF2FF', text2: '#A9BDD9', accent: '#4F86D6', accent2: '#6A9DE8', border: '#30455F', shadow: 'rgba(0,0,0,0.45)', danger: '#D96C96', spot1: 'rgba(106,157,232,0.18)', spot2: 'rgba(22,62,122,0.18)' },
    },
    'rouge-rubis': {
      name: 'Ruby Red', swatch: '#CC0000',
      light: { page: '#B8333F', bg: '#F2C6CC', card: '#FFE9EB', card2: '#FAD9DD', text: '#3A1218', text2: '#86424D', accent: '#CC0000', accent2: '#E6000A', border: '#F2C4CB', shadow: 'rgba(200,0,0,0.24)', danger: '#990000', spot1: 'rgba(204,0,0,0.22)', spot2: 'rgba(200,0,0,0.18)' },
      dark:  { page: '#240F13', bg: '#240F13', card: '#38181E', card2: '#4A222A', text: '#FFECEF', text2: '#E3B2BB', accent: '#FF1A00', accent2: '#FF3300', border: '#6E313A', shadow: 'rgba(0,0,0,0.45)', danger: '#FF0A00', spot1: 'rgba(255,50,0,0.22)', spot2: 'rgba(200,0,0,0.18)' },
    },
    'gris-ardoise': {
      name: 'Slate Grey', swatch: '#6B7280',
      light: { page: '#5F6878', bg: '#D2D7E0', card: '#EDEFF3', card2: '#E0E4EA', text: '#222831', text2: '#5C6673', accent: '#4A5568', accent2: '#6B7280', border: '#D2D7DF', shadow: 'rgba(74,85,104,0.16)', danger: '#B33A4A', spot1: 'rgba(107,114,128,0.18)', spot2: 'rgba(74,85,104,0.12)' },
      dark:  { page: '#171A20', bg: '#171A20', card: '#222834', card2: '#2D3441', text: '#EEF1F6', text2: '#B4BDCB', accent: '#9AA4B2', accent2: '#B1BAC7', border: '#3A4250', shadow: 'rgba(0,0,0,0.45)', danger: '#E07282', spot1: 'rgba(177,186,199,0.16)', spot2: 'rgba(74,85,104,0.16)' },
    },
    'ambre-douce': {
      name: 'Soft Amber', swatch: '#F0A430',
      light: { page: '#9C650C', bg: '#F5D8AA', card: '#FFF3DF', card2: '#FCE6C3', text: '#3A2711', text2: '#87633D', accent: '#D98718', accent2: '#F0A430', border: '#F0D5AE', shadow: 'rgba(217,135,24,0.18)', danger: '#C45656', spot1: 'rgba(240,164,48,0.20)', spot2: 'rgba(217,135,24,0.14)' },
      dark:  { page: '#2B1E11', bg: '#2B1E11', card: '#3A2918', card2: '#4B3621', text: '#FFEFD9', text2: '#D9B78C', accent: '#F0B24F', accent2: '#FFCA76', border: '#6B4E2E', shadow: 'rgba(0,0,0,0.45)', danger: '#E27D7D', spot1: 'rgba(255,202,118,0.18)', spot2: 'rgba(217,135,24,0.16)' },
    },
    'foret-electrique': {
      name: 'Dark Forest', swatch: '#4D8A56',
      light: { page: '#3A7D4C', bg: '#C6DEC9', card: '#E6F3E7', card2: '#D6E9D8', text: '#1D3321', text2: '#4A6A4F', accent: '#2F6B3A', accent2: '#4D8A56', border: '#C7D9C8', shadow: 'rgba(47,107,58,0.18)', danger: '#B84B74', spot1: 'rgba(106,160,111,0.18)', spot2: 'rgba(47,107,58,0.14)' },
      dark:  { page: '#101C12', bg: '#101C12', card: '#18271B', card2: '#223629', text: '#E7F4E8', text2: '#A7C2AA', accent: '#5EA66A', accent2: '#79BC84', border: '#314A36', shadow: 'rgba(0,0,0,0.45)', danger: '#D56F94', spot1: 'rgba(149,205,155,0.18)', spot2: 'rgba(94,166,106,0.16)' },
    },
    'glacier-nord': {
      name: 'Northern Glacier', swatch: '#39A7D8',
      light: { page: '#2576A6', bg: '#C2E1F4', card: '#E3F4FD', card2: '#D2EBF9', text: '#13314A', text2: '#4D6E8B', accent: '#2A82C7', accent2: '#39A7D8', border: '#C7E1F3', shadow: 'rgba(42,130,199,0.18)', danger: '#C65472', spot1: 'rgba(117,212,236,0.20)', spot2: 'rgba(42,130,199,0.14)' },
      dark:  { page: '#0D1C2A', bg: '#0D1C2A', card: '#152A3D', card2: '#1F3950', text: '#EAF6FF', text2: '#A7C6DE', accent: '#59AFE3', accent2: '#78C7EA', border: '#2F4E68', shadow: 'rgba(0,0,0,0.45)', danger: '#D9758D', spot1: 'rgba(157,222,241,0.18)', spot2: 'rgba(42,130,199,0.16)' },
    },
    'steam-punk': {
      name: 'Steam Punk', swatch: '#C79867',
      light: { page: '#926741', bg: '#E6D2B5', card: '#F8EEE0', card2: '#F0E1CC', text: '#4A382A', text2: '#8A7159', accent: '#A5794D', accent2: '#C79867', border: '#E9D7C0', shadow: 'rgba(199,152,103,0.16)', danger: '#B76A75', spot1: 'rgba(221,194,122,0.18)', spot2: 'rgba(165,121,77,0.14)' },
      dark:  { page: '#2A2119', bg: '#2A2119', card: '#372B21', card2: '#46372B', text: '#F8EEDF', text2: '#CFB79A', accent: '#D0A06B', accent2: '#E1B884', border: '#5A4736', shadow: 'rgba(0,0,0,0.40)', danger: '#D98B97', spot1: 'rgba(235,207,154,0.16)', spot2: 'rgba(208,160,107,0.14)' },
    },
  };

  // ── Preferences ──
  function loadPrefs() {
    const prefs = { theme: DEFAULT_THEME, palette: DEFAULT_PALETTE };
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (raw && (raw.theme === 'light' || raw.theme === 'dark')) prefs.theme = raw.theme;
      if (raw && typeof raw.palette === 'string' && Object.prototype.hasOwnProperty.call(PALETTES, raw.palette)) prefs.palette = raw.palette;
    } catch (e) { /* storage unavailable or corrupt: use defaults */ }
    return prefs;
  }

  function savePrefs() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
  }

  function luminance(hex) {
    const c = [1, 3, 5].map(i => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrast(a, b) {
    const hi = Math.max(luminance(a), luminance(b));
    const lo = Math.min(luminance(a), luminance(b));
    return (hi + 0.05) / (lo + 0.05);
  }

  // Text colour for the launch button, which has a gradient between accent and accent2.
  function onAccent(p) {
    const worst = fg => Math.min(contrast(fg, p.accent), contrast(fg, p.accent2));
    return worst('#FFFFFF') >= worst('#111111') ? '#FFFFFF' : '#111111';
  }

  function applyPrefs() {
    const root = document.documentElement;
    root.setAttribute('data-theme', prefs.theme);
    const p = PALETTES[prefs.palette][prefs.theme];
    const s = root.style;
    s.setProperty('--page', p.page);
    s.setProperty('--bg', p.bg);
    s.setProperty('--card', p.card);
    s.setProperty('--card2', p.card2);
    s.setProperty('--text', p.text);
    s.setProperty('--text2', p.text2);
    s.setProperty('--accent', p.accent);
    s.setProperty('--accent2', p.accent2);
    s.setProperty('--border', p.border);
    s.setProperty('--shadow', p.shadow);
    s.setProperty('--danger', p.danger);
    s.setProperty('--bg-spot-1', p.spot1);
    s.setProperty('--bg-spot-2', p.spot2);
    s.setProperty('--on-accent', onAccent(p));
  }

  const prefs = loadPrefs();
  applyPrefs(); // runs in <head> so the first paint already uses the saved theme

  // ── Status checks ──
  async function checkApp(app) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CHECK_TIMEOUT_MS);
    try {
      const res = await fetch(app.health, { cache: 'no-store', credentials: 'omit', signal: ctrl.signal });
      if (!res.ok) return 'offline';
      const text = await res.text();
      if (text.length > MAX_BODY_CHARS) return 'unknown';
      let data;
      try { data = JSON.parse(text); } catch (e) { return 'unknown'; }
      const status = data && typeof data === 'object' ? data.status : undefined;
      if (status === 'ok') return 'online';
      if (status === 'degraded') return 'degraded';
      return 'unknown';
    } catch (e) {
      return 'offline'; // network error or timeout
    } finally {
      clearTimeout(timer);
    }
  }

  // ── Rendering ──
  const statusEls = {};
  let running = false;
  let lastRun = 0;

  function setStatus(id, state) {
    const el = statusEls[id];
    if (!el || el.dataset.state === state) return;
    el.dataset.state = state;
    el.querySelector('.status-text').textContent = STATUS_LABELS[state];
  }

  function appUrl(app) {
    return 'http://' + location.hostname + ':' + app.port + '/';
  }

  // Static, trusted SVG markup; colours that follow the palette use the .ic-accent class.
  const FONT = 'Arial,Helvetica,sans-serif';
  const ICONS = {
    billard:
      '<circle cx="24" cy="24" r="21" fill="#141414" stroke="rgba(255,255,255,0.35)" stroke-width="1.5"/>' +
      '<ellipse cx="17" cy="14" rx="7" ry="4" fill="#fff" opacity="0.18" transform="rotate(-35 17 14)"/>' +
      '<circle cx="24" cy="24" r="9.5" fill="#fff"/>' +
      '<text x="24" y="29" text-anchor="middle" font-family="' + FONT + '" font-size="14" font-weight="700" fill="#141414">8</text>',
    'crib-score':
      '<g transform="rotate(-8 24 24)">' +
      '<rect x="9" y="3" width="30" height="42" rx="4" fill="#fff" stroke="#8a929c" stroke-width="1.5"/>' +
      '<text x="12.5" y="13" font-family="' + FONT + '" font-size="9" font-weight="700" fill="#141414">J</text>' +
      '<text x="12.5" y="13" font-family="' + FONT + '" font-size="9" font-weight="700" fill="#141414" transform="rotate(180 24 24)">J</text>' +
      '<path d="M24 14 C24 14 14 21 14 27.5 a5 5 0 0 0 9.2 2.6 C23 33 22 35 20.5 37 H27.5 C26 35 25 33 24.8 30.1 a5 5 0 0 0 9.2 -2.6 C34 21 24 14 24 14 Z" fill="#141414"/>' +
      '</g>',
    mordor:
      '<rect x="11" y="42" width="30" height="3" rx="1.5" fill="#F4EBD0"/>' +
      '<rect x="9" y="4" width="30" height="40" rx="3" class="ic-accent"/>' +
      '<rect x="9" y="4" width="6" height="40" rx="3" fill="#000" opacity="0.28"/>' +
      '<circle cx="27" cy="20" r="6.5" fill="none" stroke="#F2C14E" stroke-width="2.6"/>' +
      '<rect x="20" y="32" width="14" height="2.4" rx="1.2" fill="#fff" opacity="0.8"/>',
    factures:
      '<path d="M11 4 H37 V43 L33 40 L29 43 L25 40 L21 43 L17 40 L13 43 L11 41.5 Z" fill="#fff" stroke="#8a929c" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<rect x="15" y="10" width="18" height="2.4" rx="1.2" fill="#8a929c"/>' +
      '<rect x="15" y="16" width="13" height="2.4" rx="1.2" fill="#8a929c"/>' +
      '<rect x="15" y="22" width="16" height="2.4" rx="1.2" fill="#8a929c"/>' +
      '<rect x="15" y="29" width="18" height="5" rx="2" class="ic-accent"/>',
    motorcycle:
      '<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="10" cy="34" r="6.5" stroke-width="2.6"/><circle cx="38" cy="34" r="6.5" stroke-width="2.6"/>' +
      '<path d="M34 22 L38 34" stroke-width="2.2"/><path d="M10 34 L22 31" stroke-width="2"/></g>' +
      '<circle cx="10" cy="34" r="1.8" fill="#fff"/><circle cx="38" cy="34" r="1.8" fill="#fff"/>' +
      '<path d="M17 28 L30 28 L29 34 L19 34.5 Z" fill="#fff" opacity="0.55"/>' +
      '<path d="M3 31 L9 29.5 L15 30" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<path class="ic-accent" d="M4 22 C6 20.5 10 20.5 14 21 L18 22.5 L23 20 C25 17.5 27 17 30 17 L32 14 L35.5 12.5 L35.5 17 L41.5 24.5 C41.5 27 39.5 28.5 36.5 28.5 L31 27.5 C29 29.5 25 29.5 21 29.5 L14 27.5 C10 26.5 6 25 4 22 Z"/>' +
      '<path d="M32.5 14.5 L35 13.5 L35 16.5 L33 16.5 Z" fill="#fff" opacity="0.6"/>' +
      '<path d="M13 21.5 L18 22.5 L19 26 L13.5 25 Z" fill="#000" opacity="0.28"/>',
  };

  function makeIcon(id) {
    const doc = new DOMParser().parseFromString(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" class="icon" aria-hidden="true">' + ICONS[id] + '</svg>',
      'image/svg+xml'
    );
    return document.importNode(doc.documentElement, true);
  }

  function buildCards() {
    const grid = document.getElementById('grid');
    APPS.forEach(app => {
      const li = document.createElement('li');

      // The whole tile is the link; its accessible name includes the status text.
      const tile = document.createElement('a');
      tile.className = 'tile';
      tile.href = appUrl(app);

      const icon = makeIcon(app.id);

      const status = document.createElement('span');
      status.className = 'status';
      status.dataset.state = 'checking';
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.setAttribute('aria-hidden', 'true');
      const text = document.createElement('span');
      text.className = 'status-text';
      text.textContent = STATUS_LABELS.checking;
      status.append(dot, text);
      statusEls[app.id] = status;

      const name = document.createElement('span');
      name.className = 'tile-name';
      name.textContent = app.name;
      const desc = document.createElement('span');
      desc.className = 'tile-desc';
      desc.textContent = app.desc;
      const body = document.createElement('span');
      body.className = 'tile-body';
      body.append(name, desc);

      tile.append(icon, body, status);
      li.appendChild(tile);
      grid.appendChild(li);
    });
  }

  function buildPalettes() {
    const wrap = document.getElementById('palette-chips');
    const keys = Object.keys(PALETTES);
    keys.forEach(key => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'palette-chip';
      b.setAttribute('role', 'radio');
      b.dataset.key = key;
      const sw = document.createElement('span');
      sw.className = 'swatch';
      sw.style.backgroundColor = PALETTES[key].swatch;
      const label = document.createElement('span');
      label.className = 'chip-name';
      label.textContent = PALETTES[key].name;
      b.append(sw, label);
      wrap.appendChild(b);
    });

    function sync() {
      wrap.querySelectorAll('.palette-chip').forEach(b => {
        const on = b.dataset.key === prefs.palette;
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;
      });
    }

    function select(key, focus) {
      prefs.palette = key;
      savePrefs();
      applyPrefs();
      sync();
      if (focus) wrap.querySelector('[data-key="' + key + '"]').focus();
    }

    wrap.addEventListener('click', e => {
      const b = e.target.closest('.palette-chip');
      if (b) select(b.dataset.key, false);
    });

    wrap.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = keys.indexOf(prefs.palette);
      select(keys[(i + step + keys.length) % keys.length], true);
    });

    sync();
  }

  function buildThemeToggle() {
    const btn = document.getElementById('theme-toggle');
    function sync() { btn.setAttribute('aria-checked', String(prefs.theme === 'dark')); }
    btn.addEventListener('click', () => {
      prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
      savePrefs();
      applyPrefs();
      sync();
    });
    sync();
  }

  function buildTabs() {
    const tabs = Array.from(document.querySelectorAll('[role="tab"]'));

    function show(tab, focus) {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
    }

    tabs.forEach(t => t.addEventListener('click', () => show(t, false)));
    document.querySelector('.tabbar').addEventListener('keydown', e => {
      const i = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
      let next = null;
      if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') next = tabs[0];
      else if (e.key === 'End') next = tabs[tabs.length - 1];
      if (!next) return;
      e.preventDefault();
      show(next, true);
    });
  }

  async function refresh() {
    if (running) return;
    running = true;
    try {
      await Promise.all(APPS.map(async app => setStatus(app.id, await checkApp(app))));
      lastRun = Date.now();
      document.getElementById('last-checked').textContent = 'Last checked at ' + new Date(lastRun).toLocaleTimeString() + '.';
    } finally {
      running = false;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    buildCards();
    buildPalettes();
    buildThemeToggle();
    buildTabs();
    document.getElementById('version').textContent = 'Version ' + VERSION;
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - lastRun >= POLL_MS) refresh();
    });
  });
})();
