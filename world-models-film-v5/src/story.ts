import * as THREE from 'three';
import { FLOORS, type Building } from './building';
import type { Figure } from './figure';
import { Motion, Timeline, newPose, ramp, rad } from './motion';

// The illustrative morning. Every person is a script: a chain of captured whole-body clips (walk, stop, turn, sit, stand)
// plus a few overlays that the captures cannot know about: where they look, what they pick up, and how they lean to do it.
// Scripts are pure functions of time, so both buildings can be shown at any moment and stay in step.
type Side = 'L' | 'R';
type V2 = [number, number];
type Rest = { x: number; y: number; z: number; floor: number };
type ArmEvent = { side: Side; t0: number; h0: number; h1: number; t1: number; grip?: THREE.Vector3; item?: number; lean: number; seated?: boolean; at?: (t: number, out: THREE.Vector3, facing?: THREE.Vector3, right?: THREE.Vector3) => THREE.Vector3; finger?: THREE.Vector3; palm?: THREE.Vector3; facingRelative?: boolean; curl?: (t: number) => number[]; off?: [number, number, number]; under?: boolean; w?: (t: number) => number };
type Stance = { t0: number; t1: number; lead: Side };
type Grip = { a: number; b: number; top: number };
type Hold = { item: number; side: Side; t0: number; t1: number; rest: Rest | null; grip: Grip };
type Gaze = { t0: number; t1: number; target: THREE.Vector3 | 'hand' };

const UP = new THREE.Vector3(0, 1, 0);
const V = () => new THREE.Vector3();
const bell = (t: number, a: number, b: number, c: number, d: number) => (t <= a || t >= d ? 0 : t < b ? ramp(t, a, b) : t <= c ? 1 : 1 - ramp(t, c, d));
// how each kind of item sits in a hand: distance from the wrist along the fingers and off the palm, and the height of its top edge
const GRIP: Record<'usual' | 'new', Grip> = { usual: { a: 0.11, b: 0.02, top: 0.39 }, new: { a: 0.11, b: 0.04, top: 0.091 } };
const wOf = (e: ArmEvent, t: number) => (e.w ? e.w(t) : bell(t, e.t0, e.h0, e.h1, e.t1));
const kindOf = (item: number) => (item < 2 ? 'usual' : 'new');

