// 3D 遊樂間：點地板移動，點機台自動走過去互動。
import * as THREE from 'three';
import { Game } from './game.js';
import { UI } from './ui.js';
import { drawBoard } from './minigames/darts.js';
import {
  canvasTexture, label, box, buildMysteryMachine, updateMysteryMachine, takeBox, restockBox,
  buildSlotMachine, buildClawMachine, buildMoleMachine, updateMoles, buildHoopsMachine,
  buildDumplingTable, buildPachinkoMachine, buildCoinPusher, buildBowlingMachine,
} from './props.js';

const ROOM = { minX: -8, maxX: 8, minZ: -6, maxZ: 6 };
const PLAYER_R = 0.35;
const SPEED = 4.2;

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1433);
scene.fog = new THREE.Fog(0x1a1433, 22, 42);

const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
const CAM_OFFSET = new THREE.Vector3(0, 10, 9.5);
let lookAhead = 1;

// ---------- 燈光 ----------
scene.add(new THREE.HemisphereLight(0xbfb6ff, 0x2a2040, 0.9));
const sun = new THREE.DirectionalLight(0xffffff, 1.4);
sun.position.set(4, 12, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 30 });
scene.add(sun);

// ---------- 房間 ----------
const floorTex = canvasTexture(512, 512, (ctx, w) => {
  const n = 8;
  const s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    ctx.fillStyle = (i + j) % 2 ? '#3b2f63' : '#46397a';
    ctx.fillRect(i * s, j * s, s, s);
  }
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
floorTex.repeat.set(2, 1.5);
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM.maxX - ROOM.minX, ROOM.maxZ - ROOM.minZ),
  new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }),
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b2050, roughness: 0.9 });
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(16, 5), wallMat);
backWall.position.set(0, 2.5, ROOM.minZ);
backWall.receiveShadow = true;
scene.add(backWall);
const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), wallMat);
leftWall.rotation.y = Math.PI / 2;
leftWall.position.set(ROOM.minX, 2.5, 0);
scene.add(leftWall);
const rightWall = leftWall.clone();
rightWall.rotation.y = -Math.PI / 2;
rightWall.position.x = ROOM.maxX;
scene.add(rightWall);

// 霓虹招牌
// 牆上招牌用平面（Sprite 會轉向鏡頭而插進牆裡）
const neon = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({
  map: label('✦ 盲盒樂園 ✦', { color: '#ff7ad9', bg: 'rgba(0,0,0,0)' }).material.map, transparent: true,
}));
neon.position.set(0, 4.1, ROOM.minZ + 0.05);
scene.add(neon);
const neonLight = new THREE.PointLight(0xff4fd8, 6, 9);
neonLight.position.set(0, 3.8, -5);
scene.add(neonLight);

// 霓虹地板邊條
for (const [x, z, w, d] of [[0, ROOM.minZ + 0.05, 16, 0.08], [ROOM.minX + 0.05, 0, 0.08, 12], [ROOM.maxX - 0.05, 0, 0.08, 12]]) {
  const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
  strip.position.set(x, 0.03, z);
  scene.add(strip);
}

// ---------- 互動物件 ----------
const interactables = []; // { name, prompt, approach: Vector3, face: Vector3, open, root }
const obstacles = []; // { minX, maxX, minZ, maxZ }

function addInteractable(def) {
  def.root.traverse((o) => (o.userData.interact = def));
  interactables.push(def);
}

// 神秘盲盒機
const mystery = buildMysteryMachine();
const machine = mystery.group;
machine.position.set(-4.3, 0, -5.2);
scene.add(machine);
obstacles.push({ minX: -5.7, maxX: -2.9, minZ: -5.9, maxZ: -4.55 });

