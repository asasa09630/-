// 保齡球物理（不畫畫面），遊戲和模擬測試共用。
// 座標：x 是球道橫向（中間 0，左負右正），z 是往前的距離（0 是犯規線，越大越遠）。
export const LANE_W = 105;       // 球道寬
export const LANE_LEN = 640;     // 犯規線到最後一排瓶
export const BALL_R = 11;
export const PIN_R = 6.5;
export const HEAD_Z = 560;       // 1 號瓶位置
const PIN_GAP = 30, ROW_GAP = 26;
// 可調參數（模擬測試會改這裡來找手感）
export const TUNE = {
  ballMass: 2.5, pinMass: 1,
  eBallPin: 0.2, ePinPin: 0.45,
  pinDamp: 5,       // 瓶子在木板上滑動的摩擦
  fallDist: 4,      // 被推動超過這距離就算倒
  downR: 1.4,       // 倒下的瓶子碰撞半徑放大倍數
};
export const BALL_SPEED = 820;

// 10 支瓶的位置；standing 可指定哪些還站著（第二球用）
export function rack(standing) {
  const pins = [];
  let id = 0;
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) {
      const x = (i - row / 2) * PIN_GAP;
      const z = HEAD_Z + row * ROW_GAP;
      const up = !standing || standing.includes(id);
      pins.push({ id, x, z, x0: x, z0: z, vx: 0, vz: 0, down: !up, gone: !up, tilt: 0 });
      id++;
    }
  }
  return pins;
}

function bounce(a, b, ma, mb, ra, rb, e) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const d = Math.hypot(dx, dz);
  if (d >= ra + rb || d === 0) return false;
  const nx = dx / d, nz = dz / d;
  const tot = 1 / ma + 1 / mb;
  const overlap = ra + rb - d;
  a.x -= (nx * overlap) / ma / tot; a.z -= (nz * overlap) / ma / tot;
  b.x += (nx * overlap) / mb / tot; b.z += (nz * overlap) / mb / tot;
  const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  if (rv < 0) {
    const j = (-(1 + e) * rv) / tot;
    a.vx -= (j / ma) * nx; a.vz -= (j / ma) * nz;
    b.vx += (j / mb) * nx; b.vz += (j / mb) * nz;
  }
  return true;
}

// 出手：x 是站位，angle 是方向（弧度，正的往右），hook 是旋轉造成的側向加速度
export function launch(x, angle, hook = 0) {
  return { x, z: 20, vx: Math.sin(angle) * BALL_SPEED, vz: Math.cos(angle) * BALL_SPEED, hook, gutter: false, done: false };
}

// 前進 h 秒
export function step(ball, pins, h) {
  if (ball && !ball.done) {
    // 球在後半段才開始轉彎（模擬旋轉吃到球道）
    if (!ball.gutter && ball.z > 260) ball.vx += ball.hook * h;
    ball.x += ball.vx * h;
    ball.z += ball.vz * h;
    if (!ball.gutter && Math.abs(ball.x) > LANE_W / 2 - BALL_R * 0.3) {
      ball.gutter = true;
      ball.x = Math.sign(ball.x) * (LANE_W / 2 + 10);
      ball.vx = 0;
    }
    if (!ball.gutter) for (const p of pins) if (!p.gone) bounce(ball, p, TUNE.ballMass, TUNE.pinMass, BALL_R, PIN_R, TUNE.eBallPin);
    if (ball.z > LANE_LEN + 80) ball.done = true;
  }
  const damp = Math.exp(-TUNE.pinDamp * h);
  for (const p of pins) {
    if (p.gone) continue;
    p.x += p.vx * h;
    p.z += p.vz * h;
    p.vx *= damp; p.vz *= damp;
    if (!p.down && Math.hypot(p.x - p.x0, p.z - p.z0) > TUNE.fallDist) p.down = true;
    if (p.down) p.tilt = Math.min(1, p.tilt + h * 6);
    if (Math.abs(p.x) > LANE_W / 2 + 6 || p.z > LANE_LEN + 60) { p.gone = true; p.down = true; }
  }
  for (let i = 0; i < pins.length; i++) {
    const a = pins[i];
    if (a.gone) continue;
    for (let j = i + 1; j < pins.length; j++) {
      const b = pins[j];
      if (b.gone) continue;
      // 倒下的瓶子躺平後比較長，碰撞半徑大一點
      const ra = a.down ? PIN_R * TUNE.downR : PIN_R, rb = b.down ? PIN_R * TUNE.downR : PIN_R;
      bounce(a, b, TUNE.pinMass, TUNE.pinMass, ra, rb, TUNE.ePinPin);
    }
  }
}

export function settled(ball, pins) {
  return (!ball || ball.done) && pins.every((p) => p.gone || Math.hypot(p.vx, p.vz) < 8);
}

// 一次模擬到底，回傳倒了幾支（給測試用）
export function simulate(x, angle, hook = 0, standing) {
  const pins = rack(standing);
  const ball = launch(x, angle, hook);
  for (let t = 0; t < 6; t += 1 / 240) {
    step(ball, pins, 1 / 240);
    if (t > 0.5 && settled(ball, pins)) break;
  }
  return pins.filter((p) => p.down && (!standing || standing.includes(p.id))).length;
}