export class Script {
  tl: Timeline; floors: [number, number][] = []; arms: ArmEvent[] = []; holds: Hold[] = []; gazes: Gaze[] = []; stances: Stance[] = [];
  constructor(motion: Motion, public prefix: 'f_' | 'm_') { this.tl = new Timeline(motion, prefix); }
  get t() { return this.tl.time; }
  mark(name: string) { this.tl.mark(name); return this; }
  floor(f: number) { this.floors.push([this.tl.time, f]); return this; }
  floorAt(t: number) { let f = this.floors[0][1]; for (const [ft, fl] of this.floors) if (t >= ft) f = fl; return f; }
  look(target: THREE.Vector3 | 'hand', t0: number, t1: number) { this.gazes.push({ t0, t1, target }); return this; }
  /** Reaches so that the hand closes on the item at time t. */
  take(item: number, side: Side, t: number, b: Building, gripTop?: number) {
    const g = { ...GRIP[kindOf(item)], ...(gripTop === undefined ? {} : { top: gripTop }) };
    this.arms.push({ side, t0: t - 0.95, h0: t, h1: t + 0.12, t1: t + 0.8, grip: b.items[item].home.clone().add(V().set(0, g.top, 0)), item, lean: 1 });
    this.holds.push({ item, side, t0: t, t1: 1e9, rest: null, grip: g }); // not Infinity: ramp() over an infinite interval is NaN and the arm vanishes
    return this;
  }
  /** Starts the same reach as take() would, then withdraws from time p: identical to take() up to p. */
  feint(item: number, side: Side, t: number, p: number, b: Building, stopShort = 0) {
    const g = GRIP[kindOf(item)], t0 = t - 0.95, wp = ramp(p, t0, t);
    const grip = b.items[item].home.clone().add(V().set(0, g.top, 0));
    if (stopShort > 0) grip.addScaledVector(grip.clone().sub(V().set(this.tl.place.x, FLOORS[this.floorAt(t)] + 1.35, this.tl.place.z)).normalize(), -stopShort);
    this.arms.push({ side, t0, h0: t, h1: p, t1: p + 0.8, grip, item, lean: 1, curl: () => [0, 0, 0, 0], w: (u) => (u <= t0 ? 0 : u <= p ? ramp(u, t0, t) : wp * (1 - ramp(u, p, p + 0.8))) });
    return this;
  }
  /** Sets the held item down at time t: at `rest`, or back where it came from. */
  put(t: number, b: Building, rest: Rest | null, seated = false) {
    const h = this.holds[this.holds.length - 1], g = h.grip;
    h.t1 = t; h.rest = rest;
    const p = rest ? V().set(rest.x, rest.y + FLOORS[rest.floor], rest.z) : b.items[h.item].home.clone();
    this.arms.push({ side: h.side, t0: t - 0.95, h0: t, h1: t + 0.12, t1: t + 0.85, grip: p.add(V().set(0, g.top, 0)), item: h.item, lean: seated ? 0.7 : 1, seated });
    return this;
  }
  /** Puts a hand on something that is not carried: keys, a door, a handle. `at` gives the palm's place in building coordinates. */
  touch(side: Side, t0: number, h0: number, h1: number, t1: number, at: (t: number, out: THREE.Vector3, facing?: THREE.Vector3, right?: THREE.Vector3) => THREE.Vector3, finger: THREE.Vector3, palm: THREE.Vector3, lean = 0, curl?: (t: number) => number[], seated = false, facingRelative = false) {
    this.arms.push({ side, t0, h0, h1, t1, at, finger: finger.clone().normalize(), palm: palm.clone().normalize(), facingRelative, lean, curl, seated }); return this;
  }
  /** Standing to do something: a half step forward with one foot, weight settled over the other, knees soft. */
  stance(lead: Side, t0: number, t1: number) { this.stances.push({ t0, t1, lead }); return this; }
  /** Brings the held item up in front of the body, the other hand comes under it, and looks at it. */
  inspect(side: Side, t0: number, t1: number, gazeEnd = t1 - 0.2, height = 0.42) {
    this.arms.push({ side, t0, h0: t0 + 0.7, h1: t1 - 0.7, t1, lean: 0, off: [0.3, 0.08, height] });
    this.arms.push({ side: side === 'R' ? 'L' : 'R', t0: t0 + 0.25, h0: t0 + 0.95, h1: t1 - 0.8, t1: t1 - 0.1, lean: 0, off: [0.27, 0.0, height - 0.25], under: true });
    return this.look('hand', t0 + 0.15, gazeEnd);
  }
}

/** One body in one building, driven by a script. */
export class Performer {
  private pose = newPose();
  private f = V(); private r = V(); private tgt = V(); private fingerT = V(); private palmT = V(); private pole = V(); private tmp = V(); private tmp2 = V();
  private q = new THREE.Quaternion(); private q2 = new THREE.Quaternion();
  private feet = [{ p: V(), q: new THREE.Quaternion() }, { p: V(), q: new THREE.Quaternion() }];
  residual = 0; residualBySide: Record<Side, number> = { L: 0, R: 0 }; private origin = V();
  constructor(public fig: Figure, public script: Script, public building: Building) { building.group.add(fig.root); }