// 飛鏢靶
const darts = new THREE.Group();
darts.position.set(4.5, 0, ROOM.minZ);
const boardTex = canvasTexture(340, 340, (ctx) => drawBoard(ctx));
const board = new THREE.Mesh(
  new THREE.CircleGeometry(0.95, 48),
  new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.7 }),
);
board.position.set(0, 2.2, 0.1);
darts.add(board);
const boardBack = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.12, 48), new THREE.MeshStandardMaterial({ color: 0x3a2412 }));
boardBack.rotation.x = Math.PI / 2;
boardBack.position.set(0, 2.2, 0.03);
darts.add(boardBack);
const dartsLabel = label('🎯 飛鏢挑戰');
dartsLabel.position.set(0, 3.6, 0.9);
darts.add(dartsLabel);
const throwLine = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.03, 0.1), new THREE.MeshBasicMaterial({ color: 0xffd400 }));
throwLine.position.set(0, 0.02, 3.4);
darts.add(throwLine);
// 讓點擊範圍大一點
const dartsHit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
dartsHit.position.set(0, 2.2, 0.2);
darts.add(dartsHit);
scene.add(darts);
const dartsLight = new THREE.SpotLight(0xfff2cc, 18, 8, 0.5, 0.5);
dartsLight.position.set(4.5, 4.6, -3.5);
dartsLight.target = board;
scene.add(dartsLight);

// 服務台
const desk = new THREE.Group();
desk.position.set(-6.6, 0, 2.4);
const counter = box(1.1, 1.1, 3.2, 0xd9a441, { roughness: 0.5 });
counter.position.y = 0.55;
desk.add(counter);
const counterTop = box(1.3, 0.1, 3.4, 0xf3e3bd);
counterTop.position.y = 1.15;
desk.add(counterTop);
const bell = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8, roughness: 0.2 }));
bell.position.set(0.2, 1.2, 0.4);
desk.add(bell);
// 店員
const npc = new THREE.Group();
const npcBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.7, 6, 12), new THREE.MeshStandardMaterial({ color: 0xff8a3d }));
npcBody.position.y = 0.9;
npcBody.castShadow = true;
const npcHead = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffe0bd }));
npcHead.position.y = 1.75;
npcHead.castShadow = true;
const npcHat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0xff4f6d }));
npcHat.position.y = 2.02;
npc.add(npcBody, npcHead, npcHat);
npc.position.set(-0.85, 0, 0);
desk.add(npc);
const deskLabel = label('🛎️ 服務台');
deskLabel.position.set(0, 2.8, 0);
desk.add(deskLabel);
scene.add(desk);
obstacles.push({ minX: -7.3, maxX: -5.95, minZ: 0.7, maxZ: 4.1 });

// 老虎機（後牆中間）
const slotMachine = buildSlotMachine();
slotMachine.position.set(0.3, 0, -5.35);
scene.add(slotMachine);
obstacles.push({ minX: -0.5, maxX: 1.25, minZ: -6, maxZ: -4.75 });

// 右牆三台：正面朝 -x
function placeOnRightWall(group, z, depth) {
  group.rotation.y = -Math.PI / 2;
  group.position.set(ROOM.maxX - depth / 2 - 0.1, 0, z);
  scene.add(group);
}
const clawM = buildClawMachine();
placeOnRightWall(clawM.group, -2.5, 1.4);
obstacles.push({ minX: 6.4, maxX: 8, minZ: -3.35, maxZ: -1.65 });
const moleM = buildMoleMachine();
placeOnRightWall(moleM.group, 0.9, 1.5);
obstacles.push({ minX: 6.3, maxX: 8, minZ: 0.0, maxZ: 1.8 });
const hoopsM = buildHoopsMachine();
placeOnRightWall(hoopsM.group, 4.0, 2.1);
obstacles.push({ minX: 5.75, maxX: 8, minZ: 3.25, maxZ: 4.75 });

// 第二批：彈珠台、推錢幣在後牆空位，大胃王桌靠左牆，保齡球道在左前方
const pachinkoM = buildPachinkoMachine();
pachinkoM.group.position.set(-1.7, 0, -5.55);
scene.add(pachinkoM.group);
obstacles.push({ minX: -2.2, maxX: -1.2, minZ: -6, maxZ: -5.15 });
const pusherM = buildCoinPusher();
pusherM.group.position.set(2.45, 0, -5.3);
scene.add(pusherM.group);
obstacles.push({ minX: 1.8, maxX: 3.1, minZ: -6, maxZ: -4.7 });
const dumplingM = buildDumplingTable();
dumplingM.group.rotation.y = Math.PI / 2; // 正面朝 +x
dumplingM.group.position.set(-7.3, 0, -2.2);
scene.add(dumplingM.group);
obstacles.push({ minX: -8, maxX: -6.75, minZ: -3.1, maxZ: -1.3 });
const bowlingM = buildBowlingMachine();
bowlingM.group.rotation.y = Math.PI / 2; // 球道沿著 x，玩家站在右端
bowlingM.group.position.set(-6.45, 0, 5.35);
scene.add(bowlingM.group);
obstacles.push({ minX: -7.9, maxX: -5.0, minZ: 4.8, maxZ: 5.9 });

