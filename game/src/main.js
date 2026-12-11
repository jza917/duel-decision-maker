import * as THREE from 'three';
import css from './hud.css';
import { loadWorld, V } from './world.js';
import { Station } from './station.js';
import { Sfx } from './audio.js';
import f5 from './barlow-condensed-latin-500-normal.woff2';
import f6 from './barlow-condensed-latin-600-normal.woff2';
import f7 from './barlow-condensed-latin-700-normal.woff2';
import m4 from './ibm-plex-mono-latin-400-normal.woff2';
import m5 from './ibm-plex-mono-latin-500-normal.woff2';
import m6 from './ibm-plex-mono-latin-600-normal.woff2';

import { DiscordSDK } from '@discord/embedded-app-sdk';
const OR = '#FF8A1F', CY = '#38D6F5';
// Inside Discord the page must finish the Embedded App SDK handshake or Discord keeps its loading screen up.
const DISCORD_APP_ID = '1580882585058414685';
let discord = null;
if (new URLSearchParams(location.search).get('frame_id')) { try { discord = new DiscordSDK(DISCORD_APP_ID); discord.ready().then(() => { window.__discordReady = true; }).catch(() => {}); } catch (e) { discord = null; } }
const W = 1920, H = 1080, BAR = 120, VIEW = 960;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const svg = (d, sw = 2.6, extra = '') => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${extra}>${d}</svg>`;
const ARROW = { U: 0, R: 90, D: 180, L: 270 };
const arrow = (d) => svg('<path d="M12 20V4"/><path d="m5 11 7-7 7 7"/>', 3, ` style="transform:rotate(${ARROW[d]}deg)"`);
const LOCK = svg('<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', 2.2);
const UNLOCK = svg('<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>', 2.2);
const MOUSE = `<svg role="img" aria-label="Left mouse button" width="66" height="88" viewBox="0 0 66 88" fill="none"><rect x="4" y="4" width="58" height="80" rx="29" stroke="#EDE8DC" stroke-width="3"/><path d="M33 4C17 4 4 17 4 33v5h29z" fill="${OR}" stroke="#EDE8DC" stroke-width="3" stroke-linejoin="round"/><path d="M33 4v34M4 38h58" stroke="#EDE8DC" stroke-width="3"/></svg>`;

// ------------------------------------------------------------------ DOM
const style = document.createElement('style');
const face = (fam, w, url) => `@font-face{font-family:'${fam}';font-weight:${w};font-display:block;src:url(${url}) format('woff2')}`;
style.textContent = face('Barlow Condensed', 500, f5) + face('Barlow Condensed', 600, f6) + face('Barlow Condensed', 700, f7) + face('IBM Plex Mono', 400, m4) + face('IBM Plex Mono', 500, m5) + face('IBM Plex Mono', 600, m6) + css;
document.head.appendChild(style);
const stage = document.createElement('div'); stage.id = 'stage'; document.body.appendChild(stage);
const canvas = document.createElement('canvas'); canvas.tabIndex = 0; stage.appendChild(canvas);
const hud = document.createElement('div'); hud.id = 'hud'; stage.appendChild(hud);
const halfHtml = (c) => `<div class="half ${c}"><div class="scrimT"></div><div class="scrimB"></div><div class="tag"><i></i><div><div class="k"></div><div class="n"></div></div></div><div class="dyn"></div><div class="hudbar"></div><div class="black"></div></div>`;
hud.innerHTML = `<div id="split" class="hide">${halfHtml('a')}${halfHtml('b')}<div class="divider"></div><div class="pill"><div class="l"></div><div class="t"></div></div><div id="center"></div><div id="over"></div></div>
<div id="title" class="ov title">
 <div class="top"><div class="wm">DUEL DECISION MAKER</div><div class="meta">PROTOTYPE / SOLO VS BOT / 9MM PISTOL</div></div>
 <div class="mid">
  <div class="card a"><label class="k" for="optA">YOU FIGHT FOR</label><input id="optA" maxlength="9" value="RAMEN" spellcheck="false" autocomplete="off"><div class="n">Player 1</div></div>
  <div class="q"><label class="k" for="ques">THE DECISION. ONE DUEL SETTLES IT.</label><input id="ques" maxlength="40" value="Where are we eating Friday?" spellcheck="false" autocomplete="off"><div class="vs">VS</div></div>
  <div class="card b"><label class="k" for="optB">THE BOT FIGHTS FOR</label><input id="optB" maxlength="9" value="TACOS" spellcheck="false" autocomplete="off"><div class="n">DUMMY-9</div></div>
 </div>
 <div class="bot">
  <div class="sets">
   <div class="set"><div class="k">CONTROLS</div><div class="seg" data-k="controls"><button type="button" data-v="keys">KEYBOARD</button><button type="button" data-v="mouse">MOUSE ONLY</button></div></div>
   <div class="set"><div class="k">BOT</div><div class="seg" data-k="bot"><button type="button" data-v="easy">EASY</button><button type="button" data-v="normal">NORMAL</button><button type="button" data-v="hard">HARD</button></div></div>
   <div class="set"><div class="k">MODIFIER</div><div class="seg" data-k="drug"><button type="button" data-v="off">NONE</button><button type="button" data-v="on">DRUGGED</button></div></div>
  </div>
  <div><button type="button" class="btn go" id="go">START DUEL</button><div class="how" id="how"></div></div>
 </div>
 <div class="cr">Pistol: "pistol 9mm" by DJMaesen (sketchfab.com/bumstrum), CC BY 4.0, split into parts with an added breech and recoil spring.</div>
