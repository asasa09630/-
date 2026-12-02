// 小遊戲共用：高解析度 canvas、座標換算、遊戲迴圈。

export function makeCanvas(container, w, h) {
  const c = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = w * dpr;
  c.height = h * dpr;
  c.className = 'mg-canvas';
  c.style.aspectRatio = `${w} / ${h}`;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  container.appendChild(c);
  const toLocal = (e) => {
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * w) / r.width, y: ((e.clientY - r.top) * h) / r.height };
  };
  return { canvas: c, ctx, toLocal };
}

// fn(dt, elapsed) 回傳 false 就停止；canvas 從畫面移除時也會自動停止
export function runLoop(fn, canvas) {
  let last = performance.now();
  let elapsed = 0;
  let alive = true;
  function frame(now) {
    if (!alive) return;
    if (canvas && !canvas.isConnected) { alive = false; return; }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;
    if (fn(dt, elapsed) === false) alive = false;
    else requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => { alive = false; };
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function timerBar(ctx, w, frac, color = '#ffd36b') {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, 12, 10, w - 24, 10, 5);
  ctx.fill();
  ctx.fillStyle = frac < 0.25 ? '#ff5470' : color;
  roundRect(ctx, 12, 10, Math.max(0, (w - 24) * frac), 10, 5);
  ctx.fill();
}

export function bigText(ctx, text, x, y, size, color = '#fff') {
  ctx.font = `800 ${size}px "Noto Sans TC", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
