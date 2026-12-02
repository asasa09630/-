// 所有 HTML 介面：HUD、盲盒機、服務台、圖鑑、機率公開、飛鏢。
import { ECONOMY, TIERS, ITEMS, ITEM_BY_ID, RARITY, RARITY_ORDER, FREE_PULL_ROW_WEIGHTS } from './config.js';
import { playDarts } from './darts.js';

const $ = (sel, root = document) => root.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// 免費抽時九格跑馬燈的行進順序（蛇形）
const SNAKE = [0, 1, 2, 5, 4, 3, 6, 7, 8];

export class UI {
  constructor(game, hooks = {}) {
    this.game = game;
    this.hooks = hooks; // { onHighlight(row, col|null), onModal(open) }
    this.modal = $('#modal');
    this.panel = $('#modal-panel');
    this.busy = false;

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

  close() {
    this.modal.hidden = true;
    this.panel.innerHTML = '';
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

  // ---------- 盲盒機 ----------
  openGacha() {
    const body = this.open('🎁 九宮格盲盒機', `
      <div class="gacha">
        <div class="grid9">
          ${TIERS.flatMap((t) => [0, 1, 2].map((c) => `
            <div class="cell" data-row="${t.row}" data-col="${c}" style="--tier:${t.color}">
              <span class="cell-box">🎁</span><span class="cell-tag">${t.name}</span>
            </div>`)).join('')}
        </div>
        <div class="gacha-actions"></div>
        <p class="hint">選一排投幣，跑馬燈只會在那一排的三個盒子之間跑。心裡先猜一個吧！</p>
      </div>`, 'wide');
    this.renderGachaActions(body);
  }

  renderGachaActions(body) {
    const s = this.game.state;
    const box = $('.gacha-actions', body);
    const free = s.freePulls > 0
      ? `<button class="btn btn-free" data-mode="free">🎉 新手免費抽（剩 ${s.freePulls} 次）<small>九格一起跑</small></button>`
      : '';
    box.innerHTML = free + TIERS.map((t) => `
      <button class="btn btn-tier" data-mode="${t.id}" style="--tier:${t.color}" ${s.coins < t.cost ? 'disabled' : ''}>
        ${t.name}・${t.cost} 代幣<small>${t.desc}</small>
      </button>`).join('') +
      `<p class="wallet">你有 🪙 ${s.coins} 代幣${s.coins < 1 ? '，去玩飛鏢賺票券、到服務台換代幣吧' : ''}</p>`;
    box.querySelectorAll('button[data-mode]').forEach((b) =>
      b.addEventListener('click', () => this.doPull(body, b.dataset.mode)));
  }

  async doPull(body, mode) {
    if (this.busy) return;
    const result = this.game.pull(mode);
    if (!result) return;
    this.busy = true;
    body.querySelectorAll('.gacha-actions button').forEach((b) => (b.disabled = true));
    $('.close', this.panel).disabled = true;

    const cells = [...body.querySelectorAll('.cell')];
    const order = mode === 'free' ? SNAKE : [0, 1, 2].map((c) => result.row * 3 + c);
    const targetIdx = order.indexOf(result.row * 3 + result.col);
    const loops = mode === 'free' ? 2 : 5;
    const steps = loops * order.length + targetIdx;

    cells.forEach((c) => c.classList.toggle('dim', mode !== 'free' && Number(c.dataset.row) !== result.row));
    for (let i = 0; i <= steps; i++) {
      const idx = order[i % order.length];
      cells.forEach((c, j) => c.classList.toggle('lit', j === idx));
      this.hooks.onHighlight?.(Math.floor(idx / 3), idx % 3);
      const p = i / steps;
      await sleep(55 + 420 * p * p * p);
    }
    const chosen = cells[result.row * 3 + result.col];
    chosen.classList.add('chosen');
    await sleep(500);
    await this.reveal(body, result);
    cells.forEach((c) => c.classList.remove('lit', 'chosen', 'dim'));
    this.hooks.onHighlight?.(null, null);
    this.busy = false;
    $('.close', this.panel).disabled = false;
    this.renderGachaActions(body);
  }

  reveal(body, { item, tier, isNew }) {
    return new Promise((resolve) => {
      const r = RARITY[item.rarity];
      const ov = document.createElement('div');
      ov.className = 'reveal';
      ov.innerHTML = `<div class="reveal-box shake" style="--tier:${tier.color}">🎁</div>`;
      body.appendChild(ov);
      setTimeout(() => {
        ov.innerHTML = `
          <div class="card rarity-${item.rarity}" style="--rar:${r.color}">
            ${isNew ? '<span class="new">NEW!</span>' : ''}
            <div class="card-icon">${item.icon}</div>
            <div class="card-rar">${r.name}</div>
            <div class="card-name">${esc(item.name)}</div>
            <div class="card-from">來自 ${tier.name}</div>
            <button class="btn ok">收下</button>
          </div>`;
        $('.ok', ov).addEventListener('click', () => { ov.remove(); resolve(); });
      }, 1100);
    });
  }

  // ---------- 飛鏢 ----------
  async openDarts() {
    const body = this.open('🎯 飛鏢挑戰', '<div class="darts-wrap"></div>');
    const best = this.game.state.stats.dartsBest;
    const intro = document.createElement('p');
    intro.className = 'hint';
    intro.textContent = `每 ${ECONOMY.dartsPointsPerTicket} 分換 1 張票券。最高紀錄：${best} 分`;
    body.prepend(intro);
    this.busy = true;
    $('.close', this.panel).disabled = true;
    const score = await playDarts($('.darts-wrap', body));
    const { tickets, isBest } = this.game.finishDarts(score);
    this.busy = false;
    $('.close', this.panel).disabled = false;
    const done = document.createElement('div');
    done.className = 'darts-result';
    done.innerHTML = `
      <div class="big">${score} 分${isBest ? '　🏅 新紀錄！' : ''}</div>
      <div>獲得 🎟️ ${tickets} 張票券</div>
      <div class="row"><button class="btn again">再玩一次</button><button class="btn ghost leave">離開</button></div>`;
    body.appendChild(done);
    $('.again', done).addEventListener('click', () => this.openDarts());
    $('.leave', done).addEventListener('click', () => this.close());
  }

  // ---------- 服務台 ----------
  openDesk(tab = 'exchange') {
    const body = this.open('🛎️ 服務台', `
      <div class="tabs">
        <button class="tab" data-tab="exchange">票券換代幣</button>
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
      tb.innerHTML = `
        <p class="npc">店員：「歡迎！${rate} 張票券可以換 1 枚代幣喔。」</p>
        <p class="wallet">🎟️ ${s.tickets} 張票券　→　最多可換 🪙 ${max} 枚</p>
        <div class="row">
          ${[1, 5].map((n) => `<button class="btn" data-n="${n}" ${max < n ? 'disabled' : ''}>換 ${n} 枚（${n * rate} 張）</button>`).join('')}
          <button class="btn" data-n="${max}" ${max < 1 ? 'disabled' : ''}>全部換（${max} 枚）</button>
        </div>`;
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

  // ---------- 圖鑑 ----------
  openCollection() {
    const s = this.game.state;
    const owned = (id) => s.inventory.filter((i) => i.itemId === id).length;
    const found = ITEMS.filter((it) => s.discovered[it.id]).length;
    const body = this.open(`📖 圖鑑（${found}/${ITEMS.length}）`, RARITY_ORDER.map((rk) => {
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
    }).join('') + `<p class="hint">統計：開盒 ${s.stats.pulls} 次・花費代幣 ${s.stats.coinsSpent}・飛鏢最高 ${s.stats.dartsBest} 分</p>`, 'wide');
    return body;
  }

  // ---------- 機率公開 ----------
  openOdds() {
    const pct = (x) => `${Number(x.toFixed(2))}%`;
    const freeTotal = Object.values(FREE_PULL_ROW_WEIGHTS).reduce((a, b) => a + b, 0);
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
      </table><p class="hint">停在哪一排，就用那一排的獎池開獎。同一排的三個盒子機率完全相同。</p>`);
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
