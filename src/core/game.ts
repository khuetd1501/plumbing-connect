import {
  BANNER_TICKS, COLS, FAST_SPEED, LEAK_TICKS, QUEUE_LEN, ROWS, SCORE, TILE_LEN,
  DEFAULT_RULES, type Rules,
} from './config';
import { Rng } from './rng';
import {
  type Cell, type Dir, DX, DY, type GameEvent, type Phase, type PipeKind, exitOf, opp,
} from './types';

/** Đầu nước đang chảy. */
interface Head {
  x: number;
  y: number;
  flow: { entry: Dir; p: number };
  len: number; // độ dài đường đi trong ô này
}

// Tỷ lệ theo game gốc: c.m() lấy abs(nextInt) % 9 đều nhau trên 9 ô trong pipetiles.png
// (4 cút, 2 ống ngang, 2 ống đứng, 1 ống chữ thập).
const KIND_WEIGHTS: readonly [PipeKind, number][] = [
  ['H', 2], ['V', 2], ['NE', 1], ['ES', 1], ['SW', 1], ['WN', 1], ['X', 1],
];

export class Game {
  readonly rng: Rng;
  grid: Cell[] = [];
  queue: PipeKind[] = [];
  level = 1;
  score = 0;
  need = 0; // số ống còn phải chảy qua
  phase: Phase = 'ready';
  phaseTick = 0; // số bước đã ở trong phase hiện tại
  countdown = 0; // bước còn lại trước khi nước chảy
  countdownMax = 1;
  tick = 0;
  fast = false;
  head: Head | null = null;
  leakAt: { x: number; y: number; dir: Dir } | null = null;
  events: GameEvent[] = [];

  constructor(seed: number, readonly rules: Rules = DEFAULT_RULES, level = 1, score = 0) {
    this.rng = new Rng(seed);
    this.score = score;
    this.startLevel(level);
  }

  cell(x: number, y: number): Cell | undefined {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return undefined;
    return this.grid[y * COLS + x];
  }

  private set(x: number, y: number, c: Cell): void {
    this.grid[y * COLS + x] = c;
  }

  private randKind(): PipeKind {
    let total = 0;
    for (const [, w] of KIND_WEIGHTS) total += w;
    let r = this.rng.int(total);
    for (const [k, w] of KIND_WEIGHTS) {
      if (r < w) return k;
      r -= w;
    }
    return 'H';
  }

  startLevel(level: number): void {
    this.level = level;
    this.need = this.rules.need(level);
    this.grid = Array.from({ length: COLS * ROWS }, (): Cell => ({ t: 'empty' }));
    // Nguồn: không sát mép, hướng ra phải trỏ vào trong bàn.
    const sx = 1 + this.rng.int(COLS - 2);
    const sy = 1 + this.rng.int(ROWS - 2);
    const exit = this.rng.int(4) as Dir;
    this.set(sx, sy, { t: 'source', exit, water: [] });
    const feedS = { x: sx + DX[exit], y: sy + DY[exit] };
    // Đích: cách nguồn ít nhất 4 ô, ô dẫn vào phải nằm trong bàn và trống.
    let dx = 0, dy = 0, dEntry: Dir = 0, guard = 0;
    for (;;) {
      dx = this.rng.int(COLS);
      dy = this.rng.int(ROWS);
      dEntry = (this.rng.int(2) === 0 ? 1 : 3) as Dir; // vòi chỉ nhận ống từ Đông/Tây
      const fx = dx + DX[dEntry], fy = dy + DY[dEntry];
      const far = Math.abs(dx - sx) + Math.abs(dy - sy) >= 4;
      const ok = fx >= 0 && fy >= 0 && fx < COLS && fy < ROWS && this.cell(dx, dy)?.t === 'empty'
        && !(fx === sx && fy === sy) && !(fx === feedS.x && fy === feedS.y) && !(dx === feedS.x && dy === feedS.y);
      if ((far && ok) || ++guard > 500) break;
    }
    this.set(dx, dy, { t: 'drain', entry: dEntry, water: [] });
    const feedD = { x: dx + DX[dEntry], y: dy + DY[dEntry] };
    let blocks = this.rules.blocks(level);
    guard = 0;
    while (blocks > 0 && guard++ < 500) {
      const bx = this.rng.int(COLS), by = this.rng.int(ROWS);
      if (this.cell(bx, by)?.t !== 'empty') continue;
      if ((bx === feedS.x && by === feedS.y) || (bx === feedD.x && by === feedD.y)) continue;
      this.set(bx, by, { t: 'block' });
      blocks--;
    }
    if (this.queue.length === 0) for (let i = 0; i < QUEUE_LEN; i++) this.queue.push(this.randKind());
    this.countdownMax = this.countdown = this.rules.waitTicks(level);
    this.head = null;
    this.leakAt = null;
    this.enter('ready');
  }

  private enter(p: Phase): void {
    this.phase = p;
    this.phaseTick = 0;
  }