// ---------- 玩家 ----------
const player = new THREE.Group();
const pBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.6, 6, 12), new THREE.MeshStandardMaterial({ color: 0x2ec4b6 }));
pBody.position.y = 0.75;
pBody.castShadow = true;
const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), new THREE.MeshStandardMaterial({ color: 0xffe0bd }));
pHead.position.y = 1.5;
pHead.castShadow = true;
const pCap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a86ff }));
pCap.position.y = 1.58;
const pVisor = box(0.3, 0.04, 0.25, 0x3a86ff);
pVisor.position.set(0, 1.6, 0.3);
const eyeMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeMat);
eyeL.position.set(-0.1, 1.5, 0.25);
const eyeR = eyeL.clone();
eyeR.position.x = 0.1;
player.add(pBody, pHead, pCap, pVisor, eyeL, eyeR);
player.position.set(0, 0, 2.5);
scene.add(player);

const marker = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.35, 32), new THREE.MeshBasicMaterial({ color: 0x00ffd0, transparent: true, opacity: 0.8 }));
marker.rotation.x = -Math.PI / 2;
marker.position.y = 0.02;
marker.visible = false;
scene.add(marker);

// ---------- 遊戲 / UI ----------
const game = new Game();
let modalOpen = false;
let highlighted = null;
let machineView = false;
const ui = new UI(game, {
  onHighlight(row, col) {
    highlighted = row == null ? null : mystery.cells[row][col];
  },
  onModal(open) {
    modalOpen = open;
  },
  enterMachineView() {
    machineView = true;
    // 近看時把其他機台頭上的名牌收起來，不擋畫面
    scene.traverse((o) => { if (o.isSprite) o.visible = false; });
    target = null;
    pendingAction = null;
    marker.visible = false;
  },
  exitMachineView() {
    machineView = false;
    scene.traverse((o) => { if (o.isSprite) o.visible = true; });
    mystery.picked = null;
  },
  setPicked(tier) {
    mystery.picked = tier;
  },
  takeBox: (row, col, tier) => takeBox(mystery, row, col, tier),
  restockBox: (row, col) => restockBox(mystery, row, col),
});

const R = new THREE.Vector3(1, 0, 0); // 面向右牆
const BACK = new THREE.Vector3(0, 0, -1);
[
  { name: 'machine', prompt: '🎁 神秘盲盒', root: machine, approach: [-4.3, -3.75], face: BACK, open: () => ui.openGacha() },
  { name: 'slots', prompt: '🎰 老虎機', root: slotMachine, approach: [0.3, -4.1], face: BACK, open: () => ui.openMini('slots') },
  { name: 'darts', prompt: '🎯 玩飛鏢', root: darts, approach: [4.5, -2.3], face: BACK, open: () => ui.openMini('darts') },
  { name: 'claw', prompt: '🎟️ 夾票機', root: clawM.group, approach: [5.8, -2.5], face: R, open: () => ui.openClaw() },
  { name: 'mole', prompt: '🔨 打地鼠', root: moleM.group, approach: [5.7, 0.9], face: R, open: () => ui.openMini('mole') },
  { name: 'hoops', prompt: '🏀 籃球機', root: hoopsM.group, approach: [5.15, 4.0], face: R, open: () => ui.openMini('hoops') },
  { name: 'pachinko', prompt: '🎱 夜市彈珠台', root: pachinkoM.group, approach: [-1.7, -4.45], face: BACK, open: () => ui.openMini('pachinko') },
  { name: 'pusher', prompt: '🪙 推錢幣', root: pusherM.group, approach: [2.45, -4.0], face: BACK, open: () => ui.openMini('pusher') },
  { name: 'dumpling', prompt: '🥟 大胃王比賽', root: dumplingM.group, approach: [-6.0, -2.2], face: new THREE.Vector3(-1, 0, 0), open: () => ui.openMini('dumpling') },
  { name: 'bowling', prompt: '🎳 保齡球機', root: bowlingM.group, approach: [-4.5, 5.3], face: new THREE.Vector3(-1, 0, 0), open: () => ui.openMini('bowling') },
  { name: 'desk', prompt: '🛎️ 找服務台', root: desk, approach: [-5.3, 2.4], face: new THREE.Vector3(-1, 0, 0), open: () => ui.openDesk() },
].forEach((d) => addInteractable({ ...d, approach: new THREE.Vector3(d.approach[0], 0, d.approach[1]) }));

