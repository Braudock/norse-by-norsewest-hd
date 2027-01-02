// Core game engine for Norse by Norsewest HD
import {
  TILE, VIEW_W, VIEW_H, GRAVITY, MAX_FALL, GLIDE_FALL,
  HERO_META, WORLD_THEMES, ITEM_NAMES, GAMEOVER_QUIPS,
} from './constants.js?v=5';
import { LEVELS } from './levels.js?v=5';
import { audio } from './audio.js';
import {
  drawHero, drawTile, drawPortal, drawEnemy, drawTomator,
  drawPickup, drawSwitch, drawDoor,
} from './sprites.js?v=5';

export class GameEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cb = callbacks || {};

    this.keys = new Set();
    this.justPressed = new Set();
    this.bgImages = {};
    this.preloadBackgrounds();

    this.state = 'title'; // title | playing | victory | gameover | ending
    this.levelIndex = 0;
    this.level = null;
    this.theme = WORLD_THEMES.transylvania;
    this.grid = [];
    this.rows = 15;
    this.cols = 30;
    this.worldW = this.cols * TILE;
    this.worldH = this.rows * TILE;

    this.heroes = [];
    this.activeIdx = 0;
    this.doors = [];
    this.bridges = [];
    this.switches = [];
    this.plates = [];
    this.platforms = [];
    this.pickups = [];
    this.enemies = [];
    this.projectiles = [];
    this.bombs = [];
    this.particles = [];
    this.floats = [];
    this.ambient = [];
    this.boss = null;
    this.coils = [];
    this.portal = { x: 0, y: 0, active: true };

    this.camX = 0;
    this.camY = 0;
    this.shake = 0;
    this.overview = false;
    this.time = 0;
    this.levelTimer = 0;
    this.kills = 0;
    this.gemsCollected = 0;
    this.gemsTotal = 0;

    this.raf = null;
    this.lastTs = 0;
    this.pausedByVisibility = false;
    this.hudAccum = 0;
    this.simAccum = 0;
    this.zoom = 1.55;
    this.targetZoom = 1.55;
    this.viewW = VIEW_W; this.viewH = VIEW_H;
    this.reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resizeCanvas();
  }

  resizeCanvas() {
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const rect = this.canvas.getBoundingClientRect?.();
    // The logical camera follows the actual canvas aspect instead of fitting
    // a fixed 16:9 picture into a portrait phone (which made heroes tiny).
    const w = rect?.width || VIEW_W, h = rect?.height || VIEW_H;
    const portrait = h > w && w <= 820;
    const units = portrait ? Math.min(1.38, 880 / h) : Math.max(0.8, Math.min(1.6, 720 / h));
    const viewW = w * units, viewH = h * units;
    const backingW = Math.max(1, Math.round(w * dpr)), backingH = Math.max(1, Math.round(h * dpr));
    const changed = this.canvas.width !== backingW || this.canvas.height !== backingH ||
      Math.abs(this.viewW - viewW) > .1 || Math.abs(this.viewH - viewH) > .1;
    this.viewW = viewW; this.viewH = viewH;
    this.pixelRatio = backingW / viewW;
    this.pixelRatioY = backingH / viewH;
    if (changed) {
      this.canvas.width = backingW; this.canvas.height = backingH;
      if (this.heroes.length) this.snapCamera();
    }
  }

  cycleZoom() {
    const modes = [1.55, 1.9, 2.3, 1];
    this.targetZoom = modes[(modes.findIndex(v => Math.abs(v - this.targetZoom) < .01) + 1) % modes.length];
    return this.targetZoom;
  }

  preloadBackgrounds() {
    for (const key of Object.keys(WORLD_THEMES)) {
      const img = new Image();
      img.src = WORLD_THEMES[key].bg;
      this.bgImages[key] = img;
    }
  }

  startLoop() {
    if (this.raf) return;
    this.lastTs = performance.now();
    const tick = (ts) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.1, Math.max(0, rawDt));
      if (!this.pausedByVisibility) {
        this.simAccum += dt;
        // Fixed simulation steps prevent missed collisions on lower-refresh devices.
        const step = 1 / 120;
        while (this.simAccum >= step) {
          this.update(step);
          this.justPressed.clear(); // consume edge-triggered powers once, not per substep
          this.simAccum -= step;
        }
        this.render();
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  setPaused(paused) {
    this.pausedByVisibility = paused;
    this.simAccum = 0;
    this.clearKeys();
    if (!paused) this.lastTs = performance.now();
  }

  pressKey(code) {
    if (!this.keys.has(code)) this.justPressed.add(code);
    this.keys.add(code);
  }

  releaseKey(code) {
    this.keys.delete(code);
  }

  clearKeys() {
    this.keys.clear();
    this.justPressed.clear();
  }

  loadLevel(index) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    this.level = LEVELS[this.levelIndex];
    this.theme = WORLD_THEMES[this.level.world];
    this.grid = this.level.grid.map(r => r.split(''));
    this.rows = this.grid.length;
    this.cols = this.grid[0].length;
    this.worldW = this.cols * TILE;
    this.worldH = this.rows * TILE;

    // Parse spawns
    const spawns = [{ c: 1, r: 12 }, { c: 2, r: 12 }, { c: 3, r: 12 }];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const ch = this.grid[r][c];
        if (ch === '0' || ch === '1' || ch === '2') {
          spawns[Number(ch)] = { c, r };
          this.grid[r][c] = this.level.spawnLadder === Number(ch) ? 'L' : '.';
        }
        if (ch === 'P') this.grid[r][c] = '.';
      }
    }

    this.heroes = this.level.heroes.map((hid, i) => {
      const m = HERO_META[hid];
      const sp = spawns[i] || spawns[0];
      return {
        ...m,
        slot: i,
        hp: m.maxHp,
        x: sp.c * TILE + (TILE - m.w) / 2,
        y: (sp.r + 1) * TILE - m.h,
        vx: 0,
        vy: 0,
        facing: 1,
        grounded: false,
        onLadder: false,
        inWater: false,
        wallTouch: 0,
        wallKick: 0,
        coyote: 0,
        jumpBuf: 0,
        jumpsUsed: 0,
        stamina: 100,
        mini: false,
        shieldUp: false,
        dashTimer: 0,
        attackTimer: 0,
        attackCooldown: 0,
        turboFx: 0,
        gasFx: 0,
        invuln: 0,
        inPortal: false,
        inv: [],
        selInv: 0,
        lastSafeX: sp.c * TILE + (TILE - m.w) / 2,
        lastSafeY: (sp.r + 1) * TILE - m.h,
        arm: hid === 'baleog' ? { active: false, mode: 'idle', x: 0, y: 0, dx: 0, dy: 0, dist: 0, hook: null, angle: 0, angVel: 0, ropeLen: 100 } : null,
      };
    });

    this.activeIdx = 0;
    this.doors = (this.level.doors || []).map(d => ({ ...d, open: false }));
    // Door declarations own their openings. Several maps had a solid wall behind
    // the door sprite, leaving the route blocked even after unlocking it.
    for (const d of this.doors) {
      if (d.x <= 0 || d.x >= this.cols - 1) continue;
      for (let row = d.y; row < d.y + d.h; row++) {
        if (row > 0 && row < this.rows - 1 && this.isSolidTile(this.grid[row][d.x])) this.grid[row][d.x] = '.';
      }
    }
    this.bridges = (this.level.bridges || []).map(b => ({ ...b, open: !!b.open }));
    this.switches = (this.level.switches || []).map(s => ({ ...s, active: false }));
    this.plates = (this.level.plates || []).map(p => ({ ...p, pressed: false }));
    this.platforms = (this.level.platforms || []).map(p => ({
      x1: p.x1 * TILE, y1: p.y1 * TILE,
      x2: p.x2 * TILE, y2: p.y2 * TILE,
      x: p.x1 * TILE, y: p.y1 * TILE,
      prevX: p.x1 * TILE, prevY: p.y1 * TILE,
      w: (p.w || 2) * TILE, h: 16,
      speed: p.speed || 68, dir: 1, t: 0,
    }));
    this.pickups = (this.level.pickups || []).map(p => ({
      ...p,
      x: p.x * TILE + TILE / 2,
      y: p.y * TILE + TILE / 2,
      collected: false,
    }));
    this.enemies = (this.level.enemies || []).map(e => ({
      ...e,
      x: e.x * TILE + 8,
      y: e.y * TILE + (['bat', 'seagull', 'wasp', 'balloon_imp', 'drone', 'ghost'].includes(e.type) ? 10 : 14),
      w: 32,
      h: 32,
      minPx: (e.minX ?? e.x - 2) * TILE,
      maxPx: (e.maxX ?? e.x + 2) * TILE,
      dir: e.dir || 1,
      hp: ['cannon', 'dart_trap', 'confetti_turret', 'laser_turret'].includes(e.type) ? 99 : 2,
      shootTimer: 1.4,
      flash: 0,
      alive: true,
      baseY: e.y * TILE + 12,
    }));

    this.portal = { ...this.level.portal, active: !this.level.boss };
    this.boss = null;
    this.coils = [];
    if (this.level.boss) {
      const b = this.level.boss;
      this.boss = {
        name: b.name,
        x: b.x * TILE,
        y: b.y * TILE,
        w: 84,
        h: 72,
        vx: 140,
        hp: b.hp,
        maxHp: b.hp,
        flash: 0,
        invuln: 0,
        shootTimer: 1.8,
        alive: true,
      };
      this.coils = (b.coils || []).map(c => ({ ...c, activeTimer: 0 }));
    }

    this.projectiles = [];
    this.bombs = [];
    this.particles = [];
    this.floats = [];
    this.initAmbient();
    this.gemsTotal = this.pickups.filter(p => p.kind === 'gem').length;
    this.gemsCollected = 0;
    this.kills = 0;
    this.levelTimer = 0;
    this.overview = false;
    this.state = 'playing';
    this.clearKeys();

    audio.playMusic(this.theme.music);
    this.snapCamera();
    this.cb.onLevelLoaded?.(this.level, this.theme);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  initAmbient() {
    this.ambient = [];
    for (let i = 0; i < 36; i++) {
      this.ambient.push({
        x: Math.random() * this.worldW,
        y: Math.random() * this.worldH,
        r: 1.5 + Math.random() * 3.5,
        vx: (Math.random() - 0.5) * 28,
        vy: -10 - Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  getActiveHero() {
    return this.heroes[this.activeIdx] || this.heroes[0];
  }

  switchHero(idx) {
    if (this.state !== 'playing') return;
    if (idx < 0 || idx >= this.heroes.length) return;
    if (this.heroes[idx].hp <= 0) return;
    this.activeIdx = idx;
    audio.playSwitchHero();
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  cycleHero(delta = 1) {
    for (let step = 1; step <= this.heroes.length; step++) {
      const idx = (this.activeIdx + step * delta + this.heroes.length) % this.heroes.length;
      if (this.heroes[idx].hp > 0) {
        this.switchHero(idx);
        return;
      }
    }
  }

  selectInvSlot(heroIdx, slotIdx) {
    const h = this.heroes[heroIdx];
    if (!h) return;
    h.selInv = Math.max(0, Math.min(Math.max(0, h.inv.length - 1), slotIdx));
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  useSelectedItem() {
    if (this.state !== 'playing') return;
    const h = this.getActiveHero();
    if (!h || h.hp <= 0 || h.inv.length === 0) return;
    const item = h.inv[h.selInv];
    if (!item) return;

    if (item === 'food') {
      if (h.hp < h.maxHp) {
        h.hp++;
        h.inv.splice(h.selInv, 1);
        h.selInv = Math.max(0, h.selInv - 1);
        audio.playPickup(false);
        this.addFloat(h.x + h.w / 2, h.y - 8, '+1 VIDA!', '#44d38a');
        this.spawnBurst(h.x + h.w / 2, h.y + h.h / 2, '#44d38a', 12);
      } else {
        this.addFloat(h.x + h.w / 2, h.y - 8, 'Vida cheia!', '#ffd966');
      }
    } else if (item === 'bomb') {
      h.inv.splice(h.selInv, 1);
      h.selInv = Math.max(0, h.selInv - 1);
      this.bombs.push({
        x: h.x + h.w / 2 + h.facing * 20,
        y: h.y + h.h / 2,
        vx: h.facing * 170,
        vy: -170,
        fuse: 1.05,
      });
      audio.playSwitch();
      this.addFloat(h.x + h.w / 2, h.y - 10, 'BOMBA!', '#ff9633');
    } else {
      this.addFloat(h.x + h.w / 2, h.y - 10, `${ITEM_NAMES[item]} (use na porta!)`, '#ffd966');
    }
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  passSelectedItem() {
    if (this.state !== 'playing') return;
    const h = this.getActiveHero();
    if (!h || h.inv.length === 0) return;
    let best = null;
    let bestDist = 140;
    for (const o of this.heroes) {
      if (o === h || o.hp <= 0 || o.inv.length >= 4) continue;
      const d = Math.hypot((o.x + o.w / 2) - (h.x + h.w / 2), (o.y + o.h / 2) - (h.y + h.h / 2));
      if (d < bestDist) {
        bestDist = d;
        best = o;
      }
    }
    if (!best) {
      this.addFloat(h.x + h.w / 2, h.y - 10, 'Chegue perto de um aliado!', '#ffbe0b');
      return;
    }
    const item = h.inv.splice(h.selInv, 1)[0];
    best.inv.push(item);
    h.selInv = Math.max(0, h.selInv - 1);
    audio.playPickup(false);
    this.addFloat(best.x + best.w / 2, best.y - 10, `Recebeu ${ITEM_NAMES[item]}`, '#4cd4f7');
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  // ---------- TILE HELPERS ----------
  tileAt(c, r) {
    if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return '#';
    return this.grid[r][c];
  }

  isSolidTile(ch) {
    return ch === '#' || ch === 'W' || ch === 'C' || ch === 'f' || ch === 'i';
  }

  isSolidBox(x, y, w, h, ignoreHero = null) {
    const c1 = Math.floor(x / TILE);
    const c2 = Math.floor((x + w - 0.1) / TILE);
    const r1 = Math.floor(y / TILE);
    const r2 = Math.floor((y + h - 0.1) / TILE);
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        if (this.isSolidTile(this.tileAt(c, r))) return true;
      }
    }
    // Closed doors
    for (const d of this.doors) {
      if (d.open) continue;
      if (this.rectOverlap(x, y, w, h, d.x * TILE + 8, d.y * TILE, TILE - 16, d.h * TILE)) return true;
    }
    // Open bridges
    for (const b of this.bridges) {
      if (!b.open) continue;
      if (this.rectOverlap(x, y, w, h, b.x * TILE, b.y * TILE, b.w * TILE, 14)) return true;
    }
    return false;
  }

  rectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  // ---------- UPDATE ----------
  update(dt) {
    this.time += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);

    // Ambient particles always drift
    for (const a of this.ambient) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      if (a.y < 0) { a.y = this.worldH; a.x = Math.random() * this.worldW; }
      if (a.x < 0) a.x = this.worldW;
      if (a.x > this.worldW) a.x = 0;
    }

    if (this.state !== 'playing') {
      this.updateParticles(dt);
      return;
    }

    this.levelTimer += dt;

    // Global hotkeys
    if (this.justPressed.has('Tab') || this.justPressed.has('KeyE')) this.cycleHero(1);
    if (this.justPressed.has('KeyQ')) this.cycleHero(-1);
    if (this.justPressed.has('Digit1')) this.switchHero(0);
    if (this.justPressed.has('Digit2')) this.switchHero(1);
    if (this.justPressed.has('Digit3')) this.switchHero(2);
    if (this.justPressed.has('KeyU') || this.justPressed.has('KeyR')) this.useSelectedItem();
    if (this.justPressed.has('KeyT')) this.passSelectedItem();
    if (this.justPressed.has('KeyV')) this.overview = !this.overview;

    // Update moving platforms
    for (const p of this.platforms) {
      p.prevX = p.x;
      p.prevY = p.y;
      const dist = Math.hypot(p.x2 - p.x1, p.y2 - p.y1) || 1;
      p.t += (p.speed / dist) * dt * p.dir;
      if (p.t >= 1) { p.t = 1; p.dir = -1; }
      if (p.t <= 0) { p.t = 0; p.dir = 1; }
      p.x = p.x1 + (p.x2 - p.x1) * p.t;
      p.y = p.y1 + (p.y2 - p.y1) * p.t;
    }

    // Update heroes
    const active = this.getActiveHero();
    for (const h of this.heroes) {
      if (h.hp <= 0) continue;
      this.updateHero(h, h === active, dt);
    }

    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updateBombs(dt);
    this.updateParticles(dt);
    this.checkPortalVictory();
    this.updateCamera(dt);

    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.cb.onHudUpdate?.(this.getHudSnapshot());
    }
  }

  updateHero(h, isActive, dt) {
    if (h.invuln > 0) h.invuln -= dt;
    if (h.attackTimer > 0) h.attackTimer -= dt;
    if (h.attackCooldown > 0) h.attackCooldown -= dt;
    if (h.dashTimer > 0) h.dashTimer -= dt;
    if (h.turboFx > 0) h.turboFx -= dt;
    if (h.gasFx > 0) h.gasFx -= dt;
    h.wallKick = Math.max(0, h.wallKick - dt);

    const left = isActive && (this.keys.has('ArrowLeft') || this.keys.has('KeyA'));
    const right = isActive && (this.keys.has('ArrowRight') || this.keys.has('KeyD'));
    const up = isActive && (this.keys.has('ArrowUp') || this.keys.has('KeyW'));
    const down = isActive && (this.keys.has('ArrowDown') || this.keys.has('KeyS'));
    if (h.id === 'fang' && !h.grounded) {
      const leftWall = this.isSolidBox(h.x - 3,h.y+4,h.w,h.h-8,h);
      const rightWall = this.isSolidBox(h.x + 3,h.y+4,h.w,h.h-8,h);
      if(leftWall || rightWall) h.wallTouch = rightWall && (!leftWall || h.facing===1) ? 1 : -1;
    }
    const jumpHeld = isActive && (this.keys.has('Space'));
    const jumpJust = isActive && (this.justPressed.has('Space'));
    const act1Just = isActive && (this.justPressed.has('KeyF') || this.justPressed.has('KeyZ') || this.justPressed.has('KeyJ'));
    const act2Just = isActive && (this.justPressed.has('KeyG') || this.justPressed.has('KeyX') || this.justPressed.has('KeyK'));

    // Check water & ladder overlap
    const midX = h.x + h.w / 2;
    const midY = h.y + h.h * 0.55;
    h.inWater = this.tileAt(Math.floor(midX / TILE), Math.floor(midY / TILE)) === '~';
    const onLadderTile = this.tileAt(Math.floor(midX / TILE), Math.floor((h.y + h.h * 0.7) / TILE)) === 'L' ||
      this.tileAt(Math.floor(midX / TILE), Math.floor((h.y + 8) / TILE)) === 'L';

    // Non-swimmers drown/bounce out of water!
    if (h.inWater && !h.canSwim) {
      this.hurtHero(h, 1, 'Só o Erik sabe nadar!');
      h.x = h.lastSafeX;
      h.y = h.lastSafeY;
      h.vx = 0;
      h.vy = 0;
      return;
    }

    // ---- BALEOG BIONIC ARM SWINGING ----
    if (h.id === 'baleog' && h.arm && h.arm.active) {
      if (h.arm.mode === 'swing') {
        const hook = h.arm.hook;
        h.arm.x = hook.x;
        h.arm.y = hook.y;
        const grav = 16;
        h.arm.angVel += (-grav / h.arm.ropeLen) * Math.sin(h.arm.angle) * dt * 20;
        if (left) h.arm.angVel -= 3.2 * dt;
        if (right) h.arm.angVel += 3.2 * dt;
        if (up) h.arm.ropeLen = Math.max(46, h.arm.ropeLen - 120 * dt);
        if (down) h.arm.ropeLen = Math.min(200, h.arm.ropeLen + 120 * dt);
        h.arm.angVel *= Math.pow(0.985, dt * 60);
        h.arm.angle += h.arm.angVel * dt;
        const nx = hook.x + Math.sin(h.arm.angle) * h.arm.ropeLen - h.w / 2;
        const ny = hook.y + Math.cos(h.arm.angle) * h.arm.ropeLen - h.h / 2;
        if (!this.isSolidBox(nx, ny, h.w, h.h, h)) {
          h.x = nx; h.y = ny;
        } else {
          h.arm.angVel *= -0.4;
        }
        h.facing = h.arm.angVel >= 0 ? 1 : -1;
        if (jumpJust || act2Just) {
          h.arm.active = false;
          h.arm.mode = 'idle';
          h.vx = Math.cos(h.arm.angle) * h.arm.angVel * h.arm.ropeLen * 1.15;
          h.wallKick = 0.18;
          h.vy = -340;
          audio.playJump(false);
        }
        this.checkPickupsAndSwitches(h);
        return;
      } else if (h.arm.mode === 'extend' || h.arm.mode === 'retract') {
        const sx = h.x + h.w / 2 + h.facing * 8;
        const sy = h.y + h.h * 0.44;
        const speed = 780;
        if (h.arm.mode === 'extend') {
          h.arm.dist += speed * dt;
          h.arm.x = sx + h.arm.dx * h.arm.dist;
          h.arm.y = sy + h.arm.dy * h.arm.dist;
          // Hook latch?
          const hc = Math.floor(h.arm.x / TILE);
          const hr = Math.floor(h.arm.y / TILE);
          if (this.tileAt(hc, hr) === 'H') {
            h.arm.mode = 'swing';
            h.arm.hook = { x: hc * TILE + TILE / 2, y: hr * TILE + TILE / 2 };
            h.arm.ropeLen = Math.max(58, Math.min(185, Math.hypot(h.x + h.w / 2 - h.arm.hook.x, h.y + h.h / 2 - h.arm.hook.y)));
            h.arm.angle = Math.atan2(h.x + h.w / 2 - h.arm.hook.x, h.y + h.h / 2 - h.arm.hook.y);
            h.arm.angVel = h.facing * 1.4;
            audio.playBionic();
            return;
          }
          // Grab pickups!
          for (const p of this.pickups) {
            if (p.collected) continue;
            if (Math.hypot(p.x - h.arm.x, p.y - h.arm.y) < 28) {
              this.collectPickup(h, p);
              h.arm.mode = 'retract';
            }
          }
          // Toggle switches!
          for (const sw of this.switches) {
            if (sw.kind === 'brazier') continue;
            if (Math.hypot(sw.x * TILE + 24 - h.arm.x, sw.y * TILE + 24 - h.arm.y) < 32) {
              this.toggleSwitch(sw);
              h.arm.mode = 'retract';
            }
          }
          // Hit enemies & boss!
          for (const e of this.enemies) {
            if (!e.alive) continue;
            if (this.rectOverlap(h.arm.x - 12, h.arm.y - 12, 24, 24, e.x, e.y, e.w, e.h)) {
              this.damageEnemy(e, 2);
              h.arm.mode = 'retract';
            }
          }
          if (this.boss && this.boss.alive && this.rectOverlap(h.arm.x - 12, h.arm.y - 12, 24, 24, this.boss.x, this.boss.y, this.boss.w, this.boss.h)) {
            this.damageBoss(1, 'Braço Biônico!');
            h.arm.mode = 'retract';
          }
          if (h.arm.dist >= 280 || this.isSolidTile(this.tileAt(hc, hr))) {
            h.arm.mode = 'retract';
          }
        } else {
          h.arm.dist -= speed * 1.25 * dt;
          if (h.arm.dist <= 0) {
            h.arm.active = false;
            h.arm.mode = 'idle';
          } else {
            h.arm.x = sx + h.arm.dx * h.arm.dist;
            h.arm.y = sy + h.arm.dy * h.arm.dist;
          }
        }
      }
    }

    // ---- HORIZONTAL INPUT ----
    if (h.dashTimer <= 0 && h.wallKick <= 0) {
      const direction = Number(right) - Number(left);
      const targetVx = direction * h.speed;
      if (direction) h.facing = direction;
      // Fast acceleration, deliberate braking, and momentum in the air.
      const accel = h.grounded || h.onLadder ? (direction ? 2700 : 3600) : (direction ? 2100 : 1300);
      h.vx += Math.sign(targetVx - h.vx) * Math.min(Math.abs(targetVx - h.vx), accel * dt);
      if (!isActive) h.vx = 0;
    }

    // ---- LADDER LOGIC ----
    if (onLadderTile && (up || down)) {
      h.onLadder = true;
    }
    if (!onLadderTile) h.onLadder = false;

    if (h.onLadder) {
      h.vy = up ? -175 : down ? 175 : 0;
      h.grounded = false;
      h.stamina = 100;
      h.jumpsUsed = 0;
      if (jumpJust && h.canJump) {
        h.onLadder = false;
        h.vy = h.jumpVel;
        audio.playJump(false);
      }
    } else if (h.inWater && h.canSwim) {
      // Erik swimming freely!
      h.vy = up || jumpHeld ? -195 : down ? 195 : Math.min(80, h.vy + 180 * dt);
      h.jumpsUsed = 0;
    } else {
      // Gravity & Hero Aerial Abilities
      if (h.grounded) {
        h.coyote = 0.14;
        h.jumpsUsed = 0;
        h.stamina = 100;
      } else {
        h.coyote = Math.max(0, h.coyote - dt);
        if (h.id === 'erik' && h.coyote === 0 && h.jumpsUsed === 0) h.jumpsUsed = 1;
      }
      if (jumpJust) h.jumpBuf = 0.15;
      else h.jumpBuf = Math.max(0, h.jumpBuf - dt);

      // Olaf shield up / glide
      if (h.id === 'olaf') {
        if (h.mini) h.shieldUp = false;
        else if (jumpJust) h.shieldUp = !h.shieldUp;
      }

      // Erik jump + Turbo Double Jump
      if (h.id === 'erik') {
        if (h.jumpBuf > 0 && (h.coyote > 0 || h.jumpsUsed < 2)) {
          const isTurbo = h.coyote <= 0 && h.jumpsUsed === 1;
          h.vy = isTurbo ? h.doubleJumpVel : h.jumpVel;
          h.jumpsUsed = isTurbo ? 2 : 1;
          h.coyote = 0;
          h.jumpBuf = 0;
          h.grounded = false;
          if (isTurbo) h.turboFx = 0.35;
          audio.playJump(isTurbo);
          this.spawnBurst(h.x + h.w / 2, h.y + h.h, '#4cd4f7', isTurbo ? 10 : 5);
        }
      }
      // Fang jump + Wall Jump / Wall Climb
      else if (h.id === 'fang') {
        if (h.wallTouch !== 0 && !h.grounded && up) {
          h.vy = -165; // Claw climb up!
        }
        if (h.jumpBuf > 0 && h.coyote > 0) {
          h.vy = h.jumpVel;
          h.coyote = 0;
          h.jumpBuf = 0;
          h.grounded = false;
          audio.playJump(false);
        } else if (jumpJust && h.wallTouch !== 0 && !h.grounded) {
          h.vy = -560;
          h.vx = -h.wallTouch * 300;
          h.wallKick = 0.15;
          h.facing = -h.wallTouch;
          h.jumpBuf = 0;
          audio.playJump(true);
          this.spawnBurst(h.x + h.w / 2, h.y + h.h / 2, '#d8b0ff', 7);
        }
      }
      // Scorch flying with stamina!
      else if (h.id === 'scorch') {
        if (jumpJust && h.stamina >= 15) {
          h.vy = h.jumpVel;
          h.stamina = Math.max(0, h.stamina - 20);
          h.grounded = false;
          audio.playFlap();
          this.spawnBurst(h.x + h.w / 2, h.y + h.h, '#80f09e', 5);
        } else if (jumpHeld && !h.grounded && h.stamina > 0 && h.vy > -80) {
          h.vy -= 1950 * dt;
          h.vy = Math.max(h.vy, -240);
          h.stamina = Math.max(0, h.stamina - 42 * dt);
        }
      }
      // Baleog Space near hook shoots Bionic Arm automatically!
      else if (h.id === 'baleog' && jumpJust) {
        this.fireBionicArm(h, up);
      }

      h.vy += GRAVITY * dt;
      // Gliding limits
      if (h.id === 'olaf' && h.shieldUp && h.vy > GLIDE_FALL) h.vy = GLIDE_FALL;
      if (h.id === 'scorch' && (jumpHeld || h.stamina <= 0) && h.vy > GLIDE_FALL + 15) h.vy = GLIDE_FALL + 15;
      if (h.id === 'fang' && h.wallTouch !== 0 && h.vy > 110 && !up) h.vy = 110;
      if (h.vy > MAX_FALL) h.vy = MAX_FALL;
    }

    // ---- HERO ACTIVE ABILITIES (F & G) ----
    if (act1Just) {
      if (h.id === 'erik' && h.attackCooldown <= 0) {
        h.dashTimer = 0.26;
        h.attackCooldown = 0.42;
        h.vx = h.facing * 435;
        audio.playJump(true);
        this.spawnBurst(h.x + h.w / 2, h.y + h.h / 2, '#ffcb57', 8);
      } else if (h.id === 'baleog' && h.attackCooldown <= 0) {
        h.attackTimer = 0.24;
        h.attackCooldown = 0.32;
        audio.playSword();
        this.meleeAttack(h, 66, 2);
      } else if (h.id === 'olaf') {
        this.toggleOlafShrink(h);
      } else if (h.id === 'fang' && h.attackCooldown <= 0) {
        h.attackTimer = 0.22;
        h.attackCooldown = 0.28;
        audio.playSword();
        this.meleeAttack(h, 58, 2);
      } else if (h.id === 'scorch' && h.attackCooldown <= 0) {
        h.attackTimer = 0.22;
        h.attackCooldown = 0.34;
        audio.playFireball();
        this.projectiles.push({
          from: 'hero',
          kind: 'fireball',
          x: h.x + h.w / 2 + h.facing * 18,
          y: h.y + h.h * 0.42,
          vx: h.facing * 480,
          vy: 0,
          r: 10,
          life: 1.6,
        });
      }
    }

    if (act2Just) {
      if (h.id === 'baleog') {
        this.fireBionicArm(h, up);
      } else if (h.id === 'olaf' && h.attackCooldown <= 0) {
        h.attackCooldown = 0.55;
        h.vy = -445;
        h.gasFx = 0.65;
        h.grounded = false;
        audio.playFart();
        this.spawnBurst(h.x + h.w / 2, h.y + h.h, '#80e866', 12);
        // Break weak floor right below Olaf!
        const c1 = Math.floor((h.x + 2) / TILE);
        const c2 = Math.floor((h.x + h.w - 2) / TILE);
        const br = Math.floor((h.y + h.h + 8) / TILE);
        for (let c = c1; c <= c2; c++) {
          if (this.tileAt(c, br) === 'f') {
            this.grid[br][c] = '.';
            audio.playBreak();
            this.shake = 6;
            this.spawnBurst(c * TILE + 24, br * TILE + 12, '#a3d96c', 14);
            this.addFloat(c * TILE + 24, br * TILE, 'Piso quebrado!', '#a3ff6b');
          }
        }
      } else if (h.id === 'fang' && h.attackCooldown <= 0) {
        h.dashTimer = 0.24;
        h.attackTimer = 0.24;
        h.attackCooldown = 0.5;
        h.vx = h.facing * 380;
        h.vy = -290;
        h.grounded = false;
        audio.playSword();
        this.meleeAttack(h, 64, 2);
      } else if (h.id === 'scorch' && h.attackCooldown <= 0) {
        h.attackTimer = 0.28;
        h.attackCooldown = 0.45;
        audio.playFireball();
        this.meltIceAround(h.x + h.w / 2, h.y + h.h / 2, 74);
        this.meleeAttack(h, 74, 2, true);
      } else if (h.id === 'erik' && h.attackCooldown <= 0) {
        // Alternate dash shortcut on G too
        h.dashTimer = 0.26;
        h.attackCooldown = 0.42;
        h.vx = h.facing * 435;
        audio.playJump(true);
      }
    }

    // Carry a grounded rider with its moving platform (including descending platforms).
    if (h.grounded && h.vy >= 0) {
      const support = this.platforms.find(p => Math.abs(h.y + h.h - p.prevY) < 2 &&
        h.x + h.w > p.prevX + 2 && h.x < p.prevX + p.w - 2);
      if (support) {
        const dx = support.x - support.prevX, dy = support.y - support.prevY;
        if (!this.isSolidBox(h.x + dx, h.y + dy, h.w, h.h, h)) {
          h.x += dx; h.y += dy;
        }
      }
    }
    // ---- MOVE & COLLIDE X ----
    h.wallTouch = 0;
    const nx = h.x + h.vx * dt;
    if (!this.isSolidBox(nx, h.y + 2, h.w, h.h - 4, h)) {
      h.x = nx;
    } else {
      // Erik headbutt / Fang lunge breaks cracked walls!
      if ((h.id === 'erik' && h.dashTimer > 0) || (h.id === 'fang' && h.dashTimer > 0)) {
        const edgeX = h.vx > 0 ? nx + h.w + 2 : nx - 2;
        const wc = Math.floor(edgeX / TILE);
        const r1 = Math.floor((h.y + 4) / TILE);
        const r2 = Math.floor((h.y + h.h - 4) / TILE);
        let broke = false;
        for (let r = r1; r <= r2; r++) {
          if (this.tileAt(wc, r) === 'W') {
            this.grid[r][wc] = '.';
            this.spawnBurst(wc * TILE + 24, r * TILE + 24, '#d9b07a', 14);
            broke = true;
          }
        }
        if (broke) {
          audio.playBreak();
          this.shake = 7;
          this.addFloat(h.x + h.w / 2, h.y - 10, 'CRACK!', '#ffd966');
        } else {
          h.dashTimer = 0;
        }
      }
      if (h.vx > 0) h.wallTouch = 1;
      else if (h.vx < 0) h.wallTouch = -1;
      h.vx = 0;
    }

    // Erik dash / Fang lunge damages enemies along path
    if (h.dashTimer > 0) {
      for (const e of this.enemies) {
        if (e.alive && this.rectOverlap(h.x, h.y, h.w, h.h, e.x, e.y, e.w, e.h)) {
          this.damageEnemy(e, 2);
        }
      }
      if (this.boss && this.boss.alive && this.rectOverlap(h.x, h.y, h.w, h.h, this.boss.x, this.boss.y, this.boss.w, this.boss.h)) {
        this.damageBoss(1, 'Cabeçada Turbo!');
      }
    }

    // ---- MOVE & COLLIDE Y ----
    const prevBottom = h.y + h.h;
    const ny = h.y + h.vy * dt;
    h.grounded = false;

    if (h.vy >= 0) {
      // Check solid floor
      if (this.isSolidBox(h.x + 2, ny, h.w - 4, h.h, h)) {
        h.y = Math.floor((ny + h.h) / TILE) * TILE - h.h;
        h.vy = 0;
        h.grounded = true;
      } else {
        h.y = ny;
        // Raised shield is a one-way teammate platform, not a head-blocking ceiling.
        // This lets a hero jump up through the shield and land on top.
        if (!down) {
          for (const o of this.heroes) {
            if (o === h || o.id !== 'olaf' || !o.shieldUp || o.mini || o.hp <= 0) continue;
            const sx = o.x + o.w / 2 - 26, sy = o.y - 6;
            if (prevBottom <= sy + 2 && h.y + h.h >= sy && h.x + h.w > sx && h.x < sx + 52) {
              h.y = sy - h.h; h.vy = 0; h.grounded = true; break;
            }
          }
        }
        // One-way '=' platforms
        if (!down) {
          const c1 = Math.floor((h.x + 3) / TILE);
          const c2 = Math.floor((h.x + h.w - 3) / TILE);
          const br = Math.floor((h.y + h.h) / TILE);
          if (prevBottom <= br * TILE + 8 && h.y + h.h >= br * TILE) {
            for (let c = c1; c <= c2; c++) {
              if (this.tileAt(c, br) === '=') {
                h.y = br * TILE - h.h;
                h.vy = 0;
                h.grounded = true;
                break;
              }
            }
          }
        }
        // Moving platforms
        for (const p of this.platforms) {
          if (prevBottom <= p.prevY + 12 && h.y + h.h >= p.y && h.x + h.w > p.x && h.x < p.x + p.w) {
            h.y = p.y - h.h;
            // Horizontal carry is applied before movement when already standing.
            h.vy = 0;
            h.grounded = true;
          }
        }
      }
    } else {
      // Moving upward — check ceiling
      if (this.isSolidBox(h.x + 2, ny, h.w - 4, h.h, h)) {
        // Erik turbo jump shatters cracked ceiling 'C'!
        if (h.id === 'erik') {
          const hc = Math.floor((h.x + h.w / 2) / TILE);
          const hr = Math.floor((ny - 2) / TILE);
          if (this.tileAt(hc, hr) === 'C') {
            this.grid[hr][hc] = '.';
            audio.playBreak();
            this.shake = 6;
            this.spawnBurst(hc * TILE + 24, hr * TILE + 24, '#4cd4f7', 14);
            this.addFloat(hc * TILE + 24, hr * TILE, 'Teto quebrado!', '#4cd4f7');
          }
        }
        h.vy = 0;
      } else {
        h.y = ny;
      }
    }

    // Clamp bounds
    h.x = Math.max(0, Math.min(this.worldW - h.w, h.x));
    h.y = Math.max(0, Math.min(this.worldH - h.h, h.y));

    // Check Spring pad!
    const sc = Math.floor((h.x + h.w / 2) / TILE);
    const sr = Math.floor((h.y + h.h - 4) / TILE);
    if (this.tileAt(sc, sr) === 'S' && h.vy >= -50) {
      h.vy = -730;
      h.grounded = false;
      audio.playSpring();
      this.spawnBurst(sc * TILE + 24, sr * TILE + 12, '#ffd966', 10);
    }

    // Check Spikes!
    if (this.tileAt(sc, sr) === '^' && h.invuln <= 0) {
      this.hurtHero(h, 1, 'Ai! Espinhos!');
      h.vy = -380;
    } else if (h.grounded && !h.inWater && this.tileAt(sc, sr) !== '^') {
      h.lastSafeX = h.x;
      h.lastSafeY = h.y;
    }

    this.checkPickupsAndSwitches(h);
  }

  toggleOlafShrink(h) {
    if (!h.mini) {
      h.y += (h.h - h.miniH);
      h.x += (h.w - h.miniW) / 2;
      h.shieldUp = false;
      h.w = h.miniW;
      h.h = h.miniH;
      h.mini = true;
      audio.playShrink(true);
      this.spawnBurst(h.x + h.w / 2, h.y + h.h / 2, '#79b8ff', 8);
    } else {
      // Check room above before growing!
      const growH = HERO_META.olaf.h;
      const growW = HERO_META.olaf.w;
      const ny = h.y - (growH - h.h);
      const nx = h.x - (growW - h.w) / 2;
      if (this.isSolidBox(nx, ny, growW, growH - 0.1, h)) {
        this.addFloat(h.x + h.w / 2, h.y - 8, 'Sem espaço!', '#ffbe0b');
        return;
      }
      h.y = ny;
      h.x = nx;
      h.w = growW;
      h.h = growH;
      h.mini = false;
      audio.playShrink(false);
      this.spawnBurst(h.x + h.w / 2, h.y + h.h / 2, '#ffd966', 8);
    }
  }

  fireBionicArm(h, aimUp) {
    if (!h.arm || h.arm.active) return;
    // Auto-target nearest golden hook within 255px!
    let bestHook = null;
    let bestDist = 265;
    const sx = h.x + h.w / 2;
    const sy = h.y + h.h * 0.44;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c] !== 'H') continue;
        const hx = c * TILE + TILE / 2;
        const hy = r * TILE + TILE / 2;
        const d = Math.hypot(hx - sx, hy - sy);
        if (d < bestDist) {
          let clear = true;
          for (let t=12; t<d-12; t+=12) {
            const cx=Math.floor((sx+(hx-sx)*t/d)/TILE),cy=Math.floor((sy+(hy-sy)*t/d)/TILE);
            if (this.isSolidTile(this.tileAt(cx,cy))) {clear=false;break;}
          }
          if (clear) {bestDist=d;bestHook={x:hx,y:hy};}
        }
      }
    }
    let dx = h.facing, dy = aimUp ? -1 : 0;
    if (bestHook) {
      const d = Math.hypot(bestHook.x - sx, bestHook.y - sy) || 1;
      dx = (bestHook.x - sx) / d;
      dy = (bestHook.y - sy) / d;
      if (dx !== 0) h.facing = dx > 0 ? 1 : -1;
    } else {
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
    }
    h.arm.active = true;
    h.arm.mode = 'extend';
    h.arm.dist = 12;
    h.arm.dx = dx;
    h.arm.dy = dy;
    h.arm.x = sx;
    h.arm.y = sy;
    audio.playBionic();
  }

  meleeAttack(h, range, dmg, isFire = false) {
    const ax = h.facing > 0 ? h.x + h.w - 4 : h.x - range + 4;
    const ay = h.y + 4;
    for (const e of this.enemies) {
      if (e.alive && this.rectOverlap(ax, ay, range, h.h - 8, e.x, e.y, e.w, e.h)) {
        this.damageEnemy(e, dmg);
      }
    }
    if (this.boss && this.boss.alive && this.rectOverlap(ax, ay, range, h.h - 8, this.boss.x, this.boss.y, this.boss.w, this.boss.h)) {
      this.damageBoss(1, isFire ? 'Labareda!' : h.id === 'baleog' ? 'Espada!' : 'Garras!');
    }
    for (const sw of this.switches) {
      if (sw.kind === 'brazier' && !isFire) continue;
      if (this.rectOverlap(ax, ay, range, h.h - 8, sw.x * TILE, sw.y * TILE, TILE, TILE)) {
        this.toggleSwitch(sw);
      }
    }
  }

  meltIceAround(cx, cy, radius) {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c] === 'i') {
          if (Math.hypot(c * TILE + 24 - cx, r * TILE + 24 - cy) < radius) {
            this.grid[r][c] = '.';
            audio.playBreak();
            this.spawnBurst(c * TILE + 24, r * TILE + 24, '#8fe8ff', 14);
            this.addFloat(c * TILE + 24, r * TILE, 'Derretido!', '#ff9633');
          }
        }
      }
    }
  }

  checkPickupsAndSwitches(h) {
    // Pickups
    for (const p of this.pickups) {
      if (p.collected) continue;
      if (this.rectOverlap(h.x - 4, h.y - 4, h.w + 8, h.h + 8, p.x - 16, p.y - 16, 32, 32)) {
        this.collectPickup(h, p);
      }
    }
    // Auto-unlock doors if ANY hero has matching key
    for (const d of this.doors) {
      if (d.open) continue;
      if (d.requires && d.requires.startsWith('key_')) {
        if (this.rectOverlap(h.x - 18, h.y, h.w + 36, h.h, d.x * TILE, d.y * TILE, TILE, d.h * TILE)) {
          const holder = this.heroes.find(o => o.hp > 0 && o.inv.includes(d.requires));
          if (holder) {
            const idx = holder.inv.indexOf(d.requires);
            holder.inv.splice(idx, 1);
            holder.selInv = Math.max(0, holder.selInv - 1);
            d.open = true;
            audio.playDoor();
            this.spawnBurst(d.x * TILE + 24, d.y * TILE + d.h * 24, '#ffd966', 18);
            this.addFloat(d.x * TILE + 24, d.y * TILE, 'PORTA ABERTA!', '#44d38a');
          }
        }
      }
    }
    // Lever auto-toggle on touching if pressing Up/F/G or just walking into it once?
    for (const sw of this.switches) {
      if (sw.kind === 'brazier') continue;
      if (this.rectOverlap(h.x, h.y, h.w, h.h, sw.x * TILE + 6, sw.y * TILE + 6, TILE - 12, TILE - 6)) {
        if (!sw.active) this.toggleSwitch(sw);
        else if (h === this.getActiveHero() && (this.justPressed.has('ArrowUp') || this.justPressed.has('KeyW'))) {
          const coil=this.coils.find(c=>c.id===sw.target);
          if(coil && coil.activeTimer<=0) this.toggleSwitch(sw);
        }
      }
    }
  }

  collectPickup(h, p) {
    if (p.kind === 'gem') {
      p.collected = true;
      this.gemsCollected++;
      audio.playPickup(true);
      this.spawnBurst(p.x, p.y, '#4be8ff', 14);
      this.addFloat(p.x, p.y - 12, '💎 GEMA!', '#4be8ff');
    } else if (p.kind === 'food' && h.hp < h.maxHp) {
      p.collected = true;
      h.hp++;
      audio.playPickup(false);
      this.addFloat(p.x, p.y - 12, '+1 VIDA!', '#44d38a');
    } else if (h.inv.length < 4) {
      p.collected = true;
      h.inv.push(p.kind);
      audio.playPickup(false);
      this.spawnBurst(p.x, p.y, '#ffd966', 8);
      this.addFloat(p.x, p.y - 12, ITEM_NAMES[p.kind] || p.kind, '#ffd966');
    }
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  toggleSwitch(sw) {
    sw.active = !sw.active;
    audio.playSwitch();
    this.addFloat(sw.x * TILE + 24, sw.y * TILE, sw.label ? `${sw.label} ATIVADA!` : 'ATIVADO!', '#44d38a');
    this.spawnBurst(sw.x * TILE + 24, sw.y * TILE + 18, sw.kind === 'brazier' ? '#ff9633' : '#44d38a', 14);

    // Open target doors & bridges (allow react_br1 -> also react_br2 + react_gold)
    for (const d of this.doors) {
      if (d.id === sw.target || d.requires === sw.id) {
        d.open = true;
        audio.playDoor();
        this.spawnBurst(d.x * TILE + 24, d.y * TILE + 30, '#4cd4f7', 16);
      }
    }
    for (const b of this.bridges) {
      if (b.id === sw.target || b.requires === sw.id) {
        b.open = true;
        audio.playDoor();
      }
    }
    // Boss Tesla Coils!
    for (const c of this.coils) {
      if (c.id === sw.target) {
        c.activeTimer = 8.5;
        this.addFloat(c.x * TILE + 24, c.y * TILE - 16, '⚡ BOBINA ATIVA!', '#4cd4f7');
        this.shake = 5;
      }
    }
  }

  updateEnemies(dt) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.flash > 0) e.flash -= dt;
      e.shieldCooldown = Math.max(0,(e.shieldCooldown || 0) - dt);

      const isShooter = ['cannon', 'dart_trap', 'confetti_turret', 'laser_turret', 'ghost'].includes(e.type);
      const isFlyer = ['bat', 'seagull', 'wasp', 'balloon_imp', 'drone'].includes(e.type);

      if (isFlyer) {
        e.x += e.dir * 82 * dt;
        e.y = e.baseY + Math.sin(this.time * 4 + e.minPx) * 18;
        if (e.x <= e.minPx) { e.x = e.minPx; e.dir = 1; }
        if (e.x >= e.maxPx) { e.x = e.maxPx; e.dir = -1; }
      } else if (!['cannon', 'dart_trap', 'confetti_turret', 'laser_turret'].includes(e.type)) {
        e.x += e.dir * 66 * dt;
        if (e.x <= e.minPx) { e.x = e.minPx; e.dir = 1; }
        if (e.x >= e.maxPx) { e.x = e.maxPx; e.dir = -1; }
      }

      if (isShooter) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = e.shootRate || 2.6;
          this.projectiles.push({
            from: 'enemy',
            kind: e.type === 'laser_turret' ? 'laser' : e.type === 'ghost' ? 'orb' : 'ball',
            x: e.x + e.w / 2 + e.dir * 18,
            y: e.y + e.h / 2,
            vx: e.dir * (e.type === 'laser_turret' ? 350 : 250),
            vy: 0,
            r: e.type === 'laser_turret' ? 7 : 8,
            life: 3.2,
          });
        }
      }

      // Enemy contact with heroes
      for (const h of this.heroes) {
        if (h.hp <= 0 || h.invuln > 0) continue;
        if (this.rectOverlap(h.x, h.y, h.w, h.h, e.x + 2, e.y + 2, e.w - 4, e.h - 4)) {
          // Olaf blocks frontal enemy!
          const fromFront = (h.facing === 1 && e.x >= h.x) || (h.facing === -1 && e.x <= h.x);
          if (h.id === 'olaf' && !h.shieldUp && fromFront) {
            if (e.shieldCooldown <= 0) {
              e.dir = h.facing;
              e.shieldCooldown = .28;
              audio.playShield();
              this.spawnBurst(h.x + h.w / 2 + h.facing * 18, h.y + h.h / 2, '#ffd966', 6);
            }
          } else {
            this.hurtHero(h, 1);
            h.vy = -260;
          }
        }
      }
    }
  }

  updateBoss(dt) {
    const b = this.boss;
    if (!b || !b.alive) return;
    if (b.flash > 0) b.flash -= dt;
    if (b.invuln > 0) b.invuln -= dt;

    // Update coils
    for (const c of this.coils) {
      if (c.activeTimer > 0) {
        c.activeTimer -= dt;
        const cx = c.x * TILE + 24;
        const cy = c.y * TILE + 24;
        if (b.invuln <= 0 && Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy) < 92) {
          this.damageBoss(1, 'ELETROCUTADO! ⚡');
          c.activeTimer = 0;
        }
      }
    }

    // Patrol horizontally across the arena
    const speedMult = b.hp === 3 ? 1 : b.hp === 2 ? 1.35 : 1.75;
    b.x += b.vx * speedMult * dt;
    if (b.x < TILE * 4) { b.x = TILE * 4; b.vx = Math.abs(b.vx); }
    if (b.x + b.w > TILE * 26) { b.x = TILE * 26 - b.w; b.vx = -Math.abs(b.vx); }
    b.y = TILE * 4.5 + Math.sin(this.time * 2.1 * speedMult) * 58;

    // Shoot telegraphed plasma orbs toward active hero
    b.shootTimer -= dt;
    if (b.shootTimer <= 0) {
      b.shootTimer = Math.max(1.3, 2.5 - (3 - b.hp) * 0.45);
      const tgt = this.getActiveHero();
      if (tgt) {
        const sx = b.x + b.w / 2, sy = b.y + b.h / 2;
        const dx = tgt.x + tgt.w / 2 - sx, dy = tgt.y + tgt.h / 2 - sy;
        const len = Math.hypot(dx, dy) || 1;
        this.projectiles.push({
          from: 'enemy', kind: 'plasma',
          x: sx, y: sy, vx: (dx / len) * 290, vy: (dy / len) * 290, r: 10, life: 4,
        });
      }
    }
  }

  damageEnemy(e, dmg) {
    if (!e.alive || e.hp > 50) return;
    e.hp -= dmg;
    e.flash = 0.2;
    audio.playEnemyHit();
    this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#ffbe0b', 10);
    if (e.hp <= 0) {
      e.alive = false;
      this.kills++;
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#ffffff', 16);
      this.addFloat(e.x + e.w / 2, e.y, 'Derrotado!', '#ffd966');
    }
  }

  damageBoss(dmg, reason) {
    const b = this.boss;
    if (!b || !b.alive || b.invuln > 0) return;
    b.hp -= dmg;
    b.flash = 0.5;
    b.invuln = 1.4;
    this.shake = 10;
    audio.playExplosion();
    this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#4cd4f7', 24);
    this.addFloat(b.x + b.w / 2, b.y - 10, reason, '#ffd966');
    if (b.hp <= 0) {
      b.alive = false;
      this.kills++;
      this.portal.active = true;
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#ffd966', 45);
      audio.playVictory();
      this.addFloat(b.x + b.w / 2, b.y, 'TOMATOR DERROTADO! ENTRE NO PORTAL!', '#44d38a');
    }
  }

  hurtHero(h, dmg, customMsg = null) {
    if (h.invuln > 0 || h.hp <= 0) return;
    h.hp -= dmg;
    h.invuln = 1.25;
    this.shake = 7;
    audio.playHurt();
    this.spawnBurst(h.x + h.w / 2, h.y + h.h / 2, '#ff5c5c', 12);
    if (customMsg) this.addFloat(h.x + h.w / 2, h.y - 12, customMsg, '#ff7373');
    if (h.hp <= 0) {
      this.state = 'gameover';
      audio.stopMusic();
      audio.playGameOver();
      const quip = GAMEOVER_QUIPS[Math.floor(Math.random() * GAMEOVER_QUIPS.length)];
      this.cb.onGameOver?.(h, quip);
    }
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      const c = Math.floor(pr.x / TILE);
      const r = Math.floor(pr.y / TILE);

      if (pr.life <= 0 || this.isSolidTile(this.tileAt(c, r))) {
        if (pr.from === 'hero' && pr.kind === 'fireball' && this.tileAt(c, r) === 'i') {
          this.grid[r][c] = '.';
          audio.playBreak();
          this.spawnBurst(c * TILE + 24, r * TILE + 24, '#8fe8ff', 14);
          this.addFloat(c * TILE + 24, r * TILE, 'Derretido!', '#ff9633');
        }
        this.spawnBurst(pr.x, pr.y, pr.kind === 'fireball' ? '#ff9633' : '#6cf7ff', 6);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.from === 'hero') {
        // Ignite braziers!
        for (const sw of this.switches) {
          if (sw.kind === 'brazier' && !sw.active && Math.hypot(sw.x * TILE + 24 - pr.x, sw.y * TILE + 24 - pr.y) < 32) {
            this.toggleSwitch(sw);
            pr.life = 0;
          }
        }
        for (const e of this.enemies) {
          if (e.alive && this.rectOverlap(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, e.x, e.y, e.w, e.h)) {
            this.damageEnemy(e, 2);
            pr.life = 0;
          }
        }
        if (this.boss && this.boss.alive && this.rectOverlap(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, this.boss.x, this.boss.y, this.boss.w, this.boss.h)) {
          this.damageBoss(1, 'Bola de Fogo!');
          pr.life = 0;
        }
      } else {
        // Enemy projectile vs Heroes (Olaf's shield blocks!)
        for (const h of this.heroes) {
          if (h.hp <= 0) continue;
          if (this.rectOverlap(pr.x - pr.r, pr.y - pr.r, pr.r * 2, pr.r * 2, h.x, h.y, h.w, h.h)) {
            const blockedFront = h.id === 'olaf' && !h.shieldUp && ((h.facing === 1 && pr.vx < 0) || (h.facing === -1 && pr.vx > 0));
            const blockedTop = h.id === 'olaf' && h.shieldUp && pr.vy > 0;
            if (blockedFront || blockedTop) {
              audio.playShield();
              this.spawnBurst(pr.x, pr.y, '#ffd966', 10);
              this.addFloat(h.x + h.w / 2, h.y - 10, 'BLOQUEADO!', '#ffd966');
            } else {
              this.hurtHero(h, 1);
            }
            pr.life = 0;
            break;
          }
        }
      }
      if (pr.life <= 0) this.projectiles.splice(i, 1);
    }
  }

  updateBombs(dt) {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const bm = this.bombs[i];
      bm.vy += 850 * dt;
      if (!this.isSolidBox(bm.x + bm.vx * dt - 8, bm.y - 8, 16, 16)) bm.x += bm.vx * dt;
      else bm.vx *= -0.4;
      if (!this.isSolidBox(bm.x - 8, bm.y + bm.vy * dt - 8, 16, 16)) bm.y += bm.vy * dt;
      else { bm.vy = 0; bm.vx *= 0.65; }
      bm.fuse -= dt;
      if (bm.fuse <= 0) {
        audio.playExplosion();
        this.shake = 10;
        this.spawnBurst(bm.x, bm.y, '#ff9633', 28);
        // Destroy breakable tiles in blast radius!
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const ch = this.grid[r][c];
            if ((ch === 'W' || ch === 'f' || ch === 'i' || ch === 'C') && Math.hypot(c * TILE + 24 - bm.x, r * TILE + 24 - bm.y) < 96) {
              this.grid[r][c] = '.';
              this.spawnBurst(c * TILE + 24, r * TILE + 24, '#ffd966', 10);
            }
          }
        }
        for (const e of this.enemies) {
          if (e.alive && Math.hypot(e.x + e.w / 2 - bm.x, e.y + e.h / 2 - bm.y) < 105) {
            this.damageEnemy(e, 4);
          }
        }
        if (this.boss && this.boss.alive && Math.hypot(this.boss.x + this.boss.w / 2 - bm.x, this.boss.y + this.boss.h / 2 - bm.y) < 130) {
          this.damageBoss(1, 'BOOM! BOMBA!');
        }
        this.bombs.splice(i, 1);
      }
    }
  }

  checkPortalVictory() {
    if (!this.portal.active) return;
    const px = this.portal.x * TILE + TILE / 2;
    const py = this.portal.y * TILE + TILE / 2;
    let count = 0;
    for (const h of this.heroes) {
      if (h.hp <= 0) continue;
      const dist = Math.hypot(h.x + h.w / 2 - px, h.y + h.h / 2 - py);
      const wasIn = h.inPortal;
      h.inPortal = dist < 56;
      if (h.inPortal && !wasIn) {
        audio.playPortalEnter();
        this.addFloat(px, py - 46, `${h.name} no portal!`, '#44d38a');
      }
      if (h.inPortal) count++;
    }
    if (count === this.heroes.length) {
      audio.stopMusic();
      audio.playVictory();
      const stars = 1 + (this.gemsCollected >= this.gemsTotal ? 1 : 0) + (this.levelTimer <= this.level.parTime ? 1 : 0);
      if (this.levelIndex === LEVELS.length - 1) {
        this.state = 'ending';
        this.cb.onEnding?.({ time: this.levelTimer, gems: this.gemsCollected, gemsTotal: this.gemsTotal, kills: this.kills, stars });
      } else {
        this.state = 'victory';
        this.cb.onVictory?.({ level: this.level, time: this.levelTimer, gems: this.gemsCollected, gemsTotal: this.gemsTotal, kills: this.kills, stars });
      }
    }
  }

  // ---------- FX ----------
  spawnBurst(x, y, color, count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 50 + Math.random() * 190;
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        r: 2.5 + Math.random() * 4, color, life: 0.35 + Math.random() * 0.35, maxLife: 0.7,
      });
    }
  }

  addFloat(x, y, text, color = '#fff') {
    this.floats.push({ x, y, text, color, life: 1.3 });
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 280 * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.y -= 36 * dt;
      f.life -= dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  // ---------- CAMERA ----------
  cameraTarget() {
    const h = this.getActiveHero();
    const vw = this.viewW / this.zoom, vh = this.viewH / this.zoom;
    if (!h) return { x: 0, y: 0 };
    const lead = Math.max(-48, Math.min(48, h.vx * 0.16));
    return {
      x: Math.max(0, Math.min(this.worldW - vw, h.x + h.w / 2 - vw / 2 + lead)),
      y: Math.max(0, Math.min(this.worldH - vh, h.y + h.h / 2 - vh * 0.53)),
    };
  }

  snapCamera() {
    const target = this.cameraTarget();
    this.camX = target.x; this.camY = target.y;
  }

  updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 9);
    this.zoom += (this.targetZoom - this.zoom) * k;
    const target = this.cameraTarget();
    this.camX += (target.x - this.camX) * k;
    this.camY += (target.y - this.camY) * k;
    this.camX = Math.max(0, Math.min(this.worldW - this.viewW / this.zoom, this.camX));
    this.camY = Math.max(0, Math.min(this.worldH - this.viewH / this.zoom, this.camY));
  }

  // ---------- RENDER ----------
  render() {
    const ctx = this.ctx;
    const {viewW, viewH} = this;
    ctx.setTransform(this.pixelRatio || 1, 0, 0, this.pixelRatioY || 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.clearRect(0, 0, viewW, viewH);

    // Paint HD world background with subtle parallax
    const img = this.bgImages[this.theme.id];
    if (img && img.complete && img.naturalWidth > 0) {
      const px = -(this.camX / Math.max(1, this.worldW - this.viewW / this.zoom)) * 80;
      const cover = Math.max((viewW + 100) / img.naturalWidth, (viewH + 20) / img.naturalHeight);
      const iw = img.naturalWidth * cover, ih = img.naturalHeight * cover;
      ctx.drawImage(img, (viewW - iw) / 2 + px + 40, (viewH - ih) / 2, iw, ih);
    } else {
      ctx.fillStyle = '#0e1624';
      ctx.fillRect(0, 0, viewW, viewH);
    }
    ctx.fillStyle = this.theme.tint;
    ctx.fillRect(0, 0, viewW, viewH);

    if (this.state === 'title') return;

    ctx.save();
    if (this.overview) {
      const scale = Math.min(viewW / this.worldW, viewH / this.worldH);
      const ox = (viewW - this.worldW * scale) / 2;
      const oy = (viewH - this.worldH * scale) / 2;
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
    } else {
      const sx = this.shake > 0 && !this.reduceMotion ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake > 0 && !this.reduceMotion ? (Math.random() - 0.5) * this.shake : 0;
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-this.camX - sx, -this.camY - sy);
    }

    // Ambient atmosphere
    for (const a of this.ambient) {
      ctx.fillStyle = this.theme.ambientParticle === 'confetti'
        ? ['#ff6ba9', '#ffe066', '#4cd4f7'][Math.floor(a.phase * 10) % 3]
        : this.theme.ambientParticle === 'firefly'
          ? 'rgba(180, 255, 130, 0.55)'
          : 'rgba(220, 240, 255, 0.28)';
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
    }

    // Tiles
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const ch = this.grid[r][c];
        if (ch !== '.') drawTile(ctx, ch, c, r, this.theme, this.time, this.tileAt(c, r - 1) !== '#');
      }
    }

    // Bridges
    for (const b of this.bridges) {
      const x = b.x * TILE, y = b.y * TILE, w = b.w * TILE;
      if (b.open) {
        ctx.fillStyle = b.color === 'gold' ? '#e8b84b' : '#4cd4f7';
        ctx.fillRect(x, y, w, 14);
        ctx.strokeStyle = '#18202c'; ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, 14);
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.setLineDash([6, 6]);
        ctx.strokeRect(x + 2, y + 2, w - 4, 10);
        ctx.setLineDash([]);
      }
    }

    // Moving platforms
    for (const p of this.platforms) {
      ctx.fillStyle = '#3a4f6e';
      ctx.strokeStyle = '#ffd966';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 6); ctx.fill(); ctx.stroke();
    }

    // Doors
    for (const d of this.doors) drawDoor(ctx, d);

    // Switches & Braziers
    for (const sw of this.switches) drawSwitch(ctx, sw, this.time);

    // Boss Electric Coils (detailed Tesla pylons!)
    for (const c of this.coils) {
      const cx = c.x * TILE + 24;
      const cy = c.y * TILE + 24;
      const active = c.activeTimer > 0;
      ctx.save();
      // Support struts
      ctx.fillStyle = '#253145';
      ctx.strokeStyle = '#687e9e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 10, cy - 2, 20, 32, 4);
      ctx.fill(); ctx.stroke();
      // Copper/cyan coil rings
      for (let i = 0; i < 3; i++) {
        const ry = cy + 6 + i * 7;
        ctx.fillStyle = active ? '#5ef2ff' : '#c48a3a';
        ctx.fillRect(cx - 15 + i * 1.5, ry, 30 - i * 3, 4);
      }
      // Base mount
      ctx.fillStyle = '#1b2434';
      ctx.beginPath();
      ctx.roundRect(cx - 18, cy + 26, 36, 9, 3);
      ctx.fill();
      // Glowing torus crown orb
      const pulse = active ? 22 + Math.sin(this.time * 28) * 5 : 13 + Math.sin(this.time * 4) * 2;
      const g = ctx.createRadialGradient(cx, cy - 8, 2, cx, cy - 8, pulse);
      if (active) {
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.4, '#4ce8ff');
        g.addColorStop(1, 'rgba(76, 212, 247, 0)');
      } else {
        g.addColorStop(0, '#8ad9ff');
        g.addColorStop(0.5, 'rgba(76, 175, 220, 0.35)');
        g.addColorStop(1, 'rgba(76, 175, 220, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy - 8, pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = active ? '#e6fcff' : '#4a6485';
      ctx.strokeStyle = active ? '#4cd4f7' : '#d9a441';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, cy - 8, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (active) {
        // Crackling lightning arc ring
        ctx.strokeStyle = '#d9fcff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.45) {
          const rad = 28 + Math.sin(a * 5 + this.time * 40) * 6;
          const px = cx + Math.cos(a) * rad;
          const py = cy - 8 + Math.sin(a) * rad;
          if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.font = 'bold 14px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#091a26';
        ctx.fillText('⚡', cx, cy - 3);
      } else {
        ctx.font = 'bold 11px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe58f';
        ctx.fillText('⚡', cx, cy - 4);
      }
      ctx.restore();
    }

    // Portal
    const insideCount = this.heroes.filter(h => h.inPortal && h.hp > 0).length;
    if (this.portal.active) {
      drawPortal(ctx, this.portal.x, this.portal.y, this.time, insideCount, this.heroes.length);
    } else {
      ctx.save();
      ctx.globalAlpha = 0.28;
      drawPortal(ctx, this.portal.x, this.portal.y, this.time, 0, this.heroes.length);
      ctx.restore();
    }

    // Pickups
    for (const p of this.pickups) {
      if (!p.collected) drawPickup(ctx, p, this.time);
    }

    // Enemies
    for (const e of this.enemies) {
      if (e.alive) drawEnemy(ctx, e, this.time);
    }

    // Boss Tomator
    if (this.boss && this.boss.alive) drawTomator(ctx, this.boss, this.time);

    // Heroes (draw inactive first, active on top!)
    const active = this.getActiveHero();
    for (const h of this.heroes) {
      if (h !== active && h.hp > 0) drawHero(ctx, h, this.time, false);
    }
    if (active && active.hp > 0) drawHero(ctx, active, this.time, true);

    // Projectiles
    for (const pr of this.projectiles) {
      ctx.save();
      if (pr.kind === 'fireball') {
        ctx.fillStyle = '#ff9633';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff27a';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, 6, 0, Math.PI * 2); ctx.fill();
      } else if (pr.kind === 'laser' || pr.kind === 'plasma') {
        ctx.fillStyle = pr.kind === 'plasma' ? '#ff5ef7' : '#4cd4f7';
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#2c3038';
        ctx.strokeStyle = '#ffcb57'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    // Bombs
    for (const bm of this.bombs) {
      ctx.fillStyle = '#1b1f29';
      ctx.beginPath(); ctx.arc(bm.x, bm.y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = Math.floor(bm.fuse * 12) % 2 === 0 ? '#ff4a4a' : '#ffe066';
      ctx.beginPath(); ctx.arc(bm.x, bm.y - 10, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // Particles & floating text
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = '700 15px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    for (const f of this.floats) {
      ctx.globalAlpha = Math.min(1, f.life * 1.4);
      ctx.fillStyle = '#090d16';
      ctx.fillText(f.text, f.x + 1.5, f.y + 1.5);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Subtle cinematic vignette after world render: maintains puzzle readability.
    const vignette = ctx.createRadialGradient(viewW/2, viewH/2, viewH * .27, viewW/2, viewH/2, viewW * .66);
    vignette.addColorStop(0, 'rgba(4,8,17,0)');
    vignette.addColorStop(1, 'rgba(4,8,17,0.36)');
    ctx.fillStyle = vignette; ctx.fillRect(0, 0, viewW, viewH);

    // Off-screen indicators when not in overview mode
    if (!this.overview) {
      for (const h of this.heroes) {
        if (h === active || h.hp <= 0) continue;
        const sx = (h.x + h.w / 2 - this.camX) * this.zoom;
        const sy = (h.y + h.h / 2 - this.camY) * this.zoom;
        if (sx < 16 || sx > viewW - 16 || sy < 16 || sy > viewH - 16) {
          const edgeX = Math.max(40, Math.min(viewW - 40, sx));
          const ey = Math.max(32, Math.min(viewH - 32, sy));
          ctx.fillStyle = 'rgba(14, 21, 35, 0.88)';
          ctx.strokeStyle = h.color; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(edgeX - 28, ey - 14, 56, 28, 12); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 12px Fredoka, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(sx < 16 ? `◀ ${h.name}` : sx > viewW - 16 ? `${h.name} ▶` : sy < 16 ? `▲ ${h.name}` : `▼ ${h.name}`, edgeX, ey + 4);
        }
      }
    }

    // Overview pill label
    if (this.overview) {
      ctx.fillStyle = 'rgba(12, 18, 30, 0.82)';
      ctx.beginPath(); ctx.roundRect(viewW / 2 - 119, 14, 238, 30, 15); ctx.fill();
      ctx.fillStyle = '#ffd966'; ctx.font = 'bold 13px Fredoka, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('MAPA · Toque no zoom ou V', viewW / 2, 34);
    }
  }

  getHudSnapshot() {
    return {
      activeIdx: this.activeIdx,
      heroes: this.heroes.map(h => ({
        id: h.id,
        name: h.name,
        title: h.title,
        hp: h.hp,
        maxHp: h.maxHp,
        stamina: h.stamina,
        hasStamina: h.hasStamina,
        inv: [...h.inv],
        selInv: h.selInv,
        inPortal: h.inPortal,
        skillsHtml: h.skillsHtml,
      })),
      gems: this.gemsCollected,
      gemsTotal: this.gemsTotal,
      inPortal: this.heroes.filter(h => h.inPortal && h.hp > 0).length,
      heroesTotal: this.heroes.length,
      timer: this.levelTimer,
    };
  }
}
