// Đồ họa pixel-art tự vẽ bằng mã (không dùng hình của bản gốc).
import type { Dir, PipeKind } from '../core/types';

export const T = 16;

type RGB = string;
const METAL: RGB[] = ['#1e252e', '#4f5c6a', '#7d8b99', '#a6b3bf', '#cfd8e0', '#f4f8fa'];
const BRASS: RGB[] = ['#3d2406', '#7a4c10', '#b57d1e', '#e3ae36', '#f8d872', '#fff6c8'];
const CHANNEL = ['#3a4653', '#2c3641'];
export const WATER = { hi: '#d4fcff', a: '#6ae4f7', b: '#2fb8e3', c: '#1b8ec6', foam: '#ffffff', tintHi: '#b4eef6', tintLo: '#5aa9c2' };

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

/* ---------- Hình học đường ống trong một ô ---------- */
const MID: Record<Dir, [number, number]> = { 0: [8, 0], 1: [16, 8], 2: [8, 16], 3: [0, 8] };

interface PathDef {
  a: Dir;
  b: Dir;
}
export interface PixelGeo {
  s: number; // 0..16 tính từ cạnh a
  off: number; // lệch khỏi đường tâm
  nx: number; // vector vuông góc (hướng off dương)
  ny: number;
}

function geo(p: PathDef, px: number, py: number): PixelGeo | null {
  const x = px + 0.5, y = py + 0.5;
  const straight = (p.a + 2) % 4 === p.b;
  if (straight) {
    if (p.a === 3 || p.a === 1) {
      const s = p.a === 3 ? x : 16 - x;
      return { s, off: y - 8, nx: 0, ny: 1 };
    }
    const s = p.a === 0 ? y : 16 - y;
    return { s, off: x - 8, nx: 1, ny: 0 };
  }
  // Ống cong: tâm cung ở góc ô chung của hai cạnh.
  const [ax, ay] = MID[p.a], [bx, by] = MID[p.b];
  const cx = ax === 8 ? bx : ax, cy = ay === 8 ? by : ay;
  const dx = x - cx, dy = y - cy;
  const r = Math.hypot(dx, dy);
  if (r < 0.01) return null;
  const va = Math.atan2(ay - cy, ax - cx);
  let ang = Math.abs(Math.atan2(dy, dx) - va);
  if (ang > Math.PI) ang = 2 * Math.PI - ang;
  if (ang > Math.PI / 2 + 0.05) return null;
  return { s: (ang / (Math.PI / 2)) * 16, off: r - 8, nx: dx / r, ny: dy / r };
}

export function pathsOf(kind: PipeKind): PathDef[] {
  switch (kind) {
    case 'H': return [{ a: 3, b: 1 }];
    case 'V': return [{ a: 0, b: 2 }];
    case 'X': return [{ a: 3, b: 1 }, { a: 0, b: 2 }];
    case 'NE': return [{ a: 0, b: 1 }];
    case 'ES': return [{ a: 1, b: 2 }];
    case 'SW': return [{ a: 2, b: 3 }];
    case 'WN': return [{ a: 3, b: 0 }];
  }
}

const L = (() => { const v = [-0.35, -0.5, 0.8]; const n = Math.hypot(...v); return v.map((c) => c / n); })();

function shadeIdx(g: PixelGeo, R: number): number {
  const t = Math.max(-1, Math.min(1, g.off / R));
  const nz = Math.sqrt(Math.max(0, 1 - t * t));
  const b = g.nx * t * L[0]! + g.ny * t * L[1]! + nz * L[2]!;
  return b < 0.35 ? 1 : b < 0.6 ? 2 : b < 0.8 ? 3 : b < 0.93 ? 4 : 5;
}

interface Px { x: number; y: number; c: string }

/** Vẽ một đoạn ống (kim loại hoặc đồng) trong khoảng s ∈ [s0, s1]. */
function pipePixels(p: PathDef, pal: RGB[], s0: number, s1: number, flanges: number[][], channel: boolean): Px[] {
  const out: Px[] = [];
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const g = geo(p, x, y);
      if (!g || g.s < s0 || g.s > s1) continue;
      const fl = flanges.some(([f0, f1]) => g.s >= f0! && g.s < f1!);
      const R = fl ? 5 : 4;
      const a = Math.abs(g.off);
      if (a >= R) continue;
      let c: string;
      if (a >= R - 1) c = pal[0]!;
      else if (channel && a < 1 && !fl) c = CHANNEL[g.off < 0 ? 0 : 1]!;
      else c = pal[shadeIdx(g, R)]!;
      if (fl && a < R - 1 && a >= R - 2) c = pal[Math.min(5, shadeIdx(g, R) + 1)]!; // gờ sáng của khớp nối
      out.push({ x, y, c });
    }
  return out;
}

