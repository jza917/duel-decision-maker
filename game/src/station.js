import * as THREE from 'three';
import { V } from './world.js';

const Q = THREE.Quaternion, M4 = THREE.Matrix4;
const basisQ = (x, y, z) => new Q().setFromRotationMatrix(new M4().makeBasis(x, y, z));
const TRAY_Q = basisQ(V(0, 1, 0), V(1, 0, 0), V(0, 0, -1));          // gun on its side, muzzle away
const WORK_Q = new Q().setFromEuler(new THREE.Euler(0, 0.42, 0)).multiply(new Q().setFromEuler(new THREE.Euler(-0.5, 0, 0))).multiply(basisQ(V(0, 0, -1), V(0, 1, 0), V(1, 0, 0)));
const WORK_P = V(-0.075, 0.955, 0.40);
const WORK_P_M = V(-0.27, 0.965, 0.37);                             // mouse-only: gun held off to the left so the tray stays in view
const TRAY_Z = 0.355, MAT_Y = 0.7555;
const TRAY_X = { gun: -0.205, slide: -0.1, barrel: -0.03, spring: 0.035, mag: 0.122, round: 0.21 };
const MAG_TURN = new Q().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));   // magazine lies lengthwise like the other parts, so every part has clear space either side
const UA = 0.30, FA = 0.275;
export const STEP_DEFS = {
  barrel: { label: 'BARREL', title: 'SEAT THE BARREL', part: 'barrel' },
  spring: { label: 'SPRING', title: 'SEAT THE SPRING', part: 'spring' },
  slide: { label: 'SLIDE', title: 'FIT THE SLIDE', part: 'slide' },
  round: { label: 'ROUND', title: 'LOAD THE ROUND', part: 'round' },
  mag: { label: 'MAGAZINE', title: 'SEAT THE MAGAZINE', part: 'mag' },
  rack: { label: 'RACK IT', title: 'RACK THE SLIDE', part: 'slide' },
};
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const tmpM = new M4(), tmpV = V(0, 0, 0), tmpQ = new Q();

export class Station {
  constructor(world, id, color, rotY, bodyLayer, name) {
    this.id = id; this.color = new THREE.Color(color); this.name = name; this.world = world; this.bodyLayer = bodyLayer;
    const scene = world.scene;
    this.group = new THREE.Group(); this.group.rotation.y = rotY; scene.add(this.group); this.group.updateMatrixWorld(true);
    this.cam = new THREE.PerspectiveCamera(70, 1, 0.05, 30); this.cam.position.set(0, 1.34, 1.02); this.cam.rotation.x = -0.35; this.group.add(this.cam);
    this.cam.layers.enable(bodyLayer === 1 ? 2 : 1);
    const fill = new THREE.PointLight(0xd8d2c8, 0.26, 1.4, 2); fill.position.set(0, 1.42, 1.08); this.group.add(fill);
    this._avatar(); this._gun();
    this.reset();
  }
  L2W(v) { return v.clone().applyMatrix4(this.group.matrixWorld); }
  D2W(v) { return v.clone().transformDirection(this.group.matrixWorld); }
  QW(q) { return this.group.quaternion.clone().multiply(q); }

