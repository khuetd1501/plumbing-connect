import { COLS, ROWS, TICK_MS, DEFAULT_RULES, customRules, type CustomConfig } from './core/config';
import { Game } from './core/game';
import { unlockAudio, sfx, setSoundOn } from './view/audio';
import { BX, BY, FAST_BTN, H, PAUSE_BTN, Renderer, T, W } from './view/render';
import { Screens } from './view/screens';
import { autoRoute } from './demo';
import { setLang, getLang } from './i18n';
import { store, type Settings } from './store';

const screen = document.getElementById('screen') as HTMLCanvasElement;
const sctx = screen.getContext('2d') as CanvasRenderingContext2D;
const frame = document.createElement('canvas');
frame.width = W;
frame.height = H;
const fctx = frame.getContext('2d') as CanvasRenderingContext2D;
fctx.imageSmoothingEnabled = false;

const q = new URLSearchParams(location.search);
let settings: Settings = store.settings();
if (q.get('lang') === 'en' || q.get('lang') === 'vi') settings = { ...settings, lang: q.get('lang') as 'en' | 'vi' };
if (q.get('fakescores')) [5400, 3900, 3100, 2300, 1800, 900].forEach((s, i) => store.addScore({ score: s, level: 6 - i, date: '08/12', custom: i === 3 }));
if (q.get('fakesave')) store.setSave({ level: 3, score: 1200, custom: null });
const applySettings = () => { setLang(settings.lang); setSoundOn(settings.sound); };
applySettings();

type Scene = 'menu' | 'custom' | 'scores' | 'settings' | 'howto' | 'game';
let scene: Scene = (q.get('screen') as Scene) || (q.get('demo') || q.get('level') ? 'game' : 'menu');
let overlay: 'none' | 'pause' | 'over' = 'none';
let custom: CustomConfig = store.custom();
let isCustom = false;
let levelStartScore = 0;
let savedLevel = 0;
let best = false;

const view = new Renderer(fctx);
const ui = new Screens(fctx);
const newSeed = () => (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
let game = new Game(Number(q.get('seed')) || newSeed());
let filledCount = 0;

function startGame(level = 1, score = 0, useCustom = false): void {
  isCustom = useCustom;
  game = new Game(newSeed(), useCustom ? customRules(custom) : DEFAULT_RULES, level, score);
  levelStartScore = score;
  savedLevel = 0;
  filledCount = 0;
  overlay = 'none';
  view.paused = false;
  scene = 'game';
}

if (q.get('demo')) {
  if (q.get('level')) game = new Game(Number(q.get('seed')) || 1, DEFAULT_RULES, Number(q.get('level')));
  if (!q.get('noroute')) autoRoute(game);
  for (let i = 0; i < Number(q.get('demo')); i++) game.step();
} else if (q.get('level')) game = new Game(Number(q.get('seed')) || 1, DEFAULT_RULES, Number(q.get('level')));
if (q.get('overlay') === 'pause') { overlay = 'pause'; view.paused = true; }
if (q.get('overlay') === 'over') { overlay = 'over'; best = true; }

function fit(): void {
  const dpr = window.devicePixelRatio || 1;
  const cs = getComputedStyle(document.body);
  const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  // Lấy kích thước cửa sổ thật (iPhone ở chế độ toàn màn hình đôi khi báo body sai), trừ vùng tai thỏ/thanh home.
  const vw = Math.max(window.innerWidth, document.documentElement.clientWidth, document.body.clientWidth);
  const vh = Math.max(window.innerHeight, document.documentElement.clientHeight, document.body.clientHeight);
  const availW = vw - (padX || 0), availH = vh - (padY || 0);
  let css = Math.min(availW / W, availH / H);
  if (css >= 2) css = Math.floor(css);
  const k = Math.max(1, Math.ceil(css * dpr));
  screen.width = W * k;
  screen.height = H * k;
  screen.style.width = `${W * css}px`;
  screen.style.height = `${H * css}px`;
  sctx.imageSmoothingEnabled = false;
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', () => setTimeout(fit, 200));
window.visualViewport?.addEventListener('resize', fit);
window.addEventListener('load', fit);
window.addEventListener('pageshow', fit);
for (const t of [100, 500, 1500]) setTimeout(fit, t);
document.addEventListener('gesturestart', (e) => e.preventDefault());
fit();

function toLogical(e: PointerEvent): [number, number] {
  const r = screen.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
}
const inRect = (x: number, y: number, b: { x: number; y: number; w: number; h: number }) =>
  x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;

const fastPointers = new Set<number>();
let keyFast = false;
const syncFast = () => {
  game.fast = scene === 'game' && overlay === 'none' && (fastPointers.size > 0 || keyFast);
  view.fastHeld = game.fast;
};
const saveSettings = () => { store.setSettings(settings); applySettings(); };
const toggleLang = () => { settings = { ...settings, lang: getLang() === 'en' ? 'vi' : 'en' }; saveSettings(); };

screen.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const [x, y] = toLogical(e);
  if (scene !== 'game' || overlay !== 'none') {
    const b = [...ui.btns].reverse().find((bb) => inRect(x, y, bb));
    if (b) { sfx.click(); b.act(); }
    return;
  }
  if (inRect(x, y, FAST_BTN)) {
    fastPointers.add(e.pointerId);
    screen.setPointerCapture(e.pointerId);
    syncFast();
    return;
  }
  if (inRect(x, y, PAUSE_BTN)) { sfx.click(); overlay = 'pause'; view.paused = true; syncFast(); return; }
  const cx = Math.floor((x - BX) / T), cy = Math.floor((y - BY) / T);
  if (cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS) game.tap(cx, cy);
});
const release = (e: PointerEvent) => { fastPointers.delete(e.pointerId); syncFast(); };
screen.addEventListener('pointerup', release);
screen.addEventListener('pointercancel', release);
screen.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const [x, y] = toLogical(e);
  const cx = Math.floor((x - BX) / T), cy = Math.floor((y - BY) / T);
  view.hover = cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS ? { x: cx, y: cy } : null;
});
screen.addEventListener('pointerleave', () => (view.hover = null));
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { keyFast = true; syncFast(); e.preventDefault(); }
  if ((e.code === 'KeyP' || e.code === 'Escape') && scene === 'game' && game.phase !== 'over') {
    overlay = overlay === 'pause' ? 'none' : 'pause';
    view.paused = overlay === 'pause';
  }
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space') { keyFast = false; syncFast(); } });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && scene === 'game' && overlay === 'none' && game.phase !== 'over') { overlay = 'pause'; view.paused = true; }
});

