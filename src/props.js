// 3D 道具與機台模型。
import * as THREE from 'three';
import { TIERS, SLOT_SYMBOLS, CLAW } from './config.js';

// ---------- 工具 ----------
export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function label(text, { color = '#fff', bg = 'rgba(20,10,40,0.75)', scale = 1 } = {}) {
  const tex = canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 40);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = 'bold 64px "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(2.4 * scale, 0.6 * scale, 1);
  return sprite;
}

export function box(w, h, d, color, opts = {}) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts }),
  );
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

const GOLD = new THREE.MeshStandardMaterial({ color: 0xd9b45f, metalness: 0.9, roughness: 0.28, emissive: 0x3a2a08, emissiveIntensity: 0.4 });
const SERIF = '"Noto Serif TC", "Songti TC", "SimSun", serif';
const SANS = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';

function goldGradient(ctx, y0, y1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, '#fff3c4');
  g.addColorStop(0.4, '#f6dc8d');
  g.addColorStop(0.75, '#c9a24a');
  g.addColorStop(1, '#8a6a2a');
  return g;
}

function goldStroke(ctx, x, y, w, h, r, width = 3) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#8a6a2a');
  g.addColorStop(0.45, '#f6dc8d');
  g.addColorStop(0.55, '#fff3c4');
  g.addColorStop(1, '#8a6a2a');
  ctx.strokeStyle = g;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();
}

// ---------- 神秘盲盒機（照使用者提供的黑金設計） ----------
// 機台正面在 canvas（600 × 1060 px）上排版，再對應到 3D 尺寸。
const FACE_W = 600, FACE_H = 1060;
const M_W = 2.6, M_H = 4.6, M_D = 1.1, M_BASE = 0.25;
const CELL_X = (c) => 100 + c * 150, CELL_W = 140;
const ROW_Y = (r) => 210 + r * 150, CELL_H = 135;
const WIN = { x: 98, y: 198, w: 454, h: 454 }; // 櫥窗開口（面板座標）
const CAV_D = 0.8; // 櫥窗深度

function faceToLocal(px, py) {
  return new THREE.Vector3((px / FACE_W - 0.5) * M_W, M_BASE + (1 - py / FACE_H) * M_H, 0);
}

function drawMachineFace(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, FACE_H);
  bg.addColorStop(0, '#1d1912');
  bg.addColorStop(1, '#070605');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  goldStroke(ctx, 10, 10, FACE_W - 20, FACE_H - 20, 44, 10);

  // 標題
  ctx.fillStyle = '#16120c';
  ctx.beginPath(); ctx.roundRect(40, 40, 520, 130, 22); ctx.fill();
  goldStroke(ctx, 40, 40, 520, 130, 22, 3);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 74px ${SERIF}`;
  ctx.letterSpacing = '14px';
  ctx.fillStyle = goldGradient(ctx, 55, 135);
  ctx.fillText('神秘盲盒', 307, 97);
  ctx.font = `600 17px ${SANS}`;
  ctx.letterSpacing = '6px';
  ctx.fillStyle = '#c9a24a';
  ctx.fillText('MYSTERY BOX ・ 投幣越高 獎品越好', 303, 148);
  ctx.letterSpacing = '0px';

  // 九宮格底板
  ctx.fillStyle = '#060504';
  ctx.beginPath(); ctx.roundRect(40, 190, 520, 470, 22); ctx.fill();
  goldStroke(ctx, 40, 190, 520, 470, 22, 3);
  TIERS.forEach((t, r) => {
    const y = ROW_Y(r);
    // 左側分區標籤
    ctx.fillStyle = '#0f0d09';
    ctx.beginPath(); ctx.roundRect(52, y, 38, CELL_H, 8); ctx.fill();
    goldStroke(ctx, 52, y, 38, CELL_H, 8, 2);
    ctx.font = `800 22px ${SANS}`;
    ctx.fillStyle = '#f6dc8d';
    [...t.name].forEach((ch, i) => ctx.fillText(ch, 71, y + 36 + i * 32));
  });

  // 價格
  TIERS.forEach((t, i) => {
    const x = 40 + i * 178;
    ctx.fillStyle = '#100e0a';
    ctx.beginPath(); ctx.roundRect(x, 680, 164, 82, 14); ctx.fill();
    goldStroke(ctx, x, 680, 164, 82, 14, 2);
    ctx.font = `600 17px ${SANS}`;
    ctx.fillStyle = '#c9a24a';
    ctx.fillText(t.name, x + 82, 703);
    ctx.font = `900 30px ${SERIF}`;
    ctx.fillStyle = goldGradient(ctx, 720, 755);
    ctx.fillText(`${t.cost} 代幣`, x + 82, 738);
  });

  // 規則與投幣口
  ctx.fillStyle = '#100e0a';
  ctx.beginPath(); ctx.roundRect(40, 782, 362, 92, 14); ctx.fill();
  goldStroke(ctx, 40, 782, 362, 92, 14, 2);
  ctx.textAlign = 'left';
  ctx.font = `800 19px ${SANS}`;
  ctx.fillStyle = '#f6dc8d';
  ctx.fillText('遊戲規則', 58, 806);
  ctx.font = `500 15px ${SANS}`;
  ctx.fillStyle = '#e9dcb8';
  ctx.fillText('投入代幣決定抽取的層級', 58, 834);
  ctx.fillText('每格盲盒內容隨機，抽到什麼全憑運氣', 58, 858);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1b160e';
  ctx.beginPath(); ctx.roundRect(416, 782, 144, 92, 14); ctx.fill();
  goldStroke(ctx, 416, 782, 144, 92, 14, 2);
  const slot = ctx.createLinearGradient(448, 0, 528, 0);
  slot.addColorStop(0, '#8a6a2a'); slot.addColorStop(0.5, '#fff3c4'); slot.addColorStop(1, '#8a6a2a');
  ctx.fillStyle = slot;
  ctx.beginPath(); ctx.roundRect(448, 806, 80, 10, 5); ctx.fill();
  ctx.font = `800 18px ${SANS}`;
  ctx.fillStyle = '#f6dc8d';
  ctx.fillText('投 幣 口', 488, 848);

  // 取物口
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.roundRect(40, 968, 520, 66, 14); ctx.fill();
  goldStroke(ctx, 40, 968, 520, 66, 14, 2);
  ctx.font = `700 20px ${SANS}`;
  ctx.letterSpacing = '18px';
  ctx.fillStyle = '#c9a24a';
  ctx.fillText('取物口', 309, 1002);
  ctx.letterSpacing = '0px';

  // 挖出櫥窗：這塊變透明，看得到後面真的凹進去的層架
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.roundRect(WIN.x, WIN.y, WIN.w, WIN.h, 10); ctx.fill();
  ctx.restore();
  goldStroke(ctx, WIN.x - 3, WIN.y - 3, WIN.w + 6, WIN.h + 6, 12, 5);
}

function boxFrontTexture(tier) {
  return canvasTexture(256, 224, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#2e2921'); g.addColorStop(0.5, '#0c0b09'); g.addColorStop(1, '#1d1914');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    goldStroke(ctx, 10, 10, w - 20, h - 20, 6, 4);
    // 緞帶（直的一條）
    ctx.fillStyle = tier.color;
    ctx.fillRect(w / 2 - 14, 0, 28, h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(w / 2 + 8, 0, 6, h);
    // 問號貼紙
    ctx.fillStyle = '#0d0b08';
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 62, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = tier.color;
    ctx.stroke();
    ctx.font = `900 96px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = goldGradient(ctx, h / 2 - 45, h / 2 + 45);
    ctx.fillText('?', w / 2, h / 2 + 6);
    ctx.font = `700 15px ${SANS}`;
    ctx.letterSpacing = '4px';
    ctx.fillStyle = '#c9a24a';
    ctx.fillText('MYSTERY', w / 2, h - 26);
    ctx.letterSpacing = '0px';
  });
}

