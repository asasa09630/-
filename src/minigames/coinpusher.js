// 推錢幣：從上往下看的推幣機。花票券換一局 15 枚硬幣，點哪裡就從哪裡丟下去。
// 推板來回推，桌上的硬幣互相擠，掉出前緣時看落在哪一區給分，金幣再乘 3。
// 分區和開局硬幣數經過模擬：一局平均拿回約 8～9 成票券（和夾票機一樣是消耗票券的玩法）。
import { makeCanvas, runLoop, bigText, roundRect } from './common.js';

const W = 330, H = 460;
const LEFT = 40, RIGHT = 290, BACK = 56, EDGE = 410, R = 14;
const COINS = 15, START_COINS = 57, START_GOLD = 6;
export const ZONES = [0, 0, 5, 0, 1]; // 前緣由左到右每區的分數
const ZONE_W = (RIGHT - LEFT) / ZONES.length;
const PUSH_MIN = 120, PUSH_MAX = 178, PUSH_PERIOD = 2.6;
const COOLDOWN = 0.35;

export function playCoinPusher(container) {
  return new Promise((resolve) => {
    const { canvas, ctx, toLocal } = makeCanvas(container, W, H);
    const coins = [];   // { x, y, gold }
    const falling = []; // 掉下去的動畫
    const drops = [];   // 從上面落下中的硬幣
    const pops = [];
    let left = COINS, cooldown = 0, score = 0;
    let t = 0, idle = 0, finished = false, finishedAt = 0;

    const pusherAt = (time) => PUSH_MIN + (PUSH_MAX - PUSH_MIN) * (0.5 - 0.5 * Math.cos((time * Math.PI * 2) / PUSH_PERIOD));
    let pusher = pusherAt(0);

    // 開局先把桌面鋪滿，推板一推才擠得動前排
    for (let i = 0; i < START_COINS; i++) {
      coins.push({
        x: LEFT + R + Math.random() * (RIGHT - LEFT - 2 * R),
        y: PUSH_MAX + R + Math.random() * (EDGE - PUSH_MAX - R),
        gold: i < START_GOLD,
      });
    }
    for (let i = 0; i < 60; i++) relax(false);

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (finished || left <= 0 || cooldown > 0) return;
      const p = toLocal(e);
      const x = Math.max(LEFT + R, Math.min(RIGHT - R, p.x));
      left--;
      cooldown = COOLDOWN;
      idle = 0;
      drops.push({ x, age: 0 });
    });

    // 只用位置推擠：推板把硬幣往前推，硬幣之間互相擠開
    function relax(withPusher) {
      for (let it = 0; it < 6; it++) {
        for (let i = 0; i < coins.length; i++) {
          const a = coins[i];
          for (let j = i + 1; j < coins.length; j++) {
            const b = coins[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const d2 = dx * dx + dy * dy;
            if (d2 >= 4 * R * R) continue;
            const d = Math.sqrt(d2) || 0.01;
            const push = (2 * R - d) / 2;
            const nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0;
            a.x -= nx * push; a.y -= ny * push;
            b.x += nx * push; b.y += ny * push;
          }
        }
        for (const c of coins) {
          if (withPusher && c.y < pusher + R) c.y = pusher + R;
          if (!withPusher && c.y < PUSH_MAX + R) c.y = PUSH_MAX + R;
          if (!withPusher && c.y > EDGE - 2) c.y = EDGE - 2; // 鋪桌時不能先掉下去
          c.x = Math.max(LEFT + R, Math.min(RIGHT - R, c.x));
        }
      }
    }

    function drawCoin(x, y, gold, scale = 1, alpha = 1) {
      ctx.globalAlpha = alpha;
      const r = R * scale;
      const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r);
      if (gold) { g.addColorStop(0, '#fff3b0'); g.addColorStop(1, '#c9921e'); }
      else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#9aa3b2'); }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = gold ? '#8a5a10' : '#6b7280';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    runLoop((dt) => {
      t += dt;
      cooldown = Math.max(0, cooldown - dt);
      if (!finished) {
        pusher = pusherAt(t);
        // 落下中的硬幣：0.35 秒後落在推板前面
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.age += dt;
          if (d.age >= 0.35) {
            coins.push({ x: d.x, y: pusher + R + 2 + Math.random() * 6, gold: Math.random() < 0.08 });
            drops.splice(i, 1);
          }
        }
        relax(true);
        // 超過前緣就掉下去
        for (let i = coins.length - 1; i >= 0; i--) {
          const c = coins[i];
          if (c.y > EDGE) {
            const zone = Math.min(ZONES.length - 1, Math.max(0, Math.floor((c.x - LEFT) / ZONE_W)));
            const pts = ZONES[zone] * (c.gold ? 3 : 1);
            score += pts;
            idle = 0;
            pops.push({ text: pts ? `+${pts}` : '0', x: c.x, y: EDGE + 10, t: 0, color: pts ? (c.gold ? '#ffd36b' : '#fff') : '#8a7fa8' });
            falling.push({ ...c, t: 0 });
            coins.splice(i, 1);
          }
        }
        // 硬幣用完後，桌面 5 秒沒動靜就結束
        if (left <= 0 && drops.length === 0) {
          idle += dt;
          if (idle > 5) {
            finished = true;
            finishedAt = t;
            setTimeout(() => resolve(score), 900);
          }
        }
      }

      // 機台外框
      ctx.fillStyle = '#2a0f3d';
      ctx.fillRect(0, 0, W, H);
      // 桌面
      const tg = ctx.createLinearGradient(0, BACK, 0, EDGE);
      tg.addColorStop(0, '#0f5b4a'); tg.addColorStop(1, '#1d8a6c');
      ctx.fillStyle = tg;
      ctx.fillRect(LEFT, BACK, RIGHT - LEFT, EDGE - BACK);
      // 推板
      const pg = ctx.createLinearGradient(0, BACK, 0, pusher);
      pg.addColorStop(0, '#6c7a8c'); pg.addColorStop(1, '#d6dde8');
      ctx.fillStyle = pg;
      ctx.fillRect(LEFT, BACK, RIGHT - LEFT, pusher - BACK);
      ctx.fillStyle = '#ffd36b';
      ctx.fillRect(LEFT, pusher - 4, RIGHT - LEFT, 4);
      // 前緣燈條
      ctx.fillStyle = `hsl(${(t * 120) % 360} 90% 60%)`;
      ctx.fillRect(LEFT, EDGE, RIGHT - LEFT, 5);
      // 前緣分區：顏色越亮分數越高
      for (let i = 0; i < ZONES.length; i++) {
        const v = ZONES[i];
        const x = LEFT + i * ZONE_W;
        ctx.fillStyle = v >= 5 ? '#ffb300' : v > 0 ? '#3aa0ff' : '#2a1640';
        ctx.fillRect(x + 1, EDGE + 5, ZONE_W - 2, H - EDGE - 5);
        bigText(ctx, v ? `${v} 分` : '銘謝', x + ZONE_W / 2, EDGE + 26, v >= 5 ? 17 : 13, v ? '#fff' : '#8a7fa8');
        // 桌面上淡淡的分區線，讓人知道往哪推
        ctx.fillStyle = v >= 5 ? 'rgba(255,179,0,0.13)' : v > 0 ? 'rgba(58,160,255,0.1)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, pusher, ZONE_W, EDGE - pusher);
      }
      // 兩側
      ctx.fillStyle = '#ff5ea8';
      ctx.fillRect(LEFT - 6, BACK, 6, EDGE - BACK);
      ctx.fillRect(RIGHT, BACK, 6, EDGE - BACK);

      for (const c of coins) drawCoin(c.x, c.y, c.gold);
      for (const d of drops) {
        const k = d.age / 0.35;
        drawCoin(d.x, BACK - 30 + k * (pusher - BACK + 40), false, 1.4 - k * 0.4, 0.9);
      }
      for (const f of falling) {
        f.t += dt;
        drawCoin(f.x, f.y + f.t * 120, f.gold, Math.max(0.2, 1 - f.t * 1.6), Math.max(0, 1 - f.t * 2));
      }
      while (falling.length && falling[0].t > 0.5) falling.shift();

      // 上方資訊
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(ctx, 8, 8, W - 16, 38, 12);
      ctx.fill();
      bigText(ctx, `🪙 剩 ${left} 枚`, 70, 27, 16);
      bigText(ctx, '金幣 ×3', W / 2 + 8, 27, 12, '#ffd36b');
      bigText(ctx, `${score} 分`, 250, 27, 18, '#ffd36b');
      if (t < 3 && !finished) bigText(ctx, '點桌面丟硬幣', W / 2, 250, 22, '#ffd36b');

      for (const p of pops) {
        p.t += dt;
        bigText(ctx, p.text, p.x, p.y - p.t * 40, 18, p.color);
      }
      while (pops.length && pops[0].t > 0.7) pops.shift();
      if (finished) bigText(ctx, '結束！', W / 2, 250, 36, '#ffd36b');
      return !(finished && t - finishedAt > 1.5);
    }, canvas);
  });
}
