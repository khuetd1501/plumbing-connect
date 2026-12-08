// Màn hình chính và các menu — cùng phong cách pixel 24px.
import { type CustomConfig } from '../core/config';
import { getLang, t } from '../i18n';
import type { ScoreRow, Settings } from '../store';
import { drawDrop } from './art';
import { drawText, drawTextScaled, textWidth } from './font';
import { H, W } from './render';
import { Art } from '../art2/art2';

export interface Btn { x: number; y: number; w: number; h: number; act: () => void; hold?: boolean }
type Icon = 'play' | 'plus' | 'sliders' | 'trophy' | 'gear' | 'help' | 'back' | 'home' | 'redo' | 'none';

const ICONS: Record<Exclude<Icon, 'none'>, string[]> = {
  play: ['100000', '111000', '111110', '111111', '111110', '111000', '100000'],
  plus: ['001100', '001100', '111111', '111111', '001100', '001100', '000000'],
  sliders: ['010000', '111111', '010000', '000010', '111111', '000010', '000000'],
  trophy: ['111111', '111111', '011110', '001100', '001100', '011110', '000000'],
  gear: ['010010', '111111', '110011', '110011', '111111', '010010', '000000'],
  help: ['011110', '110011', '000110', '001100', '000000', '001100', '000000'],
  back: ['000100', '001100', '011111', '111111', '011111', '001100', '000100'],
  home: ['001100', '011110', '111111', '011110', '010010', '010010', '000000'],
  redo: ['011110', '100001', '100111', '100011', '100000', '011110', '000000'],
};

export class Screens {
  btns: Btn[] = [];
  private art = new Art(24);
  private cache = new Map<string, HTMLCanvasElement>();
  confirmClear = false;

  constructor(private ctx: CanvasRenderingContext2D) {}

  private c(key: string, f: () => HTMLCanvasElement) {
    let v = this.cache.get(key);
    if (!v) { v = f(); this.cache.set(key, v); }
    return v;
  }

