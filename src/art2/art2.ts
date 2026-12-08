// Bộ đồ họa ống v2 — tham số theo cỡ ô N (16 hoặc 24). Tự vẽ bằng mã.
export type Dir = 0 | 1 | 2 | 3;
export type Kind = 'H' | 'V' | 'X' | 'NE' | 'ES' | 'SW' | 'WN';
type Ctx = CanvasRenderingContext2D;

const METAL = ['#141a21', '#36414d', '#56636f', '#7b8896', '#a2aebb', '#c8d2db', '#eef3f7'];
const STEEL_DK = ['#141a21', '#2c3540', '#434e5a', '#5d6976', '#7c8895', '#9aa6b2', '#c4ced8'];
const BRASS = ['#2e1a04', '#6b420c', '#9c6716', '#c88f24', '#e8b640', '#f8dc80', '#fff6d0'];
const RED = ['#3a0404', '#7a0d0d', '#b21b1b', '#dc3129', '#f2614f', '#ff9a86', '#ffd6cc'];
export const WATER = { core: ['#e6feff', '#8eeefc', '#46cbea', '#1f9cd0'], tint: ['#bdf0f7', '#86cfe0', '#5aa9c2'], foam: '#ffffff' };
const GLASS = ['#1b242d', '#25313c', '#34424f'];

const LV = (() => { const v = [-0.4, -0.55, 0.73]; const n = Math.hypot(...v); return v.map((c) => c / n); })();

function cyl(t: number, nx: number, ny: number): number {
  // t ∈ [-1,1] vị trí ngang trên mặt trụ → độ sáng 0..1
  const nz = Math.sqrt(Math.max(0, 1 - t * t));
  return Math.max(0, nx * t * LV[0]! + ny * t * LV[1]! + nz * LV[2]!);
}
function sph(dx: number, dy: number, r: number): number {
  const x = dx / r, y = dy / r, z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  return Math.max(0, x * LV[0]! + y * LV[1]! + z * LV[2]!);
}
const pick = (pal: string[], b: number) => pal[Math.max(1, Math.min(pal.length - 1, 1 + Math.floor(b * (pal.length - 1.01))))]!;

export interface Geo { s: number; off: number; nx: number; ny: number }

