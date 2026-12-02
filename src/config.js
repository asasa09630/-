// 遊戲數值與機率設定。
// 所有抽獎機率都集中在這個檔案，遊戲內「機率公開」畫面也是直接讀這裡，
// 之後若開放儲值，這份表就是要對外公告的內容，請勿在別處暗改機率。

export const ECONOMY = {
  ticketsPerCoin: 5, // 幾張票券換 1 枚代幣
  freePulls: 3, // 新玩家免費抽次數
  dartsPointsPerTicket: 10, // 飛鏢每幾分換 1 張票券
  dartsPerRound: 3,
};

export const RARITY = {
  junk: { name: '垃圾', color: '#9a9a9a' },
  N: { name: '普通', color: '#6fb3ff' },
  R: { name: '稀有', color: '#4fd18b' },
  SR: { name: '珍藏', color: '#c77dff' },
  SSR: { name: '極品', color: '#ffc53d' },
};
export const RARITY_ORDER = ['SSR', 'SR', 'R', 'N', 'junk'];

// 九宮格三排：row 0 在最上面。pool 為各稀有度權重（加總 100 = 百分比）。
export const TIERS = [
  { id: 'top', name: '金賞', desc: '最高級，不會開到垃圾', row: 0, cost: 8, color: '#ffc53d', pool: { R: 40, SR: 45, SSR: 15 } },
  { id: 'mid', name: '銀賞', desc: '普通價位', row: 1, cost: 3, color: '#c9d3e6', pool: { N: 45, R: 40, SR: 13, SSR: 2 } },
  { id: 'low', name: '銅賞', desc: '最便宜，可能開到垃圾，也有小機率開到珍藏', row: 2, cost: 1, color: '#d08a4a', pool: { junk: 35, N: 50, R: 13, SR: 2 } },
];

// 免費抽：九格一起跑，先決定停在哪一排，再用該排的獎池開獎。
export const FREE_PULL_ROW_WEIGHTS = { top: 1, mid: 19, low: 80 };

// value = 鑑定基準價（票券）。鑑定時會乘上 0.8 ~ 1.2 的品相係數。
// 每一排的「平均賣出價」都刻意低於抽一次的成本，避免玩家無限滾錢。
export const ITEMS = [
  { id: 'banana', name: '香蕉皮', icon: '🍌', rarity: 'junk', value: 0 },
  { id: 'sock', name: '破襪子', icon: '🧦', rarity: 'junk', value: 1 },
  { id: 'can', name: '空罐頭', icon: '🥫', rarity: 'junk', value: 1 },
  { id: 'paper', name: '舊報紙', icon: '📰', rarity: 'junk', value: 0 },
  { id: 'rock', name: '小石頭', icon: '🪨', rarity: 'junk', value: 1 },

  { id: 'duck', name: '橡皮小鴨', icon: '🦆', rarity: 'N', value: 3 },
  { id: 'keyring', name: '鑰匙圈', icon: '🔑', rarity: 'N', value: 2 },
  { id: 'lolly', name: '棒棒糖', icon: '🍭', rarity: 'N', value: 2 },
  { id: 'plant', name: '小盆栽', icon: '🪴', rarity: 'N', value: 3 },
  { id: 'dice', name: '骰子組', icon: '🎲', rarity: 'N', value: 2 },
  { id: 'umbrella', name: '雨傘', icon: '☂️', rarity: 'N', value: 3 },
  { id: 'mug', name: '馬克杯', icon: '☕', rarity: 'N', value: 3 },

  { id: 'shaver', name: '電動刮鬍刀', icon: '🪒', rarity: 'R', value: 7 },
  { id: 'headphones', name: '藍牙耳機', icon: '🎧', rarity: 'R', value: 8 },
  { id: 'robot', name: '機器人模型', icon: '🤖', rarity: 'R', value: 7 },
  { id: 'watch', name: '運動手錶', icon: '⌚', rarity: 'R', value: 6 },
  { id: 'camera', name: '拍立得相機', icon: '📷', rarity: 'R', value: 8 },
  { id: 'skate', name: '滑板', icon: '🛹', rarity: 'R', value: 6 },
  { id: 'lamp', name: '造型檯燈', icon: '💡', rarity: 'R', value: 5 },

  { id: 'laptop', name: '筆記型電腦', icon: '💻', rarity: 'SR', value: 16 },
  { id: 'console', name: '遊戲主機', icon: '🎮', rarity: 'SR', value: 18 },
  { id: 'guitar', name: '電吉他', icon: '🎸', rarity: 'SR', value: 14 },
  { id: 'drone', name: '空拍機', icon: '🚁', rarity: 'SR', value: 17 },
  { id: 'telescope', name: '天文望遠鏡', icon: '🔭', rarity: 'SR', value: 13 },
  { id: 'bike', name: '腳踏車', icon: '🚲', rarity: 'SR', value: 12 },

  { id: 'arcade', name: '頂級電玩機台', icon: '🕹️', rarity: 'SSR', value: 45 },
  { id: 'scooter', name: '電動機車', icon: '🛵', rarity: 'SSR', value: 50 },
  { id: 'diamond', name: '鑽石', icon: '💎', rarity: 'SSR', value: 48 },
  { id: 'sofa', name: '豪華沙發', icon: '🛋️', rarity: 'SSR', value: 38 },
  { id: 'trophy', name: '金色獎盃', icon: '🏆', rarity: 'SSR', value: 40 },
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((it) => [it.id, it]));
