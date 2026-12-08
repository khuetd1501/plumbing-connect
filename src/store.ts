// Lưu trên máy người chơi (localStorage). Mọi lỗi đọc/ghi đều bỏ qua.
import { type CustomConfig, DEFAULT_CUSTOM } from './core/config';
import type { Lang } from './i18n';

export interface Settings { sound: boolean; lang: Lang; preview: boolean }
export interface ScoreRow { score: number; level: number; date: string; custom: boolean }
export interface Save { level: number; score: number; custom: CustomConfig | null }

const K = { settings: 'pc.settings.v1', scores: 'pc.scores.v1', save: 'pc.save.v1', custom: 'pc.custom.v1' };
function read<T>(k: string, def: T): T {
  try { const v = localStorage.getItem(k); return v ? { ...def, ...JSON.parse(v) } as T : def; } catch { return def; }
}
function readArr<T>(k: string): T[] {
  try { const v = localStorage.getItem(k); const a = v ? JSON.parse(v) : []; return Array.isArray(a) ? a : []; } catch { return []; }
}
function write(k: string, v: unknown): void {
  try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* bỏ qua */ }
}

export const store = {
  settings: (): Settings => read(K.settings, { sound: true, lang: 'vi' as Lang, preview: true }),
  setSettings: (s: Settings) => write(K.settings, s),
  custom: (): CustomConfig => read(K.custom, DEFAULT_CUSTOM),
  setCustom: (c: CustomConfig) => write(K.custom, c),
  scores: (): ScoreRow[] => readArr<ScoreRow>(K.scores),
  /** Ghi điểm; trả về thứ hạng (0 = cao nhất) hoặc -1 nếu không vào top 8. */
  addScore(row: ScoreRow): number {
    const list = [...this.scores(), row].sort((a, b) => b.score - a.score).slice(0, 8);
    write(K.scores, list);
    return list.indexOf(row);
  },
  clearScores: () => write(K.scores, null),
  save: (): Save | null => { try { const v = localStorage.getItem(K.save); return v ? JSON.parse(v) as Save : null; } catch { return null; } },
  setSave: (s: Save | null) => write(K.save, s),
};
