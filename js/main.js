// Main application controller: UI bindings, dialogs, localStorage progress, input & speech bubbles
import { GameEngine } from './engine.js?v=5';
import { LEVELS, WORLDS_ORDER } from './levels.js?v=5';
import { ITEM_ICONS, ITEM_NAMES, HERO_META } from './constants.js?v=5';
import { drawHeroPortrait } from './sprites.js?v=5';
import { audio } from './audio.js';

const STORAGE_KEY = 'norse_by_norsewest_hd_save_v1';

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveProgress(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const el = (id) => document.getElementById(id);

const canvas = el('game-canvas');
const titleScreen = el('title-screen');
const topbar = el('game-topbar');
const hudBar = el('game-hud');
const heroCardsEl = el('hero-cards');
const touchControls = el('touch-controls');

const speechBubble = el('speech-bubble');
const speechPortrait = el('speech-portrait');
const speechSpeaker = el('speech-speaker');
const speechText = el('speech-text');
const hintBanner = el('hint-banner');
const hintText = el('hint-text');

const worldsDialog = el('worlds-dialog');
const helpDialog = el('help-dialog');
const victoryDialog = el('victory-dialog');
const gameoverDialog = el('gameover-dialog');
const endingDialog = el('ending-dialog');

let progress = loadProgress();
let speechQueue = [];
let speechTimer = null;
let lastHeroCardSig = '';
let touchHero = '';
window.addEventListener('norse-sprite-ready', () => { lastHeroCardSig = ''; });

const engine = new GameEngine(canvas, {
  onLevelLoaded(level, theme) {
    titleScreen.hidden = true;
    topbar.hidden = false;
    hudBar.hidden = false;
    el('hud-world-name').textContent = theme.name;
    el('hud-level-name').textContent = `${level.id} • ${level.name}`;
    hintBanner.hidden = true;
    lastHeroCardSig = '';
    playSpeechSequence(level.dialog || []);
    updateTouchVisibility();
    refreshPause();
    // Save last played
    progress.lastLevel = LEVELS.indexOf(level);
    saveProgress(progress);
  },
  onHudUpdate(snap) {
    el('hud-gems').textContent = `${snap.gems}/${snap.gemsTotal}`;
    el('hud-portal').textContent = `${snap.inPortal}/${snap.heroesTotal}`;
    el('hud-timer').textContent = fmtTime(snap.timer);
    renderHeroCards(snap);
  },
  onVictory(data) {
    const prev = progress.stars?.[data.level.id] || 0;
    progress.stars = progress.stars || {};
    progress.stars[data.level.id] = Math.max(prev, data.stars);
    saveProgress(progress);
    el('victory-subtitle').textContent = `${data.level.id} • ${data.level.name} concluída!`;
    el('victory-stars').textContent = '★'.repeat(data.stars) + '☆'.repeat(3 - data.stars);
    el('vic-time').textContent = fmtTime(data.time);
    el('vic-gems').textContent = `${data.gems}/${data.gemsTotal}`;
    el('vic-kills').textContent = String(data.kills);
    victoryDialog.showModal();
  },
  onGameOver(hero, quip) {
    el('gameover-text').textContent = `${hero.name} caiu em combate! Todos os três heróis precisam chegar vivos ao portal.`;
    el('gameover-quip').textContent = quip;
    gameoverDialog.showModal();
  },
  onEnding(data) {
    progress.stars = progress.stars || {};
    progress.stars['5-2'] = Math.max(progress.stars['5-2'] || 0, data.stars);
    saveProgress(progress);
    const totalStars = Object.values(progress.stars).reduce((a, b) => a + b, 0);
    el('ending-stats').innerHTML = `
      <div><span class="stat-label">Estrelas</span><strong>${totalStars}/30</strong></div>
      <div><span class="stat-label">Tempo Final</span><strong>${fmtTime(data.time)}</strong></div>
      <div><span class="stat-label">Gemas</span><strong>${data.gems}/${data.gemsTotal}</strong></div>
    `;
    endingDialog.showModal();
  },
});

function renderHeroCards(snap) {
  const sig = JSON.stringify({
    active: snap.activeIdx,
    heroes: snap.heroes.map(h => [h.id, h.hp, h.inv.join(','), h.selInv, h.inPortal, Math.round(h.stamina)]),
  });
  if (sig === lastHeroCardSig) return;
  lastHeroCardSig = sig;

  heroCardsEl.innerHTML = '';
  snap.heroes.forEach((h, i) => {
    const card = document.createElement('div');
    card.className = `hero-card${i === snap.activeIdx ? ' active' : ''}${h.hp <= 0 ? ' dead' : ''}${h.inPortal ? ' in-portal' : ''}`;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Selecionar ${h.name} (tecla ${i + 1})`);
    card.addEventListener('click', (ev) => {
      if (ev.target.closest('.inv-slot')) return;
      engine.switchHero(i);
    });
    card.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); engine.switchHero(i); }
    });

    const keyBadge = document.createElement('span');
    keyBadge.className = 'hero-key-badge';
    keyBadge.textContent = String(i + 1);
    card.appendChild(keyBadge);

    const pWrap = document.createElement('div');
    pWrap.className = 'hero-portrait-wrap';
    const pc = document.createElement('canvas');
    pc.width = 56; pc.height = 56;
    drawHeroPortrait(pc.getContext('2d'), h.id, 56, h.hp <= 0);
    pWrap.appendChild(pc);
    card.appendChild(pWrap);

    const info = document.createElement('div');
    info.className = 'hero-info';
    const hpIcons = '<i>♥</i>'.repeat(Math.max(0, h.hp)) + '<i class="empty">♥</i>'.repeat(Math.max(0, h.maxHp - h.hp));
    info.innerHTML = `<div class="hero-name-row"><span class="hero-name">${h.name}</span><span class="hero-hp" aria-label="Vida ${h.hp} de ${h.maxHp}">${hpIcons}</span></div>`;

    if (h.hasStamina) {
      const bar = document.createElement('div');
      bar.className = 'hero-stamina';
      bar.innerHTML = `<div style="width:${Math.round(h.stamina)}%"></div>`;
      info.appendChild(bar);
    }

    const invRow = document.createElement('div');
    invRow.className = 'inv-row';
    for (let s = 0; s < 4; s++) {
      const item = h.inv[s];
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = `inv-slot${item && s === h.selInv && i === snap.activeIdx ? ' selected' : ''}`;
      slot.textContent = item ? (ITEM_ICONS[item] || '•') : '';
      slot.title = item ? ITEM_NAMES[item] : 'Slot vazio';
      slot.addEventListener('click', () => {
        engine.switchHero(i);
        engine.selectInvSlot(i, s);
        if (item === 'food' || item === 'bomb') engine.useSelectedItem();
      });
      invRow.appendChild(slot);
    }
    info.appendChild(invRow);
    card.appendChild(info);
    heroCardsEl.appendChild(card);
  });

  const active = snap.heroes[snap.activeIdx];
  if (active) {
    el('active-hero-name').textContent = `${active.name.toUpperCase()} · ${active.title}`;
    el('active-hero-skills').innerHTML = active.skillsHtml;
    updateTouchActions(active.id);
  }
}

// ---------- SPEECH BUBBLES ----------
function playSpeechSequence(lines) {
  clearTimeout(speechTimer);
  speechQueue = [...lines];
  showNextSpeech();
}

function showNextSpeech() {
  if (speechQueue.length === 0) {
    speechBubble.hidden = true;
    return;
  }
  const line = speechQueue.shift();
  const meta = HERO_META[line.speaker] || HERO_META.erik;
  drawHeroPortrait(speechPortrait.getContext('2d'), meta.id, 56);
  speechSpeaker.textContent = `${meta.name} — ${meta.title}`;
  speechText.textContent = line.text;
  speechBubble.hidden = false;
  speechTimer = setTimeout(showNextSpeech, 4300);
}

el('speech-close').addEventListener('click', showNextSpeech);
el('hint-close').addEventListener('click', () => { hintBanner.hidden = true; });

// ---------- WORLD SELECT DIALOG ----------
function populateWorldsDialog() {
  const grid = el('worlds-grid');
  grid.innerHTML = '';
  for (const w of WORLDS_ORDER) {
    const card = document.createElement('div');
    card.className = 'world-card';
    card.innerHTML = `<div class="world-card-thumb"><img src="${w.img}" alt="${w.name}" loading="lazy"><span>${w.name}</span></div>`;
    const list = document.createElement('div');
    list.className = 'world-levels-list';
    LEVELS.forEach((lvl, idx) => {
      if (lvl.world !== w.id) return;
      const stars = progress.stars?.[lvl.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-select-btn';
      const heroNames = lvl.heroes.map(h => HERO_META[h].name).join(' · ');
      btn.innerHTML = `
        <span class="level-select-meta">
          <span>${lvl.id} • ${lvl.name}</span>
          <span class="level-select-heroes">${heroNames}</span>
        </span>
        <span class="level-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
      `;
      btn.addEventListener('click', () => {
        worldsDialog.close();
        audio.ensureContext();
        engine.loadLevel(idx);
      });
      list.appendChild(btn);
    });
    card.appendChild(list);
    grid.appendChild(card);
  }
}

// ---------- BUTTONS ----------
if (typeof progress.lastLevel === 'number' && progress.lastLevel >= 0 && progress.lastLevel < LEVELS.length) {
  el('btn-continue').hidden = false;
  el('btn-continue').textContent = `⏩ CONTINUAR (${LEVELS[progress.lastLevel].id})`;
}

el('btn-play').addEventListener('click', () => {
  audio.ensureContext();
  engine.loadLevel(0);
});

el('btn-continue').addEventListener('click', () => {
  audio.ensureContext();
  engine.loadLevel(progress.lastLevel || 0);
});

el('btn-select-world').addEventListener('click', () => {
  populateWorldsDialog();
  worldsDialog.showModal();
});

el('btn-worlds').addEventListener('click', () => {
  populateWorldsDialog();
  worldsDialog.showModal();
});

el('btn-hint').addEventListener('click', () => {
  if (!engine.level) return;
  hintText.textContent = engine.level.hint;
  hintBanner.hidden = !hintBanner.hidden;
});

el('btn-overview').addEventListener('click', () => {
  engine.overview = !engine.overview;
});
function cycleZoom() {
  engine.overview = false;
  const zoom = engine.cycleZoom();
  el('zoom-label').textContent = Math.round(zoom * 100) + '%';
  el('btn-zoom').title = 'Câmera ' + Math.round(zoom * 100) + '% (B)';
  progress.cameraZoomV2 = zoom; saveProgress(progress);
}
// Old saved zoom values were too distant; preserve progress, not the old camera.
if ([1, 1.55, 1.9, 2.3].includes(progress.cameraZoomV2)) {
  engine.zoom = engine.targetZoom = progress.cameraZoomV2;
}
el('zoom-label').textContent = Math.round(engine.targetZoom * 100) + '%';
el('btn-zoom').title = 'Câmera ' + Math.round(engine.targetZoom * 100) + '% (B)';
el('btn-zoom').addEventListener('click', cycleZoom);

el('btn-restart').addEventListener('click', () => {
  if (engine.level) engine.loadLevel(engine.levelIndex);
});

const SVG_AUDIO_ON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>`;
const SVG_AUDIO_OFF = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ff8a8a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#ff8a8a"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

el('btn-audio').addEventListener('click', () => {
  const muted = audio.toggleMute();
  el('audio-icon').innerHTML = muted ? SVG_AUDIO_OFF : SVG_AUDIO_ON;
});

el('btn-help').addEventListener('click', () => helpDialog.showModal());
el('btn-pass-item').addEventListener('click', () => engine.passSelectedItem());
el('btn-use-item').addEventListener('click', () => engine.useSelectedItem());

// Dialog closes
document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => el(btn.dataset.close).close());
});

// Victory / GameOver / Ending actions
el('btn-vic-replay').addEventListener('click', () => {
  victoryDialog.close();
  engine.loadLevel(engine.levelIndex);
});
el('btn-vic-next').addEventListener('click', () => {
  victoryDialog.close();
  engine.loadLevel(engine.levelIndex + 1);
});
el('btn-go-retry').addEventListener('click', () => {
  gameoverDialog.close();
  engine.loadLevel(engine.levelIndex);
});
el('btn-go-worlds').addEventListener('click', () => {
  gameoverDialog.close();
  populateWorldsDialog();
  worldsDialog.showModal();
});
el('btn-end-worlds').addEventListener('click', () => {
  endingDialog.close();
  populateWorldsDialog();
  worldsDialog.showModal();
});
el('btn-end-restart').addEventListener('click', () => {
  endingDialog.close();
  engine.loadLevel(0);
});

// Light-dismiss fallback for browsers without <dialog closedby="any">
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, d) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  document.querySelectorAll('dialog[closedby="any"]').forEach((d) => {
    let downOut = false;
    d.addEventListener('pointerdown', (e) => { downOut = outside(e, d); });
    d.addEventListener('pointerup', (e) => { if (downOut && outside(e, d)) d.close(); });
  });
}