  bevel(x: number, y: number, w: number, h: number, fill: string, hi: string, lo: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = hi; ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y, 1, h);
    ctx.fillStyle = lo; ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x + w - 1, y, 1, h);
  }

  private icon(x: number, y: number, ic: Icon, col: string): void {
    if (ic === 'none') return;
    const ctx = this.ctx;
    const rows = ICONS[ic];
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < 6; c++) if (rows[r]![c] === '1') {
      ctx.fillStyle = 'rgba(0,10,30,0.6)'; ctx.fillRect(x + c + 1, y + r + 1, 1, 1);
    }
    ctx.fillStyle = col;
    for (let r = 0; r < rows.length; r++) for (let c = 0; c < 6; c++) if (rows[r]![c] === '1') ctx.fillRect(x + c, y + r, 1, 1);
  }

  button(x: number, y: number, w: number, h: number, label: string, act: () => void,
    o: { style?: 'red' | 'blue' | 'off' | 'light'; icon?: Icon; sub?: string } = {}): void {
    const st = o.style ?? 'blue';
    const pal = {
      red: ['#c0392b', '#ff8a78', '#5e0707', '#5e0707'],
      blue: ['#2a64b4', '#8cc0f4', '#0d2f63', '#0a1a33'],
      off: ['#3a4a5e', '#5b6c80', '#1d2733', '#121820'],
      light: ['#9fd0ff', '#e8f6ff', '#3f78c0', '#3f78c0'],
    }[st];
    this.bevel(x, y, w, h, pal[0]!, pal[1]!, pal[2]!);
    this.ctx.fillStyle = 'rgba(255,255,255,0.12)';
    this.ctx.fillRect(x + 1, y + 1, w - 2, Math.floor(h / 2) - 1);
    const txtCol = st === 'off' ? '#8b9bb0' : st === 'light' ? '#0d2f63' : '#ffffff';
    const sh = st === 'light' ? null : pal[3]!;
    const ty = y + Math.round((h - 7) / 2);
    if (o.icon && o.icon !== 'none') {
      this.icon(x + 8, ty, o.icon, st === 'off' ? '#8b9bb0' : '#ffe066');
      drawText(this.ctx, label, x + 22, ty, txtCol, sh);
    } else drawText(this.ctx, label, x + Math.round((w - textWidth(label)) / 2), ty, txtCol, sh);
    if (o.sub) drawText(this.ctx, o.sub, x + w - 6 - textWidth(o.sub), ty, st === 'off' ? '#8b9bb0' : '#ffe066', sh);
    if (st !== 'off') this.btns.push({ x, y, w, h, act });
  }

  /** Nền động: bàn cờ xanh trôi chéo + lớp phủ tối. */
  background(now: number, theme = 'blue'): void {
    const ctx = this.ctx;
    const off = Math.floor(now / 80) % 48;
    for (let y = -1; y < 13; y++)
      for (let x = -1; x < 11; x++) {
        const v = (((x + y) % 2) + 2) % 2 as 0 | 1;
        ctx.drawImage(this.c('bg' + theme + v, () => this.art.bg(theme, v)), x * 24 + (off % 24) - 0, y * 24 + (off % 24));
      }
    ctx.fillStyle = 'rgba(6,16,36,0.55)';
    ctx.fillRect(0, 0, W, H);
  }

  /** Ống chạy ngang có nước chảy vòng lặp (trang trí). */
  private pipeRow(y: number, now: number): void {
    const ctx = this.ctx, A = this.art;
    const n = Math.ceil(W / 24);
    const ox = Math.floor((W - n * 24) / 2);
    const cycle = 9000, tt = (now % cycle) / cycle; // 0..1
    const front = tt * (n + 1) * 24;
    for (let i = 0; i < n; i++) {
      const x = ox + i * 24;
      if (i === 0) {
        ctx.drawImage(this.c('src1', () => A.source(1)), x, y);
        A.water(ctx, x, y, 'SRC', 3, Math.min(24, front + 12), false);
        A.wheel(ctx, x, y, now / 300);
      } else if (i === n - 1) {
        ctx.drawImage(this.c('drn3', () => A.drain(3)), x, y);
        const p = front - i * 24 + 12;
        if (p > 0) A.water(ctx, x, y, 'DRN', 3, p, true);
      } else {
        const k = i === 3 ? 'X' : 'H';
        ctx.drawImage(this.c('p' + k, () => A.pipe(k)), x, y);
        const p = front - i * 24 + 12;
        if (p > 0) A.water(ctx, x, y, k, 3, Math.min(24, p), p < 24);
      }
    }
  }

  private title(text: string, y = 16): void {
    drawTextScaled(this.ctx, text, Math.round((W - textWidth(text) * 2) / 2), y, 2, '#ffffff', '#0a1a33');
  }

  /* ---------------- Các màn ---------------- */

  menu(now: number, save: { level: number; custom: boolean } | null, a: {
    cont: () => void; play: () => void; custom: () => void; scores: () => void; settings: () => void; howto: () => void; lang: () => void;
  }): void {
    this.btns = [];
    this.background(now);
    const ctx = this.ctx;
    // Logo: tấm kim loại + chữ to
    this.bevel(10, 16, W - 20, 76, '#1a4f96', '#8cc0f4', '#071a38');
    ctx.fillStyle = '#2a64b4'; ctx.fillRect(11, 17, W - 22, 30);
    for (const [bx, by] of [[14, 20], [W - 17, 20], [14, 87], [W - 17, 87]] as const) {
      ctx.fillStyle = '#c8d2db'; ctx.fillRect(bx, by, 2, 2); ctx.fillStyle = '#0a1a33'; ctx.fillRect(bx + 1, by + 1, 1, 1);
    }
    drawTextScaled(ctx, 'PLUMBING', Math.round((W - textWidth('PLUMBING') * 3) / 2), 24, 3, '#ffffff', '#0a1a33');
    drawTextScaled(ctx, 'CONNECT', Math.round((W - textWidth('CONNECT') * 3) / 2), 51, 3, '#ffe066', '#5e3a00');
    const tag = t('tagline');
    drawText(ctx, tag, Math.round((W - textWidth(tag)) / 2), 80, '#9fd0ff', '#071a38');
    this.pipeRow(95, now);
    // Linh vật ngồi trên ống
    drawDrop(ctx, W - 44, 83 + Math.round(Math.sin(now / 400)), Math.floor(now / 100) % 30 === 0 ? 'blink' : 'happy', 0);
    // Nút
    const bx = 34, bw = W - 68, bh = 22;
    let y = 126;
    const lv = save ? `${t('level')} ${String(save.level).padStart(2, '0')}` : '';
    this.button(bx, y, bw, bh, t('continue'), a.cont, { style: save ? 'blue' : 'off', icon: 'play', sub: save ? lv : '' }); y += 26;
    this.button(bx, y, bw, bh, t('newGame'), a.play, { style: 'red', icon: 'plus' }); y += 26;
    this.button(bx, y, bw, bh, t('custom'), a.custom, { icon: 'sliders' }); y += 26;
    this.button(bx, y, bw, bh, t('scores'), a.scores, { icon: 'trophy' }); y += 26;
    this.button(bx, y, bw, bh, t('settings'), a.settings, { icon: 'gear' }); y += 26;
    this.button(bx, y, bw, bh, t('howto'), a.howto, { icon: 'help' });
    // Đổi ngôn ngữ nhanh
    const en = getLang() === 'en';
    this.button(W - 52, 2, 22, 12, 'EN', a.lang, { style: en ? 'light' : 'blue' });
    this.button(W - 28, 2, 22, 12, 'VI', a.lang, { style: en ? 'blue' : 'light' });
    drawText(ctx, 'V0.3', 6, 4, '#5b7aa8', null);
  }

  private panel(y: number, h: number): void {
    this.bevel(8, y, W - 16, h, '#123a73', '#3f78c0', '#071a38');
  }

  custom(now: number, c: CustomConfig, set: (c: CustomConfig) => void, back: () => void, start: () => void): void {
    this.btns = [];
    this.background(now);
    this.title(t('custom'), 22);
    this.panel(40, 186);
    const themes = t('themes') as readonly string[];
    const rows: [string, string, () => void, () => void][] = [
      [t('wait'), `${c.wait}S`, () => set({ ...c, wait: Math.max(10, c.wait - 10) }), () => set({ ...c, wait: Math.min(300, c.wait + 10) })],
      [t('speed'), `${c.sec}S`, () => set({ ...c, sec: Math.max(1, c.sec - 1) }), () => set({ ...c, sec: Math.min(30, c.sec + 1) })],
      [t('pipes'), `${c.need}`, () => set({ ...c, need: Math.max(1, c.need - 1) }), () => set({ ...c, need: Math.min(30, c.need + 1) })],
      [t('blocks'), `${c.blocks}`, () => set({ ...c, blocks: Math.max(0, c.blocks - 1) }), () => set({ ...c, blocks: Math.min(12, c.blocks + 1) })],
      [t('theme'), c.theme < 0 ? t('auto') : themes[c.theme]!, () => set({ ...c, theme: c.theme <= -1 ? 4 : c.theme - 1 }), () => set({ ...c, theme: c.theme >= 4 ? -1 : c.theme + 1 })],
      [t('ramp'), c.ramp ? t('on') : t('off'), () => set({ ...c, ramp: !c.ramp }), () => set({ ...c, ramp: !c.ramp })],
    ];
    rows.forEach(([label, val, dec, inc], i) => {
      const y = 48 + i * 29;
      drawText(this.ctx, label, 16, y + 3, '#cfe6ff');
      this.button(W - 108, y + 11, 18, 16, '<', dec);
      this.bevel(W - 88, y + 11, 56, 16, '#08203f', '#0a2550', '#3f78c0');
      drawText(this.ctx, val, W - 60 - Math.round(textWidth(val) / 2), y + 16, '#ffe066');
      this.button(W - 30, y + 11, 18, 16, '>', inc);
      if (i < rows.length - 1) { this.ctx.fillStyle = '#0a2550'; this.ctx.fillRect(14, y + 28, W - 28, 1); }
    });
    // Tóm tắt nhịp màn 1
    const sum = `${t('level')} 1: ${c.wait}S + ${c.sec}S × ${c.need}`;
    drawText(this.ctx, sum, Math.round((W - textWidth(sum)) / 2), 234, '#9fd0ff');
    this.button(12, H - 34, 92, 24, t('back'), back, { icon: 'back' });
    this.button(W - 116, H - 34, 104, 24, t('start'), start, { style: 'red', icon: 'play' });
  }

  scores(now: number, list: ScoreRow[], back: () => void): void {
    this.btns = [];
    this.background(now);
    this.title(t('scores'), 22);
    this.panel(40, 196);
    const ctx = this.ctx;
    if (list.length === 0) {
      const s = t('noScores');
      drawText(ctx, s, Math.round((W - textWidth(s)) / 2), 130, '#9fd0ff');
    }
    list.forEach((r, i) => {
      const y = 50 + i * 23;
      if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(10, y - 6, W - 20, 21); }
      const medal = ['#ffd84a', '#d5dde5', '#d08a4a'][i];
      if (medal) { ctx.fillStyle = medal; ctx.fillRect(16, y - 1, 9, 9); ctx.fillStyle = '#0a1a33'; ctx.fillRect(16, y + 8, 9, 1); }
      drawText(ctx, String(i + 1), 18, y, medal ? '#0a1a33' : '#9fd0ff', null);
      const sc = String(r.score);
      drawText(ctx, sc, 34, y, '#ffffff');
      const lv = `${t('level')} ${String(r.level).padStart(2, '0')}`;
      drawText(ctx, lv, 100, y, '#cfe6ff');
      drawText(ctx, r.custom ? 'C' : r.date, W - 16 - textWidth(r.custom ? 'C' : r.date), y, r.custom ? '#ffe066' : '#5b7aa8');
    });
    this.button(12, H - 34, 92, 24, t('back'), back, { icon: 'back' });
  }

  settings(now: number, s: Settings, a: { sound: () => void; lang: () => void; preview: () => void; clear: () => void; back: () => void }): void {
    this.btns = [];
    this.background(now);
    this.title(t('settings'), 22);
    this.panel(40, 160);
    const rows: [string, string, () => void, boolean][] = [
      [t('sound'), s.sound ? t('on') : t('off'), a.sound, s.sound],
      [t('language'), t('langName'), a.lang, true],
      [t('cursor'), s.preview ? t('on') : t('off'), a.preview, s.preview],
    ];
    rows.forEach(([label, val, act, on], i) => {
      const y = 50 + i * 34;
      drawText(this.ctx, label, 16, y + 8, '#cfe6ff');
      this.button(W - 100, y, 86, 22, val, act, { style: on ? 'light' : 'blue' });
    });
    this.button(16, 50 + 3 * 34 + 8, W - 32, 22, this.confirmClear ? t('sure') : t('resetScores'), a.clear, { style: 'red' });
    this.button(12, H - 34, 92, 24, t('back'), a.back, { icon: 'back' });
  }

  howto(now: number, back: () => void): void {
    this.btns = [];
    this.background(now);
    this.title(t('howto'), 22);
    this.panel(40, 200);
    const ctx = this.ctx, A = this.art;
    // Minh họa: van → ống → cút → miệng xả, nước chảy dần
    const y0 = 48, x0 = Math.round((W - 4 * 24) / 2);
    const tt = (now % 6000) / 6000 * 4 * 24;
    ctx.drawImage(this.c('src1', () => A.source(1)), x0, y0); A.water(ctx, x0, y0, 'SRC', 3, Math.min(24, tt + 12), false); A.wheel(ctx, x0, y0, now / 300);
    ctx.drawImage(this.c('pH', () => A.pipe('H')), x0 + 24, y0); if (tt > 12) A.water(ctx, x0 + 24, y0, 'H', 3, Math.min(24, tt - 12), tt < 36);
    ctx.drawImage(this.c('pH', () => A.pipe('H')), x0 + 48, y0); if (tt > 36) A.water(ctx, x0 + 48, y0, 'H', 3, Math.min(24, tt - 36), tt < 60);
    ctx.drawImage(this.c('drn3', () => A.drain(3)), x0 + 72, y0); if (tt > 60) A.water(ctx, x0 + 72, y0, 'DRN', 3, tt - 60, true);
    const lines = t('how') as readonly string[];
    lines.forEach((ln, i) => drawText(ctx, ln, 18, 84 + i * 11, '#ffffff'));
    this.button(12, H - 34, 92, 24, t('back'), back, { icon: 'back' });
  }

  /** Lớp phủ giữa ván: tạm dừng. */
  pause(a: { resume: () => void; restart: () => void; menu: () => void }): void {
    this.btns = [];
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,12,28,0.7)'; ctx.fillRect(0, 0, W, H);
    this.bevel(24, 70, W - 48, 136, '#1a4f96', '#8cc0f4', '#071a38');
    const s = t('paused');
    drawTextScaled(ctx, s, Math.round((W - textWidth(s) * 2) / 2), 92, 2);
    this.button(36, 108, W - 72, 24, t('resume'), a.resume, { style: 'red', icon: 'play' });
    this.button(36, 138, W - 72, 24, t('restart'), a.restart, { icon: 'redo' });
    this.button(36, 168, W - 72, 24, t('menu'), a.menu, { icon: 'home' });
  }

  over(now: number, score: number, level: number, best: boolean, a: { again: () => void; menu: () => void }): void {
    this.btns = [];
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(4,12,28,0.7)'; ctx.fillRect(0, 0, W, H);
    this.bevel(20, 50, W - 40, 176, '#1a4f96', '#8cc0f4', '#071a38');
    const s = t('gameOver');
    drawTextScaled(ctx, s, Math.round((W - textWidth(s) * 2) / 2), 68, 2, '#ff8a78', '#3a0404');
    drawDrop(ctx, W / 2 - 8, 90, 'sad', 0);
    const sc = String(score);
    drawTextScaled(ctx, sc, Math.round((W - textWidth(sc) * 2) / 2), 116, 2, '#ffffff');
    const lv = `${t('level')} ${String(level).padStart(2, '0')}`;
    drawText(ctx, lv, Math.round((W - textWidth(lv)) / 2), 140, '#cfe6ff');
    if (best && Math.floor(now / 400) % 2 === 0) {
      const b = t('newBest');
      drawText(ctx, b, Math.round((W - textWidth(b)) / 2), 156, '#ffe066');
    }
    this.button(32, 172, W - 64, 22, t('playAgain'), a.again, { style: 'red', icon: 'redo' });
    this.button(32, 198, W - 64, 22, t('menu'), a.menu, { icon: 'home' });
  }
}
