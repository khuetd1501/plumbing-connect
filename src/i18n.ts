export type Lang = 'en' | 'vi';
const S = {
  continue: ['CONTINUE', 'CHƠI TIẾP'],
  newGame: ['NEW GAME', 'CHƠI MỚI'],
  custom: ['CUSTOM GAME', 'TỰ CHỈNH'],
  scores: ['HIGH SCORES', 'ĐIỂM CAO'],
  settings: ['SETTINGS', 'CÀI ĐẶT'],
  howto: ['HOW TO PLAY', 'CÁCH CHƠI'],
  back: ['BACK', 'QUAY LẠI'],
  start: ['START', 'BẮT ĐẦU'],
  level: ['LEVEL', 'MÀN'],
  wait: ['WAIT TIME', 'THỜI GIAN CHỜ'],
  speed: ['SEC PER TILE', 'GIÂY MỖI Ô'],
  pipes: ['PIPES NEEDED', 'SỐ ỐNG CẦN'],
  blocks: ['BLOCKS', 'Ô CHẶN'],
  theme: ['BOARD', 'NỀN'],
  ramp: ['HARDER EACH LEVEL', 'KHÓ DẦN QUA MÀN'],
  on: ['ON', 'BẬT'],
  off: ['OFF', 'TẮT'],
  auto: ['AUTO', 'TỰ ĐỔI'],
  themes: [['BLUE', 'PINK', 'STONE', 'GRASS', 'DIRT'], ['XANH', 'HỒNG', 'ĐÁ', 'CỎ', 'ĐẤT']],
  sound: ['SOUND', 'ÂM THANH'],
  language: ['LANGUAGE', 'NGÔN NGỮ'],
  langName: ['ENGLISH', 'TIẾNG VIỆT'],
  cursor: ['PIECE PREVIEW', 'XEM TRƯỚC ỐNG'],
  resetScores: ['CLEAR SCORES', 'XÓA ĐIỂM CAO'],
  sure: ['TAP AGAIN TO CLEAR', 'CHẠM LẦN NỮA ĐỂ XÓA'],
  noScores: ['NO SCORES YET', 'CHƯA CÓ ĐIỂM'],
  paused: ['PAUSED', 'TẠM DỪNG'],
  resume: ['RESUME', 'CHƠI TIẾP'],
  restart: ['RESTART LEVEL', 'CHƠI LẠI MÀN'],
  menu: ['MAIN MENU', 'VỀ MENU'],
  gameOver: ['GAME OVER', 'THUA RỒI'],
  newBest: ['NEW HIGH SCORE!', 'KỶ LỤC MỚI!'],
  playAgain: ['PLAY AGAIN', 'CHƠI LẠI'],
  score: ['SCORE', 'ĐIỂM'],
  more: ['MORE', 'ỐNG'],
  fast: ['FAST', 'NHANH'],
  go: ['GO!', 'BẮT ĐẦU!'],
  clear: ['CLEAR!', 'QUA MÀN!'],
  tagline: ['CONNECT THE PIPES', 'NỐI ỐNG DẪN NƯỚC'],
  savedAt: ['SAVED: LEVEL', 'ĐÃ LƯU: MÀN'],
  customTag: ['CUSTOM', 'TỰ CHỈNH'],
  how: [
    ['TAP A TILE TO LAY', 'THE PIPE SHOWN AT', 'THE BOTTOM OF THE', 'RIGHT COLUMN.', '', 'LEAD WATER FROM THE', 'RED VALVE TO THE', 'DRAIN THROUGH ENOUGH', 'PIPES BEFORE IT', 'SPILLS.', '', 'TAP A DRY PIPE TO', 'REPLACE IT (-50).', 'HOLD FAST TO SPEED', 'THE WATER UP.'],
    ['CHẠM MỘT Ô ĐỂ ĐẶT', 'ỐNG Ở DƯỚI CÙNG', 'CỘT BÊN PHẢI.', '', 'DẪN NƯỚC TỪ VAN ĐỎ', 'TỚI MIỆNG XẢ, QUA', 'ĐỦ SỐ ỐNG TRƯỚC KHI', 'NƯỚC TRÀN RA NGOÀI.', '', 'CHẠM ỐNG CHƯA CÓ', 'NƯỚC ĐỂ THAY (-50).', 'GIỮ NÚT NHANH ĐỂ', 'NƯỚC CHẢY NHANH.'],
  ],
} as const;
type Key = keyof typeof S;
let lang: Lang = 'vi';
export const setLang = (l: Lang) => { lang = l; };
export const getLang = () => lang;
export function t<K extends Key>(k: K): (typeof S)[K][0] {
  return S[k][lang === 'en' ? 0 : 1] as (typeof S)[K][0];
}
