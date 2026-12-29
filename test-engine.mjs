import assert from 'node:assert/strict';
globalThis.window={devicePixelRatio:2};globalThis.matchMedia=()=>({matches:false});
globalThis.Image=class{constructor(){this.complete=false;this.naturalWidth=0;}};
const grad={addColorStop(){}};
const ctx=new Proxy({}, {get(t,k){if(k in t)return t[k];if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return ()=>{};},set(t,k,v){t[k]=v;return true;}});
const canvas=()=>({getContext:()=>ctx,width:1280,height:720});
globalThis.document={createElement:()=>canvas()};
const {GameEngine}=await import('./js/engine.js');
const {LEVELS}=await import('./js/levels.js');
const {audio}=await import('./js/audio.js');audio.muted=true;
const e=new GameEngine(canvas(),{});
const tick=(n=1)=>{for(let i=0;i<n;i++){e.update(1/120);e.justPressed.clear();}};
e.loadLevel(0);tick(10);
assert.equal(e.canvas.width,2560);
const olaf=e.heroes[2];e.switchHero(2);e.pressKey('Space');tick();e.releaseKey('Space');tick(10);assert(olaf.shieldUp);e.switchHero(0);tick(15);assert(olaf.shieldUp,'shield remains raised after switching hero');
const erik=e.heroes[0],x=erik.x;e.pressKey('ArrowRight');tick(30);e.releaseKey('ArrowRight');tick(14);assert(erik.x>x+20);assert(Math.abs(erik.vx)<2);
let y=erik.y;e.pressKey('Space');tick();e.releaseKey('Space');tick(15);assert(erik.y<y-10);e.pressKey('Space');tick();e.releaseKey('Space');assert(erik.jumpsUsed===2&&erik.vy<0);
e.switchHero(2);const center=olaf.x+olaf.w/2;e.pressKey('KeyF');tick();e.releaseKey('KeyF');assert(olaf.mini&&olaf.h===olaf.miniH&&!olaf.shieldUp);assert.equal(olaf.x+olaf.w/2,center);
e.pressKey('KeyF');tick();e.releaseKey('KeyF');assert(!olaf.mini);
e.setPaused(true);assert.equal(e.keys.size,0);assert(e.pausedByVisibility);e.setPaused(false);
// Verify actual shield landing from above.
e.loadLevel(0);tick(5);const O=e.heroes[2],E=e.heroes[0];O.shieldUp=true;
E.x=O.x+O.w/2-E.w/2;E.y=O.y-6-E.h-3;E.vy=160;E.grounded=false;
tick(4);assert(E.grounded);assert(Math.abs(E.y+E.h-(O.y-6))<1);
assert.equal(e.cycleZoom(),1.9);assert.equal(e.cycleZoom(),2.3);assert.equal(e.cycleZoom(),1);assert.equal(e.cycleZoom(),1.55);
for(let i=0;i<LEVELS.length;i++){e.loadLevel(i);tick(30);e.render();assert.equal(e.heroes.length,3);assert(e.heroes.every(h=>Number.isFinite(h.x+h.y)));assert(e.portal);for(const door of e.doors){for(let y=door.y;y<door.y+door.h;y++){assert(!e.isSolidTile(e.grid[y][door.x]),'door opening must not contain a solid tile')}} console.log('OK: ',e.level.id,e.heroes.map(h=>h.id).join(','));}
for(const id of ['3-1','5-1']){
 const idx=LEVELS.findIndex(l=>l.id===id);e.loadLevel(idx);tick(5);let h=e.heroes[2];e.switchHero(2);e.pressKey('ArrowUp');tick(120);e.releaseKey('ArrowUp');assert(h.y<420, id+' spawn ladder must be climbable');
}
// Portrait / landscape regression: canvas backing store matches the CSS box
// without distortion; the active hero is readable and centered after resize.
let dims={width:393,height:435};
const responsive=canvas();responsive.getBoundingClientRect=()=>dims;
const m=new GameEngine(responsive,{});
m.loadLevel(0);
assert.equal(responsive.width,786);assert.equal(responsive.height,870);
assert(Math.abs(m.viewW/m.viewH-393/435)<.001);
const hero=m.getActiveHero();
const heightCss=hero.h*1.24*m.zoom*dims.width/m.viewW;
assert(heightCss>=70, 'portrait hero must be at least 70 CSS px tall');
assert.equal(hero.h,56,'hitbox remains unchanged');
console.log('Portrait 393×435: hero visible height',heightCss.toFixed(1),'CSS px');
for(const shape of [{width:320,height:350},{width:393,height:435},{width:844,height:280},{width:1280,height:650}]){
 dims=shape;m.resizeCanvas();
 for(let i=0;i<LEVELS.length;i++){
   m.loadLevel(i);m.update(1/120);m.render();m.overview=true;m.render();m.overview=false;
   const h=m.getActiveHero(),x=(h.x+h.w/2-m.camX)*m.zoom,y=(h.y+h.h/2-m.camY)*m.zoom;
   assert(x>=0&&x<=m.viewW&&y>=0&&y<=m.viewH, 'active hero stays visible after resize');
   assert.equal(responsive.width,shape.width*2);assert.equal(responsive.height,shape.height*2);
 }
}
console.log('All gameplay and adaptive-camera checks passed');
