// Captured motion (Rocketbox clips, baked by tools/bake-motion.mjs) and a small planner that chains clips into a
// deterministic timeline: pose = f(time). Nothing here keeps state between frames, so any moment can be shown directly.
export type Pose = { x: number; y: number; z: number; yaw: number; q: Float32Array };
export type Place = { x: number; z: number; yaw: number };
type ClipInfo = { offset: number; frames: number; duration: number; end: [number, number]; endYaw: number };

const NQ = 81; // root + 80 bones
export const newPose = (): Pose => ({ x: 0, y: 0, z: 0, yaw: 0, q: new Float32Array(NQ * 4) });
export const rad = (d: number) => (d * Math.PI) / 180;
export const smooth = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (10 - 15 * x + 6 * x * x); };
export const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function nlerp(a: Float32Array, b: Float32Array, k: number, out: Float32Array) {
  for (let i = 0; i < NQ * 4; i += 4) {
    const s = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -k : k;
    const x = a[i] * (1 - k) + b[i] * s, y = a[i + 1] * (1 - k) + b[i + 1] * s, z = a[i + 2] * (1 - k) + b[i + 2] * s, w = a[i + 3] * (1 - k) + b[i + 3] * s;
    const n = 1 / Math.hypot(x, y, z, w);
    out[i] = x * n; out[i + 1] = y * n; out[i + 2] = z * n; out[i + 3] = w * n;
  }
}
export function blendPose(a: Pose, b: Pose, k: number, out: Pose) {
  nlerp(a.q, b.q, k, out.q);
  out.x = a.x + (b.x - a.x) * k; out.y = a.y + (b.y - a.y) * k; out.z = a.z + (b.z - a.z) * k;
  out.yaw = a.yaw + wrap(b.yaw - a.yaw) * k;
}

export class Motion {
  constructor(public fps: number, public bones: string[], public clips: Record<string, ClipInfo>, private data: Float32Array) {}
  static async load(dir: string) {
    const [meta, bin] = await Promise.all([fetch(dir + 'motion.json').then((r) => r.json()), fetch(dir + 'motion.bin').then((r) => r.arrayBuffer())]);
    return new Motion(meta.fps, meta.bones, meta.clips, new Float32Array(bin));
  }
  info(name: string) { const c = this.clips[name]; if (!c) throw new Error('Missing clip ' + name); return c; }
  /** Pose in the clip's own frame: starts at the origin facing +Z. */
  used = new Set<string>();
  sample(name: string, t: number, out: Pose) {
    this.used.add(name);
    const c = this.info(name), stride = 8 + 80 * 4;
    const f = Math.min(c.frames - 1, Math.max(0, t * this.fps)), i0 = Math.floor(f), i1 = Math.min(c.frames - 1, i0 + 1), k = f - i0;
    const a = c.offset + i0 * stride, b = c.offset + i1 * stride, d = this.data;
    out.x = d[a] + (d[b] - d[a]) * k; out.y = d[a + 1] + (d[b + 1] - d[a + 1]) * k; out.z = d[a + 2] + (d[b + 2] - d[a + 2]) * k;
    out.yaw = d[a + 3] + (d[b + 3] - d[a + 3]) * k;
    nlerp(d.subarray(a + 4, a + 4 + NQ * 4), d.subarray(b + 4, b + 4 + NQ * 4), k, out.q);
  }
}

