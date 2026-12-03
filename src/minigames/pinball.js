// 彈珠台：點畫面左半邊揮左擋板、右半邊揮右擋板（電腦可用 ← → 或 Z /）。
// 撞彈跳柱 +10，點亮星星 +25，四顆星都亮 +100。3 顆球，最多 60 秒。
import { makeCanvas, runLoop, bigText } from './common.js';

const W = 330, H = 480, BALL_R = 8, GRAVITY = 520, MAX_V = 950;
const BALLS = 3, TIME_LIMIT = 60, SUBSTEPS = 8;
const FLIP_LEN = 52, FLIP_R = 6, REST = 0.5, UP = -0.45, FLIP_SPEED = 20;

// 牆壁線段
const WALLS = [
  [20, 470, 20, 90], [20, 90, 70, 40], [70, 40, 260, 40], [260, 40, 310, 90], [310, 90, 310, 470],
  [20, 360, 100, 418], [310, 360, 230, 418],          // 擋板上方的斜導板
  [60, 300, 60, 345], [270, 300, 270, 345],          // 兩側小護欄
];
const BUMPERS = [
  { x: 115, y: 165, r: 20 }, { x: 215, y: 165, r: 20 }, { x: 165, y: 235, r: 20 },
];
const STARS = [
  { x: 95, y: 95 }, { x: 145, y: 80 }, { x: 195, y: 80 }, { x: 245, y: 95 },
];