function put(ctx: CanvasRenderingContext2D, px: Px[], ox = 0, oy = 0): void {
  for (const p of px) {
    ctx.fillStyle = p.c;
    ctx.fillRect(ox + p.x, oy + p.y, 1, 1);
  }
}

function shadowOf(px: Px[]): HTMLCanvasElement {
  const [c, ctx] = canvas(T + 2, T + 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (const p of px) ctx.fillRect(p.x + 1, p.y + 1, 1, 1);
  return c;
}

export interface PipeArt {
  img: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
}

const pipeCache = new Map<PipeKind, PipeArt>();
export function pipeArt(kind: PipeKind): PipeArt {
  const hit = pipeCache.get(kind);
  if (hit) return hit;
  const [c, ctx] = canvas(T, T);
  const all: Px[] = [];
  const straight = kind === 'H' || kind === 'V' || kind === 'X';
  for (const p of pathsOf(kind)) {
    const fl = straight ? [[0, 1.5], [14.5, 16.1], [7, 9]] : [[0, 1.5], [14.5, 16.1]];
    const px = pipePixels(p, METAL, 0, 16, fl, true);
    all.push(...px);
    put(ctx, px);
  }
  if (!straight) {
    // Bu-lông ở khuỷu ống.
    const p = pathsOf(kind)[0]!;
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const g = geo(p, x, y);
        if (g && Math.abs(g.s - 8) < 0.9 && g.off > 2.5 && g.off < 3.5) {
          ctx.fillStyle = METAL[5]!;
          ctx.fillRect(x, y, 1, 1);
        }
      }
  }
  const art = { img: c, shadow: shadowOf(all) };
  pipeCache.set(kind, art);
  return art;
}

/** Danh sách pixel nước của một đường, có s tính từ cạnh nước vào. */
export interface WaterPx { x: number; y: number; s: number; tone: number }
const waterCache = new Map<string, WaterPx[]>();
export function waterPixels(kind: PipeKind | 'SRC' | 'DRN', axis: Dir, entry: Dir): WaterPx[] {
  const key = `${kind}:${axis}:${entry}`;
  const hit = waterCache.get(key);
  if (hit) return hit;
  let p: PathDef;
  if (kind === 'SRC' || kind === 'DRN') p = { a: entry, b: ((entry + 2) % 4) as Dir };
  else {
    const paths = pathsOf(kind);
    p = paths.find((q) => q.a === entry || q.b === entry) ?? paths[0]!;
  }
  const out: WaterPx[] = [];
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const g = geo(p, x, y);
      if (!g || Math.abs(g.off) >= 2.5) continue;
      const s = p.a === entry ? g.s : 16 - g.s;
      // 0,1: lõi nước; 2,3: kim loại ửng xanh hai bên lõi
      const tone = Math.abs(g.off) < 1 ? (g.off < 0 ? 0 : 1) : g.off < 0 ? 2 : 3;
      out.push({ x, y, s, tone });
    }
  waterCache.set(key, out);
  return out;
}

/* ---------- Nguồn (van đỏ) và đích (miệng xả) ---------- */
export function stubArt(dir: Dir, isSource: boolean): PipeArt {
  const [c, ctx] = canvas(T, T);
  // Đoạn ống đồng từ tâm ra cạnh `dir`.
  const p: PathDef = { a: ((dir + 2) % 4) as Dir, b: dir };
  const px = pipePixels(p, BRASS, 7, 16, [[14.5, 16.1]], true);
  put(ctx, px);
  const all = [...px];
  if (!isSource) {
    // Miệng xả: vành đồng tròn, lòng tối có song chắn.
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
        if (d > 6.2) continue;
        let col: string;
        if (d > 5.2) col = BRASS[0]!;
        else if (d > 4.2) col = BRASS[x + y < 15 ? 4 : 2]!;
        else col = (x + y) % 3 === 0 ? '#3a2a10' : '#0e0a05';
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
        all.push({ x, y, c: col });
      }
  }
  return { img: c, shadow: shadowOf(all) };
}