  /** Chạm vào ô (x, y). */
  tap(x: number, y: number): void {
    if (this.phase === 'over') {
      this.score = 0;
      this.queue = [];
      this.startLevel(1);
      return;
    }
    if (this.phase !== 'play' && this.phase !== 'ready') return;
    const c = this.cell(x, y);
    if (!c) return;
    if (c.t === 'block' || c.t === 'source' || c.t === 'drain' || (c.t === 'pipe' && c.water.length > 0)) {
      this.events.push({ e: 'reject', x, y });
      return;
    }
    const kind = this.queue.shift() as PipeKind;
    this.queue.push(this.randKind());
    if (c.t === 'pipe') {
      this.score += SCORE.replace;
      this.events.push({ e: 'replace', x, y, kind, old: c.kind });
    } else {
      this.events.push({ e: 'place', x, y, kind });
    }
    this.set(x, y, { t: 'pipe', kind, water: [] });
  }

  /** Một bước logic 50 ms. */
  step(): void {
    this.tick++;
    this.phaseTick++;
    switch (this.phase) {
      case 'ready':
        if (this.phaseTick >= BANNER_TICKS) this.enter('play');
        break;
      case 'play':
        if (this.countdown > 0) {
          this.countdown -= this.fast ? 40 : 1; // giữ FAST: 2 phút chờ còn 3 giây
          if (this.countdown <= 0) {
            this.countdown = 0;
            this.startFlow();
          }
        } else this.advance(this.fast ? FAST_SPEED : this.rules.speed(this.level));
        break;
      case 'leak':
        if (this.phaseTick >= LEAK_TICKS) this.enter('over');
        break;
      case 'clear':
        if (this.phaseTick >= BANNER_TICKS * 2) this.startLevel(this.level + 1);
        break;
      case 'over':
        break;
    }
  }

  private startFlow(): void {
    const i = this.grid.findIndex((c) => c.t === 'source');
    const x = i % COLS, y = Math.floor(i / COLS);
    const src = this.grid[i] as Extract<Cell, { t: 'source' }>;
    // Nguồn: nước đi từ tâm ra cạnh → nửa ô.
    const flow = { entry: opp(src.exit), p: TILE_LEN / 2 };
    src.water.push(flow);
    this.head = { x, y, flow, len: TILE_LEN };
    this.events.push({ e: 'flowStart' });
  }

  private advance(speed: number): void {
    let left = speed;
    while (left > 0 && this.head && this.phase === 'play') {
      const h = this.head;
      const room = h.len - h.flow.p;
      if (left < room) {
        h.flow.p += left;
        return;
      }
      h.flow.p = h.len;
      left -= room;
      this.cellDone(h);
    }
  }

  private cellDone(h: Head): void {
    const c = this.cell(h.x, h.y) as Cell;
    if (c.t === 'drain') {
      if (this.need > 0) this.finish('short', h.x, h.y, h.flow.entry);
      else {
        this.score += SCORE.clear;
        // Ống thừa chưa có nước: trừ điểm (TẠM).
        for (const g of this.grid) if (g.t === 'pipe' && g.water.length === 0) this.score += SCORE.leftoverPipe;
        this.head = null;
        this.events.push({ e: 'clear', level: this.level });
        this.enter('clear');
      }
      return;
    }
    if (c.t === 'pipe') {
      this.score += SCORE.fill;
      if (c.kind === 'X' && c.water.length === 2) this.score += SCORE.crossBonus;
      if (this.need > 0) this.need--;
      this.events.push({ e: 'filled', x: h.x, y: h.y });
    }
    const exit: Dir = c.t === 'source' ? c.exit : c.t === 'pipe' ? (exitOf(c.kind, h.flow.entry) as Dir) : 0;
    const nx = h.x + DX[exit], ny = h.y + DY[exit];
    const n = this.cell(nx, ny);
    const entry = opp(exit);
    let ok = false;
    let len = TILE_LEN;
    if (n?.t === 'pipe' && exitOf(n.kind, entry) !== null) {
      // Ống đã có nước: chỉ ống chữ thập cho đi qua lần hai theo hướng còn lại.
      const axisUsed = n.water.some((w) => w.entry === entry || w.entry === exit);
      ok = n.water.length === 0 || (n.kind === 'X' && !axisUsed);
    } else if (n?.t === 'drain' && n.entry === entry) {
      ok = true;
      len = TILE_LEN / 2;
    }
    if (!ok || !n) {
      this.finish('leak', h.x, h.y, exit);
      return;
    }
    const flow = { entry, p: 0 };
    (n as { water: { entry: Dir; p: number }[] }).water.push(flow);
    this.head = { x: nx, y: ny, flow, len };
  }

  private finish(reason: 'leak' | 'short', x: number, y: number, dir: Dir): void {
    this.leakAt = { x, y, dir };
    this.head = null;
    this.events.push({ e: 'leak', x, y, dir });
    this.events.push({ e: 'over', reason });
    this.enter('leak');
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }
}