function boxSideTexture(tier) {
  return canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#100e0b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = tier.color;
    ctx.fillRect(w / 2 - 10, 0, 20, h);
    goldStroke(ctx, 4, 4, w - 8, h - 8, 4, 3);
  });
}

function boxTopTexture(tier) {
  return canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#14110d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = tier.color;
    ctx.fillRect(w / 2 - 10, 0, 20, h);
    ctx.fillRect(0, h / 2 - 10, w, 20);
    goldStroke(ctx, 4, 4, w - 8, h - 8, 4, 3);
  });
}

function makeBlindBox(tier) {
  const front = new THREE.MeshStandardMaterial({ map: boxFrontTexture(tier), roughness: 0.35, metalness: 0.25, emissive: 0xffe3a0, emissiveIntensity: 0 });
  front.emissiveMap = front.map;
  const sideTex = boxSideTexture(tier);
  const side = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.4, metalness: 0.2, emissive: 0xffe3a0, emissiveMap: sideTex, emissiveIntensity: 0 });
  const topTex = boxTopTexture(tier);
  const top = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.4, metalness: 0.2, emissive: 0xffe3a0, emissiveMap: topTex, emissiveIntensity: 0 });
  // BoxGeometry 面的順序：+x, -x, +y, -y, +z, -z
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.4), [side, side, top, side, front, side]);
  body.position.y = 0.19;
  body.castShadow = true;
  g.add(body);
  // 頂上的蝴蝶結
  const bowMat = new THREE.MeshStandardMaterial({ color: tier.color, roughness: 0.35, metalness: 0.5, emissive: tier.color, emissiveIntensity: 0.1 });
  for (const sgn of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 16), bowMat);
    loop.position.set(sgn * 0.045, 0.395, 0);
    loop.rotation.set(0, sgn * 0.5, Math.PI / 2);
    g.add(loop);
  }
  g.userData.mats = [front, side, top];
  return g;
}

