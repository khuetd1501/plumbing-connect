// Van nước (nguồn) và vòi nước (đích) — vẽ nhìn nghiêng để khác hẳn ống nhìn từ trên xuống.
type Ctx = CanvasRenderingContext2D;
const LV = [-0.45, -0.6, 0.66];
const RED = ['#3a0404', '#7a0d0d', '#b21b1b', '#dc3129', '#f2614f', '#ff9a86', '#ffd6cc'];
const BLUE = ['#06142a', '#163f78', '#245fae', '#3a7fd0', '#62a4ec', '#a5d2ff', '#e6f4ff'];
const CHROME = ['#11171d', '#4a5662', '#7a8794', '#a9b5c0', '#d2dbe2', '#eef3f7', '#ffffff'];
const BRASS = ['#2e1a04', '#6b420c', '#9c6716', '#c88f24', '#e8b640', '#f8dc80', '#fff6d0'];
const WATER = ['#e6feff', '#8eeefc', '#46cbea', '#1f9cd0'];
const OUT = '#0b1118';

const pick = (pal: string[], b: number) => pal[Math.max(1, Math.min(pal.length - 1, 1 + Math.floor(b * (pal.length - 1.01))))]!;
function sphere(dx: number, dy: number, rx: number, ry: number): number {
  const x = dx / rx, y = dy / ry, z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  return Math.max(0, x * LV[0]! + y * LV[1]! + z * LV[2]!);
}
/** Trụ đứng (sáng theo x) hoặc nằm (sáng theo y). */
function cylH(t: number) { return Math.max(0, t * LV[1]! + Math.sqrt(Math.max(0, 1 - t * t)) * LV[2]!); }
function cylV(t: number) { return Math.max(0, t * LV[0]! + Math.sqrt(Math.max(0, 1 - t * t)) * LV[2]!); }

class Pix {
  m = new Map<number, string>();
  constructor(readonly W: number, readonly H: number) {}
  set(x: number, y: number, c: string) { if (x >= 0 && y >= 0 && x < this.W && y < this.H) this.m.set(y * this.W + x, c); }
  has(x: number, y: number) { return this.m.has(y * this.W + x); }
  /** Viền tối quanh hình + bóng đổ, vẽ ra ctx tại (ox, oy). */
  draw(ctx: Ctx, ox: number, oy: number, outline = true, shadow = 2): void {
    const pts = [...this.m.entries()].map(([i, c]) => [i % this.W, Math.floor(i / this.W), c] as const);
    const edge = new Set<number>();
    if (outline) for (const [x, y] of pts)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= this.W || ny >= this.H || !this.has(nx, ny)) edge.add(ny * 1000 + nx);
      }
    ctx.fillStyle = 'rgba(0,10,30,0.4)';
    for (const [x, y] of pts) ctx.fillRect(ox + x + shadow, oy + y + shadow, 1, 1);
    ctx.fillStyle = OUT;
    for (const e of edge) { const x = e % 1000, y = Math.floor(e / 1000); ctx.fillRect(ox + x, oy + y, 1, 1); }
    for (const [x, y, c] of pts) { ctx.fillStyle = c; ctx.fillRect(ox + x, oy + y, 1, 1); }
  }
}

