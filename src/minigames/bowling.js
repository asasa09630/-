// 保齡球機：5 局，每局最多兩球（第一球全倒就不用打第二球）。
// 第一下點擊決定站位，第二下決定方向，接著人物助跑、擺臂、出手。
// 每局分數 = 倒的瓶數，全倒 +5，補中 +2。正中 1 號瓶反而容易留瓶，要打 1、3 號瓶中間的甜蜜點。
import { makeCanvas, runLoop, bigText, roundRect } from './common.js';
import { LANE_W, LANE_LEN, BALL_R, PIN_R, rack, launch, step, settled } from './bowlingPhysics.js';

const W = 330, H = 480;
const FRAMES = 5;
export const STRIKE_BONUS = 5, SPARE_BONUS = 2;

// 透視投影：z 越遠越小
const F = 320, HORIZON = 72, KY = 322, KX = 2.17, CX = W / 2;
const sOf = (z) => F / (F + z);
const proj = (x, z) => { const s = sOf(z); return { x: CX + x * s * KX, y: HORIZON + KY * s, s: s * KX }; };

const SWING = 0.85; // 助跑加擺臂多久才出手

export function playBowling(container) {
  return new Promise((resolve) => {
    const { canvas, ctx } = makeCanvas(container, W, H);
    const frames = Array.from({ length: FRAMES }, () => ({ rolls: [], score: null }));
    let f = 0, phase = 'pos', phaseT = 0, wobble = Math.random() * 6;
    let pins = rack(), ball = null, posX = 0, angle = 0;
    let t = 0, finished = false, finishedAt = 0, banner = null;

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (finished) return;
      if (phase === 'pos') { phase = 'aim'; phaseT = 0; } else if (phase === 'aim') { phase = 'swing'; phaseT = 0; }
    });

    const slideX = (time) => Math.sin(time * 2.0) * (LANE_W / 2 - BALL_R - 6);
    const aimAngle = (time) => Math.sin(time * 2.7) * 0.085;
    const total = () => frames.reduce((a, fr) => a + (fr.score || 0), 0);

    function endRoll() {
      const fr = frames[f];
      const standingBefore = fr.rolls.length ? 10 - fr.rolls[0] : 10;
      const down = pins.filter((p) => p.down).length - (10 - standingBefore);
      fr.rolls.push(down);
      ball = null;
      const first = fr.rolls.length === 1;
      if (first && down === 10) {
        fr.score = 10 + STRIKE_BONUS;
        banner = { text: '全倒！STRIKE', color: '#ffd36b', t: 0 };
      } else if (!first) {
        const sum = fr.rolls[0] + down;
        fr.score = sum + (sum === 10 ? SPARE_BONUS : 0);
        banner = { text: sum === 10 ? '補中！SPARE' : down === 0 ? '可惜…' : `再倒 ${down} 支`, color: sum === 10 ? '#7fe0ff' : '#fff', t: 0 };
      } else {
        banner = { text: down === 0 ? '洗溝…' : `倒 ${down} 支`, color: '#fff', t: 0 };
      }
      phase = 'result';
      phaseT = 0;
    }

    function nextBall() {
      const fr = frames[f];
      if (fr.score != null) {
        f++;
        if (f >= FRAMES) {
          finished = true;
          finishedAt = t;
          setTimeout(() => resolve(total()), 1500);
          return;
        }
        pins = rack();
      } else {
        // 第二球：把倒下的瓶子清掉，站著的留著
        pins = rack(pins.filter((p) => !p.down).map((p) => p.id));
      }
      phase = 'pos';
      phaseT = 0;
      wobble = Math.random() * 6;
    }

    // ---------- 畫面 ----------
    function drawLane() {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0d0b22'); sky.addColorStop(1, '#1c1640');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      const quad = (x0, x1, z0, z1, fill) => {
        const a = proj(x0, z0), b = proj(x1, z0), c = proj(x1, z1), d = proj(x0, z1);
        ctx.fillStyle = fill;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.fill();
      };
      const Z0 = -60, Z1 = LANE_LEN + 70;
      quad(-LANE_W / 2 - 26, LANE_W / 2 + 26, Z0, Z1, '#2b2b3a'); // 洗溝
      const wood = ctx.createLinearGradient(0, proj(0, Z1).y, 0, proj(0, Z0).y);
      wood.addColorStop(0, '#b77a3e'); wood.addColorStop(1, '#f0c38a');
      quad(-LANE_W / 2, LANE_W / 2, Z0, Z1, wood);
      ctx.strokeStyle = 'rgba(110,60,20,0.25)';
      ctx.lineWidth = 1;
      for (let x = -LANE_W / 2 + 7; x < LANE_W / 2; x += 7) {
        const a = proj(x, Z0), b = proj(x, Z1);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      // 犯規線與箭頭
      const fl = [proj(-LANE_W / 2, 0), proj(LANE_W / 2, 0)];
      ctx.strokeStyle = '#d62828'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fl[0].x, fl[0].y); ctx.lineTo(fl[1].x, fl[1].y); ctx.stroke();
      ctx.fillStyle = 'rgba(140,40,20,0.75)';
      for (let i = -2; i <= 2; i++) {
        const p = proj(i * 17, 170 + Math.abs(i) * 18);
        ctx.beginPath(); ctx.moveTo(p.x, p.y - 7 * p.s); ctx.lineTo(p.x - 4 * p.s, p.y + 3 * p.s); ctx.lineTo(p.x + 4 * p.s, p.y + 3 * p.s); ctx.fill();
      }
      // 球瓶後面的遮板
      const back = proj(0, Z1);
      ctx.fillStyle = '#111';
      ctx.fillRect(0, HORIZON - 4, W, back.y - HORIZON + 4);
      ctx.fillStyle = '#1d2b5c';
      ctx.fillRect(proj(-LANE_W / 2 - 26, Z1).x, HORIZON - 4, proj(LANE_W / 2 + 26, Z1).x - proj(-LANE_W / 2 - 26, Z1).x, 6);
    }

    function drawPin(p) {
      if (p.gone && p.down) return;
      const q = proj(p.x, p.z);
      const w = PIN_R * q.s * 1.25, h = w * 5.2;
      ctx.save();
      ctx.translate(q.x, q.y);
      // 倒下：往被撞的方向躺平
      if (p.down) ctx.rotate((p.vx >= 0 ? 1 : -1) * p.tilt * 1.35);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(0, 0, w * 1.1, w * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-w * 0.55, 0);
      ctx.quadraticCurveTo(-w * 1.15, -h * 0.35, -w * 0.4, -h * 0.62);
      ctx.quadraticCurveTo(-w * 0.25, -h * 0.72, -w * 0.5, -h * 0.85);
      ctx.arc(0, -h * 0.86, w * 0.5, Math.PI, 0);
      ctx.quadraticCurveTo(w * 0.25, -h * 0.72, w * 0.4, -h * 0.62);
      ctx.quadraticCurveTo(w * 1.15, -h * 0.35, w * 0.55, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d62828';
      ctx.fillRect(-w * 0.42, -h * 0.7, w * 0.84, h * 0.05);
      ctx.fillRect(-w * 0.45, -h * 0.63, w * 0.9, h * 0.04);
      ctx.restore();
    }

    function drawBallAt(x, y, r) {
      const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, '#9cc2ff'); g.addColorStop(1, '#16307a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#081430';
      for (const [dx, dy] of [[-0.25, -0.3], [0.2, -0.32], [0, 0.1]]) {
        ctx.beginPath(); ctx.arc(x + dx * r, y + dy * r, r * 0.12, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 從背後看的打球人物。k = 出手動作進度 0~1（0 是站好拿球）
    function drawBowler(x, k, follow) {
      const step = Math.min(1, k / 0.45);
      const baseY = 478 - step * 26;
      const sc = 1 - step * 0.12;
      ctx.save();
      ctx.translate(x - 16, baseY);
      ctx.scale(sc, sc);
      const walk = Math.sin(step * Math.PI * 3) * 6;
      // 擺臂關鍵姿勢：拿球 → 往後擺到最高 → 往前送出 → 收手舉高
      const lerp = (p, q, u) => ({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, r: p.r + (q.r - p.r) * u });
      const HOLD = { x: 34, y: -78, r: 15 }, BACK = { x: 52, y: -168, r: 21 }, LOW = { x: 30, y: -44, r: 15 }, UP = { x: 30, y: -176, r: 0 };
      let hand;
      if (follow) hand = UP;
      else if (k < 0.45) hand = lerp(HOLD, { x: 40, y: -64, r: 15 }, step);
      else if (k < 0.72) hand = lerp({ x: 40, y: -64, r: 15 }, BACK, (k - 0.45) / 0.27);
      else hand = lerp(BACK, LOW, (k - 0.72) / 0.28);
      // 腿
      ctx.fillStyle = '#2b3a67';
      roundRect(ctx, -18, -62, 14, 62 - Math.max(0, walk), 6); ctx.fill();
      roundRect(ctx, 4, -62, 14, 62 - Math.max(0, -walk), 6); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.fillRect(-20, -6 - Math.max(0, walk), 18, 7);
      ctx.fillRect(2, -6 - Math.max(0, -walk), 18, 7);
      // 身體
      ctx.fillStyle = '#e63946';
      roundRect(ctx, -24, -124, 48, 66, 14); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 16px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('7', 0, -90);
      // 左手
      ctx.strokeStyle = '#f1c7a1'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-22, -116); ctx.lineTo(-40, -78 + (follow ? -8 : 0)); ctx.stroke();
      // 右手（球在手上）
      ctx.beginPath(); ctx.moveTo(22, -116); ctx.lineTo(hand.x, hand.y); ctx.stroke();
      if (!follow && k < 0.98) drawBallAt(hand.x + 4, hand.y + 6, hand.r);
      // 頭
      ctx.fillStyle = '#f1c7a1';
      ctx.beginPath(); ctx.arc(0, -140, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2416';
      ctx.beginPath(); ctx.arc(0, -143, 17, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.fillRect(-17, -144, 34, 10);
      ctx.restore();
    }

    function drawBoard() {
      ctx.fillStyle = '#0b0f24';
      ctx.fillRect(0, 0, W, 66);
      ctx.strokeStyle = '#3a86ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, W - 2, 64);
      const cw = 52, x0 = 8;
      let run = 0;
      for (let i = 0; i < FRAMES; i++) {
        const fr = frames[i];
        const x = x0 + i * cw;
        ctx.fillStyle = i === f && !finished ? 'rgba(255,211,107,0.18)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect(x, 6, cw - 4, 54);
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, 6, cw - 4, 54);
        ctx.strokeRect(x + cw - 4 - 34, 18, 17, 16);
        ctx.strokeRect(x + cw - 4 - 17, 18, 17, 16);
        bigText(ctx, `${i + 1}`, x + 8, 13, 9, '#9fb3e8');
        const [a, b] = fr.rolls;
        const mark1 = a == null ? '' : a === 10 ? 'X' : a === 0 ? '-' : String(a);
        const mark2 = b == null ? '' : a + b === 10 ? '/' : b === 0 ? '-' : String(b);
        bigText(ctx, mark1, x + cw - 4 - 25.5, 26.5, 11, mark1 === 'X' ? '#ffd36b' : '#fff');
        bigText(ctx, mark2, x + cw - 4 - 8.5, 26.5, 11, mark2 === '/' ? '#7fe0ff' : '#fff');
        if (fr.score != null) {
          run += fr.score;
          bigText(ctx, String(run), x + (cw - 4) / 2, 47, 14, '#fff');
        }
      }
      const tx = x0 + FRAMES * cw;
      ctx.fillStyle = 'rgba(255,211,107,0.15)';
      ctx.fillRect(tx, 6, W - tx - 8, 54);
      bigText(ctx, '總分', tx + (W - tx - 8) / 2, 18, 10, '#ffd36b');
      bigText(ctx, String(total()), tx + (W - tx - 8) / 2, 42, 18, '#ffd36b');
    }

    runLoop((dt) => {
      t += dt;
      phaseT += dt;
      if (!finished) {
        if (phase === 'pos') posX = slideX(phaseT + wobble);
        if (phase === 'aim') angle = aimAngle(phaseT + wobble);
        if (phase === 'swing' && phaseT >= SWING) {
          ball = launch(posX, angle, 0);
          phase = 'roll';
          phaseT = 0;
        }
        if (phase === 'roll') {
          const n = 8;
          for (let i = 0; i < n; i++) step(ball, pins, dt / n);
          if ((phaseT > 0.8 && settled(ball, pins)) || phaseT > 5) endRoll();
        }
        if (phase === 'result' && phaseT > 1.3) nextBall();
      }

      drawLane();
      // 瓶子由遠畫到近
      for (const p of [...pins].sort((a, b) => b.z - a.z)) drawPin(p);
      if (ball && !ball.done) {
        const q = proj(ball.x, ball.z);
        if (ball.z < LANE_LEN + 70) drawBallAt(q.x, q.y - BALL_R * q.s, BALL_R * q.s);
      }
      // 瞄準線
      if (phase === 'aim') {
        ctx.strokeStyle = '#ffd36b';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        for (let z = 0; z <= 560; z += 20) {
          const q = proj(posX + Math.tan(angle) * z, z);
          if (z === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // 人物
      const standX = proj(posX, -40).x;
      const k = phase === 'swing' ? phaseT / SWING : phase === 'pos' || phase === 'aim' ? 0 : 1;
      drawBowler(standX, k, phase === 'roll' || phase === 'result');

      drawBoard();
      if (!finished) {
        const fr = frames[f];
        const which = fr.rolls.length ? '第二球' : '第一球';
        const tip = phase === 'pos' ? '點一下：決定站位' : phase === 'aim' ? '再點一下：決定方向' : '';
        if (phase !== 'result') bigText(ctx, `第 ${f + 1} 局・${which}`, W / 2, 84, 13, '#c9d6ff');
        if (tip) bigText(ctx, tip, W / 2, 300, 17, '#fff');
      }
      if (banner) {
        banner.t += dt;
        if (banner.t < 1.3) bigText(ctx, banner.text, W / 2, 200 - banner.t * 12, 28, banner.color);
      }
      if (finished) bigText(ctx, `總分 ${total()}`, W / 2, 240, 34, '#ffd36b');
      return !(finished && t - finishedAt > 2);
    }, canvas);
  });
}
