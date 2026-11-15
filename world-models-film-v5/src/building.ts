import * as THREE from 'three';

// One tower of the Sapien section world, v3: a shop at street level and two flats above it, front removed.
// Metres. X right, Y up, Z toward the camera. Rooms span x -3..0.85, z -3..0. Authored in code; nothing here is a third-party asset.
// The tower is made of MODULES (one per storey, plus roof and base) so that a storey can slide out of itself.
export const ROOM = { x0: -3, x1: 0.85, depth: 3, clear: 3.0, slab: 0.3, side: 0.3 };
export const STOREY = ROOM.clear + ROOM.slab;
export const FLOORS = [0, STOREY, STOREY * 2];
export const DOOR = { halfW: 0.52, height: 2.2 };
export const OCHRE = 0xc8962e, ULTRA = 0x2b45d6, CLAY = 0xa65342;
export type Look = 'a' | 'b' | 'c'; // a: warm ivory outside. b: ink outside. c: monochrome plaster.
const TEXEL = 1.6;

function plasterBump(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const layers = [4, 8, 16, 32, 64, 128].map((cells) => ({ cells, grid: Array.from({ length: cells * cells }, rand) }));
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0, amp = 0.5, total = 0;
      for (const { cells, grid } of layers) {
        const fx = (x / size) * cells, fy = (y / size) * cells;
        const x0 = Math.floor(fx), y0 = Math.floor(fy);
        const tx = smooth(fx - x0), ty = smooth(fy - y0);
        const g = (i: number, j: number) => grid[(((j % cells) + cells) % cells) * cells + (((i % cells) + cells) % cells)];
        v += amp * ((g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx) * (1 - ty) + (g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx) * ty);
        total += amp;
        amp *= 0.62;
      }
      const grain = (rand() - 0.5) * 0.1;
      const c = Math.max(0, Math.min(255, Math.round((v / total + grain) * 255)));
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = c;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}