/** Van cổng: tay quay đỏ nằm ngang phía trên, thân gang xanh, hai mặt bích. Kích thước 24×24. */
export function drawValve(ctx: Ctx, ox: number, oy: number, ang: number): void {
  const p = new Pix(24, 24);
  // Mặt bích hai bên + đoạn ống nối
  for (let y = 13; y <= 19; y++) for (let x = 2; x <= 21; x++) {
    const fl = x <= 4 || x >= 19;
    if (!fl && (y < 14 || y > 18)) continue;
    const t = (y - 16) / (fl ? 3.5 : 2.5);
    let c = pick(BLUE, cylH(t));
    if (fl && (x === 4 || x === 19)) c = BLUE[1]!;
    if (fl && (y === 14 || y === 18) && (x === 3 || x === 20)) c = BRASS[5]!; // bu-lông
    p.set(x, y, c);
  }
  // Thân van tròn
  for (let y = 9; y <= 22; y++) for (let x = 5; x <= 18; x++) {
    const dx = x + 0.5 - 12, dy = y + 0.5 - 16;
    if ((dx * dx) / 42 + (dy * dy) / 40 <= 1) p.set(x, y, pick(BLUE, sphere(dx, dy, 6.5, 6.3)));
  }
  // Nắp van (cổ) hình thang
  for (let y = 7; y <= 10; y++) for (let x = 8; x <= 15; x++) {
    const half = 2.2 + (y - 7) * 0.6;
    const dx = x + 0.5 - 12;
    if (Math.abs(dx) <= half) p.set(x, y, pick(BLUE, cylV(dx / half) * 0.95));
  }
  // Ty van
  for (let y = 4; y <= 7; y++) for (let x = 11; x <= 12; x++) p.set(x, y, x === 11 ? CHROME[5]! : CHROME[2]!);
  // Tay quay: vòng elip nằm ngang, có 4 nan xoay
  const cx = 12, cy = 4.5, rx = 9.2, ry = 3.3;
  for (let y = 0; y <= 9; y++) for (let x = 1; x <= 23; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
    const d = Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry));
    if (d <= 1 && d >= 0.72) {
      p.set(x, y, dy < -0.5 ? RED[5]! : dy < 1 ? RED[3]! : RED[2]!);
    } else if (d < 0.72) {
      // nan hoa: đoạn từ tâm ra vành, chiếu lên elip, xoay theo góc
      for (let k = 0; k < 4; k++) {
        const a2 = ang + (k * Math.PI) / 2;
        const ex = Math.cos(a2) * rx * 0.8, ey = Math.sin(a2) * ry * 0.8;
        const L2 = ex * ex + ey * ey;
        const tt = Math.max(0, Math.min(1, (dx * ex + dy * ey) / L2));
        if (Math.hypot(dx - ex * tt, dy - ey * tt) < 0.7) p.set(x, y, RED[2]!);
      }
    }
  }
  // Ốc giữa tay quay
  for (const [x, y] of [[11, 4], [12, 4], [11, 5], [12, 5]] as const) p.set(x, y, x === 11 && y === 4 ? BRASS[6]! : BRASS[3]!);
  p.draw(ctx, ox, oy);
}

/**
 * Vòi nước: thân trụ mạ crôm, tay vặn chữ thập xanh trên đầu, cổ vòi chữ L chĩa xuống.
 * flow: 0 = khô, 0..1 = nước đang tới, >=1 = nước chảy ra; now để làm hoạt ảnh.
 */
export function drawFaucet(ctx: Ctx, ox: number, oy: number, flow: number, now: number): void {
  const p = new Pix(24, 24);
  const vcyl = (x0: number, x1: number, y0: number, y1: number, pal: string[]) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) p.set(x, y, pick(pal, cylV((x + 0.5 - (x0 + x1 + 1) / 2) / ((x1 - x0 + 1) / 2))));
  };
  const hcyl = (x0: number, x1: number, y0: number, y1: number, pal: string[]) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) p.set(x, y, pick(pal, cylH((y + 0.5 - (y0 + y1 + 1) / 2) / ((y1 - y0 + 1) / 2))));
  };
  // Đế tròn
  hcyl(2, 12, 19, 21, CHROME);
  // Thân đứng
  vcyl(4, 10, 8, 18, CHROME);
  // Mũ trên thân
  hcyl(3, 11, 7, 8, CHROME);
  // Cổ vòi ngang
  hcyl(10, 18, 9, 12, CHROME);
  // Khúc cong + miệng chĩa xuống
  for (let y = 9; y <= 16; y++) for (let x = 16; x <= 21; x++) {
    const dx = x + 0.5 - 16, dy = y + 0.5 - 13;
    const inCorner = dx > 0 && dy < 0 ? Math.hypot(dx, dy) <= 5.2 : true;
    if (!inCorner) continue;
    if (y <= 12 && x <= 17) continue;
    if (x < 17 || x > 21 || (y > 12 && (x < 17))) continue;
    p.set(x, y, pick(CHROME, cylV((x + 0.5 - 19.5) / 2.6)));
  }
  // Miệng vòi (lỗ tối)
  for (let x = 17; x <= 21; x++) p.set(x, 17, x === 17 || x === 21 ? CHROME[2]! : '#1b2530');
  // Tay vặn chữ thập màu xanh
  vcyl(6, 8, 4, 6, CHROME);
  hcyl(1, 13, 2, 4, BLUE);
  vcyl(6, 8, 0, 3, BLUE);
  p.set(7, 1, BLUE[6]!); p.set(2, 2, BLUE[6]!);
  // Nút đỏ/xanh trên tay vặn: chấm xanh = nước lạnh
  p.set(7, 3, '#ffffff');
  p.draw(ctx, ox, oy);
  // Dòng nước
  if (flow > 0) {
    const len = flow >= 1 ? 6 : Math.round(flow * 6);
    for (let y = 18; y < 18 + len; y++) for (let x = 18; x <= 20; x++) {
      ctx.fillStyle = (y + Math.floor(now / 70)) % 3 === 0 ? WATER[0]! : x === 18 ? WATER[1]! : WATER[2]!;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
    if (flow >= 1) {
      // vũng nước + giọt bắn
      ctx.fillStyle = 'rgba(110,230,250,0.7)';
      ctx.fillRect(ox + 15, oy + 23, 9, 1);
      if (Math.floor(now / 120) % 2) { ctx.fillStyle = WATER[0]!; ctx.fillRect(ox + 16, oy + 21, 1, 1); ctx.fillRect(ox + 22, oy + 20, 1, 1); }
    }
  }
}