/** Bánh van đỏ, quay theo góc `ang`. */
export function drawWheel(ctx: CanvasRenderingContext2D, ox: number, oy: number, ang: number): void {
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const dx = x + 0.5 - 8, dy = y + 0.5 - 8;
      const d = Math.hypot(dx, dy);
      let col: string | null = null;
      if (d <= 6.5 && d > 5.5) col = '#5e0707';
      else if (d <= 5.5 && d > 4.3) col = dx + dy < -1 ? '#ff8a78' : dx + dy < 3 ? '#e0322b' : '#9e1010';
      else if (d <= 1.6) col = d < 0.8 ? '#fff1a8' : '#e0b030';
      else if (d <= 4.3) {
        let a = Math.atan2(dy, dx) - ang;
        a = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
        if (a < 0.38 || a > Math.PI / 2 - 0.38) col = '#c41f1f';
      }
      if (col) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        if (d > 5.5) ctx.fillRect(ox + x + 1, oy + y + 1, 1, 1);
        ctx.fillStyle = col;
        ctx.fillRect(ox + x, oy + y, 1, 1);
      }
    }
}

/* ---------- Ô chặn ---------- */
let blockCache: HTMLCanvasElement | null = null;
export function blockArt(): HTMLCanvasElement {
  if (blockCache) return blockCache;
  const [c, ctx] = canvas(T, T);
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      let col = '#7b8894';
      if (x === 0 || y === 0 || x === 15 || y === 15) col = '#262e36';
      else if (x === 1 || y === 1) col = '#d2dbe3';
      else if (x === 14 || y === 14) col = '#48525c';
      else if (x === y || x === 15 - y) col = '#66727d';
      else if ((x + y * 3) % 7 === 0) col = '#8592a0';
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  for (const [rx, ry] of [[3, 3], [11, 3], [3, 11], [11, 11]] as const) {
    ctx.fillStyle = '#eef3f6'; ctx.fillRect(rx, ry, 1, 1);
    ctx.fillStyle = '#aab6c1'; ctx.fillRect(rx + 1, ry, 1, 1); ctx.fillRect(rx, ry + 1, 1, 1);
    ctx.fillStyle = '#39424b'; ctx.fillRect(rx + 1, ry + 1, 1, 1);
  }
  blockCache = c;
  return c;
}

/* ---------- Nền ô cờ theo màn ---------- */
export interface Theme { name: string; panel: string; panelHi: string; panelLo: string }
export const THEMES: Theme[] = [
  { name: 'blue', panel: '#2f6fc0', panelHi: '#7fb4f0', panelLo: '#123a73' },
  { name: 'pink', panel: '#2f6fc0', panelHi: '#7fb4f0', panelLo: '#123a73' },
  { name: 'stone', panel: '#2f6fc0', panelHi: '#7fb4f0', panelLo: '#123a73' },
  { name: 'grass', panel: '#2f6fc0', panelHi: '#7fb4f0', panelLo: '#123a73' },
  { name: 'dirt', panel: '#2f6fc0', panelHi: '#7fb4f0', panelLo: '#123a73' },
];

