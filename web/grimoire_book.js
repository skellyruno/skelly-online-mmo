/* SKELL ONLINE R63 — INTERACTIVE DECKBUILDER / SPELLBOOK & EQUIPMENT GRIMOIRE */
(function (g) {
  'use strict';

  function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (text !== undefined && text !== null) n.textContent = String(text);
    if (cls) n.className = cls;
    return n;
  }

  const NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, String(v));
    return n;
  }

  function buildArcanistCrest(useHat) {
    const s = svgEl('svg', { viewBox: '0 0 64 64', width: 54, height: 54, 'aria-hidden': 'true' });
    if (useHat) {
      s.append(
        svgEl('path', { d: 'M12 28 L32 6 L46 24 L54 28 Z', fill: '#155e43', stroke: '#e5c070', 'stroke-width': '1.6' }),
        svgEl('ellipse', { cx: 32, cy: 29, rx: 22, ry: 4.5, fill: '#0f3d2d', stroke: '#e5c070', 'stroke-width': '1.5' })
      );
    } else {
      s.append(
        svgEl('path', { d: 'M10 56 C10 28 16 11 32 7 C48 11 54 28 54 56 Z', fill: '#144935', stroke: '#e5c070', 'stroke-width': '1.6' }),
        svgEl('path', { d: 'M17 52 C17 30 22 17 32 14 C42 17 47 30 47 52 Z', fill: '#090c12' })
      );
    }
    s.append(
      svgEl('circle', { cx: 32, cy: 40, r: 10.5, fill: '#f2ece0', stroke: '#3a3228', 'stroke-width': '1.2' }),
      svgEl('circle', { cx: 28, cy: 39, r: 2.5, fill: '#34d399' }),
      svgEl('circle', { cx: 36, cy: 39, r: 2.5, fill: '#34d399' }),
      svgEl('rect', { x: 27, y: 48, width: 10, height: 5.5, rx: 2, fill: '#e6decb' })
    );
    return s;
  }

  function renderGrimoireBook(mount, cfg) {
    mount.querySelector('.sg-book-backdrop')?.remove();
    let activeSchool = cfg.initialSchool || 'ALL';
    const deckCounts = Object.assign({}, cfg.deckCounts || {});

    const bg = el('div', undefined, 'sg-book-backdrop');
    bg.dataset.grimoireVersion = 'r63-grimoire-book';
    const shell = el('div', undefined, 'sg-book-shell');

    const head = el('div', undefined, 'sg-book-head');
    const titleWrap = el('div');
    titleWrap.append(
      el('span', 'TOME OF CULTIVATION · GRIMOIRE & RELICS', 'sg-book-title'),
      el('span', cfg.readOnly?'Combat active · deck changes locked':'Choose distinct unlocked arts · Pulse required', 'sg-book-sub')
    );
    const closeBtn = el('button', 'RETURN TO ARENA [ESC]', 'sg-book-close');
    closeBtn.onclick = () => cfg.onClose && cfg.onClose();
    head.append(titleWrap, closeBtn);

    const body = el('div', undefined, 'sg-book-body');

    // LEFT PAGE: Paper-Doll & Equipment
    const left = el('div', undefined, 'sg-book-left');
    const stage = el('div', undefined, 'sg-doll-stage');
    let useHat = !!g.SKELL_WARDROBE_HAT;
    const emb = el('div', undefined, 'sg-doll-emblem');
    emb.append(buildArcanistCrest(useHat));
    const meta = el('div', undefined, 'sg-doll-meta');
    meta.append(
      el('div', cfg.heroName || 'Returned', 'sg-doll-name'),
      el('div', cfg.heroTitle || 'Cultivation', 'sg-doll-class')
    );
    stage.append(emb, meta);

    const stats = el('div', undefined, 'sg-doll-stats');
    for (const [k, v] of cfg.stats || []) {
      const sc = el('div', undefined, 'sg-stat-chip');
      sc.append(el('div', v, 'sg-stat-v'), el('div', k, 'sg-stat-k'));
      stats.append(sc);
    }

    const eqGrid = el('div', undefined, 'sg-equip-grid');
    for (const eq of cfg.equipment || [
      { type: 'HEADGEAR (TOGGLE)', name: 'Gothic Hooded Cowl [Hat: Optional]', bonus: '+14 HP · +8% Solar · Toggle in Wardrobe' },
      { type: 'CATHEDRAL ROBE', name: 'Verdant Rune Mantle', bonus: '+22 HP · +12% Resist' },
      { type: 'ARCANE STAFF', name: 'Soul-Lantern Crozier', bonus: '+1 Power Pip · +10% Crit' },
      { type: 'FAMILIAR', name: 'Bone Moth (Rank V)', bonus: '+6% Accuracy · Auto-Ward' },
      { type: 'AMULET', name: 'Pendant of Dawn', bonus: '+15% Healing · +10 HP' },
      { type: 'ATHAME', name: 'Gilded Echo Blade', bonus: '+7% Solar · +5% Power Pip' }
    ]) {
      const slot = el('div', undefined, 'sg-equip-slot');
      const eqNameEl = el('div', eq.name, 'sg-equip-name');
      slot.append(el('div', eq.type, 'sg-equip-type'), eqNameEl, el('div', eq.bonus, 'sg-equip-bonus'));
      if (eq.type.includes('HEADGEAR')) {
        slot.style.cursor = 'pointer';
        slot.title = 'Click to toggle Hooded Cowl (Default) vs. Optional Pointed Hat';
        slot.onclick = () => {
          useHat = !useHat;
          g.SKELL_WARDROBE_HAT = useHat;
          emb.replaceChildren(buildArcanistCrest(useHat));
          eqNameEl.textContent = useHat ? 'Arcane Pointed Hat [Optional]' : 'Gothic Hooded Cowl [Default]';
        };
      }
      eqGrid.append(slot);
    }
    left.append(stage, stats, eqGrid);

    // RIGHT PAGE: School-Filtered Spellbook & Deckbuilder
    const right = el('div', undefined, 'sg-book-right');
    const toolbar = el('div', undefined, 'sg-book-toolbar');
    const tabs = el('div', undefined, 'sg-school-tabs');
    const deckMeter = el('div', '', 'sg-deck-meter');
    const grid = el('div', undefined, 'sg-spell-grid');

    function totalCards() {
      return Object.values(deckCounts).reduce((a, b) => a + b, 0);
    }

    function renderGrid() {
      const tot = totalCards();
      let c2 = 0, c3 = 0, sumCost = 0;
      for (const sp of (cfg.spells || [])) {
        const cnt = deckCounts[sp.id] || 0;
        const cst = sp.art.cost;
        sumCost += cnt * cst;
        if (cst <= 2) c2 += cnt; else c3 += cnt;
      }
      const avg = tot ? (sumCost / tot).toFixed(2) : '0.00';
      const h2 = Math.max(4, Math.round((c2 / Math.max(1, tot)) * 16));
      const h3 = Math.max(4, Math.round((c3 / Math.max(1, tot)) * 16));
      deckMeter.innerHTML = `<span>DECK: ${tot}/${cfg.deckLimit} · ≤2 RES:${c2} · 3+ RES:${c3} · AVG ${avg}</span><span class="sg-curve-bars" title="≤2 RES vs 3+ RES Curve"><span class="sg-curve-bar" style="height:${h2}px"></span><span class="sg-curve-bar hi" style="height:${h3}px"></span></span>`;
      tabs.replaceChildren();
      for (const sch of ['ALL', 'ATTACK', 'DRAIN', 'HEAL', 'WARD', 'BLESS', 'CURSE']) {
        const tb = el('button', sch, 'sg-tab' + (activeSchool === sch ? ' active' : ''));
        tb.onclick = () => { activeSchool = sch; renderGrid(); };
        tabs.append(tb);
      }
      grid.replaceChildren();
      const schools = (g.SkellSovereignHud && g.SkellSovereignHud.SCHOOLS) || {};
      const list = (cfg.spells || []).filter(sp => {
        if (activeSchool === 'ALL') return true;
        const tag = sp.art.kind.toUpperCase();
        return tag === activeSchool;
      });
      list.forEach((sp, i) => {
        const count = deckCounts[sp.id] || 0;
        const slot = g.SkellSovereignHud.buildSovereignCard(sp.art, sp.id, {
          live:true, disabled: false,
          selected: false,
          resonance: 99,
          hotkey: i + 1,
          spellSigilFn: cfg.spellSigilFn,
          spellIllustrationFn: cfg.spellIllustrationFn,
          onCast: () => {
            if(cfg.readOnly||sp.id==='pulse'||(!count&&totalCards()>=cfg.deckLimit))return; deckCounts[sp.id]=count?0:1;renderGrid();
          }
        });
        slot.style.minWidth = '0'; if(cfg.readOnly){const b=slot.querySelector('button');b.setAttribute('aria-disabled','true');b.style.cursor='default';}
        slot.append(el('span', `×${count} IN DECK`, 'sg-deck-pill'));
        grid.append(slot);
      });
    }

    toolbar.append(tabs, deckMeter); if(!cfg.readOnly){const save=el('button','SAVE DECK','sg-book-close');save.onclick=()=>{const ids=Object.keys(deckCounts).filter(id=>deckCounts[id]);if(ids.length>=6&&ids.length<=cfg.deckLimit&&ids.includes('pulse'))cfg.onSave?.(ids);else save.textContent='CHOOSE 6–'+cfg.deckLimit+' ARTS';};toolbar.append(save);}
    right.append(toolbar, grid);
    body.append(left, right);
    shell.append(head, body);
    bg.append(shell);
    mount.append(bg);
    renderGrid();
    return bg;
  }

  g.SkellGrimoireBook = { renderGrimoireBook };
  if (typeof module !== 'undefined' && module.exports) module.exports = g.SkellGrimoireBook;
})(typeof globalThis !== 'undefined' ? globalThis : this);
