// Chế độ demo cho ảnh chụp kiểm tra: ?demo=<số bước>  — tự đặt một đường ống từ nguồn tới đích.
import { COLS, ROWS } from './core/config';
import type { Game } from './core/game';
import { DX, DY, type Dir, type PipeKind, opp } from './core/types';

const KIND: Record<string, PipeKind> = { '13': 'H', '31': 'H', '02': 'V', '20': 'V', '01': 'NE', '10': 'NE', '12': 'ES', '21': 'ES', '23': 'SW', '32': 'SW', '30': 'WN', '03': 'WN' };

export function autoRoute(g: Game): void {
  const idx = (t: string) => g.grid.findIndex((c) => c.t === t);
  const si = idx('source'), di = idx('drain');
  const src = g.grid[si] as { exit: Dir }, dr = g.grid[di] as { entry: Dir };
  const sx = (si % COLS) + DX[src.exit], sy = Math.floor(si / COLS) + DY[src.exit];
  const tx = (di % COLS) + DX[dr.entry], ty = Math.floor(di / COLS) + DY[dr.entry];
  // BFS tìm đường dài nhất có thể đơn giản: thử DFS giới hạn để đủ số ống yêu cầu.
  const free = (x: number, y: number) => g.cell(x, y)?.t === 'empty';
  let best: [number, number][] | null = null;
  const path: [number, number][] = [[sx, sy]];
  const seen = new Set([sy * COLS + sx]);
  const need = g.need;
  let budget = 200000;
  const dfs = (x: number, y: number): boolean => {
    if (--budget < 0) return false;
    if (x === tx && y === ty && path.length >= need) { best = path.slice(); return true; }
    for (const d of [0, 1, 2, 3] as Dir[]) {
      const nx = x + DX[d], ny = y + DY[d];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || seen.has(ny * COLS + nx) || !free(nx, ny)) continue;
      seen.add(ny * COLS + nx); path.push([nx, ny]);
      if (dfs(nx, ny)) return true;
      seen.delete(ny * COLS + nx); path.pop();
    }
    return false;
  };
  dfs(sx, sy);
  if (!best) return;
  const p = best as [number, number][];
  let entry = opp(src.exit);
  for (let i = 0; i < p.length; i++) {
    const [x, y] = p[i]!;
    let exit: Dir;
    if (i + 1 < p.length) {
      const [nx, ny] = p[i + 1]!;
      exit = (nx > x ? 1 : nx < x ? 3 : ny > y ? 2 : 0) as Dir;
    } else exit = opp(dr.entry);
    g.queue[0] = KIND[`${entry}${exit}`]!;
    g.tap(x, y);
    entry = opp(exit);
  }
}