function buttonTexture(ch, gold) {
  return canvasTexture(128, 128, (ctx, w, h) => {
    if (gold) {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#8a6a2a'); g.addColorStop(0.45, '#f6dc8d'); g.addColorStop(0.55, '#fff6cf'); g.addColorStop(1, '#c9a24a');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = '#0d0b08';
    }
    ctx.fillRect(0, 0, w, h);
    ctx.font = `900 64px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = gold ? '#2a1d06' : '#f6dc8d';
    ctx.fillText(ch, w / 2, h / 2 + 4);
  });
}

function glassStreakTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const streak = (x, width, alpha) => {
      const g = ctx.createLinearGradient(x, 0, x + width, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.5);
      ctx.translate(-w / 2, -h / 2);
      ctx.fillStyle = g;
      ctx.fillRect(x, -h, width, h * 3);
      ctx.restore();
    };
    streak(20, 60, 0.16);
    streak(95, 18, 0.12);
    streak(180, 40, 0.07);
  });
}

export function buildMysteryMachine() {
  const g = new THREE.Group();
  const F = M_D / 2; // 正面所在的 z
  const black = new THREE.MeshStandardMaterial({ color: 0x0d0b08, roughness: 0.25, metalness: 0.4 });
  const inner = new THREE.MeshStandardMaterial({ color: 0x1a150e, roughness: 0.55, metalness: 0.3 });
  const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh; };

  // 櫥窗在機身上的位置
  const wl = faceToLocal(WIN.x, WIN.y + WIN.h), wr = faceToLocal(WIN.x + WIN.w, WIN.y);
  const win = { x1: wl.x, x2: wr.x, y1: wl.y, y2: wr.y };
  const top = M_BASE + M_H;

  // 機身後半段（實心）＋前半段四塊圍出凹槽
  add(new THREE.Mesh(new THREE.BoxGeometry(M_W, M_H, M_D - CAV_D), black), 0, M_BASE + M_H / 2, -F + (M_D - CAV_D) / 2);
  const zc = F - CAV_D / 2;
  add(new THREE.Mesh(new THREE.BoxGeometry(M_W, top - win.y2, CAV_D), inner), 0, (top + win.y2) / 2, zc);
  add(new THREE.Mesh(new THREE.BoxGeometry(M_W, win.y1 - M_BASE, CAV_D), inner), 0, (win.y1 + M_BASE) / 2, zc);
  add(new THREE.Mesh(new THREE.BoxGeometry(win.x1 + M_W / 2, win.y2 - win.y1, CAV_D), inner), (win.x1 - M_W / 2) / 2, (win.y1 + win.y2) / 2, zc);
  add(new THREE.Mesh(new THREE.BoxGeometry(M_W / 2 - win.x2, win.y2 - win.y1, CAV_D), inner), (win.x2 + M_W / 2) / 2, (win.y1 + win.y2) / 2, zc);

  // 櫥窗內：絨布背板
  const backTex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#120d08'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(201,162,74,0.12)'; ctx.lineWidth = 2;
    for (let i = -h; i < w; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
    }
  });
  backTex.wrapS = backTex.wrapT = THREE.RepeatWrapping;
  backTex.repeat.set(3, 3);
  add(new THREE.Mesh(new THREE.PlaneGeometry(win.x2 - win.x1, win.y2 - win.y1), new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.9 })),
    (win.x1 + win.x2) / 2, (win.y1 + win.y2) / 2, F - CAV_D + 0.002);

  // 三層層架、燈條、盲盒
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x241c10, roughness: 0.5, metalness: 0.4 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffe2a6 });
  const cells = [];
  const ww = win.x2 - win.x1;
  for (let r = 0; r < 3; r++) {
    cells[r] = [];
    const rowTop = faceToLocal(0, ROW_Y(r) - 8).y;
    const rowBot = faceToLocal(0, ROW_Y(r) + CELL_H + 7).y;
    const shelf = add(new THREE.Mesh(new THREE.BoxGeometry(ww, 0.035, CAV_D), shelfMat), (win.x1 + win.x2) / 2, rowBot, F - CAV_D / 2);
    shelf.castShadow = false;
    const lip = add(new THREE.Mesh(new THREE.BoxGeometry(ww, 0.04, 0.02), GOLD), (win.x1 + win.x2) / 2, rowBot + 0.005, F - 0.02);
    lip.castShadow = false;
    const led = add(new THREE.Mesh(new THREE.BoxGeometry(ww - 0.04, 0.015, 0.015), ledMat), (win.x1 + win.x2) / 2, rowTop - 0.01, F - 0.06);
    led.castShadow = false;
    for (let c = 0; c < 3; c++) {
      const bx = makeBlindBox(TIERS[r]);
      const p = faceToLocal(CELL_X(c) + CELL_W / 2, 0);
      bx.position.set(p.x, rowBot + 0.018, F - CAV_D / 2 + 0.06);
      bx.rotation.y = (Math.random() - 0.5) * 0.25;
      bx.userData.home = bx.position.clone();
      bx.userData.homeRot = bx.rotation.y;
      bx.userData.state = 'idle';
      g.add(bx);
      cells[r][c] = bx;
    }
  }
  const spot = new THREE.PointLight(0xffe7b0, 0, 1.1, 1.5);
  g.add(spot);
  const cavLight = new THREE.PointLight(0xffd9a0, 4, 3.2, 1.6);
  cavLight.position.set(0, (win.y1 + win.y2) / 2 + 0.3, F - 0.15);
  g.add(cavLight);

  // 玻璃：淡淡的反光
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(ww, win.y2 - win.y1),
    new THREE.MeshBasicMaterial({ map: glassStreakTexture(), transparent: true, opacity: 1, depthWrite: false, color: 0xddeeff }),
  );
  glass.position.set((win.x1 + win.x2) / 2, (win.y1 + win.y2) / 2, F - 0.004);
  glass.renderOrder = 2;
  g.add(glass);

  // 正面面板（櫥窗部分是透明的）
  const faceTex = canvasTexture(FACE_W, FACE_H, drawMachineFace);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(M_W, M_H),
    new THREE.MeshStandardMaterial({ map: faceTex, transparent: true, alphaTest: 0.5, roughness: 0.45, metalness: 0.15, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: 0.18 }),
  );
  face.position.set(0, M_BASE + M_H / 2, F + 0.003);
  g.add(face);

  // 外框
  const plinth = add(new THREE.Mesh(new THREE.BoxGeometry(M_W + 0.16, M_BASE, M_D + 0.16), GOLD), 0, M_BASE / 2, 0);
  plinth.receiveShadow = false;
  add(new THREE.Mesh(new THREE.BoxGeometry(M_W + 0.16, 0.12, M_D + 0.16), GOLD), 0, top + 0.06, 0);
  for (const [w, h, x, y] of [
    [M_W + 0.1, 0.07, 0, top], [M_W + 0.1, 0.07, 0, M_BASE],
    [0.07, M_H, -M_W / 2, M_BASE + M_H / 2], [0.07, M_H, M_W / 2, M_BASE + M_H / 2],
  ]) add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), GOLD), x, y, F + 0.03);

  // 高、中、低 按鈕（可以點）
  const buttons = TIERS.map((t, i) => {
    const btn = new THREE.Group();
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.1, 32), GOLD);
    cap.rotation.x = Math.PI / 2;
    cap.castShadow = true;
    btn.add(cap);
    // 字貼在按鈕正面（圓柱頂面的貼圖方向不好控制，所以另外貼一片）
    const faceMat = new THREE.MeshStandardMaterial({ map: buttonTexture(t.short, false), roughness: 0.3, metalness: 0.4, emissive: 0xf6dc8d, emissiveIntensity: 0 });
    const decal = new THREE.Mesh(new THREE.CircleGeometry(0.155, 32), faceMat);
    decal.position.z = 0.051;
    btn.add(decal);
    btn.userData.faceMat = faceMat;
    const p = faceToLocal(200 + i * 100, 922);
    btn.position.set(p.x, p.y, F + 0.05);
    cap.userData.tier = t.id;
    decal.userData.tier = t.id;
    btn.userData.tier = t.id;
    btn.userData.baseZ = btn.position.z;
    g.add(btn);
    return btn;
  });
  // 投幣口（可以點）
  const sp = faceToLocal(488, 828);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.04), new THREE.MeshBasicMaterial({ visible: false }));
  slot.position.set(sp.x, sp.y, F + 0.03);
  slot.userData.slot = true;
  g.add(slot);
  // 取物口裡掉下來的盒子
  const tp = faceToLocal(300, 1001);
  const trayBox = makeBlindBox(TIERS[0]);
  trayBox.scale.setScalar(0.55);
  trayBox.position.set(tp.x, tp.y - 0.1, F + 0.08);
  trayBox.visible = false;
  g.add(trayBox);
  const trayLight = new THREE.PointLight(0xffd88a, 0, 1.6);
  trayLight.position.set(tp.x, tp.y + 0.1, F + 0.4);
  g.add(trayLight);

  const tag = label('🎁 神秘盲盒', { color: '#f6dc8d', bg: 'rgba(13,11,8,0.85)' });
  tag.position.set(0, top + 0.7, 0);
  g.add(tag);
  const glow = new THREE.PointLight(0xffd88a, 4, 6);
  glow.position.set(0, 3, 2);
  g.add(glow);

  const machine = {
    group: g, cells, buttons, clickables: [...buttons.flatMap((b) => b.children), slot], slot, trayBox, trayLight, spot, tag, size: { w: M_W, d: M_D },
    // 近看機台時，鏡頭要看的範圍（區域座標）
    view: { top: top + 0.15, bottom: win.y1 - 0.62, width: M_W + 0.35, front: F },
    picked: null,
    anims: [],
  };
  return machine;
}

// 取走一個盒子：亮起、轉一圈縮小消失，然後掉到取物口
export function takeBox(m, row, col, tier) {
  return new Promise((resolve) => {
    const bx = m.cells[row][col];
    bx.userData.state = 'take';
    bx.userData.t = 0;
    bx.userData.done = () => {
      // 換成這次抽中那一區的盒子外觀，從取物口滑出來
      const tb = makeBlindBox(tier);
      tb.scale.copy(m.trayBox.scale);
      tb.position.copy(m.trayBox.position);
      m.group.remove(m.trayBox);
      m.trayBox = tb;
      m.group.add(tb);
      tb.userData.state = 'tray';
      tb.userData.t = 0;
      tb.userData.done = resolve;
    };
  });
}

export function restockBox(m, row, col) {
  const bx = m.cells[row][col];
  bx.userData.state = 'restock';
  bx.userData.t = 0;
  bx.visible = true;
  m.trayBox.visible = false;
}

// 每一格的動畫與燈光：highlighted = 跑馬燈選中的盒子
export function updateMysteryMachine(m, highlighted, t, dt) {
  const k = Math.min(1, dt * 14);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const bx = m.cells[r][c];
    const u = bx.userData;
    const [front, side, top] = u.mats;
    const on = bx === highlighted;
    let glow = highlighted ? (on ? 1.1 : 0) : 0.05 + 0.08 * Math.max(0, Math.sin(t * 2 - (r * 3 + c) * 0.6));
    if (u.state === 'idle') {
      const lift = on ? 0.05 : 0;
      bx.position.y += (u.home.y + lift - bx.position.y) * k;
      bx.position.z += (u.home.z + (on ? 0.12 : 0) - bx.position.z) * k;
      bx.rotation.y += ((on ? 0 : u.homeRot) - bx.rotation.y) * k;
    } else if (u.state === 'take') {
      u.t += dt;
      glow = 1.4;
      const p = Math.min(1, u.t / 0.9);
      bx.position.y = u.home.y + 0.05 + Math.sin(p * Math.PI) * 0.15;
      bx.rotation.y = p * Math.PI * 2;
      bx.scale.setScalar(Math.max(0.001, 1 - p * p));
      if (p >= 1) {
        bx.visible = false;
        u.state = 'gone';
        u.done?.();
      }
    } else if (u.state === 'restock') {
      u.t += dt;
      const p = Math.min(1, u.t / 0.45);
      bx.position.copy(u.home);
      bx.rotation.y = u.homeRot;
      bx.scale.setScalar(Math.max(0.001, p < 1 ? 1 - Math.pow(1 - p, 3) : 1));
      if (p >= 1) u.state = 'idle';
    }
    front.emissiveIntensity += (glow - front.emissiveIntensity) * k;
    side.emissiveIntensity = front.emissiveIntensity * 0.6;
    top.emissiveIntensity = front.emissiveIntensity * 0.6;
  }
  // 跑馬燈的小燈跟著亮起的盒子走
  if (highlighted) {
    m.spot.position.set(highlighted.position.x, highlighted.position.y + 0.32, highlighted.position.z + 0.3);
    m.spot.intensity += (4 - m.spot.intensity) * Math.min(1, dt * 30);
  } else {
    m.spot.intensity += (0 - m.spot.intensity) * k;
  }
  // 取物口的盒子滑出來
  const tb = m.trayBox;
  if (tb.userData.state === 'tray') {
    tb.visible = true;
    tb.userData.t += dt;
    const p = Math.min(1, tb.userData.t / 0.6);
    tb.position.y = m.trayLight.position.y - 0.2 + (1 - p) * 0.35;
    m.trayLight.intensity = 3 * (1 - Math.abs(p - 0.5));
    if (p >= 1) { tb.userData.state = 'shown'; tb.userData.done?.(); }
  } else if (tb.userData.state === 'shown') {
    m.trayLight.intensity += (1.2 - m.trayLight.intensity) * k;
  } else {
    m.trayLight.intensity += (0 - m.trayLight.intensity) * k;
  }
  // 按鈕：選中的會亮、往內按
  for (const b of m.buttons) {
    const on = b.userData.tier === m.picked;
    b.userData.faceMat.emissiveIntensity += ((on ? 0.6 : 0) - b.userData.faceMat.emissiveIntensity) * k;
    b.position.z += (b.userData.baseZ - (on ? 0.035 : 0) - b.position.z) * k;
  }
}

// ---------- 其他機台 ----------
// 所有機台都以「正面朝 +z」建模，外面再轉方向。

export function buildSlotMachine() {
  const g = new THREE.Group();
  const red = 0xb3122e;
  const body = box(1.4, 1.9, 1.0, red, { roughness: 0.35, metalness: 0.3 });
  body.position.y = 0.95;
  g.add(body);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.0, 32, 1, false, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0xffc53d, metalness: 0.7, roughness: 0.3, emissive: 0x7a4a00, emissiveIntensity: 0.4 }));
  top.rotation.z = Math.PI / 2;
  top.rotation.y = Math.PI / 2;
  top.position.y = 1.9;
  top.castShadow = true;
  g.add(top);
  const reelTex = canvasTexture(384, 160, (ctx, w, h) => {
    ctx.fillStyle = '#1a0a05'; ctx.fillRect(0, 0, w, h);
    const syms = [SLOT_SYMBOLS[5], SLOT_SYMBOLS[5], SLOT_SYMBOLS[2]];
    syms.forEach((s, i) => {
      ctx.fillStyle = '#fbf6e8';
      ctx.fillRect(12 + i * 124, 12, 112, h - 24);
      ctx.font = '72px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(s, 68 + i * 124, h / 2 + 4);
    });
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.46), new THREE.MeshStandardMaterial({ map: reelTex, emissive: 0xffffff, emissiveMap: reelTex, emissiveIntensity: 0.5 }));
  screen.position.set(0, 1.35, 0.505);
  g.add(screen);
  const ledge = box(1.5, 0.08, 0.35, 0xffc53d, { metalness: 0.7, roughness: 0.3 });
  ledge.position.set(0, 0.95, 0.6);
  g.add(ledge);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.2 }));
  lever.position.set(0.82, 1.55, 0);
  g.add(lever);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff2a2a, roughness: 0.3 }));
  knob.position.set(0.82, 1.98, 0);
  g.add(knob);
  const tag = label('🎰 拉霸目押機');
  tag.position.set(0, 2.9, 0);
  g.add(tag);
  return g;
}

export function buildClawMachine() {
  const g = new THREE.Group();
  const pink = 0xff4fa3;
  const base = box(1.6, 1.15, 1.4, pink, { roughness: 0.4 });
  base.position.y = 0.575;
  g.add(base);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.5, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }),
  );
  glass.position.y = 1.9;
  g.add(glass);
  for (const [x, z] of [[-0.77, -0.67], [0.77, -0.67], [-0.77, 0.67], [0.77, 0.67]]) {
    const post = box(0.06, 1.5, 0.06, 0xffd36b, { metalness: 0.6 });
    post.position.set(x, 1.9, z);
    g.add(post);
  }
  const roof = box(1.6, 0.4, 1.4, pink, { emissive: pink, emissiveIntensity: 0.25 });
  roof.position.y = 2.85;
  g.add(roof);
  // 機台裡的兌換券：一捲一捲的票卷，側躺著，旁邊拖出一小段票
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.6 });
  for (let i = 0; i < 14; i++) {
    const v = CLAW.vouchers[i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0];
    const col = new THREE.Color(v.color);
    const roll = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 20), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.2, roughness: 0.5 }));
    body.rotation.z = Math.PI / 2;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.125, 12), coreMat);
    hole.rotation.z = Math.PI / 2;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.005, 0.16), body.material);
    strip.position.set(0, -0.07, 0.1);
    roll.add(body, hole, strip);
    roll.position.set(-0.45 + Math.random() * 1.05, 1.24 + (i > 8 ? 0.1 : 0), -0.5 + Math.random() * 1.0);
    roll.rotation.y = Math.random() * Math.PI;
    g.add(roll);
  }
  // 爪子
  const claw = new THREE.Group();
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0xdddddd }));
  rope.position.y = 0.25;
  claw.add(rope);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0xc9ccd6, metalness: 0.9, roughness: 0.2 }));
  claw.add(head);
  for (let i = 0; i < 3; i++) {
    const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), head.material);
    const a = (i / 3) * Math.PI * 2;
    finger.position.set(Math.cos(a) * 0.06, -0.08, Math.sin(a) * 0.06);
    finger.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    claw.add(finger);
  }
  claw.position.y = 2.15;
  g.add(claw);
  // 出口
  const chute = box(0.45, 0.35, 0.05, 0x1a0a14);
  chute.position.set(-0.45, 0.55, 0.71);
  g.add(chute);
  const tag = label('🎟️ 夾票機');
  tag.position.set(0, 3.5, 0);
  g.add(tag);
  return { group: g, claw };
}

export function buildMoleMachine() {
  const g = new THREE.Group();
  const table = box(1.7, 0.95, 1.5, 0x2f8f46, { roughness: 0.6 });
  table.position.y = 0.475;
  g.add(table);
  const rim = box(1.8, 0.08, 1.6, 0xffd36b, { metalness: 0.5 });
  rim.position.y = 0.98;
  g.add(rim);
  const moles = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x = -0.5 + c * 0.5, z = -0.45 + r * 0.45;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 20), new THREE.MeshStandardMaterial({ color: 0x1a0f08 }));
    hole.position.set(x, 1.03, z);
    g.add(hole);
    const mole = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshStandardMaterial({ color: (r + c) % 4 === 0 ? 0xf3c84b : 0x8a5a3c }));
    mole.position.set(x, 0.95, z);
    mole.userData.phase = Math.random() * 10;
    g.add(mole);
    moles.push(mole);
  }
  const backboard = box(1.7, 1.0, 0.12, 0x1f6b33, { emissive: 0x1f6b33, emissiveIntensity: 0.2 });
  backboard.position.set(0, 1.5, -0.72);
  g.add(backboard);
  const signTex = canvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#ffd36b'; ctx.fillRect(0, 0, w, h);
    ctx.font = '900 54px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#7a3b00'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('打地鼠', w / 2, h / 2 + 3);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshStandardMaterial({ map: signTex }));
  sign.position.set(0, 1.55, -0.65);
  g.add(sign);
  const hammer = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xffe0a0 }));
  handle.rotation.z = Math.PI / 2;
  hammer.add(handle);
  const headM = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0xff3b5c }));
  headM.position.x = 0.28;
  hammer.add(headM);
  hammer.position.set(0.55, 1.05, 0.62);
  g.add(hammer);
  const tag = label('🔨 打地鼠');
  tag.position.set(0, 2.5, 0);
  g.add(tag);
  return { group: g, moles };
}

export function updateMoles(moles, t) {
  for (const m of moles) {
    const s = Math.sin(t * 2.2 + m.userData.phase);
    m.position.y = 0.95 + Math.max(0, s - 0.55) * 0.35;
  }
}

export function buildHoopsMachine() {
  const g = new THREE.Group();
  const blue = 0x2a5bd7;
  // 斜坡球道
  const lane = box(1.4, 0.12, 2.0, 0x1b2a55, { roughness: 0.5 });
  lane.position.set(0, 0.85, 0);
  lane.rotation.x = -0.12;
  g.add(lane);
  for (const x of [-0.72, 0.72]) {
    const side = box(0.06, 0.9, 2.0, blue, { emissive: blue, emissiveIntensity: 0.2 });
    side.position.set(x, 0.45, 0);
    g.add(side);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    net.rotation.y = Math.PI / 2;
    net.position.set(x, 1.6, -0.2);
    g.add(net);
  }
  const front = box(1.4, 0.8, 0.1, blue);
  front.position.set(0, 0.4, 1.0);
  g.add(front);
  const pole = box(0.12, 2.6, 0.12, 0x999999, { metalness: 0.7 });
  pole.position.set(0, 1.3, -1.0);
  g.add(pole);
  const board = box(1.2, 0.8, 0.06, 0xf5f5f5);
  board.position.set(0, 2.3, -0.92);
  g.add(board);
  const square = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), new THREE.MeshBasicMaterial({ color: 0xd6333a, wireframe: true }));
  square.position.set(0, 2.2, -0.885);
  g.add(square);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 8, 24), new THREE.MeshStandardMaterial({ color: 0xff6a2e, metalness: 0.5, roughness: 0.4 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 1.98, -0.68);
  g.add(rim);
  const balls = [];
  for (let i = 0; i < 5; i++) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf27b22, roughness: 0.6 }));
    ball.position.set(-0.4 + i * 0.2, 0.98, 0.75);
    ball.castShadow = true;
    g.add(ball);
    balls.push(ball);
  }
  const tag = label('🏀 籃球機');
  tag.position.set(0, 3.2, 0);
  g.add(tag);
  return { group: g, balls };
}

// ---------- 第二批小遊戲的機台 ----------

// 大胃王比賽桌：紅桌巾、蒸籠、一盤餃子，正面朝 +z
export function buildDumplingTable() {
  const g = new THREE.Group();
  const top = box(1.7, 0.08, 1.0, 0xc0392b, { roughness: 0.8 });
  top.position.y = 0.82;
  g.add(top);
  const cloth = box(1.72, 0.32, 1.02, 0xa62b20, { roughness: 0.9 });
  cloth.position.y = 0.64;
  g.add(cloth);
  for (const [x, z] of [[-0.75, -0.4], [0.75, -0.4], [-0.75, 0.4], [0.75, 0.4]]) {
    const leg = box(0.08, 0.5, 0.08, 0x3a2418);
    leg.position.set(x, 0.25, z);
    g.add(leg);
  }
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0xd8b26e, roughness: 0.7 });
  // 兩疊蒸籠
  for (const [x, n] of [[-0.5, 3], [0.55, 2]]) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 24), bambooMat);
      s.position.set(x, 0.92 + i * 0.13, -0.2);
      s.castShadow = true;
      g.add(s);
    }
  }
  // 一盤餃子
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.03, 32), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.3 }));
  plate.position.set(0, 0.88, 0.2);
  g.add(plate);
  const doughMat = new THREE.MeshStandardMaterial({ color: 0xfff1d6, roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), doughMat);
    d.scale.set(1.3, 0.8, 0.7);
    d.position.set(Math.cos(a) * 0.14, 0.895, 0.2 + Math.sin(a) * 0.14);
    d.rotation.y = -a;
    g.add(d);
  }
  // 對戰計分板
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.6), new THREE.MeshBasicMaterial({
    map: canvasTexture(520, 240, (ctx, w, h) => {
      ctx.fillStyle = '#1a0a0a'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#ffd36b'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = '#ffd36b';
      ctx.font = `900 64px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('大胃王比賽', w / 2, 80);
      ctx.fillStyle = '#fff'; ctx.font = `800 52px ${SANS}`;
      ctx.fillText('你 VS 電腦', w / 2, 170);
    }),
  }));
  board.position.set(0, 1.85, -0.45);
  g.add(board);
  const pole = box(0.06, 1.2, 0.06, 0x555555, { metalness: 0.6 });
  pole.position.set(0, 1.25, -0.48);
  g.add(pole);
  const tag = label('🥟 大胃王比賽');
  tag.position.set(0, 2.6, 0);
  g.add(tag);
  return { group: g };
}

