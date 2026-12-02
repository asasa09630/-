// 所有 HTML 介面：HUD、盲盒機、小遊戲、夾娃娃機、服務台、任務、圖鑑、機率公開。
import {
  ECONOMY, TIERS, ITEMS, ITEM_BY_ID, RARITY, RARITY_ORDER, FREE_PULL_ROW_WEIGHTS,
  MINIGAMES, CLAW, SLOT_PAYOUT,
} from './config.js';
import { playDarts } from './minigames/darts.js';
import { playMole } from './minigames/mole.js';
import { playHoops } from './minigames/hoops.js';
import { playSlots } from './minigames/slots.js';
import { createClaw } from './minigames/claw.js';

const $ = (sel, root = document) => root.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const PLAY = { darts: playDarts, mole: playMole, hoops: playHoops, slots: playSlots };

// 免費抽時九格跑馬燈的行進順序（蛇形）
const SNAKE = [0, 1, 2, 5, 4, 3, 6, 7, 8];

export class UI {
  constructor(game, hooks = {}) {
    this.game = game;
    this.hooks = hooks; // { onHighlight(row, col|null), onModal(open) }
    this.modal = $('#modal');
    this.panel = $('#modal-panel');
    this.busy = false;
    this.pickTier = null;

    $('#btn-tasks').addEventListener('click', () => this.openTasks());
    $('#btn-collection').addEventListener('click', () => this.openCollection());
    $('#btn-odds').addEventListener('click', () => this.openOdds());
    $('#btn-settings').addEventListener('click', () => this.openSettings());
    this.modal.addEventListener('pointerdown', (e) => {
      if (e.target === this.modal && !this.busy) this.close();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen() && !this.busy) this.close();
    });

