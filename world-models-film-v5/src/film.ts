import * as THREE from 'three';
import { EffectComposer, EffectPass, RenderPass, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
// @ts-ignore n8ao ships without type declarations
import { N8AOPostPass } from 'n8ao';
import { buildBuilding, CLAY, FLOORS, FREEZER, plasterMaterial, POT, ROOM, STOREY, type Building, type Look } from './building';
import { AVATARS, loadAvatar, makeFigure, type Skin } from './figure';
import { Motion, newPose, ramp, smooth } from './motion';
import { Performer, updateBuilding } from './story';
import { buildFilmCast } from './filmstory';

// "The same morning, twice", v3 — the film. Every frame is a pure function of film time: frame(t) poses both worlds, moves one
// camera through one 3D scene and sets the type on a 2D canvas. Rendered offline, frame by frame (tools/render-film.mjs).
// The comparison device is physical: the tower slides out of itself (sideways in landscape, storey by storey upward in portrait).
const params = new URLSearchParams(location.search);
const num = (k: string, d: number) => (params.has(k) ? Number(params.get(k)) : d);
const TEST_CAM = params.get('cam') === 'test';
const FOCUS = params.get('focus') ?? 'typing';
let testWorldTime = 0;
let activeFilmTime = 0, activeWorldTime = 0, activeShotIndex = -1, activeK = 0;
const LAND = (params.get('fmt') ?? 'land') === 'land';
const LOOK = (params.get('look') ?? 'c') as Look, INKY = LOOK === 'b';
const SKIN = (params.get('skin') ?? 'sculpt') as Skin;
const OW = LAND ? 1920 : 1080, OH = LAND ? 1080 : 1920, S = num('s', 1), FPS = 30;
const INK = '#171716', MUTED = '#6a6a63', IVORY = '#f6f2e8', ULTRA = '#2540d8';
const out = document.getElementById('out') as HTMLCanvasElement; out.width = Math.round(OW * S); out.height = Math.round(OH * S);
const g = out.getContext('2d')!;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setPixelRatio(1);
renderer.localClippingEnabled = true; renderer.setSize(out.width, out.height, false);
const scene = new THREE.Scene(); scene.background = new THREE.Color(INKY ? 0x0f0f0e : LOOK === 'c' ? 0xece7dd : 0xf1eee6);
const camera = new THREE.PerspectiveCamera(16, OW / OH, 1, 300);
const TWIN = 5.25, GROUND = -ROOM.slab - 0.5;
function ribbon(parent: THREE.Object3D, points: [number, number][], width: number, height: number, material: THREE.Material) {
  const meshes: THREE.Mesh[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, z0] = points[i], [x1, z1] = points[i + 1], dx = x1 - x0, dz = z1 - z0;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, Math.hypot(dx, dz) + width * 0.08), material);
    mesh.position.set((x0 + x1) / 2, height / 2, (z0 + z1) / 2);
    mesh.rotation.y = Math.atan2(dx, dz); mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh); meshes.push(mesh);
  }
  return meshes;
}
function forkPath(parent: THREE.Object3D, plaster: THREE.Material, blue: THREE.Material, portrait = false) {
  const path = new THREE.Group(); path.position.y = GROUND; parent.add(path);
  if (portrait) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.018, 0.06), blue);
    path.add(line);
    return (k: number) => { line.position.set(-1.075, STOREY * k + 0.45, 1.3); line.visible = k > 0.01; };
  }
  ribbon(path, [[-1.075, 7.5], [-1.075, 5.2], [-1.075, 3.0], [-1.075, 1.3]], 1.2, 0.12, plaster);
  const branch: [number, number][] = [], inlay: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16, v = 1 - u;
    const x = v * v * -1.075 + 2 * v * u * 1.3 + u * u * (TWIN - 1.075);
    const z = v * v * 3.0 + 2 * v * u * 2.7 + u * u * 1.3;
    branch.push([x, z]); inlay.push([x, z]);
  }
  const segments = ribbon(path, branch, 1.2, 0.12, plaster);
  const blueSegments = ribbon(path, inlay, 0.06, 0.012, blue);
  segments.forEach((mesh) => { mesh.visible = false; });
  blueSegments.forEach((mesh) => { mesh.position.y += 0.126; mesh.visible = false; mesh.castShadow = false; });
  return (k: number) => {
    segments.forEach((mesh, i) => { mesh.visible = k >= (i + 1) / segments.length; });
    blueSegments.forEach((mesh) => { mesh.visible = k >= 0.999; });
  };
}
const A = buildBuilding({ look: LOOK }), B = buildBuilding({ look: LOOK, twin: true });
scene.add(A.group, B.group);
const pathPlaster = plasterMaterial('c'), pathBlue = new THREE.MeshBasicMaterial({ color: 0x2b45d6 });
{ // the ground and the physical fork under the two worlds
  const ground = new THREE.Mesh(new THREE.BoxGeometry(400, 0.4, 400), LOOK === 'c' ? plasterMaterial('c', 'ground') : new THREE.MeshStandardMaterial({ color: INKY ? 0x171615 : 0xdcd7cc, roughness: 0.97 }));
  ground.position.set(0, GROUND - 0.2, 0); ground.receiveShadow = true; scene.add(ground);
  if (LOOK === 'c' && LAND) {
    (window as any).__fork = forkPath(scene, pathPlaster, pathBlue);
    (window as any).__fork(0);
  } else if (LOOK === 'c') {
    (window as any).__fork = forkPath(scene, pathPlaster, pathBlue, true);
    (window as any).__fork(0);
  } else if (LAND) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(TWIN + 5.2, 0.05, 0.14), new THREE.MeshStandardMaterial({ color: CLAY, roughness: 0.85 }));
    rail.position.set(ROOM.x0 - 0.65 + (TWIN + 5.2) / 2, GROUND + 0.025, 1.22); rail.receiveShadow = true; scene.add(rail);
  }
}
scene.add(new THREE.HemisphereLight(0xfffdf8, 0xe9e0cf, INKY ? 2.5 : 2.8));
const key = new THREE.DirectionalLight(0xfff1dc, 2.2);
const SUN = (() => { const el = THREE.MathUtils.degToRad(40), az = THREE.MathUtils.degToRad(27); return new THREE.Vector3(-Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); })();
key.castShadow = true;
const SM = num('sm', 2048); key.shadow.mapSize.set(SM, SM);
// The shadow map is fitted to what each shot shows (and held fixed within a shot, so shadows never swim).
function setShadow(cx: number, cy: number, half: number) { key.target.position.set(cx, cy, -1.5); key.position.copy(key.target.position).addScaledVector(SUN, 45); const sc = key.shadow.camera; sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = 100; sc.updateProjectionMatrix(); key.target.updateMatrixWorld(); }
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 5; key.shadow.blurSamples = 16;
scene.add(key, key.target);
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });
composer.setSize(out.width, out.height);
composer.addPass(new RenderPass(scene, camera));
if (num('ao', 1)) { const ao = new N8AOPostPass(scene, camera, out.width, out.height); Object.assign(ao.configuration, { aoRadius: 0.6, distanceFalloff: 0.8, intensity: 2.4, aoSamples: 16, denoiseSamples: 8, denoiseRadius: 10, color: new THREE.Color(0x2b2118) }); composer.addPass(ao); }
composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.ULTRA }), new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })));

// ---- camera: a point looked at, the direction it is seen from, and how many metres of height fill the frame there ----
type Cam = { x: number; y: number; z: number; az: number; el: number; h: number; fov: number };
const C = (x: number, y: number, z: number, az: number, el: number, h: number, fov = 16): Cam => ({ x, y, z, az, el, h, fov });
const mixC = (a: Cam, b: Cam, k: number): Cam => { const o = {} as Cam; for (const key of Object.keys(a) as (keyof Cam)[]) o[key] = a[key] + (b[key] - a[key]) * k; return o; };
const v3 = new THREE.Vector3();
function setCamera(c: Cam) {
  const az = THREE.MathUtils.degToRad(c.az), el = THREE.MathUtils.degToRad(c.el), d = c.h / 2 / Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
  camera.fov = c.fov; camera.aspect = OW / OH; camera.position.set(c.x + d * Math.sin(az) * Math.cos(el), c.y + d * Math.sin(el), c.z + d * Math.cos(az) * Math.cos(el)); camera.lookAt(c.x, c.y, c.z);
  camera.near = Math.max(0.3, d - 30); camera.far = d + 120; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}
const proj = (x: number, y: number, z: number): [number, number] => { v3.set(x, y, z).project(camera); return [(v3.x * 0.5 + 0.5) * OW, (0.5 - v3.y * 0.5) * OH]; };

