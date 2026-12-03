// 吃餃子大胃王：20 秒和電腦比賽。
// 點畫面咬一口，咬 4 口吃掉一顆。吃太快「噎到量表」會滿，滿了要停下來咳 2 秒；按「喝水」可以降量表。
// 分數 = 吃掉的顆數，贏過電腦再 +10。
import { makeCanvas, runLoop, timerBar, bigText, roundRect } from './common.js';

const W = 330, H = 430, DURATION = 20;
const BITES = 4;          // 幾口吃完一顆
const PER_BITE = 0.075;   // 每口增加的噎到量
const DECAY = 0.12;       // 每秒自然下降
const CHOKE_TIME = 2.2;   // 噎到要停多久
const DRINK_TIME = 0.7;   // 喝水要花多久
const CPU_RATE = 1.05;    // 電腦平均每秒吃幾顆
export const WIN_BONUS = 10;

const DRINK = { x: 222, y: 352, w: 96, h: 58 };

export function playDumpling(container) {
  return new Promise((resolve) => {
    const { canvas, ctx, toLocal } = makeCanvas(container, W, H);
    let eaten = 0, bites = 0, meter = 0;
    let choke = 0, drink = 0, lastTap = 0;
    let cpu = 0, cpuPause = 0;
    let t = 0, finished = false, result = null;
    const pops = [];

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (finished) return;
      const p = toLocal(e);
      if (p.x > DRINK.x && p.x < DRINK.x + DRINK.w && p.y > DRINK.y && p.y < DRINK.y + DRINK.h) {
        if (drink <= 0 && choke <= 0) drink = DRINK_TIME;
        return;
      }
      if (choke > 0 || drink > 0) return;
      if (t - lastTap < 0.07) return; // 防止連點外掛
      lastTap = t;
      bites++;
      meter += PER_BITE;
      if (bites >= BITES) {
        bites = 0;
        eaten++;
        pops.push({ text: '+1', x: 120, y: 230, t: 0, color: '#ffd36b' });
        if (navigator.vibrate) try { navigator.vibrate(12); } catch { /* 不支援就算了 */ }
      }
      if (meter >= 1) {
        meter = 1;
        choke = CHOKE_TIME;
        pops.push({ text: '噎到了！', x: 120, y: 200, t: 0, color: '#ff5470' });
      }
    });

    function drawDumpling(x, y, s, bitesTaken) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      // 咬掉的部分用缺口表示
      ctx.beginPath();
      ctx.rect(-80, -60, 160, 120);
      for (let i = 0; i < bitesTaken; i++) {
        const bx = 46 - i * 22, by = -4 + (i % 2) * 8;
        ctx.moveTo(bx + 20, by);
        ctx.arc(bx, by, 20, 0, Math.PI * 2, true);
      }
      ctx.clip('evenodd');
      // 餃子皮
      ctx.fillStyle = '#fff4dc';
      ctx.strokeStyle = '#d9c39a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-58, 18);
      ctx.quadraticCurveTo(-60, -40, 0, -42);
      ctx.quadraticCurveTo(60, -40, 58, 18);
      ctx.quadraticCurveTo(0, 34, -58, 18);
      ctx.fill();
      ctx.stroke();
      // 摺邊
      ctx.strokeStyle = '#e4cfa4';
      ctx.lineWidth = 2.5;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 13, -38 + Math.abs(i) * 2);
        ctx.quadraticCurveTo(i * 13 + 6, -22, i * 12, -8);
        ctx.stroke();
      }
      // 煎過的底
      ctx.fillStyle = 'rgba(196,130,50,0.55)';
      ctx.beginPath();
      ctx.moveTo(-56, 16);
      ctx.quadraticCurveTo(0, 32, 56, 16);
      ctx.quadraticCurveTo(0, 24, -56, 16);
      ctx.fill();
      ctx.restore();
    }

    function drawPlate(x, y, rx, ry) {
      ctx.fillStyle = '#f2f2f2';
      ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3b6fb6';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y, rx * 0.86, ry * 0.86, 0, 0, Math.PI * 2); ctx.stroke();
    }

    function drawStack(x, y, n, color) {
      // 吃掉的空盤疊起來，越吃越高
      const shown = Math.min(n, 14);
      for (let i = 0; i < shown; i++) {
        ctx.fillStyle = i % 2 ? '#e9e9e9' : '#ffffff';
        ctx.beginPath(); ctx.ellipse(x, y - i * 5, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    runLoop((dt) => {
      if (!finished) {
        t += dt;
        meter = Math.max(0, meter - DECAY * dt);
        if (choke > 0) {
          choke -= dt;
          meter = Math.max(0.4, meter - 0.3 * dt);
          if (choke <= 0) meter = 0.4;
        }
        if (drink > 0) {
          drink -= dt;
          meter = Math.max(0, meter - (0.6 / DRINK_TIME) * dt);
        }
        // 電腦：速度有起伏，偶爾停下來喘口氣
        if (cpuPause > 0) cpuPause -= dt;
        else {
          cpu += dt * CPU_RATE * (0.75 + 0.5 * Math.abs(Math.sin(t * 1.3)));
          if (Math.random() < dt * 0.25) cpuPause = 0.6 + Math.random() * 0.6;
        }
        if (t >= DURATION) {
          finished = true;
          const cpuEaten = Math.floor(cpu);
          const win = eaten > cpuEaten;
          result = { win, cpuEaten, score: eaten + (win ? WIN_BONUS : 0) };
          setTimeout(() => resolve(result.score), 1400);
        }
      }

      // 背景：小吃攤
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#7a1f1f'); g.addColorStop(1, '#3d0f12');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#c8873e';
      ctx.fillRect(0, 300, W, H - 300);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      for (let x = 0; x < W; x += 40) ctx.fillRect(x, 300, 2, H - 300);
      timerBar(ctx, W, Math.max(0, 1 - t / DURATION));

      // 比分
      const cpuNow = Math.floor(cpu);
      bigText(ctx, `你 ${eaten}`, 80, 46, 24, eaten >= cpuNow ? '#ffd36b' : '#fff');
      bigText(ctx, ':', W / 2, 46, 24);
      bigText(ctx, `${cpuNow} 電腦`, 250, 46, 24, cpuNow > eaten ? '#ff8fa3' : '#fff');

      // 電腦對手
      ctx.fillStyle = '#ffcf9e';
      ctx.beginPath(); ctx.arc(255, 120, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1a1a';
      const chew = Math.sin(t * 16) > 0 && cpuPause <= 0 && !finished;
      ctx.beginPath(); ctx.arc(245, 114, 3, 0, Math.PI * 2); ctx.arc(265, 114, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(255, 132, 8, chew ? 6 : 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.fillRect(225, 84, 60, 10); // 頭巾
      drawStack(255, 200, cpuNow, '#e63946');
      bigText(ctx, '電腦', 255, 218, 13, '#ffd0d0');

      // 自己的疊盤
      drawStack(60, 200, eaten, '#3b6fb6');
      bigText(ctx, '你吃完的盤子', 60, 218, 12, '#d0e2ff');

      // 眼前這顆餃子
      drawPlate(120, 290, 92, 30);
      const shake = choke > 0 ? Math.sin(t * 60) * 3 : 0;
      drawDumpling(120 + shake, 262, 1, bites);

      // 噎到量表
      const mx = 16, my = 250, mh = 160;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      roundRect(ctx, mx - 4, my - 4, 22, mh + 8, 8);
      ctx.fill();
      ctx.fillStyle = meter > 0.75 ? '#ff5470' : meter > 0.5 ? '#ffb13b' : '#5ee38a';
      roundRect(ctx, mx, my + mh * (1 - meter), 14, mh * meter, 6);
      ctx.fill();
      bigText(ctx, '噎', mx + 7, my - 14, 13);

      // 喝水按鈕
      const busy = drink > 0 || choke > 0;
      ctx.fillStyle = busy ? '#5b6b80' : '#3aa0ff';
      roundRect(ctx, DRINK.x, DRINK.y, DRINK.w, DRINK.h, 14);
      ctx.fill();
      bigText(ctx, drink > 0 ? '咕嚕…' : '🥤 喝水', DRINK.x + DRINK.w / 2, DRINK.y + DRINK.h / 2, 17);

      if (choke > 0) bigText(ctx, '咳咳！噎到了', 160, 160, 22, '#ff5470');
      else if (t < 2.5 && !finished) bigText(ctx, '連點畫面吃餃子！', 160, 160, 20, '#ffd36b');

      for (const p of pops) {
        p.t += dt;
        bigText(ctx, p.text, p.x, p.y - p.t * 50, 22, p.color);
      }
      while (pops.length && pops[0].t > 0.8) pops.shift();

      if (finished && result) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 150, W, 110);
        bigText(ctx, result.win ? '你贏了！' : eaten === result.cpuEaten ? '平手' : '電腦贏了', W / 2, 185, 32, result.win ? '#ffd36b' : '#fff');
        bigText(ctx, `${eaten} : ${result.cpuEaten}${result.win ? `　勝利 +${WIN_BONUS}` : ''}`, W / 2, 228, 20);
      }
      return !(finished && t >= DURATION && (t += dt) > DURATION + 2);
    }, canvas);
  });
}
