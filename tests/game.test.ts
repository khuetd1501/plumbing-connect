import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { COLS, ROWS, TILE_LEN, flowSpeed, required } from '../src/core/config';
import { DX, DY, type Dir, type PipeKind, opp } from '../src/core/types';

function find(g: Game, t: string) {
  const i = g.grid.findIndex((c) => c.t === t);
  return { x: i % COLS, y: Math.floor(i / COLS), c: g.grid[i] as never as { exit: Dir; entry: Dir } };
}

describe('lõi game', () => {
  it('cùng seed cho cùng màn', () => {
    const a = new Game(42), b = new Game(42);
    expect(JSON.stringify(a.grid)).toBe(JSON.stringify(b.grid));
    expect(a.queue).toEqual(b.queue);
  });

  it('nguồn, đích và số ống yêu cầu hợp lệ', () => {
    for (let s = 1; s < 200; s++) {
      const g = new Game(s);
      const src = find(g, 'source'), dr = find(g, 'drain');
      expect(Math.abs(src.x - dr.x) + Math.abs(src.y - dr.y)).toBeGreaterThanOrEqual(4);
      const fx = src.x + DX[src.c.exit], fy = src.y + DY[src.c.exit];
      expect(fx >= 0 && fy >= 0 && fx < COLS && fy < ROWS).toBe(true);
      expect(g.need).toBe(required(1));
    }
  });

  it('nước chảy dần, không nhảy nguyên ô', () => {
    const g = new Game(7);
    const src = find(g, 'source');
    const e = src.c.exit;
    const kind: PipeKind = e === 0 || e === 2 ? 'V' : 'H';
    g.queue[0] = kind;
    g.tap(src.x + DX[e], src.y + DY[e]);
    while (g.phase !== 'play') g.step();
    while (g.countdown > 0) g.step();
    // Nước ra khỏi nguồn (nửa ô) rồi vào ống kế tiếp.
    const ticksHalf = Math.ceil(TILE_LEN / 2 / flowSpeed(1));
    for (let i = 0; i < ticksHalf + 4; i++) g.step();
    const pipe = g.cell(src.x + DX[e], src.y + DY[e]);
    expect(pipe?.t).toBe('pipe');
    const w = (pipe as { water: { entry: Dir; p: number }[] }).water[0];
    expect(w?.entry).toBe(opp(e));
    expect(w!.p).toBeGreaterThan(0);
    expect(w!.p).toBeLessThan(TILE_LEN);
  });

  it('không có ống thì tràn và thua', () => {
    const g = new Game(3);
    g.fast = true;
    for (let i = 0; i < 2000 && g.phase !== 'over'; i++) g.step();
    expect(g.phase).toBe('over');
  });

  it('không đặt được lên ống đã có nước', () => {
    const g = new Game(11);
    const src = find(g, 'source');
    const e = src.c.exit;
    g.queue[0] = e % 2 === 0 ? 'V' : 'H';
    const px = src.x + DX[e], py = src.y + DY[e];
    g.tap(px, py);
    g.fast = true;
    const has = () => ((g.cell(px, py) as { water: unknown[] }).water.length > 0);
    for (let i = 0; i < 500 && !has(); i++) g.step();
    expect(has()).toBe(true);
    const before = g.queue.slice();
    g.tap(px, py);
    expect(g.queue).toEqual(before);
  });
});

describe('đích (vòi)', () => {
  it('chỉ nhận ống vào từ Đông hoặc Tây', () => {
    for (let seed = 1; seed <= 200; seed++) for (const lv of [1, 5, 12]) {
      const g = new Game(seed, undefined, lv);
      const d = g.grid.find((c) => c.t === 'drain') as { entry: number };
      expect([1, 3]).toContain(d.entry);
    }
  });
});
