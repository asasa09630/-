// 籃球機：30 秒。指標左右晃，點一下朝指標方向出手。最後 10 秒每球 3 分且籃框會動。
import { makeCanvas, runLoop, timerBar, bigText } from './common.js';

const W = 330, H = 430, DURATION = 30, RIM_Y = 120, SHOOT_X = W / 2, SHOOT_Y = 385;
const FLIGHT = 0.65, COOLDOWN = 0.75;

export function playHoops(container) {
  return new Promise((resolve) => {
    const { canvas, ctx } = makeCanvas(container, W, H);
    let score = 0, made = 0, shots = 0;
    let cooldown = 0;
    let finished = false;
    let t = 0;
    const balls = [];
    const pops = [];

    const hoopX = (time) => (time > DURATION - 10 ? W / 2 + Math.sin((time - (DURATION - 10)) * 1.6) * 80 : W / 2);
    const aimX = (time) => W / 2 + Math.sin(time * 2.4) * 135;

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (finished || cooldown > 0) return;
      cooldown = COOLDOWN;
      shots++;
      balls.push({ tx: aimX(t), age: 0, resolved: false, bounce: null });
    });

    function drawBall(x, y, r) {
      ctx.fillStyle = '#f27b22';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a2a08'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
      ctx.moveTo(x, y - r); ctx.lineTo(x, y + r); ctx.stroke();
    }

    runLoop((dt) => {
      t += dt;
      cooldown = Math.max(0, cooldown - dt);
      const hx = hoopX(t);

      // 背景：機台內部
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1d2b5a'); g.addColorStop(1, '#0d1430');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(0, 200 + i * 20); ctx.lineTo(W, 200 + i * 20); ctx.stroke(); }
      timerBar(ctx, W, Math.max(0, 1 - t / DURATION), '#4fd1ff');
      bigText(ctx, `${score} 分`, W / 2, 40, 22);
      if (t > DURATION - 10 && !finished) bigText(ctx, '每球 3 分！', W / 2, 64, 14, '#ffd36b');

      // 籃板、籃框
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(hx - 50, RIM_Y - 62, 100, 64);
      ctx.strokeStyle = '#d6333a'; ctx.lineWidth = 3;
      ctx.strokeRect(hx - 18, RIM_Y - 36, 36, 28);
      // 籃網
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo(hx - 22 + i * 11, RIM_Y); ctx.lineTo(hx - 14 + i * 7, RIM_Y + 26); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(hx - 18, RIM_Y + 13); ctx.lineTo(hx + 18, RIM_Y + 13); ctx.stroke();

      // 球
      for (const b of balls) {
        b.age += dt;
        let x, y, r;
        if (!b.bounce) {
          const p = Math.min(1, b.age / FLIGHT);
          x = SHOOT_X + (b.tx - SHOOT_X) * p;
          y = SHOOT_Y + (RIM_Y - 8 - SHOOT_Y) * p - Math.sin(p * Math.PI) * 120;
          r = 22 - p * 9;
          if (p >= 1 && !b.resolved) {
            b.resolved = true;
            const off = Math.abs(b.tx - hx);
            const inHoop = off < 16 || (off < 26 && Math.random() < 0.5);
            const pts = t > DURATION - 10 ? 3 : 2;
            if (inHoop && !finished) {
              score += pts; made++;
              pops.push({ x: hx, y: RIM_Y - 70, text: off < 8 ? `空心！+${pts}` : `+${pts}`, t: 0 });
              b.bounce = { x0: b.tx, vx: (hx - b.tx) * 2, in: true, t: 0 };
            } else {
              b.bounce = { x0: b.tx, vx: (b.tx - hx) * 4 + (Math.random() - 0.5) * 60, in: false, t: 0 };
            }
          }
        }
        if (b.bounce) {
          b.bounce.t += dt;
          const bt = b.bounce.t;
          x = b.bounce.x0 + b.bounce.vx * bt;
          y = RIM_Y - 8 + (b.bounce.in ? 0 : -80 * bt) + 600 * bt * bt;
          r = 13;
        }
        drawBall(x, y, r);
        b.dead = b.age > 2.5;
      }
      for (let i = balls.length - 1; i >= 0; i--) if (balls[i].dead) balls.splice(i, 1);
      // 籃框前緣（球要在籃框後面通過）
      ctx.strokeStyle = '#ff6a2e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(hx, RIM_Y, 24, 5, 0, 0, Math.PI); ctx.stroke();

      // 瞄準指標
      if (!finished) {
        const ax = aimX(t);
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = cooldown > 0 ? 'rgba(255,255,255,0.2)' : 'rgba(0,255,208,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(SHOOT_X, SHOOT_Y); ctx.lineTo(ax, RIM_Y + 40); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = cooldown > 0 ? 'rgba(255,255,255,0.3)' : '#00ffd0';
        ctx.beginPath(); ctx.moveTo(ax, RIM_Y + 30); ctx.lineTo(ax - 8, RIM_Y + 44); ctx.lineTo(ax + 8, RIM_Y + 44); ctx.fill();
        if (cooldown <= 0) drawBall(SHOOT_X, SHOOT_Y, 22);
      }
      for (const p of pops) { p.t += dt; bigText(ctx, p.text, p.x, p.y - p.t * 30, 18, '#ffd36b'); }
      while (pops.length && pops[0].t > 0.8) pops.shift();
      bigText(ctx, `進球 ${made} / ${shots}`, W / 2, H - 14, 13, '#b5c4ff');

      if (!finished && t >= DURATION) {
        finished = true;
        setTimeout(() => resolve(score), 900);
      }
      if (finished) bigText(ctx, '時間到！', W / 2, H / 2, 40, '#ffd36b');
      return !(finished && t > DURATION + 1.5);
    }, canvas);
  });
}
