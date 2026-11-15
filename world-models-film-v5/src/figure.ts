import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Pose } from './motion';

// Characters: Microsoft Rocketbox adults (MIT). 3ds Max Biped rig, centimetres, faces +Z in the file.
const DIR = '/assets/character/';
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const _v1 = V(), _v2 = V(), _v3 = V(), _v4 = V(), _v5 = V(), _v6 = V();
const _q1 = Q(), _q2 = Q(), _q3 = Q();

export type Side = 'R' | 'L';
type HandCalib = { finger: THREE.Vector3; palm: THREE.Vector3; curlAxes: Map<THREE.Bone, THREE.Vector3>; thumbAxes: Map<THREE.Bone, { flex: THREE.Vector3; roll: THREE.Vector3 }> };

export class Figure {
  root: THREE.Group;
  mesh!: THREE.SkinnedMesh;
  bones: Record<string, THREE.Bone> = {};
  private base = new Map<THREE.Bone, { p: THREE.Vector3; q: THREE.Quaternion }>();
  private hands!: Record<Side, HandCalib>;
  private headForward = V();
  poseBones: (THREE.Bone | undefined)[] = [];
  rootBone!: THREE.Bone;

  constructor(root: THREE.Group) {
    this.root = root;
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones[o.name] = o as THREE.Bone;
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) this.mesh = o as THREE.SkinnedMesh;
    });
    this.rootBone = this.bones['Bip01'];
    this.calibrate();
  }

  b(name: string): THREE.Bone {
    const bone = this.bones['Bip01_' + name] ?? this.bones[name];
    if (!bone) throw new Error('Missing bone ' + name);
    return bone;
  }

  // Derive hand/finger/head axes from the bind pose so nothing depends on the rig's local axis conventions.
  private calibrate() {
    this.root.updateMatrixWorld(true);
    const wp = (n: string) => this.b(n).getWorldPosition(V());
    const toLocal = (bone: THREE.Bone, worldDir: THREE.Vector3) => worldDir.clone().applyQuaternion(bone.getWorldQuaternion(Q()).invert()).normalize();
    const calib = (s: Side): HandCalib => {
      const hand = this.b(`${s}_Hand`);
      const h = wp(`${s}_Hand`);
      const fingerW = wp(`${s}_Finger2`).sub(h).normalize();
      const palmW = V().crossVectors(wp(`${s}_Finger1`).sub(h), wp(`${s}_Finger4`).sub(h)).normalize();
      // In the bind pose the palms face down and toward the body.
      if (palmW.dot(V().set(-Math.sign(h.x), -1, 0)) < 0) palmW.negate();
      const curlAxes = new Map<THREE.Bone, THREE.Vector3>();
      for (let f = 1; f <= 4; f++) {
        const chain = [`${s}_Finger${f}`, `${s}_Finger${f}1`, `${s}_Finger${f}2`];
        chain.forEach((n, i) => {
          const dir = (i < 2 ? wp(chain[i + 1]).sub(wp(n)) : wp(n).sub(wp(chain[i - 1]))).normalize();
          curlAxes.set(this.b(n), toLocal(this.b(n), V().crossVectors(dir, palmW)));
        });
      }
      const thumbAxes = new Map<THREE.Bone, { flex: THREE.Vector3; roll: THREE.Vector3 }>();
      const tchain = [`${s}_Finger0`, `${s}_Finger01`, `${s}_Finger02`];
      tchain.forEach((n, i) => {
        const dir = (i < 2 ? wp(tchain[i + 1]).sub(wp(n)) : wp(n).sub(wp(tchain[i - 1]))).normalize();
        // Thumb flexes toward the little-finger side, across the palm.
        const across = wp(`${s}_Finger4`).sub(wp(`${s}_Finger1`)).normalize();
        thumbAxes.set(this.b(n), { flex: toLocal(this.b(n), V().crossVectors(dir, across)), roll: toLocal(this.b(n), V().crossVectors(dir, palmW)) });
      });
      return { finger: toLocal(hand, fingerW), palm: toLocal(hand, palmW), curlAxes, thumbAxes };
    };
    this.hands = { R: calib('R'), L: calib('L') };
    this.headForward.copy(toLocal(this.b('Head'), V().set(0, 0, 1)));
  }

  captureBase() {
    this.base.clear();
    for (const bone of Object.values(this.bones)) this.base.set(bone, { p: bone.position.clone(), q: bone.quaternion.clone() });
  }

  reset() {
    for (const [bone, { p, q }] of this.base) { bone.position.copy(p); bone.quaternion.copy(q); }
  }

  bindPose(boneNames: string[]) { this.poseBones = boneNames.map((n) => this.bones[n]); }

  /** Applies a sampled mocap pose. `y0` is the floor height. */
  applyPose(p: Pose, y0: number) {
    this.rootBone.position.set(p.x * 100, (p.y + y0) * 100, p.z * 100);
    this.rootBone.quaternion.setFromAxisAngle(_v1.set(0, 1, 0), p.yaw).multiply(_q1.fromArray(p.q, 0));
    for (let i = 0; i < this.poseBones.length; i++) this.poseBones[i]?.quaternion.fromArray(p.q, 4 + i * 4);
    this.root.updateMatrixWorld(true);
  }

  /** World directions of the fingers and of the palm normal. */
  handAxes(side: Side, finger: THREE.Vector3, palm: THREE.Vector3) {
    const q = this.worldQuat(this.b(`${side}_Hand`), _q1);
    finger.copy(this.hands[side].finger).applyQuaternion(q);
    palm.copy(this.hands[side].palm).applyQuaternion(q);
  }

  worldPos(name: string, out = V()) { return this.b(name).getWorldPosition(out); }
  worldQuat(bone: THREE.Bone, out = Q()) { return bone.getWorldQuaternion(out); }

  setWorldQuat(bone: THREE.Bone, q: THREE.Quaternion) {
    bone.parent!.getWorldQuaternion(_q3).invert();
    bone.quaternion.copy(_q3.multiply(q));
  }

  rotateWorld(bone: THREE.Bone, axis: THREE.Vector3, angle: number) {
    if (Math.abs(angle) < 1e-7) return;
    const q = Q().setFromAxisAngle(_v6.copy(axis).normalize(), angle).multiply(this.worldQuat(bone, _q2));
    this.setWorldQuat(bone, q);
  }

  /** Analytic two-bone IK in world space. `pole` is a world point the middle joint should bend toward. Returns the residual distance. */
  ik2(a: THREE.Bone, b: THREE.Bone, c: THREE.Bone, target: THREE.Vector3, pole: THREE.Vector3): number {
    const A = a.getWorldPosition(_v1), B = b.getWorldPosition(_v2), C = c.getWorldPosition(_v3);
    const lab = A.distanceTo(B), lcb = C.distanceTo(B);
    const d = THREE.MathUtils.clamp(A.distanceTo(target), 1e-4, (lab + lcb) * 0.9995);
    const BA = _v4.copy(A).sub(B), BC = _v5.copy(C).sub(B);
    const cur = BA.angleTo(BC);
    const des = Math.acos(THREE.MathUtils.clamp((lab * lab + lcb * lcb - d * d) / (2 * lab * lcb), -1, 1));
    const axis = V().crossVectors(BA, BC);
    if (axis.lengthSq() < 1e-10) axis.crossVectors(_v4.copy(C).sub(A), _v5.copy(pole).sub(A));
    this.rotateWorld(b, axis.normalize(), des - cur);
    // Swing the root so the end points at the target.
    c.getWorldPosition(C); a.getWorldPosition(A);
    const from = V().copy(C).sub(A).normalize(), to = V().copy(target).sub(A).normalize();
    this.setWorldQuat(a, Q().setFromUnitVectors(from, to).multiply(this.worldQuat(a, _q2)));
    // Spin about the root-target axis so the middle joint lies toward the pole.
    b.getWorldPosition(B);
    const eb = V().copy(B).sub(A); eb.addScaledVector(to, -eb.dot(to));
    const ep = V().copy(pole).sub(A); ep.addScaledVector(to, -ep.dot(to));
    if (eb.lengthSq() > 1e-10 && ep.lengthSq() > 1e-10) {
      const ang = Math.atan2(V().crossVectors(eb, ep).dot(to), eb.dot(ep));
      this.rotateWorld(a, to, ang);
    }
    return c.getWorldPosition(C).distanceTo(target);
  }

  /** World rotation that points the hand's fingers along `fingerDir` with the palm facing `palmDir`. */
  handQuat(side: Side, fingerDir: THREE.Vector3, palmDir: THREE.Vector3, out = Q()): THREE.Quaternion {
    const { finger, palm } = this.hands[side];
    const basis = (f: THREE.Vector3, p: THREE.Vector3) => {
      const x = f.clone().normalize();
      const z = V().crossVectors(x, p).normalize();
      const y = V().crossVectors(z, x);
      return new THREE.Matrix4().makeBasis(x, y, z);
    };
    const m = basis(fingerDir, palmDir).multiply(basis(finger, palm).transpose());
    return out.setFromRotationMatrix(m);
  }

  /** Sets the hand's world rotation, pushing part of the roll into the forearm so the wrist does not collapse. */
  orientHand(side: Side, q: THREE.Quaternion, forearmShare = 0.5) {
    const fore = this.b(`${side}_Forearm`), hand = this.b(`${side}_Hand`);
    const axisLocal = _v1.copy(hand.position).normalize();
    const rel = this.worldQuat(fore, _q1).invert().multiply(q); // desired hand rotation in forearm space
    const relBase = _q2.copy(hand.quaternion).invert();
    const delta = Q().copy(rel).multiply(relBase); // rotation still to apply, in forearm space
    // twist component of delta about the forearm axis
    const proj = _v2.set(delta.x, delta.y, delta.z).projectOnVector(axisLocal);
    const twist = Q().set(proj.x, proj.y, proj.z, delta.w).normalize();
    let angle = 2 * Math.atan2(Math.hypot(twist.x, twist.y, twist.z), twist.w);
    if (angle > Math.PI) angle -= Math.PI * 2;
    const sign = Math.sign(_v2.set(twist.x, twist.y, twist.z).dot(axisLocal)) || 1;
    fore.quaternion.multiply(Q().setFromAxisAngle(axisLocal, sign * angle * forearmShare));
    this.setWorldQuat(hand, q);
  }

  /** curls: [index, middle, ring, little] in radians per joint; thumb: flex and roll in radians. */
  poseFingers(side: Side, curls: number[], thumbFlex: number, thumbRoll: number, jointK: number[] = [0.85, 1, 0.7]) {
    const { curlAxes, thumbAxes } = this.hands[side];
    for (const [bone, axis] of curlAxes) {
      const f = Number(bone.name.match(/Finger(\d)/)![1]);
      const joint = bone.name.match(/Finger\d(\d)?$/)![1];
      const k = joint === undefined ? jointK[0] : joint === '1' ? jointK[1] : jointK[2];
      bone.quaternion.multiply(_q1.setFromAxisAngle(axis, curls[f - 1] * k));
    }
    for (const [bone, { flex, roll }] of thumbAxes) {
      const first = /Finger0$/.test(bone.name);
      bone.quaternion.multiply(_q1.setFromAxisAngle(flex, thumbFlex * (first ? 0.6 : 0.5)));
      if (first) bone.quaternion.multiply(_q1.setFromAxisAngle(roll, thumbRoll));
    }
  }

  /** Turns upper spine, neck and head toward a world point. weight 0..1; the turn is limited to what a neck can do. */
  lookAt(target: THREE.Vector3, weight: number) {
    if (weight <= 0) return;
    const head = this.b('Head');
    for (const [bone, share] of [[this.b('Spine2'), 0.22], [this.b('Neck'), 0.4], [head, 1]] as [THREE.Bone, number][]) {
      const eye = this.worldPos('LEye', _v1).add(this.worldPos('REye', _v2)).multiplyScalar(0.5);
      const fwd = _v3.copy(this.headForward).applyQuaternion(this.worldQuat(head, _q1));
      const want = _v4.copy(target).sub(eye).normalize();
      const angle = fwd.angleTo(want);
      if (angle < 1e-4) continue;
      const limit = Math.min(1, 1.25 / angle);
      const part = Q().setFromUnitVectors(fwd, want);
      part.slerp(_q2.identity(), 1 - weight * share * limit);
      this.setWorldQuat(bone, part.multiply(this.worldQuat(bone, _q2)));
      this.root.updateMatrixWorld(true);
    }
  }
}

