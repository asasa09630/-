// 夜市賓果彈珠台：先選投幾張票券（就是倍率），一局 10 顆鋼珠。
// 往下拉右下角的發射桿再放開，拉越大力鋼珠飛越遠（越往左邊落）。
// 鋼珠落進 5×5 的號碼洞會點亮那格，最後看亮幾格、連成幾條線給獎，獎金乘上倍率。
// 獎金表經過模擬：亂拉的玩家平均拿回約 9 成，會平均分配力道的約 9 成 7，不會超過投入。
import { makeCanvas, runLoop, bigText, roundRect } from './common.js';
import { BOARD, BALL_R, HOLE_R, NAIL_R, HOLES, NAILS, launchBall, stepBall, countLines } from './pachinkoPhysics.js';

const W = 330, H = 530;
export const BETS = [1, 2, 3, 5];
export const BALLS = 10;
// 亮幾格給幾倍，連一條線再加幾倍
export const LIT_PRIZE = { 8: 1, 9: 2, 10: 4 };
export const LINE_PRIZE = 6;
const LANE_X = 282, PULL_MAX = 40;
const PLUNGER_Y = 434; // 發射桿頂端（畫面座標，沒拉的時候）
const OY = 52; // 台面往下移，上面留給資訊列

export function pachinkoPrize(lit, lines) {
  return (LIT_PRIZE[Math.min(10, lit)] || 0) + lines * LINE_PRIZE;
}