export function playPinball(container) {
  return new Promise((resolve) => {
    const { canvas, ctx, toLocal } = makeCanvas(container, W, H);
    const flippers = [
      { px: 100, py: 418, side: -1, a: REST, held: false, tip: null, prevTip: null },
      { px: 230, py: 418, side: 1, a: REST, held: false, tip: null, prevTip: null },
    ];
    const bumpers = BUMPERS.map((b) => ({ ...b, flash: 0 }));
    const stars = STARS.map((s) => ({ ...s, on: false, flash: 0 }));
    const pointers = new Map();
    const pops = [];
    let ball = null, ballsLeft = BALLS, respawn = 0.6;
    let score = 0, t = 0, finished = false, finishedAt = 0;

    // 左擋板往右下延伸，右擋板往左下延伸
    function tip(f) {
      const dx = Math.cos(f.a) * FLIP_LEN;
      return { x: f.side < 0 ? f.px + dx : f.px - dx, y: f.py + Math.sin(f.a) * FLIP_LEN };
    }

    function setHeld() {
      flippers[0].held = [...pointers.values()].includes(0) || keys.left;
      flippers[1].held = [...pointers.values()].includes(1) || keys.right;
    }
    const keys = { left: false, right: false };
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const p = toLocal(e);
      pointers.set(e.pointerId, p.x < W / 2 ? 0 : 1);
      setHeld();
    });
    const up = (e) => { pointers.delete(e.pointerId); setHeld(); };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('pointerleave', up);
    const onKey = (down) => (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'z' || e.key === 'Z') keys.left = down;
      else if (e.key === 'ArrowRight' || e.key === '/' || e.key === 'm' || e.key === 'M') keys.right = down;
      else return;
      e.preventDefault();
      setHeld();
    };
    const kd = onKey(true), ku = onKey(false);
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);

    function spawn() {
      ball = { x: 250, y: 70, vx: -170 - Math.random() * 80, vy: 40 };
    }

    function addScore(n, x, y, color = '#fff') {
      score += n;
      pops.push({ text: `+${n}`, x, y, t: 0, color });
    }

    // 球撞線段；sv = 線段在接觸點的速度（擋板揮動用）
    function collideSegment(ax, ay, bx, by, thick, e, sv) {
      const abx = bx - ax, aby = by - ay;
      const len2 = abx * abx + aby * aby;
      let s = ((ball.x - ax) * abx + (ball.y - ay) * aby) / len2;
      s = Math.max(0, Math.min(1, s));
      const cx = ax + abx * s, cy = ay + aby * s;
      let nx = ball.x - cx, ny = ball.y - cy;
      const d = Math.hypot(nx, ny);
      const minD = BALL_R + thick;
      if (d >= minD || d === 0) return false;
      nx /= d; ny /= d;
      ball.x = cx + nx * minD;
      ball.y = cy + ny * minD;
      const svx = sv ? sv.x * s : 0, svy = sv ? sv.y * s : 0;
      const rvx = ball.vx - svx, rvy = ball.vy - svy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        ball.vx -= (1 + e) * vn * nx;
        ball.vy -= (1 + e) * vn * ny;
      }
      return true;
    }

    function step(h) {
      for (const f of flippers) {
        const want = f.held ? UP : REST;
        const da = want - f.a;
        f.a += Math.sign(da) * Math.min(Math.abs(da), FLIP_SPEED * h);
        f.prevTip = f.tip || tip(f);
        f.tip = tip(f);
      }
      if (!ball) return;
      ball.vy += GRAVITY * h;
      const sp = Math.hypot(ball.vx, ball.vy);
      if (sp > MAX_V) { ball.vx *= MAX_V / sp; ball.vy *= MAX_V / sp; }
      ball.x += ball.vx * h;
      ball.y += ball.vy * h;
      for (const w of WALLS) collideSegment(w[0], w[1], w[2], w[3], 2, 0.45, null);
      for (const f of flippers) {
        const sv = { x: (f.tip.x - f.prevTip.x) / h, y: (f.tip.y - f.prevTip.y) / h };
        collideSegment(f.px, f.py, f.tip.x, f.tip.y, FLIP_R, 0.25, sv);
      }
      for (const b of bumpers) {
        const dx = ball.x - b.x, dy = ball.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < b.r + BALL_R && d > 0) {
          const nx = dx / d, ny = dy / d;
          ball.x = b.x + nx * (b.r + BALL_R);
          ball.y = b.y + ny * (b.r + BALL_R);
          const kick = Math.max(420, Math.hypot(ball.vx, ball.vy) * 0.9);
          ball.vx = nx * kick;
          ball.vy = ny * kick;
          if (b.flash <= 0) addScore(10, b.x, b.y - 28);
          b.flash = 0.18;
        }
      }
      for (const s of stars) {
        if (!s.on && Math.hypot(ball.x - s.x, ball.y - s.y) < BALL_R + 10) {
          s.on = true;
          s.flash = 0.4;
          addScore(25, s.x, s.y + 22, '#ffd36b');
          if (stars.every((x) => x.on)) {
            addScore(100, W / 2, 130, '#ffd36b');
            setTimeout(() => stars.forEach((x) => { x.on = false; }), 500);
          }
        }
      }
      if (ball.y > H + 20) {
        ball = null;
        ballsLeft--;
        respawn = 0.9;
      }
    }

    function finish() {
      finished = true;
      finishedAt = t;
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      setTimeout(() => resolve(score), 900);
    }

    function drawFlipper(f) {
      ctx.strokeStyle = '#ffd36b';
      ctx.lineCap = 'round';
      ctx.lineWidth = FLIP_R * 2 + 2;
      ctx.beginPath(); ctx.moveTo(f.px, f.py); ctx.lineTo(f.tip.x, f.tip.y); ctx.stroke();
      ctx.strokeStyle = '#ff5470';
      ctx.lineWidth = FLIP_R * 2 - 4;
      ctx.beginPath(); ctx.moveTo(f.px, f.py); ctx.lineTo(f.tip.x, f.tip.y); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(f.px, f.py, 3, 0, Math.PI * 2); ctx.fill();
    }

    runLoop((dt) => {
      if (!finished) {
        t += dt;
        const h = dt / SUBSTEPS;
        for (let i = 0; i < SUBSTEPS; i++) step(h);
        if (!ball && ballsLeft > 0) {
          respawn -= dt;
          if (respawn <= 0) spawn();
        }
        if (ballsLeft <= 0 || t >= TIME_LIMIT) finish();
      } else {
        t += dt;
      }
      for (const b of bumpers) b.flash = Math.max(0, b.flash - dt);
      for (const s of stars) s.flash = Math.max(0, s.flash - dt);

      // 背景
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1b1446'); g.addColorStop(1, '#0b0a24');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 40; i++) ctx.fillRect((i * 73) % W, (i * 131) % H, 2, 2);

      // 牆
      ctx.strokeStyle = '#5ad1ff';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.shadowColor = '#5ad1ff';
      ctx.shadowBlur = 8;
      for (const w of WALLS) { ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[2], w[3]); ctx.stroke(); }
      ctx.shadowBlur = 0;

      // 星星
      for (const s of stars) {
        ctx.font = `${s.on ? 22 : 18}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.globalAlpha = s.on ? 1 : 0.35;
        ctx.fillText('⭐', s.x, s.y);
        ctx.globalAlpha = 1;
      }
      // 彈跳柱
      for (const b of bumpers) {
        ctx.fillStyle = b.flash > 0 ? '#fff6cf' : '#ff5ea8';
        ctx.shadowColor = '#ff5ea8';
        ctx.shadowBlur = b.flash > 0 ? 24 : 10;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#2a0c2a';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.55, 0, Math.PI * 2); ctx.fill();
        bigText(ctx, '10', b.x, b.y + 1, 11);
      }
      for (const f of flippers) drawFlipper(f);
      if (ball) {
        const bg = ctx.createRadialGradient(ball.x - 3, ball.y - 3, 1, ball.x, ball.y, BALL_R);
        bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#8a93a8');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2); ctx.fill();
      }

      // 上方資訊
      bigText(ctx, `${score} 分`, W / 2, 20, 18, '#ffd36b');
      bigText(ctx, '●'.repeat(Math.max(0, ballsLeft - (ball ? 1 : 0))), 40, 20, 12, '#cfd6e6');
      bigText(ctx, `${Math.max(0, Math.ceil(TIME_LIMIT - t))} 秒`, 285, 20, 13);
      // 操作提示
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, 440, W / 2 - 1, 40);
      ctx.fillRect(W / 2 + 1, 440, W / 2 - 1, 40);
      bigText(ctx, '點左邊', W / 4, 462, 12, flippers[0].held ? '#ffd36b' : '#9aa3c0');
      bigText(ctx, '點右邊', (W * 3) / 4, 462, 12, flippers[1].held ? '#ffd36b' : '#9aa3c0');

      for (const p of pops) {
        p.t += dt;
        bigText(ctx, p.text, p.x, p.y - p.t * 40, 16, p.color);
      }
      while (pops.length && pops[0].t > 0.7) pops.shift();
      if (finished) bigText(ctx, ballsLeft <= 0 ? '沒球了！' : '時間到！', W / 2, H / 2, 34, '#ffd36b');
      return !(finished && t - finishedAt > 1.5);
    }, canvas);
  });
}
