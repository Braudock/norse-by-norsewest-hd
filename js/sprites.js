// High-resolution illustrated vector renderer for heroes, portraits, enemies, Tomator, tiles & props
import { TILE, WORLD_THEMES } from './constants.js?v=2';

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
    ctx.translate(cx, h.y - (h.id === 'baleog' ? 31 : 17) + bob);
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
    const visualH = h.h * (h.mini ? 1.04 : h.id === 'baleog' ? 1.36 : 1.13);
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
  if (!h.mini) ctx.scale(1.10,1.10);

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
    ctx.fillStyle = theme.tileDark;
    roundRect(ctx, x, y, TILE, 14, 4); ctx.fill();
    ctx.fillStyle = theme.tileTrim;
    roundRect(ctx, x + 1, y + 1, TILE - 2, 6, 3); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + 6, y + 14, 5, 6);
    ctx.fillRect(x + TILE - 11, y + 14, 5, 6);
  } else if (ch === 'L') {
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(x + 8, y, 6, TILE);
    ctx.fillRect(x + TILE - 14, y, 6, TILE);
    ctx.fillStyle = '#c48a4a';
    for (let ry = 8; ry < TILE; ry += 14) {
      ctx.fillRect(x + 9, y + ry, TILE - 18, 5);
    }
  } else if (ch === 'W') {
    // Cracked wall (Erik headbutt / bomb!)
    ctx.fillStyle = '#665142';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = '#ffcb57';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#1b120d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 6); ctx.lineTo(x + 22, y + 24); ctx.lineTo(x + 14, y + 40);
    ctx.moveTo(x + 22, y + 24); ctx.lineTo(x + 38, y + 16);
    ctx.moveTo(x + 28, y + 28); ctx.lineTo(x + 40, y + 42);
    ctx.stroke();
    // Subtle icon hint
    ctx.fillStyle = 'rgba(255, 203, 87, 0.25)';
    ctx.beginPath(); ctx.arc(x + 24, y + 24, 6, 0, Math.PI * 2); ctx.fill();
  } else if (ch === 'C') {
    // Cracked ceiling (Erik turbo jump!)
    ctx.fillStyle = '#4e5d75';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = '#4cd4f7';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#16202e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 44); ctx.lineTo(x + 24, y + 24); ctx.lineTo(x + 38, y + 42);
    ctx.moveTo(x + 24, y + 24); ctx.lineTo(x + 20, y + 6);
    ctx.stroke();
    // Up chevron glow
    ctx.fillStyle = `rgba(76, 212, 247, ${0.45 + Math.sin(time * 5) * 0.25})`;
    ctx.beginPath(); ctx.moveTo(x + 24, y + 31); ctx.lineTo(x + 16, y + 41); ctx.lineTo(x + 32, y + 41); ctx.closePath(); ctx.fill();
  } else if (ch === 'f') {
    // Weak floor (Olaf gas stomp!)
    ctx.fillStyle = '#6f7f4f';
    ctx.fillRect(x, y, TILE, 18);
    ctx.strokeStyle = '#b4ff6b';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, TILE - 4, 14);
    ctx.strokeStyle = '#202614';
    ctx.beginPath(); ctx.moveTo(x + 12, y + 2); ctx.lineTo(x + 22, y + 10); ctx.lineTo(x + 34, y + 3); ctx.stroke();
    // Down chevron hint
    ctx.fillStyle = `rgba(148, 255, 110, ${0.5 + Math.sin(time * 5) * 0.25})`;
    ctx.beginPath(); ctx.moveTo(x + 24, y + 26); ctx.lineTo(x + 16, y + 19); ctx.lineTo(x + 32, y + 19); ctx.closePath(); ctx.fill();
  } else if (ch === 'i') {
    // Ice/timber barrier (Scorch fireball!)
    const g = ctx.createLinearGradient(x, y, x + TILE, y + TILE);
    g.addColorStop(0, '#8fe8ff');
    g.addColorStop(1, '#3b9cc9');
    ctx.fillStyle = g;
    ctx.fillRect(x + 2, y, TILE - 4, TILE);
    ctx.strokeStyle = '#d9f8ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 4, y + 2, TILE - 8, TILE - 4);
    ctx.strokeStyle = 'rgba(255, 150, 50, 0.8)';
    ctx.beginPath(); ctx.arc(x + 24, y + 24, 6 + Math.sin(time * 6) * 2, 0, Math.PI * 2); ctx.stroke();
  } else if (ch === '~') {
    // Animated translucent water
    ctx.fillStyle = theme.waterBody;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = theme.waterTop;
    ctx.beginPath();
    ctx.moveTo(x, y + 6);
    ctx.quadraticCurveTo(x + TILE * 0.25, y + Math.sin(time * 4 + c) * 4, x + TILE * 0.5, y + 6);
    ctx.quadraticCurveTo(x + TILE * 0.75, y + 12 + Math.cos(time * 4 + c) * 4, x + TILE, y + 6);
    ctx.lineTo(x + TILE, y + 16);
    ctx.lineTo(x, y + 16);
    ctx.closePath();
    ctx.fill();
  } else if (ch === '^') {
    // Spikes
    ctx.fillStyle = '#333b4a';
    ctx.fillRect(x, y + TILE - 8, TILE, 8);
    for (let i = 0; i < 3; i++) {
      const sx = x + i * 16;
      const g = ctx.createLinearGradient(sx, y + 14, sx + 16, y + TILE - 8);
      g.addColorStop(0, '#eef5ff');
      g.addColorStop(1, '#7a8a9e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx + 1, y + TILE - 8);
      ctx.lineTo(sx + 8, y + 14);
      ctx.lineTo(sx + 15, y + TILE - 8);
      ctx.closePath();
      ctx.fill();
    }
  } else if (ch === 'H') {
    // Golden Grapple Hook (for Baleog!)
    const hx = x + TILE / 2;
    const hy = y + TILE / 2;
    const pulse = 1 + Math.sin(time * 5) * 0.14;
    ctx.strokeStyle = 'rgba(255, 215, 90, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(hx, hy, 18 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffd052';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(hx, hy, 10, 0, Math.PI * 1.45); ctx.stroke();
    ctx.fillStyle = '#45d7ff';
    ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2); ctx.fill();
    // Chain up
    ctx.strokeStyle = '#8b99ad';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, y - 48); ctx.lineTo(hx, hy - 10); ctx.stroke();
  } else if (ch === 'S') {
    // Spring bounce pad
    const bounce = Math.abs(Math.sin(time * 3)) * 2;
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(x + 8, y + TILE - 10, TILE - 16, 10);
    ctx.strokeStyle = '#cfd8e3';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + TILE - 10);
    ctx.lineTo(x + 36, y + TILE - 18 + bounce);
    ctx.lineTo(x + 12, y + TILE - 25 + bounce);
    ctx.lineTo(x + 36, y + TILE - 31 + bounce);
    ctx.stroke();
    ctx.fillStyle = '#ff5e5e';
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 2;
    roundRect(ctx, x + 4, y + TILE - 38 + bounce, TILE - 8, 10, 5);
    ctx.fill(); ctx.stroke();
  }
}

