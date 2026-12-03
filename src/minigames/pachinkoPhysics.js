// 夜市賓果彈珠台的物理（不畫畫面），遊戲和模擬測試共用。
// 台面：左上角是 (0,0)，鋼珠從右邊發射道往上衝，繞過頂部弧線後從上方落進釘子陣，最後掉進 5×5 的號碼洞或底部出口。
export const BOARD = { left: 18, right: 258, top: 64, bottom: 452 };
export const BALL_R = 6, HOLE_R = 11, NAIL_R = 2.4;
export const GRID = 5;
const GRAVITY = 360, E_NAIL = 0.45, MAX_V = 520;
// 每一排的進洞範圍（鋼珠中心離洞中心多近就會掉進去）。上排窄、下排寬，鋼珠才會平均分散
export const TUNE = { capture: [2, 3.5, 5.5, 9, 13] };

export const HOLES = [];
for (let r = 0; r < GRID; r++) {
  for (let c = 0; c < GRID; c++) {
    HOLES.push({ id: r * GRID + c, r, c, x: 48 + c * 45, y: 150 + r * 64 });
  }
}

export const NAILS = [];
for (let row = 0, y = 104; y < 440; row++, y += 26) {
  for (let x = 30 + (row % 2) * 15; x < BOARD.right - 8; x += 30) {
    if (HOLES.some((h) => Math.hypot(h.x - x, h.y - y) < HOLE_R + 9)) continue;
    NAILS.push({ x, y });
  }
}
// 每個洞上方左右各一根「導釘」，像真的台子一樣讓洞比較難進
for (const h of HOLES) {
  NAILS.push({ x: h.x - 13, y: h.y - 12 }, { x: h.x + 13, y: h.y - 12 });
}

// 發射：power 0~1。太小力會掉回發射道（重打，不扣球）。
// 從頂部弧線出來的位置由力道決定：越大力越往左，再加一點隨機。
export function launchBall(power, rng = Math.random) {
  if (power < 0.18) return null;
  const k = (power - 0.18) / 0.82;
  const x = BOARD.right - 18 - k * 205 + (rng() - 0.5) * 34;
  return { x: Math.max(BOARD.left + 10, x), y: BOARD.top + 8, vx: -(30 + k * 70) * (0.7 + rng() * 0.6), vy: 10, hole: null, out: false };
}

export function stepBall(b, h, rng = Math.random) {
  if (b.hole != null || b.out) return;
  b.vy += GRAVITY * h;
  const sp = Math.hypot(b.vx, b.vy);
  if (sp > MAX_V) { b.vx *= MAX_V / sp; b.vy *= MAX_V / sp; }
  b.x += b.vx * h;
  b.y += b.vy * h;
  if (b.x < BOARD.left + BALL_R) { b.x = BOARD.left + BALL_R; b.vx = Math.abs(b.vx) * 0.5; }
  if (b.x > BOARD.right - BALL_R) { b.x = BOARD.right - BALL_R; b.vx = -Math.abs(b.vx) * 0.5; }
  for (const n of NAILS) {
    const dx = b.x - n.x, dy = b.y - n.y;
    const d = Math.hypot(dx, dy);
    const min = BALL_R + NAIL_R;
    if (d < min && d > 0) {
      const nx = dx / d, ny = dy / d;
      b.x = n.x + nx * min;
      b.y = n.y + ny * min;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= (1 + E_NAIL) * vn * nx;
        b.vy -= (1 + E_NAIL) * vn * ny;
        // 釘子不是完美的，撞到會有一點亂彈
        b.vx += (rng() - 0.5) * 40;
      }
    }
  }
  for (const hole of HOLES) {
    if (Math.hypot(b.x - hole.x, b.y - hole.y) < TUNE.capture[hole.r]) { b.hole = hole.id; return; }
  }
  if (b.y > BOARD.bottom) b.out = true;
}

// 數已經連成幾條線（橫 5、直 5、斜 2）
export function countLines(lit) {
  const on = (r, c) => lit.has(r * GRID + c);
  let n = 0;
  for (let r = 0; r < GRID; r++) if ([0, 1, 2, 3, 4].every((c) => on(r, c))) n++;
  for (let c = 0; c < GRID; c++) if ([0, 1, 2, 3, 4].every((r) => on(r, c))) n++;
  if ([0, 1, 2, 3, 4].every((i) => on(i, i))) n++;
  if ([0, 1, 2, 3, 4].every((i) => on(i, 4 - i))) n++;
  return n;
}

// 整顆鋼珠跑完，回傳落在哪個洞（null 代表從底部出去）
export function simulateBall(power, rng = Math.random) {
  const b = launchBall(power, rng);
  if (!b) return undefined;
  for (let i = 0; i < 4000 && b.hole == null && !b.out; i++) stepBall(b, 1 / 240, rng);
  return b.hole;
}