function handleEvents(now: number): void {
  for (const ev of game.drainEvents()) {
    const cx = (x: number) => BX + x * T + T / 2, cy = (y: number) => BY + y * T + T / 2;
    switch (ev.e) {
      case 'place': view.pop(ev.x, ev.y, now); sfx.place(); break;
      case 'replace':
        view.pop(ev.x, ev.y, now);
        view.burst(cx(ev.x), cy(ev.y), 26, ['#a2aebb', '#36414d', '#eef3f7'], 80, 200);
        view.shakeFor(0.12);
        sfx.replace();
        break;
      case 'reject': sfx.reject(); break;
      case 'flowStart': sfx.flow(); filledCount = 0; break;
      case 'filled':
        filledCount++;
        view.burst(cx(ev.x), cy(ev.y), 5, ['#ffffff', '#8eeefc'], 25, 0, 0.35);
        sfx.filled(filledCount);
        break;
      case 'leak': sfx.leak(); view.shakeFor(0.3); break;
      case 'clear': sfx.clear(); break;
      case 'over': break;
    }
  }
  // Lưu ván ở đầu mỗi màn; ghi điểm khi thua.
  if (scene === 'game' && game.phase === 'ready' && savedLevel !== game.level) {
    savedLevel = game.level;
    levelStartScore = game.score;
    store.setSave({ level: game.level, score: game.score, custom: isCustom ? custom : null });
  }
  if (scene === 'game' && game.phase === 'over' && overlay === 'none') {
    const d = new Date();
    const date = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    best = store.addScore({ score: game.score, level: game.level, date, custom: isCustom }) === 0 && game.score > 0;
    store.setSave(null);
    overlay = 'over';
  }
}

function drawUI(now: number): void {
  const save = store.save();
  switch (scene) {
    case 'menu':
      ui.menu(now, save ? { level: save.level, custom: !!save.custom } : null, {
        cont: () => { if (save) { if (save.custom) custom = save.custom; startGame(save.level, save.score, !!save.custom); } },
        play: () => startGame(1, 0, false),
        custom: () => (scene = 'custom'),
        scores: () => (scene = 'scores'),
        settings: () => { ui.confirmClear = false; scene = 'settings'; },
        howto: () => (scene = 'howto'),
        lang: toggleLang,
      });
      break;
    case 'custom':
      ui.custom(now, custom, (c) => { custom = c; store.setCustom(c); }, () => (scene = 'menu'), () => startGame(1, 0, true));
      break;
    case 'scores':
      ui.scores(now, store.scores(), () => (scene = 'menu'));
      break;
    case 'settings':
      ui.settings(now, settings, {
        sound: () => { settings = { ...settings, sound: !settings.sound }; saveSettings(); },
        lang: toggleLang,
        preview: () => { settings = { ...settings, preview: !settings.preview }; saveSettings(); },
        clear: () => { if (ui.confirmClear) { store.clearScores(); ui.confirmClear = false; } else ui.confirmClear = true; },
        back: () => (scene = 'menu'),
      });
      break;
    case 'howto':
      ui.howto(now, () => (scene = 'menu'));
      break;
    case 'game':
      view.preview = settings.preview;
      view.draw(game, now);
      if (overlay === 'pause')
        ui.pause({
          resume: () => { overlay = 'none'; view.paused = false; },
          restart: () => startGame(game.level, levelStartScore, isCustom),
          menu: () => { overlay = 'none'; view.paused = false; scene = 'menu'; },
        });
      else if (overlay === 'over')
        ui.over(now, game.score, game.level, best, {
          again: () => startGame(1, 0, isCustom),
          menu: () => { overlay = 'none'; scene = 'menu'; },
        });
      break;
  }
}

let acc = 0;
let last = performance.now();
function loop(now: number): void {
  const dt = now - last;
  last = now;
  if (scene === 'game' && overlay === 'none' && !view.paused) {
    acc += Math.min(dt, TICK_MS * 5);
    while (acc >= TICK_MS) { game.step(); acc -= TICK_MS; }
  } else acc = 0;
  if (scene === 'game') handleEvents(now);
  drawUI(now);
  sctx.drawImage(frame, 0, 0, screen.width, screen.height);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
(window as unknown as { __game: () => Game }).__game = () => game;