    game.onChange((s) => {
      $('#hud-coins').textContent = s.coins;
      $('#hud-tickets').textContent = s.tickets;
      $('#hud-free').textContent = s.freePulls;
      $('#hud-free-wrap').hidden = s.freePulls <= 0;
      const found = ITEMS.filter((it) => s.discovered[it.id]).length;
      $('#hud-collection').textContent = `${found}/${ITEMS.length}`;
      const claim = game.claimableCount();
      const badge = $('#hud-task-badge');
      badge.hidden = claim === 0;
      badge.textContent = claim;
    });
  }

  isOpen() {
    return !this.modal.hidden;
  }

  open(title, bodyHtml, cls = '') {
    this.panel.className = `panel ${cls}`;
    this.panel.innerHTML = `
      <header><h2>${title}</h2><button class="close" aria-label="關閉">✕</button></header>
      <div class="panel-body">${bodyHtml}</div>`;
    $('.close', this.panel).addEventListener('click', () => !this.busy && this.close());
    this.modal.hidden = false;
    this.hooks.onModal?.(true);
    return $('.panel-body', this.panel);
  }

  setBusy(b) {
    this.busy = b;
    const c = $('.close', this.panel);
    if (c) c.disabled = b;
  }

  close() {
    this.modal.hidden = true;
    this.panel.innerHTML = '';
    this.setBusy(false);
    this.hooks.onHighlight?.(null, null);
    this.hooks.onModal?.(false);
  }

  toast(text) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    $('#toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 2200);
    setTimeout(() => el.remove(), 2700);
  }

  // ---------- 神秘盲盒機 ----------
  openGacha() {
    const s = this.game.state;
    if (!this.pickTier) {
      const affordable = TIERS.filter((t) => s.coins >= t.cost);
      this.pickTier = (affordable[0] || TIERS[TIERS.length - 1]).id;
    }
    const body = this.open('', `
      <div class="mbox">
        <div class="mb-head">
          <div class="mb-title">神秘盲盒</div>
          <div class="mb-sub">MYSTERY BOX ・ 投幣越高　獎品越好</div>
        </div>
        <div class="mb-grid">
          ${TIERS.map((t, i) => `
            ${i ? '<div class="mb-div"></div>' : ''}
            <div class="mb-row" data-tier="${t.id}">
              <div class="mb-tag">${[...t.name].map((c) => `<span>${c}</span>`).join('')}</div>
              ${[0, 1, 2].map((c) => `<div class="mb-cell" data-row="${t.row}" data-col="${c}"><span>?</span></div>`).join('')}
            </div>`).join('')}
        </div>
        <div class="mb-prices">
          ${TIERS.map((t) => `<div class="mb-price" data-tier="${t.id}"><small>${t.name}</small><b>${t.cost} 代幣</b></div>`).join('')}
        </div>
        <div class="mb-info">
          <div class="mb-rules">
            <b>遊戲規則</b>
            <p>先選高、中、低，再按投幣口</p>
            <p>每格盲盒內容隨機，抽到什麼全憑運氣</p>
          </div>
          <button class="mb-slot"><span class="slot-bar"></span><span class="slot-label">投幣口</span><small class="slot-cost"></small></button>
        </div>
        <div class="mb-btns">
          ${TIERS.map((t) => `<button class="mb-pick" data-tier="${t.id}">${t.short}</button>`).join('')}
        </div>
        <div class="mb-free"></div>
        <div class="mb-tray"><span class="tray-label">取　物　口</span></div>
      </div>`, 'gold');
    body.querySelectorAll('.mb-pick, .mb-price').forEach((b) => b.addEventListener('click', () => {
      if (this.busy) return;
      this.pickTier = b.dataset.tier;
      this.renderGacha(body);
    }));
    $('.mb-slot', body).addEventListener('click', () => this.doPull(body, this.pickTier));
    this.renderGacha(body);
  }

  renderGacha(body) {
    const s = this.game.state;
    const tier = this.game.tier(this.pickTier);
    body.querySelectorAll('.mb-pick, .mb-price, .mb-row').forEach((el) =>
      el.classList.toggle('on', el.dataset.tier === tier.id));
    const slot = $('.mb-slot', body);
    const enough = s.coins >= tier.cost;
    slot.disabled = this.busy || !enough;
    $('.slot-cost', body).textContent = enough
      ? `投入 ${tier.cost} 代幣（有 ${s.coins}）`
      : `代幣不足（有 ${s.coins}）`;
    const free = $('.mb-free', body);
    free.innerHTML = s.freePulls > 0
      ? `<button class="mb-freebtn" ${this.busy ? 'disabled' : ''}>🎉 新手免費抽（剩 ${s.freePulls} 次）<small>九格一起跑</small></button>`
      : (s.coins < 1 ? '<p class="mb-tip">沒有代幣了：去玩小遊戲賺票券，再到服務台換代幣</p>' : '');
    $('.mb-freebtn', free)?.addEventListener('click', () => this.doPull(body, 'free'));
  }

  async doPull(body, mode) {
    if (this.busy) return;
    const result = this.game.pull(mode);
    if (!result) return;
    this.setBusy(true);
    this.renderGacha(body);
    const tray = $('.mb-tray', body);
    tray.classList.remove('got');
    $('.tray-prize', tray)?.remove();

    const cells = [...body.querySelectorAll('.mb-cell')];
    const order = mode === 'free' ? SNAKE : [0, 1, 2].map((c) => result.row * 3 + c);
    const targetIdx = order.indexOf(result.row * 3 + result.col);
    const loops = mode === 'free' ? 2 : 5;
    const steps = loops * order.length + targetIdx;

    $('.mb-grid', body).classList.toggle('spinning-row', mode !== 'free');
    for (let i = 0; i <= steps; i++) {
      const idx = order[i % order.length];
      cells.forEach((c, j) => c.classList.toggle('lit', j === idx));
      this.hooks.onHighlight?.(Math.floor(idx / 3), idx % 3);
      const p = i / steps;
      await sleep(55 + 420 * p * p * p);
    }
    const chosen = cells[result.row * 3 + result.col];
    chosen.classList.add('chosen');
    await sleep(600);
    chosen.classList.add('opened');
    tray.classList.add('got');
    await sleep(700);
    await this.reveal(body, result);
    const prize = document.createElement('span');
    prize.className = 'tray-prize';
    prize.textContent = `上一個：${result.item.icon} ${result.item.name}`;
    tray.appendChild(prize);
    cells.forEach((c) => c.classList.remove('lit', 'chosen', 'opened'));
    $('.mb-grid', body).classList.remove('spinning-row');
    this.hooks.onHighlight?.(null, null);
    this.setBusy(false);
    this.renderGacha(body);
  }

  reveal(body, { item, tier, isNew }) {
    return new Promise((resolve) => {
      const r = RARITY[item.rarity];
      const ov = document.createElement('div');
      ov.className = 'reveal';
      ov.innerHTML = '<div class="reveal-box shake">🎁</div>';
      this.panel.appendChild(ov);
      setTimeout(() => {
        ov.innerHTML = `
          <div class="card rarity-${item.rarity}" style="--rar:${r.color}">
            ${isNew ? '<span class="new">NEW!</span>' : ''}
            <div class="card-icon">${item.icon}</div>
            <div class="card-rar">${r.name}</div>
            <div class="card-name">${esc(item.name)}</div>
            <div class="card-from">來自${tier.name}</div>
            <button class="btn ok">收下</button>
          </div>`;
        $('.ok', ov).addEventListener('click', () => { ov.remove(); resolve(); });
      }, 1000);
    });
  }

  // ---------- 賺票券小遊戲 ----------
  openMini(id) {
    const def = MINIGAMES[id];
    const best = this.game.state.stats.best[id] || 0;
    const unit = id === 'slots' ? '張' : '分';
    const body = this.open(`${def.icon} ${def.name}`, `
      <p class="hint">${def.desc}${id === 'slots' ? '' : `每 ${def.pointsPerTicket} 分換 1 張票券。`}最高紀錄：${best} ${unit}</p>
      <div class="mg-wrap"></div>
      <div class="mg-start"><button class="btn primary start">開始</button></div>`);
    $('.start', body).addEventListener('click', async () => {
      $('.mg-start', body).remove();
      this.setBusy(true);
      const score = await PLAY[id]($('.mg-wrap', body));
      const { tickets, isBest } = this.game.finishMini(id, score);
      this.setBusy(false);
      const done = document.createElement('div');
      done.className = 'mg-result';
      done.innerHTML = `
        <div class="big">${id === 'slots' ? (score ? '中獎！' : '沒對上…') : `${score} 分`}${isBest && score > 0 ? '　🏅 新紀錄！' : ''}</div>
        <div>獲得 🎟️ ${tickets} 張票券</div>
        <div class="row center"><button class="btn primary again">再玩一次</button><button class="btn ghost leave">離開</button></div>`;
      body.appendChild(done);
      done.scrollIntoView({ block: 'nearest' });
      $('.again', done).addEventListener('click', () => this.openMini(id));
      $('.leave', done).addEventListener('click', () => this.close());
    });
  }

  // ---------- 夾娃娃機 ----------
  openClaw() {
    const body = this.open('🧸 夾娃娃機', `
      <p class="hint">每次 ${CLAW.costTickets} 張票券。夾到的是代幣兌換券，拿去服務台換代幣。對得越準越不容易掉，面額越大越滑。</p>
      <div class="mg-wrap"></div>
      <div class="row center"><button class="btn primary act"></button></div>
      <p class="wallet center claw-wallet"></p>`);
    const machine = createClaw($('.mg-wrap', body));
    const act = $('.act', body);
    let phase = 'ready';
    const render = () => {
      const s = this.game.state;
      if (phase === 'ready') {
        act.textContent = `投 ${CLAW.costTickets} 張票券開始`;
        act.disabled = s.tickets < CLAW.costTickets;
      } else if (phase === 'moving') {
        act.textContent = '下爪！';
        act.disabled = false;
      } else {
        act.textContent = '夾取中…';
        act.disabled = true;
      }
      const v = s.vouchers.reduce((a, x) => a + x.coins, 0);
      $('.claw-wallet', body).textContent = `🎟️ ${s.tickets} 張票券・身上的兌換券共 ${v} 幣`;
    };
    act.addEventListener('click', async () => {
      if (phase === 'ready') {
        if (!this.game.startClaw()) return;
        phase = 'moving';
        this.setBusy(true);
        machine.start();
      } else if (phase === 'moving') {
        phase = 'busy';
        render();
        const coins = await machine.drop();
        if (coins) {
          this.game.winVoucher(coins);
          this.toast(`夾到 ${coins} 枚代幣兌換券！去服務台兌換`);
        }
        phase = 'ready';
        this.setBusy(false);
      }
      render();
    });
    render();
  }

  // ---------- 服務台 ----------
  openDesk(tab = 'exchange') {
    const body = this.open('🛎️ 服務台', `
      <div class="tabs">
        <button class="tab" data-tab="exchange">換代幣</button>
        <button class="tab" data-tab="appraise">鑑定與賣出</button>
      </div>
      <div class="tab-body"></div>`, 'wide');
    body.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => this.renderDesk(body, b.dataset.tab)));
    this.renderDesk(body, tab);
  }

  renderDesk(body, tab) {
    body.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    const tb = $('.tab-body', body);
    const s = this.game.state;
    const rate = ECONOMY.ticketsPerCoin;
    if (tab === 'exchange') {
      const max = Math.floor(s.tickets / rate);
      const vTotal = s.vouchers.reduce((a, v) => a + v.coins, 0);
      tb.innerHTML = `
        <p class="npc">店員：「歡迎！${rate} 張票券換 1 枚代幣，夾娃娃機夾到的兌換券也在這裡換喔。」</p>
        ${s.vouchers.length ? `
          <div class="voucher-box">
            <div><b>代幣兌換券 ${s.vouchers.length} 張</b><div class="vlist">${s.vouchers.map((v) => `<span class="vchip">${v.coins}幣</span>`).join('')}</div></div>
            <button class="btn primary redeem">全部兌換 🪙 ${vTotal}</button>
          </div>` : ''}
        <p class="wallet">🎟️ ${s.tickets} 張票券　→　最多可換 🪙 ${max} 枚</p>
        <div class="row">
          ${[1, 5].map((n) => `<button class="btn" data-n="${n}" ${max < n ? 'disabled' : ''}>換 ${n} 枚（${n * rate} 張）</button>`).join('')}
          <button class="btn" data-n="${max}" ${max < 1 ? 'disabled' : ''}>全部換（${max} 枚）</button>
        </div>`;
      $('.redeem', tb)?.addEventListener('click', () => {
        const n = this.game.redeemVouchers();
        if (n) this.toast(`兌換券換到 🪙 ${n} 枚代幣`);
        this.renderDesk(body, 'exchange');
      });
      tb.querySelectorAll('button[data-n]').forEach((b) => b.addEventListener('click', () => {
        const n = Number(b.dataset.n);
        if (this.game.exchange(n)) this.toast(`換到 🪙 ${n} 枚代幣`);
        this.renderDesk(body, 'exchange');
      }));
      return;
    }
    const inv = [...s.inventory].sort((a, b) =>
      RARITY_ORDER.indexOf(ITEM_BY_ID[a.itemId].rarity) - RARITY_ORDER.indexOf(ITEM_BY_ID[b.itemId].rarity));
    if (!inv.length) {
      tb.innerHTML = '<p class="npc">店員：「你的背包是空的，先去開盲盒吧！」</p>';
      return;
    }
    tb.innerHTML = `
      <p class="npc">店員：「鑑定免費。品相不同價格會差一點，賣不賣你自己決定，留著也能收藏。」</p>
      <ul class="inv">${inv.map((inst) => {
        const it = ITEM_BY_ID[inst.itemId];
        const r = RARITY[it.rarity];
        const v = this.game.valueOf(inst);
        const action = v == null
          ? `<button class="btn small" data-act="appraise" data-uid="${inst.uid}">鑑定</button>`
          : `<span class="val">品相 ${Math.round(inst.cond * 100)}%・值 🎟️ ${v}</span>
             <button class="btn small" data-act="sell" data-uid="${inst.uid}">${v > 0 ? '賣出' : '丟掉'}</button>`;
        return `<li><span class="inv-icon">${it.icon}</span>
          <span class="inv-name">${esc(it.name)}<em style="color:${r.color}">${r.name}</em></span>${action}</li>`;
      }).join('')}</ul>`;
    tb.querySelectorAll('button[data-act]').forEach((b) => b.addEventListener('click', () => {
      const uid = Number(b.dataset.uid);
      if (b.dataset.act === 'appraise') {
        const v = this.game.appraise(uid);
        this.toast(`鑑定結果：價值 🎟️ ${v} 張票券`);
      } else {
        const v = this.game.sell(uid);
        this.toast(v > 0 ? `賣出！獲得 🎟️ ${v} 張票券` : '已經幫你丟掉了');
      }
      this.renderDesk(body, 'appraise');
    }));
  }

  // ---------- 每日任務 ----------
  openTasks() {
    const body = this.open('📋 每日任務', '<div class="tasks"></div><p class="hint">任務每天午夜換一批，完成後記得來領獎勵。</p>');
    const render = () => {
      const list = this.game.dailyTasks();
      $('.tasks', body).innerHTML = list.map((t) => {
        const p = Math.min(t.progress, t.def.target);
        const pct = (p / t.def.target) * 100;
        const btn = t.claimed
          ? '<span class="claimed">已領取</span>'
          : `<button class="btn small ${t.done ? 'primary' : ''}" data-id="${t.id}" ${t.done ? '' : 'disabled'}>領 🎟️ ${t.def.reward}</button>`;
        return `<div class="task ${t.claimed ? 'is-claimed' : ''}">
          <div class="task-main"><div class="task-text">${t.def.text}</div>
            <div class="task-bar"><i style="width:${pct}%"></i></div>
            <div class="task-num">${p} / ${t.def.target}</div></div>
          ${btn}</div>`;
      }).join('');
      body.querySelectorAll('button[data-id]').forEach((b) => b.addEventListener('click', () => {
        const n = this.game.claimTask(b.dataset.id);
        if (n) this.toast(`任務完成！獲得 🎟️ ${n} 張票券`);
        render();
      }));
    };
    render();
  }

  // ---------- 圖鑑 ----------
  openCollection() {
    const s = this.game.state;
    const owned = (id) => s.inventory.filter((i) => i.itemId === id).length;
    const found = ITEMS.filter((it) => s.discovered[it.id]).length;
    const bests = Object.entries(MINIGAMES).map(([id, g]) => `${g.name} ${s.stats.best[id] || 0}`).join('・');
    this.open(`📖 圖鑑（${found}/${ITEMS.length}）`, RARITY_ORDER.map((rk) => {
      const r = RARITY[rk];
      const list = ITEMS.filter((it) => it.rarity === rk);
      return `<section class="dex-sec"><h3 style="color:${r.color}">${r.name}</h3><div class="dex">
        ${list.map((it) => {
          const got = s.discovered[it.id];
          return got
            ? `<div class="dex-item" style="--rar:${r.color}"><div class="dex-icon">${it.icon}</div>
                 <div class="dex-name">${esc(it.name)}</div><div class="dex-count">持有 ${owned(it.id)}・累計 ${got}</div></div>`
            : `<div class="dex-item locked"><div class="dex-wrap"><span class="dex-icon">${it.icon}</span><span class="q">?</span></div>
                 <div class="dex-name">？？？</div></div>`;
        }).join('')}</div></section>`;
    }).join('') + `<p class="hint">開盒 ${s.stats.pulls} 次・花費代幣 ${s.stats.coinsSpent}<br>最高紀錄：${bests}</p>`, 'wide');
  }

  // ---------- 機率公開 ----------
  openOdds() {
    const pct = (x) => `${Number(x.toFixed(2))}%`;
    const freeTotal = Object.values(FREE_PULL_ROW_WEIGHTS).reduce((a, b) => a + b, 0);
    const vTotal = CLAW.vouchers.reduce((a, v) => a + v.weight, 0);
    this.open('📊 機率公開', `
      <p class="hint">以下為實際使用的抽獎機率。同一稀有度內每樣物品機率相同。</p>
      ${TIERS.map((t) => `
        <h3 style="color:${t.color}">${t.name}（${t.cost} 代幣）</h3>
        <table class="odds"><tr><th>稀有度</th><th>機率</th><th>每樣物品</th></tr>
        ${Object.entries(t.pool).map(([rk, w]) => {
          const n = ITEMS.filter((it) => it.rarity === rk).length;
          return `<tr><td style="color:${RARITY[rk].color}">${RARITY[rk].name}</td><td>${pct(w)}</td><td>${pct(w / n)}（共 ${n} 樣）</td></tr>`;
        }).join('')}</table>`).join('')}
      <h3>新手免費抽</h3>
      <table class="odds"><tr><th>停在哪一排</th><th>機率</th></tr>
      ${TIERS.map((t) => `<tr><td style="color:${t.color}">${t.name}</td><td>${pct((FREE_PULL_ROW_WEIGHTS[t.id] / freeTotal) * 100)}</td></tr>`).join('')}
      </table><p class="hint">停在哪一排，就用那一排的獎池開獎。同一排的三個盒子機率完全相同。</p>
      <h3>夾娃娃機（每次 ${CLAW.costTickets} 張票券）</h3>
      <table class="odds"><tr><th>兌換券</th><th>機台內比例</th><th>正對中心時夾住機率</th></tr>
      ${CLAW.vouchers.map((v) => `<tr><td>${v.coins} 幣</td><td>${pct((v.weight / vTotal) * 100)}</td><td>${pct(v.grip * 100)}</td></tr>`).join('')}
      </table><p class="hint">偏離中心越多，夾住機率越低（最邊緣約剩 4 成）。</p>
      <h3>目押老虎機（免費）</h3>
      <p class="hint">滾輪等速轉動，按下停止就停在當下那格，沒有任何暗中調整。三個 7 得 ${SLOT_PAYOUT.triple7} 張、三個一樣 ${SLOT_PAYOUT.triple} 張、兩個一樣 ${SLOT_PAYOUT.pair} 張。</p>`);
  }

  openSettings() {
    const body = this.open('⚙️ 設定', `
      <p>操作：點地板移動，點機台會自動走過去使用。靠近時也可以按 E 或點下方按鈕。</p>
      <p class="hint">進度存在這台裝置的瀏覽器裡。</p>
      <button class="btn danger reset">重新開始（清除所有進度）</button>`);
    const btn = $('.reset', body);
    let armed = false;
    btn.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        btn.textContent = '再按一次確定清除';
        return;
      }
      this.game.reset();
      this.close();
      this.toast('已重新開始，送你 3 次免費抽！');
    });
  }
}
