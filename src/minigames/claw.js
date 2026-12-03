// 夾票機：用左右按鈕移動爪子，按「下爪」就往下夾，15 秒內沒按會自動下爪。夾到的是一捲一捲的代幣兌換票卷。
// 對得越準越不容易掉；面額越大的券越滑（機率在 config.js 的 CLAW 公開）。
import { CLAW } from '../config.js';
import { weightedPick } from '../game.js';
import { makeCanvas, runLoop, bigText, roundRect } from './common.js';

const W = 330, H = 400;
const FLOOR = 352, TOP = 58, CHUTE_X = 38, ITEM_W = 46, ITEM_H = 30;
const GRAB_RANGE = 24;
export const STEER_TIME = 15; // 移動爪子的時間上限
const SPEED = 120;

function newVoucher(x, y) {
  const idx = Number(weightedPick(Object.fromEntries(CLAW.vouchers.map((v, i) => [i, v.weight]))));
  return { ...CLAW.vouchers[idx], x, y, rot: (Math.random() - 0.5) * 0.5 };
}

// 讓機台裡一直保持 9 張券，分兩層疊
function fillPile(pile) {
  while (pile.length < 9) {
    const layer = pile.length < 6 ? 0 : 1;
    const x = 95 + Math.random() * (W - 125);
    pile.push(newVoucher(x, FLOOR - ITEM_H / 2 - layer * (ITEM_H - 6)));
  }
}

