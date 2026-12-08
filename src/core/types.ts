// Lõi game: TypeScript thuần, không DOM, không Phaser, không đồng hồ thật.
export type Dir = 0 | 1 | 2 | 3; // 0=Bắc(N) 1=Đông(E) 2=Nam(S) 3=Tây(W)
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;
export const opp = (d: Dir): Dir => ((d + 2) % 4) as Dir;

export type PipeKind = 'H' | 'V' | 'X' | 'NE' | 'ES' | 'SW' | 'WN';
export const PIPE_KINDS: readonly PipeKind[] = ['H', 'V', 'X', 'NE', 'ES', 'SW', 'WN'];

export const OPENINGS: Record<PipeKind, readonly Dir[]> = {
  H: [1, 3],
  V: [0, 2],
  X: [0, 1, 2, 3],
  NE: [0, 1],
  ES: [1, 2],
  SW: [2, 3],
  WN: [3, 0],
};

/** Nước đi vào từ cạnh `entry` thì ra ở cạnh nào (null = không vào được). */
export function exitOf(kind: PipeKind, entry: Dir): Dir | null {
  const o = OPENINGS[kind];
  if (!o.includes(entry)) return null;
  if (kind === 'H' || kind === 'V' || kind === 'X') return opp(entry);
  return o[0] === entry ? (o[1] as Dir) : (o[0] as Dir);
}

/** Một dòng nước trong một ô: vào từ cạnh `entry`, đã chảy được `p` trên tổng `len` đơn vị. */
export interface Flow {
  entry: Dir;
  p: number;
}

export type Cell =
  | { t: 'empty' }
  | { t: 'block' }
  | { t: 'pipe'; kind: PipeKind; water: Flow[] }
  | { t: 'source'; exit: Dir; water: Flow[] }
  | { t: 'drain'; entry: Dir; water: Flow[] };

export type Phase = 'ready' | 'play' | 'leak' | 'clear' | 'over';

export type GameEvent =
  | { e: 'place'; x: number; y: number; kind: PipeKind }
  | { e: 'replace'; x: number; y: number; kind: PipeKind; old: PipeKind }
  | { e: 'reject'; x: number; y: number }
  | { e: 'flowStart' }
  | { e: 'filled'; x: number; y: number }
  | { e: 'leak'; x: number; y: number; dir: Dir }
  | { e: 'clear'; level: number }
  | { e: 'over'; reason: 'leak' | 'short' };
