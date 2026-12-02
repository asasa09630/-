// 遊戲狀態與規則（不含畫面）。
import { ECONOMY, TIERS, ITEMS, ITEM_BY_ID, FREE_PULL_ROW_WEIGHTS } from './config.js';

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

function freshState() {
  return {
    coins: 0,
    tickets: 0,
    freePulls: ECONOMY.freePulls,
    inventory: [], // { uid, itemId, cond }  cond = null 代表尚未鑑定
    discovered: {}, // itemId -> 累積獲得次數
    stats: { pulls: 0, coinsSpent: 0, dartsRounds: 0, dartsBest: 0 },
    nextUid: 1,
  };
}

export class Game {
  constructor() {
    this.listeners = [];
    this.state = this.load() ?? freshState();
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      const base = freshState();
      return { ...base, ...saved, stats: { ...base.stats, ...(saved.stats || {}) } };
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
    this.save();
  }

  tier(id) {
    return TIERS.find((t) => t.id === id);
  }

  canPull(mode) {
    if (mode === 'free') return this.state.freePulls > 0;
    return this.state.coins >= this.tier(mode).cost;
  }

  // mode: 'free' 或 tier id。回傳 { tier, row, col, item, instance }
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
    this.save();
    return { tier, row: tier.row, col, item, instance, isNew };
  }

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
    this.save();
    return value;
  }

  finishDarts(score) {
    const tickets = Math.floor(score / ECONOMY.dartsPointsPerTicket);
    const s = this.state;
    s.tickets += tickets;
    s.stats.dartsRounds += 1;
    const isBest = score > s.stats.dartsBest;
    if (isBest) s.stats.dartsBest = score;
    this.save();
    return { tickets, isBest };
  }
}