</div>
<div id="res" class="hide"><div class="rtag"><i></i><div><div class="k"></div><div class="n"></div></div></div><div class="ov result"></div></div>`;
const $ = (s, r = hud) => r.querySelector(s);
const el = { split: $('#split'), title: $('#title'), res: $('#res'), pillL: $('.pill .l'), pillT: $('.pill .t'), center: $('#center'), over: $('#over') };
const halves = ['a', 'b'].map((c) => { const h = $('.half.' + c); return { root: h, tagK: $('.tag .k', h), tagN: $('.tag .n', h), dyn: $('.dyn', h), bar: $('.hudbar', h), black: $('.black', h) }; });
const cache = new Map();
const set = (node, html) => { if (cache.get(node) !== html) { cache.set(node, html); node.innerHTML = html; } };
const setText = (node, t) => { if (cache.get(node) !== t) { cache.set(node, t); node.textContent = t; } };

let scale = 1;
function fit() { scale = Math.min(window.innerWidth / W, window.innerHeight / H); stage.style.transform = `translate(${(window.innerWidth - W * scale) / 2}px,${(window.innerHeight - H * scale) / 2}px) scale(${scale})`; sizeRT(); }

// ------------------------------------------------------------------ renderer and final pass
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x020405, 1);
let rt = null, RW = 0, RH = 0;
const post = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { tD: { value: null }, uV: { value: [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(0, 0, 0, 0)] }, uN: { value: 1 }, uTime: { value: 0 }, uDrug: { value: 0 }, uExp: { value: 1.1 }, uFlash: { value: new THREE.Vector2(0, 0) }, uDark: { value: new THREE.Vector2(0, 0) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: `precision highp float; uniform sampler2D tD; uniform vec4 uV[2]; uniform int uN; uniform float uTime,uDrug,uExp; uniform vec2 uFlash,uDark; varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.); }
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec3 samp(vec2 uv, vec4 r){ return texture2D(tD, clamp(uv, r.xy+0.0012, r.xy+r.zw-0.0012)).rgb; }
void main(){
  int idx=-1; vec4 r=vec4(0.);
  for(int i=0;i<2;i++){ if(i<uN){ vec4 q=uV[i]; if(vUv.x>=q.x&&vUv.x<q.x+q.z&&vUv.y>=q.y&&vUv.y<q.y+q.w){ idx=i; r=q; } } }
  if(idx<0){ gl_FragColor=vec4(0.043,0.059,0.063,1.); return; }
  vec2 l=(vUv-r.xy)/r.zw; vec3 c;
  if(uDrug>0.001){
    vec2 w=vec2(sin(l.y*9.+uTime*1.7),cos(l.x*7.+uTime*1.3))*0.007*uDrug*r.zw;
    vec2 off=vec2(cos(uTime*.9+float(idx)),sin(uTime*1.13))*0.03*uDrug*r.zw;
    vec3 a=samp(vUv+w,r), b=samp(vUv+off+w,r), d=samp(vUv-off*0.8-w,r);
    c=(a*0.64+vec3(b.r*0.15,b.g*0.6,b.b*0.8)*0.5+vec3(d.r*0.85,d.g*0.2,d.b*0.55)*0.45)*0.82;
    c=mix(c,c*vec3(1.05,0.86,1.12),0.5);
  } else {
    float ca=0.0022*length(l-.5); vec2 dir=(l-.5)*r.zw;
    c=vec3(samp(vUv+dir*ca,r).r, samp(vUv,r).g, samp(vUv-dir*ca,r).b);
  }
  float f=idx==0?uFlash.x:uFlash.y; c+=vec3(1.,.82,.6)*f*1.6;
  c=aces(c*uExp*vec3(0.94,1.0,1.05));
  float v=smoothstep(0.92,0.28,length((l-.5)*vec2(1.,1.08))); c*=mix(0.42,1.,v);
  c=pow(c,vec3(1./2.2));
  c+= (hash(l*vec2(960.,960.)+fract(uTime)*91.7)-.5)*0.035;
  float dk=idx==0?uDark.x:uDark.y; c*=1.-dk;
  gl_FragColor=vec4(c,1.);
}`
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); quad.frustumCulled = false;
const postScene = new THREE.Scene(); postScene.add(quad); const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function sizeRT() {
  const k = Math.min(1.5, Math.max(0.5, scale * Math.min(window.devicePixelRatio || 1, 2))); const w = Math.round(W * k), h = Math.round(H * k);
  if (w === RW && h === RH) return; RW = w; RH = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false);
  if (rt) rt.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true }); post.uniforms.tD.value = rt.texture;
}

// ------------------------------------------------------------------ game state
const BOTS = { easy: { key: 0.66, err: 0.1, aim: 1.9, hit: 0.5 }, normal: { key: 0.44, err: 0.06, aim: 1.25, hit: 0.75 }, hard: { key: 0.29, err: 0.03, aim: 0.8, hit: 0.92 } };
const cfg = { controls: 'keys', bot: 'normal', drug: 'off', q: 'Where are we eating Friday?', a: 'RAMEN', b: 'TACOS' };
const G = { mode: 'loading', t: 0, time: 0, order: [], falseStart: false, unlockAt: 0, ending: null, winner: null, queue: [], mouse: { x: 480, y: 420, inA: false }, sway: { x: 0, y: 0 }, hover: null, clickLock: 0, botNext: 0, botAimAt: null, flash: [0, 0], dark: 0, missT: [0, 0], warnT: 0, seed: 1 };
let world, A, B, titleCam, sfx = new Sfx();
let rngS = 12345; const rng = () => { rngS = (rngS * 1664525 + 1013904223) >>> 0; return rngS / 4294967296; };

function makeOrder() {
  const a = ['barrel', 'spring', 'slide'], b = ['round', 'mag'], o = [];
  while (a.length || b.length) { const pickA = b.length === 0 || (a.length && rng() < a.length / (a.length + b.length)); o.push(pickA ? a.shift() : b.shift()); }
  o.push('rack'); return o;
}
function startDuel() {
  cfg.q = $('#ques').value.trim() || 'The decision'; cfg.a = ($('#optA').value.trim() || 'A').toUpperCase(); cfg.b = ($('#optB').value.trim() || 'B').toUpperCase();
  rngS = (G.seed++ * 2654435761 + (performance.now() | 0)) >>> 0;
  A.reset(); B.reset(); G.order = makeOrder(); G.mode = 'countdown'; G.t = 0; G.time = 0; G.falseStart = false; G.ending = null; G.winner = null; G.queue = []; G.hover = null; G.dark = 0; G.flash = [0, 0]; G.missT = [0, 0]; G.warnT = 0; G.botAimAt = null; G.beeps = 0; G.clickLock = 0; G.pend = null;
  el.title.classList.add('hide'); el.res.classList.add('hide'); el.split.classList.remove('hide'); canvas.focus();
  halves.forEach((h) => h.root.classList.toggle('drug', cfg.drug === 'on'));
}
function go() {
  G.mode = 'duel'; G.time = 0; G.unlockAt = G.falseStart ? 1.5 : 0;
  const n = cfg.controls === 'mouse' ? 1 : 4;
  A.begin(G.order, n, rng, cfg.controls === 'mouse'); B.begin(G.order, 4, rng); A.t0 = G.unlockAt; B.t0 = 0;
  G.botNext = 0.35 + rng() * 0.2;
}
function fire(st, hit) {
  const victim = st === A ? B : A; const m = st.shoot(); sfx.shot(); world.flash.position.copy(m); world.flash.intensity = 60; G.flash[st === A ? 0 : 1] = 0.32; G.flash[st === A ? 1 : 0] = 0.2;
  st.tShot = G.time;
  if (hit) { victim.hit(); setTimeout(() => sfx.ping(), 60); G.ending = { t: 0 }; G.winner = st; }
  else { G.missT[st === A ? 0 : 1] = 0.9; }
}
function finish() {
  G.mode = 'result'; const w = G.winner, pl = w === A; sfx.end(pl);
  el.split.classList.add('hide'); el.res.classList.remove('hide');
  const win = pl ? cfg.a : cfg.b, lose = pl ? cfg.b : cfg.a; const fs = Math.max(96, Math.min(250, Math.floor(1240 / Math.max(3, win.length))));
  const tt = (x) => (x == null ? null : x.toFixed(2) + ' s'); const loser = pl ? B : A;
  const done = (s) => (s.tAssembled != null ? tt(s.tAssembled) : 'Stopped at step ' + Math.min(6, (s.steps[0] && s.steps[0].re ? 6 : s.si + 1)));
  const rt_ = $('.rtag', el.res); $('i', rt_).style.background = pl ? OR : CY; $('.k', rt_).style.color = pl ? OR : CY; $('.k', rt_).textContent = 'WINNER / FIRST CLEAN SHOT'; $('.n', rt_).textContent = w.name;
  const r = $('.result', el.res); r.classList.toggle('b', !pl);
  r.innerHTML = `<div class="k">DECISION FINAL / ${esc(cfg.q.toUpperCase())}</div>