// Wood: grain along u. With planks, 8 boards per tile with their own tone and a dark joint.
function woodTex(planks: boolean): THREE.CanvasTexture {
  const size = 512, c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!; let seed = planks ? 11 : 23; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const rows = planks ? 8 : 1, rh = size / rows;
  for (let r = 0; r < rows; r++) {
    const l = 62 + (rnd() - 0.5) * (planks ? 9 : 0);
    g.fillStyle = `hsl(31, 38%, ${l}%)`; g.fillRect(0, r * rh, size, rh);
    for (let i = 0; i < (planks ? 26 : 150); i++) { g.strokeStyle = `hsla(${26 + rnd() * 8}, 40%, ${l - 10 + rnd() * 16}%, ${0.1 + rnd() * 0.2})`; g.lineWidth = 0.6 + rnd() * 1.6; const y = r * rh + rnd() * rh, w = rnd() * 6 - 3; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(size * 0.3, y + w, size * 0.7, y - w, size, y); g.stroke(); }
    if (planks) { g.fillStyle = 'rgba(60,40,24,0.55)'; g.fillRect(0, r * rh, size, 2); const x = rnd() * size; g.fillRect(x, r * rh, 2, rh); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function weaveBump(): THREE.CanvasTexture {
  const size = 256, c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!;
  for (let y = 0; y < size; y += 4) for (let x = 0; x < size; x += 4) { const v = ((x + y) / 4) % 2 ? 150 : 95; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); return t;
}
function labelTex(text: string, bg: string, fg: string, w = 512, h = 330, size = 196): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `600 ${size}px Onest, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h * 0.54);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function decisionLabel(kind: 'usual' | 'new'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 720;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = kind === 'usual' ? '#b48a5a' : '#f6f2e8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1d1d1b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (kind === 'usual') {
    ctx.font = '700 184px Arial, sans-serif'; ctx.fillText('COOK', 256, 145, 460);
    ctx.font = '600 116px Arial, sans-serif'; ctx.fillText('25 min', 256, 330);
    ctx.lineWidth = 12; ctx.strokeStyle = '#1d1d1b';
    ctx.beginPath(); ctx.moveTo(157, 505); ctx.lineTo(355, 505); ctx.lineTo(330, 590); ctx.lineTo(182, 590); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(168, 518); ctx.quadraticCurveTo(112, 498, 126, 553); ctx.moveTo(344, 518); ctx.quadraticCurveTo(400, 498, 386, 553); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(226, 492); ctx.lineTo(286, 492); ctx.moveTo(256, 472); ctx.lineTo(256, 492); ctx.stroke();
  } else {
    ctx.font = '700 150px Arial, sans-serif'; ctx.fillText('HEAT', 256, 112, 450);
    ctx.font = '600 96px Arial, sans-serif'; ctx.fillText('3 min', 256, 270, 420);
    ctx.font = '700 48px Arial, sans-serif'; ctx.fillText('FROZEN', 256, 374, 400);
    ctx.lineWidth = 9; ctx.strokeStyle = '#1d1d1b'; ctx.strokeRect(128, 432, 256, 130);
    ctx.beginPath(); ctx.moveTo(154, 458); ctx.lineTo(325, 458); ctx.lineTo(325, 536); ctx.lineTo(154, 536); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(352, 476, 6, 0, Math.PI * 2); ctx.arc(352, 509, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.moveTo(256 + Math.cos(a) * 18, 640 + Math.sin(a) * 18); ctx.lineTo(256 - Math.cos(a) * 18, 640 - Math.sin(a) * 18); }
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; return texture;
}
function bowlTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = '#c4572f'; ctx.beginPath(); ctx.arc(256, 256, 215, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f1d6b8'; ctx.lineWidth = 26; ctx.beginPath(); ctx.arc(256, 256, 170, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f1d6b8'; ctx.beginPath(); ctx.arc(256, 256, 12, 0, Math.PI * 2); ctx.fill();
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; return texture;
}

export type Item = { group: THREE.Group; size: THREE.Vector3; home: THREE.Vector3; homeYaw: number; kind: 'usual' | 'new' };
export const FROZEN_PACK = { width: 0.28, height: 0.28, depth: 0.12 };
export type Building = {
  group: THREE.Group;
  modules: THREE.Group[]; // 0-2 storeys, 3 roof, 4 base. Move a module and everything in that storey moves with it.
  planes: THREE.Plane[]; // twin only: one clipping plane per module (kept side is the plane's normal side)
  items: Item[]; // 0-1 usual bags, 2-4 new packs
  tags: { cook: THREE.Mesh | null; heat: THREE.Mesh | null };
  freezer: THREE.Group | null;
  piers: THREE.Object3D[];
  walls: THREE.Object3D[];
  setPrice: (k: number) => void; // 0 = regular face, 1 = lower face; the paper tag turns about its post
  setFreezer: (open: number) => void;
  setClock: (hour: number, minute: number) => void;
  cook: (k: number, t: number) => void; // Maya's hob: spoon and steam, k = 0..1
  tray: (k: number, t: number) => void; // Maya's table: the opened ready-to-heat tray, steaming
  pulseCall: (k: number, t: number) => void;
  setSpoon: (pose: { position: THREE.Vector3; finger: THREE.Vector3; palm: THREE.Vector3 } | null) => void;
  setFreezerPack: (pose: { position: THREE.Vector3; yaw: number } | null) => void;
  contactMetrics: () => { spoonBowl: [number, number, number] | null; packPenetration: number; packPosition: number[] | null; packBounds: { min: number[]; max: number[] } | null; packOverlaps: { min: number[]; max: number[]; overlap: number[] }[]; shelfFrontZ: number; heapTopY: number; heapTopBounds: { min: number[]; max: number[] } | null };
};
export const FREEZER = { x0: -2.0, x1: -1.0, zBack: -ROOM.depth, depth: 0.62, y0: 0.08, h: 0.86 };
export const CARD_POS = new THREE.Vector3(-2.08, 0.78, -0.36);
export const TABLE_DX = -2;
export const CLOCK_POS = new THREE.Vector3(0.685, 2.0, -ROOM.depth + 0.02); // y above Maya's floor
export const POT = new THREE.Vector3(-2.7, 0.915, -1.6); // on Maya's hob, y above her floor
/** Where the stirring hand is at time t (building coordinates, nominal storey height). The spoon follows the same path. */
export const stirHand = (t: number, o: THREE.Vector3, facing = new THREE.Vector3(-1, 0, 0), left = new THREE.Vector3(0, 0, 1)) => {
  const finger = facing.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, -0.6, 0)).normalize();
  const palm = new THREE.Vector3(0, -1, 0);
  const angle = (t - 19) * Math.PI * 2;
  const bowl = new THREE.Vector3(POT.x + 0.05 * Math.cos(angle), FLOORS[1] + POT.y + 0.11, POT.z + 0.05 * Math.sin(angle));
  const wrist = bowl.addScaledVector(finger, -0.34);
  return o.copy(wrist).addScaledVector(finger, 0.085).addScaledVector(palm, 0.025).addScaledVector(left, 0);
};

type Mats = Record<string, THREE.Material>;
const cache: Record<string, Mats> = {};
let tex: { bump: THREE.Texture; planks: THREE.Texture; grain: THREE.Texture; weave: THREE.Texture; tagF: THREE.Texture; tagB: THREE.Texture } | null = null;
function materials(look: Look): Mats {
  if (cache[look]) return cache[look];
  tex ??= { bump: plasterBump(), planks: woodTex(true), grain: woodTex(false), weave: weaveBump(), tagF: labelTex('4.50', '#f6f2e8', '#1b1b1a'), tagB: labelTex('3.20', '#2540d8', '#f6f2e8') };
  const std = (color: number, roughness: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...o });
  const ink = look === 'b';
  const sculptural = look === 'c';
  const plaster = std(0xe9e4d9, 0.92, { bumpMap: tex.bump, bumpScale: 1.2 });
  const carved = std(0xf1ede4, 0.92, { bumpMap: tex.bump, bumpScale: 1.2 });
  return (cache[look] = {
    shell: sculptural ? plaster : std(ink ? 0x282725 : 0xe3dfd6, 0.96, { bumpMap: tex.bump, bumpScale: 1.4 }),
    wall: sculptural ? plaster : std(0xece7db, 0.96, { bumpMap: tex.bump, bumpScale: 1.2 }),
    smooth: sculptural ? plaster : std(0xe9e4da, 0.88, { bumpMap: tex.bump, bumpScale: 0.4 }),
    floor: sculptural ? plaster : std(0xffffff, 0.72, { map: tex.planks }),
    stone: sculptural ? plaster : std(0xd8d2c6, 0.8, { bumpMap: tex.bump, bumpScale: 0.6 }),
    plaster,
    carved,
    ground: std(0xdfd9cc, 0.92, { bumpMap: tex.bump, bumpScale: 1.2 }),
    oak: sculptural ? carved : std(0xf2e2cc, 0.66, { map: tex.grain }),
    linen: sculptural ? carved : std(0xd9cfbb, 1, { bumpMap: tex.weave, bumpScale: 0.6 }),
    rug: sculptural ? carved : std(0xb4776a, 1, { bumpMap: tex.weave, bumpScale: 0.9 }),
    rug2: sculptural ? carved : std(0xe3d8c4, 1, { bumpMap: tex.weave, bumpScale: 0.9 }),
    dark: std(sculptural ? 0x2b2b2a : 0x3a3936, 0.8), steel: std(sculptural ? 0x3b3b39 : 0xa9abab, sculptural ? 0.42 : 0.42, { metalness: 0.55 }),
    paper: std(0xf6f2e8, 0.9), kraft: std(0xc7ae86, 0.92), sand: std(0xd9cdb9, 0.9), blush: std(0xd8bfb0, 0.9),
    clay: std(CLAY, 0.85),
    hall: sculptural ? plaster : std(0xe6dccb, 0.95, { emissive: 0x6f6048, emissiveIntensity: 0.3 }),
    pane: sculptural ? carved : new THREE.MeshBasicMaterial({ color: 0xf3f4ee }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffe7b8 }),
    screen: new THREE.MeshBasicMaterial({ color: 0xdfe7f7 }),
    ochre: std(OCHRE, 0.8), ochre2: std(0xb3831f, 0.8), ultra: std(ULTRA, 0.7), band: std(0xf6f2e8, 0.8),
    tagF: std(0xffffff, 0.9, { map: tex.tagF }), tagB: std(0xffffff, 0.9, { map: tex.tagB }),
  });
}
export function plasterMaterial(look: Look, tone: 'world' | 'carved' | 'ground' = 'world') {
  const mats = materials(look);
  return tone === 'carved' ? mats.carved : tone === 'ground' ? mats.ground : mats.plaster;
}
const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false });

export function buildBuilding(opts: { look?: Look; twin?: boolean } = {}): Building {
  const base = materials(opts.look ?? 'c');
  const group = new THREE.Group();
  group.name = opts.twin ? 'world-B' : 'world-A';
  const modules = [0, 1, 2, 3, 4].map(() => { const m = new THREE.Group(); group.add(m); return m; });
  const planes = modules.map(() => new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e6));
  // The twin's materials are cloned per module so that each storey can be cut by its own plane while it slides out.
  const sets: Mats[] = modules.map((_, i) => {
    if (!opts.twin) return base;
    const o: Mats = {}, clones = new Map<THREE.Material, THREE.Material>();
    for (const k in base) {
      let m = clones.get(base[k]);
      if (!m) { m = base[k].clone(); clones.set(base[k], m); }
      m.clippingPlanes = [planes[i]]; m.clipShadows = true; o[k] = m;
    }
    return o;
  });
  let M = sets[0], cur = modules[0], seed = 3;
  const ext = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material = M.wall, parent: THREE.Object3D = cur, shadow = true) => {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    seed = (seed * 16807) % 2147483647;
    const off = (seed % 1000) / 1000;
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, (uv.getX(i) * dims[f][0]) / TEXEL + off, (uv.getY(i) * dims[f][1]) / TEXEL + off * 1.7); }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.castShadow = mesh.receiveShadow = shadow;
    parent.add(mesh);
    return mesh;
  };
  const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, mat: THREE.Material, parent: THREE.Object3D = cur) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 28), mat); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const { x0: X0, x1: X1, depth: D, clear: H, slab, side } = ROOM;
  const back = -D - 2.3, top = STOREY * 3 - slab;
  let freezerDoor: THREE.Group | null = null, freezerGroup: THREE.Group | null = null, laptopCall: THREE.MeshStandardMaterial | null = null; const hands: THREE.Mesh[] = [], shelfBoxes: THREE.Mesh[] = [], piers: THREE.Object3D[] = [], walls: THREE.Object3D[] = [];
  const spring = DOOR.height - DOOR.halfW;
  const wallShape = new THREE.Shape([new THREE.Vector2(X0, 0), new THREE.Vector2(X1, 0), new THREE.Vector2(X1, H), new THREE.Vector2(X0, H)]);
  const hole = new THREE.Path(); hole.moveTo(-DOOR.halfW, 0); hole.lineTo(DOOR.halfW, 0); hole.lineTo(DOOR.halfW, spring); hole.absarc(0, spring, DOOR.halfW, 0, Math.PI, false); hole.lineTo(-DOOR.halfW, 0);
  wallShape.holes.push(hole);
  const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: 0.3, bevelEnabled: false, curveSegments: 24 });
  { const uv = wallGeo.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TEXEL, uv.getY(i) / TEXEL); }
  const frontFrame = (y: number) => {
    const outer = new THREE.Shape([
      new THREE.Vector2(X0 - side, y - slab), new THREE.Vector2(X1 + side, y - slab),
      new THREE.Vector2(X1 + side, y + H), new THREE.Vector2(X0 - side, y + H),
    ]);
    const frameHole = new THREE.Path();
    const x0 = X0, x1 = X1, y0 = y, y1 = y + H, r = 0.5;
    frameHole.moveTo(x0 + r, y1);
    frameHole.lineTo(x1 - r, y1); frameHole.quadraticCurveTo(x1, y1, x1, y1 - r);
    frameHole.lineTo(x1, y0 + r); frameHole.quadraticCurveTo(x1, y0, x1 - r, y0);
    frameHole.lineTo(x0 + r, y0); frameHole.quadraticCurveTo(x0, y0, x0, y0 + r);
    frameHole.lineTo(x0, y1 - r); frameHole.quadraticCurveTo(x0, y1, x0 + r, y1);
    outer.holes.push(frameHole);
    const geo = new THREE.ExtrudeGeometry(outer, { depth: 0.25, bevelEnabled: false, curveSegments: 12 });
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TEXEL, uv.getY(i) / TEXEL);
    return geo;
  };

  for (const [fi, y] of FLOORS.entries()) {
    M = sets[fi]; cur = modules[fi];
    // structure: side walls, floor slab (its front edge carries the clay inlay on the twin), rear shell
    const leftPier = ext(X0 - side, X0, y - slab, y + H, back, 0, M.shell), rightPier = ext(X1, X1 + side, y - slab, y + H, back, 0, M.shell);
    leftPier.userData.framePier = rightPier.userData.framePier = true; piers.push(leftPier, rightPier);
    leftPier.name = 'left-divider-wall'; rightPier.name = 'right-divider-wall';
    leftPier.userData.divider = rightPier.userData.divider = true;
    walls.push(leftPier, rightPier);
    ext(X0, X1, y - slab, y - 0.02, back, 0.1, M.shell);
    const backShell = ext(X0, X1, y, y + H, back, back + 0.2, M.shell);
    backShell.userData.backWall = true; walls.push(backShell);
    if (opts.look === 'c') { const frame = new THREE.Mesh(frontFrame(y), M.plaster); frame.userData.framePier = true; piers.push(frame); frame.castShadow = frame.receiveShadow = true; cur.add(frame); }
    if (opts.twin && opts.look !== 'c') ext(X0 - side, X1 + side, y - 0.1, y - 0.045, 0.1, 0.115, M.clay, cur, false);
    // room lining: boards or stone underfoot, plaster walls and ceiling, the arched doorway
    ext(X0, X1, y - 0.02, y, -D, 0.1, fi ? M.floor : M.stone);
    walls.push(ext(X0, X0 + 0.02, y, y + H, -D, 0, M.wall), ext(X1 - 0.02, X1, y, y + H, -D, 0, M.wall), ext(X0, X1, y + H - 0.02, y + H, -D, 0, M.wall));
    const wall = new THREE.Mesh(wallGeo, M.wall); wall.position.set(0, y, -D - 0.3); wall.castShadow = wall.receiveShadow = true; wall.userData.backWall = true; cur.add(wall); walls.push(wall);
    ext(X0, X1, y, y + 0.09, -D, -D + 0.015, M.smooth);
    // the hall behind the doorway is lit: a warm wall, a handrail going up, a small lamp
    ext(X0, X1, y - 0.02, y, back + 0.2, -D - 0.3, fi ? M.floor : M.stone); ext(X0, X1, y, y + H, back + 0.2, back + 0.24, M.hall, cur, false);
    ext(X0, X1, y, y + 0.9, back + 0.24, back + 0.26, opts.look === 'c' ? M.plaster : M.oak, cur, false);
    cyl(0.07, 0.07, 0.1, -0.3, y + 2.25, back + 0.35, M.glow).castShadow = false;
    if (fi === 0) buildShop(y); else buildFlat(y, fi);
  }
  M = sets[3]; cur = modules[3];
  ext(X0 - side - 0.1, X1 + side + 0.1, top, top + 0.5, back, 0.12, M.shell);
  M = sets[4]; cur = modules[4];
  ext(X0 - side - 0.35, X1 + side + 0.35, -slab - 0.5, -slab, back - 0.2, 1.0, M.shell);
  walls.forEach((wall, i) => { if (!wall.name) wall.name = `wall-${i}`; });

  function pendant(x: number, y: number, z: number) { ext(x - 0.004, x + 0.004, y + 2.1, y + H, z - 0.004, z + 0.004, opts.look === 'c' ? M.carved : M.dark, cur, false); cyl(0.07, 0.2, 0.2, x, y + 1.92, z, M.linen); cyl(0.05, 0.05, 0.03, x, y + 1.9, z, M.glow).castShadow = false; }
  function stock(x0: number, x1: number, sy: number, fill: number, rs: number) {
    const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647); const kinds = opts.look === 'c' ? [M.carved] : [M.paper, M.kraft, M.sand, M.blush, M.smooth, M.kraft];
    let x = x0 + 0.05; while (x < x1 - 0.2) { const w = 0.1 + rnd() * 0.15, h = 0.12 + rnd() * 0.2, k = kinds[Math.floor(rnd() * kinds.length)]; if (rnd() < fill) { if (rnd() < 0.3) cyl(w / 2, w / 2, h, x + w / 2, sy, -D + 0.13, k); else ext(x, x + w, sy, sy + h, -D + 0.03, -D + 0.2, k); } x += w + 0.03 + rnd() * 0.08; }
  }
  function buildShop(y: number) {
    if (opts.look === 'c') {
      ext(-2.55, -1.65, y, y + 0.84, -1.52, -0.4, M.carved);
      ext(-2.59, -1.61, y + 0.84, y + 0.9, -1.56, -0.36, M.carved);
      ext(-1.09, -0.55, y, y + 0.76, -1.52, -0.4, M.carved);
      ext(-1.11, -0.53, y + 0.76, y + 0.8, -1.54, -0.38, M.carved);
      pendant(-1.45, y + 0.35, -1.2);
      return;
    }
    ext(-2.62, -1.88, y, y + 0.84, -1.52, -0.4, M.oak); ext(-2.66, -1.84, y + 0.84, y + 0.9, -1.56, -0.36, M.paper);
    ext(-1.09, -0.55, y, y + 0.76, -1.52, -0.4, M.oak); ext(-1.11, -0.53, y + 0.76, y + 0.8, -1.54, -0.38, M.oak);
    for (const [sy, a, b] of [[1.5, -2.9, -0.8], [2.05, -2.9, -0.8]]) { ext(a, b, y + sy - 0.04, y + sy, -D, -D + 0.26, M.oak); stock(a, b, y + sy, 0.85, 5 + sy * 10); }
    ext(X0 + 0.02, X0 + 0.3, y + 1.9, y + 1.94, -2.5, -0.5, M.oak);
    const fixture = M.kraft;
    cyl(0.1, 0.1, 0.24, X0 + 0.16, y + 1.94, -1.8, fixture); cyl(0.08, 0.08, 0.3, X0 + 0.16, y + 1.94, -1.45, M.sand); ext(X0 + 0.05, X0 + 0.26, y + 1.94, y + 2.12, -1.1, -0.75, M.blush);
    cyl(0.24, 0.2, 0.3, 0.45, y, -0.9, fixture); // a basket by the door
    ext(-0.9, 0.6, y, y + 0.012, -2.5, -1.9, M.rug2); // door mat
    pendant(-1.45, y + 0.35, -1.2);
  }
  function buildFlat(y: number, fi: number) {
    ext(X0, -2.44, y, y + 0.86, -2.6, -0.6, M.oak); ext(X0, -2.4, y + 0.86, y + 0.9, -2.62, -0.58, opts.look === 'c' ? M.carved : M.paper); // kitchen counter: oak, pale top
    ext(-2.92, -2.5, y + 0.9, y + 0.915, -1.86, -1.34, opts.look === 'c' ? M.carved : M.dark); // hob
    ext(-2.435, -2.425, y + 0.42, y + 0.84, -1.0, -0.72, M.rug); // a tea towel over the counter edge
    ext(X0 + 0.02, X0 + 0.32, y + 1.62, y + 1.66, -2.5, -0.7, M.oak);
    cyl(0.07, 0.07, 0.2, X0 + 0.17, y + 1.66, -2.2, opts.look === 'c' ? M.carved : M.sand); cyl(0.06, 0.06, 0.14, X0 + 0.17, y + 1.66, -1.95, opts.look === 'c' ? M.carved : M.blush); ext(X0 + 0.06, X0 + 0.24, y + 1.66, y + 1.8, -1.2, -0.9, opts.look === 'c' ? M.carved : M.kraft);
    {
      const enamel = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.34, metalness: 0.38 });
      const food = new THREE.MeshStandardMaterial({ color: 0xc9a25a, roughness: 0.9 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.14, 32, 1, true), enamel);
      body.position.set(POT.x, y + POT.y + 0.07, POT.z); body.castShadow = body.receiveShadow = true; cur.add(body);
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.11, 32), enamel);
      bottom.rotation.x = -Math.PI / 2; bottom.position.set(POT.x, y + POT.y + 0.002, POT.z); bottom.receiveShadow = true; cur.add(bottom);
      const foodSurface = new THREE.Mesh(new THREE.CircleGeometry(0.103, 32), food);
      foodSurface.rotation.x = -Math.PI / 2; foodSurface.position.set(POT.x, y + POT.y + 0.11, POT.z); foodSurface.receiveShadow = true; cur.add(foodSurface);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.007, 8, 32), enamel);
      rim.rotation.x = Math.PI / 2; rim.position.set(POT.x, y + POT.y + 0.14, POT.z); rim.castShadow = rim.receiveShadow = true; cur.add(rim);
      for (const hz of [POT.z - 0.2, POT.z + 0.2]) {
        const h = ext(-0.1, 0.1, -0.01, 0.01, -0.012, 0.012, enamel);
        h.position.set(POT.x, y + POT.y + 0.11, hz); h.rotation.y = Math.PI / 2;
      }
    }
    if (fi === 1) { // Maya: table, chair and open laptop near her kitchen; a window with a linen curtain; a clock
      const tx = TABLE_DX, leg = 0.05;
      ext(0.9 + tx, 2.1 + tx, y + 0.7, y + 0.74, -1.56, -0.84, M.oak);
      for (const [lx, lz] of [[0.95, -1.5], [2.0, -1.5], [0.95, -0.95], [2.0, -0.95]]) ext(lx + tx, lx + tx + leg, y, y + 0.7, lz, lz + leg, M.oak);
      chair(1 + tx, y, -1.63, 0.47, 1);
      ext(-1.9, 0.5, y, y + 0.012, -1.9, -0.45, M.rug); ext(-1.9, 0.5, y + 0.012, y + 0.014, -1.72, -1.6, M.rug2); ext(-1.9, 0.5, y + 0.012, y + 0.014, -0.75, -0.63, M.rug2);
      ext(0.92 + tx, 1.18 + tx, y + 0.74, y + 0.755, -1.5, -1.14, M.dark);
      const lid = ext(-0.006, 0.006, 0, 0.24, -0.18, 0.18, M.dark); lid.position.set(1.19 + tx, y + 0.755 + 0.115, -1.32); lid.rotation.z = -0.3;
      const scr = ext(-0.001, 0.001, 0.01, 0.23, -0.17, 0.17, M.screen, lid, false); scr.position.x = -0.008;
      if (opts.look === 'c') {
        laptopCall = new THREE.MeshStandardMaterial({ color: 0x1f2229, emissive: 0x3459ff, emissiveIntensity: 0, roughness: 0.38 });
        scr.material = laptopCall;
        const phone = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.16), M.dark);
        phone.position.set(-0.15, y + 0.747, -1.055); phone.castShadow = phone.receiveShadow = true; cur.add(phone);
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.13), new THREE.MeshBasicMaterial({ map: labelTex('8:00', '#dfe7f7', '#2b2b2a', 256, 512, 72) }));
        screen.rotation.x = -Math.PI / 2; screen.position.set(-0.15, y + 0.755, -1.055); cur.add(screen);
      }
      ext(-2.3, -1.0, y + 1.0, y + 2.25, -D, -D + 0.03, M.oak); ext(-2.24, -1.06, y + 1.06, y + 2.19, -D + 0.02, -D + 0.04, M.pane, cur, false); ext(-1.66, -1.64, y + 1.06, y + 2.19, -D + 0.03, -D + 0.05, M.oak);
      for (let i = 0; i < 5; i++) ext(-1.32 + i * 0.07, -1.25 + i * 0.07, y + 0.95, y + 2.32, -D + 0.05, -D + 0.08 + (i % 2) * 0.03, M.linen);
      ext(-2.4, -0.9, y + 2.32, y + 2.35, -D + 0.04, -D + 0.1, M.oak);
      const face = cyl(0.15, 0.15, 0.03, 0, 0, 0, M.paper); face.rotation.x = Math.PI / 2; face.position.set(CLOCK_POS.x, y + CLOCK_POS.y, CLOCK_POS.z);
      for (const len of [0.08, 0.12]) { const h = ext(-0.008, 0.008, 0, len, -0.004, 0.004, opts.look === 'c' ? M.carved : M.dark, cur, false); h.geometry.translate(0, len / 2, 0); h.position.set(CLOCK_POS.x, y + CLOCK_POS.y, CLOCK_POS.z + 0.02); hands.push(h); }
      pendant(-0.5, y, -1.2);
    } else { // Dev: a chest freezer on the back wall, crammed; a low table with two small chairs; coats by the door
      const F = FREEZER, { x0, x1, zBack, depth, y0: rimY, h } = F, zFront = zBack + depth;
      const freezer = new THREE.Group(); freezer.name = 'chest-freezer'; freezerGroup = freezer; cur.add(freezer);
      const y0 = y + rimY, y1 = y0 + h;
      const enamel = new THREE.MeshStandardMaterial({ color: 0xf2f3f1, roughness: 0.42, metalness: 0.12 });
      const ice = new THREE.MeshStandardMaterial({ color: 0xdfe9ee, roughness: 0.8 });
      const packKinds = [
        new THREE.MeshStandardMaterial({ color: 0xb3a184, roughness: 0.95 }),
        new THREE.MeshStandardMaterial({ color: 0xd8c5a7, roughness: 0.95 }),
        new THREE.MeshStandardMaterial({ color: 0xc7b799, roughness: 0.95 }),
        new THREE.MeshStandardMaterial({ color: 0xcbb9a0, roughness: 0.95 }),
      ];
      if (opts.twin) {
        for (const material of [enamel, ice, ...packKinds]) { material.clippingPlanes = [planes[2]]; material.clipShadows = true; }
      }
      const wall = 0.035;
      ext(x0, x1, y, y0, zBack, zFront, enamel, freezer);
      ext(x0, x0 + wall, y0, y1, zBack, zFront, enamel, freezer);
      ext(x1 - wall, x1, y0, y1, zBack, zFront, enamel, freezer);
      ext(x0, x1, y0, y1 - wall, zBack, zBack + wall, enamel, freezer);
      ext(x0, x1, y0, y1 - wall, zFront - wall, zFront, enamel, freezer);
      ext(x0, x1, y1 - wall, y1, zBack, zFront, enamel, freezer);
      ext(x0 + wall, x1 - wall, y0 + 0.015, y0 + 0.035, zBack + wall, zFront - wall, ice, freezer);
      ext(x0, x1, y1 - wall, y1, zBack, zBack + wall, enamel, freezer);
      ext(x0, x1, y1 - wall, y1, zFront - wall, zFront, enamel, freezer);
      const packSpecs: [number, number, number, number, number, number, number][] = [
        [x0 + 0.05, x0 + 0.34, 0.07, 0.285, zBack + 0.08, zBack + 0.28, 0],
        [x0 + 0.36, x0 + 0.64, 0.07, 0.285, zBack + 0.13, zBack + 0.34, 1],
        [x0 + 0.66, x1 - 0.05, 0.07, 0.285, zBack + 0.07, zBack + 0.29, 2],
        [x0 + 0.10, x0 + 0.40, 0.285, 0.50, zBack + 0.18, zBack + 0.42, 3],
        [x0 + 0.38, x0 + 0.68, 0.285, 0.50, zBack + 0.10, zBack + 0.34, 1],
        [x0 + 0.27, x0 + 0.57, 0.50, 0.715, zBack + 0.16, zBack + 0.40, 2],
        [x0 + 0.29, x0 + 0.59, 0.715, 0.94, zBack + 0.18, zBack + 0.44, 0],
        [x0 + 0.58, x0 + 0.88, 0.715, 0.94, zBack + 0.18, zBack + 0.44, 1],
      ];
      for (const [px0, px1, py0, py1, pz0, pz1, mi] of packSpecs) {
        shelfBoxes.push(ext(px0, px1, y0 + py0, y0 + py1, pz0, pz1, packKinds[mi], freezer));
      }
      const lid = new THREE.Group(); lid.name = 'freezer-lid'; lid.position.set(x0, y1, zBack); freezer.add(lid); freezerDoor = lid;
      ext(0, x1 - x0, -0.035, 0.035, 0, depth, enamel, lid);
      ext(0.06, x1 - x0 - 0.06, -0.006, 0.006, 0.04, depth - 0.04, ice, lid);
      ext(x1 - x0 - 0.12, x1 - x0 - 0.08, -0.01, 0.01, depth - 0.08, depth - 0.03, M.steel, lid);
      const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshStandardMaterial({ map: labelTex('❄', '#dfe9ee', '#737b80', 256, 256, 150), roughness: 0.9 }));
      badge.position.set((x0 + x1) / 2, y0 + 0.40, zFront + 0.003); freezer.add(badge);
      ext(-0.25, 0.65, y + 0.42, y + 0.46, -1.5, -0.9, M.oak); for (const [lx, lz] of [[-0.22, -1.47], [0.58, -1.47], [-0.22, -0.97], [0.58, -0.97]]) ext(lx, lx + 0.04, y, y + 0.42, lz, lz + 0.04, M.oak);
      chair(-0.02, y, -0.62, 0.28, 0, 0.3); chair(0.42, y, -0.62, 0.28, 0, 0.3);
      ext(-0.9, 0.7, y, y + 0.012, -1.75, -0.4, M.rug2);
      ext(-1.3, -0.7, y + 1.75, y + 1.8, -D, -D + 0.05, M.oak); ext(-1.24, -0.98, y + 0.95, y + 1.76, -D + 0.04, -D + 0.12, M.rug); ext(-0.95, -0.74, y + 1.2, y + 1.76, -D + 0.04, -D + 0.1, opts.look === 'c' ? M.carved : M.kraft); // coats on a rail
      pendant(0.2, y, -1.2);
    }
  }
  // dir 1: faces +X, dir 0: faces away from the camera
  function chair(x: number, y: number, z: number, seat: number, dir: number, w = 0.4) {
    const g = new THREE.Group(); g.position.set(x, y, z); if (dir === 0) g.rotation.y = Math.PI / 2; cur.add(g);
    const h = w / 2;
    ext(-h, h, seat - 0.035, seat, -h, h, M.oak, g);
    for (const [lx, lz] of [[-h, -h], [h - 0.035, -h], [-h, h - 0.035], [h - 0.035, h - 0.035]]) ext(lx, lx + 0.035, 0, seat - 0.035, lz, lz + 0.035, M.oak, g);
    ext(-h, -h + 0.035, seat, seat + w * 1.05, -h, h, M.oak, g);
  }

  // The two options. Items are carried between storeys, so they hang off the tower itself and are cut by the shop's plane.
  M = sets[0];
  const items: Item[] = [];
  const clipItem = (g: THREE.Group) => {
    if (!opts.twin) return;
    g.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const clip = (m: THREE.Material) => { const c = m.clone(); c.clippingPlanes = [planes[0]]; c.clipShadows = true; return c; };
      obj.material = Array.isArray(obj.material) ? obj.material.map(clip) : clip(obj.material);
    });
  };
  const addItem = (kind: 'usual' | 'new', x: number, z: number, yaw: number, yHome?: number) => {
    const g = new THREE.Group();
    g.name = `item-${items.length}-${kind}`;
    const size = opts.look === 'c'
      ? kind === 'usual' ? new THREE.Vector3(0.22, 0.3, 0.14) : new THREE.Vector3(0.3, 0.07, 0.22)
      : kind === 'usual' ? new THREE.Vector3(0.2, 0.3, 0.11) : new THREE.Vector3(0.3, 0.22, 0.09);
    if (opts.look === 'c' && kind === 'usual') {
      const paper = new THREE.MeshStandardMaterial({ color: 0xb48a5a, roughness: 0.92 });
      const wall = 0.009;
      const panels = [
        [size.x, size.y, wall, 0, size.y / 2, size.z / 2 - wall / 2],
        [size.x, size.y, wall, 0, size.y / 2, -size.z / 2 + wall / 2],
        [wall, size.y, size.z - wall * 2, -size.x / 2 + wall / 2, size.y / 2, 0],
        [wall, size.y, size.z - wall * 2, size.x / 2 - wall / 2, size.y / 2, 0],
        [size.x - wall * 2, wall, size.z - wall * 2, 0, wall / 2, 0],
      ] as const;
      for (const [w, h, d, px, py, pz] of panels) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paper);
        mesh.position.set(px, py, pz); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
      }
      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.28), new THREE.MeshStandardMaterial({ map: decisionLabel('usual'), roughness: 0.92 }));
      label.position.set(0, 0.15, size.z / 2 + 0.002); g.add(label);
      const leekGreen = new THREE.MeshStandardMaterial({ color: 0x6f8f3a, roughness: 0.9 });
      const leekPale = new THREE.MeshStandardMaterial({ color: 0xe6e2c8, roughness: 0.9 });
      for (const lx of [-0.055, 0.035]) {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.04, 10), leekPale);
        base.position.set(lx, size.y + 0.02, -0.025); g.add(base);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10), leekGreen);
        top.position.set(lx, size.y + 0.09, -0.025); g.add(top);
      }
      const pasta = new THREE.MeshStandardMaterial({ color: 0xe3c46a, roughness: 0.9 });
      for (const [px, rz] of [[0.066, -0.1], [0.08, -0.04], [0.062, 0.04], [0.047, 0.1]]) {
        const noodle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 8), pasta);
        noodle.position.set(px, size.y + 0.07, -0.02); noodle.rotation.z = rz; g.add(noodle);
      }
    } else if (opts.look === 'c') {
      const trayBody = new THREE.Mesh(new THREE.BoxGeometry(size.x, 0.025, size.z), new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.8 }));
      trayBody.position.y = 0.0125; trayBody.castShadow = trayBody.receiveShadow = true; g.add(trayBody);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z - 0.006), M.paper);
      sleeve.position.y = size.y / 2; sleeve.castShadow = sleeve.receiveShadow = true; g.add(sleeve);
      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.278, 0.06), new THREE.MeshStandardMaterial({ map: decisionLabel('new'), roughness: 0.9 }));
      label.name = 'product-label';
      label.position.set(0, size.y / 2, size.z / 2 - 0.002); g.add(label);
      const bowl = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.14), new THREE.MeshStandardMaterial({ map: bowlTexture(), transparent: true, roughness: 0.85 }));
      bowl.rotation.x = -Math.PI / 2; bowl.position.set(0, size.y + 0.001, 0); g.add(bowl);
      if (items.length === 4) {
        const topLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.08), new THREE.MeshStandardMaterial({ map: labelTex('HEAT · 3 min · ❄', '#f6f2e8', '#1d1d1b', 512, 160, 48), roughness: 0.9 }));
        topLabel.name = 'product-top-label';
        topLabel.rotation.x = -Math.PI / 2; topLabel.position.set(0, size.y + 0.002, size.z * 0.28); g.add(topLabel);
      }
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), kind === 'usual' ? M.ochre : M.ultra);
      body.position.y = size.y / 2; body.castShadow = body.receiveShadow = true; g.add(body);
      if (kind === 'usual') { const fold = new THREE.Mesh(new THREE.BoxGeometry(size.x, 0.045, 0.03), M.ochre2); fold.position.set(0, size.y + 0.02, 0); fold.castShadow = true; g.add(fold); }
      else { const band = new THREE.Mesh(new THREE.BoxGeometry(size.x + 0.002, 0.05, size.z + 0.002), M.band); band.position.y = size.y * 0.3; g.add(band); }
    }
    const home = new THREE.Vector3(x, yHome ?? (kind === 'usual' ? 0.8 : 0.9), z);
    if (opts.look === 'c') g.scale.setScalar(1.3);
    clipItem(g);
    g.position.copy(home); g.rotation.y = yaw; group.add(g);
    items.push({ group: g, size, home, homeYaw: yaw, kind });
  };
  if (opts.look === 'c') {
    addItem('usual', -0.96, -0.5, 0);
    addItem('usual', -0.66, -0.5, 0);
    addItem('new', -2.08, -0.5, 0, 0.9);
    addItem('new', -2.08, -0.5, 0, 0.99);
    addItem('new', -2.08, -0.5, 0, 1.08);
  } else {
    addItem('usual', -0.96, -0.5, 0);
    addItem('usual', -0.66, -0.5, 0);
    addItem('usual', -0.82, -0.74, 0);
    addItem('new', -2.08, -0.5, 0);
    addItem('new', -2.08, -0.5, 0);
    addItem('new', -2.08, -1.22, 0);
    for (const [x, z] of [[-2.44, -0.84], [-2.44, -1.1]]) { addItem('new', x, z, 0); modules[0].add(items.pop()!.group); }
  }

  // Shelf-edge tags turn with the price in the twin.
  cur = modules[0];
  const tagMaterial = (text: string, bg: string, fg: string) => {
    const mat = new THREE.MeshStandardMaterial({ map: labelTex(text, bg, fg, 512, 256, 220), roughness: 0.9 });
    if (opts.twin) { mat.clippingPlanes = [planes[0]]; mat.clipShadows = true; }
    return mat;
  };
  const tagF = tagMaterial('4.50', '#f6f2e8', '#1d1d1b');
  const tagB = tagMaterial('4.80', '#2b45d6', '#f6f2e8');
  const tagHeatA = tagMaterial('6.20', '#f6f2e8', '#1d1d1b'), tagHeatB = tagMaterial('4.80', '#2b45d6', '#f6f2e8');
  const makeTag = (x: number, y: number, z: number, front = tagF, back = tagB) => {
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.004), [M.paper, M.paper, M.paper, M.paper, front, back]);
    tag.position.set(x, y, z); tag.castShadow = true; cur.add(tag); return tag;
  };
  const regularTag = opts.look === 'c' ? makeTag(-0.82, 0.35, -0.398) : null;
  const newTag = opts.look === 'c' ? makeTag(-1.75, 0.35, -0.358, tagHeatA, opts.twin ? tagHeatB : tagHeatA) : null;
  if (newTag) newTag.name = 'HEAT-price-tag';
  let legacyTag: THREE.Mesh | null = null;
  if (opts.look !== 'c') {
    legacyTag = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.37, 0.012), [M.paper, M.paper, M.paper, M.paper, M.tagF, M.tagB]);
    legacyTag.position.copy(CARD_POS); legacyTag.castShadow = true; cur.add(legacyTag);
    ext(-2.355, -2.325, 0.9, 1.33, -1.635, -1.605, M.oak);
  }
  const setPrice = (k: number) => {
    if (newTag) newTag.rotation.y = k * Math.PI;
    if (legacyTag) legacyTag.rotation.y = 0.42 + k * Math.PI;
    if (regularTag) regularTag.rotation.y = 0;
  };
  const setFreezer = (open: number) => { if (freezerDoor) freezerDoor.rotation.x = -THREE.MathUtils.degToRad(open); };
  const setClock = (h: number, m: number) => { hands[0].rotation.z = -((h % 12) + m / 60) * (Math.PI / 6); hands[1].rotation.z = -m * (Math.PI / 30); };
  const pulseCall = (k: number, t: number) => { if (laptopCall) laptopCall.emissiveIntensity = k * (0.15 + 0.9 * (0.5 + 0.5 * Math.sin(t * 8))); };

  // Props for Maya's two mornings (on her storey). The spoon runs from the stirring hand down into the pot.
  cur = modules[1]; M = sets[1];
  const spoon = new THREE.Group(); spoon.name = 'stir-spoon'; spoon.visible = false; group.add(spoon);
  const walnut = new THREE.MeshStandardMaterial({ color: 0x7a4b2a, roughness: 0.78 });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 12), walnut);
  handle.position.y = 0.17; handle.castShadow = true; spoon.add(handle);
  const spoonBowl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), walnut);
  spoonBowl.scale.set(0.78, 0.28, 1); spoonBowl.position.y = 0.34; spoonBowl.castShadow = true; spoon.add(spoonBowl);
  const frozenPack = new THREE.Group(); frozenPack.name = 'freezer-peas-pack'; frozenPack.visible = false; group.add(frozenPack);
  const packMaterial = new THREE.MeshStandardMaterial({ color: 0x5f873e, roughness: 0.9 });
  if (opts.twin) { packMaterial.clippingPlanes = [planes[2]]; packMaterial.clipShadows = true; }
  const frozenBody = new THREE.Mesh(new THREE.BoxGeometry(FROZEN_PACK.width, FROZEN_PACK.height, FROZEN_PACK.depth), packMaterial);
  frozenBody.position.y = -FROZEN_PACK.height / 2; frozenBody.castShadow = frozenBody.receiveShadow = true; frozenPack.add(frozenBody);
  const frozenLabelMaterial = new THREE.MeshStandardMaterial({ map: labelTex('PEAS', '#f6f2e8', '#376b3e', 512, 256, 120), roughness: 0.9 });
  if (opts.twin) { frozenLabelMaterial.clippingPlanes = [planes[2]]; frozenLabelMaterial.clipShadows = true; }
  const frozenLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.28), frozenLabelMaterial);
  frozenLabel.position.set(0, -FROZEN_PACK.height / 2, FROZEN_PACK.depth / 2 + 0.001); frozenPack.add(frozenLabel);
  const puffs = (n: number) => Array.from({ length: n }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), steamMat); cur.add(m); return m; });
  const steam = (ps: THREE.Mesh[], x: number, y: number, z: number, k: number, t: number, r = 1) => ps.forEach((m, i) => { const u = (t * 0.55 + i / ps.length) % 1; m.visible = k > 0.01; m.position.set(x + 0.05 * r * Math.sin(i * 2.4 + u * 3), y + u * 0.55 * r, z + 0.04 * r * Math.cos(i * 1.7 + u * 2)); m.scale.setScalar(r * (0.5 + u * 1.5) * k * (1 - u * 0.5)); });
  const potSteam = puffs(6), traySteam = puffs(4);
  const trayG = new THREE.Group(); trayG.name = 'home-heat-tray'; trayG.position.set(1.1 + TABLE_DX, FLOORS[1] + 0.74, -0.99); cur.add(trayG);
  const trayBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.3), base.paper);
  trayBase.position.y = 0.025; trayBase.castShadow = trayBase.receiveShadow = true; trayG.add(trayBase);
  const trayFood = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.22), base.kraft);
  trayFood.position.y = 0.05; trayFood.castShadow = trayFood.receiveShadow = true; trayG.add(trayFood);
  const trayLid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.3), base.paper);
  trayLid.position.set(0, 0.15, -0.15); trayLid.rotation.x = -Math.PI / 2; trayLid.castShadow = trayLid.receiveShadow = true; trayG.add(trayLid);
  const cook = (k: number, t: number) => {
    steam(potSteam, POT.x, FLOORS[1] + POT.y + 0.16, POT.z, k, t);
  };
  const setSpoon = (pose: { position: THREE.Vector3; finger: THREE.Vector3; palm: THREE.Vector3 } | null) => {
    spoon.visible = !!pose;
    if (!pose) return;
    spoon.position.copy(pose.position);
    const y = pose.finger.clone().normalize(), z = pose.palm.clone().addScaledVector(y, -pose.palm.dot(y)).normalize(), x = y.clone().cross(z).normalize();
    z.copy(x).cross(y).normalize();
    spoon.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  };
  const setFreezerPack = (pose: { position: THREE.Vector3; yaw: number } | null) => {
    frozenPack.visible = !!pose;
    if (pose) { frozenPack.position.copy(pose.position); frozenPack.rotation.y = pose.yaw; }
  };
  const contactMetrics = () => {
    const bowlPos = spoon.visible ? spoonBowl.getWorldPosition(new THREE.Vector3()) : null;
    let packPenetration = 0;
    let packPosition: number[] | null = null, packBounds: { min: number[]; max: number[] } | null = null;
    let shelfFrontZ = -Infinity, heapTopY = -Infinity;
    const packOverlaps: { min: number[]; max: number[]; overlap: number[] }[] = [];
    for (const other of shelfBoxes) {
      const box = new THREE.Box3().setFromObject(other);
      shelfFrontZ = Math.max(shelfFrontZ, box.max.z);
      heapTopY = Math.max(heapTopY, box.max.y);
    }
    const heapTopBounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    let hasHeapTop = false;
    for (const other of shelfBoxes) {
      const box = new THREE.Box3().setFromObject(other);
      if (Math.abs(box.max.y - heapTopY) > 1e-6) continue;
      hasHeapTop = true;
      for (let i = 0; i < 3; i++) {
        const offset = i === 0 ? group.position.x : i === 1 ? group.position.y : group.position.z;
        heapTopBounds.min[i] = Math.min(heapTopBounds.min[i], box.min.getComponent(i) - offset);
        heapTopBounds.max[i] = Math.max(heapTopBounds.max[i], box.max.getComponent(i) - offset);
      }
    }
    if (frozenPack.visible) {
      const aabb = new THREE.Box3().setFromObject(frozenPack);
      packPosition = frozenPack.position.toArray();
      packBounds = { min: aabb.min.toArray(), max: aabb.max.toArray() };
      for (const other of shelfBoxes) {
        const box = new THREE.Box3().setFromObject(other);
        const dx = Math.min(aabb.max.x, box.max.x) - Math.max(aabb.min.x, box.min.x);
        const dy = Math.min(aabb.max.y, box.max.y) - Math.max(aabb.min.y, box.min.y);
        const dz = Math.min(aabb.max.z, box.max.z) - Math.max(aabb.min.z, box.min.z);
        if (dx > 0 && dy > 0 && dz > 0) {
          packPenetration = Math.max(packPenetration, Math.min(dx, dy, dz));
          packOverlaps.push({ min: box.min.toArray(), max: box.max.toArray(), overlap: [dx, dy, dz] });
        }
      }
    }
    return { spoonBowl: bowlPos ? [bowlPos.x, bowlPos.y, bowlPos.z] as [number, number, number] : null, packPenetration, packPosition, packBounds, packOverlaps, shelfFrontZ, heapTopY: heapTopY - group.position.y, heapTopBounds: hasHeapTop ? heapTopBounds : null };
  };
  const tray = (k: number, t: number) => { trayG.visible = k > 0.5; steam(traySteam, trayG.position.x, trayG.position.y + 0.07, trayG.position.z, k, t + 3, 0.7); };
  setFreezer(80); setClock(7, 40); cook(0, 0); tray(0, 0);
  return { group, modules, planes, items, tags: { cook: regularTag, heat: newTag }, freezer: freezerGroup, piers, walls, setPrice, setFreezer, setClock, cook, setSpoon, setFreezerPack, contactMetrics, tray, pulseCall };
}
