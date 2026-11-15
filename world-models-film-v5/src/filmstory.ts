import * as THREE from 'three';
import { CARD_POS, FREEZER, FROZEN_PACK, POT, TABLE_DX, FLOORS, type Building, stirHand } from './building';
import { Performer, Script } from './story';
import { Motion, ramp } from './motion';
import type { AvatarAsset } from './figure';

export const TUNE = { type0: 1.4, clock: 1.1, look: 0.7, inspect: 1.0 };
const STAND: [number, number] = [-0.9, 0.05];
const MAYA_STAND: [number, number] = [-2.92, -0.5];
const DEV_STAND: [number, number] = [-2.05, 0.05];
const FREEZER_STAND: [number, number] = [-2.3, -2.85];
const SEAT: [number, number] = [1 + TABLE_DX, -1.63];
const TABLE: [number, number, number] = [1.25 + TABLE_DX, 0.74, -1.2];
const CARD = CARD_POS.clone();
const GRAB = new THREE.Vector3(0.1, 1.05, -1.0);
const KEY_FINGER = new THREE.Vector3(0.84, -0.54, 0), PALM_DOWN = new THREE.Vector3(0, -1, 0);
const PACK_FINGER = new THREE.Vector3(0.8, -0.6, 0).normalize(), PACK_PALM = new THREE.Vector3(0, 0, 1);
export const freezerDoorOpen = (t: number) => t < 24.4 ? 80 : t < 24.75 ? THREE.MathUtils.lerp(80, 14, ramp(t, 24.4, 24.75)) : t < 24.88 ? THREE.MathUtils.lerp(14, 20, ramp(t, 24.75, 24.88)) : t < 25.2 ? THREE.MathUtils.lerp(20, 16, ramp(t, 24.88, 25.2)) : 16;
const FREEZER_TOUCH = (t: number, out: THREE.Vector3) => {
  const a = THREE.MathUtils.degToRad(freezerDoorOpen(t)), d = FREEZER.depth * 0.7;
  const x = FREEZER.x0 + 0.04, y = FLOORS[2] + FREEZER.y0 + FREEZER.h + Math.sin(a) * d + 0.035 * Math.cos(a);
  const z = FREEZER.zBack + Math.cos(a) * d - 0.035 * Math.sin(a);
  return out.set(x, y, z);
};
const MAYA_HOME = 14.5, CHOICE_LEAVE = 12.2;

function typing(s: Script, floor: number, t0: number, t1: number) {
  const at = (z: number, x: number, phase: number) => (t: number, out: THREE.Vector3, facing = new THREE.Vector3(1, 0, 0)) => {
    const finger = facing.clone().multiplyScalar(KEY_FINGER.x).add(new THREE.Vector3(0, KEY_FINGER.y, 0)).normalize();
    const pulse = Math.max(0, 1 - Math.abs(((t * 2.5 + phase) % 1) - 0.5) / 0.16);
    const offset = phase === 0 ? 0.002 : -0.009;
    const tip = new THREE.Vector3(x, FLOORS[floor] + 0.755 + 0.062 + offset - 0.007 * pulse, z);
    return out.copy(tip).addScaledVector(finger, -0.095 + 0.085).addScaledVector(PALM_DOWN, 0.025);
  };
  const tap = (phase: number) => (t: number) => { const p = Math.max(0, 1 - Math.abs(((t * 2.5 + phase) % 1) - 0.5) / 0.16) * 0.12; return [p, p, p * 0.9, p * 0.8]; };
  s.touch('L', t0, t0 + 0.1, t1 - 0.1, t1, at(-1.49, -1.0, 0), KEY_FINGER, PALM_DOWN, 0.04, tap(0), true, true);
  s.touch('R', t0, t0 + 0.1, t1 - 0.1, t1, at(-1.2, -0.96, 0.5), KEY_FINGER, PALM_DOWN, 0.04, tap(0.5), true, true);
  s.look(new THREE.Vector3(1.19 + TABLE_DX, FLOORS[floor] + 0.87, -1.32), t0, t1);
}