// 夜市彈珠台：直立的木框台子，綠色台面上有 5×5 號碼洞和釘子，右下角是發射桿，正面朝 +z
export function buildPachinkoMachine() {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a4f22, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.4), woodMat);
  body.position.set(0, 1.35, 0);
  body.castShadow = true;
  g.add(body);
  const legs = box(0.8, 0.62, 0.36, 0x5a3215);
  legs.position.set(0, 0.31, 0);
  g.add(legs);
  // 台面貼圖：跟遊戲裡同一個樣子
  const faceTex = canvasTexture(300, 440, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#1d6b4a'); gr.addColorStop(1, '#0f3b2a');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(w - 60, 70, 46, -Math.PI / 2, 0); ctx.lineTo(w - 14, h - 10); ctx.stroke();
    ctx.fillStyle = '#d6dbe3';
    for (let y = 60; y < h - 30; y += 22) for (let x = 20 + (y % 44 ? 11 : 0); x < w - 50; x += 22) { ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill(); }
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
      const x = 34 + c * 47, y = 110 + r * 62;
      const on = (r * 7 + c * 3) % 5 === 0;
      ctx.fillStyle = on ? '#ffd36b' : '#081c14';
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = on ? '#5a2a00' : '#e8f5ee';
      ctx.font = `800 14px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(r * 5 + c + 1), x, y + 1);
    }
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.15), new THREE.MeshStandardMaterial({ map: faceTex, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: 0.35, roughness: 0.4 }));
  face.position.set(0, 1.38, 0.202);
  g.add(face);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.17), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05, depthWrite: false }));
  glass.position.set(0, 1.38, 0.215);
  g.add(glass);
  // 發射桿
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0xd6dbe3, metalness: 0.9, roughness: 0.2 }));
  rod.rotation.x = Math.PI / 2;
  rod.position.set(0.34, 0.72, 0.28);
  g.add(rod);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), new THREE.MeshStandardMaterial({ color: 0xb0101e, roughness: 0.3 }));
  knob.position.set(0.34, 0.72, 0.37);
  g.add(knob);
  // 出珠盤
  const tray = box(0.6, 0.06, 0.18, 0xc9a24a, { metalness: 0.7, roughness: 0.3 });
  tray.position.set(-0.08, 0.66, 0.28);
  g.add(tray);
  // 頂部燈泡招牌
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.32), new THREE.MeshBasicMaterial({
    map: canvasTexture(380, 128, (ctx, w, h) => {
      ctx.fillStyle = '#b0101e'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffd36b'; ctx.font = `900 58px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('夜市彈珠台', w / 2, h / 2 + 3);
    }),
  }));
  sign.position.set(0, 2.27, 0.05);
  g.add(sign);
  const bulbs = [];
  for (let i = 0; i < 10; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd36b, emissiveIntensity: 1 }));
    bulb.position.set(-0.43 + i * 0.096, 2.46, 0.06);
    g.add(bulb);
    bulbs.push(bulb);
  }
  const tag = label('🎱 夜市彈珠台');
  tag.position.set(0, 2.85, 0);
  g.add(tag);
  return { group: g, bulbs };
}