/** A walking line on the floor: straight runs joined by rounded corners. */
export class Path {
  private xs: number[] = []; private zs: number[] = []; private ds: number[] = [];
  length = 0;
  constructor(points: [number, number][], radius = 0.45) {
    const pts: [number, number][] = [points[0]];
    for (let i = 1; i < points.length - 1; i++) {
      const [px, pz] = points[i - 1], [cx, cz] = points[i], [nx, nz] = points[i + 1];
      const la = Math.hypot(cx - px, cz - pz), lb = Math.hypot(nx - cx, nz - cz), r = Math.min(radius, la / 2, lb / 2);
      const ax = cx + ((px - cx) / la) * r, az = cz + ((pz - cz) / la) * r, bx = cx + ((nx - cx) / lb) * r, bz = cz + ((nz - cz) / lb) * r;
      for (let j = 0; j <= 12; j++) { const u = j / 12, v = 1 - u; pts.push([v * v * ax + 2 * v * u * cx + u * u * bx, v * v * az + 2 * v * u * cz + u * u * bz]); }
    }
    pts.push(points[points.length - 1]);
    let d = 0;
    pts.forEach(([x, z], i) => { if (i) d += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]); this.xs.push(x); this.zs.push(z); this.ds.push(d); });
    this.length = d;
  }
  at(d: number, out: Place) {
    const { xs, zs, ds } = this; const n = xs.length;
    let i = 1; while (i < n - 1 && ds[i] < d) i++;
    const seg = ds[i] - ds[i - 1] || 1e-6, k = (d - ds[i - 1]) / seg; // extrapolates beyond both ends
    out.x = xs[i - 1] + (xs[i] - xs[i - 1]) * k; out.z = zs[i - 1] + (zs[i] - zs[i - 1]) * k;
    // heading eased across neighbouring pieces so corners turn smoothly
    const yawAt = (j: number) => Math.atan2(xs[j] - xs[j - 1], zs[j] - zs[j - 1]);
    const y0 = yawAt(i), kk = Math.min(1, Math.max(0, k));
    const y1 = kk < 0.5 ? (i > 1 ? yawAt(i - 1) : y0) : (i < n - 1 ? yawAt(i + 1) : y0);
    out.yaw = y0 + wrap(y1 - y0) * Math.abs(kk - 0.5);
    return out;
  }
}

type Segment = { t0: number; t1: number; blend: number; eval: (t: number, out: Pose) => void };

/** Builds one person's timeline. `prefix` selects the female or male capture set. */
export class Timeline {
  segments: Segment[] = [];
  marks: Record<string, number> = {};
  time = 0;
  place: Place = { x: 0, z: 0, yaw: 0 };
  private tmpA = newPose(); private tmpB = newPose();
  constructor(private motion: Motion, private prefix: 'f_' | 'm_') {}