function cooking(s: Script, t0: number, t1: number) {
  s.touch('L', t0, t0 + 0.15, t1 - 0.1, t1, (t, out, facing, right) => stirHand(t, out, facing, right ? right.clone().negate() : new THREE.Vector3(0, 0, 1)), new THREE.Vector3(0.8, -0.6, 0), PALM_DOWN, 0.08, undefined, false, true);
  s.touch('R', t0, t0 + 0.15, t1 - 0.1, t1, (_t, out) => out.set(POT.x, FLOORS[1] + POT.y + 0.11, POT.z - 0.2), new THREE.Vector3(-1, 0, 0), PALM_DOWN, 0.04);
  s.stance('L', t0, t1);
  s.look(new THREE.Vector3(POT.x, FLOORS[1] + POT.y, POT.z), t0, t1);
}

function enterShop(s: Script, stand: [number, number] = MAYA_STAND) {
  s.tl.start(4, 0, -4.1, 0); s.floor(0);
  s.tl.walk([[0, -4.1], [0, 0.05], stand], { from: 'moving', to: 'idle', rate: 2.7 });
}

function leaveShop(s: Script, rate = 4, stand: [number, number] = STAND) {
  s.tl.turnTo(0, rate);
  s.tl.walk([stand, [-0.2, 0.05], [0, -0.55], [0, -2.2], [0, -4.6]], { from: 'idle', to: 'moving', rate });
}

function turnAndTake(s: Script, toUsual: boolean, item: number, b: Building, rate: number, delay = 0.45, side: 'L' | 'R' = 'L', gripTop?: number, yaw = 180) {
  const u = s.t;
  s.tl.turnTo(yaw, rate);
  const grab = s.t + delay;
  s.look(toUsual ? new THREE.Vector3(-0.66, 0.95, -0.5) : new THREE.Vector3(-2.08, 0.95, -0.5), s.t, s.t + TUNE.look);
  s.stance(side, s.t, grab + 0.7);
  s.take(item, side, grab, b, gripTop);
  return grab;
}