export function drawPortal(ctx, px, py, time, insideCount, neededCount) {
  const cx = px * TILE + TILE / 2;
  const cy = py * TILE + TILE * 0.45;
  ctx.save();
  ctx.translate(cx, cy);
  // Outer runic ring
  ctx.strokeStyle = '#ffd966';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(0, 0, 32, 46, 0, 0, Math.PI * 2); ctx.stroke();
  // Swirling vortex
  const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 42);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.3, '#54f0ff');
  g.addColorStop(0.7, '#2772ff');
  g.addColorStop(1, 'rgba(18, 28, 70, 0.2)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(0, 0, 27, 40, 0, 0, Math.PI * 2); ctx.fill();
  // Rotating runes arc
  ctx.save();
  ctx.rotate(time * 2.2);
  ctx.strokeStyle = 'rgba(255, 244, 175, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([8, 10]);
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  // Counter badge
  ctx.fillStyle = insideCount === neededCount ? '#44d38a' : '#0f1726';
  ctx.strokeStyle = '#ffd966';
  ctx.lineWidth = 2;
  roundRect(ctx, -20, -64, 40, 20, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = insideCount === neededCount ? '#062112' : '#f4efe3';
  ctx.font = 'bold 12px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${insideCount}/${neededCount}`, 0, -50);
  ctx.restore();
}

export function drawEnemy(ctx, e, time) {
  ctx.save();
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  if (e.flash > 0) ctx.globalAlpha = 0.55;
  ctx.translate(cx, cy);
  ctx.scale(e.dir || 1, 1);

  if (e.type === 'skeleton') {
    const bob = Math.sin(time * 10) * 2;
    ctx.fillStyle = '#e8e2d5';
    roundRect(ctx, -8, -4 + bob, 16, 16, 4); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -14 + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1b24';
    ctx.beginPath(); ctx.arc(3, -15 + bob, 2.5, 0, Math.PI * 2); ctx.arc(-3, -15 + bob, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7c8a9e';
    ctx.fillRect(10, -18 + bob, 4, 24);
  } else if (e.type === 'bat' || e.type === 'seagull' || e.type === 'wasp' || e.type === 'balloon_imp') {
    const flap = Math.sin(time * 16) * 10;
    const bodyCol = e.type === 'bat' ? '#614180' : e.type === 'seagull' ? '#f2f5f7' : e.type === 'wasp' ? '#f5c527' : '#ff5e9c';
    ctx.fillStyle = bodyCol;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -8 + flap); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(22, -8 + flap); ctx.lineTo(10, 8); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.type === 'bat' ? '#ff4a4a' : '#1b1b24';
    ctx.beginPath(); ctx.arc(4, -2, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'ghost') {
    ctx.fillStyle = 'rgba(180, 235, 255, 0.85)';
    ctx.beginPath(); ctx.arc(0, -6, 15, Math.PI, 0); ctx.lineTo(15, 16); ctx.lineTo(6, 10); ctx.lineTo(0, 16); ctx.lineTo(-6, 10); ctx.lineTo(-15, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#182436';
    ctx.beginPath(); ctx.arc(5, -7, 3, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'pirate') {
    ctx.fillStyle = '#b03434';
    roundRect(ctx, -11, -6, 22, 24, 5); ctx.fill();
    ctx.fillStyle = '#f2bf96';
    ctx.beginPath(); ctx.arc(0, -14, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d222e';
    ctx.beginPath(); ctx.arc(0, -17, 11, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffcb57';
    ctx.fillRect(-11, -18, 22, 3);
    ctx.fillStyle = '#d6e6f5';
    ctx.fillRect(10, -4, 14, 4);
  } else if (e.type === 'spider') {
    ctx.strokeStyle = '#1d1424'; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-18, -6 + i * 7 + Math.sin(time * 12 + i) * 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, -6 + i * 7 + Math.cos(time * 12 + i) * 3); ctx.stroke();
    }
    ctx.fillStyle = '#402652';
    ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4f4f';
    ctx.beginPath(); ctx.arc(5, -3, 2.6, 0, Math.PI * 2); ctx.arc(-1, -3, 2.6, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === 'clown_bot') {
    ctx.fillStyle = '#ff4d94';
    roundRect(ctx, -12, -8, 24, 24, 7); ctx.fill();
    ctx.fillStyle = '#fff5e6';
    ctx.beginPath(); ctx.arc(0, -16, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff3838';
    ctx.beginPath(); ctx.arc(6, -15, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3ad9ff';
    ctx.beginPath(); ctx.moveTo(-10, -22); ctx.lineTo(0, -34); ctx.lineTo(10, -22); ctx.fill();
  } else if (e.type === 'cyber_guard') {
    ctx.fillStyle = '#4f647d';
    roundRect(ctx, -12, -10, 24, 28, 5); ctx.fill();
    ctx.fillStyle = '#223142';
    ctx.beginPath(); ctx.arc(0, -18, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4cd4f7';
    ctx.fillRect(0, -21, 10, 5);
  } else if (e.type === 'drone') {
    ctx.fillStyle = '#5f7691';
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff4a6e';
    ctx.beginPath(); ctx.arc(6, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    // Stationary shooters: cannon / dart_trap / confetti_turret / laser_turret
    ctx.fillStyle = e.type === 'cannon' ? '#2c3038' : e.type === 'dart_trap' ? '#5e4b32' : e.type === 'confetti_turret' ? '#9e38a8' : '#2f455e';
    roundRect(ctx, -16, -14, 30, 28, 6); ctx.fill();
    ctx.fillStyle = e.type === 'laser_turret' ? '#4cd4f7' : '#d9a441';
    ctx.fillRect(8, -7, 16, 14);
    ctx.fillStyle = '#1b1e26';
    ctx.beginPath(); ctx.arc(-6, 10, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawTomator(ctx, boss, time) {
  ctx.save();
  const cx = boss.x + boss.w / 2;
  const cy = boss.y + boss.h / 2 + Math.sin(time * 3) * 8;
  ctx.translate(cx, cy);
  if (boss.flash > 0) ctx.globalAlpha = 0.5;

  // Hover throne glow
  ctx.fillStyle = 'rgba(76, 212, 247, 0.35)';
  ctx.beginPath(); ctx.ellipse(0, 34, 44, 10, 0, 0, Math.PI * 2); ctx.fill();
  // Throne saucer
  ctx.fillStyle = '#384666';
  ctx.strokeStyle = '#ffd966';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 22, 46, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Alien body (tomato-purple overlord!)
  ctx.fillStyle = '#8b2f52';
  ctx.beginPath(); ctx.arc(0, -4, 30, 0, Math.PI * 2); ctx.fill();
  // Helmet crown
  ctx.fillStyle = '#ffd052';
  ctx.beginPath(); ctx.moveTo(-22, -22); ctx.lineTo(-14, -40); ctx.lineTo(-4, -28); ctx.lineTo(0, -44); ctx.lineTo(6, -28); ctx.lineTo(16, -40); ctx.lineTo(22, -22); ctx.closePath(); ctx.fill();
  // Glowing visor eyes
  ctx.fillStyle = '#6cf7ff';
  ctx.beginPath(); ctx.ellipse(-10, -8, 8, 5, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(10, -8, 8, 5, -0.2, 0, Math.PI * 2); ctx.fill();
  // Evil grin
  ctx.strokeStyle = '#ffe58f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-12, 8); ctx.quadraticCurveTo(0, 18, 12, 8); ctx.stroke();
  // HP bar above Tomator
  ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
  roundRect(ctx, -46, -62, 92, 12, 6); ctx.fill();
  const pct = Math.max(0, boss.hp / boss.maxHp);
  ctx.fillStyle = pct > 0.5 ? '#ff595e' : '#ffbe0b';
  roundRect(ctx, -44, -60, 88 * pct, 8, 4); ctx.fill();
  ctx.restore();
}

export function drawPickup(ctx, p, time) {
  const cx = p.x;
  const cy = p.y + Math.sin(time * 4 + p.x) * 4;
  ctx.save();
  ctx.translate(cx, cy);
  if (p.kind === 'gem') {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(0, 'rgba(90, 232, 255, 0.85)');
    glow.addColorStop(1, 'rgba(90, 232, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4be8ff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(12, 0); ctx.lineTo(0, 14); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (p.kind.startsWith('key_')) {
    const color = p.kind === 'key_gold' ? '#ffd952' : p.kind === 'key_red' ? '#ff5c72' : '#4cd4f7';
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1f160a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-6, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(1, -3, 15, 6); ctx.strokeRect(1, -3, 15, 6);
    ctx.fillRect(10, 3, 3, 5); ctx.fillRect(14, 3, 3, 5);
  } else if (p.kind === 'food') {
    ctx.font = '24px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🍗', 0, 0);
  } else if (p.kind === 'bomb') {
    ctx.fillStyle = '#222834';
    ctx.beginPath(); ctx.arc(0, 3, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd966'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -8); ctx.quadraticCurveTo(8, -16, 12, -10); ctx.stroke();
    ctx.fillStyle = '#ff9633';
    ctx.beginPath(); ctx.arc(12, -10, 4 + Math.sin(time * 20) * 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawSwitch(ctx, sw, time) {
  const x = sw.x * TILE + TILE / 2;
  const y = sw.y * TILE + TILE;
  ctx.save();
  if (sw.kind === 'brazier') {
    ctx.fillStyle = '#4a3d33';
    ctx.fillRect(x - 14, y - 22, 28, 12);
    ctx.fillRect(x - 6, y - 10, 12, 10);
    if (sw.active) {
      const f = Math.sin(time * 14) * 3;
      ctx.fillStyle = '#ff7b29';
      ctx.beginPath(); ctx.moveTo(x - 12, y - 22); ctx.quadraticCurveTo(x, y - 50 + f, x + 12, y - 22); ctx.fill();
      ctx.fillStyle = '#ffe570';
      ctx.beginPath(); ctx.moveTo(x - 6, y - 22); ctx.quadraticCurveTo(x, y - 38 - f, x + 6, y - 22); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 160, 60, 0.35)';
      ctx.beginPath(); ctx.arc(x, y - 28, 7, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Lever
    ctx.fillStyle = '#4f5d70';
    roundRect(ctx, x - 14, y - 10, 28, 10, 4); ctx.fill();
    ctx.save();
    ctx.translate(x, y - 10);
    ctx.rotate(sw.active ? 0.65 : -0.65);
    ctx.strokeStyle = '#d4dbe6'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -24); ctx.stroke();
    ctx.fillStyle = sw.active ? '#44d38a' : '#ff6b6b';
    ctx.beginPath(); ctx.arc(0, -25, 7, 0, Math.PI * 2); ctx.fill();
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
    gold: ['#f6c453', '#8c5a0d'],
    red: ['#ff6378', '#7d1626'],
    blue: ['#4cd4f7', '#135773'],
  };
  const [c1, c2] = cols[d.color] || cols.gold;
  const g = ctx.createLinearGradient(x, y, x + TILE, y);
  g.addColorStop(0, c2);
  g.addColorStop(0.5, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(x + 8, y, TILE - 16, h);
  ctx.strokeStyle = '#141922';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 8, y, TILE - 16, h);
  // Keyhole icon
  ctx.fillStyle = '#161a24';
  ctx.beginPath(); ctx.arc(x + TILE / 2, y + h / 2 - 4, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x + TILE / 2 - 3, y + h / 2, 6, 11);
}