<h1><span class="o" style="font-size:${fs}px">${esc(win)}</span><span class="s">SURVIVES</span></h1>
<div class="sub">${esc(lose.charAt(0) + lose.slice(1).toLowerCase())} is out. ${pl ? 'You were first to a clean shot.' : 'DUMMY-9 got there first.'}</div>
<table><thead><tr><th scope="col" style="width:26%"><br></th><th scope="col" style="width:37%;color:${OR}">${esc(A.name)}</th><th scope="col" style="width:37%;color:${CY}">${esc(B.name)}</th></tr></thead><tbody>
<tr><td class="r">Assembly</td><td>${done(A)}</td><td>${done(B)}</td></tr>
<tr><td class="r">Wrong inputs</td><td>${A.wrong}</td><td>${B.wrong}</td></tr>
<tr><td class="r">Winning shot</td><td>${pl ? tt(A.tShot) + (A.shots > 1 ? ', shot ' + A.shots : ', first try') : (A.shots ? 'Missed' : 'None fired')}</td><td>${!pl ? tt(B.tShot) + (B.shots > 1 ? ', shot ' + B.shots : ', first try') : (B.shots ? 'Missed' : 'None fired')}</td></tr>
</tbody></table>
<div class="acts"><button type="button" class="btn" id="again">REMATCH</button><button type="button" class="btn lite" id="newd">NEW DECISION</button></div>`;
  $('#again', r).onclick = () => { sfx.start(); startDuel(); }; $('#newd', r).onclick = toTitle;
}
function toTitle() { G.mode = 'title'; A.reset(); B.reset(); el.res.classList.add('hide'); el.split.classList.add('hide'); el.title.classList.remove('hide'); }

// ------------------------------------------------------------------ input
const KEYMAP = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', KeyW: 'U', KeyS: 'D', KeyA: 'L', KeyD: 'R' };
function playerKey(d) {
  if (G.mode === 'countdown') { if (G.t > 0.25) G.falseStart = true; return; }
  if (G.mode !== 'duel' || cfg.controls !== 'keys') return;
  const delay = cfg.drug === 'on' ? 0.18 + 0.12 * (0.5 + 0.5 * Math.sin(G.time * 0.9)) : 0; G.queue.push({ at: G.time + delay, d });
}
function applyInput(d) {
  if (G.time < G.unlockAt || G.ending) return;
  const r = A.input(d); if (r === 'bad') sfx.bad(); else if (r === 'ok' || r === 'step') sfx.key();
}
function stagePos(e) { const b = stage.getBoundingClientRect(); return { x: (e.clientX - b.left) / scale, y: (e.clientY - b.top) / scale }; }
const ray = new THREE.Raycaster();
function rayA(x, y) { ray.setFromCamera(new THREE.Vector2((x / VIEW) * 2 - 1, -(y / VIEW) * 2 + 1), A.cam); return ray; }
function pickables() {
  const out = []; if (A.phase !== 'build' || !A.cur) return out;
  for (const k in A.parts) { const p = A.parts[k]; if (!p.seated && p.pt === 0) out.push({ id: k, obj: p.obj }); }
  if (A.cur.id === 'rack' && A.parts.slide.seated) out.push({ id: 'slide', obj: A.parts.slide.obj });
  return out;
}
// picking is done on screen, not by ray: a part counts when the pointer is inside its outline or within PICK_PAD px of it,
// and the nearest outline wins, so small parts (spring, round) get a finger-sized target and hands never block a click
const PICK_PAD = 30;
function boxOf(obj) { const bb = new THREE.Box3().setFromObject(obj); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { const p = project(V(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z)); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); } return { x0, y0, x1, y1 }; }
function hoverAt(x, y) {
  if (x < 0 || x > VIEW || y < 0 || y > VIEW) return null; let best = null;
  for (const c of pickables()) {
    const b = boxOf(c.obj), d = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1)); if (d > PICK_PAD) continue;
    const cd = Math.hypot(x - (b.x0 + b.x1) / 2, y - (b.y0 + b.y1) / 2);
    if (!best || d < best.d - 0.5 || (d <= best.d + 0.5 && cd < best.cd)) best = { id: c.id, d, cd, b };
  }
  return best;
}
function playerClick(x, y) {
  if (G.mode === 'countdown') { if (G.t > 0.25) G.falseStart = true; return; }
  if (G.mode !== 'duel' || G.ending || G.time < G.unlockAt) return;
  if (A.phase === 'aim' && A.poseT >= 1) {
    const ax = Math.max(0, Math.min(VIEW, x + G.sway.x)), ay = Math.max(0, Math.min(VIEW, y + G.sway.y)); const r = rayA(ax, ay);
    const hit = r.ray.intersectsSphere(new THREE.Sphere(B.headWorld(), 0.118)); fire(A, hit); return;
  }
  if (cfg.controls === 'mouse' && A.phase === 'build' && G.clickLock <= 0) {
    const h = hoverAt(x, y); if (!h) return;
    if (h.id === A.cur.part) { if (!A.busy()) { A.input('*'); sfx.key(); } else G.pend = h.id; }   // a click made while the last part is still seating is kept, not dropped
    else { A.wrong++; A.badT = 1.1; G.clickLock = 0.5; sfx.bad(); }
  }
}
window.addEventListener('keydown', (e) => { if (e.target && e.target.tagName === 'INPUT') return; const d = KEYMAP[e.code]; if (d && (G.mode === 'duel' || G.mode === 'countdown')) { e.preventDefault(); if (!e.repeat) playerKey(d); } });
stage.addEventListener('pointermove', (e) => { const p = stagePos(e); G.mouse.x = p.x; G.mouse.y = p.y; });
stage.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('.ov')) return; const p = stagePos(e); G.mouse.x = p.x; G.mouse.y = p.y; playerClick(p.x, p.y); });
hud.querySelectorAll('.seg').forEach((seg) => { const k = seg.dataset.k; const sync = () => seg.querySelectorAll('button').forEach((b) => { const on = b.dataset.v === cfg[k]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { cfg[k] = b.dataset.v; sync(); how(); } }); sync(); });
function how() { $('#how').innerHTML = cfg.controls === 'keys' ? 'Match each sequence with WASD or the arrow keys.<br>Then aim with the mouse and click to fire.' : 'Click the parts in the order shown.<br>Then aim and click to fire.'; }
$('#go').addEventListener('click', () => { sfx.start(); startDuel(); });

// ------------------------------------------------------------------ per-frame logic
function step(dt) {
  G.t += dt; const now = G.t;
  if (G.mode === 'countdown') {
    const b = Math.floor(G.t); if (b > G.beeps - 1 && b < 3) { G.beeps = b + 1; sfx.beep(false); }
    if (G.t >= 3) { sfx.beep(true); go(); }
  }
  if (G.mode === 'duel') {
    G.time += dt; if (G.clickLock > 0) G.clickLock -= dt;
    while (G.queue.length && G.queue[0].at <= G.time) applyInput(G.queue.shift().d);
    if (G.pend && !G.ending && A.phase === 'build' && A.cur && !A.busy()) { if (A.cur.part === G.pend && G.clickLock <= 0 && pickables().some((c) => c.id === G.pend)) { A.input('*'); sfx.key(); } G.pend = null; }
    if (G.pend && A.phase !== 'build') G.pend = null;
    // bot
    const bp = BOTS[cfg.bot], slow = cfg.drug === 'on' ? 1.3 : 1;
    if (!G.ending) {
      if (B.phase === 'build' && G.time >= G.botNext && B.cur) {
        const want = B.cur.seq[B.k]; const bad = rng() < bp.err; const r = B.input(bad ? (want === 'U' ? 'D' : 'U') : want);
        G.botNext = G.time + bp.key * slow * (0.7 + rng() * 0.6) + (r === 'bad' ? 0.35 : 0) + (r === 'step' ? bp.key * 0.5 : 0);
      }
      if (B.phase === 'aim' && B.poseT >= 1) { if (G.botAimAt == null) { G.botAimAt = G.time + bp.aim * slow * (0.8 + rng() * 0.4); G.warnT = 99; } else if (G.time >= G.botAimAt) { G.botAimAt = null; G.warnT = 0; fire(B, rng() < bp.hit); } }
      for (const [st, i] of [[A, 0], [B, 1]]) {
        if (st.phase === 'aim' && st.tAssembled == null) st.tAssembled = G.time - (st.t0 || 0);
        if (st.phase === 'fired' && G.missT[i] > 0) { G.missT[i] -= dt; if (G.missT[i] <= 0) st.rerack(st === A && cfg.controls === 'mouse' ? 1 : 3, rng); }
      }
    } else { G.ending.t += dt; if (G.winner === B) G.dark = Math.min(0.9, G.dark + dt * 1.6); if (G.ending.t > 1.9) finish(); }
    // aim sway
    const amp = (cfg.drug === 'on' ? 82 : 46); const t = G.time;
    G.sway.x = amp * (Math.sin(t * 1.9) * 0.7 + Math.sin(t * 3.3 + 1.1) * 0.35); G.sway.y = amp * (Math.cos(t * 1.5 + 0.4) * 0.6 + Math.sin(t * 2.7) * 0.3);
  }
  for (let i = 0; i < 2; i++) G.flash[i] = Math.max(0, G.flash[i] - dt * 9);
  world.flash.intensity = Math.max(0, world.flash.intensity - dt * 600);
  // aim targets
  let aimA = null; if (A.gunPose === 'aim') { const r = rayA(Math.max(0, Math.min(VIEW, G.mouse.x + G.sway.x)), Math.max(0, Math.min(VIEW, G.mouse.y + G.sway.y))); aimA = r.ray.at(1.7, V(0, 0, 0)); }
  const hw = A.headWorld(); const aimB = V(hw.x + Math.sin(now * 2.3) * 0.05, hw.y + Math.cos(now * 1.7) * 0.04, hw.z);
  A.update(dt, now, aimA); B.update(dt, now, aimB);
  if (G.mode === 'duel' && cfg.controls === 'mouse') G.hover = hoverAt(G.mouse.x, G.mouse.y); else G.hover = null;
}

// ------------------------------------------------------------------ HUD
const fmt = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(2).padStart(5, '0'); };
function keysHtml(st, bad) {
  const s = st.cur; if (!s) return ''; return '<div class="keys">' + s.seq.map((d, i) => `<div class="key ${i < st.k ? 'done' : i === st.k ? (bad ? 'miss' : 'cur') : ''}">${arrow(d)}</div>`).join('') + '</div>';
}
function doneCount(st) { if (st.phase === 'idle') return 0; const b = st.phase === 'build' || st.phase === 'racking'; if (st.steps[0] && st.steps[0].re) return b ? 5 : 6; return b ? Math.min(st.si, 5) : 6; }
function project(p) { const v = p.clone().project(A.cam); return { x: (v.x * 0.5 + 0.5) * VIEW, y: (-v.y * 0.5 + 0.5) * VIEW }; }
function drawHud() {
  if (G.mode !== 'countdown' && G.mode !== 'duel') return;
  const duel = G.mode === 'duel';
  setText(el.pillL, cfg.drug === 'on' ? 'ROUND MODIFIER / DRUGGED' : cfg.q.toUpperCase()); setText(el.pillT, duel ? fmt(G.time) : 'GET SET');
  [[A, 0, cfg.a], [B, 1, cfg.b]].forEach(([st, i, opt]) => {
    const h = halves[i], me = i === 0; setText(h.tagK, `P${i + 1} / FIGHTING FOR ${opt}`); setText(h.tagN, st.name);
    const dc = doneCount(st), building = st.phase === 'build' || st.phase === 'racking';
    set(h.bar, '<div class="tracker">' + G.order.map((id, j) => `<div class="st ${j < dc ? 'done' : (j === dc && building ? 'cur' : '')}"><b></b><span><em>${j + 1}</em>${labelOf(id)}</span></div>`).join('') + '</div>' + (duel ? `<div class="chip">${UNLOCK}<span>ROUND LIVE</span></div>` : `<div class="chip dim">${LOCK}<span>ROUND LOCKED</span></div>`));
    let d = '';
    if (!duel) { d = me && G.falseStart ? '<div class="note bad"><span>FALSE START +1.5 S</span></div>' : '<div class="note"><span>HANDS FLAT</span></div>'; }
    else {
      const bad = st.badT > 0, mouse = me && cfg.controls === 'mouse';
      let k = '', t = '', right = '';
      if (me && G.time < G.unlockAt) { k = 'FALSE START'; t = 'HOLD ' + (G.unlockAt - G.time).toFixed(1) + ' S'; }
      else if (st.out) { k = 'HIT'; t = 'LIGHTS OUT'; }
      else if (st.phase === 'build' && st.cur) {
        k = st.cur.re ? 'MISSED. ONE MORE ROUND.' : bad ? (mouse ? 'WRONG PART. 0.5 S LOCKOUT.' : 'WRONG KEY. STEP RESTARTS.') : `STEP ${st.si + 1} OF ${st.steps.length}`;
        t = mouse ? (st.cur.id === 'rack' ? 'CLICK THE SLIDE TO RACK' : 'CLICK THE ' + st.cur.label) : (st.cur.re ? 'RE-RACK THE SLIDE' : st.cur.title);
        right = mouse ? MOUSE : keysHtml(st, bad && st.k === 0);
        if (!mouse && cfg.drug === 'on' && me) right = `<div style="display:flex;flex-direction:column;align-items:flex-end;gap:20px"><div class="chip" style="border:0;padding:0">INPUT DELAY ${Math.round(180 + 120 * (0.5 + 0.5 * Math.sin(G.time * 0.9)))} MS</div>${right}</div>`;
      } else if (st.phase === 'racking') { k = 'LAST STEP'; t = 'RACKING'; }
      else if (st.phase === 'aim') { k = 'ROUND CHAMBERED'; t = me ? 'LEFT CLICK TO FIRE' : 'TAKING AIM'; right = me ? MOUSE : ''; }
      else if (st.phase === 'fired') { k = G.ending ? 'CLEAN SHOT' : 'MISSED'; t = G.ending ? (me ? 'DECISION MADE' : 'DECISION MADE') : 'OUT OF BATTERY'; }
      d = `<div class="qrow"><div><div class="k ${bad || k === 'FALSE START' ? 'bad' : ''}">${k}</div><div class="t">${t}</div></div>${right}</div>`;
      if (me && G.warnT > 0 && !G.ending) d += `<div class="warn" style="left:auto;right:36px;top:118px"><div class="k">INCOMING</div><div class="t">${esc(B.name)} HAS A SHOT</div></div>`;
      if (mouse && A.phase === 'build') d += '<div class="order"><div class="h">BUILD ORDER THIS ROUND</div>' + A.steps.map((s, j) => `<div class="r ${j < A.si ? 'done' : j === A.si ? 'cur' : ''}"><em>${j + 1}</em>${s.re ? 'RE-RACK' : s.label}</div>`).join('') + '</div>';
    }
    set(h.dyn, d);
  });
  halves[0].black.style.opacity = G.dark > 0 ? Math.min(0.55, G.dark * 0.6) : 0;
  // centre: countdown or lead marker
  let c = '';
  if (!duel) { const n = 3 - Math.min(2, Math.floor(G.t)); c = `<div class="count"><div class="c">${n}</div><div class="p"><i class="${G.t >= 0 ? 'on' : ''}"></i><i class="${G.t >= 1 ? 'on' : ''}"></i><i class="${G.t >= 2 ? 'on' : ''}"></i></div><div class="m"><b>HANDS OFF UNTIL THE LONG BEEP</b><span>Move early and your round unlocks 1.5 s late.</span></div></div>`; }
  else if (!G.ending) { const pa = doneCount(A), pb = doneCount(B); if (pa !== pb) { const lead = pa > pb ? A : B, n = Math.abs(pa - pb); c = `<div class="lead ${lead === A ? 'a' : 'b'}">${lead === A ? arrow('L') : ''}<span>${lead === A ? 'YOU LEAD' : esc(lead.name) + ' LEADS'} BY ${n} STEP${n > 1 ? 'S' : ''}</span>${lead === B ? arrow('R') : ''}</div>`; } }
  set(el.center, c);
  // overlays in the player's view: reticle, hover box, part badges
  let o = '';
  if (duel && !G.ending && A.phase === 'aim' && A.poseT >= 1) {
    const mx = Math.max(0, Math.min(VIEW, G.mouse.x)), my = Math.max(0, Math.min(VIEW, G.mouse.y)); const sx = Math.max(-100, Math.min(100, G.sway.x)), sy = Math.max(-100, Math.min(100, G.sway.y));
    const steady = Math.max(0, 1 - Math.hypot(G.sway.x, G.sway.y) / (cfg.drug === 'on' ? 110 : 62)), n = Math.round(steady * 9);
    o += `<svg class="ret" style="left:${mx.toFixed(1)}px;top:${my.toFixed(1)}px" viewBox="0 0 240 240" fill="none"><circle cx="120" cy="120" r="94" stroke="#EDE8DC" stroke-width="2.5"/><path d="M120 6v34M120 200v34M6 120h34M200 120h34" stroke="#EDE8DC" stroke-width="2.5" stroke-linecap="round"/><circle cx="${(120 + sx).toFixed(1)}" cy="${(120 + sy).toFixed(1)}" r="15" stroke="${OR}" stroke-width="2.5"/><circle cx="${(120 + sx).toFixed(1)}" cy="${(120 + sy).toFixed(1)}" r="5" fill="${OR}"/></svg>`;
    const hp = project(B.headWorld()); o += `<div class="aimlab" style="left:${Math.min(660, hp.x + 130).toFixed(0)}px;top:${(hp.y - 70).toFixed(0)}px"><b>PUT THE DOT ON THE HEAD</b><div class="s"><span>STEADY</span><span>${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(9 - n)}</span></div></div>`;
  }
  if (duel && cfg.controls === 'mouse' && A.phase === 'build' && !G.ending) {
    for (const c of pickables()) {
      const b = boxOf(c.obj), idx = A.steps.findIndex((s, j) => j >= A.si && s.part === c.id), hot = G.hover && G.hover.id === c.id, right = c.id === A.cur.part;
      if (hot) o += `<div class="hbox ${right ? '' : 'no'}" style="left:${(b.x0 - 8).toFixed(0)}px;top:${(b.y0 - 8).toFixed(0)}px;width:${(b.x1 - b.x0 + 16).toFixed(0)}px;height:${(b.y1 - b.y0 + 16).toFixed(0)}px"></div>`;
      if (idx >= 0) o += `<div class="badge ${hot && right ? 'hot' : ''}" style="left:${((b.x0 + b.x1) / 2).toFixed(0)}px;top:${(b.y0 - 14).toFixed(0)}px"><i>${idx + 1}</i>${hot ? `<span>${A.steps[idx].id === 'rack' ? 'RACK' : A.steps[idx].label}</span>` : ''}</div>`;
    }
  }
  if (duel && G.ending) o += `<div class="big" style="width:960px;left:${G.winner === A ? 960 : 0}px"><small>${esc((G.winner === A ? B : A).name)}</small>LIGHTS OUT</div>`;
  set(el.over, o);
}
import { STEP_DEFS } from './station.js';
const labelOf = (id) => STEP_DEFS[id].label;

// ------------------------------------------------------------------ render
function view(i, x, y, w, h, cam) { post.uniforms.uV.value[i].set(x / W, y / H, w / W, h / H); const k = RW / W; rt.viewport.set(x * k, y * k, w * k, h * k); rt.scissor.set(x * k, y * k, w * k, h * k); rt.scissorTest = true; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(world.scene, cam); }
function render() {
  const u = post.uniforms; u.uTime.value = G.t; u.uFlash.value.set(G.flash[0], G.flash[1]); u.uDark.value.set(G.dark, 0);
  u.uDrug.value = (G.mode === 'duel' || G.mode === 'countdown') && cfg.drug === 'on' ? 1 : 0;
  if (G.mode === 'title' || G.mode === 'loading') { const a = G.t * 0.05; titleCam.position.set(2.35 * Math.cos(a * 0.3) , 1.22, 2.35 * Math.sin(a * 0.3) * 0.25); titleCam.lookAt(0, 1.0, 0); u.uN.value = 1; view(0, 0, 0, W, H, titleCam); u.uV.value[1].set(0, 0, 0, 0); }
  else if (G.mode === 'result') { u.uN.value = 1; u.uDark.value.set(0, 0); view(0, 0, 0, 1080, 1080, G.winner.cam); u.uV.value[1].set(0, 0, 0, 0); }
  else { u.uN.value = 2; view(0, 0, BAR, VIEW, VIEW, A.cam); view(1, VIEW, BAR, VIEW, VIEW, B.cam); }
  rt.scissorTest = false; rt.viewport.set(0, 0, RW, RH); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
}

// ------------------------------------------------------------------ boot, loop, test hook
let manual = false, last = 0;
function frame(ts) { requestAnimationFrame(frame); const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts; if (!manual && G.mode !== 'loading') step(dt); if (G.mode !== 'loading') { drawHud(); render(); } }
function autoPlay(dt, st) {
  st.acc = (st.acc || 0) + dt; if (G.mode !== 'duel' || G.ending || G.time < G.unlockAt) return;
  if (A.phase === 'build' && A.cur && st.acc > st.pace) { st.acc = 0; if (cfg.controls === 'keys') applyInput(A.cur.seq[A.k]); else if (!A.busy()) { const p = A.cur.part, obj = A.parts[p].obj; const c = project(new THREE.Box3().setFromObject(obj).getCenter(V(0, 0, 0))); playerClick(c.x, c.y); } }
  if (A.phase === 'aim' && A.poseT >= 1 && st.acc > 0.35) { st.acc = 0; const hp = project(B.headWorld()); G.mouse.x = hp.x - G.sway.x; G.mouse.y = hp.y - G.sway.y; playerClick(G.mouse.x, G.mouse.y); }
}
async function boot() {
  fit(); window.addEventListener('resize', fit);
  world = await loadWorld(renderer);
  A = new Station(world, 0, OR, 0, 1, 'YOU'); B = new Station(world, 1, CY, Math.PI, 2, 'DUMMY-9');
  for (const st of [A, B]) { st.onSeat = () => sfx.seat(); st.onRack = () => sfx.rack(); }
  titleCam = new THREE.PerspectiveCamera(38, W / H, 0.1, 40); titleCam.layers.enable(1); titleCam.layers.enable(2);
  how(); G.mode = 'title'; G.t = 0;
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) { /* fonts are optional */ } }
  requestAnimationFrame(frame);
  window.__game = {
    G, cfg, A, B,
    manual(v) { manual = !!v; },
    start(o = {}) { Object.assign(cfg, o); if (o.a) $('#optA').value = o.a; if (o.b) $('#optB').value = o.b; if (o.q) $('#ques').value = o.q; startDuel(); },
    sim(sec, auto = 'win', pace = 0.16, draw = true) { const st = this._st || (this._st = {}); st.pace = pace; const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { if (auto === 'win') autoPlay(1 / 60, st); step(1 / 60); } if (draw) { drawHud(); render(); } return this.state(); },
    until(what, auto = 'win', pace = 0.16, max = 90) { const ok = () => (what === 'aimA' ? A.phase === 'aim' && A.poseT >= 1 : what === 'aimB' ? B.phase === 'aim' : what === 'winner' ? !!G.winner : G.mode === what); let t = 0; while (!ok() && t < max) { this.sim(0.05, auto, pace, false); t += 0.05; } drawHud(); render(); return this.state(); },
    state() { return { mode: G.mode, time: +G.time.toFixed(2), order: G.order, a: { phase: A.phase, si: A.si, k: A.k, wrong: A.wrong, out: A.out, shots: A.shots }, b: { phase: B.phase, si: B.si, k: B.k, wrong: B.wrong, out: B.out, shots: B.shots }, winner: G.winner ? G.winner.name : null, falseStart: G.falseStart }; },
    seqA() { return A.cur ? A.cur.seq.slice(A.k) : []; },
    screen(what) { if (what === 'head') return project(B.headWorld()); const p = A.parts[what]; return project(new THREE.Box3().setFromObject(p.obj).getCenter(V(0, 0, 0))); },
    // test only: share of each loose part (5x5 sample grid) hidden behind the player's own arms, hands or held gun
    blocked() { const occ = []; for (const k of ['R', 'L']) { const a = A.arms[k]; occ.push(a.e, a.f, a.h); } occ.push(A.gun); const out = {}; const rc = new THREE.Raycaster(); rc.layers.mask = A.cam.layers.mask; rc.camera = A.cam;
      for (const c of pickables()) { const bb = new THREE.Box3().setFromObject(c.obj); let n = 0, hid = 0; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const p = V(bb.min.x + (bb.max.x - bb.min.x) * (i + 0.5) / 5, bb.max.y, bb.min.z + (bb.max.z - bb.min.z) * (j + 0.5) / 5); const o = A.cam.getWorldPosition(V(0, 0, 0)), d = p.clone().sub(o), L = d.length(); rc.set(o, d.normalize()); rc.far = L - 0.01; n++; if (rc.intersectObjects(occ, true).length) hid++; } out[c.id] = +(hid / n).toFixed(2); }
      return out; },
    rect(what) { return boxOf(A.parts[what].obj); }, hover() { return G.hover ? G.hover.id : null; },
    toTitle, render() { drawHud(); render(); },
  };
}
boot().catch((e) => { console.error(e); const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:20px;top:20px;color:#EDE8DC;font:16px monospace'; d.textContent = 'Could not start: ' + e.message; document.body.appendChild(d); });
