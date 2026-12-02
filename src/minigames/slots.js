// 目押老虎機：滾輪速度固定，按停止就停在當下那格，沒有暗中調整。
import { SLOT_SYMBOLS, SLOT_PAYOUT } from '../config.js';
import { makeCanvas, runLoop, bigText, roundRect } from './common.js';

const W = 330, H = 250;
const SPEEDS = [9, 11, 13]; // 每秒轉過幾格
const N = SLOT_SYMBOLS.length;

export function slotPayout(idx) {
  const [a, b, c] = idx;
  const seven = SLOT_SYMBOLS.indexOf('7️⃣');
  if (a === b && b === c) return a === seven ? SLOT_PAYOUT.triple7 : SLOT_PAYOUT.triple;
  if (a === b || b === c || a === c) return SLOT_PAYOUT.pair;
  return 0;
}

export function playSlots(container) {
  return new Promise((resolve) => {
    const { canvas, ctx } = makeCanvas(container, W, H);
    const btn = document.createElement('button');
    btn.className = 'btn big-stop';
    btn.textContent = '停止第 1 輪';
    container.appendChild(btn);

    const pos = [0, 1, 2].map(() => Math.random() * N);
    const stopped = [null, null, null];
    let next = 0;
    let done = false;
    let flash = 0;

    btn.addEventListener('click', () => {
      if (next > 2) return;
      stopped[next] = Math.round(pos[next]) % N;
      pos[next] = stopped[next];
      next++;
      btn.textContent = next < 3 ? `停止第 ${next + 1} 輪` : '結算中…';
      btn.disabled = next > 2;
      if (next > 2) {
        done = true;
        const win = slotPayout(stopped);
        flash = win > 0 ? 1 : 0;
        setTimeout(() => { btn.remove(); resolve(win); }, 1100);
      }
    });

    runLoop((dt) => {
      for (let i = 0; i < 3; i++) if (stopped[i] == null) pos[i] = (pos[i] + SPEEDS[i] * dt) % N;
      // 機殼
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#3a2a0c'); g.addColorStop(1, '#120c04');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 3; i++) {
        const x = 18 + i * 102, y = 30, w = 90, h = 170;
        ctx.save();
        roundRect(ctx, x, y, w, h, 12);
        ctx.fillStyle = '#fbf6e8'; ctx.fill();
        ctx.clip();
        const p = pos[i];
        const base = Math.floor(p);
        const frac = p - base;
        for (let k = -2; k <= 2; k++) {
          const sym = SLOT_SYMBOLS[((base + k) % N + N) % N];
          const cy = y + h / 2 + (k - frac) * 62;
          ctx.font = '44px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.globalAlpha = stopped[i] == null ? 0.85 : (k === 0 ? 1 : 0.35);
          ctx.fillText(sym, x + w / 2, cy);
        }
        ctx.globalAlpha = 1;
        const shade = ctx.createLinearGradient(0, y, 0, y + h);
        shade.addColorStop(0, 'rgba(0,0,0,0.45)'); shade.addColorStop(0.3, 'rgba(0,0,0,0)');
        shade.addColorStop(0.7, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,0.45)');
        ctx.fillStyle = shade; ctx.fillRect(x, y, w, h);
        ctx.restore();
        ctx.strokeStyle = '#d9b45f'; ctx.lineWidth = 3;
        roundRect(ctx, x, y, w, h, 12); ctx.stroke();
      }
      ctx.strokeStyle = flash > 0 ? `rgba(255,80,80,${0.5 + 0.5 * Math.sin(performance.now() / 80)})` : 'rgba(255,80,80,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(10, 115); ctx.lineTo(W - 10, 115); ctx.stroke();
      bigText(ctx, `三個 7️⃣ ${SLOT_PAYOUT.triple7}・三個一樣 ${SLOT_PAYOUT.triple}・兩個一樣 ${SLOT_PAYOUT.pair}`, W / 2, 226, 12, '#f3d27a');
      return true;
    }, canvas);
  });
}