// ---- the device. k: 0 = one world, 1 = the twin has slid fully out. Time is stopped while 0 < k < 1. ----
function layout(k: number) {
  const moving = k > 0 && k < 1;
  if (LOOK === 'c') (window as any).__fork(k);
  B.group.visible = k > 0;
  if (LAND) { B.group.position.set(k * TWIN, 0, 0); for (const p of B.planes) { p.normal.set(1, 0, 0); p.constant = moving ? -(ROOM.x1 + ROOM.side + 0.002) : 1e6; } }
  else {
    for (let f = 0; f < 3; f++) { A.modules[f].position.y = f * STOREY * k; B.modules[f].position.y = f * STOREY * k + k * STOREY; B.planes[f].normal.set(0, 1, 0); B.planes[f].constant = moving ? -(FLOORS[f] + B.modules[f].position.y + STOREY - 0.002) : 1e6; }
    A.modules[3].position.y = 3 * STOREY * k; B.modules[3].visible = B.modules[4].visible = false;
  }
}

type TextOpt = { size: number; weight?: number; color?: string; align?: CanvasTextAlign; alpha?: number; track?: number; base?: CanvasTextBaseline };
function text(str: string, x: number, y: number, o: TextOpt) {
  if ((o.alpha ?? 1) <= 0.003) return;
  g.save(); g.globalAlpha = o.alpha ?? 1; g.fillStyle = o.color ?? INK; g.font = `${o.weight ?? 500} ${o.size * S}px Onest, Arial, sans-serif`;
  g.textAlign = o.align ?? 'left'; g.textBaseline = o.base ?? 'alphabetic'; (g as any).letterSpacing = `${(o.track ?? -0.02) * o.size * S}px`;
  g.fillText(str, x * S, y * S); g.restore();
}
const width = (str: string, size: number, weight = 500, track = -0.02) => { g.save(); g.font = `${weight} ${size * S}px Onest, Arial, sans-serif`; (g as any).letterSpacing = `${track * size * S}px`; const w = g.measureText(str).width / S; g.restore(); return w; };
// A caption is a slip of paper, like the price tag in the shop: ivory with ink type, or ultramarine with ivory type.
function slip(str: string, x: number, y: number, o: { size: number; alpha?: number; blue?: boolean; align?: 'left' | 'center'; weight?: number }) {
  const a = o.alpha ?? 1; if (a <= 0.003) return;
  const w = width(str, o.size, o.weight ?? 500) + o.size * 1.1, h = o.size * 1.75, x0 = o.align === 'center' ? x - w / 2 : x, y0 = y - h + (1 - a) * 10;
  g.save(); g.globalAlpha = a; g.shadowColor = 'rgba(30,22,12,0.28)'; g.shadowBlur = 18 * S; g.shadowOffsetY = 5 * S; g.fillStyle = o.blue ? ULTRA : IVORY;
  g.beginPath(); (g as any).roundRect(x0 * S, y0 * S, w * S, h * S, 5 * S); g.fill(); g.restore();
  text(str, x0 + o.size * 0.55, y0 + h * 0.66, { size: o.size, weight: o.weight ?? 500, color: o.blue ? IVORY : INK, alpha: a });
}
// is the picture dark under this patch? (so type can turn ivory there)
const darkAt = (x: number, y: number, w: number, h: number) => { const d = g.getImageData(Math.round(x * S), Math.round(y * S), Math.max(1, Math.round(w * S)), Math.max(1, Math.round(h * S))).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += 0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2]; return l / (d.length / 4) < 120; };
const bell = (t: number, a: number, b: number, fade = 0.35) => ramp(t, a, a + fade) * (1 - ramp(t, b - fade, b));

type Draw = { cam: Cam; sh: number[]; k: number; price?: number; clock?: [number, number]; population?: boolean; hideDevs?: boolean; hideMayas?: boolean; focusFloor?: number; only?: 'A' | 'B'; over?: () => void };
type Shot = { name: string; dur: number; w0: number; rate?: number; draw: (u: number, W: number) => Draw };
let shots: Shot[] = [], starts: number[] = [], total = 0, people: { A: Performer[]; B: Performer[] } | null = null, door: (t: number) => number = () => 0;
let marks: Record<string, Record<string, number>> = {};
const bMats: THREE.Material[][] = [];
let population: THREE.Group | null = null;