  update(t: number) {
    const { fig, script: s, pose, f, r } = this;
    s.tl.evaluate(t, pose);
    // a storey can be moved (it slides out of itself); the person and everything they aim at move with it
    const y0 = FLOORS[s.floorAt(t)], mod = this.building.modules[s.floorAt(t)].position, origin = this.origin.copy(this.building.group.position).add(mod);
    fig.root.position.copy(mod);
    fig.applyPose(pose, y0);
    f.set(Math.sin(pose.yaw), 0, Math.cos(pose.yaw)); r.crossVectors(f, UP);

    // 0. Stance: a small step into the action, so the body is not a plank with its feet together.
    let st = 0, lead: Side = 'L', lift = 0;
    for (const e of s.stances) { const w = bell(t, e.t0, e.t0 + 0.6, e.t1 - 0.6, e.t1); if (w > st) { st = w; lead = e.lead; const k = t < e.t0 + 0.6 ? (t - e.t0) / 0.6 : (e.t1 - t) / 0.6; lift = k > 0 && k < 1 ? Math.sin(Math.PI * k) : 0; } }
    if (st > 0) {
      const sg = lead === 'R' ? 1 : -1;
      const legs = (['L', 'R'] as const).map((sd) => ({ sd, thigh: fig.b(`${sd}_Thigh`), calf: fig.b(`${sd}_Calf`), foot: fig.b(`${sd}_Foot`) }));
      legs.forEach((l, i) => { l.foot.getWorldPosition(this.feet[i].p); l.foot.getWorldQuaternion(this.feet[i].q); if (l.sd === lead) this.feet[i].p.addScaledVector(f, 0.03 * st).addScaledVector(r, sg * 0.03 * st); else this.feet[i].p.addScaledVector(f, -0.27 * st).addScaledVector(r, -sg * 0.04 * st).addScaledVector(UP, 0.045 * lift); });
      fig.rootBone.position.addScaledVector(f, -6 * st).addScaledVector(r, sg * 2 * st).y -= 2.6 * st;
      fig.rotateWorld(fig.b('Pelvis'), UP, -sg * rad(7) * st); fig.rotateWorld(fig.b('Spine1'), UP, sg * rad(9) * st); fig.rotateWorld(fig.b('Spine'), f, -sg * rad(2.5) * st);
      fig.root.updateMatrixWorld(true);
      legs.forEach((l, i) => { fig.ik2(l.thigh, l.calf, l.foot, this.feet[i].p, this.tmp.copy(this.feet[i].p).addScaledVector(f, 0.6).addScaledVector(UP, 0.5)); fig.setWorldQuat(l.foot, this.feet[i].q); });
      fig.root.updateMatrixWorld(true);
    }

    // 1. Weight: lean into a reach, hips forward and slightly down, feet kept where they are.
    let lean = 0, seated = false;
    for (const e of s.arms) { const w = wOf(e, t) * e.lean; if (w > lean) { lean = w; seated = !!e.seated; } }
    if (lean > 0) {
      const legs = (['L', 'R'] as const).map((sd) => ({ thigh: fig.b(`${sd}_Thigh`), calf: fig.b(`${sd}_Calf`), foot: fig.b(`${sd}_Foot`) }));
      if (!seated) {
        legs.forEach((l, i) => { l.foot.getWorldPosition(this.feet[i].p); l.foot.getWorldQuaternion(this.feet[i].q); });
        fig.rootBone.position.addScaledVector(f, 5 * lean).y -= 1.5 * lean;
      }
      fig.rotateWorld(fig.b('Spine'), r, -rad(5) * lean);
      fig.rotateWorld(fig.b('Spine1'), r, -rad(6) * lean);
      fig.rotateWorld(fig.b('Spine2'), r, -rad(5) * lean);
      fig.rotateWorld(fig.b('Neck'), r, rad(5) * lean); // head stays level
      fig.root.updateMatrixWorld(true);
      if (!seated) legs.forEach((l, i) => {
        fig.ik2(l.thigh, l.calf, l.foot, this.feet[i].p, this.tmp.copy(this.feet[i].p).addScaledVector(f, 0.6).addScaledVector(UP, 0.5));
        fig.setWorldQuat(l.foot, this.feet[i].q);
      });
      fig.root.updateMatrixWorld(true);
    }

    // 2. Arms: where each hand should be, mixed from the events active now.
    const arms = (['R', 'L'] as const).map((side) => {
      const sign = side === 'R' ? 1 : -1;
      let w = 0; const tgt = V(), quat = new THREE.Quaternion(); let any = false, custom: number[] | null = null;
      for (const e of s.arms) {
        if (e.side !== side) continue;
        const we = wOf(e, t); if (we <= 0) continue;
        const medial = this.tmp2.copy(r).multiplyScalar(-sign);
        let p: THREE.Vector3;
        if (e.grip) { // reach: fingers forward and down, palm toward the body's midline, wrist above the item's top edge
          const g = GRIP[kindOf(e.item!)];
          this.fingerT.copy(f).multiplyScalar(e.seated ? 0.8 : 0.6).addScaledVector(UP, e.seated ? -0.6 : -0.8).normalize(); this.palmT.copy(medial);
          p = V().copy(e.grip).add(origin).addScaledVector(this.fingerT, -g.a).addScaledVector(this.palmT, -g.b);
          if (e.curl) custom = e.curl(t);
        } else if (e.at) {
          this.fingerT.copy(e.finger!); this.palmT.copy(e.palm!);
          if (e.facingRelative) {
            this.fingerT.set(0, 0, 0).addScaledVector(f, e.finger!.x).addScaledVector(UP, e.finger!.y).addScaledVector(r, e.finger!.z).normalize();
            this.palmT.set(0, 0, 0).addScaledVector(f, e.palm!.x).addScaledVector(UP, e.palm!.y).addScaledVector(r, e.palm!.z).normalize();
          }
          p = e.at(t, V(), f, r).add(origin).addScaledVector(this.fingerT, -0.085).addScaledVector(this.palmT, -0.025);
          if (e.curl) custom = e.curl(t);
        } else { // inspect: item held at chest height, turned toward the face; the other hand comes under it, palm up
          const o = e.off ?? [0.27, 0.15, 0.36];
          if (e.under) { this.fingerT.copy(f).multiplyScalar(0.8).addScaledVector(medial, 0.55).addScaledVector(UP, 0.1).normalize(); this.palmT.copy(UP).multiplyScalar(0.9).addScaledVector(medial, 0.35).normalize(); }
          else { this.fingerT.copy(f).multiplyScalar(0.9).addScaledVector(UP, -0.3).addScaledVector(medial, 0.25).normalize(); this.palmT.copy(medial).multiplyScalar(0.75).addScaledVector(f, -0.5).addScaledVector(UP, -0.3).normalize(); }
          p = V().set(pose.x, y0 + pose.y, pose.z).add(origin).addScaledVector(f, o[0]).addScaledVector(r, sign * o[1]).addScaledVector(UP, o[2]);
        }
        const q = fig.handQuat(side, this.fingerT, this.palmT);
        if (!any) { tgt.copy(p); quat.copy(q); any = true; } else { tgt.lerp(p, we / (w + we)); quat.slerp(q, we / (w + we)); }
        w += we;
      }
      let carry = 0, curl = 0;
      for (const h of s.holds) if (h.side === side) { carry = Math.max(carry, ramp(t, h.t0, h.t0 + 0.5) * (1 - ramp(t, h.t1 - 0.3, h.t1))); curl = Math.max(curl, ramp(t, h.t0 - 0.22, h.t0) * (1 - ramp(t, h.t1, h.t1 + 0.25))); }
      return { side, sign, w: Math.min(1, w), tgt, quat, carry, curl, custom };
    });

    // 3. Gaze, before the arms so the hands still land exactly.
    for (const g of s.gazes) {
      const w = bell(t, g.t0, g.t0 + 0.45, g.t1 - 0.45, g.t1); if (w <= 0) continue;
      const target = g.target === 'hand' ? this.tmp.copy((arms.find((a) => a.w > 0) ?? arms[0]).tgt).addScaledVector(UP, -0.1) : this.tmp.copy(g.target).add(origin);
      fig.lookAt(target, (g.target === 'hand' ? 0.6 : 0.85) * w);
    }

    this.residual = 0; this.residualBySide.L = 0; this.residualBySide.R = 0;
    for (const a of arms) {
      if (a.w <= 0.001 && a.carry <= 0.001) { if (a.curl > 0) this.fingers(a.side, a.curl); continue; }
      const upper = fig.b(`${a.side}_UpperArm`), fore = fig.b(`${a.side}_Forearm`), hand = fig.b(`${a.side}_Hand`);
      const wrist = hand.getWorldPosition(V()), elbow = fore.getWorldPosition(V()), shoulder = upper.getWorldPosition(V());
      // carrying: the arm keeps its captured swing, held a little off the leg so the item clears it
      const target = wrist.clone().addScaledVector(r, a.sign * 0.06 * a.carry).lerp(a.tgt, a.w);
      this.pole.copy(shoulder).addScaledVector(UP, -0.5).addScaledVector(r, a.sign * 0.2).addScaledVector(f, -0.3);
      this.pole.lerpVectors(elbow.addScaledVector(r, a.sign * 0.04 * a.carry), this.pole, a.w);
      const cur = hand.getWorldQuaternion(this.q2);
      const res = fig.ik2(upper, fore, hand, target, this.pole);
      if (a.w > 0.999) { this.residual = Math.max(this.residual, res); this.residualBySide[a.side] = res; }
      fig.setWorldQuat(hand, cur);
      if (a.w > 0.001) fig.orientHand(a.side, this.q.copy(cur).slerp(a.quat, a.w), 0.5);
      if (a.custom && a.w > 0) { fig.poseFingers(a.side, a.custom.map((c) => c * a.w), 0.25 * a.w, 0.3 * a.w); fig.root.updateMatrixWorld(true); } else this.fingers(a.side, a.curl);
      fig.root.updateMatrixWorld(true);
    }
  }
  private fingers(side: Side, c: number) { if (c > 0) this.fig.poseFingers(side, [c * 0.75, c * 0.8, c * 0.8, c * 0.78], 0.55 * c, 0.5 * c); this.fig.root.updateMatrixWorld(true); }