// 推幣機：玻璃櫃裡有兩層台面和來回推的推板，正面朝 +z
export function buildCoinPusher() {
  const g = new THREE.Group();
  const purple = 0x5a2a8a;
  const base = box(1.25, 0.85, 1.15, purple, { emissive: purple, emissiveIntensity: 0.15 });
  base.position.y = 0.425;
  g.add(base);
  const deck = box(1.1, 0.06, 1.0, 0x1d8a6c, { roughness: 0.5 });
  deck.position.set(0, 0.88, 0);
  g.add(deck);
  // 推板
  const pusher = box(1.05, 0.12, 0.45, 0xc9d2de, { metalness: 0.8, roughness: 0.3 });
  pusher.position.set(0, 0.97, -0.3);
  g.add(pusher);
  // 桌上的硬幣
  const coinGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.015, 16);
  const silver = new THREE.MeshStandardMaterial({ color: 0xd9dde6, metalness: 0.9, roughness: 0.25 });
  const goldM = new THREE.MeshStandardMaterial({ color: 0xf3c84b, metalness: 0.9, roughness: 0.25, emissive: 0x3a2a08, emissiveIntensity: 0.4 });
  for (let i = 0; i < 34; i++) {
    const c = new THREE.Mesh(coinGeo, i % 7 === 0 ? goldM : silver);
    c.position.set(-0.48 + ((i * 37) % 97) / 100, 0.92 + (i % 3) * 0.012, 0.0 + ((i * 53) % 46) / 100);
    c.rotation.set((i % 5) * 0.05, 0, (i % 4) * 0.05);
    g.add(c);
  }
  // 玻璃罩和頂蓋
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.14, roughness: 0.05, depthWrite: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), glassMat);
  front.position.set(0, 1.3, 0.56);
  g.add(front);
  for (const x of [-0.6, 0.6]) {
    const side = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), glassMat);
    side.rotation.y = Math.PI / 2;
    side.position.set(x, 1.3, 0);
    g.add(side);
    const post = box(0.05, 0.85, 0.05, 0xffd36b, { metalness: 0.8, roughness: 0.3 });
    post.position.set(x, 1.3, 0.56);
    g.add(post);
  }
  const roof = box(1.3, 0.3, 1.2, purple, { emissive: 0xff5ea8, emissiveIntensity: 0.25 });
  roof.position.set(0, 1.85, 0);
  g.add(roof);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.26), new THREE.MeshBasicMaterial({
    map: canvasTexture(480, 104, (ctx, w, h) => {
      ctx.fillStyle = '#1a0a2a'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffd36b'; ctx.font = `900 64px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('推 錢 幣', w / 2, h / 2 + 3);
    }),
  }));
  sign.position.set(0, 1.85, 0.605);
  g.add(sign);
  // 出幣口燈條
  const strip = box(1.1, 0.04, 0.04, 0xffffff, { emissive: 0xff5ea8, emissiveIntensity: 1 });
  strip.position.set(0, 0.86, 0.52);
  g.add(strip);
  const back = box(1.25, 1.0, 0.06, purple);
  back.position.set(0, 1.35, -0.56);
  g.add(back);
  const tag = label('🪙 推錢幣');
  tag.position.set(0, 2.55, 0);
  g.add(tag);
  return { group: g, pusher, strip };
}