const ready = (async () => {
  const [motion, a0, a1] = await Promise.all([Motion.load('/assets/motion/'), loadAvatar(AVATARS.maya, SKIN), loadAvatar(AVATARS.dev, SKIN), document.fonts.load('600 96px Onest'), document.fonts.load('500 96px Onest')]);
  const assets = [a0, a1];
  const casts = [buildFilmCast(motion, A, 0), buildFilmCast(motion, B, 1)]; door = casts[0].door;
  const crew = (b: typeof A, c: (typeof casts)[0], twin: boolean) => [c.maya, c.dev].map((script, i) => {
    const fig = makeFigure(assets[i]); fig.bindPose(motion.bones);
    if (twin) { const ms = assets[i].materials.map((m) => { const c2 = m.clone(); c2.clippingPlanes = [B.planes[0]]; c2.clipShadows = true; return c2; }); fig.mesh.material = ms; bMats.push(ms); }
    return new Performer(fig, script, b);
  });
  people = { A: crew(A, casts[0], false), B: crew(B, casts[1], true) };
  const mA = casts[0].maya.tl.marks, mB = casts[1].maya.tl.marks, dA = casts[0].dev.tl.marks;
  marks = { mayaA: mA, mayaB: mB, dev: dA, cast: casts[0].marks };
  const P = casts[0].marks.pause, F1 = FLOORS[1], F2 = FLOORS[2], MID = TWIN / 2;
  const choiceEnd = Math.max(mA.exit, mB.exit);
  // where a storey's floor is once the twin is out (portrait stacks them: A below, B above)
  const yA = (f: number) => (LAND ? FLOORS[f] : 2 * FLOORS[f]), yPair = (f: number) => (LAND ? FLOORS[f] + 1.3 : 2 * FLOORS[f] + STOREY / 2);

  // ---- framings ----
  const deskClose = LAND ? C(-1.45, F1 + 0.78, -1.2, 19, 7, 2.3, 22) : C(-0.72, F1 + 1.0, -1.2, 24, 6, 2.85, 22);
  const desk0 = LAND ? C(-1.45, F1 + 1.15, -1.2, 19, 7, 2.9, 22) : C(0.35, 2.55, -1.2, 24, 6, 6.0, 22);
  const desk1 = LAND ? C(-1.35, F1 + 1.2, -1.3, 15, 7, 2.55, 22) : C(-1.0, F1 + 1.2, -1.3, 20, 6, 4.2, 22);
  const shop0 = LAND ? C(-1.2, 1.5, -1.3, 15, 7, 5.0, 30) : C(-1.15, 1.5, -1.2, 14, 6, 7.0, 30);
  const shopFollow = LAND ? shop0 : C(-1.95, 1.5, -1.2, 14, 6, 7.0, 30);
  const heatClose = LAND ? C(-2.25, 0.95, -0.65, 35, 15, 2.2, 30) : C(-2.85, 0.80, -0.65, 35, 15, 4.15, 30);
  const heatAt = () => C(
    heatClose.x + (LAND ? 0.15 : 0),
    heatClose.y - (LAND ? 0.15 : 0),
    heatClose.z,
    heatClose.az,
    heatClose.el,
    heatClose.h,
    heatClose.fov,
  );
  const heatHold = heatAt();
  const heatCloseTwin = LAND
    ? C(heatHold.x + TWIN, heatHold.y, heatHold.z, heatHold.az, heatHold.el, heatHold.h, heatHold.fov)
    : C(heatHold.x, heatHold.y + STOREY, heatHold.z, heatHold.az, heatHold.el, heatHold.h, heatHold.fov);
  const reach = LAND ? C(-1.35, 1.35, -1.0, 18, 8, 4.0, 16) : C(-1.3, 1.4, -1.0, 16, 6, 6.0, 16);
  const wide = LAND ? C(MID - 1.15, 1.9, -1.1, -25, 16, 6.7, 14) : C(-1.22, STOREY / 2, -1.3, -15, 10, 7.8, 14);
  // two matched rooms in one frame. Landscape: side by side, seen from the right because the action is on the left of each room.
  const pair = (f: number, tight = 0, cx = MID - 1.075, az = 15, dy = 0, portAz = 8): Cam => (LAND ? C(cx, yPair(f) + 0.2 + dy, -1.0, az, 8, 6.3 - tight, 16) : C(-1.1, yPair(f) + dy, -1.2, portAz, 4, 8.3 - tight * 0.3, 16));
  const shopPair = pair(0, LAND ? -1.1 : -5.7, MID - 1.075, 0, LAND ? 0.6 : 1.5);
  const endStart = LAND ? pair(2, 1.5, MID - 1.575, 15, 0.35) : C(-1.6, yPair(2) - 5.35, -1.2, 8, 4, 10.0, 16);
  const last = LAND ? pair(2, 1.1, MID - 1.575, 15, 0.35) : C(-1.6, yPair(2) - 5.35, -1.2, 8, 4, 10.0, 16);

  // shadow boxes [cx, cy, half]
  const shDesk = [-1, F1 + 1.5, 5], shShop = LAND ? [1.4, 3, 10] : [-1, 4, 9], shPair = (f: number) => (LAND ? [MID - 1.075, FLOORS[f] + 1.5, 8] : [-1, yPair(f), 8]), shLast = shPair(2);

  // ---- overlays ----
  const mark = (_dark?: boolean) => {
    const y = LAND ? 66 : 84, sz = LAND ? 30 : 36, ny = OH - 40, ns = LAND ? 19 : 23;
    text('sapien', 46, y, { size: sz, weight: 600, track: -0.045, color: darkAt(46, y - sz * 0.7, sz * 3.2, sz * 0.8) ? IVORY : INK });
    text('Illustrative example', 46, ny, { size: ns, color: darkAt(46, ny - ns * 0.8, ns * 9, ns) ? '#bdb9ae' : MUTED, track: 0 });
  };
  const CAP = LAND ? { x: 46, y: OH - 92, size: 34 } : { x: 46, y: OH - 110, size: 40 };
  const caption = (s: string, a: number) => slip(s, CAP.x, CAP.y, { size: CAP.size, alpha: a });
  const question = (u: number, dark: boolean) => {
    const qa = ramp(u, 2.0, 2.7), da = ramp(u, 2.6, 3.3), qs = LAND ? 60 : 62, x = LAND ? 1180 : 46, y = LAND ? 420 : 250; dark = darkAt(x, y - qs, 600, qs * 2); const col = dark ? IVORY : INK;
    ['Would Dev switch if his', 'freezer had room?'].forEach((l, i) => text(l, x, y + i * qs * 1.14, { size: qs, weight: 500, alpha: qa, track: -0.03, color: col }));
    const d = LAND ? ['Illustrative example. Invented people and outcomes;', 'not a research finding or Sapien\u2019s simulation engine.'] : ['Illustrative example. Invented people and outcomes;', 'not a research finding or Sapien\u2019s simulation engine.'];
    d.forEach((l, i) => text(l, x, y + qs * 1.14 + (LAND ? 74 : 70) + i * (LAND ? 32 : 36), { size: LAND ? 23 : 27, color: dark ? '#c9c5ba' : MUTED, alpha: da, track: 0 }));
  };

  // ---- shots ----
  const PACE = 1.12;
  const wDesk0 = 0.5, wDesk1 = mA.rise + 1.5, wShop0 = mA.in + 1.6;
  const wChoose1 = mB.chosen + 1.3, wHomes = Math.max(mA.cook, mB.tray) + 1.0, wDS0 = dA.arrive - 0.35, wDS1 = dA.chosen + 0.3, wQ0 = dA.homeStop - 1.6;
  shots = [
    // 1. Inside her morning: Maya works, with a call coming. She gets up.
    { name: 'desk', dur: (wDesk1 - wDesk0) / PACE, rate: PACE, w0: wDesk0, draw: (u) => ({ cam: mixC(deskClose, desk1, smooth(u / 2.5)), sh: shDesk, k: 0,
      over: () => { mark(false); caption('7:40. Maya has a call at 8:00 and 5.00 to spend.', bell(u, 0.5, 3.3)); } }) },
    // 2. The shop: the new pack and its price, her usual. She reaches for her usual.
    { name: 'shop', dur: (P - wShop0) / PACE, rate: PACE, w0: wShop0, draw: (u, W) => ({ cam: mixC(shop0, reach, smooth(ramp(W, wShop0 + 0.4, P - 0.1))), sh: shShop, k: 0, over: () => mark(false) }) },
    // 3. Inside the reach, time stops. The camera draws back and the world slides out of itself. In one of them the tag turns.
    { name: 'split', dur: 5.0, w0: P, rate: 0, draw: (u) => {
      const c = u < 1.5 ? heatClose : u < 2.8 ? mixC(heatClose, wide, smooth(ramp(u, 1.5, 2.8))) : mixC(wide, shopPair, smooth(ramp(u, 2.8, 4.0)));
      return { cam: c, sh: shShop, k: smooth(ramp(u, 0.8, 2.7)), price: smooth(ramp(u, 2.7, 3.4)), dark: INKY && u > 1.2 && u < 3.6, over: () => mark(INKY && u > 1.2 && u < 3.6) };
    } },
    // 4. Both go on from that instant: one hand closes on the usual, the other comes back.
    { name: 'choose', dur: (wChoose1 - P) / PACE, rate: PACE, w0: P, draw: (u) => ({ cam: mixC(pair(0), pair(0, 0.25), smooth(u / 6)), sh: shShop, k: 1, price: 1, over: () => mark(false) }) },
    // 5. 8:00, upstairs.
    { name: 'homes', dur: 4.6, w0: wHomes, draw: (u) => ({ cam: mixC(pair(1, -0.15, 0.4), pair(1, 0.05, 0.45), smooth(u / 4.6)), sh: shPair(1), k: 1, price: 1, clock: [8, 0],
      over: () => { mark(false); caption('8:00.', ramp(u, 0.4, 0.9)); } }) },
    // 6. Someone else, the same morning: he weighs the new pack, puts it back, takes his usual. In both.
    { name: 'devShop', dur: (wDS1 - wDS0) / 1.25, rate: 1.25, w0: wDS0, draw: (u) => ({ cam: mixC(pair(0, 0.05, 0.8, 17), pair(0, 0.3, 0.8, 17), smooth(u / 7)), sh: shShop, k: 1, price: 1, clock: [8, 0],
      over: () => { mark(false); caption('Dev. Same morning. A full freezer.', bell(u, 0.3, 3.4)); } }) },
    // 7. Why: his freezer will not shut. Draw back to both worlds, and ask.
    { name: 'question', dur: 9.0, w0: wQ0, draw: (u) => {
      const q = smooth(ramp(u, 3.5, 5.6)), dark = INKY && q > 0.5;
      return { cam: mixC(pair(2, 0, 0.55, LAND ? 4 : 2), last, q), sh: shLast, k: 1, price: 1, clock: [8, 0], dark, over: () => { mark(dark); question(u - 2.5, dark); } };
    } },
  ];
  population = new THREE.Group(); population.visible = false; scene.add(population);
  const setStoreys = (building: ReturnType<typeof buildBuilding>, count: number) => {
    if (count === 2) { building.modules[2].visible = false; building.modules[3].position.y = -STOREY; }
    if (count === 4) { const extra = building.modules[2].clone(true); extra.position.y = STOREY; building.group.add(extra); building.modules[3].position.y = STOREY; }
  };
  const addStaticPerson = (asset: number, prefix: 'f_' | 'm_', building: ReturnType<typeof buildBuilding>, floor: number, clip: string, x: number, z: number) => {
    const figure = makeFigure(assets[asset]); figure.bindPose(motion.bones);
    const pose = newPose(); motion.sample(`${prefix}${clip}`, 1.2, pose); figure.applyPose(pose, 0);
    figure.root.position.set(x, 0, z); building.modules[floor].add(figure.root);
  };
  const families = LAND ? [
    { x: -9, z: -8, scale: 0.48, storeys: 4, mirror: false, left: [1, 'work_mid', -2.45, -1.55] as const, right: [1, 'sit_table_idle_neutral_01', 1.45, -1.2] as const },
    { x: 8, z: -15, scale: 0.4, storeys: 2, mirror: true, left: [1, 'sit_table_idle_neutral_01', 1.45, -1.2] as const, right: [0, 'idle_breathe_01', -1.45, -1.0] as const },
    { x: -15, z: -24, scale: 0.32, storeys: 3, mirror: false, left: [0, 'idle_breathe_01', -1.45, -1.0] as const, right: [1, 'work_mid', -2.45, -1.55] as const },
  ] : [
    { x: -9, z: -9, scale: 0.5, storeys: 4, mirror: false, left: [1, 'work_mid', -2.45, -1.55] as const, right: [1, 'sit_table_idle_neutral_01', 1.45, -1.2] as const },
    { x: -6, z: -12, scale: 0.5, storeys: 2, mirror: true, left: [1, 'sit_table_idle_neutral_01', 1.45, -1.2] as const, right: [0, 'idle_breathe_01', -1.45, -1.0] as const },
    { x: 6.5, z: -9, scale: 0.5, storeys: 3, mirror: false, left: [0, 'idle_breathe_01', -1.45, -1.0] as const, right: [1, 'work_mid', -2.45, -1.55] as const },
  ] as const;
  for (const family of families) {
    const left = buildBuilding({ look: 'c' }), right = buildBuilding({ look: 'c', twin: true });
    setStoreys(left, family.storeys); setStoreys(right, family.storeys);
    const mirrorOffset = family.mirror ? -2.15 * family.scale : 0, sign = family.mirror ? -1 : 1;
    left.group.scale.set(sign * family.scale, family.scale, family.scale);
    right.group.scale.set(sign * family.scale, family.scale, family.scale);
    left.group.position.set(family.x + mirrorOffset, 0, family.z);
    right.group.position.set(family.x + TWIN * family.scale + mirrorOffset, 0, family.z);
    population.add(left.group, right.group);
    addStaticPerson(0, 'f_', left, family.left[0], family.left[1], family.left[2], family.left[3]);
    addStaticPerson(1, 'm_', right, family.right[0], family.right[1], family.right[2], family.right[3]);
    const forks = new THREE.Group(); forkPath(forks, pathPlaster, pathBlue)(1);
    forks.scale.setScalar(family.scale); forks.position.set(family.x, 0, family.z); population.add(forks);
  }
  const wrapText = (value: string, size: number, max: number) => {
    const lines: string[] = []; let line = '';
    for (const word of value.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && width(next, size) > max) { lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  const captionBand = (value: string, edge: 'top' | 'bottom', alpha = 1) => {
    const h = LAND ? 108 : 150, y = edge === 'top' ? 0 : OH - h, size = LAND ? 34 : 42, lineH = size * 1.15;
    const lines = wrapText(value, size, OW - 96), firstY = y + (h - lines.length * lineH) / 2 + size;
    g.save(); g.globalAlpha = alpha; g.fillStyle = IVORY; g.fillRect(0, y * S, OW * S, h * S); g.restore();
    lines.forEach((line, i) => text(line, 48, firstY + i * lineH, { size, weight: 500, color: INK, track: 0 }));
  };
  const endCard = (u: number) => {
    if (u < 3) return;
    const h = LAND ? 300 : 480, y = 0, x = LAND ? 48 : 44, max = OW - x * 2;
    const bandAlpha = ramp(u, 3, 3.12);
    g.save(); g.globalAlpha = bandAlpha; g.fillStyle = IVORY; g.fillRect(0, y * S, OW * S, h * S); g.restore();
    const size1 = 52, lineH1 = LAND ? 62 : 60, sizeD = LAND ? 29 : 27, lineHD = LAND ? 36 : 32;
    const p1 = wrapText('One price changed.', size1, max);
    const p2 = wrapText("Maya switched. Dev didn't.", size1, max);
    const p3 = wrapText('Would Dev switch if his freezer had room?', size1, max);
    const pd = wrapText("Illustrative example. Invented people and outcomes; not a research finding or Sapien's simulation engine.", sizeD, max);
    const y1 = y + (LAND ? 40 : 130), y2 = y1 + p1.length * lineH1 + (LAND ? 6 : 8);
    const y3 = y2 + p2.length * lineH1 + (LAND ? 6 : 8), yd = y3 + p3.length * lineH1 + (LAND ? 6 : 8);
    const draw = (lines: string[], yy: number, size: number, step: number, alpha: number) => lines.forEach((line, i) => text(line, x, yy + i * step, { size, color: INK, alpha, track: -0.02 }));
    draw(p1, y1, size1, lineH1, ramp(u, 3, 3.12));
    if (u >= 4) draw(p2, y2, size1, lineH1, ramp(u, 4, 4.12));
    if (u >= 5) draw(p3, y3, size1, lineH1, ramp(u, 5, 5.12));
    if (u >= 6) {
      draw(pd, yd, sizeD, lineHD, ramp(u, 6, 6.12));
      text('sapien', OW - 46, OH - 24, { size: LAND ? 25 : 38, weight: 600, align: 'right', color: INK, track: -0.045 });
    }
  };
  shots = [
    { name: 'S1', dur: 4, w0: 0, draw: (u) => ({ cam: mixC(deskClose, desk0, smooth(ramp(u, 0, 2.5))), sh: shDesk, k: 0, hideDevs: true, over: () => captionBand('7:40. Maya has a call at 8:00 and 5.00 to spend.', 'bottom', ramp(u, 0.1, 0.5)) }) },
    { name: 'S2', dur: 4.4, w0: 4, draw: (u, W) => ({
      cam: mixC(mixC(shop0, shopFollow, smooth(ramp(u, 0, 2.4))), heatAt(), smooth(ramp(u, 1.75, 2.55))),
      sh: shShop, k: 0, hideDevs: true, focusFloor: 0,
    }) },
    { name: 'S3', dur: 3.6, w0: P, rate: 0, draw: (u) => {
      const split = smooth(ramp(u, 1.1, 2.1));
      const splitCam = mixC(heatHold, heatCloseTwin, split);
      splitCam.h += (LAND ? 4.8 : 4.4) * Math.sin(Math.PI * split);
      if (!LAND) splitCam.y -= 0.1 * Math.sin(Math.PI * split);
      const cam = LAND
        ? u < 1.1 ? heatHold : u < 1.6 ? splitCam :
          u < 1.8 ? mixC(splitCam, wide, smooth(ramp(u, 1.6, 1.8))) :
          u < 2.1 ? mixC(wide, shopPair, smooth(ramp(u, 1.8, 2.1))) : shopPair
        : u < 1.1 ? heatHold : u < 1.6 ? splitCam :
          u < 2.1 ? mixC(splitCam, wide, smooth(ramp(u, 1.6, 2.1))) :
          u < 2.8 ? mixC(wide, shopPair, smooth(ramp(u, 2.1, 2.8))) : shopPair;
      return { cam, sh: shShop, k: split, price: split, hideDevs: true, focusFloor: 0, over: () => captionBand('Same moment. One price changed.', 'top') };
    } },
    { name: 'S4', dur: 5, w0: P, rate: 1, draw: () => ({ cam: shopPair, sh: shShop, k: 1, price: 1, hideDevs: true, focusFloor: 0 }) },
    { name: 'S5', dur: 5, w0: 17, draw: (u) => ({ cam: pair(1), sh: shPair(1), k: 1, price: 1, clock: [8, 0], hideDevs: true, focusFloor: 1, over: () => captionBand('8:00.', 'top', ramp(u, 0.1, 0.4)) }) },
    { name: 'S6', dur: 4, w0: 22, draw: (u) => ({ cam: LAND ? C(-1.6, FLOORS[2] + 0.9, -2.4, 12, 16, 2.7, 34) : C(-1.6, FLOORS[2] + 0.9, -2.4, 12, 16, 4.0, 34), sh: [-1.6, FLOORS[2] + 1.2, 3.0], k: 0, price: 0, clock: [8, 0], hideMayas: true, focusFloor: 2, only: 'A', over: () => captionBand('Dev. Same morning. A full freezer.', 'top', ramp(u, 0.1, 0.45)) }) },
    { name: 'S7', dur: 6, w0: 26, draw: () => ({ cam: pair(0, 0, MID - 1.075, 0, 0, 0), sh: shShop, k: 1, price: 1, clock: [8, 0], hideMayas: true, focusFloor: 0 }) },
    { name: 'S8', dur: 7.9, w0: 32, draw: (u) => ({ cam: mixC(endStart, last, smooth(ramp(u, 0.2, 3.0))), sh: shLast, k: 1, price: 1, clock: [8, 0], hideMayas: true, focusFloor: 2, over: () => endCard(u) }) },
  ];
  starts = []; total = 0; for (const s of shots) { starts.push(total); total += s.dur; }
  (window as any).__marks = marks;
})();

function render(d: Draw, W: number, paint = true) {
  activeWorldTime = W; activeK = d.k;
  layout(d.k);
  if (d.only) { A.group.visible = d.only === 'A'; B.group.visible = d.only === 'B'; }
  else { A.group.visible = true; B.group.visible = true; }
  A.setPrice(0); B.setPrice(d.price ?? 0); A.setFreezer(door(W)); B.setFreezer(door(W));
  A.pulseCall(W >= 19 ? 1 : 0, W); B.pulseCall(W >= 19 ? 0.25 : 0, W);
  const [hh, mm] = d.clock ?? [7, 40]; A.setClock(hh, mm); B.setClock(hh, mm);
  const mA = marks.mayaA, mB = marks.mayaB;
  A.cook(ramp(W, mA.cook - 0.2, mA.cook + 0.6), W); B.cook(0, W);
  const tray = W >= mB.tray; A.tray(0, W); B.tray(tray ? 1 : 0, W);
  for (const world of [A, B]) world.modules.forEach((module, floor) => { module.visible = d.focusFloor === undefined || floor === d.focusFloor; });
  if (!LAND && shots[activeShotIndex]?.name === 'S8') { A.modules[2].position.y = 0; B.modules[2].position.y = FLOORS[1]; }
  updateBuilding(A, people!.A, W);
  focusProducts(A, people!.A, W, d.focusFloor, false);
  if (B.group.visible) {
    people!.B.forEach((p, i) => { const pl = [B.planes[p.script.floorAt(W)]]; for (const m of bMats[i]) m.clippingPlanes = pl; });
    updateBuilding(B, people!.B, W);
    focusProducts(B, people!.B, W, d.focusFloor, tray);
  }
  people!.A[1].fig.root.visible = people!.B[1].fig.root.visible = !d.hideDevs;
  people!.A[0].fig.root.visible = people!.B[0].fig.root.visible = !d.hideMayas;
  if (W >= 19 && W <= 22) {
    const spoon = people!.A[0].handAttachment('L'), angle = (W - 19) * Math.PI * 2;
    const bowl = new THREE.Vector3(POT.x + 0.05 * Math.cos(angle), FLOORS[1] + POT.y + 0.11, POT.z + 0.05 * Math.sin(angle));
    spoon.finger.copy(bowl.sub(spoon.position).normalize());
    A.setSpoon(spoon);
  } else A.setSpoon(null);
  B.setSpoon(null);
  const packPose = (performer: Performer) => {
    const r = performer.handAttachment('R'), l = performer.handAttachment('L');
    return { position: r.position.clone().lerp(l.position, ramp(W, 23.95, 24.2)), yaw: 0 };
  };
  A.setFreezerPack(W >= 22.1 && W <= 26 ? packPose(people!.A[1]) : null);
  B.setFreezerPack(W >= 22.1 && W <= 26 ? packPose(people!.B[1]) : null);
  if (population) population.visible = !!d.population;
  setCamera(d.cam); setShadow(d.sh[0], d.sh[1], d.sh[2]);
  if (paint) {
    composer.render();
    g.drawImage(renderer.domElement, 0, 0, out.width, out.height);
    d.over?.();
  }
}
function focusProducts(building: Building, people: Performer[], t: number, focusFloor: number | undefined, hideHeat: boolean) {
  building.items.forEach((item, index) => {
    let holder: Performer | undefined, supportFloor = 0, lastT = -Infinity;
    for (const person of people) for (const hold of person.script.holds) {
      if (hold.item !== index) continue;
      if (t >= hold.t0 && t < hold.t1) holder = person;
      else if (t >= hold.t1 && hold.t1 > lastT) { lastT = hold.t1; supportFloor = hold.rest?.floor ?? 0; }
    }
    const floor = holder ? holder.script.floorAt(t) : supportFloor;
    item.group.visible = !(hideHeat && index === 4) && (focusFloor === undefined || focusFloor === floor);
  });
}
function frame(t: number) {
  if (TEST_CAM) return testFrame(t);
  t = Math.min(Math.max(t, 0), total - 1e-4);
  let i = 0; while (i < shots.length - 1 && t >= starts[i + 1]) i++;
  const s = shots[i], u = t - starts[i], W = s.w0 + u * (s.rate ?? 1);
  activeFilmTime = t; activeShotIndex = i;
  render(s.draw(u, W), W);
  return { shot: s.name, u: +u.toFixed(2), W: +W.toFixed(2) };
}
function frameMotion(t: number) {
  t = Math.min(Math.max(t, 0), total - 1e-4);
  let i = 0; while (i < shots.length - 1 && t >= starts[i + 1]) i++;
  const s = shots[i], u = t - starts[i], W = s.w0 + u * (s.rate ?? 1);
  activeFilmTime = t; activeShotIndex = i;
  render(s.draw(u, W), W, false);
  return { shot: s.name, u: +u.toFixed(2), W: +W.toFixed(2) };
}
function framingAudit() {
  const shot = shots[activeShotIndex]?.name ?? 'test';
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  const shopShot = ['S2', 'S3', 'S4', 'S7'].includes(shot), freezerShot = shot === 'S6' || shot === 'S8';
  const effectiveVisible = (object: THREE.Object3D) => {
    for (let parent: THREE.Object3D | null = object; parent; parent = parent.parent) if (!parent.visible) return false;
    return true;
  };
  const humanBounds = (person: Performer) => {
    person.fig.root.updateMatrixWorld(true);
    const mesh = person.fig.mesh, positions = mesh.geometry.getAttribute('position');
    mesh.skeleton.update();
    const bounds = new THREE.Box3(), vertex = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) bounds.expandByPoint(mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld));
    return bounds;
  };
  const meshBoxClearance = (root: THREE.Object3D, box: THREE.Box3) => {
    let clearance = Infinity;
    const vertex = new THREE.Vector3(), nearest = new THREE.Vector3();
    root.updateMatrixWorld(true);
    root.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const position = mesh.geometry.getAttribute('position');
      if (!position) return;
      for (let i = 0; i < position.count; i++) {
        mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
        nearest.copy(vertex).clamp(box.min, box.max);
        clearance = Math.min(clearance, vertex.distanceTo(nearest));
      }
    });
    return clearance;
  };
  const torsoBoxClearance = (person: Performer, box: THREE.Box3) => {
    const mesh = person.fig.mesh, skinIndex = mesh.geometry.getAttribute('skinIndex'), skinWeight = mesh.geometry.getAttribute('skinWeight');
    const torsoBones = new Set([person.fig.b('Pelvis'), person.fig.b('Spine'), person.fig.b('Spine1'), person.fig.b('Spine2')]);
    const torsoIndices = new Set(mesh.skeleton.bones.flatMap((bone, index) => torsoBones.has(bone) ? [index] : []));
    const vertex = new THREE.Vector3(), nearest = new THREE.Vector3();
    let clearance = Infinity, samples = 0;
    person.fig.root.updateMatrixWorld(true);
    for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++) {
      const indices = [skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i)];
      const weights = [skinWeight.getX(i), skinWeight.getY(i), skinWeight.getZ(i), skinWeight.getW(i)];
      if (indices.reduce((sum, index, influence) => sum + (torsoIndices.has(index) ? weights[influence] : 0), 0) < 0.45) continue;
      mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
      nearest.copy(vertex).clamp(box.min, box.max);
      clearance = Math.min(clearance, vertex.distanceTo(nearest));
      samples++;
    }
    return { clearance, samples };
  };
  const projectBox = (object: THREE.Object3D, bounds?: THREE.Box3) => {
    object.updateWorldMatrix(true, true);
    const box = bounds?.clone() ?? new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return { outside: true, margin: Infinity, rect: null, world: null, pass: true, partial: false };
    const corners: [number, number, number][] = [
      [box.min.x, box.min.y, box.min.z], [box.min.x, box.min.y, box.max.z],
      [box.min.x, box.max.y, box.min.z], [box.min.x, box.max.y, box.max.z],
      [box.max.x, box.min.y, box.min.z], [box.max.x, box.min.y, box.max.z],
      [box.max.x, box.max.y, box.min.z], [box.max.x, box.max.y, box.max.z],
    ];
    const points = corners.map(([x, y, z]) => new THREE.Vector3(x, y, z).project(camera));
    const xs = points.map((p) => (p.x * 0.5 + 0.5) * OW), ys = points.map((p) => (0.5 - p.y * 0.5) * OH);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const behind = points.every((p) => p.z > 1);
    const outside = behind || maxX < 0 || minX > OW || maxY < 0 || minY > OH;
    const margin = Math.min(minX / OW, (OW - maxX) / OW, minY / OH, (OH - maxY) / OH);
    const partial = !outside && (minX < 0 || maxX > OW || minY < 0 || maxY > OH);
    return { outside, margin, world: { min: box.min.toArray(), max: box.max.toArray() }, rect: { x0: minX / OW, y0: minY / OH, x1: maxX / OW, y1: maxY / OH }, pass: outside || margin >= 0.04, partial };
  };
  const worlds = [{ name: 'A', building: A, people: people!.A }, { name: 'B', building: B, people: people!.B }];
  const visibleWorlds = worlds.filter((world) => effectiveVisible(world.building.group) && (world.name === 'A' || activeK > 0.01));
  const reachActive = (shot === 'S2' && activeWorldTime >= 7.6 && activeWorldTime <= 8.4) || shot === 'S3';
  const heatReach = reachActive ? visibleWorlds.map((world) => {
    const person = world.people[0], item = world.building.items[4];
    const hand = person.handAttachment('R', 0.11, 0.04).position.add(world.building.group.position);
    const trayBox = new THREE.Box3().setFromObject(item.group);
    const closest = hand.clone().clamp(trayBox.min, trayBox.max);
    const handGap = hand.distanceTo(closest);
    const plinthBox = new THREE.Box3(new THREE.Vector3(-2.59, 0, -1.56), new THREE.Vector3(-1.61, 0.9, -0.36))
      .applyMatrix4(world.building.modules[0].matrixWorld);
    const torso = torsoBoxClearance(person, plinthBox);
    return {
      world: world.name,
      handToTrayGap: handGap,
      torsoToPlinthClearance: torso.clearance,
      torsoSamples: torso.samples,
      pass: handGap >= 0.025 && handGap <= 0.08 && torso.samples > 0 && torso.clearance >= 0.05,
    };
  }) : [];
  const subjects: { name: string; kind: 'human' | 'prop'; object: THREE.Object3D; bounds?: THREE.Box3 }[] = [];
  const tags: { name: string; object: THREE.Mesh }[] = [];
  for (const world of visibleWorlds) {
    world.people.forEach((person, index) => {
      if (effectiveVisible(person.fig.root)) subjects.push({ name: `${world.name}.${index === 0 ? 'Maya' : 'Dev'}`, kind: 'human', object: person.fig.root, bounds: humanBounds(person) });
    });
    if (shopShot) {
      const heat = world.building.items[4]?.group;
      const cook = world.building.items[1]?.group;
      if (heat && effectiveVisible(heat)) subjects.push({ name: `${world.name}.HEAT`, kind: 'prop', object: heat });
      if (cook && effectiveVisible(cook)) subjects.push({ name: `${world.name}.COOK`, kind: 'prop', object: cook });
      const heatTag = world.building.tags.heat;
      if (heatTag && effectiveVisible(heatTag) && (world.name === 'A' || activeK >= 0.98)) {
        tags.push({ name: `${world.name}.heat-tag`, object: heatTag });
        subjects.push({ name: `${world.name}.heat-tag`, kind: 'prop', object: heatTag });
      }
    }
    if (freezerShot && world.building.freezer && effectiveVisible(world.building.freezer)) {
      subjects.push({ name: `${world.name}.freezer`, kind: 'prop', object: world.building.freezer });
    }
    if (shot === 'S4' && effectiveVisible(world.building.modules[0])) {
      subjects.push({ name: `${world.name}.shop-room`, kind: 'prop', object: world.building.modules[0] });
    }
    if (shot === 'S8' && activeWorldTime >= 32) {
      const bag = world.building.items[1]?.group;
      if (bag && effectiveVisible(bag)) subjects.push({ name: `${world.name}.ending-COOK`, kind: 'prop', object: bag });
    }
  }
  const boxes = subjects.map((subject) => ({ name: subject.name, kind: subject.kind, ...projectBox(subject.object, subject.bounds) }));
  for (const person of worlds.flatMap((world) => world.people)) {
    person.fig.mesh.skeleton.update();
    person.fig.mesh.computeBoundingBox();
    person.fig.mesh.computeBoundingSphere();
  }
  const humans = boxes.filter((box) => box.kind === 'human');
  const actorState = worlds.map((world) => {
    const actor = world.people[1];
    return {
      name: `${world.name}.Dev`,
      floor: actor.script.floorAt(activeWorldTime),
      root: actor.fig.root.position.toArray(),
      rootBone: actor.fig.rootBone.getWorldPosition(new THREE.Vector3()).toArray(),
      timelinePlace: actor.script.tl.place,
    };
  });
  const tagThreshold = activeFilmTime >= 6.3 && activeFilmTime <= 8.8 ? 0.04 :
    ((shot === 'S3' && activeFilmTime >= 10.0) || shot === 'S4' || shot === 'S7') ? 0.03 : 0;
  const visibleMeshes: THREE.Object3D[] = [];
  scene.traverse((object) => { if ((object as THREE.Mesh).isMesh && effectiveVisible(object)) visibleMeshes.push(object); });
  const raycaster = new THREE.Raycaster();
  const tagChecks = tags.map(({ name, object }) => {
    const box = projectBox(object);
    if (box.outside) return { name, outside: true, rayFirst: true, digitHeight: null, pass: true };
    const center = object.getWorldPosition(new THREE.Vector3()), direction = center.clone().sub(camera.position);
    const digit = (object.geometry as THREE.BoxGeometry).parameters.height * 0.66;
    const top = object.localToWorld(new THREE.Vector3(0, digit / 2, 0)).project(camera);
    const bottom = object.localToWorld(new THREE.Vector3(0, -digit / 2, 0)).project(camera);
    const digitHeight = Math.abs(top.y - bottom.y) / 2;
    raycaster.set(camera.position, direction.normalize());
    const first = raycaster.intersectObjects(visibleMeshes, false)[0]?.object;
    const rayFirst = first === object;
    const firstPath = first ? [first, first.parent, first.parent?.parent].filter((part): part is THREE.Object3D => !!part).map((part) => part.name || part.type).join('/') : null;
    return { name, outside: false, rayFirst, firstPath, digitHeight, threshold: tagThreshold, pass: rayFirst && digitHeight >= tagThreshold };
  });
  const humanVisibility = subjects.filter((subject) => subject.kind === 'human').map((subject) => {
    const person = worlds.flatMap((world) => world.people).find((entry) => entry.fig.root === subject.object)!;
    const rayTo = (target: THREE.Vector3) => {
      const direction = target.clone().sub(camera.position);
      raycaster.far = direction.length() + 0.03;
      raycaster.set(camera.position, direction.normalize());
      const hits = raycaster.intersectObjects(visibleMeshes, false);
      const first = hits[0]?.object;
      let parent: THREE.Object3D | null | undefined = first;
      while (parent && parent !== subject.object) parent = parent.parent;
      const visible = parent === subject.object;
      const firstPath = first ? [first, first.parent, first.parent?.parent].filter((part): part is THREE.Object3D => !!part).map((part) => part.name || part.type).join('/') : null;
      const actorHit = hits.find(({ object }) => {
        let node: THREE.Object3D | null = object;
        while (node && node !== subject.object) node = node.parent;
        return node === subject.object;
      });
      return {
        visible,
        firstPath,
        target: target.toArray(),
        projected: target.clone().project(camera).toArray(),
        actorDistance: actorHit?.distance ?? null,
      };
    };
    const cameraRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
    const cameraUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
    const rayRegion = (center: THREE.Vector3) => {
      const samples = [
        ['center', center.clone()],
        ['left', center.clone().addScaledVector(cameraRight, -0.12)],
        ['right', center.clone().addScaledVector(cameraRight, 0.12)],
        ['up', center.clone().addScaledVector(cameraUp, 0.08)],
        ['down', center.clone().addScaledVector(cameraUp, -0.08)],
      ] as const;
      const checks = samples.map(([name, point]) => ({ name, ...rayTo(point) }));
      const clearSamples = checks.filter((sample) => sample.visible).map((sample) => sample.name);
      return {
        visible: clearSamples.length > 0,
        clearSamples,
        firstPath: checks.find((sample) => sample.visible)?.firstPath ?? checks[0].firstPath,
        center: { target: checks[0].target, projected: checks[0].projected, actorDistance: checks[0].actorDistance },
      };
    };
    const rays = {
      head: rayRegion(person.fig.b('Head').getWorldPosition(new THREE.Vector3())),
      chest: rayRegion(person.fig.b('Spine2').getWorldPosition(new THREE.Vector3())),
    };
    const clearPoints = Object.entries(rays).filter(([, ray]) => ray.visible).map(([point]) => point);
    return {
      name: subject.name,
      visible: clearPoints.length > 0,
      clearPoints,
      rays,
      firstPath: rays.head.firstPath ?? rays.chest.firstPath,
      meshVisible: visibleMeshes.includes(person.fig.mesh),
      meshPosition: person.fig.mesh.getWorldPosition(new THREE.Vector3()).toArray(),
    };
  });
  let pierCoverage: number | null = null;
  if ((shot === 'S2' && activeFilmTime >= 5) || (shot === 'S3' && activeFilmTime <= 9.5)) {
    const piers = visibleWorlds.flatMap((world) => world.building.piers.filter(effectiveVisible));
    const pierSet = new Set(piers), columns = 32, rows = 18;
    let covered = 0;
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      const ndc = new THREE.Vector2(((x + 0.5) / columns) * 2 - 1, 1 - ((y + 0.5) / rows) * 2);
      raycaster.setFromCamera(ndc, camera);
      const first = raycaster.intersectObjects(visibleMeshes, false)[0]?.object;
      if (first && pierSet.has(first)) covered++;
    }
    pierCoverage = covered / (columns * rows);
  }
  const overlayHeight = shot === 'S8' && activeFilmTime >= 35 ? LAND ? 300 / OH : 480 / OH : 0;
  const overlayPass = boxes.every((box) => box.outside || !box.rect || box.rect.y0 >= overlayHeight);
  const endingVisible = shot !== 'S8' || activeWorldTime < 32 || humanVisibility.filter((human) => human.name.endsWith('.Dev')).every((human) => human.visible);
  const bagGaps = shot === 'S8' && activeWorldTime >= 32 ? visibleWorlds.map((world) => {
    const person = world.people[1], hold = person.script.holds.find((entry) => entry.item === 1 && activeWorldTime >= entry.t0 && activeWorldTime < entry.t1);
    if (!hold) return { world: world.name, gap: null, expected: null, actual: world.building.items[1].group.position.toArray(), attached: false };
    const expected = new THREE.Vector3(); person.held(1, hold.side, expected, hold.grip);
    const actual = world.building.items[1].group.position;
    return { world: world.name, gap: expected.distanceTo(actual), expected: expected.toArray(), actual: actual.toArray(), attached: expected.distanceTo(actual) <= 0.01 };
  }) : [];
  const productAudit = visibleWorlds.flatMap((world) => world.building.items.flatMap((item, index) => {
    if (!effectiveVisible(item.group)) return [];
    let holder: Performer | undefined, activeHold: Performer['script']['holds'][number] | undefined, supportFloor = 0, lastT = -Infinity, lastRest: { x: number; y: number; z: number; floor: number } | null = null;
    for (const person of world.people) for (const hold of person.script.holds) {
      if (hold.item !== index) continue;
      if (activeWorldTime >= hold.t0 && activeWorldTime < hold.t1) { holder = person; activeHold = hold; }
      else if (activeWorldTime >= hold.t1 && hold.t1 > lastT) { lastT = hold.t1; lastRest = hold.rest; supportFloor = hold.rest?.floor ?? 0; }
    }
    const expected = holder
      ? new THREE.Vector3().copy(item.group.position)
      : lastRest
        ? new THREE.Vector3(lastRest.x, lastRest.y + FLOORS[lastRest.floor], lastRest.z).add(world.building.modules[lastRest.floor].position)
        : item.home.clone().add(world.building.modules[0].position);
    if (holder && activeHold) holder.held(index, activeHold.side, expected, activeHold.grip);
    const gap = expected.distanceTo(item.group.position);
    const support = holder ? 'hand' : lastRest ? 'rest' : 'home';
    return [{ world: world.name, index, support, floor: holder ? holder.script.floorAt(activeWorldTime) : supportFloor, gap, pass: gap <= 0.01 }];
  }));
  const freezerIntersections = shot === 'S8' && activeWorldTime >= 32 ? visibleWorlds.map((world) => {
    const actorBox = humanBounds(world.people[1]);
    const bagBox = new THREE.Box3().setFromObject(world.building.items[1].group);
    const freezerBox = world.building.freezer ? new THREE.Box3().setFromObject(world.building.freezer) : new THREE.Box3();
    const wallBoxes = world.building.walls.filter(effectiveVisible).map((wall) => ({ name: wall.name, box: new THREE.Box3().setFromObject(wall), divider: wall.userData.divider === true }));
    const freezerClearance = meshBoxClearance(world.people[1].fig.root, freezerBox);
    const wallClearance = wallBoxes.map(({ name, box, divider }) => ({ name, divider, clearance: meshBoxClearance(world.people[1].fig.root, box) }));
    const wallIntersections = wallClearance.filter(({ clearance }) => clearance < 0.05).map(({ name }) => name);
    const dividerIntersections = wallClearance.filter(({ divider, clearance }) => divider && clearance < 0.05).map(({ name }) => name);
    const plinthBoxes = [
      new THREE.Box3(new THREE.Vector3(-2.59, 0, -1.56), new THREE.Vector3(-1.61, 0.9, -0.36)),
      new THREE.Box3(new THREE.Vector3(-1.11, 0, -1.54), new THREE.Vector3(-0.53, 0.8, -0.38)),
    ].map((box) => box.applyMatrix4(world.building.modules[0].matrixWorld));
    const plinthClearance = Math.min(...plinthBoxes.map((box) => meshBoxClearance(world.people[1].fig.root, box)));
    const furnitureBox = new THREE.Box3(
      new THREE.Vector3(-1.4, FLOORS[2], -1.85),
      new THREE.Vector3(0.8, FLOORS[2] + 2.25, -0.25),
    ).applyMatrix4(world.building.modules[2].matrixWorld);
    const furnitureClearance = meshBoxClearance(world.people[1].fig.root, furnitureBox);
    const bagFurnitureClearance = meshBoxClearance(world.building.items[1].group, furnitureBox);
    const bagFreezerClearance = meshBoxClearance(world.building.items[1].group, freezerBox);
    return {
      world: world.name,
      actorFreezer: freezerClearance < 0.05,
      actorFreezerAabb: actorBox.intersectsBox(freezerBox),
      freezerClearance,
      plinthClearance,
      wallClearance: Math.min(...wallClearance.map(({ clearance }) => clearance), Infinity),
      actorPlinth: plinthClearance < 0.05,
      actorPlinthAabb: plinthBoxes.some((box) => actorBox.intersectsBox(box)),
      wallIntersections,
      dividerIntersections,
      actorFurniture: furnitureClearance < 0.05,
      actorFurnitureAabb: actorBox.intersectsBox(furnitureBox),
      bagFreezer: bagFreezerClearance < 0.05,
      bagFreezerClearance,
      bagFurniture: bagFurnitureClearance < 0.05,
      bagFurnitureClearance,
      bagFurnitureAabb: bagBox.intersectsBox(furnitureBox),
    };
  }) : [];
  const pass = boxes.every((box) => box.pass) && tagChecks.every((tag) => tag.pass) &&
    humans.every((human) => !human.partial) && (pierCoverage === null || pierCoverage <= 0.15) && overlayPass &&
    heatReach.every((check) => check.pass) &&
    bagGaps.every((gap) => gap.attached) && productAudit.every((item) => item.pass) &&
    freezerIntersections.every((check) => !check.actorFreezer && !check.actorPlinth && !check.actorFurniture && !check.bagFreezer && !check.bagFurniture && check.wallIntersections.length === 0 && check.dividerIntersections.length === 0) && endingVisible;
  return {
    time: +activeFilmTime.toFixed(2), shot, worldTime: +activeWorldTime.toFixed(2), boxes,
    tags: tagChecks, humanPartial: humans.filter((human) => human.partial).map((human) => human.name),
    humanVisibility, actorState, pierCoverage, heatReach, overlayPass, bagGaps, productAudit, freezerIntersections, pass,
  };
}
let motionMeshes: { id: string; path: string; object: THREE.Mesh }[] | null = null;
function motionCatalog() {
  if (!motionMeshes) {
    motionMeshes = [];
    scene.traverse((object) => {
      if (!(object as THREE.Mesh).isMesh) return;
      const mesh = object as THREE.Mesh;
      const path: string[] = [];
      for (let node: THREE.Object3D | null = mesh; node && node !== scene; node = node.parent) {
        const index = node.parent?.children.indexOf(node) ?? 0;
        path.push(`${node.name || node.type}[${index}]`);
      }
      motionMeshes!.push({ id: mesh.uuid, path: path.reverse().join('/'), object: mesh });
    });
  }
  return motionMeshes;
}
function motionAuditCatalog() { return motionCatalog().map(({ id, path }) => ({ id, path })); }
function motionAudit() {
  const effectiveVisible = (object: THREE.Object3D) => {
    for (let parent: THREE.Object3D | null = object; parent; parent = parent.parent) if (!parent.visible) return false;
    return true;
  };
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const cameraEuler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
  const actors = [{ name: 'A', people: people!.A }, { name: 'B', people: people!.B }].flatMap(({ name, people: cast }) =>
    cast.map((person, index) => {
      const root = person.fig.rootBone, position = root.getWorldPosition(new THREE.Vector3());
      const pose = newPose(); person.script.tl.evaluate(activeWorldTime, pose);
      const yaw = THREE.MathUtils.radToDeg(pose.yaw);
      const hand = (side: 'L' | 'R') => person.handAttachment(side).position.add(person.building.group.position).toArray();
      return { name: `${name}.${index === 0 ? 'Maya' : 'Dev'}`, visible: effectiveVisible(person.fig.root), floor: person.script.floorAt(activeWorldTime), root: position.toArray(), yaw, hands: { L: hand('L'), R: hand('R') }, residualBySide: { ...person.residualBySide } };
    }));
  const trackedObjects: { name: string; path: string; visible: boolean; position: number[]; rotation: number[] }[] = [];
  scene.traverse((object) => {
    if (!object.name.startsWith('item-') && !['chest-freezer', 'freezer-lid', 'freezer-peas-pack', 'home-heat-tray', 'stir-spoon'].includes(object.name)) return;
    const path: string[] = [];
    for (let node: THREE.Object3D | null = object; node && node !== scene; node = node.parent) {
      const index = node.parent?.children.indexOf(node) ?? 0;
      path.push(`${node.name || node.type}[${index}]`);
    }
    const position = object.getWorldPosition(new THREE.Vector3());
    const rotation = new THREE.Euler().setFromQuaternion(object.getWorldQuaternion(new THREE.Quaternion()), 'YXZ');
    trackedObjects.push({ name: object.name, path: path.reverse().join('/'), visible: effectiveVisible(object), position: position.toArray(), rotation: [THREE.MathUtils.radToDeg(rotation.x), THREE.MathUtils.radToDeg(rotation.y), THREE.MathUtils.radToDeg(rotation.z)] });
  });
  return {
    shot: shots[activeShotIndex]?.name ?? 'test',
    filmTime: activeFilmTime,
    worldTime: activeWorldTime,
    camera: { position: camera.position.toArray(), rotation: [THREE.MathUtils.radToDeg(cameraEuler.x), THREE.MathUtils.radToDeg(cameraEuler.y), THREE.MathUtils.radToDeg(cameraEuler.z)], quaternion: camera.quaternion.toArray() },
    actors,
    trackedObjects,
    visibleMeshes: motionCatalog().filter(({ object }) => effectiveVisible(object)).map(({ id }) => id),
  };
}
function testDraw(focus: string, W: number): Draw {
  const twin = focus === 'typing' || focus === 'shopB' || focus === 'dev';
  const xShift = twin ? TWIN : 0;
  const only = twin ? 'B' : 'A';
  const configs: Record<string, [number, number, number, number, number, number, number]> = {
    typing: [-1.05, FLOORS[1] + 0.88, -1.28, 35, 4, 2.4, 16],
    stir: [-2.55, FLOORS[1] + 1.0, -1.6, 0, 14, 1.4, 30],
    freezer: [-1.6, FLOORS[2] + 0.9, -2.4, 12, 16, 1.9, 30],
    shopA: [-1.45, 1.0, -1.3, 25, 5, 3.0, 16],
    shopB: [-1.2, 1.0, -1.3, 25, 5, 3.0, 16],
    dev: [-1.1, 1.0, -1.0, 25, 5, 3.2, 16],
  };
  const [x, y, z, az, el, h, fov] = configs[focus] ?? configs.typing;
  return { cam: C(x + xShift, y, z, az, el, h, fov), sh: [x + xShift, y, h * 2], k: twin ? 1 : 0, price: twin ? 1 : 0, only };
}
function testFrame(t: number) {
  testWorldTime = t;
  render(testDraw(FOCUS, t), t);
  return { focus: FOCUS, W: +t.toFixed(3) };
}
function testDiagnostics() {
  const t = testWorldTime;
  const twin = FOCUS === 'typing' || FOCUS === 'shopB' || FOCUS === 'dev';
  const index = FOCUS === 'freezer' ? 1 : FOCUS === 'dev' ? 1 : 0;
  const bld = twin ? B : A;
  const p = (twin ? people!.B : people!.A)[index];
  const fig = p.fig;
  const tipPos = (side: 'L' | 'R') => fig.worldPos(`${side}_Finger22`, new THREE.Vector3());
  const tips = (side: 'L' | 'R') => tipPos(side).toArray();
  const feet = (side: 'L' | 'R') => fig.worldPos(`${side}_Foot`, new THREE.Vector3()).toArray();
  const forearmAngle = (side: 'L' | 'R') => {
    const elbow = fig.worldPos(`${side}_Forearm`, new THREE.Vector3()), hand = fig.worldPos(`${side}_Hand`, new THREE.Vector3());
    return THREE.MathUtils.radToDeg(Math.atan2(Math.abs(hand.y - elbow.y), Math.hypot(hand.x - elbow.x, hand.z - elbow.z)));
  };
  const keyboardY = FLOORS[1] + 0.755;
  const rectDistance = (side: 'L' | 'R') => {
    const q = tipPos(side), shift = twin ? TWIN : 0, dx = Math.max(-1.08 + shift - q.x, 0, q.x - (-0.82 + shift)), dz = Math.max(-1.5 - q.z, 0, q.z - -1.14);
    return Math.hypot(dx, q.y - keyboardY, dz);
  };
  const hand = (side: 'L' | 'R') => {
    const wrist = fig.worldPos(`${side}_Hand`, new THREE.Vector3());
    const elbow = fig.worldPos(`${side}_Forearm`, new THREE.Vector3());
    const shoulder = fig.worldPos(`${side}_UpperArm`, new THREE.Vector3());
    const finger = new THREE.Vector3(), palm = new THREE.Vector3();
    fig.handAxes(side, finger, palm);
    return { wrist: wrist.toArray(), elbow: elbow.toArray(), shoulder: shoulder.toArray(), finger: finger.toArray(), palm: palm.toArray() };
  };
  const plinthBoxes = [
    { min: [-2.59 + (twin ? TWIN : 0), 0, -1.56], max: [-1.61 + (twin ? TWIN : 0), 0.9, -0.36] },
    { min: [-1.11 + (twin ? TWIN : 0), 0, -1.54], max: [-0.53 + (twin ? TWIN : 0), 0.8, -0.38] },
  ];
  const lowerBodyIntersections: { side: string; plinth: number; segment: number }[] = [];
  if (FOCUS === 'shopA' || FOCUS === 'shopB' || FOCUS === 'dev') {
    for (const side of ['L', 'R'] as const) {
      const joints = ['Pelvis', `${side}_Thigh`, `${side}_Calf`, `${side}_Foot`].map((name) => fig.worldPos(name, new THREE.Vector3()));
      for (let segment = 0; segment < joints.length - 1; segment++) for (let i = 0; i < plinthBoxes.length; i++) {
        const a = joints[segment], b = joints[segment + 1], box = plinthBoxes[i], radius = 0.055;
        const overlaps = Math.min(a.x, b.x) - radius < box.max[0] && Math.max(a.x, b.x) + radius > box.min[0] &&
          Math.min(a.y, b.y) - radius < box.max[1] && Math.max(a.y, b.y) + radius > box.min[1] &&
          Math.min(a.z, b.z) - radius < box.max[2] && Math.max(a.z, b.z) + radius > box.min[2];
        if (overlaps) lowerBodyIntersections.push({ side, plinth: i, segment });
      }
    }
  }
  const heldItems = p.script.holds.filter((h) => t >= h.t0 && t < h.t1).map((h) => {
    const expected = new THREE.Vector3();
    p.held(h.item, h.side, expected, h.grip);
    const actual = bld.items[h.item].group.position;
    return { item: h.item, side: h.side, gap: expected.distanceTo(actual), position: actual.toArray() };
  });
  const contact = bld.contactMetrics(), bowl = contact.spoonBowl;
  const radial = bowl ? Math.hypot(bowl[0] - POT.x, bowl[2] - POT.z) : null;
  const potCheck = bowl && radial !== null ? { insideRadius: radial + 0.05 <= 0.12, radial, clearance: 0.12 - radial - 0.05, rimY: FLOORS[1] + POT.y + 0.14, foodY: FLOORS[1] + POT.y + 0.11, bowlY: bowl[1] } : null;
  const stockGap = bld.items.length > 1 ? Math.abs(bld.items[0].home.x - bld.items[1].home.x) - (bld.items[0].size.x + bld.items[1].size.x) / 2 : null;
  let doorPalmGap: number | null = null;
  if (FOCUS === 'freezer') {
    const angle = THREE.MathUtils.degToRad(door(t)), d = FREEZER.depth * 0.7;
    const surface = new THREE.Vector3(FREEZER.x0 + 0.04, FLOORS[2] + FREEZER.y0 + FREEZER.h + Math.sin(angle) * d + 0.035 * Math.cos(angle), FREEZER.zBack + Math.cos(angle) * d - 0.035 * Math.sin(angle));
    const palmPoint = fig.worldPos('R_Hand', new THREE.Vector3()), finger = new THREE.Vector3(), normal = new THREE.Vector3();
    fig.handAxes('R', finger, normal); palmPoint.addScaledVector(finger, 0.085).addScaledVector(normal, 0.025);
    doorPalmGap = palmPoint.distanceTo(surface);
  }
  return { residualBySide: p.residualBySide, fingertips: { L: tips('L'), R: tips('R') }, hands: { L: hand('L'), R: hand('R') }, heldItems, keyboardY, tipDistance: { L: rectDistance('L'), R: rectDistance('R') }, forearmAngle: { L: forearmAngle('L'), R: forearmAngle('R') }, feet: { L: feet('L'), R: feet('R') }, contact, potCheck, doorPalmGap, stockGap, lowerBodyIntersections };
}
// Dev-only: any world time from any camera. pose({ W, k, price, cam: [x, y, z, az, el, h, fov] })
function pose(o: { W: number; k?: number; price?: number; cam: number[]; clock?: [number, number] }) { const c = o.cam; render({ cam: C(c[0], c[1], c[2], c[3], c[4], c[5], c[6] ?? 16), sh: [LAND ? 1.3 : -1, c[1] + 0.5, 7], k: o.k ?? 0, price: o.price ?? 0, clock: o.clock }, o.W); return { W: o.W }; }
(window as any).__film = { ready, frame, frameMotion, pose, testDiagnostics, framingAudit, motionAudit, motionAuditCatalog, fps: FPS, get duration() { return total; }, get shots() { return shots.map((s, i) => ({ name: s.name, t0: +starts[i].toFixed(3), dur: +s.dur.toFixed(3), w0: +s.w0.toFixed(3), rate: s.rate ?? 1 })); }, data: (q = 0.93) => out.toDataURL('image/jpeg', q), png: () => out.toDataURL('image/png') };
ready.then(() => frame(num('t', 0)));