  start(time: number, x: number, z: number, yawDeg: number) { this.time = time; this.place = { x, z, yaw: rad(yawDeg) }; return this; }
  mark(name: string, offset = 0) { this.marks[name] = this.time + offset; return this; }
  private push(dur: number, blend: number, fn: (t: number, out: Pose) => void) {
    const t0 = this.time; this.segments.push({ t0, t1: t0 + dur, blend, eval: (t, out) => fn(t - t0, out) }); this.time += dur;
  }
  private placed(out: Pose, from: Place, dist = 1, yawK = 1) {
    const c = Math.cos(from.yaw), s = Math.sin(from.yaw), x = out.x * dist, z = out.z * dist;
    out.x = from.x + x * c + z * s; out.z = from.z - x * s + z * c; out.yaw = from.yaw + out.yaw * yawK;
  }
  /** Plays a clip once from the current place; the place then moves to where the clip ends. */
  clip(name: string, o: { blend?: number; yawK?: number; from?: number; to?: number; rate?: number } = {}) {
    const n = this.prefix + name, c = this.motion.info(n), from = { ...this.place }, a = o.from ?? 0, b = o.to ?? c.duration, rate = o.rate ?? 1, yawK = o.yawK ?? 1;
    const first = newPose(); this.motion.sample(n, a, first);
    const fix = (p: Pose) => { // express relative to the clip's pose at `from`
      const dx = p.x - first.x, dz = p.z - first.z, cc = Math.cos(-first.yaw), ss = Math.sin(-first.yaw);
      p.x = dx * cc + dz * ss; p.z = -dx * ss + dz * cc; p.yaw -= first.yaw;
    };
    this.push((b - a) / rate, o.blend ?? 0.25, (t, out) => { this.motion.sample(n, a + t * rate, out); fix(out); this.placed(out, from, 1, yawK); });
    const end = newPose(); this.motion.sample(n, b, end); fix(end); this.placed(end, from, 1, yawK);
    this.place = { x: end.x, z: end.z, yaw: end.yaw };
    return this;
  }
  /** Loops a clip in place until the given absolute time. */
  hold(name: string, until: number, o: { blend?: number; offset?: number; loop?: number } = {}) {
    const n = this.prefix + name, c = this.motion.info(n), from = { ...this.place }, dur = until - this.time, loop = o.loop ?? c.duration, off = o.offset ?? 0;
    if (dur <= 0) return this;
    // ping-pong so a section of a long capture can repeat without a jump
    this.push(dur, o.blend ?? 0.3, (t, out) => { const u = (t + off) % (2 * loop); this.motion.sample(n, u < loop ? u : 2 * loop - u, out); out.x = out.z = 0; out.yaw = 0; this.placed(out, from); });
    return this;
  }
  wait(name: string, dur: number, o: { blend?: number; offset?: number; loop?: number } = {}) { return this.hold(name, this.time + dur, o); }
  /** Turns on the spot using the nearest captured turn, scaled to the exact angle. */
  turn(deg: number, rate = 1.2) {
    const abs = Math.abs(deg); if (abs < 8) return this;
    const size = [60, 90, 120, 180].reduce((a, b) => (Math.abs(b - abs) < Math.abs(a - abs) ? b : a));
    const name = `turn_${deg > 0 ? 'left' : 'right'}_${size}`, c = this.motion.info(this.prefix + name), from = { ...this.place };
    this.clip(name, { yawK: rad(deg) / c.endYaw, blend: 0.3, rate });
    this.place = { x: from.x, z: from.z, yaw: from.yaw + rad(deg) }; // the small captured drift is blended out by the next segment
    return this;
  }
  /** Turns if needed, then walks the path. */
  go(points: [number, number][], o: { from?: 'idle' | 'moving'; to?: 'idle' | 'moving'; radius?: number; rate?: number } = {}) {
    const [a, b] = points; this.turnTo((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI);
    return this.walk(points, o);
  }
  turnTo(yawDeg: number, rate = 1.2) { return this.turn((wrap(rad(yawDeg) - this.place.yaw) * 180) / Math.PI, rate); }
  /**
   * Walks a path with captured start, cycle and stop. Stride length is scaled by at most a few percent so the walk
   * ends exactly at the path's end. `from: 'moving'` begins mid-stride (used when the start is out of sight).
   */
  walk(points: [number, number][], o: { from?: 'idle' | 'moving'; to?: 'idle' | 'moving'; radius?: number; rate?: number } = {}) {
    const P = this.prefix, m = this.motion, path = new Path(points, o.radius), L = path.length;
    const rate = o.rate ?? 1;
    const st = m.info(P + 'walk_start'), lp = m.info(P + 'walk_neutral'), sp = m.info(P + 'walk_stop');
    const ds = o.from === 'moving' ? 0 : st.end[1], dp = o.to === 'moving' ? 0 : sp.end[1], dl = lp.end[1];
    const free = o.from === 'moving' || o.to === 'moving';
    const cycles = free ? Math.max(0, (L - ds - dp) / dl) : Math.max(0, Math.round((L - ds - dp) / dl));
    const scale = free ? Math.min(1, L / (ds + dp || 1e-6)) : L / (ds + dp + cycles * dl);
    const phase0 = o.from === 'moving' ? (Math.ceil(cycles) - cycles) * lp.duration : 0; // so the cycle ends on the stop clip's first pose
    const tS = o.from === 'moving' ? 0 : st.duration, tL = cycles * lp.duration, tP = o.to === 'moving' ? 0 : sp.duration;
    const pl: Place = { x: 0, z: 0, yaw: 0 };
    this.push((tS + tL + tP) / rate, o.from === 'moving' ? 0 : 0.2, (time, out) => {
      const t = time * rate;
      let d: number;
      if (t < tS) { m.sample(P + 'walk_start', t, out); d = out.z; }
      else if (t < tS + tL || tP === 0) { const u = t - tS + phase0, k = Math.floor(u / lp.duration); m.sample(P + 'walk_neutral', u - k * lp.duration, out); d = ds + (k - phase0 / lp.duration) * dl + out.z; }
      else { m.sample(P + 'walk_stop', t - tS - tL, out); d = ds + cycles * dl + out.z; }
      path.at(d * scale, pl);
      const side = out.x; out.x = pl.x + side * Math.cos(pl.yaw); out.z = pl.z - side * Math.sin(pl.yaw); out.yaw = pl.yaw;
    });
    path.at(L, pl); this.place = { ...pl };
    this.marks.lastWalkScale = scale;
    return this;
  }
  get end() { return this.time; }

  evaluate(t: number, out: Pose) {
    const segs = this.segments; let i = 0;
    while (i < segs.length - 1 && t >= segs[i].t1) i++;
    const s = segs[i]; const tt = Math.min(Math.max(t, s.t0), s.t1);
    s.eval(tt, out);
    if (i > 0 && s.blend > 0 && tt - s.t0 < s.blend) {
      const p = segs[i - 1]; p.eval(p.t1, this.tmpA);
      blendPose(this.tmpA, out, smooth((tt - s.t0) / s.blend), this.tmpB);
      out.x = this.tmpB.x; out.y = this.tmpB.y; out.z = this.tmpB.z; out.yaw = this.tmpB.yaw; out.q.set(this.tmpB.q);
    }
  }
}