function mayaScript(cond: 0 | 1, motion: Motion, b: Building) {
  const s = new Script(motion, 'f_');
  s.floor(1);
  s.tl.start(0, SEAT[0], SEAT[1], 90).hold('sit_table_idle_neutral_01', 1.55);
  typing(s, 1, 0, 1.48);
  s.mark('typing');
  s.tl.clip('sit_stand_up_table_left', { from: 2, to: 3, rate: 4, blend: 0.15 });
  s.tl.clip('sit_stand_up_table_left', { from: 3, rate: 4, blend: 0 });
  s.tl.walk([[s.tl.place.x, s.tl.place.z], [0, -5]], { from: 'idle', to: 'idle', rate: 3 });
  if (s.t < 3.45) s.tl.wait('idle_breathe_01', 3.45 - s.t);
  s.mark('out');
  enterShop(s, MAYA_STAND);
  s.mark('in');
  const arrived = s.t;
  s.mark('arrive');
  s.look(new THREE.Vector3(-0.66, 0.95, -0.5), arrived - 1.35, arrived - 0.75);
  s.look(new THREE.Vector3(-2.37, 1.45, -0.358), 7.3, 8.8);
  const firstTurn = s.t;
  s.stance('L', firstTurn, firstTurn + 1.0);
  s.tl.turnTo(180, 2);
  const reachAt = 7.6;
  if (s.t < reachAt) s.tl.wait('idle_breathe_01', reachAt - s.t);
  const choiceStart = 7.3;
  s.stance('L', 7.25, CHOICE_LEAVE);
  s.tl.marks.heatLook = choiceStart;
  if (cond === 0) {
    const heatTurn = s.t;
    s.stance('L', heatTurn, heatTurn + 1.1);
    s.tl.turnTo(180, 2);
    s.feint(4, 'R', reachAt, 8.4, b, 0);
    s.tl.marks.heatStop = 8.4;
    const turnAt = 8.4;
    s.look(new THREE.Vector3(-0.66, 0.94, -0.5), turnAt + 0.3, turnAt + 1.8);
    if (s.t < turnAt) s.tl.wait('idle_breathe_01', turnAt - s.t);
    s.stance('L', turnAt, turnAt + 0.9);
    s.tl.turnTo(90, 1.0);
    s.tl.walk([[MAYA_STAND[0], MAYA_STAND[1]], [-1.45, 0.05], [-0.9, 0.05]], { from: 'idle', to: 'idle', rate: 2 });
    s.stance('L', s.t, s.t + 0.7);
    const cookAt = Math.max(reachAt + 1.6, s.t + 0.2);
    s.take(0, 'R', cookAt, b, 0.30);
    s.tl.marks.took = cookAt;
    s.look('hand', cookAt + 0.15, cookAt + 0.75);
  } else {
    const heatTurn = s.t;
    s.stance('L', heatTurn, heatTurn + 1.1);
    s.tl.turnTo(180, 2);
    s.feint(4, 'R', reachAt, 8.4, b, 0);
    const grabAt = 8.9;
    s.take(4, 'R', grabAt, b);
    s.inspect('R', grabAt + 0.12, grabAt + 1.35, grabAt + 0.8);
    s.tl.marks.took = grabAt;
    s.look('hand', grabAt + 0.92, grabAt + 1.35);
  }
  const leaveAt = Math.max(10.6, s.t + 0.2);
  if (s.t < leaveAt) s.tl.wait('idle_breathe_01', leaveAt - s.t);
  s.tl.marks.leftShop = leaveAt;
  if (cond === 0) s.tl.walk([[-0.9, 0.05], [-1.3, 0.05]], { from: 'idle', to: 'idle', rate: 3 });
  leaveShop(s, 3, cond === 0 ? [-1.3, 0.05] : MAYA_STAND);
  s.tl.marks.exit = s.t;
  s.tl.start(MAYA_HOME, 0, -4.7, 0); s.floor(1);
  if (cond === 0) {
    s.tl.walk([[0, -4.7], [0, -2.8], [-1.35, -2.0], [-2.45, -1.65]], { from: 'moving', to: 'idle', rate: 3 });
    const putAt = 16.5;
    s.put(putAt, b, { x: -2.95, y: 0.9, z: -2.35, floor: 1 });
    s.tl.marks.cook = 19;
    cooking(s, 19, 22);
  } else {
    s.tl.walk([[0, -4.7], [0, -2.8], [-1.2, -2.0], SEAT], { from: 'moving', to: 'idle', rate: 3 });
    s.tl.clip('sit_down_table_right', { rate: 2, blend: 0.2 });
    s.put(17, b, { x: TABLE[0], y: TABLE[1], z: TABLE[2], floor: 1 }, true);
    s.tl.marks.tray = 18.8;
    s.tl.wait('sit_table_idle_neutral_01', Math.max(0, 19 - s.t));
    typing(s, 1, 18.9, 44);
  }
  s.tl.marks.home = 19;
  return s;
}