export class Art {
  readonly R: number; // bán kính ống
  readonly CL: number; // dài khớp nối
  readonly ch: number; // nửa bề rộng kênh nước
  constructor(readonly N: number) {
    this.R = N * 0.25;
    this.CL = N / 8;
    this.ch = N / 16;
  }
  mid(d: Dir): [number, number] {
    const N = this.N;
    return [[N / 2, 0], [N, N / 2], [N / 2, N], [0, N / 2]][d] as [number, number];
  }
  geo(a: Dir, b: Dir, px: number, py: number): Geo | null {
    const N = this.N, x = px + 0.5, y = py + 0.5;
    if ((a + 2) % 4 === b) {
      if (a === 3 || a === 1) return { s: a === 3 ? x : N - x, off: y - N / 2, nx: 0, ny: 1 };
      return { s: a === 0 ? y : N - y, off: x - N / 2, nx: 1, ny: 0 };
    }
    const [ax, ay] = this.mid(a), [bx, by] = this.mid(b);
    const cx = ax === N / 2 ? bx : ax, cy = ay === N / 2 ? by : ay;
    const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy);
    if (r < 0.01) return null;
    const va = Math.atan2(ay - cy, ax - cx);
    let ang = Math.abs(Math.atan2(dy, dx) - va);
    if (ang > Math.PI) ang = 2 * Math.PI - ang;
    if (ang > Math.PI / 2 + 0.02) return null;
    return { s: (ang / (Math.PI / 2)) * N, off: r - N / 2, nx: dx / r, ny: dy / r };
  }
  paths(k: Kind): [Dir, Dir][] {
    return ({ H: [[3, 1]], V: [[0, 2]], X: [[3, 1], [0, 2]], NE: [[0, 1]], ES: [[1, 2]], SW: [[2, 3]], WN: [[3, 0]] } as Record<Kind, [Dir, Dir][]>)[k];
  }

  /** Vẽ một đoạn ống trên đường (a→b) trong s ∈ [s0,s1]; trả về danh sách pixel đã tô để làm bóng. */
  private tube(ctx: Ctx, a: Dir, b: Dir, pal: string[], s0: number, s1: number, opt: { elbow?: boolean; channel?: boolean }, mask: Set<number>): void {
    const N = this.N, R = this.R, CL = this.CL;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const g = this.geo(a, b, x, y);
        if (!g || g.s < s0 || g.s > s1) continue;
        const collar = g.s < s0 + CL || g.s > s1 - CL;
        const rib = opt.elbow && Math.abs(g.s - N / 2) < N / 16 + 0.01;
        const Rr = collar ? R + N / 16 + 0.5 : rib ? R + 0.5 : R;
        const ab = Math.abs(g.off);
        if (ab >= Rr) continue;
        let col: string;
        const t = g.off / Rr;
        const br = cyl(t, g.nx, g.ny);
        if (ab >= Rr - 1) col = pal[0]!;
        else if (opt.channel && !collar && ab < this.ch) col = g.off < 0 ? GLASS[2]! : GLASS[g.off < this.ch / 2 ? 1 : 0]!;
        else {
          col = pick(pal, br);
          // vạch phản quang dọc thân ống
          if (!collar && Math.abs(t + 0.5) < 0.12) col = pal[pal.length - 1]!;
        }
        // mép khớp nối: viền tối phía sau + gờ sáng phía trước
        if (collar && ab < Rr - 1) {
          const ds = Math.min(Math.abs(g.s - (s0 + CL)), Math.abs(g.s - (s1 - CL)));
          if (ds < 0.75) col = pal[1]!;
          // bu-lông
          const ms = g.s < s0 + CL ? s0 + CL / 2 : s1 - CL / 2;
          if (Math.abs(g.s - ms) < 0.6 && Math.abs(ab - (Rr - 1.6)) < 0.6) col = g.off < 0 ? pal[pal.length - 1]! : pal[2]!;
        }
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
        mask.add(y * N + x);
      }
  }

  private shadow(ctx: Ctx, mask: Set<number>): void {
    const N = this.N, o = Math.max(1, Math.round(N / 16));
    ctx.fillStyle = 'rgba(0,10,30,0.38)';
    for (const i of mask) {
      const x = i % N, y = Math.floor(i / N);
      if (!mask.has((y + o) * N + x + o) || x + o >= N || y + o >= N) ctx.fillRect(x + o, y + o, 1, 1);
    }
  }

  private layer(draw: (ctx: Ctx, mask: Set<number>) => void): HTMLCanvasElement {
    const N = this.N;
    const top = document.createElement('canvas'); top.width = N; top.height = N;
    const tctx = top.getContext('2d')!;
    const mask = new Set<number>();
    draw(tctx, mask);
    const out = document.createElement('canvas'); out.width = N; out.height = N;
    const octx = out.getContext('2d')!;
    this.shadow(octx, mask);
    octx.drawImage(top, 0, 0);
    return out;
  }

  pipe(k: Kind): HTMLCanvasElement {
    return this.layer((ctx, mask) => {
      if (k === 'X') {
        this.tube(ctx, 3, 1, METAL, 0, this.N, { channel: true }, mask);
        this.tube(ctx, 0, 2, METAL, 0, this.N, { channel: true }, mask);
        this.hub(ctx, mask);
        return;
      }
      const [[a, b]] = this.paths(k) as [[Dir, Dir]];
      this.tube(ctx, a, b, METAL, 0, this.N, { elbow: k.length === 2, channel: true }, mask);
    });
  }

  /** Mặt bích tròn giữa ống chữ thập, có 4 bu-lông và ô kính. */
  private hub(ctx: Ctx, mask: Set<number>): void {
    const N = this.N, c = N / 2, Rh = this.R + N / 16 + 1;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy);
        if (d >= Rh) continue;
        let col = d >= Rh - 1 ? METAL[0]! : pick(METAL, sph(dx, dy, Rh) * 0.9 + 0.1);
        if (d < this.ch + 1) col = d < this.ch + 0.2 ? GLASS[1]! : METAL[1]!;
        for (const [bx, by] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const r = Rh - 1.8;
          if (Math.hypot(dx - (bx! * r) / Math.SQRT2, dy - (by! * r) / Math.SQRT2) < 0.75) col = by! < 0 ? METAL[6]! : METAL[2]!;
        }
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
        mask.add(y * N + x);
      }
  }

  /** Đoạn ống nối từ cạnh `dir` vào tâm ô (dùng dưới hình van/vòi). */
  stub(dir: Dir, kind: 'brass' | 'chrome'): HTMLCanvasElement {
    return this.layer((ctx, mask) => {
      this.tube(ctx, ((dir + 2) % 4) as Dir, dir, kind === 'brass' ? BRASS : METAL, this.N / 2 - 2, this.N, { channel: true }, mask);
    });
  }

  source(exit: Dir): HTMLCanvasElement {
    return this.layer((ctx, mask) => {
      const N = this.N;
      this.tube(ctx, ((exit + 2) % 4) as Dir, exit, BRASS, N / 2, N, { channel: true }, mask);
      // thân van: khối đồng bo góc
      const h = this.R + N / 16 + 1.5, c = N / 2;
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const dx = x + 0.5 - c, dy = y + 0.5 - c;
          const q = Math.max(Math.abs(dx), Math.abs(dy)) + 0.35 * Math.min(Math.abs(dx), Math.abs(dy)) * 0;
          if (q >= h || Math.abs(dx) + Math.abs(dy) > h * 1.6) continue;
          const edge = q >= h - 1 || Math.abs(dx) + Math.abs(dy) > h * 1.6 - 1;
          ctx.fillStyle = edge ? BRASS[0]! : pick(BRASS, sph(dx, dy, h * 1.3));
          ctx.fillRect(x, y, 1, 1);
          mask.add(y * N + x);
        }
    });
  }

  /** Tay quay van đỏ, vẽ mỗi khung theo góc. */
  wheel(ctx: Ctx, ox: number, oy: number, ang: number): void {
    const N = this.N, c = N / 2, Ro = N * 0.38, Ri = Ro - Math.max(2, N / 7), so = Math.max(1, Math.round(N / 16));
    const buf: [number, number, string][] = [];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy);
        let col: string | null = null;
        if (d < Ro && d >= Ri) {
          // vành tay quay: hình xuyến
          const t = (d - (Ro + Ri) / 2) / ((Ro - Ri) / 2);
          col = d >= Ro - 0.8 || d < Ri + 0.4 ? RED[0]! : pick(RED, cyl(t, dx / d, dy / d));
          // khía bám tay
          const a = Math.atan2(dy, dx) - ang * 0.5;
          void a;
        } else if (d < N * 0.14) {
          col = d >= N * 0.14 - 0.8 ? BRASS[0]! : pick(BRASS, sph(dx, dy, N * 0.14));
        } else if (d < Ri) {
          let a = Math.atan2(dy, dx) - ang;
          a = ((a % (Math.PI * 2 / 3)) + Math.PI * 2) % (Math.PI * 2 / 3);
          const w = Math.min(a, Math.PI * 2 / 3 - a) * d;
          if (w < Math.max(1.2, N / 10)) col = w < 0.7 ? RED[5]! : RED[3]!;
          else if (w < Math.max(1.2, N / 10) + 0.9) col = RED[0]!;
        }
        if (col) buf.push([x, y, col]);
      }
    ctx.fillStyle = 'rgba(0,10,30,0.38)';
    for (const [x, y] of buf) ctx.fillRect(ox + x + so, oy + y + so, 1, 1);
    for (const [x, y, col] of buf) { ctx.fillStyle = col; ctx.fillRect(ox + x, oy + y, 1, 1); }
  }

  drain(entry: Dir): HTMLCanvasElement {
    return this.layer((ctx, mask) => {
      const N = this.N, c = N / 2;
      this.tube(ctx, entry, ((entry + 2) % 4) as Dir, BRASS, 0, N / 2, { channel: true }, mask);
      const Ro = N * 0.4;
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy);
          if (d >= Ro) continue;
          let col: string;
          const rim = Math.max(1.5, N / 9);
          if (d >= Ro - 1) col = BRASS[0]!;
          else if (d >= Ro - rim) col = pick(BRASS, cyl((d - (Ro - rim / 2)) / (rim / 2), dx / d, dy / d));
          else {
            // lòng cống tối với song chắn
            const bar = Math.floor((dx + Ro) / Math.max(2, N / 8)) % 2 === 0;
            col = bar ? (dy < -1 ? BRASS[4]! : dy < 2 ? BRASS[3]! : BRASS[2]!) : '#07090c';
            if (d >= Ro - rim - 1) col = '#07090c';
          }
          for (let k = 0; k < 4; k++) {
            const a = Math.PI / 4 + (k * Math.PI) / 2, r = Ro - rim / 2 - 0.5;
            if (Math.hypot(dx - Math.cos(a) * r, dy - Math.sin(a) * r) < 0.7) col = k < 2 ? BRASS[3]! : BRASS[6]!;
          }
          ctx.fillStyle = col;
          ctx.fillRect(x, y, 1, 1);
          mask.add(y * N + x);
        }
    });
  }

  block(): HTMLCanvasElement {
    const N = this.N;
    const cv = document.createElement('canvas'); cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d')!;
    const o = Math.max(1, Math.round(N / 16));
    ctx.fillStyle = 'rgba(0,10,30,0.38)';
    ctx.fillRect(o + 1, o + 1, N - o - 1, N - o - 1);
    const m = 1;
    for (let y = m; y < N - m; y++)
      for (let x = m; x < N - m; x++) {
        const e = Math.min(x - m, y - m, N - m - 1 - x, N - m - 1 - y);
        let col: string;
        if (e === 0) col = STEEL_DK[0]!;
        else if (e <= Math.max(1, N / 12)) col = x - m <= e || y - m <= e ? (x + y < N ? STEEL_DK[6]! : STEEL_DK[5]!) : STEEL_DK[2]!;
        else {
          col = STEEL_DK[4]!;
          // vân chống trượt hình thoi
          const p = Math.max(3, N / 5);
          const u = (x + y) % p, v = (x - y + N * 4) % p;
          if ((u < 1 && Math.floor((x - y + N * 4) / p) % 2 === 0) || (v < 1 && Math.floor((x + y) / p) % 2 === 1)) col = STEEL_DK[5]!;
          if ((u === 1 && Math.floor((x - y + N * 4) / p) % 2 === 0) || (v === 1 && Math.floor((x + y) / p) % 2 === 1)) col = STEEL_DK[3]!;
        }
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    const r = Math.max(3, Math.round(N / 5));
    for (const [rx, ry] of [[r, r], [N - r - 1, r], [r, N - r - 1], [N - r - 1, N - r - 1]] as const) {
      ctx.fillStyle = STEEL_DK[6]!; ctx.fillRect(rx, ry, 1, 1);
      ctx.fillStyle = STEEL_DK[5]!; ctx.fillRect(rx - 1, ry, 1, 1); ctx.fillRect(rx, ry - 1, 1, 1);
      ctx.fillStyle = STEEL_DK[1]!; ctx.fillRect(rx + 1, ry, 1, 1); ctx.fillRect(rx, ry + 1, 1, 1); ctx.fillRect(rx + 1, ry + 1, 1, 1);
    }
    return cv;
  }

  /** Nước trong ống: tô pixel có s ≤ p, tính từ cạnh nước vào. */
  water(ctx: Ctx, ox: number, oy: number, k: Kind | 'SRC' | 'DRN', entry: Dir, p: number, head: boolean): void {
    const N = this.N;
    let a: Dir, b: Dir;
    if (k === 'SRC' || k === 'DRN') { a = entry; b = ((entry + 2) % 4) as Dir; }
    else {
      const pp = this.paths(k).find(([x, y]) => x === entry || y === entry)!;
      [a, b] = pp;
    }
    const s0 = k === 'SRC' ? N / 2 : 0, s1 = k === 'DRN' ? N / 2 - N / 8 : N;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const g = this.geo(a, b, x, y);
        if (!g) continue;
        const s = a === entry ? g.s : N - g.s;
        if (s > p || s < s0 || s > s1) continue;
        const ab = Math.abs(g.off);
        const collar = s < this.CL || s > N - this.CL;
        if (k === 'X') {
          const d = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2);
          if (d < this.R + N / 16 + 1 && d >= this.ch + 0.2) continue; // mặt bích che
        }
        let col: string | null = null;
        if (ab < this.ch && !collar) {
          const t = (g.off + this.ch) / (2 * this.ch);
          col = WATER.core[Math.min(3, Math.floor(t * 3.99))]!;
          if (head && s > p - N / 10) col = WATER.foam;
        } else if (ab < this.ch + Math.max(1, N / 16) && !collar) {
          col = g.off < 0 ? WATER.tint[0]! : WATER.tint[2]!;
        }
        if (col) { ctx.fillStyle = col; ctx.fillRect(ox + x, oy + y, 1, 1); }
      }
  }

  bg(theme: string, variant: 0 | 1): HTMLCanvasElement {
    const N = this.N;
    const cv = document.createElement('canvas'); cv.width = N; cv.height = N;
    const ctx = cv.getContext('2d')!;
    const P: Record<string, [string, string, string, string, string]> = {
      blue: ['#1d63b4', '#7cb6f2', '#0b2f63', '#0d3a74', '#3478c8'],
      pink: ['#c3407f', '#f39dc4', '#7a1c4c', '#d891b4', '#d45a93'],
      stone: ['#bcc3b4', '#f2f4ee', '#7b8475', '#a6ae9e', '#cdd3c6'],
      grass: ['#3aa246', '#7ad37f', '#1f6d2a', '#2a8536', '#4fb658'],
      dirt: ['#a46a36', '#dba868', '#62391a', '#c48d4e', '#b57a42'],
    };
    const [base, hi, lo, sunk, sheen] = P[theme]!;
    const cr = Math.max(2, N / 8);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let col = sunk;
        if (variant === 0) {
          const ix = Math.min(x, N - 1 - x), iy = Math.min(y, N - 1 - y);
          const corner = ix < cr && iy < cr && Math.hypot(cr - ix - 0.5, cr - iy - 0.5) > cr;
          if (!corner) {
            const edge = Math.min(ix, iy);
            col = base;
            if (edge === 0) col = x <= y && x < N / 2 ? hi : y < N / 2 && y <= x && x + y < N ? hi : lo;
            if (edge === 0 && (x === 0 || y === 0)) col = hi;
            if (edge === 0 && (x === N - 1 || y === N - 1)) col = lo;
            else if (edge >= 1 && x + y > N * 0.25 && x + y < N * 0.55) col = sheen;
          }
        }
        const h = ((x * 73856093) ^ (y * 19349663) ^ (variant * 83492791)) >>> 0;
        const r = (h % 1000) / 1000;
        if (theme === 'grass' && (y + Math.abs((x % 6) - 3)) % 5 === 0 && (col === base || col === sunk)) col = variant ? '#33943f' : '#58bf60';
        if (theme === 'dirt' && r < 0.16 && (col === base || col === sunk)) col = r < 0.08 ? '#7e4c22' : '#e0b070';
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    return cv;
  }
}
