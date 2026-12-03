// 遊戲狀態與規則（不含畫面）。
import {
  ECONOMY, TIERS, ITEMS, ITEM_BY_ID, FREE_PULL_ROW_WEIGHTS,
  MINIGAMES, CLAW, DAILY_TASKS, DAILY_TASK_COUNT,
} from './config.js';

const SAVE_KEY = 'blindbox-save-v1';

export function weightedPick(weights, rand = Math.random) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [key, w] of entries) {
    if ((r -= w) < 0) return key;
  }
  return entries[entries.length - 1][0];
}

function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// 以日期當種子，同一天每次打開都是同一組任務
function seededRandom(seedStr) {
  let h = 2166136261;
  for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function freshState() {
  return {
    coins: 0,
    tickets: 0,
    freePulls: ECONOMY.freePulls,
    inventory: [], // { uid, itemId, cond }  cond = null 代表尚未鑑定
    vouchers: [], // 夾票機夾到的代幣兌換券 { uid, coins }
    discovered: {}, // itemId -> 累積獲得次數
    stats: { pulls: 0, coinsSpent: 0, best: {}, plays: {} },
    daily: null, // { date, tasks: [{ id, progress, claimed }] }
    nextUid: 1,
  };
}

export class Game {
  constructor() {
    this.listeners = [];
    this.state = this.load() ?? freshState();
    this.ensureDaily();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      const base = freshState();
      const stats = { ...base.stats, ...(saved.stats || {}) };
      stats.best = { ...(stats.best || {}) };
      stats.plays = { ...(stats.plays || {}) };
      // 舊版存檔只有飛鏢紀錄
      if (stats.dartsBest) stats.best.darts = Math.max(stats.best.darts || 0, stats.dartsBest);
      if (stats.dartsRounds) stats.plays.darts = Math.max(stats.plays.darts || 0, stats.dartsRounds);
      delete stats.dartsBest;
      delete stats.dartsRounds;
      return { ...base, ...saved, stats };
    } catch {
      return null;
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      /* 無痕模式等情況存不了檔，遊戲照常進行 */
    }
    this.listeners.forEach((fn) => fn(this.state));
  }

  onChange(fn) {
    this.listeners.push(fn);
    fn(this.state);
  }

  reset() {
    this.state = freshState();
    this.ensureDaily();
    this.save();
  }

  // ---------- 每日任務 ----------
  ensureDaily() {
    const date = todayKey();
    if (this.state.daily?.date === date) return false;
    const rand = seededRandom(date);
    const pool = [...DAILY_TASKS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    this.state.daily = {
      date,
      tasks: pool.slice(0, DAILY_TASK_COUNT).map((t) => ({ id: t.id, progress: 0, claimed: false })),
    };
    return true;
  }

  track(event, value = 1) {
    this.ensureDaily();
    for (const t of this.state.daily.tasks) {
      const def = DAILY_TASKS.find((d) => d.id === t.id);
      if (!def || def.event !== event) continue;
      t.progress = def.mode === 'max' ? Math.max(t.progress, value) : t.progress + value;
    }
  }

  dailyTasks() {
    if (this.ensureDaily()) this.save();
    return this.state.daily.tasks
      .map((t) => ({ ...t, def: DAILY_TASKS.find((d) => d.id === t.id) }))
      .filter((t) => t.def)
      .map((t) => ({ ...t, done: t.progress >= t.def.target }));
  }

  claimableCount() {
    return this.dailyTasks().filter((t) => t.done && !t.claimed).length;
  }

  claimTask(id) {
    const t = this.state.daily.tasks.find((x) => x.id === id);
    const def = DAILY_TASKS.find((d) => d.id === id);
    if (!t || !def || t.claimed || t.progress < def.target) return 0;
    t.claimed = true;
    this.state.tickets += def.reward;
    this.save();
    return def.reward;
  }

  // ---------- 盲盒 ----------
  tier(id) {
    return TIERS.find((t) => t.id === id);
  }

  canPull(mode) {
    if (mode === 'free') return this.state.freePulls > 0;
    return this.state.coins >= this.tier(mode).cost;
  }

  // mode: 'free' 或 tier id。回傳 { tier, row, col, item, instance, isNew }
  pull(mode) {
    if (!this.canPull(mode)) return null;
    const s = this.state;
    let tier;
    if (mode === 'free') {
      tier = this.tier(weightedPick(FREE_PULL_ROW_WEIGHTS));
      s.freePulls -= 1;
    } else {
      tier = this.tier(mode);
      s.coins -= tier.cost;
      s.stats.coinsSpent += tier.cost;
    }
    const col = Math.floor(Math.random() * 3);
    const rarity = weightedPick(tier.pool);
    const candidates = ITEMS.filter((it) => it.rarity === rarity);
    const item = candidates[Math.floor(Math.random() * candidates.length)];
    const isNew = !s.discovered[item.id];
    const instance = { uid: s.nextUid++, itemId: item.id, cond: null };
    s.inventory.push(instance);
    s.discovered[item.id] = (s.discovered[item.id] || 0) + 1;
    s.stats.pulls += 1;
    this.track('pull');
    this.save();
    return { tier, row: tier.row, col, item, instance, isNew };
  }

  // ---------- 服務台 ----------
  exchange(coins) {
    const cost = coins * ECONOMY.ticketsPerCoin;
    if (coins <= 0 || this.state.tickets < cost) return false;
    this.state.tickets -= cost;
    this.state.coins += coins;
    this.save();
    return true;
  }

  findInstance(uid) {
    return this.state.inventory.find((i) => i.uid === uid);
  }

  valueOf(instance) {
    if (instance.cond == null) return null;
    return Math.round(ITEM_BY_ID[instance.itemId].value * instance.cond);
  }

  appraise(uid) {
    const inst = this.findInstance(uid);
    if (!inst || inst.cond != null) return null;
    // 品相 0.80 ~ 1.20，以 0.05 為一級
    inst.cond = Math.round((0.8 + Math.random() * 0.4) * 20) / 20;
    this.save();
    return this.valueOf(inst);
  }

  sell(uid) {
    const inst = this.findInstance(uid);
    if (!inst || inst.cond == null) return null;
    const value = this.valueOf(inst);
    this.state.tickets += value;
    this.state.inventory = this.state.inventory.filter((i) => i.uid !== uid);
    this.track('sell');
    this.track('earn', value);
    this.save();
    return value;
  }

  redeemVouchers() {
    const total = this.state.vouchers.reduce((s, v) => s + v.coins, 0);
    if (!total) return 0;
    this.state.coins += total;
    this.state.vouchers = [];
    this.save();
    return total;
  }

  // ---------- 小遊戲 ----------
  finishMini(id, score) {
    const s = this.state;
    const tickets = Math.floor(Math.max(0, score) / MINIGAMES[id].pointsPerTicket);
    s.tickets += tickets;
    s.stats.plays[id] = (s.stats.plays[id] || 0) + 1;
    const isBest = score > (s.stats.best[id] || 0);
    if (isBest) s.stats.best[id] = score;
    this.track(`play:${id}`);
    this.track(`best:${id}`, score);
    this.track('earn', tickets);
    this.save();
    return { tickets, isBest };
  }

  // 遊戲中途扣票券（夜市彈珠台選倍率時用）
  spendTickets(n) {
    if (this.state.tickets < n) return false;
    this.state.tickets -= n;
    this.save();
    return true;
  }

  // 要花票券才能玩的小遊戲（例如推錢幣）
  startPaidMini(id) {
    const cost = MINIGAMES[id].cost || 0;
    if (this.state.tickets < cost) return false;
    this.state.tickets -= cost;
    this.save();
    return true;
  }

  startClaw() {
    if (this.state.tickets < CLAW.costTickets) return false;
    this.state.tickets -= CLAW.costTickets;
    this.state.stats.plays.claw = (this.state.stats.plays.claw || 0) + 1;
    this.track('play:claw');
    this.save();
    return true;
  }

  winVoucher(coins) {
    this.state.vouchers.push({ uid: this.state.nextUid++, coins });
    this.save();
  }
}