const PORC = ['#2b333b', '#8f9ba6', '#b9c3cc', '#d9e0e6', '#eef2f5', '#fbfcfd', '#ffffff'];
/**
 * Bồn rửa có vòi, nhìn từ trên xuống, xoay theo hướng ống vào (`entry`).
 * Ống nối do lớp dưới vẽ (cùng cỡ khớp nối với ống thường); hình này đặt thân vòi đúng tâm ống.
 * fill: 0 = khô, 0..1 = mức nước trong bồn; now để làm hoạt ảnh.
 */
export function drawSink(ctx: Ctx, ox: number, oy: number, entry: 0 | 1 | 2 | 3, fill: number, now: number): void {
  const p = new Pix(24, 24);
  const tap = new Pix(24, 24);
  const k = (entry + 1) % 4; // hình gốc: ống vào từ cạnh Tây
  // Bồn sứ hình bầu dục
  const bx = 15.5, by = 12, rx = 7.2, ry = 9.6;
  for (let y = 0; y < 24; y++) for (let x = 6; x < 24; x++) {
    const dx = x + 0.5 - bx, dy = y + 0.5 - by;
    const d = Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry));
    if (d > 1) continue;
    let c: string;
    if (d > 0.8) c = dx + dy < 0 ? PORC[6]! : PORC[3]!; // vành bồn
    else if (d > 0.7) c = dx + dy < 0 ? PORC[2]! : PORC[5]!; // thành trong (bóng đổ phía trên trái)
    else {
      c = PORC[4]!;
      if (fill > 0 && d < 0.7 * Math.min(1, fill + 0.15)) {
        const wv = Math.sin((x + y) * 0.9 + now / 160) > 0.6;
        c = wv ? '#d8fbff' : d < 0.35 ? '#46cbea' : '#8eeefc';
      }
      if (Math.hypot(dx - 1.5, dy) < 1.3 && fill < 0.5) c = '#3a4550'; // lỗ xả
    }
    p.set(x, y, c);
  }
  // Thân vòi tròn ngay đầu ống
  for (let y = 7; y <= 17; y++) for (let x = 3; x <= 13; x++) {
    const dx = x + 0.5 - 8, dy = y + 0.5 - 12;
    if (dx * dx + dy * dy <= 18) tap.set(x, y, pick(CHROME, sphere(dx, dy, 4.3, 4.3)));
  }
  // Cổ vòi vươn ra giữa bồn
  for (let y = 11; y <= 13; y++) for (let x = 12; x <= 17; x++) tap.set(x, y, y === 11 ? CHROME[5]! : y === 12 ? CHROME[3]! : CHROME[2]!);
  tap.set(18, 11, CHROME[2]!); tap.set(18, 12, '#1b2530'); tap.set(18, 13, CHROME[1]!);
  // Tay gạt xanh (nước lạnh)
  for (let y = 3; y <= 9; y++) for (let x = 7; x <= 9; x++) tap.set(x, y, x === 7 ? BLUE[5]! : x === 8 ? BLUE[3]! : BLUE[2]!);
  for (let x = 6; x <= 10; x++) for (let y = 2; y <= 3; y++) tap.set(x, y, y === 2 ? BLUE[5]! : BLUE[3]!);
  tap.set(8, 12, '#ffffff');
  // Xoay rồi vẽ
  for (const layer of [p, tap]) {
    const rot = new Pix(24, 24);
    for (const [i, c] of layer.m) {
      let x = i % 24, y = Math.floor(i / 24);
      for (let r = 0; r < k; r++) { const nx = 23 - y; y = x; x = nx; }
      rot.set(x, y, c);
    }
    rot.draw(ctx, ox, oy, true, layer === p ? 1 : 2);
  }
  // Tia nước từ miệng vòi
  if (fill > 0) {
    const pts: [number, number][] = [[19, 12], [20, 12], [19, 11], [20, 13]];
    for (const [x0, y0] of pts) {
      let x = x0, y = y0;
      for (let r = 0; r < k; r++) { const nx = 23 - y; y = x; x = nx; }
      ctx.fillStyle = (x0 + y0 + Math.floor(now / 90)) % 2 ? '#ffffff' : '#8eeefc';
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

const SLATE = ['#121826', '#323d5e', '#4c5888', '#6573a6', '#8290c2', '#a9b4dd', '#dde3f6'];
/**
 * Vòi nước nhìn ngang (kiểu vòi tường): đầu vào có mặt bích ở cạnh ống, thân giữa, tay vặn chữ thập đỏ,
 * cổ vòi cong xuống. Chỉ hai hướng: ống vào từ Đông (1) hoặc Tây (3).
 * flow: 0 = khô, >0 = nước chảy ra; now để làm hoạt ảnh.
 */
export function drawTap(ctx: Ctx, ox: number, oy: number, entry: 1 | 3, flow: number, now: number): void {
  const p = new Pix(24, 24);
  const hc = (x0: number, x1: number, y0: number, y1: number, pal: string[]) => {
    const cy = (y0 + y1 + 1) / 2, h = (y1 - y0 + 1) / 2;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) p.set(x, y, pick(pal, cylH((y + 0.5 - cy) / h)));
  };
  const vc = (x0: number, x1: number, y0: number, y1: number, pal: string[]) => {
    const cx = (x0 + x1 + 1) / 2, h = (x1 - x0 + 1) / 2;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) p.set(x, y, pick(pal, cylV((x + 0.5 - cx) / h)));
  };
  // Hình gốc: ống vào từ Đông (cạnh phải), tâm ống ở y = 12, khớp cỡ ống thường (bán kính 6, khớp nối 7,5).
  hc(14, 19, 7, 16, SLATE); // cổ đầu vào
  hc(20, 23, 5, 18, CHROME); // mặt bích đầu vào
  for (let y = 5; y <= 18; y++) p.set(20, y, CHROME[1]!);
  // Thân giữa bo góc
  for (let y = 6; y <= 18; y++) for (let x = 8; x <= 15; x++) {
    const corner = (x === 8 || x === 15) && (y === 6 || y === 18);
    if (!corner) p.set(x, y, pick(SLATE, cylH((y + 0.5 - 12.5) / 6.5) * (x === 8 || x === 15 ? 0.7 : 1)));
  }
  // Cổ vòi ngang sang trái rồi cong xuống
  hc(5, 8, 9, 15, SLATE);
  for (let y = 12; y <= 19; y++) for (let x = 1; x <= 7; x++) {
    const dx = x + 0.5 - 7.5, dy = y + 0.5 - 15.5;
    if (y < 16 && Math.hypot(Math.min(0, dx + 0) , Math.min(0, dy)) > 6.6) continue;
    if (y < 16 && x < 5 && Math.hypot(x + 0.5 - 7.5, y + 0.5 - 16) > 6.8) continue;
    p.set(x, y, pick(SLATE, y >= 15 ? cylV((x + 0.5 - 4.5) / 3.5) : cylH((y + 0.5 - 12) / 3.5) * 0.6 + cylV((x + 0.5 - 4.5) / 3.5) * 0.4));
  }
  hc(0, 9, 20, 21, CHROME); // vòng miệng vòi
  // Nắp, ốc chèn và ty
  hc(8, 15, 4, 5, CHROME);
  vc(9, 14, 3, 3, SLATE);
  vc(11, 12, 1, 2, CHROME);
  // Tay vặn chữ thập đỏ: thanh ngang + 3 núm tròn
  hc(3, 20, 0, 2, RED);
  for (const cx of [4.5, 11.5, 18.5]) for (let y = 0; y <= 3; y++) for (let x = Math.floor(cx - 2); x <= Math.ceil(cx + 1); x++) {
    const dx = x + 0.5 - (cx + 0.5), dy = y + 0.5 - 1.6;
    if (dx * dx + dy * dy <= 5) p.set(x, y, pick(RED, sphere(dx, dy, 2.3, 2)));
  }
  // Lật ngang khi ống vào từ Tây
  const draw = new Pix(24, 24);
  for (const [i, c] of p.m) { const x = i % 24, y = Math.floor(i / 24); draw.set(entry === 1 ? x : 23 - x, y, c); }
  draw.draw(ctx, ox, oy, true, 1);
  if (flow > 0) {
    const sx = entry === 1 ? 2 : 17;
    for (let y = 22; y <= 23; y++) for (let x = sx; x <= sx + 4; x++) {
      ctx.fillStyle = (x + y + Math.floor(now / 80)) % 3 === 0 ? '#ffffff' : x === sx ? '#8eeefc' : '#46cbea';
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}