export function createClaw(container) {
  const { canvas, ctx } = makeCanvas(container, W, H);
  const pile = [];
  fillPile(pile);
  const claw = { x: W / 2, y: TOP, open: 1, item: null, phase: 'idle', t: 0, dir: 1, steer: 0, left: 0 };
  let autoDrop = null;
  let onDone = null;
  let message = '';

  // 一捲票卷：左邊是捲起來的圓，右邊拖出一段票，上面印面額
  function drawVoucher(v, x, y, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    const r = ITEM_H / 2;
    // 拖出來的票
    ctx.fillStyle = v.color;
    ctx.beginPath();
    ctx.moveTo(-8, r - 13);
    ctx.lineTo(ITEM_W / 2 + 2, r - 11);
    ctx.lineTo(ITEM_W / 2 + 2, r);
    ctx.lineTo(-8, r);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([2, 2]);
    ctx.beginPath(); ctx.moveTo(12, r - 12); ctx.lineTo(12, r); ctx.stroke();
    ctx.setLineDash([]);
    // 捲起來的部分
    const cx = -ITEM_W / 2 + r;
    ctx.fillStyle = v.color;
    ctx.beginPath(); ctx.arc(cx, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1.2;
    for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(cx, 0, r * (1 - k * 0.2), 0.3, Math.PI * 1.9); ctx.stroke(); }
    ctx.fillStyle = '#f5f5f5';
    ctx.beginPath(); ctx.arc(cx, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1433';
    ctx.font = '900 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${v.coins}幣`, ITEM_W / 2 - 9, r - 6);
    ctx.restore();
  }

  function drawClaw() {
    const { x, y, open } = claw;
    ctx.strokeStyle = '#c9ccd6'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, 34); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = '#9aa0b4';
    ctx.fillRect(x - 12, y - 6, 24, 12);
    const spread = 6 + open * 14;
    ctx.strokeStyle = '#d7dbe6'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * 8, y + 4);
      ctx.quadraticCurveTo(x + s * (spread + 6), y + 18, x + s * (spread - 4), y + 34);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  function finish(result) {
    claw.phase = 'idle';
    const cb = onDone;
    onDone = null;
    cb?.(result);
  }

  runLoop((dt) => {
    claw.t += dt;
    switch (claw.phase) {
      case 'idle': {
        // 沒在玩的時候慢慢晃，看起來像機台在待機
        claw.x += claw.dir * 40 * dt;
        if (claw.x > W - 30) { claw.x = W - 30; claw.dir = -1; }
        if (claw.x < 80) { claw.x = 80; claw.dir = 1; }
        break;
      }
      case 'moving': {
        claw.x = Math.max(80, Math.min(W - 30, claw.x + claw.steer * SPEED * dt));
        claw.left -= dt;
        if (claw.left <= 0) autoDrop?.();
        break;
      }
      case 'down': {
        const below = pile.filter((v) => Math.abs(v.x - claw.x) < ITEM_W / 2 + 4);
        const stopY = below.length ? Math.min(...below.map((v) => v.y)) - ITEM_H / 2 - 26 : FLOOR - 40;
        claw.y += 170 * dt;
        if (claw.y >= stopY) { claw.y = stopY; claw.phase = 'close'; claw.t = 0; }
        break;
      }
      case 'close': {
        claw.open = Math.max(0, 1 - claw.t / 0.4);
        if (claw.t > 0.5) {
          // 找最靠近爪子中心的券
          let best = null, bestD = GRAB_RANGE;
          for (const v of pile) {
            const d = Math.abs(v.x - claw.x);
            if (d < bestD && v.y - claw.y < 70) { best = v; bestD = d; }
          }
          if (best) {
            const align = 1 - (bestD / GRAB_RANGE) * 0.6;
            const holds = Math.random() < best.grip * align;
            pile.splice(pile.indexOf(best), 1);
            claw.item = best;
            claw.slipAt = holds ? null : TOP + 40 + Math.random() * (best.y - TOP - 60);
          }
          claw.phase = 'up'; claw.t = 0;
        }
        break;
      }
      case 'up': {
        claw.y -= 120 * dt;
        if (claw.item && claw.slipAt != null && claw.y <= claw.slipAt) {
          const v = claw.item;
          claw.item = null;
          v.falling = true; v.vy = 0; v.x = claw.x; v.y = claw.y + 34;
          pile.push(v);
          message = '啊！滑掉了…';
        }
        if (claw.y <= TOP) { claw.y = TOP; claw.phase = 'toChute'; }
        break;
      }
      case 'toChute': {
        claw.x -= 140 * dt;
        if (claw.x <= CHUTE_X) { claw.x = CHUTE_X; claw.phase = 'drop'; claw.t = 0; }
        break;
      }
      case 'drop': {
        claw.open = Math.min(1, claw.t / 0.3);
        if (claw.t > 0.8) {
          const won = claw.item;
          claw.item = null;
          message = won ? `夾到了！${won.coins} 枚代幣兌換券` : (message || '什麼都沒夾到');
          fillPile(pile);
          finish(won ? won.coins : 0);
        }
        break;
      }
      default:
    }
    // 掉回去的券往下落
    for (const v of pile) {
      if (!v.falling) continue;
      v.vy += 900 * dt;
      v.y += v.vy * dt;
      const floorY = FLOOR - ITEM_H / 2;
      if (v.y >= floorY) { v.y = floorY; v.falling = false; }
    }

    // 畫面
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#3b1d4f'); g.addColorStop(1, '#1b0d29');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ff6ad5';
    ctx.fillRect(0, 26, W, 6);
    // 出口
    ctx.fillStyle = '#0c0614';
    ctx.fillRect(8, FLOOR - 70, 62, 70 + 30);
    ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 2;
    ctx.strokeRect(8, FLOOR - 70, 62, 100);
    bigText(ctx, '出口', 39, FLOOR + 14, 12, '#ffd36b');
    ctx.fillStyle = '#2b1640';
    ctx.fillRect(70, FLOOR, W - 70, H - FLOOR);
    for (const v of [...pile].sort((a, b) => b.y - a.y)) drawVoucher(v, v.x, v.y, v.rot);
    if (claw.item) drawVoucher(claw.item, claw.x, claw.y + 34, 0);
    drawClaw();
    // 玻璃反光
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.moveTo(W - 80, 40); ctx.lineTo(W - 50, 40); ctx.lineTo(W - 120, FLOOR); ctx.lineTo(W - 150, FLOOR); ctx.fill();
    if (claw.phase === 'moving') {
      bigText(ctx, `${Math.ceil(claw.left)}`, W - 24, 48, 18, claw.left < 5 ? '#ff5470' : '#fff');
      // 爪子正下方的瞄準虛線
      ctx.strokeStyle = 'rgba(255,211,107,0.5)';
      ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(claw.x, claw.y + 36); ctx.lineTo(claw.x, FLOOR); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (message) bigText(ctx, message, W / 2, 70, 16, '#ffd36b');
    return true;
  }, canvas);

  return {
    // 開始一次：先讓爪子移動，玩家按下去時呼叫 drop()
    // onTimeout：時間到要自動下爪時呼叫
    start(onTimeout) {
      message = '';
      claw.phase = 'moving';
      claw.steer = 0;
      claw.left = STEER_TIME;
      autoDrop = () => { autoDrop = null; onTimeout?.(); };
    },
    // dir：-1 往左、1 往右、0 停
    steer(dir) {
      claw.steer = dir;
    },
    drop() {
      return new Promise((resolve) => {
        if (claw.phase !== 'moving') return resolve(0);
        onDone = resolve;
        autoDrop = null;
        claw.steer = 0;
        claw.phase = 'down';
        claw.open = 1;
      });
    },
  };
}
