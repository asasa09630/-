// 飛鏢小遊戲：準星會自己晃動，點擊時機決定落點。
import { ECONOMY } from '../config.js';

const SECTORS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const SIZE = 340;
const C = SIZE / 2;
const R = 128; // 計分區半徑

// 以「相對半徑」定義環
const BULL = 0.06, OUTER_BULL = 0.13, TRIPLE_IN = 0.52, TRIPLE_OUT = 0.59, DOUBLE_IN = 0.9, DOUBLE_OUT = 1.0;

export function scoreAt(x, y) {
  const dx = x - C, dy = y - C;
  const r = Math.hypot(dx, dy) / R;
  if (r <= BULL) return { points: 50, label: '紅心 50' };
  if (r <= OUTER_BULL) return { points: 25, label: '外圈紅心 25' };
  if (r > DOUBLE_OUT) return { points: 0, label: '脫靶' };
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  const idx = Math.floor((((deg + 90 + 9) % 360) + 360) % 360 / 18);
  const n = SECTORS[idx];
  if (r >= TRIPLE_IN && r <= TRIPLE_OUT) return { points: n * 3, label: `三倍 ${n}×3` };
  if (r >= DOUBLE_IN) return { points: n * 2, label: `雙倍 ${n}×2` };
  return { points: n, label: `${n}` };
}

function drawBoard(ctx) {
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(C, C, R * 1.2, 0, Math.PI * 2);
  ctx.fill();
  const ring = (rOut, rIn, colorA, colorB) => {
    for (let i = 0; i < 20; i++) {
      const a0 = ((-90 - 9 + i * 18) * Math.PI) / 180;
      const a1 = a0 + (18 * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(C, C, rOut * R, a0, a1);
      ctx.arc(C, C, rIn * R, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
      ctx.fill();
    }
  };
  ring(DOUBLE_OUT, DOUBLE_IN, '#d6333a', '#1f9d55');
  ring(DOUBLE_IN, TRIPLE_OUT, '#1b1b1b', '#efe3c4');
  ring(TRIPLE_OUT, TRIPLE_IN, '#d6333a', '#1f9d55');
  ring(TRIPLE_IN, OUTER_BULL, '#1b1b1b', '#efe3c4');
  ctx.beginPath();
  ctx.arc(C, C, OUTER_BULL * R, 0, Math.PI * 2);
  ctx.fillStyle = '#1f9d55';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(C, C, BULL * R, 0, Math.PI * 2);
  ctx.fillStyle = '#d6333a';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  SECTORS.forEach((n, i) => {
    const a = ((-90 + i * 18) * Math.PI) / 180;
    ctx.fillText(String(n), C + Math.cos(a) * R * 1.11, C + Math.sin(a) * R * 1.11);
  });
}

export { drawBoard };

// 在 container 內開一局，結束時 resolve 總分。
export function playDarts(container) {
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  return new Promise((resolve) => {
    container.innerHTML = `
      <div class="darts">
        <div class="darts-info"><span class="darts-left"></span><span class="darts-score">0 分</span></div>
        <div class="darts-stage">
          <canvas width="${SIZE * DPR}" height="${SIZE * DPR}" class="darts-board"></canvas>
          <canvas width="${SIZE * DPR}" height="${SIZE * DPR}" class="darts-fx"></canvas>
        </div>
        <div class="darts-msg">準星會晃動，抓準時機點一下射出飛鏢！</div>
      </div>`;
    const board = container.querySelector('.darts-board');
    const fx = container.querySelector('.darts-fx');
    const left = container.querySelector('.darts-left');
    const scoreEl = container.querySelector('.darts-score');
    const msg = container.querySelector('.darts-msg');
    const bctx = board.getContext('2d');
    bctx.scale(DPR, DPR);
    drawBoard(bctx);
    const ctx = fx.getContext('2d');
    ctx.scale(DPR, DPR);

    const darts = [];
    let total = 0;
    let t = Math.random() * 10;
    let last = performance.now();
    let running = true;
    let cooldown = false;
    const speed = 1 + Math.random() * 0.2;

    const aim = () => ({
      x: C + Math.sin(t * 1.7 * speed) * R * 0.95,
      y: C + Math.sin(t * 2.3 * speed + 1.3) * R * 0.95,
    });

    const updateInfo = () => {
      left.textContent = `剩餘飛鏢 ${'🎯'.repeat(ECONOMY.dartsPerRound - darts.length)}`;
      scoreEl.textContent = `${total} 分`;
    };
    updateInfo();

    function frame(now) {
      if (!running) return;
      t += (now - last) / 1000;
      last = now;
      ctx.clearRect(0, 0, SIZE, SIZE);
      for (const d of darts) {
        ctx.fillStyle = '#ffd400';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (darts.length < ECONOMY.dartsPerRound && !cooldown) {
        const { x, y } = aim();
        ctx.strokeStyle = '#00ffd0';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 12, 0, Math.PI * 2);
        ctx.moveTo(x - 18, y); ctx.lineTo(x + 18, y);
        ctx.moveTo(x, y - 18); ctx.lineTo(x, y + 18);
        ctx.stroke();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    fx.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!running || cooldown || darts.length >= ECONOMY.dartsPerRound) return;
      const p = aim();
      // 手會抖一下
      const x = p.x + (Math.random() - 0.5) * 10;
      const y = p.y + (Math.random() - 0.5) * 10;
      const s = scoreAt(x, y);
      darts.push({ x, y });
      total += s.points;
      msg.textContent = s.points ? `命中！${s.label}` : '脫靶了…';
      updateInfo();
      cooldown = true;
      setTimeout(() => {
        cooldown = false;
        if (darts.length >= ECONOMY.dartsPerRound) {
          running = false;
          resolve(total);
        }
      }, 650);
    });
  });
}