export type AvatarSpec = { file: string; tex: string };
export type Skin = 'paint' | 'sculpt';
export const AVATARS: Record<string, AvatarSpec> = {
  maya: { file: 'Female_Adult_02', tex: 'f002' },
  dev: { file: 'Male_Adult_07', tex: 'm013' },
};

export type AvatarAsset = { root: THREE.Group; materials: THREE.Material[] };

export async function loadAvatar(spec: AvatarSpec, skin: Skin = 'sculpt'): Promise<AvatarAsset> {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    const match = url.replaceAll('\\', '/').match(/(?:^|\/)(f002|m013)_(body|head|opacity)_(color|specular|normal)\.tga$/i);
    if (!match) return url;
    const [, avatar, part, map] = match;
    const file = map.toLowerCase() === 'normal' ? `${part}_normal.webp` : `${part}_char.webp`;
    return `/assets/character/${avatar}_${file}`;
  });
  manager.addHandler(/\.tga$/i, new THREE.TextureLoader(manager));
  const fbx = new FBXLoader(manager);
  const tex = new THREE.TextureLoader();
  const load = (file: string, srgb: boolean) => tex.loadAsync(DIR + file).then((t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; });
  const p = spec.tex;
  const [root, bodyC, bodyN, headC, headN, hairC] = await Promise.all([
    fbx.loadAsync(DIR + spec.file + '.fbx'),
    skin === 'paint' ? load(`${p}_body_paint.webp`, true) : Promise.resolve(null), load(`${p}_body_nrm.webp`, false),
    skin === 'paint' ? load(`${p}_head_paint.webp`, true) : Promise.resolve(null), load(`${p}_head_nrm.webp`, false),
    load(`${p}_opacity_paint.webp`, true),
  ]);
  // v3 treatment: the avatar's own clothes and skin, painted flat. The colour maps are the Rocketbox originals put through a
  // Kuwahara filter (tools/paint-tex.sh) so photo grain becomes areas of paint; normal maps keep folds and facial planes.
  const mats: Record<string, THREE.Material> = skin === 'paint' ? {
    [`${p}_body`]: new THREE.MeshStandardMaterial({ map: bodyC!, normalMap: bodyN, normalScale: new THREE.Vector2(0.9, 0.9), color: 0xffffff, roughness: 0.88, metalness: 0 }),
    [`${p}_head`]: new THREE.MeshStandardMaterial({ map: headC!, normalMap: headN, normalScale: new THREE.Vector2(0.6, 0.6), color: 0xffffff, roughness: 0.7, metalness: 0 }),
    [`${p}_opacity`]: new THREE.MeshStandardMaterial({ map: hairC, color: 0xffffff, roughness: 0.9, metalness: 0, alphaTest: 0.45, side: THREE.DoubleSide }),
  } : {
    [`${p}_body`]: new THREE.MeshStandardMaterial({ normalMap: bodyN, normalScale: new THREE.Vector2(0.9, 0.9), color: spec.tex === 'f002' ? 0x3f3d3a : 0x2f3134, roughness: 0.7, metalness: 0.035 }),
    [`${p}_head`]: new THREE.MeshStandardMaterial({ normalMap: headN, normalScale: new THREE.Vector2(0.6, 0.6), color: 0x6b5547, roughness: 0.6, metalness: 0.035 }),
    [`${p}_opacity`]: new THREE.MeshStandardMaterial({ alphaMap: hairC, color: 0x262422, roughness: 0.55, metalness: 0.035, alphaTest: 0.45, side: THREE.DoubleSide }),
  };
  let mesh!: THREE.SkinnedMesh;
  root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) mesh = o as THREE.SkinnedMesh; });
  const materials = (mesh.material as THREE.Material[]).map((m) => mats[m.name] ?? mats[`${p}_body`]);
  root.traverse((o) => { if ((o as THREE.Light).isLight) o.removeFromParent(); });
  return { root, materials };
}

/** A fresh, independently posable figure from a loaded avatar (skeleton is cloned, geometry and materials are shared). */
export function makeFigure(asset: AvatarAsset): Figure {
  const root = cloneSkinned(asset.root) as THREE.Group;
  const figure = new Figure(root);
  figure.mesh.material = asset.materials;
  figure.mesh.castShadow = true;
  figure.mesh.receiveShadow = true;
  figure.mesh.frustumCulled = false;
  root.scale.setScalar(0.01);
  root.updateMatrixWorld(true);
  return figure;
}
