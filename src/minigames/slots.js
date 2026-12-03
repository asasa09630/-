// 拉霸目押機：往下拉右邊的拉桿（或點一下）讓滾輪轉起來，再按滾輪下面的三個停止鈕。
// 滾輪速度固定，按下去就停在當下那格，沒有暗中調整。免費玩。
import { SLOT_SYMBOLS, SLOT_PAYOUT } from '../config.js';
import { makeCanvas, runLoop, bigText, roundRect } from './common.js';

const W = 330, H = 400;
const SPEEDS = [9, 11, 13]; // 每秒轉過幾格
const N = SLOT_SYMBOLS.length;
const REEL_Y = 108, REEL_H = 150, REEL_W = 76, REEL_X = [22, 106, 190];
const BTN_Y = 292, BTN_R = 22;
const LEVER_X = 300, LEVER_TOP = 90, LEVER_BOTTOM = 230;

export function slotPayout(idx) {
  const [a, b, c] = idx;
  const seven = SLOT_SYMBOLS.indexOf('7️⃣');
  if (a === b && b === c) return a === seven ? SLOT_PAYOUT.triple7 : SLOT_PAYOUT.triple;
  if (a === b || b === c || a === c) return SLOT_PAYOUT.pair;
  return 0;
}

export function playSlots(container) {
  return new Promise((resolve) => {
    const { canvas, ctx, toLocal } = makeCanvas(container, W, H);
    const pos = [0, 1, 2].map(() => Math.random() * N);
    const stopped = [null, null, null];
    const speed = [0, 0, 0];
    const press = [0, 0, 0];
    let phase = 'ready'; // ready → spinning → done
    let pull = 0;        // 拉桿拉下的程度 0~1
    let dragging = null;
    let t = 0, win = 0, doneAt = 0;

    const leverKnob = () => ({ x: LEVER_X, y: LEVER_TOP + pull * (LEVER_BOTTOM - LEVER_TOP) });

    function startSpin() {
      if (phase !== 'ready') return;
      phase = 'spinning';
      if (navigator.vibrate) try { navigator.vibrate(30); } catch { /* 不支援就算了 */ }
    }

    function stopReel(i) {
      if (phase !== 'spinning' || stopped[i] != null || speed[i] < SPEEDS[i] * 0.9) return;
      stopped[i] = Math.round(pos[i]) % N;
      pos[i] = stopped[i];
      press[i] = 1;
      if (stopped.every((x) => x != null)) {
        phase = 'done';
        win = slotPayout(stopped);
        doneAt = t;
        setTimeout(() => resolve(win), 1300);
      }
    }

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const p = toLocal(e);
      if (phase === 'ready' && Math.abs(p.x - LEVER_X) < 30 && p.y > LEVER_TOP - 30 && p.y < LEVER_BOTTOM + 20) {
        dragging = { startY: p.y, startPull: pull, moved: false, id: e.pointerId };
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
      for (let i = 0; i < 3; i++) {
        const bx = REEL_X[i] + REEL_W / 2;
        if (Math.hypot(p.x - bx, p.y - BTN_Y) < BTN_R + 10) stopReel(i);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging || dragging.id !== e.pointerId) return;
      const p = toLocal(e);
      const d = (p.y - dragging.startY) / (LEVER_BOTTOM - LEVER_TOP);
      if (Math.abs(p.y - dragging.startY) > 6) dragging.moved = true;
      pull = Math.max(0, Math.min(1, dragging.startPull + d));
      if (pull > 0.85) { dragging = null; startSpin(); }
    });
    const release = (e) => {
      if (!dragging || dragging.id !== e.pointerId) return;
      // 沒拖動只是點一下，也當作拉下去
      if (!dragging.moved) { pull = 1; startSpin(); }
      dragging = null;
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    function drawReel(i) {
      const x = REEL_X[i], y = REEL_Y, w = REEL_W, h = REEL_H;
      ctx.save();
      roundRect(ctx, x, y, w, h, 10);
      ctx.fillStyle = '#fbf6e8'; ctx.fill();
      ctx.clip();
      const p = pos[i];
      const base = Math.floor(p);
      const frac = p - base;
      const blur = speed[i] > 4 && stopped[i] == null;
      for (let k = -2; k <= 2; k++) {
        const sym = SLOT_SYMBOLS[((base + k) % N + N) % N];
        const cy = y + h / 2 + (k - frac) * 56;
        ctx.font = '40px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.globalAlpha = blur ? 0.55 : stopped[i] == null ? 0.9 : (k === 0 ? 1 : 0.35);
        ctx.fillText(sym, x + w / 2, cy);
        if (blur) { ctx.globalAlpha = 0.2; ctx.fillText(sym, x + w / 2, cy - 14); }
      }
      ctx.globalAlpha = 1;
      const shade = ctx.createLinearGradient(0, y, 0, y + h);
      shade.addColorStop(0, 'rgba(0,0,0,0.5)'); shade.addColorStop(0.28, 'rgba(0,0,0,0)');
      shade.addColorStop(0.72, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,0.5)');
      ctx.fillStyle = shade; ctx.fillRect(x, y, w, h);
      ctx.restore();
      ctx.strokeStyle = '#d9b45f'; ctx.lineWidth = 3;
      roundRect(ctx, x, y, w, h, 10); ctx.stroke();
    }

    function drawButton(i) {
      const x = REEL_X[i] + REEL_W / 2, y = BTN_Y + press[i] * 3;
      const ready = phase === 'spinning' && stopped[i] == null && speed[i] >= SPEEDS[i] * 0.9;
      ctx.fillStyle = '#3a0d0d';
      ctx.beginPath(); ctx.ellipse(x, BTN_Y + 7, BTN_R + 3, BTN_R * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(x - 6, y - 6, 2, x, y, BTN_R);
      const lit = ready && Math.sin(t * 10) > -0.3;
      g.addColorStop(0, lit ? '#ffb3b3' : '#c96a6a'); g.addColorStop(1, lit ? '#e01e37' : '#7a2323');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, BTN_R, 0, Math.PI * 2); ctx.fill();
      bigText(ctx, '停', x, y + 1, 15, '#fff');
    }

    function drawLever() {
      const k = leverKnob();
      // 底座
      ctx.fillStyle = '#7d6328';
      roundRect(ctx, LEVER_X - 12, LEVER_BOTTOM - 4, 24, 40, 8); ctx.fill();
      ctx.fillStyle = '#d9b45f';
      roundRect(ctx, LEVER_X - 9, LEVER_BOTTOM, 18, 30, 6); ctx.fill();
      // 桿子（拉下時往前倒，看起來變短）
      ctx.strokeStyle = '#d6dbe3'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(LEVER_X, LEVER_BOTTOM + 8); ctx.lineTo(k.x, k.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(LEVER_X - 2, LEVER_BOTTOM + 6); ctx.lineTo(k.x - 2, k.y + 4); ctx.stroke();
      // 紅色球頭
      const r = 17 - pull * 3;
      const g = ctx.createRadialGradient(k.x - 5, k.y - 5, 2, k.x, k.y, r);
      g.addColorStop(0, '#ff9a9a'); g.addColorStop(1, '#b0101e');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(k.x, k.y, r, 0, Math.PI * 2); ctx.fill();
      if (phase === 'ready' && !dragging && pull < 0.05) {
        const bob = Math.sin(t * 4) * 5;
        bigText(ctx, '⬇', LEVER_X, LEVER_TOP - 32 + bob, 18, '#ffd36b');
      }
    }

    runLoop((dt) => {
      t += dt;
      // 拉桿放開後彈回去
      if (!dragging && phase !== 'ready') pull = Math.max(0, pull - dt * 3);
      for (let i = 0; i < 3; i++) {
        if (phase !== 'ready' && stopped[i] == null) speed[i] = Math.min(SPEEDS[i], speed[i] + SPEEDS[i] * dt * 2.5);
        if (stopped[i] == null) pos[i] = (pos[i] + speed[i] * dt) % N;
        press[i] = Math.max(0, press[i] - dt * 4);
      }

      // 機殼
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#5a1010'); g.addColorStop(0.5, '#2a0808'); g.addColorStop(1, '#140404');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1a0606';
      roundRect(ctx, 8, 6, 268, H - 12, 18); ctx.fill();
      ctx.strokeStyle = '#d9b45f'; ctx.lineWidth = 3;
      roundRect(ctx, 8, 6, 268, H - 12, 18); ctx.stroke();
      // 頂部招牌與跑馬燈
      const sign = ctx.createLinearGradient(0, 14, 0, 78);
      sign.addColorStop(0, '#ffe28a'); sign.addColorStop(1, '#c98a1a');
      ctx.fillStyle = sign;
      roundRect(ctx, 20, 14, 244, 64, 12); ctx.fill();
      bigText(ctx, '7 7 7  拉霸機', 142, 44, 26, '#b0101e');
      for (let i = 0; i < 18; i++) {
        const lx = 28 + i * 13.5;
        const on = phase === 'done' && win > 0 ? Math.sin(t * 14 + i) > 0 : (Math.floor(t * 6) + i) % 3 === 0;
        ctx.fillStyle = on ? '#fff6cf' : '#7a5a1a';
        ctx.beginPath(); ctx.arc(lx, 86, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#0c0303';
      roundRect(ctx, 14, REEL_Y - 8, 256, REEL_H + 16, 12); ctx.fill();
      for (let i = 0; i < 3; i++) drawReel(i);
      // 中獎線
      const flash = phase === 'done' && win > 0;
      ctx.strokeStyle = flash ? `rgba(255,80,80,${0.5 + 0.5 * Math.sin(t * 12)})` : 'rgba(255,80,80,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(14, REEL_Y + REEL_H / 2); ctx.lineTo(270, REEL_Y + REEL_H / 2); ctx.stroke();
      for (let i = 0; i < 3; i++) drawButton(i);
      // 賠率表
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      roundRect(ctx, 20, 328, 244, 56, 10); ctx.fill();
      bigText(ctx, `7️⃣7️⃣7️⃣ ${SLOT_PAYOUT.triple7} 張`, 142, 344, 13, '#ffd36b');
      bigText(ctx, `三個一樣 ${SLOT_PAYOUT.triple} 張・兩個一樣 ${SLOT_PAYOUT.pair} 張`, 142, 368, 12, '#f3d27a');
      drawLever();

      if (phase === 'ready') bigText(ctx, '往下拉拉桿！', 142, REEL_Y + REEL_H / 2, 20, '#fff');
      if (phase === 'done') {
        const text = win >= SLOT_PAYOUT.triple7 ? '大獎！777' : win > 0 ? `中獎 ${win} 張！` : '沒對上…';
        bigText(ctx, text, 142, REEL_Y + REEL_H / 2 - 50, 24, win ? '#ffd36b' : '#fff');
      }
      return !(phase === 'done' && t - doneAt > 1.6);
    }, canvas);
  });
}