// Clear stale returnValue on close
document.querySelectorAll('dialog').forEach((d) => {
  d.addEventListener('close', () => { d.returnValue = ''; });
});

// ---------- KEYBOARD INPUT ----------
const PREVENT_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Backspace',
]);

window.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  if (engine.state !== 'playing') return;
  if (PREVENT_KEYS.has(e.code)) e.preventDefault();
  audio.ensureContext();
  if (e.repeat && ['KeyH','KeyM','KeyB','Backspace','KeyV'].includes(e.code)) return;
  if (e.code === 'KeyB') { cycleZoom(); return; }
  if (e.code === 'KeyH') {
    if (engine.level) {
      hintText.textContent = engine.level.hint;
      hintBanner.hidden = !hintBanner.hidden;
    }
    return;
  }
  if (e.code === 'KeyM') {
    populateWorldsDialog();
    worldsDialog.showModal();
    return;
  }
  if (e.code === 'Backspace') {
    engine.loadLevel(engine.levelIndex);
    return;
  }
  engine.pressKey(e.code);
});

window.addEventListener('keyup', (e) => {
  engine.releaseKey(e.code);
});

window.addEventListener('blur', clearInput);

// Pause simulation while a dialog is open or a tab is hidden.
function refreshPause() {
  const pause = document.hidden || Boolean(document.querySelector('dialog[open]'));
  if (pause !== engine.pausedByVisibility) {
    clearInput();
    engine.setPaused(pause);
  }
}
document.addEventListener('visibilitychange', refreshPause);
const dialogObserver = new MutationObserver(refreshPause);
document.querySelectorAll('dialog').forEach(d => dialogObserver.observe(d, {attributes:true, attributeFilter:['open']}));

