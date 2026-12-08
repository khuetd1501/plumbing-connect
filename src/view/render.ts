import { COLS, ROWS, TILE_LEN } from '../core/config';
import type { Game } from '../core/game';
import { DX, DY, type Dir, type PipeKind, opp } from '../core/types';
import { Art, WATER } from '../art2/art2';
import { drawDrop, type Mood } from './art';
import { drawText, textWidth } from './font';
import { t } from '../i18n';
import { drawTap } from '../art2/ends';

export const T = 24;
export const W = 228;
export const H = 284;
export const BX = 0;
export const BY = 40;
export const SX = BX + COLS * T; // 192
const BOT = BY + ROWS * T; // 232
export const PAUSE_BTN = { x: 6, y: BOT + 8, w: 36, h: 36 };
export const FAST_BTN = { x: 50, y: BOT + 8, w: W - 56, h: 36 };
const THEMES = ['blue', 'pink', 'stone', 'grass', 'dirt'];
const U = T / TILE_LEN; // đổi đơn vị lõi (16/ô) sang pixel

interface Particle { x: number; y: number; vx: number; vy: number; life: number; c: string; g: number }
interface Pop { x: number; y: number; t0: number }

export class Renderer {
  readonly art = new Art(T);
  private cache = new Map<string, HTMLCanvasElement>();
  particles: Particle[] = [];
  pops: Pop[] = [];
  hover: { x: number; y: number } | null = null;
  preview = true;
  fastHeld = false;
  paused = false;
  private wheelAng = 0;
  private lastNow = 0;
  private shake = 0;

  constructor(private ctx: CanvasRenderingContext2D) {}

  private img(key: string, make: () => HTMLCanvasElement): HTMLCanvasElement {
    let c = this.cache.get(key);
    if (!c) { c = make(); this.cache.set(key, c); }
    return c;
  }
  pipeImg(k: PipeKind) { return this.img('p' + k, () => this.art.pipe(k)); }

  pop(x: number, y: number, now: number): void { this.pops.push({ x, y, t0: now }); }
  shakeFor(s: number): void { this.shake = s; }