function devScript(cond: 0 | 1, motion: Motion, b: Building) {
  const s = new Script(motion, 'm_');
  s.floor(2);
  s.tl.start(22, FREEZER_STAND[0], FREEZER_STAND[1], 90).hold('idle_breathe_01', 22.25);
  s.mark('freezer');
  const p0 = 22.25, { heapTopY, heapTopBounds } = b.contactMetrics();
  const restWrist = new THREE.Vector3(-2.12, FLOORS[2] + 1.42, -2.52);
  const packWrist = new THREE.Vector3(heapTopBounds!.min[0] - FROZEN_PACK.width / 2 + 0.05, heapTopY + FROZEN_PACK.height, heapTopBounds!.max[2] - FROZEN_PACK.depth / 2 - 0.002);
  const squashWrist = packWrist.clone().add(new THREE.Vector3(0, -0.007, 0));
  const packAt = (t: number, out: THREE.Vector3) => {
    const wrist = restWrist.clone();
    if (t < 22.8) wrist.lerp(packWrist, ramp(t, 22.25, 22.8));
    else if (t < 23.15) wrist.copy(packWrist);
    else if (t < 23.55) wrist.copy(packWrist).lerp(squashWrist, ramp(t, 23.15, 23.55));
    else if (t < 23.8) wrist.copy(squashWrist);
    else if (t < 24.05) wrist.copy(squashWrist).lerp(restWrist, ramp(t, 23.8, 24.05));
    return out.copy(wrist).addScaledVector(PACK_FINGER, 0.085).addScaledVector(PACK_PALM, 0.025);
  };
  const leftHold = (_t: number, out: THREE.Vector3) => out.set(-2.1, FLOORS[2] + 1.28, -2.52);
  s.tl.marks.push1 = 22.8; s.tl.marks.push2 = 23.55; s.tl.marks.door = 24.4;
  s.tl.marks.lidHit = 24.75; s.tl.marks.lidRebound = 24.88; s.tl.marks.lidPress = 25.2;
  s.look(new THREE.Vector3(-1.6, FLOORS[2] + 1.0, -2.4), p0, 24.0);
  s.touch('R', 22.1, 22.2, 23.85, 24.05, packAt, PACK_FINGER, PACK_PALM, 0.08);
  s.touch('L', 23.85, 24.0, 26.05, 26.1, leftHold, PACK_FINGER, new THREE.Vector3(0, 0, -1), 0.04);
  s.touch('R', 24.25, 24.4, 25.35, 25.5, FREEZER_TOUCH, new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), 0.04);
  s.tl.wait('idle_breathe_01', 26 - s.t);
  s.mark('freezerDone');
  s.tl.start(26, DEV_STAND[0], DEV_STAND[1], 90); s.floor(0);
  s.mark('shopArrive');
  s.tl.hold('idle_breathe_01', 26.2, { blend: 0 });
  s.look(new THREE.Vector3(-2.08, 0.95, -0.5), s.t, s.t + 0.6);
  const newItem = cond === 0 ? 4 : 3;
  const trayAt = turnAndTake(s, false, newItem, b, 1.0, 0.2, 'R', undefined, 75);
  s.tl.marks.weigh = trayAt;
  const putAt = trayAt + 0.9;
  s.inspect('R', trayAt + 0.12, putAt - 0.02, trayAt + 0.7, 0.54);
  if (s.t < putAt) s.tl.wait('idle_breathe_01', putAt - s.t);
  s.put(putAt, b, null);
  s.tl.marks.putBack = putAt;
  if (s.t < putAt + 0.1) s.tl.wait('idle_breathe_01', putAt + 0.1 - s.t);
  s.look(new THREE.Vector3(-0.66, 0.95, -0.5), s.t, s.t + 1.0);
  s.tl.walk([[DEV_STAND[0], DEV_STAND[1]], [-1.35, 0.05], [-0.72, 0.05]], { from: 'idle', to: 'idle', rate: 4.5 });
  const usualAt = turnAndTake(s, true, 1, b, 1.0, 0.1, 'R', 0.29, 75);
  s.tl.marks.took = usualAt;
  s.look('hand', usualAt + 0.15, usualAt + 0.75);
  if (s.t < usualAt + 0.4) s.tl.wait('idle_breathe_01', usualAt + 0.4 - s.t);
  s.tl.marks.leftShop = s.t;
  leaveShop(s, 14, [-0.72, 0.05]);
  s.tl.marks.exit = s.t;
  s.tl.marks.end = s.t;
  s.tl.start(32, -2.45, FREEZER.zBack + FREEZER.depth + 0.15, 180);
  s.floor(2);
  s.tl.hold('idle_breathe_01', 39.9, { blend: 0 });
  s.stance('L', 32, 39.9);
  s.look(new THREE.Vector3(-1.5, FLOORS[2] + 0.85, -2.55), 32, 39.9);
  return s;
}

export function buildFilmCast(motion: Motion, b: Building, cond: 0 | 1) {
  const maya = mayaScript(cond, motion, b), dev = devScript(cond, motion, b);
  const door = freezerDoorOpen;
  return { maya, dev, door, marks: { freezer: 22.25, push1: 22.8, push2: 23.55, doorContact: 24.4, freezerDone: 26, pause: 8.4, left: CHOICE_LEAVE } };
}

export function filmMarkers(maya: Script, dev: Script) {
  return { maya: maya.tl.marks, dev: dev.tl.marks };
}