  /** Where an item held in this hand is right now (building coordinates). */
  held(item: number, side: Side, pos: THREE.Vector3, grip = GRIP[kindOf(item)]) {
    const g = grip, fig = this.fig;
    fig.handAxes(side, this.fingerT, this.palmT);
    fig.worldPos(`${side}_Hand`, pos).addScaledVector(this.fingerT, g.a).addScaledVector(this.palmT, g.b).sub(this.building.group.position);
    pos.y -= g.top;
    return Math.atan2(this.palmT.x, this.palmT.z) + Math.PI;
  }

  handAttachment(side: Side, fingerOffset = 0, palmOffset = 0) {
    const position = this.fig.worldPos(`${side}_Hand`, V());
    const finger = V(), palm = V();
    this.fig.handAxes(side, finger, palm);
    position.addScaledVector(finger, fingerOffset).addScaledVector(palm, palmOffset).sub(this.building.group.position);
    return { position, finger, palm, yaw: Math.atan2(palm.x, palm.z) + Math.PI };
  }
}

export type Cast = { maya: Script; dev: Script; door: (t: number) => number; marks: Record<string, number> };
export { V, bell };

/** Poses the three people of one building and puts every item where it belongs at world time t. */
export function updateBuilding(b: Building, people: Performer[], t: number) {
  b.group.updateMatrixWorld(true);
  for (const p of people) p.update(t);
  const pos = V();
  b.items.forEach((item, i) => {
    let holder: Performer | null = null, hold: Hold | null = null, last: Hold | null = null;
    for (const p of people) for (const h of p.script.holds) {
      if (h.item !== i) continue;
      if (t >= h.t0 && t < h.t1) { holder = p; hold = h; } else if (t >= h.t1 && (!last || h.t1 > last.t1)) last = h;
    }
    if (holder && hold) { item.group.rotation.y = holder.held(i, hold.side, pos, hold.grip); item.group.position.copy(pos); }
    else if (last?.rest) { item.group.position.set(last.rest.x, last.rest.y + FLOORS[last.rest.floor], last.rest.z).add(b.modules[last.rest.floor].position); item.group.rotation.y = 0; }
    else { item.group.position.copy(item.home).add(b.modules[0].position); item.group.rotation.y = item.homeYaw; }
  });
}