// 保齡球機：長長的球道，球瓶在 -z 那頭，玩家站在 +z 那頭
export function buildBowlingMachine() {
  const g = new THREE.Group();
  const LEN = 2.8;
  const base = box(1.0, 0.6, LEN, 0x1d2b5c);
  base.position.set(0, 0.3, 0);
  g.add(base);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.62, LEN - 0.2), new THREE.MeshStandardMaterial({
    roughness: 0.35,
    map: canvasTexture(128, 512, (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, '#d9a066'); gr.addColorStop(0.5, '#f0c38a'); gr.addColorStop(1, '#d9a066');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(120,70,20,0.3)';
      for (let x = 8; x < w; x += 8) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      ctx.fillStyle = 'rgba(140,40,20,0.7)';
      for (let i = 0; i < 5; i++) {
        const x = 20 + i * 22, y = 340 + Math.abs(i - 2) * 14;
        ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x - 6, y + 5); ctx.lineTo(x + 6, y + 5); ctx.fill();
      }
    }),
  }));
  lane.rotation.x = -Math.PI / 2;
  lane.position.set(0, 0.61, 0);
  g.add(lane);
  for (const x of [-0.45, 0.45]) {
    const rail = box(0.08, 0.35, LEN, 0x3a86ff, { emissive: 0x3a86ff, emissiveIntensity: 0.5 });
    rail.position.set(x, 0.78, 0);
    g.add(rail);
  }
  // 球瓶
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd62828 });
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= row; i++) {
      const pin = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.16, 12), pinMat);
      b.position.y = 0.08;
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), pinMat);
      hd.position.y = 0.18;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.02, 12), stripeMat);
      st.position.y = 0.14;
      pin.add(b, hd, st);
      pin.position.set((i - row / 2) * 0.1, 0.61, -LEN / 2 + 0.35 - (3 - row) * 0.09);
      pin.traverse((o) => { o.castShadow = true; });
      g.add(pin);
    }
  }
  // 球瓶後面的計分板
  const hood = box(1.0, 0.7, 0.3, 0x1d2b5c);
  hood.position.set(0, 1.25, -LEN / 2 + 0.15);
  g.add(hood);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshBasicMaterial({
    map: canvasTexture(360, 220, (ctx, w, h) => {
      ctx.fillStyle = '#0b1a3a'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ffd36b'; ctx.font = `900 72px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('保齡球', w / 2, 85);
      ctx.fillStyle = '#8fb8ff'; ctx.font = `800 42px ${SANS}`;
      ctx.fillText('STRIKE!', w / 2, 165);
    }),
  }));
  screen.position.set(0, 1.25, -LEN / 2 + 0.305);
  g.add(screen);
  // 玩家這頭的球
  const balls = [];
  for (let i = 0; i < 3; i++) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshStandardMaterial({ color: [0x1d3f8f, 0xd62828, 0x2a9d8f][i], roughness: 0.25, metalness: 0.2 }));
    ball.position.set(-0.15 + i * 0.15, 0.68, LEN / 2 - 0.2);
    ball.castShadow = true;
    g.add(ball);
    balls.push(ball);
  }
  const tag = label('🎳 保齡球機');
  tag.position.set(0, 2.2, 0.6);
  g.add(tag);
  return { group: g, balls, rails: [] };
}
