// 保齡球機：一局 5 球，每球都是新的 10 支瓶。
// 第一下：球左右滑，點一下定位置；第二下：箭頭左右擺，點一下定方向後出球。
// 分數 = 倒的瓶數，全倒再 +5。
import { makeCanvas, runLoop, bigText, roundRect } from './common.js';

const W = 330, H = 480;
const LANE_L = 85, LANE_R = 245, LANE_TOP = 30, LANE_BOTTOM = 455;
const BALL_R = 13, PIN_R = 8, BALL_SPEED = 620;
const ROLLS = 5;
export const STRIKE_BONUS = 5;

function rack() {
  const pins = [];
  const headY = 150;
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) {
      const x = (LANE_L + LANE_R) / 2 + (i - row / 2) * 27;
      const y = headY - row * 24;
      pins.push({ x, y, x0: x, y0: y, vx: 0, vy: 0, down: false, out: false });
    }
  }
  return pins;
}

export function playBowling(container) {
  return new Promise((resolve) => {
    const { canvas, ctx } = makeCanvas(container, W, H);
    let roll = 0, score = 0, phase = 'pos', phaseT = 0;
    let pins = rack();
    let ball = null, posX = 0, angle = 0, lastDown = 0;
    let t = 0, finished = false, finishedAt = 0;
    const pops = [];
    const history = [];

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (finished) return;
      if (phase === 'pos') {
        phase = 'aim';
        phaseT = 0;
      } else if (phase === 'aim') {
        phase = 'roll';
        phaseT = 0;
        ball = { x: posX, y: LANE_BOTTOM - 30, vx: Math.sin(angle) * BALL_SPEED, vy: -Math.cos(angle) * BALL_SPEED, gutter: false };
      }
    });

    const ballX = (time) => (LANE_L + LANE_R) / 2 + Math.sin(time * 2.2) * (LANE_R - LANE_L - 2 * BALL_R) / 2;
    const aimAngle = (time) => Math.sin(time * 2.6) * 0.16;

    // 圓形碰撞（有質量），e = 彈性
    function bounce(a, b, ma, mb, ra, rb, e) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= ra + rb || d === 0) return false;
      const nx = dx / d, ny = dy / d;
      const overlap = ra + rb - d;
      const tot = 1 / ma + 1 / mb;
      a.x -= (nx * overlap * (1 / ma)) / tot; a.y -= (ny * overlap * (1 / ma)) / tot;
      b.x += (nx * overlap * (1 / mb)) / tot; b.y += (ny * overlap * (1 / mb)) / tot;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rv < 0) {
        const j = (-(1 + e) * rv) / tot;
        a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny;
        b.vx += (j / mb) * nx; b.vy += (j / mb) * ny;
      }
      return true;
    }

    function physics(h) {
      if (ball) {
        ball.x += ball.vx * h;
        ball.y += ball.vy * h;
        // 掉進洗溝就直直滾到底
        if (!ball.gutter && (ball.x < LANE_L + BALL_R * 0.4 || ball.x > LANE_R - BALL_R * 0.4)) {
          ball.gutter = true;
          ball.x = ball.x < (LANE_L + LANE_R) / 2 ? LANE_L - 12 : LANE_R + 12;
          ball.vx = 0;
        }
        if (!ball.gutter) {
          for (const p of pins) if (!p.out) bounce(ball, p, 6, 1, BALL_R, PIN_R, 0.6);
        }
      }
      for (const p of pins) {
        if (p.out) continue;
        p.x += p.vx * h;
        p.y += p.vy * h;
        const damp = Math.exp(-1.6 * h);
        p.vx *= damp; p.vy *= damp;
        if (Math.hypot(p.x - p.x0, p.y - p.y0) > 7) p.down = true;
        if (p.x < LANE_L - 4 || p.x > LANE_R + 4 || p.y < LANE_TOP - 10) { p.out = true; p.down = true; }
      }
      for (let i = 0; i < pins.length; i++) {
        for (let j = i + 1; j < pins.length; j++) {
          if (pins[i].out || pins[j].out) continue;
          bounce(pins[i], pins[j], 1, 1, PIN_R, PIN_R, 0.7);
        }
      }
    }

    function endRoll() {
      const down = pins.filter((p) => p.down).length;
      const strike = down === 10;
      const pts = down + (strike ? STRIKE_BONUS : 0);
      score += pts;
      history.push(strike ? 'X' : String(down));
      pops.push({ text: strike ? `全倒！+${pts}` : down === 0 ? '洗溝…' : `倒 ${down} 支`, t: 0 });
      roll++;
      ball = null;
      if (roll >= ROLLS) {
        finished = true;
        finishedAt = t;
        setTimeout(() => resolve(score), 1200);
      } else {
        phase = 'reset';
        phaseT = 0;
      }
    }

    function drawPin(p) {
      if (p.out) return;
      if (p.down) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx) + Math.PI / 2);
        ctx.fillStyle = '#e8e8e8';
        ctx.beginPath(); ctx.ellipse(0, 0, PIN_R * 0.7, PIN_R * 1.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#d62828';
        ctx.fillRect(-PIN_R * 0.7, -PIN_R * 0.5, PIN_R * 1.4, 3);
        ctx.restore();
        return;
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.arc(p.x + 2, p.y + 3, PIN_R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, PIN_R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d62828';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, PIN_R * 0.6, 0, Math.PI * 2); ctx.stroke();
    }

    function drawBall(x, y) {
      const g = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, BALL_R);
      g.addColorStop(0, '#8fb8ff'); g.addColorStop(1, '#1d3f8f');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, BALL_R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b1a3a';
      for (const [dx, dy] of [[-3, -4], [3, -4], [0, 2]]) {
        ctx.beginPath(); ctx.arc(x + dx, y + dy, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }

    runLoop((dt) => {
      t += dt;
      phaseT += dt;
      if (!finished) {
        if (phase === 'pos') posX = ballX(phaseT + lastDown);
        if (phase === 'aim') angle = aimAngle(phaseT);
        if (phase === 'roll') {
          const n = 6;
          for (let i = 0; i < n; i++) physics(dt / n);
          const moving = pins.some((p) => !p.out && Math.hypot(p.vx, p.vy) > 12);
          if (ball && ball.y < LANE_TOP - 20) ball = null;
          if ((!ball && !moving && phaseT > 0.6) || phaseT > 4) endRoll();
        }
        if (phase === 'reset' && phaseT > 1.1) {
          pins = rack();
          phase = 'pos';
          phaseT = 0;
          lastDown = Math.random() * 3;
        }
      }

      // 背景與球道
      ctx.fillStyle = '#16122e';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#2b2b3a';
      ctx.fillRect(LANE_L - 22, LANE_TOP, 22, LANE_BOTTOM - LANE_TOP);
      ctx.fillRect(LANE_R, LANE_TOP, 22, LANE_BOTTOM - LANE_TOP);
      const lg = ctx.createLinearGradient(LANE_L, 0, LANE_R, 0);
      lg.addColorStop(0, '#d9a066'); lg.addColorStop(0.5, '#f0c38a'); lg.addColorStop(1, '#d9a066');
      ctx.fillStyle = lg;
      ctx.fillRect(LANE_L, LANE_TOP, LANE_R - LANE_L, LANE_BOTTOM - LANE_TOP);
      ctx.strokeStyle = 'rgba(120,70,20,0.25)';
      ctx.lineWidth = 1;
      for (let x = LANE_L + 10; x < LANE_R; x += 10) {
        ctx.beginPath(); ctx.moveTo(x, LANE_TOP); ctx.lineTo(x, LANE_BOTTOM); ctx.stroke();
      }
      // 箭頭標記
      ctx.fillStyle = 'rgba(120,40,20,0.6)';
      for (let i = 0; i < 5; i++) {
        const x = LANE_L + 24 + i * 28, y = 330 + Math.abs(i - 2) * 12;
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x - 5, y + 4); ctx.lineTo(x + 5, y + 4); ctx.fill();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(LANE_L, LANE_TOP, LANE_R - LANE_L, 20);

      for (const p of pins) drawPin(p);

      if (!finished && (phase === 'pos' || phase === 'aim')) {
        const y = LANE_BOTTOM - 30;
        if (phase === 'aim') {
          ctx.strokeStyle = '#ffd36b';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.moveTo(posX, y); ctx.lineTo(posX + Math.sin(angle) * 260, y - Math.cos(angle) * 260); ctx.stroke();
          ctx.setLineDash([]);
        }
        drawBall(posX, y);
      }
      if (ball) drawBall(ball.x, ball.y);

      // 資訊列
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(ctx, 6, 6, W - 12, 30, 10);
      ctx.fill();
      bigText(ctx, `第 ${Math.min(roll + 1, ROLLS)} / ${ROLLS} 球`, 62, 21, 13);
      bigText(ctx, history.join(' ') || '－', W / 2, 21, 13, '#c9d6ff');
      bigText(ctx, `${score} 分`, 280, 21, 15, '#ffd36b');
      if (!finished) {
        const tip = phase === 'pos' ? '點一下：決定站的位置' : phase === 'aim' ? '再點一下：決定方向' : '';
        if (tip) bigText(ctx, tip, W / 2, 380, 16, '#fff');
      }
      for (const p of pops) {
        p.t += dt;
        bigText(ctx, p.text, W / 2, 240 - p.t * 30, 28, '#ffd36b');
      }
      while (pops.length && pops[0].t > 1.1) pops.shift();
      if (finished) bigText(ctx, `總分 ${score}`, W / 2, 280, 32, '#ffd36b');
      return !(finished && t - finishedAt > 1.8);
    }, canvas);
  });
}
