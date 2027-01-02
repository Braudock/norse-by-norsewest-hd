// High-resolution illustrated vector renderer for heroes, portraits, enemies, Tomator, tiles & props
import { TILE, WORLD_THEMES } from './constants.js?v=5';

// Original, individually rendered HD atlas frames. Vector sprites remain the fallback
// for low-memory devices or a failed image download.
const paintedHeroes = {};
if (typeof Image !== 'undefined') {
  for (const id of ['erik', 'baleog', 'olaf', 'fang', 'scorch']) {
    paintedHeroes[id] = ['idle','run1','run2','action'].map(pose => {
      const img = new Image();
      if (pose === 'idle') img.addEventListener?.('load', () => window.dispatchEvent(new Event('norse-sprite-ready')));
      img.src = `assets/sprites/${id}_${pose}.webp`;
      return img;
    });
  }
}
function paintedFrame(h, walking, time) {
  const frames = paintedHeroes[h.id];
  if (!frames) return null;
  const action = h.id === 'scorch' ? h.attackTimer > 0 : (!h.grounded || h.dashTimer > 0 || h.attackTimer > 0);
  const pose = action ? 3 : (walking || (h.id === 'scorch' && !h.grounded)) ? 1 + (Math.floor(time * 13) % 2) : 0;
  const img = frames[pose];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
function paintedEffect(ctx, h, time, bob) {
  // Abilities remain readable and match the physical interaction bounds.
  if (h.id === 'olaf' && h.shieldUp && !h.mini) {
    const shield = ctx.createLinearGradient(0,-h.h-12,0,-h.h+5);
    shield.addColorStop(0,'#ffdc84'); shield.addColorStop(.38,'#8d582c'); shield.addColorStop(1,'#392316');
    ctx.fillStyle = shield; ctx.strokeStyle = '#d3af65'; ctx.lineWidth=2;
    roundRect(ctx,-26,-h.h-6,52,10,4); ctx.fill();ctx.stroke();
    ctx.fillStyle = '#e9d5ab';
    for (const x of [-21,0,21]) {ctx.beginPath();ctx.arc(x,-h.h-1,1.9,0,Math.PI*2);ctx.fill();}
  }
  if (h.id === 'erik' && (h.turboFx > 0 || h.dashTimer > 0 || (!h.grounded && h.vy < -160))) {
    const g=ctx.createRadialGradient(0,-3,2,0,-3,17);
    g.addColorStop(0,'rgba(226,255,255,.9)'); g.addColorStop(.35,'rgba(60,203,255,.6)'); g.addColorStop(1,'rgba(30,130,255,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,-2,15,20,0,0,Math.PI*2);ctx.fill();
  }
  if ((h.id === 'fang' || h.id === 'baleog') && h.attackTimer > 0) {
    const a=Math.min(1,h.attackTimer/.24);
    ctx.strokeStyle=h.id==='fang'?`rgba(225,176,255,${a*.8})`:`rgba(255,222,156,${a*.8})`;
    ctx.lineWidth=3;ctx.lineCap='round';
    ctx.beginPath();ctx.arc(9,-h.h*.48+bob,h.id==='fang'?32:48,-1.0,1.0);ctx.stroke();
  }
  if (h.id === 'scorch' && h.attackTimer > 0) {
    const g=ctx.createRadialGradient(23,-h.h*.62,1,27,-h.h*.62,26);
    g.addColorStop(0,'rgba(255,255,183,.95)');g.addColorStop(.5,'rgba(255,151,44,.65)');g.addColorStop(1,'rgba(255,66,15,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(27,-h.h*.62,26,0,Math.PI*2);ctx.fill();
  }
  if(h.id==='olaf' && h.gasFx>0){
    ctx.fillStyle=`rgba(155,218,98,${Math.min(.65,h.gasFx)})`;
    ctx.beginPath();ctx.ellipse(-4,1,14,7,0,0,Math.PI*2);ctx.fill();
  }
}


function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ---------- SHARED SHADING HELPERS ----------
function drawShadow(ctx, cx, y, rx, ry = 5.5, alpha = 0.42) {
  const g = ctx.createRadialGradient(cx, y, 2, cx, y, rx);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function metallicGrad(ctx, x1, y1, x2, y2, light, mid, dark) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, light);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, dark);
  return g;
}


// ---------- HERO PORTRAITS (HUD + Speech Bubbles) ----------
export function drawHeroPortrait(ctx, heroId, size = 56, hurtFlash = false) {
  ctx.clearRect(0, 0, size, size);
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.4, 2, size * 0.5, size * 0.5, size * 0.65);
  const bgColors = {
    erik: ['#4d3118', '#1b1420'],
    baleog: ['#243f59', '#121926'],
    olaf: ['#243d63', '#131d2d'],
    fang: ['#40245e', '#1a1226'],
    scorch: ['#1a4f34', '#0e241b'],
  };
  const [c1, c2] = bgColors[heroId] || bgColors.erik;
  bg.addColorStop(0, hurtFlash ? '#a32828' : c1);
  bg.addColorStop(1, c2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const portrait = paintedHeroes[heroId]?.[0];
  if (portrait && portrait.complete && portrait.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();ctx.roundRect(1,1,size-2,size-2,7);ctx.clip();
    const viewW = portrait.naturalWidth;
    const viewH = Math.round(portrait.naturalHeight * (heroId === 'scorch' ? .72 : .59));
    const scale = Math.max(size / viewW,size / viewH);
    ctx.drawImage(portrait,0,0,viewW,viewH,(size-viewW*scale)/2,0,viewW*scale,viewH*scale);
    if (hurtFlash) {ctx.fillStyle='rgba(159,35,35,.22)';ctx.fillRect(0,0,size,size);}
    ctx.restore();return;
  }

  ctx.save();
  ctx.translate(size * 0.5, size * 0.54);
  const s = size / 56;
  ctx.scale(s, s);

  if (heroId === 'erik') {
    // Red braids
    ctx.strokeStyle = '#c8441e';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-14, 2); ctx.quadraticCurveTo(-20, 12, -16, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 2); ctx.quadraticCurveTo(20, 12, 16, 20); ctx.stroke();
    // Face
    ctx.fillStyle = '#ffd1a8';
    ctx.beginPath(); ctx.arc(0, 2, 15, 0, Math.PI * 2); ctx.fill();
    // Smile & fierce eyes
    ctx.fillStyle = '#1b1614';
    ctx.beginPath(); ctx.arc(-5, 1, 2.5, 0, Math.PI * 2); ctx.arc(5, 1, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#993818'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-2, -2); ctx.moveTo(9, -4); ctx.lineTo(2, -2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 7, 5, 0, Math.PI); ctx.fill();
    // Horned helmet
    ctx.fillStyle = '#7e8da3';
    ctx.beginPath(); ctx.arc(0, -4, 16, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#b4c2d6';
    ctx.fillRect(-17, -6, 34, 5);
    // Horns
    ctx.fillStyle = '#f5ecd4';
    ctx.beginPath(); ctx.moveTo(-15, -6); ctx.quadraticCurveTo(-25, -15, -18, -24); ctx.quadraticCurveTo(-15, -14, -10, -10); ctx.fill();
    ctx.beginPath(); ctx.moveTo(15, -6); ctx.quadraticCurveTo(25, -15, 18, -24); ctx.quadraticCurveTo(15, -14, 10, -10); ctx.fill();
    // Glowing visor dot
    ctx.fillStyle = '#4cd4f7';
    ctx.beginPath(); ctx.arc(0, -11, 3, 0, Math.PI * 2); ctx.fill();
  } else if (heroId === 'baleog') {
    // Broad shoulders + bionic pauldron
    ctx.fillStyle = '#6c7d91';
    ctx.beginPath(); ctx.arc(16, 20, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#45d7ff';
    ctx.beginPath(); ctx.arc(16, 17, 4, 0, Math.PI * 2); ctx.fill();
    // Face
    ctx.fillStyle = '#f5be92';
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
    // Big Viking beard & braids
    ctx.fillStyle = '#6b4222';
    ctx.beginPath(); ctx.moveTo(-15, 2); ctx.quadraticCurveTo(-16, 20, 0, 24); ctx.quadraticCurveTo(16, 20, 15, 2); ctx.lineTo(9, 4); ctx.quadraticCurveTo(0, 12, -9, 4); ctx.closePath(); ctx.fill();
    // Mustache
    ctx.fillStyle = '#85532b';
    ctx.beginPath(); ctx.ellipse(-5, 7, 7, 3.5, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, 7, 7, 3.5, 0.2, 0, Math.PI * 2); ctx.fill();
    // Eyes & eyebrows
    ctx.fillStyle = '#1b1614';
    ctx.beginPath(); ctx.arc(-5, -1, 2.4, 0, Math.PI * 2); ctx.arc(5, -1, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#4a2b14'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-10, -7); ctx.lineTo(-2, -4); ctx.moveTo(10, -7); ctx.lineTo(2, -4); ctx.stroke();
    // Hair & headband
    ctx.fillStyle = '#6b4222';
    ctx.beginPath(); ctx.arc(0, -8, 15, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(-15, -10, 30, 4);
  } else if (heroId === 'olaf') {
    // Round face + cheerful beard braids
    ctx.fillStyle = '#ffe0b8';
    ctx.beginPath(); ctx.arc(0, 2, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.ellipse(-14, 14, 5, 11, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, 14, 5, 11, -0.2, 0, Math.PI * 2); ctx.fill();
    // Rosy cheeks
    ctx.fillStyle = 'rgba(255, 120, 120, 0.4)';
    ctx.beginPath(); ctx.arc(-9, 6, 4, 0, Math.PI * 2); ctx.arc(9, 6, 4, 0, Math.PI * 2); ctx.fill();
    // Happy eyes & grin
    ctx.fillStyle = '#1a1a22';
    ctx.beginPath(); ctx.arc(-6, 0, 2.5, 0, Math.PI * 2); ctx.arc(6, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 7, 7, 0, Math.PI); ctx.fill();
    // Helmet
    ctx.fillStyle = '#9aa8bc';
    ctx.beginPath(); ctx.arc(0, -4, 17, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#d69d3b';
    ctx.fillRect(-18, -7, 36, 5);
    ctx.fillStyle = '#fff5dc';
    ctx.beginPath(); ctx.moveTo(-16, -6); ctx.quadraticCurveTo(-24, -14, -17, -23); ctx.lineTo(-12, -10); ctx.fill();
    ctx.beginPath(); ctx.moveTo(16, -6); ctx.quadraticCurveTo(24, -14, 17, -23); ctx.lineTo(12, -10); ctx.fill();
  } else if (heroId === 'fang') {
    // Werewolf ears
    ctx.fillStyle = '#6c4f82';
    ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(-20, -24); ctx.lineTo(-4, -13); ctx.fill();
    ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(20, -24); ctx.lineTo(4, -13); ctx.fill();
    // Head fur
    ctx.fillStyle = '#7e5f96';
    ctx.beginPath(); ctx.arc(0, 2, 16, 0, Math.PI * 2); ctx.fill();
    // Snout
    ctx.fillStyle = '#a887bd';
    ctx.beginPath(); ctx.ellipse(0, 8, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#201326';
    ctx.beginPath(); ctx.ellipse(0, 5, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
    // Glowing amber eyes
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath(); ctx.ellipse(-6, -2, 3.5, 2.6, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -2, 3.5, 2.6, 0.2, 0, Math.PI * 2); ctx.fill();
    // Fangs grin
    ctx.strokeStyle = '#26142e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, 11); ctx.quadraticCurveTo(0, 15, 7, 11); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-5, 11); ctx.lineTo(-3, 16); ctx.lineTo(-1, 11); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, 11); ctx.lineTo(3, 16); ctx.lineTo(1, 11); ctx.fill();
  } else if (heroId === 'scorch') {
    // Dragon horns
    ctx.fillStyle = '#e7d5a8';
    ctx.beginPath(); ctx.moveTo(-9, -10); ctx.lineTo(-16, -24); ctx.lineTo(-3, -13); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, -10); ctx.lineTo(16, -24); ctx.lineTo(3, -13); ctx.fill();
    // Head
    ctx.fillStyle = '#38c768';
    ctx.beginPath(); ctx.arc(0, 2, 16, 0, Math.PI * 2); ctx.fill();
    // Belly/snout accent
    ctx.fillStyle = '#80f09e';
    ctx.beginPath(); ctx.ellipse(0, 8, 12, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    // Big cheerful eyes
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-6, -2, 5, 0, Math.PI * 2); ctx.arc(6, -2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#182b1c';
    ctx.beginPath(); ctx.arc(-5, -2, 2.6, 0, Math.PI * 2); ctx.arc(7, -2, 2.6, 0, Math.PI * 2); ctx.fill();
    // Nostrils + smoke puff
    ctx.fillStyle = '#1d753b';
    ctx.beginPath(); ctx.arc(-3, 6, 1.5, 0, Math.PI * 2); ctx.arc(3, 6, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9633';
    ctx.beginPath(); ctx.arc(13, 10, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe46b';
    ctx.beginPath(); ctx.arc(14, 10, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------- IN-GAME HD HERO SPRITES ----------
export function drawHero(ctx, h, time, isActive) {
  ctx.save();
  const cx = h.x + h.w / 2;
  const bottom = h.y + h.h;

  // Hurt blink
  if (h.invuln > 0 && Math.floor(time * 18) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  // Portal vanish glow
  if (h.inPortal) {
    ctx.globalAlpha *= 0.8 + Math.sin(time * 10) * 0.15;
  }

  // Active marker beacon above head
  if (isActive && h.hp > 0) {
    const bob = Math.sin(time * 7) * 4;
    ctx.save();
    ctx.translate(cx, h.y - (h.id === 'baleog' ? 36 : 23) + bob);
    ctx.fillStyle = '#ffd966';
    ctx.strokeStyle = '#3b2404';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 7); ctx.lineTo(-8, -5); ctx.lineTo(8, -5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // Ground shadow
  if (h.grounded) {
    const shadow = ctx.createRadialGradient(cx,bottom+1,0,cx,bottom+1,h.w*.8);
    shadow.addColorStop(0,'rgba(0,0,0,.65)');shadow.addColorStop(1,'rgba(0,0,0,0)');
    ctx.save();ctx.translate(cx,bottom+1);ctx.scale(1,.26);ctx.translate(-cx,-bottom-1);
    ctx.fillStyle=shadow;ctx.beginPath();ctx.arc(cx,bottom+1,h.w*.8,0,Math.PI*2);ctx.fill();ctx.restore();
  }

  // Bionic arm line (behind or front of Baleog)
  if (h.id === 'baleog' && h.arm && h.arm.active) {
    const sx = cx + h.facing * 8;
    const sy = h.y + h.h * 0.44;
    const ex = h.arm.x;
    const ey = h.arm.y;
    const dx = ex - sx, dy = ey - sy;
    const dist = Math.hypot(dx, dy);
    const segs = Math.max(4, Math.floor(dist / 16));
    ctx.strokeStyle = '#6ce3ff';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = '#1e354d';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      ctx.fillStyle = i % 2 === 0 ? '#ffd05c' : '#8aa2bf';
      ctx.beginPath(); ctx.arc(sx + dx * t, sy + dy * t, 4.2, 0, Math.PI * 2); ctx.fill();
    }
    // Mechanical claw fist
    ctx.fillStyle = '#c8d6e8';
    ctx.strokeStyle = '#1b2638';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ex, ey, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#45d7ff';
    ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  ctx.translate(cx, bottom);
  ctx.scale(h.facing, 1);

  const walking = Math.abs(h.vx) > 20 && h.grounded;
  const legSwing = walking ? Math.sin(time * 16) * 7 : 0;
  const bob = walking ? Math.abs(Math.cos(time * 16)) * -2 : Math.sin(time * 3.2) * -0.55;
  const painted = paintedFrame(h, walking, time);
  if (painted) {
    const visualH = h.h * (h.mini ? 1.04 : h.id === 'baleog' ? 1.44 : 1.24);
    const visualW = visualH * painted.naturalWidth / painted.naturalHeight;
    ctx.save();
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    // Bind feet to collision floor rather than growing physical hitboxes.
    ctx.drawImage(painted, -visualW / 2, -visualH + bob, visualW, visualH);
    ctx.restore();
    paintedEffect(ctx,h,time,bob);
    ctx.restore();return;
  }
  // A small enlargement on vector fallback too, without changing physics.
  if (!h.mini) ctx.scale(1.18,1.18);

  if (h.id === 'erik') {
    const dashTilt = h.dashTimer > 0 ? 0.25 : 0;
    ctx.rotate(dashTilt);
    // Turbo flame when jumping/double-jumping/dashing
    if (!h.grounded && (h.vy < -150 || h.turboFx > 0) || h.dashTimer > 0) {
      ctx.fillStyle = '#4cd4f7';
      ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(-14, 14 + Math.random() * 8); ctx.lineTo(-2, -2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(4, -2); ctx.lineTo(0, 14 + Math.random() * 8); ctx.lineTo(10, -2); ctx.fill();
    }
    // Boots (glowing cyan turbo boots!)
    ctx.fillStyle = '#285a8f';
    roundRect(ctx, -10 - legSwing * 0.6, -12, 11, 12, 3); ctx.fill();
    roundRect(ctx, 1 + legSwing * 0.6, -12, 11, 12, 3); ctx.fill();
    ctx.fillStyle = '#5ee8ff';
    ctx.fillRect(-10 - legSwing * 0.6, -6, 11, 3);
    ctx.fillRect(1 + legSwing * 0.6, -6, 11, 3);
    // Tunic
    ctx.fillStyle = '#8b4e27';
    roundRect(ctx, -12, -33 + bob, 24, 23, 6); ctx.fill();
    ctx.fillStyle = '#d69c3c';
    ctx.fillRect(-12, -20 + bob, 24, 4);
    // Cape
    ctx.fillStyle = '#d9482e';
    ctx.beginPath(); ctx.moveTo(-10, -32 + bob); ctx.quadraticCurveTo(-22 - (walking ? 5 : 0), -18, -16, -6); ctx.lineTo(-9, -15 + bob); ctx.fill();
    // Red hair braids
    ctx.strokeStyle = '#c8441e'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -36 + bob); ctx.quadraticCurveTo(-15, -26 + bob, -11, -18 + bob); ctx.stroke();
    // Head
    ctx.fillStyle = '#ffd1a8';
    ctx.beginPath(); ctx.arc(1, -39 + bob, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1614';
    ctx.beginPath(); ctx.arc(5, -40 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
    // Helmet & horns
    ctx.fillStyle = '#8496b0';
    ctx.beginPath(); ctx.arc(1, -43 + bob, 12, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(-12, -45 + bob, 26, 3.5);
    ctx.fillStyle = '#f8f0d8';
    ctx.beginPath(); ctx.moveTo(8, -45 + bob); ctx.quadraticCurveTo(18, -54 + bob, 14, -60 + bob); ctx.lineTo(5, -50 + bob); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, -45 + bob); ctx.quadraticCurveTo(-16, -54 + bob, -11, -60 + bob); ctx.lineTo(-3, -50 + bob); ctx.fill();
    // Underwater diving bubble shimmer when swimming
    if (h.inWater) {
      ctx.strokeStyle = 'rgba(130, 240, 255, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(1, -40 + bob, 17, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (h.id === 'baleog') {
    // Boots
    ctx.fillStyle = '#4f331c';
    roundRect(ctx, -12 - legSwing * 0.5, -13, 12, 13, 3); ctx.fill();
    roundRect(ctx, 2 + legSwing * 0.5, -13, 12, 13, 3); ctx.fill();
    // Broad chest armor
    ctx.fillStyle = '#4a5c73';
    roundRect(ctx, -16, -37 + bob, 32, 26, 7); ctx.fill();
    // Fur collar
    ctx.fillStyle = '#734b2c';
    ctx.beginPath(); ctx.ellipse(0, -36 + bob, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Belt
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(-16, -18 + bob, 32, 5);
    // Bionic shoulder
    ctx.fillStyle = '#8aa0ba';
    ctx.beginPath(); ctx.arc(11, -28 + bob, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#45d7ff';
    ctx.beginPath(); ctx.arc(12, -28 + bob, 3, 0, Math.PI * 2); ctx.fill();
    // Head + beard
    ctx.fillStyle = '#f5be92';
    ctx.beginPath(); ctx.arc(1, -44 + bob, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4222';
    ctx.beginPath(); ctx.moveTo(-10, -43 + bob); ctx.quadraticCurveTo(2, -22 + bob, 12, -41 + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b1614';
    ctx.beginPath(); ctx.arc(6, -45 + bob, 2.1, 0, Math.PI * 2); ctx.fill();
    // Headband & hair
    ctx.fillStyle = '#6b4222';
    ctx.beginPath(); ctx.arc(1, -47 + bob, 11.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(-11, -50 + bob, 24, 3.5);
    // Sword swing animation!
    if (h.attackTimer > 0) {
      const p = 1 - h.attackTimer / 0.24;
      const angle = -1.3 + p * 2.5;
      ctx.save();
      ctx.translate(10, -26 + bob);
      ctx.rotate(angle);
      ctx.fillStyle = '#e8f4ff';
      ctx.strokeStyle = '#435870';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(44, -2); ctx.lineTo(50, 0); ctx.lineTo(44, 4); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f5c24a';
      ctx.fillRect(-3, -10, 6, 20);
      ctx.restore();
      // Slash arc FX
      ctx.strokeStyle = `rgba(255, 240, 175, ${1 - p})`;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(12, -26 + bob, 48, -0.8, 0.8); ctx.stroke();
    } else {
      // Resting sword
      ctx.save();
      ctx.translate(12, -24 + bob);
      ctx.rotate(-0.6);
      ctx.fillStyle = '#d6e6f5';
      ctx.fillRect(0, -2.5, 24, 5);
      ctx.fillStyle = '#f5c24a';
      ctx.fillRect(-2, -7, 4, 14);
      ctx.restore();
    }
  } else if (h.id === 'olaf') {
    const sc = h.mini ? 0.58 : 1;
    ctx.scale(sc, sc);
    // Boots
    ctx.fillStyle = '#5c3c22';
    roundRect(ctx, -13 - legSwing * 0.4, -12, 13, 12, 3); ctx.fill();
    roundRect(ctx, 2 + legSwing * 0.4, -12, 13, 12, 3); ctx.fill();
    // Stout round torso
    ctx.fillStyle = '#3f6d9e';
    ctx.beginPath(); ctx.ellipse(0, -24 + bob, 17, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c99334';
    ctx.fillRect(-16, -20 + bob, 32, 5);
    // Gas cloud FX when using fart jump
    if (h.gasFx > 0) {
      ctx.fillStyle = `rgba(128, 232, 102, ${Math.min(1, h.gasFx * 2)})`;
      ctx.beginPath(); ctx.arc(-6, 0, 12 + (1 - h.gasFx) * 14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(6, 4, 9 + (1 - h.gasFx) * 10, 0, Math.PI * 2); ctx.fill();
    }
    // Head
    ctx.fillStyle = '#ffe0b8';
    ctx.beginPath(); ctx.arc(0, -42 + bob, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.ellipse(-11, -34 + bob, 4, 9, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a22';
    ctx.beginPath(); ctx.arc(5, -43 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
    // Helmet
    ctx.fillStyle = '#9aa8bc';
    ctx.beginPath(); ctx.arc(0, -46 + bob, 13.5, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#d69d3b';
    ctx.fillRect(-14, -48 + bob, 28, 4);
    ctx.fillStyle = '#fff5dc';
    ctx.beginPath(); ctx.moveTo(-12, -47 + bob); ctx.lineTo(-18, -58 + bob); ctx.lineTo(-7, -52 + bob); ctx.fill();
    ctx.beginPath(); ctx.moveTo(12, -47 + bob); ctx.lineTo(18, -58 + bob); ctx.lineTo(7, -52 + bob); ctx.fill();
    // Iconic Shield (up as platform/glider OR front blocking!)
    if (h.shieldUp) {
      ctx.fillStyle = '#8b572a';
      ctx.strokeStyle = '#ffd86b';
      ctx.lineWidth = 4;
      roundRect(ctx, -26, -64 + bob, 52, 10, 5);
      ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = '#8b572a';
      ctx.strokeStyle = '#ffd86b';
      ctx.lineWidth = 4;
      roundRect(ctx, 11, -40 + bob, 10, 34, 5);
      ctx.fill(); ctx.stroke();
    }
  } else if (h.id === 'fang') {
    // Bushy tail
    ctx.fillStyle = '#6c4f82';
    ctx.beginPath(); ctx.moveTo(-10, -16 + bob); ctx.quadraticCurveTo(-28, -28 + bob, -22, -10 + bob); ctx.quadraticCurveTo(-16, -6 + bob, -9, -12 + bob); ctx.fill();
    // Legs
    ctx.fillStyle = '#5e4273';
    roundRect(ctx, -10 - legSwing * 0.7, -15, 10, 15, 4); ctx.fill();
    roundRect(ctx, 2 + legSwing * 0.7, -15, 10, 15, 4); ctx.fill();
    // Torso (wolf fur + loincloth)
    ctx.fillStyle = '#7e5f96';
    roundRect(ctx, -13, -36 + bob, 26, 24, 8); ctx.fill();
    ctx.fillStyle = '#8f5d32';
    ctx.fillRect(-13, -18 + bob, 26, 7);
    // Head & snout
    ctx.fillStyle = '#7e5f96';
    ctx.beginPath(); ctx.arc(2, -42 + bob, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a887bd';
    ctx.beginPath(); ctx.ellipse(9, -40 + bob, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    // Ears
    ctx.fillStyle = '#6c4f82';
    ctx.beginPath(); ctx.moveTo(-6, -49 + bob); ctx.lineTo(-10, -61 + bob); ctx.lineTo(0, -52 + bob); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -50 + bob); ctx.lineTo(6, -62 + bob); ctx.lineTo(11, -50 + bob); ctx.fill();
    // Glowing eye
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath(); ctx.arc(6, -44 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
    // Claws slash FX
    if (h.attackTimer > 0) {
      const p = 1 - h.attackTimer / 0.22;
      ctx.strokeStyle = `rgba(240, 184, 255, ${1 - p})`;
      ctx.lineWidth = 4;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(14, -26 + bob + i * 9, 26, -0.7, 0.7);
        ctx.stroke();
      }
    }
  } else if (h.id === 'scorch') {
    const wingAngle = (!h.grounded ? Math.sin(time * 22) * 0.75 : Math.sin(time * 4) * 0.12);
    // Wing behind
    ctx.save();
    ctx.translate(-8, -28 + bob);
    ctx.rotate(-0.5 + wingAngle);
    ctx.fillStyle = '#ff9d3b';
    ctx.strokeStyle = '#1f7a3d';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -16); ctx.lineTo(-18, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Tail
    ctx.fillStyle = '#33ba60';
    ctx.beginPath(); ctx.moveTo(-10, -10 + bob); ctx.quadraticCurveTo(-28, -4 + bob, -22, -18 + bob); ctx.lineTo(-9, -18 + bob); ctx.fill();
    // Feet
    ctx.fillStyle = '#299c4f';
    roundRect(ctx, -10 - legSwing * 0.5, -10, 10, 10, 3); ctx.fill();
    roundRect(ctx, 2 + legSwing * 0.5, -10, 10, 10, 3); ctx.fill();
    // Dragon body + yellow belly
    ctx.fillStyle = '#38c768';
    ctx.beginPath(); ctx.ellipse(0, -22 + bob, 14, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe580';
    ctx.beginPath(); ctx.ellipse(4, -20 + bob, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    // Head + horns
    ctx.fillStyle = '#38c768';
    ctx.beginPath(); ctx.arc(4, -39 + bob, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#80f09e';
    ctx.beginPath(); ctx.ellipse(12, -37 + bob, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e7d5a8';
    ctx.beginPath(); ctx.moveTo(-2, -46 + bob); ctx.lineTo(-8, -56 + bob); ctx.lineTo(2, -48 + bob); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, -47 + bob); ctx.lineTo(0, -57 + bob); ctx.lineTo(8, -48 + bob); ctx.fill();
    // Eye
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(8, -42 + bob, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#182b1c';
    ctx.beginPath(); ctx.arc(9.2, -42 + bob, 2, 0, Math.PI * 2); ctx.fill();
    // Flame burst FX
    if (h.attackTimer > 0) {
      const p = 1 - h.attackTimer / 0.28;
      ctx.fillStyle = `rgba(255, 130, 35, ${1 - p})`;
      ctx.beginPath(); ctx.arc(24, -34 + bob, 24 * (0.5 + p * 0.7), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(255, 240, 120, ${1 - p})`;
      ctx.beginPath(); ctx.arc(22, -34 + bob, 13 * (0.5 + p * 0.6), 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.restore();
}

// ---------- TILES ----------
const tileCache = new Map();
function detailedTile(theme, variant, top) {
  const key = theme.id + ':' + variant + ':' + Number(top);
  if (tileCache.has(key)) return tileCache.get(key);
  const tex = document.createElement('canvas'); tex.width=tex.height=96;
  const g=tex.getContext('2d');g.scale(2,2);
  const grad=g.createLinearGradient(0,0,44,48);
  grad.addColorStop(0,theme.tileTop);grad.addColorStop(.23,theme.tileBody);grad.addColorStop(1,theme.tileDark);
  g.fillStyle=grad;g.fillRect(0,0,48,48);
  let seed=variant*1031+53;
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<155;i++){
    const x=rand()*48,y=rand()*48;
    g.fillStyle=rand()>.58?'rgba(255,255,255,.055)':'rgba(0,0,0,.075)';
    g.fillRect(x,y,.6+rand()*3,.5+rand()*1.6);
  }
  if(theme.id==='pirate'){
    for(let y=8;y<48;y+=10){
      g.strokeStyle='rgba(28,17,12,.55)';g.lineWidth=1;g.beginPath();g.moveTo(0,y);g.lineTo(48,y+rand()*2);g.stroke();
      g.strokeStyle='rgba(255,222,154,.12)';g.beginPath();g.moveTo(1,y+1.4);g.lineTo(47,y+1.4);g.stroke();
    }
    for(const x of [6,42]) {g.fillStyle='#221b17';g.beginPath();g.arc(x,6,1.5,0,Math.PI*2);g.arc(x,41,1.5,0,Math.PI*2);g.fill();}
  } else if (theme.id==='wackyland') {
    g.fillStyle='rgba(255,255,255,.11)';
    if(variant%2===0){g.beginPath();g.moveTo(4,0);g.lineTo(18,0);g.lineTo(4,48);g.lineTo(0,48);g.closePath();g.fill();}
    g.fillStyle='rgba(255,230,130,.14)';g.fillRect(0,0,48,4);
  } else if (theme.id==='future') {
    g.strokeStyle='rgba(100,189,218,.25)';g.lineWidth=1;g.strokeRect(5,8,38,32);
    g.fillStyle='rgba(76,212,247,.42)';g.fillRect(9,15,16,1.4);g.fillRect(30,35,9,2);
    for(const x of [5,43]) {g.fillStyle='#a1afbb';g.beginPath();g.arc(x,5,1.4,0,Math.PI*2);g.arc(x,43,1.4,0,Math.PI*2);g.fill();}
  } else {
    for(let row=0;row<3;row++){
      const y=row*16;g.strokeStyle='rgba(0,0,0,.48)';g.beginPath();g.moveTo(0,y+15);g.lineTo(48,y+15);g.stroke();
      const bx=(variant*11+row*17)%29+8;g.beginPath();g.moveTo(bx,y);g.lineTo(bx+1,y+15);g.stroke();
      g.strokeStyle='rgba(255,255,255,.063)';g.beginPath();g.moveTo(1,y+1);g.lineTo(47,y+1);g.stroke();
    }
    if(theme.id==='jungle'){
      g.fillStyle='rgba(100,150,54,.26)';
      for(let i=0;i<14;i++){g.beginPath();g.ellipse(rand()*48,rand()*12,rand()*7+1,2,0,0,Math.PI*2);g.fill();}
    }
  }
  g.strokeStyle='rgba(0,0,0,.50)';g.lineWidth=1.3;g.strokeRect(.7,.7,46.6,46.6);
  if(top){
    const edge=g.createLinearGradient(0,0,0,8);edge.addColorStop(0,theme.tileTrim);edge.addColorStop(.42,theme.tileTop);edge.addColorStop(1,theme.tileBody);
    g.fillStyle=edge;g.fillRect(0,0,48,7);
    g.fillStyle='rgba(255,255,255,.18)';g.fillRect(1,0,46,1);
  }
  tileCache.set(key,tex);return tex;
}
export function drawTile(ctx, ch, c, r, theme, time, exposedTop=true) {
  const x = c * TILE;
  const y = r * TILE;

  if (ch === '#') {
    ctx.drawImage(detailedTile(theme,(c*7+r*13)%12,exposedTop),x,y,TILE,TILE);
  } else if (ch === '=') {
    // Grounded drop shadow under thin ledge
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, x + 2, y + 6, TILE - 4, 13, 4); ctx.fill();
    ctx.fillStyle = metallicGrad(ctx, x, y, x, y + 15, theme.tileTrim, theme.tileBody, theme.tileDark);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.4;
    roundRect(ctx, x, y, TILE, 14, 4.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = theme.tileTrim;
    roundRect(ctx, x + 2, y + 1.5, TILE - 4, 4.5, 2); ctx.fill();
    // Side rivets
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.arc(x + 6, y + 9, 1.5, 0, Math.PI * 2); ctx.arc(x + TILE - 6, y + 9, 1.5, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 'L') {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x + 10, y, 6, TILE);
    ctx.fillRect(x + TILE - 12, y, 6, TILE);
    ctx.fillStyle = metallicGrad(ctx, x + 8, y, x + 14, y, '#c9904c', '#824f22', '#472a10');
    ctx.fillRect(x + 8, y, 6, TILE);
    ctx.fillRect(x + TILE - 14, y, 6, TILE);
    for (let ry = 7; ry < TILE; ry += 14) {
      ctx.fillStyle = metallicGrad(ctx, x, y + ry, x, y + ry + 5, '#e8b976', '#a86e34', '#5c3814');
      ctx.fillRect(x + 8, y + ry, TILE - 16, 5.5);
    }
  } else if (ch === 'W') {
    ctx.fillStyle = metallicGrad(ctx, x, y, x + TILE, y + TILE, '#8c6e54', '#594230', '#2e2015');
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = '#ffcb57'; ctx.lineWidth = 2.2;
    ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#140c06'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 4); ctx.lineTo(x + 24, y + 24); ctx.lineTo(x + 13, y + 43);
    ctx.moveTo(x + 24, y + 24); ctx.lineTo(x + 40, y + 14);
    ctx.moveTo(x + 28, y + 28); ctx.lineTo(x + 42, y + 43);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 210, 95, ${0.4 + Math.sin(time * 4) * 0.25})`;
    ctx.font = 'bold 14px Fredoka, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('💥', x + 24, y + 29);
  } else if (ch === 'C') {
    ctx.fillStyle = metallicGrad(ctx, x, y, x, y + TILE, '#6e819c', '#3d4a5e', '#1e2633');
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = '#4cd4f7'; ctx.lineWidth = 2.2;
    ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#0f1621'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(x + 9, y + 44); ctx.lineTo(x + 24, y + 22); ctx.lineTo(x + 39, y + 44); ctx.moveTo(x + 24, y + 22); ctx.lineTo(x + 20, y + 4); ctx.stroke();
    ctx.fillStyle = `rgba(82, 224, 255, ${0.55 + Math.sin(time * 5) * 0.3})`;
    ctx.beginPath(); ctx.moveTo(x + 24, y + 30); ctx.lineTo(x + 15, y + 41); ctx.lineTo(x + 33, y + 41); ctx.closePath(); ctx.fill();
  } else if (ch === 'f') {
    ctx.fillStyle = metallicGrad(ctx, x, y, x, y + 18, '#a0b36a', '#637340', '#313b1c');
    ctx.fillRect(x, y, TILE, 18);
    ctx.strokeStyle = '#bfff70'; ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, TILE - 4, 14);
    ctx.strokeStyle = '#1b210e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 10, y + 2); ctx.lineTo(x + 22, y + 11); ctx.lineTo(x + 36, y + 2); ctx.stroke();
    ctx.fillStyle = `rgba(155, 255, 110, ${0.6 + Math.sin(time * 5) * 0.3})`;
    ctx.beginPath(); ctx.moveTo(x + 24, y + 27); ctx.lineTo(x + 15, y + 19); ctx.lineTo(x + 33, y + 19); ctx.closePath(); ctx.fill();
  } else if (ch === 'i') {
    // Crystalline ice block with internal diagonal refractions
    ctx.fillStyle = metallicGrad(ctx, x, y, x + TILE, y + TILE, '#d4f8ff', '#5cc5f0', '#2075a3');
    ctx.fillRect(x + 2, y, TILE - 4, TILE);
    ctx.fillStyle = 'rgba(255,255,255,0.38)';
    ctx.beginPath(); ctx.moveTo(x + 6, y + 2); ctx.lineTo(x + 18, y + 2); ctx.lineTo(x + 4, y + 32); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 2;
    ctx.strokeRect(x + 4, y + 2, TILE - 8, TILE - 4);
    ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('🔥', x + 24, y + 30);
  } else if (ch === '~') {
    // Rich translucent water with animated caustics
    ctx.fillStyle = theme.waterBody;
    ctx.fillRect(x, y, TILE, TILE);
    const wave = Math.sin(time * 3.5 + c * 1.1) * 3.5;
    ctx.fillStyle = theme.waterTop;
    ctx.beginPath();
    ctx.moveTo(x, y + 6 + wave);
    ctx.quadraticCurveTo(x + 12, y + 1 - wave, x + 24, y + 6 + wave);
    ctx.quadraticCurveTo(x + 36, y + 11 - wave, x + TILE, y + 6 + wave);
    ctx.lineTo(x + TILE, y + 18); ctx.lineTo(x, y + 18); ctx.closePath(); ctx.fill();
    // Shimmer caustic streaks
    ctx.strokeStyle = 'rgba(200, 250, 255, 0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 6, y + 24 + wave * 0.5); ctx.lineTo(x + 22, y + 28 - wave * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 24, y + 38 - wave * 0.5); ctx.lineTo(x + 42, y + 35 + wave * 0.5); ctx.stroke();
  } else if (ch === '^') {
    // Sharp metallic forged spikes with crimson blood-tip glint
    ctx.fillStyle = '#252c38';
    ctx.fillRect(x, y + TILE - 9, TILE, 9);
    for (let i = 0; i < 3; i++) {
      const sx = x + i * 16;
      ctx.fillStyle = metallicGrad(ctx, sx, y + 12, sx + 16, y + TILE - 9, '#ffffff', '#94a6bd', '#333d4d');
      ctx.strokeStyle = '#151a24'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(sx + 1, y + TILE - 8); ctx.lineTo(sx + 8, y + 11); ctx.lineTo(sx + 15, y + TILE - 8); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff6b6b';
      ctx.beginPath(); ctx.moveTo(sx + 6.5, y + 17); ctx.lineTo(sx + 8, y + 11); ctx.lineTo(sx + 9.5, y + 17); ctx.closePath(); ctx.fill();
    }
  } else if (ch === 'H') {
    // Ornate golden grapple pulley hook
    const hx = x + TILE / 2;
    const hy = y + TILE / 2;
    const pulse = 1 + Math.sin(time * 5) * 0.14;
    ctx.strokeStyle = '#7c8ba1'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(hx, y - 48); ctx.lineTo(hx, hy - 11); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 215, 90, 0.35)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(hx, hy, 19 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd257'; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.arc(hx, hy, 11, 0, Math.PI * 1.45); ctx.stroke();
    ctx.fillStyle = '#52f0ff';
    ctx.shadowColor = '#52f0ff'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  } else if (ch === 'S') {
    // Mechanical spring bounce pad
    const bounce = Math.abs(Math.sin(time * 3.5)) * 2.5;
    ctx.fillStyle = metallicGrad(ctx, x + 6, y + TILE - 10, x + TILE - 6, y + TILE, '#5a697d', '#2d3748', '#141a24');
    ctx.fillRect(x + 6, y + TILE - 10, TILE - 12, 10);
    ctx.strokeStyle = '#d9e3f0'; ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(x + 11, y + TILE - 10); ctx.lineTo(x + 37, y + TILE - 18 + bounce);
    ctx.lineTo(x + 11, y + TILE - 25 + bounce); ctx.lineTo(x + 37, y + TILE - 32 + bounce);
    ctx.stroke();
    ctx.fillStyle = metallicGrad(ctx, x + 3, y + TILE - 40 + bounce, x + 3, y + TILE - 28 + bounce, '#ff857a', '#e03e3e', '#7d1515');
    ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2.2;
    roundRect(ctx, x + 3, y + TILE - 39 + bounce, TILE - 6, 11, 5.5); ctx.fill(); ctx.stroke();
  }
}

export function drawPortal(ctx, px, py, time, insideCount, neededCount) {
  const cx = px * TILE + TILE / 2;
  const cy = py * TILE + TILE * 0.36;
  ctx.save();
  ctx.translate(cx, cy);
  drawShadow(ctx, 0, 48, 36, 8, 0.45);
  // Outer carved stone runic arch
  ctx.strokeStyle = metallicGrad(ctx, -36, -50, 36, 50, '#ffe082', '#b88228', '#523408');
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.ellipse(0, 0, 34, 48, 0, 0, Math.PI * 2); ctx.stroke();
  // Swirling cosmic vortex
  const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 44);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.28, '#6cf7ff');
  g.addColorStop(0.68, '#266eff');
  g.addColorStop(1, 'rgba(14, 24, 64, 0.25)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, 29, 42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.rotate(time * 2.5);
  ctx.strokeStyle = 'rgba(255, 246, 185, 0.9)'; ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 9]);
  ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // Counter badge
  ctx.fillStyle = insideCount === neededCount ? '#44d38a' : '#0f1726';
  ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2.2;
  roundRect(ctx, -22, -68, 44, 22, 11); ctx.fill(); ctx.stroke();
  ctx.fillStyle = insideCount === neededCount ? '#062112' : '#f4efe3';
  ctx.font = 'bold 13px Fredoka, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`${insideCount}/${neededCount}`, 0, -52);
  ctx.restore();
}

// ---------- 15 REDESIGNED, ULTRA-DETAILED HD ENEMIES (~1.25× larger!) ----------
export function drawEnemy(ctx, e, time) {
  ctx.save();
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const isFlyer = ['bat', 'seagull', 'wasp', 'balloon_imp', 'drone', 'ghost'].includes(e.type);

  if (!isFlyer) {
    drawShadow(ctx, cx, e.y + e.h + 1, 20, 5, 0.45);
  }
  if (e.flash > 0) ctx.globalAlpha = 0.52;
  ctx.translate(cx, cy + (isFlyer ? 0 : -4));
  ctx.scale((e.dir || 1) * 1.24, 1.24);

  if (e.type === 'skeleton') {
    const bob = Math.sin(time * 9) * 2;
    const swing = Math.sin(time * 8) * 0.25;
    // Tattered dark cape
    ctx.fillStyle = '#381e40';
    ctx.beginPath(); ctx.moveTo(-6, -12 + bob); ctx.lineTo(-16, 13); ctx.lineTo(-4, 10); ctx.closePath(); ctx.fill();
    // Legs
    ctx.strokeStyle = '#d9d1c3'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(-4, 6 + bob); ctx.lineTo(-6 - Math.sin(time * 9) * 3, 18); ctx.moveTo(4, 6 + bob); ctx.lineTo(6 + Math.sin(time * 9) * 3, 18); ctx.stroke();
    // Ribcage armor
    ctx.fillStyle = '#ded6c5'; ctx.strokeStyle = '#2d261e'; ctx.lineWidth = 1.2;
    roundRect(ctx, -8, -5 + bob, 16, 13, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#4f463b'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-6, -1 + bob); ctx.lineTo(6, -1 + bob); ctx.moveTo(-6, 3 + bob); ctx.lineTo(6, 3 + bob); ctx.stroke();
    // Pauldron
    ctx.fillStyle = metallicGrad(ctx, -12, -8 + bob, 12, -2 + bob, '#a3b1c2', '#4c586b', '#222833');
    ctx.beginPath(); ctx.ellipse(-8, -5 + bob, 4.5, 3.5, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(8, -5 + bob, 4.5, 3.5, 0.3, 0, Math.PI * 2); ctx.fill();
    // Sculpted Skull
    ctx.fillStyle = metallicGrad(ctx, -8, -24 + bob, 9, -6 + bob, '#fffcf2', '#cfc6b6', '#7d7466');
    ctx.strokeStyle = '#261f18'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(0, -14 + bob, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(-5, -8 + bob, 10, 4);
    // Glowing ember eye sockets
    ctx.fillStyle = '#181414';
    ctx.beginPath(); ctx.ellipse(-2.5, -15 + bob, 2.5, 2.2, 0, 0, Math.PI * 2); ctx.ellipse(4, -15 + bob, 2.8, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath(); ctx.arc(-2.2, -15 + bob, 1.1, 0, Math.PI * 2); ctx.arc(4.2, -15 + bob, 1.2, 0, Math.PI * 2); ctx.fill();
    // Curved Scimitar
    ctx.save();
    ctx.translate(9, -2 + bob); ctx.rotate(swing - 0.35);
    ctx.fillStyle = metallicGrad(ctx, 0, -2, 18, 2, '#f2f7ff', '#8ea1b8', '#394557');
    ctx.strokeStyle = '#1e2530'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.quadraticCurveTo(10, -10, 16, -2); ctx.quadraticCurveTo(10, 2, 0, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c49035'; ctx.fillRect(-2, -5, 3, 10);
    ctx.restore();
  } else if (e.type === 'bat') {
    const flap = Math.sin(time * 18) * 11;
    // Articulated scalloped membrane wings
    for (const s of [-1, 1]) {
      ctx.fillStyle = metallicGrad(ctx, 0, -8, s * 24, 10, '#7e4ea3', '#422359', '#1e0d2b');
      ctx.strokeStyle = '#14081f'; ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(s * 12, -10 + flap * 0.5);
      ctx.lineTo(s * 24, -6 + flap);
      ctx.quadraticCurveTo(s * 16, 4 + flap * 0.4, s * 13, 8 + flap * 0.3);
      ctx.quadraticCurveTo(s * 7, 4, 0, 6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Velvet fur body + ears
    ctx.fillStyle = metallicGrad(ctx, -8, -10, 8, 10, '#6e498c', '#3d2452', '#1d0f29');
    ctx.beginPath(); ctx.ellipse(0, 0, 8.5, 9.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, -7); ctx.lineTo(-8, -15); ctx.lineTo(-1, -9); ctx.fill();
    ctx.beginPath(); ctx.moveTo(5, -7); ctx.lineTo(8, -15); ctx.lineTo(1, -9); ctx.fill();
    // Glowing ruby eyes + fangs
    ctx.fillStyle = '#ff385c';
    ctx.shadowColor = '#ff385c'; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.arc(3.5, -2.5, 2.2, 0, Math.PI * 2); ctx.arc(-2, -2.5, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(1.5, 6); ctx.lineTo(3, 3); ctx.fill();
  } else if (e.type === 'ghost') {
    const sway = Math.sin(time * 4) * 3;
    ctx.save();
    ctx.shadowColor = '#5ce8ff'; ctx.shadowBlur = 14;
    ctx.fillStyle = 'rgba(130, 232, 255, 0.78)';
    ctx.strokeStyle = 'rgba(230, 252, 255, 0.9)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, -7, 13, Math.PI, 0);
    ctx.lineTo(14, 13 + sway * 0.3);
    ctx.quadraticCurveTo(8, 7, 4, 14 - sway * 0.4);
    ctx.quadraticCurveTo(0, 7, -4, 15 + sway * 0.4);
    ctx.quadraticCurveTo(-8, 7, -14, 13);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    // Spectral mask eyes + mouth
    ctx.fillStyle = '#0e1f33';
    ctx.beginPath(); ctx.ellipse(4.5, -8, 3, 3.8, 0.15, 0, Math.PI * 2); ctx.ellipse(-2, -8, 2.2, 3.2, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9fcff';
    ctx.beginPath(); ctx.arc(5, -8, 1.2, 0, Math.PI * 2); ctx.fill();
    // Floating soul lantern
    ctx.fillStyle = '#ffe57f';
    ctx.shadowColor = '#ffd040'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(14, 2 + sway * 0.4, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (e.type === 'pirate') {
    const bob = Math.sin(time * 9) * 1.5;
    // Boots
    ctx.fillStyle = '#2e1a0c';
    ctx.fillRect(-7, 11, 6, 8); ctx.fillRect(2, 11, 6, 8);
    // Crimson coat with gold trim
    ctx.fillStyle = metallicGrad(ctx, -10, -7 + bob, 10, 12, '#e04848', '#a32121', '#540d0d');
    ctx.strokeStyle = '#2b0909'; ctx.lineWidth = 1.4;
    roundRect(ctx, -10, -6 + bob, 20, 18, 4.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(-2, -5 + bob, 3, 16);
    // Leather baldric
    ctx.strokeStyle = '#4f2c12'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-9, -5 + bob); ctx.lineTo(9, 10 + bob); ctx.stroke();
    // Face + eyepatch + mustache
    ctx.fillStyle = metallicGrad(ctx, -8, -22 + bob, 8, -4 + bob, '#ffdbb5', '#e6a87c', '#b07148');
    ctx.strokeStyle = '#3d2211'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(0, -13 + bob, 8.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#14171f';
    ctx.fillRect(-4, -15 + bob, 5, 3.5);
    ctx.beginPath(); ctx.arc(4, -13.5 + bob, 1.8, 0, Math.PI * 2); ctx.fill();
    // Tricorn pirate hat + skull emblem
    ctx.fillStyle = '#1c202b';
    ctx.beginPath(); ctx.moveTo(-14, -17 + bob); ctx.quadraticCurveTo(0, -29 + bob, 14, -17 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd966';
    ctx.beginPath(); ctx.arc(0, -20 + bob, 2.5, 0, Math.PI * 2); ctx.fill();
    // Red plume
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath(); ctx.ellipse(-10, -22 + bob, 5, 2.5, -0.4, 0, Math.PI * 2); ctx.fill();
    // Gleaming Cutlass
    ctx.fillStyle = metallicGrad(ctx, 8, -4 + bob, 24, 4, '#fff', '#a6b8cc', '#414f61');
    ctx.beginPath(); ctx.moveTo(8, -2 + bob); ctx.quadraticCurveTo(18, -8 + bob, 23, -1 + bob); ctx.lineTo(8, 3 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (e.type === 'cannon') {
    // Tapered cast-iron barrel with brass rings
    ctx.fillStyle = metallicGrad(ctx, -14, -12, 20, 8, '#5f6b7d', '#29303b', '#101318');
    ctx.strokeStyle = '#0c0f14'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(20, -7); ctx.lineTo(20, 5); ctx.lineTo(-14, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = metallicGrad(ctx, -4, -10, 4, 8, '#ffe28a', '#c98e2a', '#6e4909');
    ctx.fillRect(-11, -10, 4, 19); ctx.fillRect(6, -8, 4, 14);
    ctx.fillStyle = '#080a0d';
    ctx.beginPath(); ctx.ellipse(20, -1, 3, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    // Sizzling fuse spark
    ctx.fillStyle = '#ffae33';
    ctx.beginPath(); ctx.arc(-13, -13, 3.2 + Math.sin(time * 22) * 1.2, 0, Math.PI * 2); ctx.fill();
    // Oak carriage + spoked wheel
    ctx.fillStyle = metallicGrad(ctx, -14, 4, 10, 14, '#ab6e3a', '#633a18', '#331c0a');
    roundRect(ctx, -14, 4, 24, 9, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#3d220d'; ctx.strokeStyle = '#c9973e'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-3, 11, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c9973e'; ctx.beginPath(); ctx.arc(-3, 11, 2, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'seagull') {
    const flap = Math.sin(time * 14) * 9;
    ctx.fillStyle = metallicGrad(ctx, -20, -10, 20, 8, '#ffffff', '#dce4ed', '#8494a8');
    ctx.strokeStyle = '#3a4659'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-22, -4 + flap); ctx.quadraticCurveTo(-9, -12 + flap * 0.5, 0, -2); ctx.quadraticCurveTo(9, -12 + flap * 0.5, 22, -4 + flap); ctx.quadraticCurveTo(10, 2, 0, 6); ctx.quadraticCurveTo(-10, 2, -22, -4 + flap); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffae33';
    ctx.beginPath(); ctx.moveTo(6, -1); ctx.lineTo(14, 1); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b1d24'; ctx.beginPath(); ctx.arc(4, -1, 1.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'spider') {
    // 8 articulated chitin legs
    ctx.strokeStyle = '#1c1124'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const m = Math.sin(time * 14 + i * 2) * 3;
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-14, -7 + i * 5 + m); ctx.lineTo(-20, 8 + i * 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(14, -7 + i * 5 - m); ctx.lineTo(20, 8 + i * 3); ctx.stroke();
    }
    // Glossy segmented body + venom green markings
    ctx.fillStyle = metallicGrad(ctx, -14, -10, 14, 10, '#6e3d8a', '#351b45', '#170a21');
    ctx.strokeStyle = '#0f0617'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(-4, 0, 11, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(7, 1, 7, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5eff9c';
    ctx.beginPath(); ctx.moveTo(-7, -3); ctx.lineTo(-2, 0); ctx.lineTo(-7, 3); ctx.lineTo(-10, 0); ctx.closePath(); ctx.fill();
    // Crimson eye cluster + fangs
    ctx.fillStyle = '#ff384c';
    ctx.beginPath(); ctx.arc(10, -1, 2, 0, Math.PI * 2); ctx.arc(7, -3, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8e2d5'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(13, 3); ctx.lineTo(16, 7); ctx.stroke();
  } else if (e.type === 'dart_trap') {
    // Carved Mayan stone jaguar idol head
    ctx.fillStyle = metallicGrad(ctx, -14, -15, 14, 15, '#9c9273', '#635c46', '#332f22');
    ctx.strokeStyle = '#1f1c14'; ctx.lineWidth = 1.6;
    roundRect(ctx, -14, -14, 28, 28, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4e9c49';
    ctx.fillRect(-13, -13, 10, 4);
    // Glowing ruby carved eyes
    ctx.fillStyle = '#ff4a4a';
    ctx.beginPath(); ctx.arc(2, -5, 3, 0, Math.PI * 2); ctx.arc(-6, -5, 2.5, 0, Math.PI * 2); ctx.fill();
    // Blowpipe nozzle
    ctx.fillStyle = '#1c1812';
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1.8;
    ctx.fillRect(6, 1, 13, 8); ctx.strokeRect(6, 1, 13, 8);
  } else if (e.type === 'wasp') {
    const buzz = Math.sin(time * 40) * 6;
    // Translucent shimmering wings
    ctx.fillStyle = 'rgba(220, 248, 255, 0.58)';
    ctx.strokeStyle = 'rgba(130, 190, 220, 0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(-4, -11 + buzz * 0.4, 10, 5, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(2, -11 - buzz * 0.4, 8, 4, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Striped amber-black abdomen
    ctx.fillStyle = metallicGrad(ctx, -12, -5, 8, 6, '#ffe066', '#f2aa18', '#995c05');
    ctx.strokeStyle = '#1c1608'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(-5, 2, 11, 6.5, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1c1608';
    ctx.fillRect(-10, -4, 3, 12); ctx.fillRect(-3, -4, 3, 12);
    // Stinger
    ctx.beginPath(); ctx.moveTo(-15, 2); ctx.lineTo(-22, 4); ctx.lineTo(-15, 5); ctx.closePath(); ctx.fill();
    // Head + compound eye
    ctx.fillStyle = '#292114';
    ctx.beginPath(); ctx.arc(8, -1, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4a2e';
    ctx.beginPath(); ctx.ellipse(10.5, -2, 2.8, 3.5, 0.1, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'clown_bot') {
    const bob = Math.sin(time * 11) * 2.5;
    // Spinning brass wind-up key on back!
    ctx.save();
    ctx.translate(-12, 0 + bob); ctx.rotate(time * 6);
    ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(-4, -3, 3.5, 0, Math.PI * 2); ctx.arc(-4, 3, 3.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // Harlequin body
    ctx.fillStyle = metallicGrad(ctx, -11, -7 + bob, 11, 14, '#ff7ab3', '#c92a75', '#6e103c');
    ctx.strokeStyle = '#2b091a'; ctx.lineWidth = 1.4;
    roundRect(ctx, -10.5, -7 + bob, 21, 21, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4be8ff';
    ctx.beginPath(); ctx.moveTo(0, -4 + bob); ctx.lineTo(5, 3 + bob); ctx.lineTo(0, 10 + bob); ctx.lineTo(-5, 3 + bob); ctx.closePath(); ctx.fill();
    // Porcelain robot head + red nose
    ctx.fillStyle = '#fff5ea';
    ctx.beginPath(); ctx.arc(0, -14 + bob, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff3838';
    ctx.beginPath(); ctx.arc(5.5, -13 + bob, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1d26';
    ctx.beginPath(); ctx.arc(2.5, -16 + bob, 1.8, 0, Math.PI * 2); ctx.fill();
    // Twin jester cap with golden bells
    ctx.fillStyle = '#3ad9ff';
    ctx.beginPath(); ctx.moveTo(-8, -20 + bob); ctx.quadraticCurveTo(-14, -29 + bob, -18, -22 + bob); ctx.lineTo(-2, -22 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6b9e';
    ctx.beginPath(); ctx.moveTo(2, -22 + bob); ctx.quadraticCurveTo(10, -32 + bob, 15, -24 + bob); ctx.lineTo(8, -20 + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd952';
    ctx.beginPath(); ctx.arc(-18, -22 + bob, 3, 0, Math.PI * 2); ctx.arc(15, -24 + bob, 3, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'confetti_turret') {
    // Peppermint carnival cannon
    ctx.fillStyle = metallicGrad(ctx, -14, -12, 20, 8, '#ff73b9', '#9d2cc9', '#4a1066');
    ctx.strokeStyle = '#fff2b3'; ctx.lineWidth = 2;
    roundRect(ctx, -14, -11, 32, 20, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(-6, -10, 5, 18); ctx.fillRect(6, -10, 5, 18);
    ctx.fillStyle = '#ffd952';
    ctx.fillRect(14, -13, 5, 24);
    ctx.fillStyle = '#4f3822'; ctx.fillRect(-10, 9, 20, 6);
  } else if (e.type === 'balloon_imp') {
    // Curly ribbon tail
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(0, 11); ctx.quadraticCurveTo(-5, 17, 2, 22); ctx.stroke();
    // Little imp wings
    const flap = Math.sin(time * 16) * 6;
    ctx.fillStyle = '#992266';
    ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-20, -10 + flap); ctx.lineTo(-14, 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -2); ctx.lineTo(20, -10 + flap); ctx.lineTo(14, 4); ctx.closePath(); ctx.fill();
    // Glossy balloon body with crescent specular highlight
    ctx.fillStyle = metallicGrad(ctx, -10, -12, 10, 12, '#ff99cc', '#f03e85', '#8a1242');
    ctx.strokeStyle = '#4a0b24'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, -1, 11, 12.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-4, -6, 3, 5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe600';
    ctx.beginPath(); ctx.arc(4, -2, 2.2, 0, Math.PI * 2); ctx.arc(-2, -2, 2, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'cyber_guard') {
    const bob = Math.sin(time * 9) * 1.5;
    // Armored boots
    ctx.fillStyle = '#1f2b3b'; ctx.fillRect(-8, 10, 6, 9); ctx.fillRect(2, 10, 6, 9);
    // Segmented titanium torso
    ctx.fillStyle = metallicGrad(ctx, -12, -8 + bob, 12, 12, '#a3bbd6', '#4a607a', '#1d2838');
    ctx.strokeStyle = '#111824'; ctx.lineWidth = 1.5;
    roundRect(ctx, -11, -8 + bob, 22, 20, 5); ctx.fill(); ctx.stroke();
    // Glowing cyan chest core
    ctx.fillStyle = '#4ce8ff';
    ctx.shadowColor = '#4ce8ff'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(1, 1 + bob, 4, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    // Sci-fi visor helmet
    ctx.fillStyle = metallicGrad(ctx, -10, -24 + bob, 10, -8 + bob, '#c9dceb', '#4c6078', '#1b2636');
    ctx.beginPath(); ctx.arc(0, -15 + bob, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#52f0ff';
    ctx.fillRect(-1, -18 + bob, 10.5, 5);
    // Plasma baton
    ctx.fillStyle = '#ff5ef7'; ctx.shadowColor = '#ff5ef7'; ctx.shadowBlur = 8;
    ctx.fillRect(10, -12 + bob, 4, 18); ctx.shadowBlur = 0;
  } else if (e.type === 'drone') {
    // Down thruster glow
    ctx.fillStyle = 'rgba(76, 212, 247, 0.5)';
    ctx.beginPath(); ctx.ellipse(0, 12, 8, 4 + Math.random() * 2, 0, 0, Math.PI * 2); ctx.fill();
    // Twin metallic stabilizer ring
    ctx.fillStyle = metallicGrad(ctx, -18, -10, 18, 10, '#dce8f5', '#647d99', '#253345');
    ctx.strokeStyle = '#111824'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Scanning crimson eye lens
    ctx.fillStyle = '#ff3860';
    ctx.shadowColor = '#ff3860'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(7, 0, 4.8, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd1dc';
    ctx.beginPath(); ctx.arc(8.5, -1.5, 1.8, 0, Math.PI * 2); ctx.fill();
  } else {
    // Quantum laser turret
    ctx.fillStyle = metallicGrad(ctx, -14, -14, 14, 14, '#7d9ab8', '#334861', '#15202e');
    ctx.strokeStyle = '#0d141f'; ctx.lineWidth = 1.6;
    roundRect(ctx, -14, -13, 28, 25, 6); ctx.fill(); ctx.stroke();
    // Twin rail barrels
    ctx.fillStyle = '#91b4d4';
    ctx.fillRect(8, -7, 15, 4); ctx.fillRect(8, 2, 15, 4);
    ctx.fillStyle = '#52f0ff';
    ctx.shadowColor = '#52f0ff'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(1, -1, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#182230';
    ctx.fillRect(-11, 10, 22, 6);
  }
  ctx.restore();
}

// ---------- TOWERING, MENACING TOMATOR BOSS (1.45× larger!) ----------
export function drawTomator(ctx, boss, time) {
  ctx.save();
  const cx = boss.x + boss.w / 2;
  const cy = boss.y + boss.h / 2 + Math.sin(time * 2.8) * 9;
  ctx.translate(cx, cy);
  if (boss.flash > 0) ctx.globalAlpha = 0.52;

  ctx.save();
  ctx.scale(1.38, 1.38);

  // Twin plasma hover jets
  ctx.fillStyle = 'rgba(76, 232, 255, 0.55)';
  ctx.shadowColor = '#4ce8ff'; ctx.shadowBlur = 18;
  ctx.beginPath(); ctx.ellipse(-20, 34, 12, 6 + Math.random() * 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(20, 34, 12, 6 + Math.random() * 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  // Rotating holo ring around throne
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 217, 102, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  ctx.beginPath(); ctx.ellipse(0, 20, 52, 19, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();

  // Armored Saucer Throne
  ctx.fillStyle = metallicGrad(ctx, -46, 6, 46, 36, '#7a8ea8', '#33425c', '#151c29');
  ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 20, 46, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4cd4f7';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.arc(i * 15, 24, 3, 0, Math.PI * 2); ctx.fill();
  }

  // Regal Armored Shoulders
  ctx.fillStyle = metallicGrad(ctx, -34, -6, 34, 16, '#b8426f', '#6b1c3c', '#300b1b');
  ctx.strokeStyle = '#ffd052'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(0, 12, 34, 14, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Tomato-Alien Head
  ctx.fillStyle = metallicGrad(ctx, -28, -32, 28, 18, '#c94976', '#872448', '#420d21');
  ctx.strokeStyle = '#240814'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, -5, 29, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Ornate Golden War Crown with glowing emerald gem
  ctx.fillStyle = metallicGrad(ctx, -22, -46, 22, -20, '#fff29c', '#e6aa2e', '#8c5a08');
  ctx.strokeStyle = '#382204'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-22, -22); ctx.lineTo(-17, -42); ctx.lineTo(-7, -29);
  ctx.lineTo(0, -47); ctx.lineTo(7, -29); ctx.lineTo(17, -42); ctx.lineTo(22, -22);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#44f59f';
  ctx.beginPath(); ctx.arc(0, -30, 4, 0, Math.PI * 2); ctx.fill();

  // Glowing alien visor eyes
  ctx.fillStyle = '#6cf7ff';
  ctx.shadowColor = '#6cf7ff'; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.ellipse(-10, -8, 8.5, 5, 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(10, -8, 8.5, 5, -0.22, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;

  // Evil golden grin
  ctx.strokeStyle = '#ffe58f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-12, 8); ctx.quadraticCurveTo(0, 19, 12, 8); ctx.stroke();

  // Shield shimmer while invulnerable
  if (boss.invuln > 0) {
    ctx.strokeStyle = `rgba(110, 240, 255, ${0.4 + Math.sin(time * 28) * 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -2, 46, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();

  // Crisp Boss Name + HP Bar
  ctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
  ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 1.8;
  roundRect(ctx, -64, -92, 128, 22, 11); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe58f';
  ctx.font = 'bold 11px Fredoka, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('👑 TOMATOR', 0, -77);
  const pct = Math.max(0, boss.hp / boss.maxHp);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, -56, -66, 112, 10, 5); ctx.fill();
  ctx.fillStyle = pct > 0.5 ? '#ff595e' : '#ffbe0b';
  roundRect(ctx, -55, -65, 110 * pct, 8, 4); ctx.fill();
  ctx.restore();
}

export function drawPickup(ctx, p, time) {
  const cx = p.x;
  const cy = p.y + Math.sin(time * 4 + p.x) * 4;
  ctx.save();
  ctx.translate(cx, cy);
  if (p.kind === 'gem') {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    glow.addColorStop(0, 'rgba(100, 240, 255, 0.9)');
    glow.addColorStop(1, 'rgba(100, 240, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = metallicGrad(ctx, -13, -15, 13, 15, '#ffffff', '#4be8ff', '#1668d4');
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(13, 0); ctx.lineTo(0, 16); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(6, -1); ctx.lineTo(0, 2); ctx.lineTo(-6, -1); ctx.closePath(); ctx.fill();
  } else if (p.kind.startsWith('key_')) {
    const [hi, mid, lo] = p.kind === 'key_gold'
      ? ['#fff29c', '#f6c453', '#8c5a0d']
      : p.kind === 'key_red'
        ? ['#ffb0bd', '#ff4d6d', '#7d1626']
        : ['#ccf7ff', '#4cd4f7', '#135773'];
    ctx.shadowColor = mid; ctx.shadowBlur = 10;
    ctx.fillStyle = metallicGrad(ctx, -14, -10, 16, 10, hi, mid, lo);
    ctx.strokeStyle = '#1f160a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-7, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(1, -3.5, 16, 7); ctx.strokeRect(1, -3.5, 16, 7);
    ctx.fillRect(10, 3.5, 3.5, 5.5); ctx.fillRect(14, 3.5, 3.5, 5.5);
    ctx.shadowBlur = 0;
  } else if (p.kind === 'food') {
    // Detailed roasted Viking turkey leg!
    ctx.strokeStyle = '#2e1608'; ctx.lineWidth = 1.6;
    ctx.fillStyle = '#f5eedf';
    roundRect(ctx, -14, 1, 13, 5, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = metallicGrad(ctx, -4, -11, 14, 11, '#f29b4b', '#b8531c', '#5c2308');
    ctx.beginPath(); ctx.ellipse(4, -2, 11, 9, -0.35, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,160,0.45)';
    ctx.beginPath(); ctx.ellipse(2, -5, 5, 3, -0.35, 0, Math.PI * 2); ctx.fill();
  } else if (p.kind === 'bomb') {
    ctx.fillStyle = metallicGrad(ctx, -12, -8, 12, 14, '#5e6b7d', '#222834', '#0b0e14');
    ctx.strokeStyle = '#0a0c12'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 3, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(-4, -2, 3.5, 5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8b99ad';
    ctx.fillRect(-4, -11, 8, 4);
    ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(9, -18, 13, -11); ctx.stroke();
    ctx.fillStyle = '#ff9633';
    ctx.shadowColor = '#ffae33'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(13, -11, 4.5 + Math.sin(time * 22) * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

export function drawSwitch(ctx, sw, time) {
  const x = sw.x * TILE + TILE / 2;
  const y = sw.y * TILE + TILE;
  ctx.save();
  if (sw.kind === 'brazier') {
    ctx.fillStyle = metallicGrad(ctx, x - 16, y - 24, x + 16, y, '#85705c', '#4a3d33', '#241d17');
    ctx.strokeStyle = '#17110d'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - 16, y - 22); ctx.lineTo(x + 16, y - 22); ctx.lineTo(x + 10, y - 10); ctx.lineTo(x - 10, y - 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillRect(x - 6, y - 10, 12, 10);
    if (sw.active) {
      const f = Math.sin(time * 15) * 4;
      ctx.shadowColor = '#ff8822'; ctx.shadowBlur = 16;
      ctx.fillStyle = '#ff731c';
      ctx.beginPath(); ctx.moveTo(x - 13, y - 22); ctx.quadraticCurveTo(x, y - 54 + f, x + 13, y - 22); ctx.fill();
      ctx.fillStyle = '#ffe975';
      ctx.beginPath(); ctx.moveTo(x - 7, y - 22); ctx.quadraticCurveTo(x, y - 40 - f, x + 7, y - 22); ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = 'rgba(255, 165, 65, 0.35)';
      ctx.beginPath(); ctx.arc(x, y - 30, 8, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('🔥', x, y - 26);
    }
  } else {
    ctx.fillStyle = metallicGrad(ctx, x - 15, y - 10, x + 15, y, '#7c8da6', '#465469', '#212936');
    ctx.strokeStyle = '#141a24'; ctx.lineWidth = 1.5;
    roundRect(ctx, x - 15, y - 10, 30, 10, 4); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.translate(x, y - 10);
    ctx.rotate(sw.active ? 0.65 : -0.65);
    ctx.strokeStyle = '#e0e7f2'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -25); ctx.stroke();
    ctx.fillStyle = sw.active ? '#44d38a' : '#ff6b6b';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(0, -26, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }
  ctx.restore();
}

export function drawDoor(ctx, d) {
  if (d.open) return;
  const x = d.x * TILE;
  const y = d.y * TILE;
  const h = d.h * TILE;
  const cols = {
    gold: ['#fff0a6', '#d49a35', '#6e4709'],
    red: ['#ffa6b5', '#d93855', '#5c0e1d'],
    blue: ['#ccf7ff', '#31b3d9', '#0e475e'],
  };
  const [hi, mid, lo] = cols[d.color] || cols.gold;
  ctx.fillStyle = metallicGrad(ctx, x + 6, y, x + TILE - 6, y, lo, mid, hi);
  ctx.strokeStyle = '#11161f'; ctx.lineWidth = 2.4;
  ctx.fillRect(x + 7, y, TILE - 14, h);
  ctx.strokeRect(x + 7, y, TILE - 14, h);
  // Horizontal iron reinforcement bars
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let by = y + 18; by < y + h - 8; by += 26) {
    ctx.fillRect(x + 8, by, TILE - 16, 4);
  }
  // Ornate keyhole
  ctx.fillStyle = '#10141c';
  ctx.beginPath(); ctx.arc(x + TILE / 2, y + h / 2 - 5, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x + TILE / 2 - 3.5, y + h / 2, 7, 13);
}
