// 遊戲數值與機率設定。
// 所有抽獎機率都集中在這個檔案，遊戲內「機率公開」畫面也是直接讀這裡，
// 之後若開放儲值，這份表就是要對外公告的內容，請勿在別處暗改機率。

export const ECONOMY = {
  ticketsPerCoin: 5, // 幾張票券換 1 枚代幣
  freePulls: 3, // 新玩家免費抽次數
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
  { id: 'top', name: '高價區', short: '高', desc: '最高級，不會開到垃圾', row: 0, cost: 8, color: '#f3d27a', pool: { R: 40, SR: 45, SSR: 15 } },
  { id: 'mid', name: '一般區', short: '中', desc: '普通價位', row: 1, cost: 3, color: '#d9b45f', pool: { N: 45, R: 40, SR: 13, SSR: 2 } },
  { id: 'low', name: '入門區', short: '低', desc: '最便宜，可能開到垃圾，也有小機率開到珍藏', row: 2, cost: 1, color: '#b8924a', pool: { junk: 35, N: 50, R: 13, SR: 2 } },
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

// 賺票券的小遊戲。pointsPerTicket = 幾分換 1 張票券。
export const MINIGAMES = {
  darts: { name: '飛鏢挑戰', icon: '🎯', pointsPerTicket: 10, desc: '準星會晃動，抓準時機點一下射出飛鏢。一局 3 鏢。' },
  mole: { name: '打地鼠', icon: '🔨', pointsPerTicket: 3, desc: '20 秒內打越多越好。金地鼠 +3 分，打到炸彈 -3 分。' },
  hoops: { name: '籃球機', icon: '🏀', pointsPerTicket: 5, desc: '30 秒投籃，指標晃到籃框正下方時點一下出手。最後 10 秒每球 3 分，籃框會開始移動。' },
  slots: { name: '目押老虎機', icon: '🎰', pointsPerTicket: 1, desc: '靠眼力不靠運氣：三個滾輪依序按停止，停在一樣的圖案就有票券。' },
  dumpling: { name: '吃餃子大胃王', icon: '🥟', pointsPerTicket: 3, desc: '20 秒和電腦比誰吃得多。連點畫面咬餃子，4 口一顆；噎到量表滿了會卡 2 秒，記得按喝水。贏了額外 +10 分。' },
  pinball: { name: '彈珠台', icon: '🪩', pointsPerTicket: 35, desc: '點畫面左半邊、右半邊揮擋板（電腦可用 ← →）。撞彈跳柱 +10，點亮星星 +25，四顆全亮 +100。3 顆球，最多 60 秒。' },
  pusher: { name: '推錢幣', icon: '🪙', pointsPerTicket: 1, desc: '免費給你 15 枚遊戲幣，點桌面丟下去。推板把硬幣往前推，掉出前緣的銀幣 1 分、金幣 3 分。' },
  bowling: { name: '保齡球機', icon: '🎳', pointsPerTicket: 3, desc: '一局 5 球。點一下決定位置，再點一下決定方向。倒幾支得幾分，全倒再 +5。' },
};

// 老虎機賠率（直接是票券數）
export const SLOT_SYMBOLS = ['🍒', '🍋', '🔔', '⭐', '🍉', '7️⃣'];
export const SLOT_PAYOUT = { triple7: 15, triple: 6, pair: 1 };

// 夾娃娃機：花票券夾「代幣兌換券」，夾到後拿去服務台換代幣。
// grip = 對準時夾住不滑落的機率。越大張的券越滑，平均下來每次期望值低於成本。
export const CLAW = {
  costTickets: 5,
  vouchers: [
    { coins: 1, weight: 6, grip: 0.7, color: '#7fd1ff' },
    { coins: 2, weight: 3, grip: 0.4, color: '#c8a2ff' },
    { coins: 5, weight: 1, grip: 0.12, color: '#ffd36b' },
  ],
};

// 每日任務：每天從這裡挑 DAILY_TASK_COUNT 個。mode: 'max' 代表看單局最高分。
export const DAILY_TASK_COUNT = 4;
export const DAILY_TASKS = [
  { id: 'darts2', text: '玩 2 局飛鏢', event: 'play:darts', target: 2, reward: 6 },
  { id: 'mole2', text: '玩 2 局打地鼠', event: 'play:mole', target: 2, reward: 6 },
  { id: 'hoops2', text: '玩 2 局籃球機', event: 'play:hoops', target: 2, reward: 6 },
  { id: 'slots3', text: '玩 3 次老虎機', event: 'play:slots', target: 3, reward: 5 },
  { id: 'claw1', text: '夾 1 次娃娃機', event: 'play:claw', target: 1, reward: 4 },
  { id: 'pull2', text: '開 2 個盲盒', event: 'pull', target: 2, reward: 8 },
  { id: 'sell1', text: '在服務台賣出 1 樣物品', event: 'sell', target: 1, reward: 4 },
  { id: 'earn30', text: '今天靠遊戲和賣東西賺 30 張票券', event: 'earn', target: 30, reward: 10 },
  { id: 'mole25', text: '打地鼠單局拿到 25 分', event: 'best:mole', target: 25, reward: 8, mode: 'max' },
  { id: 'hoops20', text: '籃球機單局拿到 20 分', event: 'best:hoops', target: 20, reward: 8, mode: 'max' },
  { id: 'dumpling2', text: '參加 2 場大胃王比賽', event: 'play:dumpling', target: 2, reward: 6 },
  { id: 'pinball2', text: '玩 2 局彈珠台', event: 'play:pinball', target: 2, reward: 6 },
  { id: 'pusher2', text: '玩 2 局推錢幣', event: 'play:pusher', target: 2, reward: 6 },
  { id: 'bowling2', text: '打 2 局保齡球', event: 'play:bowling', target: 2, reward: 6 },
  { id: 'dumpling30', text: '大胃王比賽單局拿到 30 分', event: 'best:dumpling', target: 30, reward: 8, mode: 'max' },
  { id: 'bowling35', text: '保齡球單局拿到 35 分', event: 'best:bowling', target: 35, reward: 8, mode: 'max' },
  { id: 'darts60', text: '飛鏢單局拿到 60 分', event: 'best:darts', target: 60, reward: 8, mode: 'max' },
];
