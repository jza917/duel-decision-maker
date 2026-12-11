import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import pistolGlb from './pistol_geo.glb';
import avatarGlb from './avatar.glb';
import roomGlb from './room.glb';
import tableGlb from './table.glb';
import roomTex from './roombake.jpg';
import steelCol from './steel_col.jpg';
import steelRough from './steel_rough.jpg';
import ptex0 from './pistol_tex0.webp';
import ptex1 from './pistol_tex1.webp';
import ptex2 from './pistol_tex2.webp';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const loader = new GLTFLoader();
const parse = (u8) => new Promise((res, rej) => loader.parse(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength), '', res, rej));
const tex = (url, srgb, flipY = false) => new Promise((res, rej) => new THREE.TextureLoader().load(url, (t) => {
  t.flipY = flipY; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; res(t);
}, undefined, rej));

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export async function loadWorld(renderer) {
  const [pg, ag, rg, tg, tRoom, tSC, tSR, t0, t1, t2] = await Promise.all([parse(pistolGlb), parse(avatarGlb), parse(roomGlb), parse(tableGlb),
    tex(roomTex, true), tex(steelCol, true), tex(steelRough, false), tex(ptex0, true), tex(ptex1, false), tex(ptex2, false)]);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020405);
  scene.fog = new THREE.FogExp2(0x04080a, 0.11);
  const glow = glowTex();

  // room: baked lighting, unlit
  const room = rg.scene; room.traverse((o) => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ map: tRoom, color: new THREE.Color(0.6, 0.64, 0.66) }); o.material.map.flipY = false; } });
  scene.add(room);
  const LAMP = V(0, 1.585, 0);
  const bulb = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(2.6, 1.9, 1.1), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  bulb.scale.setScalar(0.34); bulb.position.copy(LAMP); scene.add(bulb);
  const hot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 22, 12), fog: false })); hot.position.copy(LAMP); scene.add(hot);
  // light cone (fake volumetric)
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.15, 0.86, 48, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { c: { value: new THREE.Color(1.0, 0.72, 0.42) } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vY=uv.y; vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 c; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f=pow(abs(dot(normalize(vN),normalize(vV))),2.2); float a=f*smoothstep(0.,.55,vY)*mix(.25,1.,vY)*0.03; gl_FragColor=vec4(c*a,1.); }'
  }));
  cone.position.set(0, 1.52 - 0.43, 0); cone.renderOrder = 5; scene.add(cone);

  // table + mats
  const steel = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.62, 0.72, 0.8), map: tSC, roughnessMap: tSR, metalness: 0.9, roughness: 1.0, envMapIntensity: 1.0 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1a17, roughness: 0.78, metalness: 0.0, envMapIntensity: 0.5 });
  let matProto = null;
  tg.scene.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = true; if (o.name === 'mat') { o.material = rubber; matProto = o; } else o.material = steel; } });
  const table = tg.scene; scene.add(table);
  matProto.removeFromParent();
  const mats = [0, Math.PI].map((ry) => { const m = matProto.clone(); const g = new THREE.Group(); g.rotation.y = ry; m.position.set(0, 0.75, 0.33); g.add(m); scene.add(g); return m; });

  // lights
  const spot = new THREE.SpotLight(0xffe2c2, 15, 6, 1.12, 0.8, 1.6);
  spot.position.copy(LAMP); spot.target.position.set(0, 0, 0); spot.castShadow = true;
  spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.004; spot.shadow.camera.near = 0.2; spot.shadow.camera.far = 3; spot.shadow.radius = 4;
  scene.add(spot, spot.target);
  const hemi = new THREE.HemisphereLight(0x2f4d57, 0x070a0b, 0.3); scene.add(hemi);
  const flash = new THREE.PointLight(0xffd9a0, 0, 4, 1.6); scene.add(flash);

  // environment for reflections, captured from the room itself
  const pm = new THREE.PMREMGenerator(renderer);
  table.visible = false; mats.forEach((m) => (m.visible = false)); cone.visible = false;
  scene.environment = pm.fromScene(scene, 0.03, 0.1, 20).texture; scene.environmentIntensity = 1.0;
  table.visible = true; mats.forEach((m) => (m.visible = true)); cone.visible = true; pm.dispose();

  // pistol materials
  const pistolMat = new THREE.MeshStandardMaterial({ map: t0, roughnessMap: t1, metalnessMap: t1, aoMap: t1, normalMap: t2, metalness: 1, roughness: 1, envMapIntensity: 1.6 });
  const partSteel = new THREE.MeshStandardMaterial({ color: 0x6b6e73, metalness: 1, roughness: 0.34, envMapIntensity: 1.6 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc79a45, metalness: 1, roughness: 0.3, envMapIntensity: 1.8 });
  pg.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const n = o.name + '/' + (o.parent ? o.parent.name : ''); o.material = /barrel|spring/.test(n) ? partSteel : pistolMat; } });
  ag.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { scene, pistol: pg.scene, avatar: ag.scene, glow, flash, spot, LAMP, brass, pistolMat };
}