// ---------- 移動 ----------
let target = null;
let pendingAction = null;

function clampToRoom(v) {
  v.x = THREE.MathUtils.clamp(v.x, ROOM.minX + PLAYER_R + 0.2, ROOM.maxX - PLAYER_R - 0.2);
  v.z = THREE.MathUtils.clamp(v.z, ROOM.minZ + PLAYER_R + 0.2, ROOM.maxZ - PLAYER_R - 0.2);
  return v;
}

function pushOutOfObstacles(p) {
  for (const o of obstacles) {
    const minX = o.minX - PLAYER_R, maxX = o.maxX + PLAYER_R, minZ = o.minZ - PLAYER_R, maxZ = o.maxZ + PLAYER_R;
    if (p.x > minX && p.x < maxX && p.z > minZ && p.z < maxZ) {
      const dl = p.x - minX, dr = maxX - p.x, dt = p.z - minZ, db = maxZ - p.z;
      const m = Math.min(dl, dr, dt, db);
      if (m === dl) p.x = minX;
      else if (m === dr) p.x = maxX;
      else if (m === dt) p.z = minZ;
      else p.z = maxZ;
    }
  }
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downAt = null;

canvas.addEventListener('pointerdown', (e) => {
  downAt = { x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointerup', (e) => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
  downAt = null;
  if (moved > 10) return;
  const rect = canvas.getBoundingClientRect();
  pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  // 站在盲盒機前：可以直接按機台上的高中低按鈕和投幣口
  if (machineView) {
    const hit = raycaster.intersectObjects(mystery.clickables, false)[0];
    if (hit?.object.userData.tier) ui.machinePick(hit.object.userData.tier);
    else if (hit?.object.userData.slot) ui.machineInsert();
    return;
  }
  if (modalOpen) return;
  const hits = raycaster.intersectObjects([...interactables.map((i) => i.root), floor], true);
  for (const h of hits) {
    const def = h.object.userData.interact;
    if (def) {
      walkTo(def.approach.clone(), def);
      return;
    }
    if (h.object === floor) {
      walkTo(clampToRoom(h.point.clone()), null);
      return;
    }
  }
});

function walkTo(point, def) {
  point.y = 0;
  pushOutOfObstacles(point);
  target = point;
  pendingAction = def;
  marker.position.set(point.x, 0.02, point.z);
  marker.visible = true;
}

function nearest() {
  let best = null;
  let bestD = 1.8;
  for (const def of interactables) {
    const d = Math.hypot(player.position.x - def.approach.x, player.position.z - def.approach.z);
    if (d < bestD) { best = def; bestD = d; }
  }
  return best;
}

const promptBtn = document.getElementById('prompt');
let promptFor = null;
promptBtn.addEventListener('click', () => promptFor && !modalOpen && promptFor.open());
window.addEventListener('keydown', (e) => {
  if ((e.key === 'e' || e.key === 'E') && promptFor && !modalOpen) promptFor.open();
});

// ---------- 主迴圈 ----------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 直立手機畫面拉遠一點，才看得到整間房
  const portrait = h > w;
  camera.fov = portrait ? 62 : 48;
  lookAhead = portrait ? 4.5 : 1;
  CAM_OFFSET.set(0, portrait ? 17 : 10, portrait ? 14 : 9.5);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
const lookWant = new THREE.Vector3();
const lookNow = new THREE.Vector3(0, 1, 0);

// 站在盲盒機正前方：機台要塞滿畫面上方約七成，下方留給操作按鈕
function machineCamera(pos, look) {
  const v = mystery.view;
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const regionH = v.top - v.bottom;
  const dist = Math.max(regionH / (0.66 * 2 * tanV), v.width / (0.96 * 2 * tanV * camera.aspect));
  const screenH = 2 * dist * tanV;
  const lookY = v.top + 0.03 * screenH - screenH / 2;
  const front = machine.localToWorld(new THREE.Vector3(0, lookY, v.front));
  pos.set(front.x, lookY, front.z + dist);
  look.copy(front);
}
let walkPhase = 0;
let sinceRender = 1;
camera.position.copy(player.position).add(CAM_OFFSET);
lookNow.set(player.position.x, 1, player.position.z - lookAhead);

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // 玩家移動
  let moving = false;
  if (target) {
    const dx = target.x - player.position.x;
    const dz = target.z - player.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.06) {
      target = null;
      marker.visible = false;
      if (pendingAction) {
        const def = pendingAction;
        pendingAction = null;
        player.rotation.y = Math.atan2(def.face.x, def.face.z);
        def.open();
      }
    } else {
      const step = Math.min(SPEED * dt, dist);
      player.position.x += (dx / dist) * step;
      player.position.z += (dz / dist) * step;
      pushOutOfObstacles(player.position);
      clampToRoom(player.position);
      const want = Math.atan2(dx, dz);
      let diff = want - player.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      player.rotation.y += diff * Math.min(1, dt * 12);
      moving = true;
      // 被障礙物卡住就放棄這次移動
      if (step > 0 && Math.hypot(target.x - player.position.x, target.z - player.position.z) > dist - step * 0.2 && dist > 0.3) {
        if ((player.userData.stuck = (player.userData.stuck || 0) + dt) > 0.4) {
          target = null;
          pendingAction = null;
          marker.visible = false;
        }
      } else {
        player.userData.stuck = 0;
      }
    }
  }
  walkPhase += moving ? dt * 12 : 0;
  pBody.position.y = 0.75 + (moving ? Math.abs(Math.sin(walkPhase)) * 0.08 : Math.sin(t * 2) * 0.015);
  marker.rotation.z += dt * 2;

  // 機台燈光：跑馬燈時亮被選中的格子，平常緩慢呼吸
  updateMysteryMachine(mystery, highlighted, t, dt);
  updateMoles(moleM.moles, t);
  pachinkoM.bulbs.forEach((b, i) => { b.material.emissiveIntensity = (Math.floor(t * 5) + i) % 3 === 0 ? 1.6 : 0.2; });
  pusherM.pusher.position.z = -0.3 + Math.sin(t * 2.4) * 0.07;
  pusherM.strip.material.emissive.setHSL((t * 0.3) % 1, 0.9, 0.55);
  clawM.claw.position.x = Math.sin(t * 0.7) * 0.45;
  clawM.claw.position.z = Math.cos(t * 0.5) * 0.3;
  neonLight.intensity = 5 + Math.sin(t * 3) * 1.2;
  npc.rotation.y = Math.atan2(player.position.x - (desk.position.x + npc.position.x), player.position.z - desk.position.z);

  // 提示按鈕
  const near = !modalOpen && !machineView && !target ? nearest() : null;
  if (near !== promptFor) {
    promptFor = near;
    promptBtn.hidden = !near;
    if (near) promptBtn.textContent = `${near.prompt}（E）`;
  }

  // 鏡頭跟隨
  if (machineView) {
    machineCamera(camTarget, lookWant);
  } else {
    camTarget.copy(player.position).add(CAM_OFFSET);
    lookWant.set(player.position.x, 1, player.position.z - lookAhead);
  }
  const ease = Math.min(1, dt * (machineView ? 3.2 : 4));
  camera.position.lerp(camTarget, ease);
  lookNow.lerp(lookWant, ease);
  camera.lookAt(lookNow);
  player.visible = !machineView;

  // 視窗或小遊戲蓋住畫面時降到每秒約 8 張，省電也讓小遊戲更順
  sinceRender += dt;
  if (!modalOpen || machineView || highlighted || sinceRender > 0.12) {
    renderer.render(scene, camera);
    sinceRender = 0;
  }
  requestAnimationFrame(tick);
}
tick();

// 第一次進來的歡迎訊息
if (game.state.stats.pulls === 0 && game.state.freePulls > 0) {
  setTimeout(() => ui.toast('歡迎！你有 3 次免費抽，走到左邊的盲盒機試試看'), 600);
}
window.__game = { game, ui };
