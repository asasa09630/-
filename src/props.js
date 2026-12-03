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
    if (r === 0) {
      const g = ctx.createLinearGradient(52, y, 92, y + CELL_H);
      g.addColorStop(0, '#8a6a2a'); g.addColorStop(0.45, '#f6dc8d'); g.addColorStop(0.55, '#fff6cf'); g.addColorStop(1, '#c9a24a');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = '#0f0d09';
    }
    ctx.beginPath(); ctx.roundRect(52, y, 38, CELL_H, 8); ctx.fill();
    goldStroke(ctx, 52, y, 38, CELL_H, 8, 2);
    ctx.font = `800 22px ${SANS}`;
    ctx.fillStyle = r === 0 ? '#2a1d06' : '#f6dc8d';
    [...t.name].forEach((ch, i) => ctx.fillText(ch, 71, y + 36 + i * 32));
    // 盒子凹槽（3D 盒子放在上面）
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = '#000';
      ctx.fillRect(CELL_X(c) - 4, y - 4, CELL_W + 8, CELL_H + 8);
    }
    if (r < 2) {
      const g = ctx.createLinearGradient(100, 0, 550, 0);
      g.addColorStop(0, '#8a6a2a'); g.addColorStop(0.5, '#fff3c4'); g.addColorStop(1, '#8a6a2a');
      ctx.fillStyle = g;
      ctx.fillRect(100, y + CELL_H + 6, 450, 3);
    }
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
}

function questionTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#2c2821'); g.addColorStop(0.55, '#0a0908'); g.addColorStop(1, '#1f1b15');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(201,162,74,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.font = `900 150px ${SERIF}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = goldGradient(ctx, 60, 200);
    ctx.fillText('?', w / 2, h / 2 + 8);
  });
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

export function buildMysteryMachine() {
  const g = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x0d0b08, roughness: 0.25, metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(M_W, M_H, M_D), black);
  body.position.y = M_BASE + M_H / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(M_W + 0.16, M_BASE, M_D + 0.16), GOLD);
  plinth.position.y = M_BASE / 2;
  plinth.castShadow = true;
  g.add(plinth);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(M_W + 0.16, 0.12, M_D + 0.16), GOLD);
  crown.position.y = M_BASE + M_H + 0.06;
  g.add(crown);
  // 正面四邊金框
  const zF = M_D / 2 + 0.03;
  for (const [w, h, x, y] of [
    [M_W + 0.1, 0.07, 0, M_BASE + M_H], [M_W + 0.1, 0.07, 0, M_BASE],
    [0.07, M_H, -M_W / 2, M_BASE + M_H / 2], [0.07, M_H, M_W / 2, M_BASE + M_H / 2],
  ]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), GOLD);
    bar.position.set(x, y, zF);
    g.add(bar);
  }
  // 面板
  const faceTex = canvasTexture(FACE_W, FACE_H, drawMachineFace);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(M_W, M_H),
    new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.45, metalness: 0.15, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: 0.18 }),
  );
  face.position.set(0, M_BASE + M_H / 2, M_D / 2 + 0.005);
  g.add(face);

  // 九個立體盲盒
  const qTex = questionTexture();
  const cells = [];
  const cw = (CELL_W / FACE_W) * M_W, ch = (CELL_H / FACE_H) * M_H;
  for (let r = 0; r < 3; r++) {
    cells[r] = [];
    for (let c = 0; c < 3; c++) {
      const front = new THREE.MeshStandardMaterial({
        map: qTex, emissive: 0xf6dc8d, emissiveMap: qTex, emissiveIntensity: 0.12, roughness: 0.3, metalness: 0.3,
      });
      const side = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 0.85, roughness: 0.35, emissive: 0xf6dc8d, emissiveIntensity: 0.0 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(cw * 0.94, ch * 0.94, 0.28), [side, side, side, side, front, side]);
      const p = faceToLocal(CELL_X(c) + CELL_W / 2, ROW_Y(r) + CELL_H / 2);
      mesh.position.set(p.x, p.y, M_D / 2 + 0.14);
      mesh.castShadow = true;
      mesh.userData.mats = [front, side];
      mesh.userData.baseZ = mesh.position.z;
      g.add(mesh);
      cells[r][c] = mesh;
    }
  }

  // 高、中、低 按鈕
  TIERS.forEach((t, i) => {
    const capTex = buttonTexture(t.short, i === 0);
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.19, 0.1, 32),
      [GOLD, new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.3, metalness: 0.4 }), GOLD],
    );
    btn.rotation.x = Math.PI / 2;
    const p = faceToLocal(200 + i * 100, 922);
    btn.position.set(p.x, p.y, M_D / 2 + 0.05);
    btn.castShadow = true;
    g.add(btn);
  });

  const tag = label('🎁 神秘盲盒', { color: '#f6dc8d', bg: 'rgba(13,11,8,0.85)' });
  tag.position.set(0, M_BASE + M_H + 0.7, 0);
  g.add(tag);
  const glow = new THREE.PointLight(0xffd88a, 5, 6);
  glow.position.set(0, 3, 2);
  g.add(glow);
  return { group: g, cells, size: { w: M_W, d: M_D } };
}

// 盲盒機格子亮燈：highlighted = 被跑馬燈選中的格子
export function updateMachineCells(cells, highlighted, t, dt) {
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const cell = cells[r][c];
    const [front, side] = cell.userData.mats;
    const on = cell === highlighted;
    const want = highlighted ? (on ? 1.6 : 0.03) : 0.12 + 0.18 * Math.max(0, Math.sin(t * 2 - (r * 3 + c) * 0.6));
    const k = Math.min(1, dt * 20);
    front.emissiveIntensity += (want - front.emissiveIntensity) * k;
    side.emissiveIntensity += ((on ? 0.8 : 0) - side.emissiveIntensity) * k;
    const z = cell.userData.baseZ + (on ? 0.12 : 0);
    cell.position.z += (z - cell.position.z) * k;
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
  const tag = label('🎰 目押老虎機');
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
  // 機台裡的兌換券
  for (let i = 0; i < 14; i++) {
    const v = CLAW.vouchers[i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0];
    const t = box(0.26, 0.04, 0.16, new THREE.Color(v.color).getHex(), { emissive: new THREE.Color(v.color), emissiveIntensity: 0.2 });
    t.position.set(-0.45 + Math.random() * 1.05, 1.19 + (i > 8 ? 0.05 : 0), -0.5 + Math.random() * 1.0);
    t.rotation.y = Math.random() * Math.PI;
    t.castShadow = false;
    g.add(t);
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
  const tag = label('🧸 夾娃娃機');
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