  burst(x: number, y: number, n: number, colors: string[], speed: number, grav: number, life = 0.6): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, life, c: colors[i % colors.length]!, g: grav });
    }
  }
  private spray(x: number, y: number, dir: Dir): void {
    for (let i = 0; i < 4; i++) {
      const spread = (Math.random() - 0.5) * 45, v = 60 + Math.random() * 60;
      this.particles.push({
        x, y, vx: DX[dir] * v + (DX[dir] === 0 ? spread : 0), vy: DY[dir] * v + (DY[dir] === 0 ? spread : 0) - 15,
        life: 0.7, c: [WATER.core[1]!, WATER.core[0]!, WATER.core[2]!, '#ffffff'][i]!, g: 180,
      });
    }
  }

  draw(g: Game, now: number): void {
    const dt = this.lastNow ? Math.min(0.1, (now - this.lastNow) / 1000) : 0;
    this.lastNow = now;
    const ctx = this.ctx;
    const theme = THEMES[g.rules.theme >= 0 ? g.rules.theme : (g.level - 1) % THEMES.length]!;
    ctx.save();
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      ctx.translate(Math.round((Math.random() - 0.5) * 3), Math.round((Math.random() - 0.5) * 3));
    }
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) {
        const v = ((x + y) % 2) as 0 | 1;
        ctx.drawImage(this.img(`bg${theme}${v}`, () => this.art.bg(theme, v)), BX + x * T, BY + y * T);
      }
    if (g.head && !this.paused) this.wheelAng += dt * (g.fast ? 14 : 4);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) this.drawCell(g, x, y, now);
    if (this.hover && this.preview && !this.paused && (g.phase === 'play' || g.phase === 'ready')) {
      const { x, y } = this.hover;
      const c = g.cell(x, y);
      if (c && (c.t === 'empty' || (c.t === 'pipe' && c.water.length === 0))) {
        ctx.globalAlpha = 0.45;
        ctx.drawImage(this.pipeImg(g.queue[0]!), BX + x * T, BY + y * T);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = Math.floor(now / 250) % 2 === 0 ? '#ffffff' : '#ffe066';
      ctx.lineWidth = 1;
      ctx.strokeRect(BX + x * T + 0.5, BY + y * T + 0.5, T - 1, T - 1);
    }
    if (g.leakAt && (g.phase === 'leak' || g.phase === 'over')) {
      const { x, y, dir } = g.leakAt;
      const ex = BX + x * T + T / 2 + (DX[dir] * T) / 2, ey = BY + y * T + T / 2 + (DY[dir] * T) / 2;
      if (g.phase === 'leak' && !this.paused) this.spray(ex, ey, dir);
      const r = Math.min(14, 3 + g.phaseTick * 0.35 + (g.phase === 'over' ? 14 : 0));
      ctx.fillStyle = 'rgba(80,210,245,0.55)';
      ctx.beginPath();
      ctx.ellipse(ex + DX[dir] * 6, ey + DY[dir] * 6, r, r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    this.drawParticles(dt);
    ctx.restore();
    this.drawTop(g);
    this.drawSide(g, now);
    this.drawBottom();
    this.drawBanner(g, now);
  }

  private drawCell(g: Game, x: number, y: number, now: number): void {
    const ctx = this.ctx, A = this.art;
    const c = g.cell(x, y)!;
    const ox = BX + x * T, oy = BY + y * T;
    const isHead = (w: unknown) => g.head !== null && g.head.flow === w;
    if (c.t === 'block') { ctx.drawImage(this.img('block', () => A.block()), ox, oy); return; }
    if (c.t === 'pipe') {
      const pop = this.pops.find((q) => q.x === x && q.y === y && now - q.t0 < 140);
      const grow = pop ? 2 : 0;
      ctx.drawImage(this.pipeImg(c.kind), ox - grow, oy - grow, T + grow * 2, T + grow * 2);
      for (const w of c.water) A.water(ctx, ox, oy, c.kind, w.entry, w.p * U, isHead(w));
      return;
    }
    if (c.t === 'source') {
      ctx.drawImage(this.img('src' + c.exit, () => A.source(c.exit)), ox, oy);
      for (const w of c.water) A.water(ctx, ox, oy, 'SRC', w.entry, w.p * U, isHead(w));
      A.wheel(ctx, ox, oy, this.wheelAng);
      return;
    }
    if (c.t === 'drain') {
      const flow = c.water.some((w) => w.p >= TILE_LEN / 2 - 0.01) ? 1 : 0;
      drawTap(ctx, ox, oy, c.entry === 3 ? 3 : 1, flow, now);
      if (c.water.length === 0 && Math.floor(now / 400) % 2 === 0) {
        // mũi tên nhỏ chỉ hướng nước vào
        const ax = ox + T / 2 + (DX[c.entry] * T) / 2, ay = oy + T / 2 + (DY[c.entry] * T) / 2;
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(ax - 1 - DX[c.entry] * 2, ay - 1 - DY[c.entry] * 2, 3, 3);
      }
    }
  }

  private drawParticles(dt: number): void {
    const ctx = this.ctx;
    for (const p of this.particles) {
      p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.y < H + 4);
    if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
  }

  private bevel(x: number, y: number, w: number, h: number, fill: string, hi: string, lo: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hi; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y, 1, h);
    ctx.fillStyle = lo; ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x + w - 1, y, 1, h);
  }

  private drawTop(g: Game): void {
    const ctx = this.ctx;
    this.bevel(0, 0, W, BY, '#2a64b4', '#8cc0f4', '#0d2f63');
    ctx.fillStyle = '#3a7ccc'; ctx.fillRect(1, 1, W - 2, 8);
    ctx.fillStyle = '#0d2f63'; ctx.fillRect(3, 20, W - 6, 1);
    ctx.fillStyle = '#5d9be0'; ctx.fillRect(3, 21, W - 6, 1);
    drawText(ctx, t('score'), 7, 7, '#cfe6ff');
    const sc = String(g.score);
    drawText(ctx, sc, W - 8 - textWidth(sc), 7);
    drawText(ctx, t('level') + ' ' + String(g.level).padStart(2, '0'), 7, 27);
    const more = `${g.need} ${t('more')}`;
    drawText(ctx, more, W - 8 - textWidth(more), 27, g.need === 0 ? '#9dffb0' : '#ffe066');
  }

  private drawSide(g: Game, now: number): void {
    const ctx = this.ctx;
    const sw = W - SX;
    this.bevel(SX, BY, sw, ROWS * T, '#1a4f96', '#6fa6e6', '#0a2550');
    for (let i = 0; i < 4; i++) {
      const sy = BY + 4 + (3 - i) * 28;
      const cur = i === 0;
      this.bevel(SX + 4, sy, 28, 28, cur ? '#9fd0ff' : '#0f3a75', cur ? '#e8f6ff' : '#0a2550', '#3f78c0');
      const k = g.queue[i];
      if (k) ctx.drawImage(this.pipeImg(k), SX + 6, sy + 2);
    }
    const ay = BY + 4 + 3 * 28 + 11;
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(SX + 1, ay, 1, 6); ctx.fillRect(SX + 2, ay + 1, 1, 4); ctx.fillRect(SX + 3, ay + 2, 1, 2);
    let mood: Mood = 'calm';
    const danger = g.phase === 'play' && g.countdown > 0 && g.countdown < g.countdownMax * 0.25;
    if (g.phase === 'clear') mood = 'happy';
    else if (g.phase === 'leak' || g.phase === 'over') mood = 'sad';
    else if (danger || (g.head && g.need > 0)) mood = 'worried';
    else if (Math.floor(now / 100) % 30 === 0) mood = 'blink';
    const bob = g.phase === 'clear' ? -Math.abs(Math.round(Math.sin(now / 90) * 2)) : Math.round(Math.sin(now / 400));
    drawDrop(ctx, SX + 10, BY + 122, mood, bob);
    const gx = SX + 6, gy = BY + 146, gw = 24, gh = 42;
    this.bevel(gx, gy, gw, gh, '#08203f', '#0a2550', '#6fa6e6');
    const frac = g.head || g.phase === 'leak' || g.phase === 'over' || g.phase === 'clear' ? 1 : 1 - g.countdown / g.countdownMax;
    const fh = Math.round((gh - 2) * frac);
    for (let yy = 0; yy < fh; yy++) {
      const t = yy / (gh - 2);
      ctx.fillStyle = t > 0.75 ? '#ff6b5a' : t > 0.5 ? '#ffd84a' : '#4fe08a';
      ctx.fillRect(gx + 1, gy + gh - 2 - yy, gw - 2, 1);
    }
    if (fh > 0) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(gx + 3, gy + gh - 1 - fh, 2, fh); }
  }

  private drawBottom(): void {
    const ctx = this.ctx;
    this.bevel(0, BOT, W, H - BOT, '#123a73', '#3f78c0', '#071a38');
    const p = PAUSE_BTN;
    this.bevel(p.x, p.y, p.w, p.h, this.paused ? '#ffe066' : '#2a64b4', '#8cc0f4', '#0a2550');
    ctx.fillStyle = this.paused ? '#123a73' : '#ffffff';
    if (this.paused) { for (let i = 0; i < 9; i++) ctx.fillRect(p.x + 13 + i, p.y + 9 + i, 1, 18 - i * 2); }
    else { ctx.fillRect(p.x + 11, p.y + 10, 5, 16); ctx.fillRect(p.x + 20, p.y + 10, 5, 16); }
    const f = FAST_BTN, on = this.fastHeld, d = on ? 1 : 0;
    this.bevel(f.x, f.y + d, f.w, f.h - d, on ? '#2fbde6' : '#c0392b', on ? '#c9fbff' : '#ff8a78', on ? '#0b5f8a' : '#5e0707');
    const ix = f.x + f.w / 2 - 30, iy = f.y + 11 + d;
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 2; k++) for (let i = 0; i < 7; i++) ctx.fillRect(ix + k * 9 + i, iy + i, 1, 14 - i * 2);
    const lab = document.createElement('canvas');
    // chữ FAST phóng ×2
    lab.width = 30; lab.height = 9;
    const ft = t('fast');
    lab.width = textWidth(ft) + 2;
    drawText(lab.getContext('2d')!, ft, 0, 0, '#ffffff', on ? '#0b5f8a' : '#5e0707');
    ctx.drawImage(lab, ix + 24, iy, lab.width * 2, 18);
  }

  private drawBanner(g: Game, now: number): void {
    let text = '', sub = '';
    void now;
    const lv = t('level') + ' ' + String(g.level).padStart(2, '0');
    if (g.phase === 'ready') text = g.phaseTick < 20 ? lv : t('go');
    else if (g.phase === 'clear') { text = t('clear'); sub = lv; }
    if (!text || this.paused) return;
    const ctx = this.ctx;
    const hasSub = !!sub;
    const h = hasSub ? 48 : 34;
    const y = BY + (ROWS * T) / 2 - h / 2;
    this.bevel(8, y, SX - 16, h, '#2a64b4', '#8cc0f4', '#0d2f63');
    const lab = document.createElement('canvas');
    lab.width = textWidth(text) + 2; lab.height = 16;
    drawText(lab.getContext('2d')!, text, 0, 7);
    ctx.drawImage(lab, SX / 2 - lab.width, y - 7, lab.width * 2, 32);
    if (sub) drawText(ctx, sub, SX / 2 - textWidth(sub) / 2, y + 35, '#ffe066');
  }
}

export { opp };