// ---------- MULTI-TOUCH INPUT ----------
const pointerKeys = new Map();
function clearInput() {
  pointerKeys.clear();
  touchControls.querySelectorAll('.touch-btn.is-held').forEach(b => b.classList.remove('is-held'));
  engine.clearKeys();
}
const touchLabels = {
  erik: ['Cabeçada','Turbo','Pular'],
  baleog: ['Espada','Gancho','Braço'],
  olaf: ['Encolher','Gás','Escudo'],
  fang: ['Garras','Investida','Pular'],
  scorch: ['Fogo','Labareda','Voar'],
};
function updateTouchActions(id) {
  if (touchHero === id) return;
  touchHero = id;
  const labels = touchLabels[id];
  if (!labels) return;
  ['KeyF','KeyG','Space'].forEach((key,i) => {
    const btn = touchControls.querySelector('[data-key="'+key+'"]');
    btn.textContent = labels[i];
    btn.setAttribute('aria-label', labels[i]);
  });
}
function updateTouchVisibility() {
  const isTouch = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 820;
  touchControls.hidden = !isTouch || engine.state !== 'playing';
}
window.addEventListener('resize', () => { updateTouchVisibility(); engine.resizeCanvas(); });
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => engine.resizeCanvas()).observe(canvas);
}
touchControls.querySelectorAll('.touch-btn').forEach((btn) => {
  const code = btn.dataset.key;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (engine.pausedByVisibility || engine.state !== 'playing') return;
    audio.ensureContext();
    pointerKeys.set(e.pointerId, code);
    btn.setPointerCapture?.(e.pointerId);
    btn.classList.add('is-held');
    engine.pressKey(code);
  });
  const release = (e) => {
    if (!pointerKeys.has(e.pointerId)) return;
    pointerKeys.delete(e.pointerId);
    if (![...pointerKeys.values()].includes(code)) {
      engine.releaseKey(code); btn.classList.remove('is-held');
    }
  };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
});
// Boot!
engine.startLoop();