  _avatar() {
    const src = this.world.avatar.clone(true); const n = {}; src.traverse((o) => { n[o.name] = o; });
    const body = new THREE.MeshStandardMaterial({ color: 0x7c7f7d, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.7 });
    const joint = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.45, metalness: 0.3 });
    this.visorMat = new THREE.MeshBasicMaterial({ color: this.color.clone().multiplyScalar(2.6), fog: false, side: THREE.DoubleSide });
    const root = new THREE.Group(); this.group.add(root); this.avatar = root;
    for (const k of ['lower', 'torso', 'torso_joint', 'head', 'visor']) root.add(n[k]);
    n.torso.attach(n.torso_joint); n.torso.attach(n.head); n.head.attach(n.visor);
    this.torso = n.torso; this.head = n.head;
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.world.glow, color: this.color.clone().multiplyScalar(0.9), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.38 }));
    this.glow.scale.set(0.2, 0.07, 1); this.glow.position.set(0, 0.133, -0.115); n.head.add(this.glow);
    this.headC = new THREE.Object3D(); this.headC.position.set(0, 0.115, -0.012); n.head.add(this.headC);
    const setM = (o, m) => o.traverse((c) => { if (c.isMesh) c.material = m; });
    setM(n.lower, body); setM(n.torso, body); setM(n.head, body); setM(n.torso_joint, joint); setM(n.visor, this.visorMat);
    n.visor.traverse((c) => { c.castShadow = false; });
    root.traverse((o) => { o.layers.set(this.bodyLayer); });
    this.arms = {};
    for (const s of ['R', 'L']) {
      const anchor = new THREE.Object3D(); anchor.position.copy(n['uarm_' + s].position); root.add(anchor); n.torso.attach(anchor);
      const a = { anchor, u: n['uarm_' + s], e: n['elbow_' + s], f: n['farm_' + s], h: n['hand_' + s], sx: s === 'R' ? 1 : -1, W: V(0, 0, 0), F: V(0, 0, -1), N: V(0, -1, 0), init: false };
      for (const o of [a.u, a.e, a.f, a.h]) { this.world.scene.add(o); }
      setM(a.u, body); setM(a.f, body); setM(a.h, body); setM(a.e, joint);
      a.u.traverse((o) => o.layers.set(this.bodyLayer));
      this.arms[s] = a;
    }
  }

  _gun() {
    const src = this.world.pistol.clone(true); const n = {}; src.traverse((o) => { n[o.name] = o; });
    this.gun = new THREE.Group(); this.world.scene.add(this.gun);
    for (const k of ['frame', 'hammer', 'trigger']) this.gun.add(n[k]);
    this.hammer = n.hammer; this.trigger = n.trigger;
    n.round.traverse((o) => { if (o.isMesh) o.material = this.world.brass; });
    const magQ = n.mag.quaternion.clone();
    const mk = (obj, parent, appr) => ({ obj, parent, sp: obj.position.clone(), sq: obj.quaternion.clone(), ap: obj.position.clone().add(appr), p: 0, pt: 0, seated: false });
    this.parts = {
      barrel: mk(n.barrel, 'gun', V(0, 0.05, 0.03)),
      spring: mk(n.spring, 'gun', V(0, 0.012, 0.08)),
      slide: mk(n.slide, 'gun', V(0, 0.004, 0.12)),
      mag: mk(n.mag, 'gun', V(0, -0.13, 0).applyQuaternion(magQ)),
      round: mk(n.round, 'mag', V(0, 0.045, 0.02)),
    };
    // tray poses (station local): rotate as if the whole gun lay on its side, then centre each part on its slot
    const place = (geoObj, gunQ, x, turn) => {
      const q = TRAY_Q.clone().multiply(gunQ); if (turn) q.premultiply(turn); const bb = new THREE.Box3();
      geoObj.traverse((m) => {
        if (!m.isMesh) return; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; m.updateMatrix();
        for (let i = 0; i < 8; i++) { const c = V(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z); if (m !== geoObj) c.applyMatrix4(m.matrix); bb.expandByPoint(c.applyQuaternion(q)); }
      });
      const c = bb.getCenter(V(0, 0, 0));
      return { pos: V(x - c.x, MAT_Y - bb.min.y, TRAY_Z - c.z), quat: q };
    };
    const idq = new Q();
    this.gunTray = place(n.frame, idq, TRAY_X.gun);
    for (const k of ['barrel', 'spring', 'slide']) this.parts[k].tray = place(this.parts[k].obj, idq, TRAY_X[k]);
    this.parts.mag.tray = place(n.mag, magQ, TRAY_X.mag, MAG_TURN);
    this.parts.round.tray = place(n.round, magQ.clone().multiply(n.round.quaternion), TRAY_X.round);
    for (const k in this.parts) this.world.scene.add(this.parts[k].obj);
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 0.053, 0.165); this.gun.add(this.muzzle);
    this.flashSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.world.glow, color: new THREE.Color(8, 5, 2), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.flashSprite.scale.setScalar(0.17); this.flashSprite.visible = false; this.muzzle.add(this.flashSprite);
    this.slideSeatZ = this.parts.slide.sp.z;
  }

  reset() {
    this.phase = 'idle'; this.steps = []; this.si = 0; this.k = 0; this.lock = 0; this.badT = 0; this.wrong = 0; this.shots = 0;
    this.tAssembled = null; this.tShot = null; this.cocked = false; this.out = false; this.outT = 0; this.kick = 0; this.rackP = 0; this.rackT = 0; this.rackSnap = 0;
    this.manual = false; this.aimDir = null; this.gunT = 0; this.gunFrom = null; this.gunPose = 'tray'; this.poseT = 1;
    for (const k in this.parts) { const p = this.parts[k]; p.p = 0; p.pt = 0; p.seated = false; this.world.scene.add(p.obj); p.obj.position.copy(this.L2W(p.tray.pos)); p.obj.quaternion.copy(this.QW(p.tray.quat)); }
    this.gun.position.copy(this.L2W(this.gunTray.pos)); this.gun.quaternion.copy(this.QW(this.gunTray.quat));
    this.hammer.rotation.x = 0; this.trigger.rotation.x = 0;
    this.torso.rotation.x = 0; this.head.rotation.x = 0; this.knock = 0; this.knockV = 0;
    this.visorMat.color.copy(this.color).multiplyScalar(2.6); this.glow.visible = true;
    for (const s in this.arms) this.arms[s].init = false;
    this.flashSprite.visible = false; this.flashT = 0;
  }

  // manual: the player picks parts with the mouse, so the hands keep clear of the tray until a part is clicked
  begin(order, seqLen, rng, manual = false) {
    this.manual = manual;
    this.steps = order.map((id) => ({ id, ...STEP_DEFS[id], seq: genSeq(seqLen, rng) }));
    this.si = 0; this.k = 0; this.phase = 'build'; this.setPose('work');
  }
  get cur() { return this.steps[this.si]; }
  setPose(name) { this.gunFrom = { p: this.gun.position.clone(), q: this.gun.quaternion.clone() }; this.gunPose = name; this.poseT = 0; }

  // one input toward the current step. dir: 'U','D','L','R' or '*' (mouse click on the right part)
  input(dir) {
    if (this.phase !== 'build' || this.lock > 0 || this.out) return 'ignored';
    const st = this.cur; if (!st) return 'ignored';
    if (dir !== '*' && dir !== st.seq[this.k]) { this.k = 0; this.wrong++; this.lock = 0.32; this.badT = 1.1; if (st.id !== 'rack') this.parts[st.part].pt = 0; else this.rackT = 0; return 'bad'; }
    this.k = dir === '*' ? st.seq.length : this.k + 1;
    const frac = this.k / st.seq.length;
    if (st.id === 'rack') this.rackT = frac; else this.parts[st.part].pt = frac;
    if (this.k >= st.seq.length) {
      this.si++; this.k = 0;
      if (st.id === 'rack') { this.cocked = true; }
      if (this.si >= this.steps.length) { this.phase = 'racking'; }
      return 'step';
    }
    return 'ok';
  }
  busy() { for (const k in this.parts) { const p = this.parts[k]; if (p.pt > 0 && !p.seated) return true; } return this.rackP > 0.02 || this.phase === 'racking'; }
  rerack(seqLen, rng) { this.steps = [{ id: 'rack', ...STEP_DEFS.rack, seq: genSeq(seqLen, rng), re: true }]; this.si = 0; this.k = 0; this.phase = 'build'; this.cocked = false; this.rackT = 0; this.rackP = 0; }

  headWorld() { return this.headC.getWorldPosition(V(0, 0, 0)); }
  shoot() { this.kick = 1; this.flashT = 0.07; this.flashSprite.visible = true; this.shots++; this.cocked = false; this.phase = 'fired'; this.trigger.rotation.x = 0.35; return this.muzzle.getWorldPosition(V(0, 0, 0)); }
  hit() { this.out = true; this.outT = 0; this.knockV = 5; this.visorMat.color.setRGB(0.02, 0.02, 0.02); this.glow.visible = false; }

  update(dt, t, aimTarget) {
    if (this.lock > 0) this.lock -= dt; if (this.badT > 0) this.badT -= dt;
    // gun pose
    this.poseT = Math.min(1, this.poseT + dt / 0.42); const e = this.poseT * this.poseT * (3 - 2 * this.poseT);
    let tp, tq;
    if (this.gunPose === 'tray') { tp = this.L2W(this.gunTray.pos); tq = this.QW(this.gunTray.quat); }
    else if (this.gunPose === 'work') { tp = this.L2W(this.manual ? WORK_P_M : WORK_P); tp.y += Math.sin(t * 2.1 + this.id) * 0.003; tq = this.QW(WORK_Q); }
    else {
      tp = this.L2W(V(0.0, 1.225, 0.66)); const tgt = aimTarget || this.L2W(V(0, 1.15, -0.6));
      const ref = this.L2W(V(0, 1.19, -0.56)).sub(tp).normalize(), dd = tgt.clone().sub(tp).normalize(), ang = ref.angleTo(dd); if (ang > 0.2) dd.copy(ref.clone().lerp(dd, 0.2 / ang).normalize());
      tmpM.lookAt(tp.clone().add(dd), tp, V(0, 1, 0)); tq = new Q().setFromRotationMatrix(tmpM);
      if (this.kick > 0) { tq.multiply(tmpQ.setFromEuler(new THREE.Euler(-0.11 * this.kick, 0, 0))); tp.add(this.D2W(V(0, 0.2, 1)).multiplyScalar(0.03 * this.kick)); }
    }
    if (this.out) { tp = this.L2W(V(0.1, 0.79, 0.42)); tq = this.QW(this.gunTray.quat); }
    if (this.poseT < 1 && this.gunFrom) { this.gun.position.lerpVectors(this.gunFrom.p, tp, e); this.gun.position.y += Math.sin(e * Math.PI) * 0.03; this.gun.quaternion.slerpQuaternions(this.gunFrom.q, tq, e); }
    else { this.gun.position.copy(tp); this.gun.quaternion.copy(tq); }
    this.gun.updateMatrixWorld(true);
    if (this.kick > 0) this.kick = Math.max(0, this.kick - dt * 5);
    if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flashSprite.visible = false; }
    this.trigger.rotation.x *= Math.max(0, 1 - dt * 8);
    // parts
    let active = null;
    for (const k of ['barrel', 'spring', 'slide', 'round', 'mag']) {
      const p = this.parts[k]; if (p.seated) continue;
      const d = p.pt - p.p; p.p += Math.sign(d) * Math.min(Math.abs(d), dt * 3.4);
      if (p.p <= 0 && p.pt <= 0) { p.obj.position.copy(this.L2W(p.tray.pos)); p.obj.quaternion.copy(this.QW(p.tray.quat)); continue; }
      active = p;
      const par = p.parent === 'gun' ? this.gun : this.parts.mag.obj; par.updateMatrixWorld(true);
      const pq = par.getWorldQuaternion(new Q());
      const seatP = p.sp.clone().applyMatrix4(par.matrixWorld), apprP = p.ap.clone().applyMatrix4(par.matrixWorld), seatQ = pq.clone().multiply(p.sq);
      const trayP = this.L2W(p.tray.pos), trayQ = this.QW(p.tray.quat);
      if (p.p < 0.7) { const u = p.p / 0.7, s = u * u * (3 - 2 * u); p.obj.position.lerpVectors(trayP, apprP, s); p.obj.position.y += Math.sin(s * Math.PI) * 0.045; p.obj.quaternion.slerpQuaternions(trayQ, seatQ, Math.min(1, s * 1.25)); }
      else { const u = (p.p - 0.7) / 0.3; p.obj.position.lerpVectors(apprP, seatP, u); p.obj.quaternion.copy(seatQ); }
      if (p.p >= 0.999 && p.pt >= 1) { p.seated = true; par.add(p.obj); p.obj.position.copy(p.sp); p.obj.quaternion.copy(p.sq); this.onSeat && this.onSeat(k); }
    }
    this.activePart = active;
    // rack
    const allSeated = this.parts.slide.seated;
    if (allSeated) {
      const d = this.rackT - this.rackP; this.rackP += Math.sign(d) * Math.min(Math.abs(d), dt * 4.5);
      if (this.phase === 'racking' && this.rackP >= 0.999 && !this.busyParts()) { this.rackT = 0; this.rackSnap = 1; this.phase = 'aim'; if (this.gunPose !== 'aim') this.setPose('aim'); this.onRack && this.onRack(); }
      if (this.rackT === 0 && this.rackSnap > 0) { this.rackP = Math.max(0, this.rackP - dt * 12); if (this.rackP <= 0) this.rackSnap = 0; }
      const kickBack = this.kick > 0.5 ? (1 - this.kick) * 2 : this.kick * 2;
      this.parts.slide.obj.position.z = this.slideSeatZ - 0.043 * Math.max(this.rackP, this.kick > 0 ? kickBack : 0);
    }
    const hamT = (this.cocked || this.rackP > 0.6) ? -1.1 : 0; this.hammer.rotation.x += (hamT - this.hammer.rotation.x) * damp(30, dt);
    // knockback
    if (this.out) {
      this.outT += dt; this.knockV += (-this.knock * 60 + 0.78 * 60 - this.knockV * 9) * dt; this.knock += this.knockV * dt;
      this.torso.rotation.x = this.knock; this.head.rotation.x = Math.min(0.5, this.knock * 0.7);
    }
    this._hands(dt, t);
  }
  busyParts() { for (const k in this.parts) { const p = this.parts[k]; if (!p.seated) return true; } return false; }

  _hands(dt, t) {
    const gun = this.gun; const fwd = this.D2W(V(0, 0, -1)), up = V(0, 1, 0), right = this.D2W(V(1, 0, 0));
    const grip = gun.localToWorld(V(0, -0.03, -0.012));
    const tg = {};
    const gp = (x, y, z) => gun.localToWorld(V(x, y, z)), gd = (x, y, z) => V(x, y, z).transformDirection(gun.matrixWorld);
    const rest = (sx) => ({ W: this.L2W(V(sx * 0.2, 0.80, 0.585)), F: fwd.clone().addScaledVector(up, -0.12).addScaledVector(right, -sx * 0.25).normalize(), N: up.clone().negate() });
    tg.R = rest(1); tg.L = rest(-1); let rigid = false;
    if (this.out) {
      tg.R = { W: this.L2W(V(0.3, 0.80, 0.52)), F: fwd.clone().addScaledVector(right, 0.5).normalize(), N: up.clone().negate() };
      tg.L = { W: this.L2W(V(-0.34, 0.86, 0.6)), F: fwd.clone().addScaledVector(right, -0.7).normalize(), N: up.clone().negate() };
    } else if (this.gunPose === 'aim') {
      // firing grip, defined in the gun's own space so the hands stay locked to it through recoil
      const F = gd(0, 0.2, 1); rigid = this.poseT >= 1;
      tg.R = { W: gp(-0.03, -0.047, -0.086), F, N: gd(1, 0, 0) };
      tg.L = { W: gp(0.045, -0.06, -0.082), F, N: gd(-1, 0, 0) };
      if (this.phase === 'racking' || (this.phase === 'build' && (!this.manual || this.rackP > 0.02))) tg.L = { W: gp(0.085, 0.03, -0.035 - 0.043 * this.rackP), F: gd(-1, 0.45, 0.1), N: gd(-0.3, -1, 0) };
    } else if (this.phase !== 'idle') {
      // left hand cradles the grip from below, fingers curling up the far side
      tg.L = { W: gp(-0.066, -0.079, -0.014), F: gd(1, 0.08, 0), N: gd(0, 1, 0) };
      let q = null;
      if (this.activePart) q = this.activePart.obj.getWorldPosition(V(0, 0, 0));
      else if (this.rackP > 0.02 || this.phase === 'racking' || (!this.manual && this.cur && this.cur.id === 'rack')) q = this.parts.slide.obj.getWorldPosition(V(0, 0, 0)).addScaledVector(up, 0.02);
      else if (this.manual) tg.R = { W: this.L2W(V(0.3, 0.80, 0.6)), F: fwd.clone().addScaledVector(up, -0.12).addScaledVector(right, 0.2).normalize(), N: up.clone().negate() };
      else if (this.cur) { const p = this.parts[this.cur.part]; q = p.obj.getWorldPosition(V(0, 0, 0)).addScaledVector(up, 0.07); }
      if (q) { const rf = fwd.clone().multiplyScalar(0.5).addScaledVector(up, -0.6).addScaledVector(right, -0.45).normalize(); tg.R = { W: q.clone().addScaledVector(rf, -0.15).addScaledVector(right, 0.02), F: rf, N: up.clone().negate().addScaledVector(right, -0.5).normalize() }; }
    }
    for (const s of ['R', 'L']) {
      const a = this.arms[s], g = tg[s], k = (a.init && !rigid) ? damp(13, dt) : 1; a.init = true;
      a.W.lerp(g.W, k); a.F.lerp(g.F, k).normalize(); a.N.lerp(g.N, k).normalize();
      const S = a.anchor.getWorldPosition(V(0, 0, 0)); const d = a.W.clone().sub(S); let L = d.length(); const dir = d.clone().divideScalar(L || 1);
      L = Math.min(Math.max(L, 0.06), UA + FA - 0.004);
      const cosA = (UA * UA + L * L - FA * FA) / (2 * UA * L), x = UA * cosA, h = UA * Math.sqrt(Math.max(0, 1 - cosA * cosA));
      const pole = this.D2W(V(a.sx * 1.0, -0.4, 0.3)); const n = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const E = S.clone().addScaledVector(dir, x).addScaledVector(n, h), Wc = S.clone().addScaledVector(dir, L);
      const down = V(0, -1, 0);
      a.u.position.copy(S); a.u.quaternion.setFromUnitVectors(down, E.clone().sub(S).normalize());
      a.e.position.copy(E);
      a.f.position.copy(E); a.f.quaternion.setFromUnitVectors(down, Wc.clone().sub(E).normalize());
      const f = a.F.clone(), nn = a.N.clone().addScaledVector(f, -a.N.dot(f)).normalize();
      const X = nn.clone().multiplyScalar(-a.sx), Y = f.clone().negate(), Z = X.clone().cross(Y);
      a.h.position.copy(Wc); a.h.quaternion.setFromRotationMatrix(tmpM.makeBasis(X, Y, Z));
    }
  }
}

export function genSeq(n, rng) {
  const d = 'UDLR', s = [];
  while (s.length < n) { const c = d[Math.floor(rng() * 4)]; if (s.length >= 2 && s[s.length - 1] === c && s[s.length - 2] === c) continue; s.push(c); }
  return s;
}