const hash = (x: number, y: number, k: number) => {
  let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const bgCache = new Map<string, HTMLCanvasElement>();
/** variant 0 = ô nổi, 1 = ô chìm. */
export function bgTile(theme: number, variant: 0 | 1): HTMLCanvasElement {
  const key = `${theme}:${variant}`;
  const hit = bgCache.get(key);
  if (hit) return hit;
  const [c, ctx] = canvas(T, T);
  const name = THEMES[theme % THEMES.length]!.name;
  const P: Record<string, [string, string, string, string]> = {
    // [nền ô nổi, sáng, tối, nền ô chìm]
    blue: ['#1d63b4', '#6aa8ec', '#0b2f63', '#0d3a74'],
    pink: ['#c3407f', '#f08cba', '#7a1c4c', '#d891b4'],
    stone: ['#bcc3b4', '#eef1e8', '#7b8475', '#a6ae9e'],
    grass: ['#3aa246', '#64c86a', '#1f6d2a', '#2a8536'],
    dirt: ['#a46a36', '#d29a5c', '#62391a', '#c48d4e'],
  };
  const [base, hi, lo, sunk] = P[name]!;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      let col: string;
      const r = hash(x, y, theme * 7 + variant);
      if (variant === 0) {
        const corner = (x < 2 && y < 2 && x + y < 2) || (x > 13 && y > 13 && x + y > 28) || (x > 13 && y < 2 && x - y > 13) || (x < 2 && y > 13 && y - x > 13);
        if (corner) col = sunk;
        else if (x === 0 || y === 0) col = hi;
        else if (x === 15 || y === 15) col = lo;
        else if (x === 1 && y < 14) col = hi;
        else col = base;
        if (name === 'grass' && col === base && (y + Math.abs(((x % 6) - 3))) % 4 === 0) col = '#55bb5d';
        if (name === 'dirt' && col === base && r < 0.18) col = r < 0.09 ? '#7e4c22' : '#c48a50';
        if (name === 'blue' && col === base && x + y > 4 && x + y < 9) col = '#3478c8';
        if (name === 'stone' && col === base && r < 0.06) col = '#d2d8cb';
      } else {
        col = sunk;
        if (name === 'grass' && (y + Math.abs(((x % 6) - 3))) % 4 === 0) col = '#33943f';
        if (name === 'dirt' && r < 0.2) col = r < 0.1 ? '#a8723c' : '#dba868';
        if (name === 'blue' && (x + y) % 2 === 0 && r < 0.15) col = '#123f7c';
        if (name === 'stone' && (x === 0 || y === 0)) col = '#8f9888';
        if (name === 'pink' && r < 0.08) col = '#e2a2c1';
      }
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  bgCache.set(key, c);
  return c;
}

/* ---------- Giọt nước (linh vật) ---------- */
export type Mood = 'calm' | 'worried' | 'happy' | 'sad' | 'blink';
export function drawDrop(ctx: CanvasRenderingContext2D, ox: number, oy: number, mood: Mood, bob: number): void {
  const W = 16, H = 20;
  const inside = (x: number, y: number) => {
    const cx = x + 0.5, cy = y + 0.5;
    if (Math.hypot(cx - 8, cy - 13) <= 6.5) return true;
    return cy >= 1.5 && cy < 13 && Math.abs(cx - 8) <= (cy - 1.5) * 0.56;
  };
  oy += bob;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!inside(x, y)) continue;
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      let col = edge ? '#0b2f5c' : '#36b6ea';
      if (!edge) {
        const t = (x - 8) * 0.6 + (y - 12) * 0.8;
        col = t < -5 ? '#bff4ff' : t < -2 ? '#7ddcf8' : t < 3 ? '#36b6ea' : '#1f86c4';
      }
      ctx.fillStyle = col;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  const px = (x: number, y: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, 1, 1); };
  // Mắt
  for (const ex of [5, 10]) {
    if (mood === 'blink' || mood === 'happy') {
      px(ex - 1, 11, '#0b2f5c'); px(ex, mood === 'happy' ? 10 : 11, '#0b2f5c'); px(ex + 1, 11, '#0b2f5c');
    } else {
      for (let dy = 0; dy < 3; dy++) { px(ex, 10 + dy, '#ffffff'); px(ex + 1, 10 + dy, '#ffffff'); }
      const look = mood === 'worried' ? 0 : 1;
      px(ex + look, 11, '#0b2f5c'); px(ex + look, 12, '#0b2f5c');
      if (mood === 'worried') { px(ex - (ex === 5 ? 0 : -1), 8, '#0b2f5c'); }
    }
  }
  // Miệng
  if (mood === 'calm' || mood === 'blink' || mood === 'happy') {
    px(6, 15, '#0b2f5c'); px(7, 16, '#0b2f5c'); px(8, 16, '#0b2f5c'); px(9, 15, '#0b2f5c');
    if (mood === 'happy') { px(7, 15, '#ff7fa0'); px(8, 15, '#ff7fa0'); }
  } else if (mood === 'worried') {
    px(7, 15, '#0b2f5c'); px(8, 15, '#0b2f5c'); px(7, 16, '#0b2f5c'); px(8, 16, '#0b2f5c');
  } else {
    px(6, 16, '#0b2f5c'); px(7, 15, '#0b2f5c'); px(8, 15, '#0b2f5c'); px(9, 16, '#0b2f5c');
    px(11, 13, '#bff4ff'); px(11, 14, '#7ddcf8');
  }
}
