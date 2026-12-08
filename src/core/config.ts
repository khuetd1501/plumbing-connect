/**
 * Thông số nhịp chơi. 1 bước logic = 50 ms (mô hình thời gian G2).
 * CÁC SỐ DƯỚI ĐÂY LÀ ƯỚC LƯỢNG TỪ VIDEO GỐC, chưa đối chiếu docs/spec/mo-hinh-thoi-gian.md.
 * Khi đối chiếu spec, chỉ cần sửa file này.
 */
export const TICK_MS = 50;
export const COLS = 8;
export const ROWS = 8;
/** Một ô = 16 đơn vị đường đi (đúng 16 px của ô), nước tô dần từng đơn vị. */
export const TILE_LEN = 16;
export const QUEUE_LEN = 4;

/** Thời gian chờ trước khi nước chảy (Khue chốt 2026-12-08): màn 1 = 120 s, mỗi màn bớt 10 s, thấp nhất 10 s. */
export function countdownTicks(level: number): number {
  const sec = Math.max(10, 120 - 10 * (level - 1));
  return sec * (1000 / TICK_MS);
}
/** Giây nước chảy hết một ô (Khue chốt 2026-12-08): màn 1 = 20 s, mỗi màn bớt 1 s, thấp nhất 1 s. */
export function secondsPerTile(level: number): number {
  return Math.max(1, 20 - (level - 1));
}
/** Tốc độ nước, đơn vị/bước (1 ô = 16 đơn vị, 1 bước = 50 ms). */
export function flowSpeed(level: number): number {
  return TILE_LEN / (secondsPerTile(level) * (1000 / TICK_MS));
}
/** Giữ nút NHANH: 2 đơn vị/bước → 0,4 s mỗi ô. */
export const FAST_SPEED = 2;
/** Số ống nước phải chảy qua. Video: màn 1 = 5, màn 2 = 7, màn 3 = 9. */
export function required(level: number): number {
  return Math.min(21, 5 + 2 * (level - 1));
}
export function blockCount(level: number): number {
  return Math.min(8, 1 + Math.floor(level / 2));
}
/** Bộ luật nhịp chơi theo màn — mặc định hoặc do người chơi tự chỉnh (Chơi tùy chỉnh). */
export interface Rules {
  waitTicks(level: number): number;
  speed(level: number): number;
  need(level: number): number;
  blocks(level: number): number;
  theme: number; // -1 = đổi theo màn
}
export const DEFAULT_RULES: Rules = {
  waitTicks: countdownTicks, speed: flowSpeed, need: required, blocks: blockCount, theme: -1,
};
export interface CustomConfig {
  wait: number; // giây chờ ở màn đầu
  sec: number; // giây/ô ở màn đầu
  need: number;
  blocks: number;
  ramp: boolean; // tăng dần độ khó qua các màn
  theme: number;
}
export const DEFAULT_CUSTOM: CustomConfig = { wait: 60, sec: 10, need: 6, blocks: 2, ramp: true, theme: -1 };
export function customRules(c: CustomConfig): Rules {
  const k = (l: number) => (c.ramp ? l - 1 : 0);
  return {
    waitTicks: (l) => Math.max(10, c.wait - 10 * k(l)) * (1000 / TICK_MS),
    speed: (l) => TILE_LEN / (Math.max(1, c.sec - k(l)) * (1000 / TICK_MS)),
    need: (l) => Math.min(30, c.need + 2 * k(l)),
    blocks: (l) => Math.min(12, c.blocks + Math.floor(k(l) / 2)),
    theme: c.theme,
  };
}
/** Điểm: TẠM, chờ đối chiếu luật điểm R-05x trong spec. */
export const SCORE = { fill: 100, replace: -50, crossBonus: 500, clear: 500, leftoverPipe: -100 };
export const BANNER_TICKS = 40;
export const LEAK_TICKS = 40;