// opts.pay(n)：扣 n 張票券，成功回傳 true；opts.tickets()：目前有幾張
export function playPachinko(container, opts = {}) {
  return new Promise((resolve) => {
    const { canvas, ctx, toLocal } = makeCanvas(container, W, H);
    let phase = 'bet'; // bet → aim → fly → fall → (aim …) → done
    let bet = 0, left = BALLS, pull = 0, drag = null;
    let ball = null, fly = null, t = 0, doneAt = 0, result = null;
    let msg = '';
    const lit = new Set();
    const pops = [];

    const betBtn = (i) => ({ x: 22 + i * 74, y: 236 + OY, w: 64, h: 64 });

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const p = toLocal(e);
      if (phase === 'bet') {
        for (let i = 0; i < BETS.length; i++) {
          const b = betBtn(i);
          if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) {
            if (opts.pay && !opts.pay(BETS[i])) { msg = '票券不夠'; return; }
            bet = BETS[i];
            phase = 'aim';
            msg = '';
          }
        }
        return;
      }
      if (phase === 'aim') {
        drag = { y: p.y, id: e.pointerId };
        canvas.setPointerCapture?.(e.pointerId);
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const p = toLocal(e);
      pull = Math.max(0, Math.min(1, (p.y - drag.y) / 110));
    });
    const release = (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      drag = null;
      if (phase !== 'aim') return;
      if (pull < 0.04) { pull = 0; return; }
      shoot(pull);
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    function shoot(power) {
      const b = launchBall(power);
      phase = 'fly';
      // 往上衝的動畫：沿發射道上去，再沿頂部弧線轉到出口
      fly = { t: 0, power, target: b, weak: !b };
      pull = 0;
    }

    function arcPoint(u, exitX) {
      // u 0~0.5 在發射道往上；0.5~1 沿弧線從右上角往左轉到出口
      const laneBottom = PLUNGER_Y - OY - 8, laneTop = BOARD.top + 30;
      if (u < 0.5) return { x: LANE_X, y: laneBottom - (laneBottom - laneTop) * (u / 0.5) };
      const k = (u - 0.5) / 0.5;
      const cx = LANE_X - 30, cy = laneTop, r = 30;
      if (k < 0.4) {
        const a = (k / 0.4) * (Math.PI / 2);
        return { x: cx + Math.cos(a) * r, y: cy - Math.sin(a) * r + 4 };
      }
      const kk = (k - 0.4) / 0.6;
      return { x: cx + (exitX - cx) * kk, y: BOARD.top + 8 };
    }

    function finishBall() {
      left--;
      ball = null;
      if (left <= 0) {
        const lines = countLines(lit);
        const base = pachinkoPrize(lit.size, lines);
        result = { lines, base, won: base * bet };
        phase = 'done';
        doneAt = t;
        setTimeout(() => resolve(result.won), 1800);
      } else {
        phase = 'aim';
      }
    }

    // ---------- 畫面 ----------
    function drawBoard() {
      // 木框
      const wood = ctx.createLinearGradient(0, 0, W, 0);
      wood.addColorStop(0, '#6b3d1c'); wood.addColorStop(0.5, '#9a5a2a'); wood.addColorStop(1, '#6b3d1c');
      ctx.fillStyle = wood;
      ctx.fillRect(0, 0, W, H);
      // 台面
      const face = ctx.createLinearGradient(0, OY, 0, H);
      face.addColorStop(0, '#1d6b4a'); face.addColorStop(1, '#0f3b2a');
      ctx.fillStyle = face;
      roundRect(ctx, BOARD.left - 6, BOARD.top + OY - 40, LANE_X + 26 - BOARD.left, BOARD.bottom - BOARD.top + 56, 26);
      ctx.fill();
      // 發射道隔板
      ctx.fillStyle = '#c9a24a';
      ctx.fillRect(BOARD.right + 2, BOARD.top + OY + 30, 4, BOARD.bottom - BOARD.top - 10);
      // 頂部弧線
      ctx.strokeStyle = '#c9a24a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(LANE_X - 30, BOARD.top + OY + 30, 44, -Math.PI / 2, 0);
      ctx.lineTo(LANE_X + 14, H - 6);
      ctx.stroke();
      // 號碼洞
      for (const h of HOLES) {
        const on = lit.has(h.id);
        const y = h.y + OY;
        ctx.fillStyle = on ? '#ffd36b' : '#081c14';
        if (on) { ctx.shadowColor = '#ffd36b'; ctx.shadowBlur = 14; }
        ctx.beginPath(); ctx.arc(h.x, y, HOLE_R, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = on ? '#fff6cf' : '#c9a24a';
        ctx.lineWidth = 2;
        ctx.stroke();
        bigText(ctx, String(h.id + 1), h.x, y + 1, 10, on ? '#5a2a00' : '#e8f5ee');
      }
      // 釘子
      ctx.fillStyle = '#d6dbe3';
      for (const n of NAILS) { ctx.beginPath(); ctx.arc(n.x, n.y + OY, NAIL_R, 0, Math.PI * 2); ctx.fill(); }
      // 底部出口
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(BOARD.left, BOARD.bottom + OY - 4, BOARD.right - BOARD.left, 10);
      bigText(ctx, 'OUT', (BOARD.left + BOARD.right) / 2, BOARD.bottom + OY + 1, 9, '#9ab8a8');
    }

    function drawPlunger() {
      const y = PLUNGER_Y + pull * PULL_MAX;
      // 彈簧：從桿頭下面到底座，拉越多壓越緊
      ctx.strokeStyle = '#d6dbe3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const bottom = H - 8, coils = 6;
      for (let i = 0; i <= coils * 2; i++) {
        const yy = y + 16 + ((bottom - y - 16) * i) / (coils * 2);
        const xx = LANE_X + (i % 2 ? 7 : -7);
        if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.stroke();
      // 桿頭與握把
      ctx.fillStyle = '#b0101e';
      roundRect(ctx, LANE_X - 12, y, 24, 16, 6); ctx.fill();
      ctx.fillStyle = '#ffd36b';
      ctx.beginPath(); ctx.arc(LANE_X, y + 8, 5, 0, Math.PI * 2); ctx.fill();
      // 力道表
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(ctx, W - 14, 140, 10, 200, 5); ctx.fill();
      const pg = ctx.createLinearGradient(0, 340, 0, 140);
      pg.addColorStop(0, '#5ee38a'); pg.addColorStop(0.6, '#ffd36b'); pg.addColorStop(1, '#ff5470');
      ctx.fillStyle = pg;
      roundRect(ctx, W - 14, 340 - 200 * pull, 10, 200 * pull, 5); ctx.fill();
      // 等待發射的鋼珠
      if (phase === 'aim') drawBall(LANE_X, y - BALL_R);
    }

    function drawBall(x, y) {
      const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, BALL_R);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#7d8597');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, BALL_R, 0, Math.PI * 2); ctx.fill();
    }

    function drawHeader() {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, 6, 6, W - 12, 42, 12); ctx.fill();
      if (bet) {
        bigText(ctx, `倍率 ×${bet}`, 58, 20, 14, '#ffd36b');
        bigText(ctx, `鋼珠 ${'●'.repeat(left)}${'○'.repeat(BALLS - left)}`, 210, 20, 12, '#e8f5ee');
        bigText(ctx, `亮 ${lit.size} 格・連 ${countLines(lit)} 線`, 58, 38, 11, '#c9f0dc');
        bigText(ctx, `8格回本・9格×2・10格×4・每線+6`, 210, 38, 10, '#f3d27a');
      } else {
        bigText(ctx, '夜市賓果彈珠台', W / 2, 27, 18, '#ffd36b');
      }
    }

    function drawBetPanel() {
      ctx.fillStyle = 'rgba(10,20,15,0.88)';
      roundRect(ctx, 12, 120 + OY, W - 24, 230, 18); ctx.fill();
      ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2;
      roundRect(ctx, 12, 120 + OY, W - 24, 230, 18); ctx.stroke();
      bigText(ctx, '投幾張票券？', W / 2, 146 + OY, 20, '#ffd36b');
      bigText(ctx, '投越多倍率越高，中獎時獎金乘上倍率', W / 2, 172 + OY, 12, '#e8f5ee');
      bigText(ctx, `一局 ${BALLS} 顆鋼珠・亮 8 格回本、9 格 2 倍`, W / 2, 196 + OY, 11, '#c9f0dc');
      bigText(ctx, `10 格 4 倍・每連一條線再加 ${LINE_PRIZE} 倍`, W / 2, 214 + OY, 11, '#c9f0dc');
      const have = opts.tickets ? opts.tickets() : Infinity;
      for (let i = 0; i < BETS.length; i++) {
        const b = betBtn(i);
        const ok = have >= BETS[i];
        const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
        g.addColorStop(0, ok ? '#fff1b8' : '#666'); g.addColorStop(1, ok ? '#c9921e' : '#333');
        ctx.fillStyle = g;
        roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
        bigText(ctx, `×${BETS[i]}`, b.x + b.w / 2, b.y + 26, 22, ok ? '#5a2a00' : '#999');
        bigText(ctx, `${BETS[i]} 張`, b.x + b.w / 2, b.y + 50, 11, ok ? '#5a2a00' : '#999');
      }
      if (opts.tickets) bigText(ctx, `你有 🎟️ ${have} 張`, W / 2, 330 + OY, 12, '#e8f5ee');
      if (msg) bigText(ctx, msg, W / 2, 110 + OY, 16, '#ff5470');
    }

    runLoop((dt) => {
      t += dt;
      if (phase === 'fly' && fly) {
        fly.t += dt / 0.55;
        if (fly.weak && fly.t > 0.35) {
          // 太小力：掉回發射道，這顆不算
          msg = '太小力了，再拉一次';
          phase = 'aim';
          fly = null;
        } else if (fly.t >= 1) {
          ball = fly.target;
          fly = null;
          phase = 'fall';
          msg = '';
        }
      }
      if (phase === 'fall' && ball) {
        const n = 6;
        for (let i = 0; i < n; i++) stepBall(ball, dt / n);
        if (ball.hole != null) {
          const h = HOLES[ball.hole];
          const fresh = !lit.has(ball.hole);
          lit.add(ball.hole);
          pops.push({ text: fresh ? `${ball.hole + 1}` : '重複', x: h.x, y: h.y + OY - 16, t: 0, color: fresh ? '#ffd36b' : '#9ab8a8' });
          finishBall();
        } else if (ball.out) {
          pops.push({ text: 'OUT', x: ball.x, y: BOARD.bottom + OY - 14, t: 0, color: '#ff8fa3' });
          finishBall();
        }
      }

      drawBoard();
      drawPlunger();
      if (fly && !fly.weak) {
        const p = arcPoint(Math.min(1, fly.t), fly.target.x);
        drawBall(p.x, p.y + OY);
      } else if (fly && fly.weak) {
        const k = fly.t / 0.35;
        drawBall(LANE_X, PLUNGER_Y - BALL_R - Math.sin(k * Math.PI) * 80);
      }
      if (ball) drawBall(ball.x, ball.y + OY);
      drawHeader();
      if (phase === 'bet') drawBetPanel();
      if (phase === 'aim' && left === BALLS && lit.size === 0 && !msg) bigText(ctx, '往下拉發射桿，放開射出', 140, 112 + OY, 15, '#fff');
      if (msg && phase !== 'bet') bigText(ctx, msg, 140, 112 + OY, 15, '#ffd36b');
      for (const p of pops) {
        p.t += dt;
        bigText(ctx, p.text, p.x, p.y - p.t * 30, 15, p.color);
      }
      while (pops.length && pops[0].t > 0.9) pops.shift();
      if (phase === 'done' && result) {
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        roundRect(ctx, 20, 190 + OY, W - 40, 120, 18); ctx.fill();
        bigText(ctx, `亮 ${lit.size} 格・連 ${result.lines} 線`, W / 2, 220 + OY, 18, '#fff');
        bigText(ctx, result.won ? `贏得 🎟️ ${result.won} 張！` : '這局沒中…', W / 2, 260 + OY, 24, result.won ? '#ffd36b' : '#c9c9c9');
        if (result.won) bigText(ctx, `${result.base} 倍 × 投 ${bet} 張`, W / 2, 290 + OY, 12, '#f3d27a');
      }
      return !(phase === 'done' && t - doneAt > 2.2);
    }, canvas);
  });
}
