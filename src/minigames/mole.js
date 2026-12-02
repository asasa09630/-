// 打地鼠：20 秒，普通 +1、金色 +3、炸彈 -3。
import { makeCanvas, runLoop, timerBar, bigText } from './common.js';

const W = 330, H = 380, DURATION = 20;

export function playMole(container) {
  return new Promise((resolve) => {
    const { canvas, ctx, toLocal } = makeCanvas(container, W, H);
    const holes = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      holes.push({ x: 65 + c * 100, y: 125 + r * 95, mole: null });
    }
    const pops = []; // 分數飄字
    let score = 0;
    let spawnIn = 0.6;
    let finished = false;

    function spawn(t) {
      const free = holes.filter((h) => !h.mole);
      if (!free.length) return;
      const h = free[Math.floor(Math.random() * free.length)];
      const r = Math.random();
      const type = r < 0.12 ? 'gold' : r < 0.26 ? 'bomb' : 'mole';
      const life = Math.max(0.55, 1.05 - t * 0.022);
      h.mole = { type, age: 0, life, hit: false };
    }

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (finished) return;
      const p = toLocal(e);
      for (const h of holes) {
        const m = h.mole;
        if (!m || m.hit) continue;
        if (Math.hypot(p.x - h.x, p.y - (h.y - 18)) < 40) {
          m.hit = true;
          m.age = Math.max(m.age, m.life - 0.18);
          const pts = m.type === 'gold' ? 3 : m.type === 'bomb' ? -3 : 1;
          score = Math.max(0, score + pts);
          pops.push({ x: h.x, y: h.y - 60, text: pts > 0 ? `+${pts}` : `${pts}`, color: pts > 0 ? (pts > 1 ? '#ffd36b' : '#fff') : '#ff5470', t: 0 });
          if (navigator.vibrate) try { navigator.vibrate(15); } catch { /* 不支援就算了 */ }
          break;
        }
      }
    });

    function drawMole(h) {
      const m = h.mole;
      const t = m.age / m.life;
      const rise = t < 0.2 ? t / 0.2 : t > 0.8 ? (1 - t) / 0.2 : 1;
      const y = h.y + 10 - rise * 42;
      ctx.save();
      ctx.beginPath();
      ctx.rect(h.x - 45, h.y - 80, 90, 80);
      ctx.clip();
      if (m.type === 'bomb') {
        ctx.fillStyle = '#222';
        ctx.beginPath(); ctx.arc(h.x, y, 24, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(h.x + 10, y - 20); ctx.quadraticCurveTo(h.x + 22, y - 34, h.x + 30, y - 28); ctx.stroke();
        ctx.fillStyle = '#ff7a2e';
        ctx.beginPath(); ctx.arc(h.x + 31, y - 29, 4 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
      } else {
        const body = m.type === 'gold' ? '#f3c84b' : '#8a5a3c';
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.ellipse(h.x, y + 8, 28, 34, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = m.type === 'gold' ? '#fff1b8' : '#d9a782';
        ctx.beginPath(); ctx.ellipse(h.x, y + 14, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a1a1a';
        if (m.hit) {
          ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('× ×', h.x, y - 6);
        } else {
          ctx.beginPath(); ctx.arc(h.x - 9, y - 6, 3.5, 0, Math.PI * 2); ctx.arc(h.x + 9, y - 6, 3.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#ff8fa3';
        ctx.beginPath(); ctx.arc(h.x, y + 6, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    runLoop((dt, t) => {
      if (!finished) {
        spawnIn -= dt;
        if (spawnIn <= 0) {
          spawn(t);
          spawnIn = Math.max(0.32, 0.75 - t * 0.02) * (0.7 + Math.random() * 0.6);
        }
        for (const h of holes) {
          if (!h.mole) continue;
          h.mole.age += dt;
          if (h.mole.age >= h.mole.life) h.mole = null;
        }
      }
      // 畫面
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#5bbf6a'); g.addColorStop(1, '#2f7d3f');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      timerBar(ctx, W, Math.max(0, 1 - t / DURATION));
      bigText(ctx, `${score} 分`, W / 2, 44, 22);
      for (const h of holes) {
        ctx.fillStyle = '#2a1a10';
        ctx.beginPath(); ctx.ellipse(h.x, h.y, 40, 14, 0, 0, Math.PI * 2); ctx.fill();
        if (h.mole) drawMole(h);
        ctx.fillStyle = '#3f7d3a';
        ctx.beginPath(); ctx.ellipse(h.x, h.y + 6, 44, 10, 0, 0, Math.PI); ctx.fill();
      }
      for (const p of pops) {
        p.t += dt;
        bigText(ctx, p.text, p.x, p.y - p.t * 40, 22, p.color);
      }
      while (pops.length && pops[0].t > 0.7) pops.shift();

      if (!finished && t >= DURATION) {
        finished = true;
        holes.forEach((h) => (h.mole = null));
        setTimeout(() => resolve(score), 600);
      }
      if (finished) bigText(ctx, '時間到！', W / 2, H / 2, 40, '#ffd36b');
      return !(finished && t > DURATION + 1);
    }, canvas);
  });
}
