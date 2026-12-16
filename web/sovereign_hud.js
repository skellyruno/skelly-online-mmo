/* SKELL ONLINE R62 — SOVEREIGN GRIMOIRE AAA DIEGETIC COMBAT UI CONTROLLER */
(function (g) {
  'use strict';

  const SCHOOLS = {
    attack: { color: '#bda17d', bg: ['#2a241c', '#100e0b'], tag: 'SOLAR' },
    drain:  { color: '#91b995', bg: ['#1e2b20', '#0b100c'], tag: 'NECRO' },
    heal:   { color: '#c5b28a', bg: ['#29251b', '#100e0b'], tag: 'DAWN' },
    ward:   { color: '#9badb5', bg: ['#212b30', '#0c1012'], tag: 'AEGIS' },
    bless:  { color: '#b5a2b8', bg: ['#29232d', '#100d13'], tag: 'ASTRAL' },
    curse:  { color: '#b88b94', bg: ['#2b2027', '#120e11'], tag: 'VOID' }
  };


  const REALM_CATALOG = [
    { stage: 0, roman: 'I',   name: 'The Graveyard',     boss: 'Hollowwood Warden', shortBoss: 'Warden',     accent: '#91b995', weak: 'WEAK: SOLAR +25%',  res: 'RESIST: NECRO -25%',  intent: 'Moonlit Wraith Toll (Allies 1–2)', track: 'Moonlight Over Hollowwood', lore: 'Moonlit mausoleums, ancient oaks & sunken tombs.' },
    { stage: 1, roman: 'II',  name: 'The Lantern Trial', boss: 'Crucible Overseer', shortBoss: 'Overseer',   accent: '#fb923c', weak: 'WEAK: NECRO +25%',  res: 'RESIST: SOLAR -30%',  intent: 'Molten Slag Surge (Allies 1–2)',  track: 'Bellows of the Iron Trial', lore: 'Monumental blast furnace, molten channels & gears.' },
    { stage: 2, roman: 'III', name: 'Ossuary Gate',      boss: 'Catacomb Prelate',  shortBoss: 'Prelate',    accent: '#34d399', weak: 'WEAK: DAWN +30%',   res: 'RESIST: VOID -25%',   intent: 'Bone Chorus Curse (Allies 1–2)',  track: 'Hymn of the Bone Alcoves',  lore: 'Layered catacombs, skull niches & jade spirit seals.' },
    { stage: 3, roman: 'IV',  name: 'Archive of Echoes', boss: 'Astral Archivist',  shortBoss: 'Archivist',  accent: '#9badb5', weak: 'WEAK: VOID +25%',   res: 'RESIST: ASTRAL -30%', intent: 'Celestial Resonance (Allies 1–2)',track: 'Astrolabe of Forgotten Ink', lore: 'Towering library shelves & celestial observatory dome.' },
    { stage: 4, roman: 'V',   name: 'Bell Below',        boss: 'Buried Bellkeeper', shortBoss: 'Bellkeeper', accent: '#b5a2b8', weak: 'WEAK: SOLAR +25%',  res: 'RESIST: VOID -30%',   intent: 'Great Bell Toll (Allies 1–2)',    track: 'Toll of the Bell Below',    lore: 'Stained-glass cathedral nave & the Great Suspended Bell.' }
  ];

  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (text !== undefined && text !== null) n.textContent = String(text);
    if (cls) n.className = cls;
    return n;
  }
  function svgEl(tag, attrs) {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, String(v));
    return n;
  }

  // Sculpted Gothic Hooded Skeleton Portrait Medallion
  function buildSkullMedallion(accentColor) {
    const s = svgEl('svg', { viewBox: '0 0 36 36', width: 26, height: 26, 'aria-hidden': 'true' });
    s.append(
      svgEl('path', { d: 'M5 33 C5 18 9 7 18 4 C27 7 31 18 31 33 Z', fill: accentColor, opacity: '0.36', stroke: accentColor, 'stroke-width': '1.1' }),
      svgEl('path', { d: 'M10 29 C10 16 13 9 18 8 C23 9 26 16 26 29 Z', fill: '#0b0d14' }),
      svgEl('path',{d:'M18 9C11 9 10 14 11 19L13 22L14 27L22 27L23 22L25 19C26 14 25 9 18 9Z',fill:'#c8c3ad',stroke:'#484a3c','stroke-width':'.9'}),
      svgEl('path',{d:'M12.5 15L16.5 15.5L16 19L13 19.5Z M23.5 15L19.5 15.5L20 19L23 19.5Z M18 19L16.5 22H19.5Z',fill:'#101610'}),
      svgEl('path',{d:'M14.5 23H21.5M16 23V26M18 23V26M20 23V26',stroke:'#494b40','stroke-width':'.8',fill:'none'})
    );
    return s;
  }

  let gradientSequence=0;
  function buildSovereignCard(art, id, opts) {
    const { disabled, selected, resonance, hotkey, spellSigilFn, spellIllustrationFn, onCast, onHover } = opts;
    const spec = SCHOOLS[art.kind] || SCHOOLS.attack;
    const sig = !!(spellIllustrationFn && spellIllustrationFn(id));

    const slot = el('div', undefined, 'sg-slot sg-hit' + (selected ? ' selected' : ''));
    if (hotkey) slot.append(el('span', String(hotkey), 'sg-key'));
    if (selected && !disabled) slot.append(el('span', 'READY TO CAST', 'sg-selected-badge'));

    const b = el('button', undefined, 'town-command sg-relic-card');
    b.type = 'button';
    b.disabled = !!disabled;
    b.setAttribute('aria-label', `${art.name}, ${art.cost} resonance, ${art.kind} ${art.power}`);
    b.onclick = () => onCast && onCast(id, art);
    b.onmouseenter = b.onfocus = () => onHover && onHover(id, art, spec);

    Object.assign(b.style, {
      display: 'grid', gap: '4px', width: '100%', minHeight: '174px',
      border: `1.5px solid ${disabled ? 'rgba(148,163,184,.32)' : selected ? '#fff0c2' : spec.color}`,
      borderRadius: '10px', padding: '7px', textAlign: 'left',
      background: `linear-gradient(155deg, ${spec.bg[0]} 0%, ${spec.bg[1]} 62%, #07090d 100%)`,
      boxShadow: disabled
        ? 'inset 0 0 0 1px rgba(255,255,255,.06), 0 4px 12px rgba(0,0,0,.45)'
        : selected
          ? `inset 0 0 0 1.5px rgba(255,240,194,.65), 0 14px 30px rgba(0,0,0,.78), 0 0 24px ${spec.color}77`
          : `inset 0 0 0 1px rgba(255,240,194,.34), 0 8px 20px rgba(0,0,0,.62), 0 0 14px ${spec.color}2e`,
      color: '#f6f1e4', opacity: disabled ? '0.58' : '1',
      filter: disabled ? 'saturate(0.38)' : 'none',
      cursor: disabled ? 'not-allowed' : 'pointer', position: 'relative'
    });

    const head = el('div');
    Object.assign(head.style, {
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      fontSize: '9px', fontWeight: '800', gap: '4px'
    });
    const cost = el('span', `◇ ${art.cost} RES`);
    Object.assign(cost.style, {
      color: '#090d10', background: spec.color, padding: '2px 5px', borderRadius: '999px',
      fontWeight: '900', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'
    });
    const schoolTag = el('span', opts.live ? art.kind.toUpperCase() : spec.tag);
    Object.assign(schoolTag.style, { color: '#fae3a8', fontSize: '8.5px', letterSpacing: '.08em' });
    head.append(cost, schoolTag);

    // SVG Illustration (strictly preserves exact 2 <path> invariant for R58 test_r58_cards.py!)
    const svg = svgEl('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true' });
    Object.assign(svg.style, {
      width: '100%', height: '84px', color: spec.color,
      background: `radial-gradient(ellipse at 50% 34%, ${spec.bg[0]}, ${spec.bg[1]} 58%, #06090c 95%)`,
      borderRadius: '6px', border: '1px solid rgba(255,240,194,.30)'
    });
    const gid = 'sg_' + id.replace(/[^a-z0-9]/gi, '') + '_' + (++gradientSequence);
    const defs = svgEl('defs', {});
    const rg = svgEl('radialGradient', { id: gid, cx: '50%', cy: '36%', r: '58%' });
    rg.append(
      svgEl('stop', { offset: '0%', 'stop-color': '#fff9e3', 'stop-opacity': '.21' }),
      svgEl('stop', { offset: '48%', 'stop-color': spec.color, 'stop-opacity': '.26' }),
      svgEl('stop', { offset: '100%', 'stop-color': spec.bg[1], 'stop-opacity': '.16' })
    );
    defs.append(rg);
    svg.append(
      defs,
      svgEl('circle', { cx: 32, cy: 30, r: 24, fill: `url(#${gid})`, opacity: sig ? '.72' : '.38' }),
      svgEl('rect', { x: 2.5, y: 2.5, width: 59, height: 59, rx: 4, fill: 'none', stroke: '#fae3a8', 'stroke-opacity': '.32', 'stroke-width': '.9' }),
      svgEl('polygon',{points:'32,3 57,22 57,52 32,61 7,52 7,22',fill:'none',stroke:'#a89a7c','stroke-opacity':'.42','stroke-width':'.8'}),
      svgEl('circle', { cx: 32, cy: 32, r: 27, fill: 'none', stroke: 'currentColor', 'stroke-opacity': '.55', 'stroke-width': '.9', 'stroke-dasharray': '3 2' }),
      svgEl('circle', { cx: 32, cy: 32, r: 21.5, fill: 'none', stroke: '#fff0c2', 'stroke-opacity': '.32', 'stroke-width': '.65' }),
      svgEl('ellipse',{cx:32,cy:49,rx:20,ry:7,fill:'#080b08',opacity:'.55'}),
      svgEl('circle',{cx:32,cy:32,r:19,fill:'none',stroke:spec.color,'stroke-opacity':'.22','stroke-width':'2.2'})
    );
    for (const [sx, sy] of [[8, 9], [56, 9], [8, 55], [56, 55]]) {
      svg.append(svgEl('circle', { cx: sx, cy: sy, r: 1.5, fill: '#fff0c2', opacity: '.78' }));
    }
    svg.append(svgEl('ellipse',{cx:32,cy:12,rx:4,ry:4.7,fill:'#a89a7c',opacity:'.72'}),svgEl('rect',{x:29.5,y:14,width:5,height:3,fill:'#a89a7c',opacity:'.72'}),svgEl('circle',{cx:30.5,cy:11.5,r:1.2,fill:'#131713'}),svgEl('circle',{cx:33.5,cy:11.5,r:1.2,fill:'#131713'}));
    const mark = svgEl('path', {
      d: spellSigilFn ? spellSigilFn(id, art.kind) : 'M16 48 L48 16',
      fill: 'none', stroke: '#d6c8a9', 'stroke-width': '1.45', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    });
    for(let i=0;i<12;i++){const a=i*Math.PI/6;svg.append(svgEl('line',{x1:32+24*Math.cos(a),y1:32+24*Math.sin(a),x2:32+27*Math.cos(a),y2:32+27*Math.sin(a),stroke:'#d1bd8b','stroke-opacity':'.48','stroke-width':'.65'}));}
    const sil = spellIllustrationFn ? spellIllustrationFn(id) : '';
    if (sil) {
      svg.append(svgEl('path', { d: sil, fill: spec.color, 'fill-opacity': '.70', 'fill-rule':'evenodd', stroke: 'currentColor', 'stroke-width': '1.05' }), mark);
    } else {
      svg.append(mark);
    }

    const title = el('strong', art.name);
    Object.assign(title.style, {
      fontSize: '9.4px', letterSpacing: '0em', color: '#fdf8eb',
      fontFamily: 'var(--sg-serif)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
    });
    const foot = el('div');
    Object.assign(foot.style, {
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      fontSize: '9px', fontWeight: '800', letterSpacing: '.05em', fontVariantNumeric: 'tabular-nums'
    });
    const pow = el('span', opts.live ? `POWER · ${art.power}` : `${art.kind.toUpperCase()} · ${art.power}`);
    pow.style.color = spec.color;
    const pipDots = el('span', '◆'.repeat(Math.max(0, Math.min(4, Number.isInteger(art.cost) ? art.cost : 0))));
    pipDots.style.color = '#fae3a8';
    foot.append(pow, pipDots);

    b.append(head, svg, title, foot);
    slot.append(b);
    if (disabled && resonance < art.cost) {
      slot.append(el('span', `NEED ${art.cost - resonance} RES`, 'sg-lock'));
    }
    return slot;
  }

  function renderSovereignHud(mount, state) {
    mount.querySelector('.sg-hud')?.remove();
    const root = el('div', undefined, 'sg-hud');
    root.dataset.hudVersion = 'r73-sovereign-live';
    root.dataset.layout = 'r5-majestic';
    root.dataset.choosing = String(state.canAct !== false);
    const disclosure = (label, key, content) => {
      const details = el('details', undefined, 'sg-r5-disclosure sg-hit');
      const summary = el('summary', label);
      details.open = !!state.ui?.[key];
      summary.addEventListener('click', () => { if (state.ui) state.ui[key] = !details.open; });
      details.append(summary, content); return details;
    }; root.setAttribute('role','region'); root.setAttribute('aria-label','Live Sovereign arena');

    // 1. TOP ROW
    const top = el('div', undefined, 'sg-top');

    // Top-Left: Realm Switcher, Atlas, Cultivation Stage & Audio/Motion Controls
    const activeStage = Number.isInteger(state.stage) ? state.stage : 4;
    const catalog = state.catalog || REALM_CATALOG; const realmInfo = catalog.find(r => r.stage === activeStage) || catalog[0];
    const realm = el('div', undefined, 'sg-frame sg-realm-card sg-hit');
    realm.append(el('div', state.arenaName || `${realmInfo.name} · Stage ${realmInfo.roman}`, 'sg-realm-title'));
    const rSub = el('div', undefined, 'sg-realm-sub');
    rSub.append(el('span', undefined, 'sg-pulse'), el('span', `Round ${state.round} · ${state.formationLabel} · ${state.status}`));
    const swRow = el('div', undefined, 'sg-realm-switcher');
    for (const rm of catalog) {
      const rb = el('button', rm.roman, 'sg-realm-btn' + (rm.stage === activeStage ? ' active' : ''));
      rb.type = 'button';
      rb.title = rm.name;
      rb.disabled = true; rb.setAttribute('aria-current', rm.stage === activeStage ? 'true' : 'false');
      swRow.append(rb);
    }
    const atlasBtn = el('button', 'ATLAS [M]', 'sg-atlas-btn');
    atlasBtn.type = 'button';
    atlasBtn.onclick = state.onAtlas;
    const fxBtn = el('button', 'VIEW', 'sg-mini-toggle'); fxBtn.title='Toggle tactical camera';
    fxBtn.type = 'button';
    fxBtn.onclick = state.onView;
    swRow.append(atlasBtn, fxBtn);
    const aud = el('div', state.trackName || 'RITUAL COMBAT', 'sg-audio-pill');
    realm.append(rSub);
    // The realm catalogue, view and non-combat navigation belong in one opt-in menu.
    const menu = el('div', undefined, 'sg-r5-menu');
    menu.append(swRow, aud);
    realm.append(disclosure('Journal & options', 'menu', menu));

    // Top-Center: Cathedral Boss Plate + Turn Order Timeline
    const bossWrap = el('div', undefined, 'sg-boss-wrap');
    const bossPlate = el('div', undefined, 'sg-frame sg-boss-plate sg-hit');
    const bTop = el('div', undefined, 'sg-boss-top');
    bTop.append(el('span', state.boss.name, 'sg-boss-name'));
    const ribs = el('div', undefined, 'sg-boss-ribbons');
    if ((state.boss.phase || 1) > 1) ribs.append(el('span', `PHASE ${state.boss.phase} AWAKENED`, 'sg-ribbon sg-rib-phase'));
    if (state.boss.ward) ribs.append(el('span', `WARD ${state.boss.ward}%`, 'sg-ribbon sg-rib-ward'));
    if (state.hazardWarning) ribs.append(el('span', state.hazardWarning, 'sg-ribbon sg-rib-hazard'));
    bTop.append(ribs);

    const bar = el('div', undefined, 'sg-boss-bar');
    const pct = Math.max(0, Math.min(100, Math.round((state.boss.hp / Math.max(1, state.boss.maxHp)) * 100)));
    const ghostPct = Math.min(100, pct + (state.boss.recentDamagePct || 0));
    const ghost = el('div', undefined, 'sg-boss-ghost');
    ghost.style.width = `${ghostPct}%`;
    const fill = el('div', undefined, 'sg-boss-fill');
    fill.style.width = `${pct}%`;
    bar.append(ghost, fill, el('div', undefined, 'sg-boss-ticks'), el('div', undefined, 'sg-phase-diamond'));

    const bFoot = el('div', undefined, 'sg-boss-foot');
    bFoot.append(
      el('span', `${state.boss.hp} / ${state.boss.maxHp} HP (${pct}%)`, 'sg-boss-hp'),
      el('span', state.boss.intent || 'Awaiting next round')
    );
    bossPlate.append(bTop, bar, bFoot);

    // Initiative / Turn Order Timeline
    const turnBar = el('div', undefined, 'sg-frame sg-turn-bar sg-hit');
    turnBar.append(el('span', 'ROUND STATUS', 'sg-turn-lbl'));
    for (const item of state.turnOrder || [
      { label: '1. Vesper', kind: 'active' },
      { label: '2. Marrow', kind: '' },
      { label: `3. ${realmInfo.shortBoss}`, kind: 'boss' },
      { label: '4. Ashveil', kind: '' },
      { label: '5. Cinder', kind: '' }
    ]) {
      turnBar.append(el('span', item.label, 'sg-turn-chip ' + (item.kind || '')));
    }
    bossWrap.append(bossPlate);

    // Top-Right: Tactical Enemy Inspector + Color-Coded Chronicle
    const right = el('div', undefined, 'sg-right');
    const enemyBox = el('div', undefined, 'sg-frame sg-enemy-box sg-hit');
    const eHead = el('div', undefined, 'sg-enemy-head');
    eHead.append(el('span', `TARGET: ${state.boss.name.toUpperCase()}`), el('span', `${state.boss.hp}/${state.boss.maxHp}`));
    const weakRow = el('div', undefined, 'sg-weak-row');
    weakRow.append(
      el('span', state.weakText || 'No weakness data', 'sg-weak-tag sg-weak-vuln'),
      el('span', state.resText || 'No resistance data', 'sg-weak-tag sg-weak-res')
    );
    enemyBox.append(weakRow); if(state.enemyControl) enemyBox.append(state.enemyControl);
    // The boss plate already identifies the selected enemy and exact HP.

    const chron = el('div', undefined, 'sg-frame sg-chronicle sg-hit');
    chron.append(el('div', 'COMBAT CHRONICLE', 'sg-chron-head'));
    for (const ev of state.chronicle || [
      { color: realmInfo.accent, text: `${realmInfo.boss} awakened Phase II` },
      { color: '#9badb5', text: 'Vesper raised Aegis Ward (+40%)' },
      { color: '#c5b28a', text: 'Marrow cast Sun Crown (+64 HP)' }
    ]) {
      const row = el('div', undefined, 'sg-chron-row');
      const dot = el('span', undefined, 'sg-chron-dot');
      dot.style.background = ev.color;
      row.append(dot, el('span', ev.text));
      chron.append(row);
    }
    const detailBody = el('div', undefined, 'sg-r5-details');
    detailBody.append(weakRow, turnBar, chron);
    right.append(enemyBox, disclosure('Combat details', 'combat', detailBody));
    top.append(realm, bossWrap, right);

    // 2. MIDDLE ROW: Party Portraits + Active Blades/Wards Strip
    const mid = el('div', undefined, 'sg-mid');
    const partyCol = el('div', undefined, 'sg-party');
    const robeAccent = { verdant: '#34d399', crimson: '#fb7185', ash: '#94a3b8' };
    (state.players || []).forEach((p, pIdx) => {
      // Self vitality and resonance already have dedicated globes. Retain self targeting via the selector.
      if (state.selfId === p.id && !p.targeted) return;
      const acc = robeAccent[p.robe] || '#34d399';
      const card = el('div', undefined, 'sg-frame sg-ally sg-hit');
      const port = el('div', undefined, 'sg-portrait');
      port.style.borderColor = acc;
      port.append(buildSkullMedallion(acc));
      const info = el('div');
      info.style.minWidth = '0';
      const pTop = el('div', undefined, 'sg-ally-top');
      pTop.append(el('span', p.name, 'sg-ally-name'));
      if (p.familiar) pTop.append(el('span', p.familiar, 'sg-ally-fam'));
      info.append(pTop, el('div', `${p.hp}/${p.maxHp} HP · ${p.resonance ?? 0} RES`, 'sg-ally-stats'));
      const hpBar = el('div', undefined, 'sg-hp-bar');
      const hpFill = el('div', undefined, 'sg-hp-fill');
      hpFill.style.width = `${Math.round((p.hp / Math.max(1, p.maxHp)) * 100)}%`;
      hpFill.style.background = acc;
      hpBar.append(hpFill);
      info.append(hpBar);
      card.append(port, info, p.ready ? el('span', 'READY', 'sg-ready-seal') : el('span', ''));
      if (p.targeted) pTop.append(el('span', 'MARKED', 'sg-targeted-tag')); if (p.selected) card.classList.add('sg-ally-selected'); if (state.onFriendly && p.hp>0) {card.tabIndex=0; card.setAttribute('role','button'); card.setAttribute('aria-label','Target '+p.name); card.onclick=()=>state.onFriendly(p.id); card.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();card.click();}};}
      partyCol.append(card);
    });
    // Active Blades / Wards / Traps strip
    const buffs = el('div', undefined, 'sg-buff-strip sg-hit');
    for (const b of state.activeBuffs || [
      { label: '✦ SOLAR BLADE +25%', color: '#fbbf24' },
      { label: '⛨ AEGIS WARD 40%', color: '#9badb5' },
      { label: '◈ BELL TRAP +20%', color: '#b88b94' }
    ]) {
      const bp = el('span', b.label, 'sg-buff-pill');
      bp.style.color = b.color;
      buffs.append(bp);
    }
    partyCol.append(buffs);
    mid.append(partyCol);

    // 3. BOTTOM DOCK: Dual Astrolabe Orbs | Deck + Fanned Hand + Tactical Bar | Ritual Compass Dock
    const bottom = el('div', undefined, 'sg-bottom');

    const orbs = el('div', undefined, 'sg-frame sg-orbs sg-hit');
    const pair = el('div', undefined, 'sg-orb-pair');
    const hpGlobe = el('div', undefined, 'sg-globe sg-globe-hp');
    hpGlobe.style.setProperty('--fill-pct', `${Math.max(0, Math.min(100, Math.round((state.selfHp / Math.max(1,state.selfMaxHp)) * 100)))}%`);
    hpGlobe.setAttribute('role','meter'); hpGlobe.setAttribute('aria-valuemin','0'); hpGlobe.setAttribute('aria-valuemax',String(Math.max(1,state.selfMaxHp))); hpGlobe.setAttribute('aria-valuenow',String(Math.max(0,Math.min(state.selfMaxHp,state.selfHp))));
    hpGlobe.setAttribute('aria-label', `Health ${state.selfHp} of ${state.selfMaxHp}`);hpGlobe.append(el('span', String(state.selfHp), 'sg-globe-val'), el('span', `/ ${state.selfMaxHp} HP`, 'sg-globe-lbl'));
    const resGlobe = el('div', undefined, 'sg-globe sg-globe-res');
    resGlobe.style.setProperty('--fill-pct', `${Math.max(0, Math.min(100, Math.round((state.resonance / 7) * 100)))}%`);
    resGlobe.setAttribute('role','meter'); resGlobe.setAttribute('aria-valuemin','0'); resGlobe.setAttribute('aria-valuemax','7'); resGlobe.setAttribute('aria-valuenow',String(Math.max(0,Math.min(7,state.resonance))));
    resGlobe.setAttribute('aria-label', `Resonance ${state.resonance} of 7`);resGlobe.append(el('span', String(state.resonance), 'sg-globe-val'), el('span', '/ 7 RES', 'sg-globe-lbl'));
    pair.append(hpGlobe, resGlobe);

    const pips = el('div', undefined, 'sg-pips');
    for (let i = 0; i < 7; i++) {
      const cls = i < (state.powerPips ?? 0) ? 'sg-pip power' : i < state.resonance ? 'sg-pip std' : 'sg-pip';
      pips.append(el('span', undefined, cls));
    }
    orbs.append(pair, pips, el('div', `+${state.regen} RES/RND · CAP 7`, 'sg-orb-meta'));

    const handStage = el('div', undefined, 'sg-hand-stage');
    const tBar = el('div', undefined, 'sg-frame sg-tactical-bar sg-hit');
    tBar.append(el('span','SELECT ART','sg-tactical-key'),el('span',state.notice||'Choose an ally or enemy, then cast an available art.')); if(state.friendlyControl)tBar.append(state.friendlyControl);

    const handRow = el('div', undefined, 'sg-hand-row');
    const deckPile = el('div', undefined, 'sg-frame sg-pile sg-hit');
    deckPile.append(el('span', String(state.deckCount ?? '—'), 'sg-pile-num'), el('span', 'DECK TOTAL', 'sg-pile-lbl'));

    const fan = el('div', undefined, 'sg-fan');
    const cards = state.hand || [];
    const midIdx = (cards.length - 1) / 2;
    cards.forEach((entry, idx) => {
      const slot = buildSovereignCard(entry.art, entry.id, {
        live:true, disabled: entry.disabled,
        selected: false,
        resonance: state.resonance,
        hotkey: idx + 1,
        spellSigilFn: state.spellSigilFn,
        spellIllustrationFn: state.spellIllustrationFn,
        onCast: state.onCast, onHover:()=>{tBar.firstChild.textContent=entry.art.name;tBar.children[1].textContent=`${entry.art.kind.toUpperCase()} · Power ${entry.art.power} · Cost ${entry.art.cost} RES`;}
      });
      const deg = (idx - midIdx) * 1.9;
      const drop = Math.abs(idx - midIdx) * 3.0;
      slot.style.transform = `translateY(${drop.toFixed(1)}px) rotate(${deg.toFixed(1)}deg)`;
      fan.append(slot);
    });

    const discPile = el('div', undefined, 'sg-frame sg-pile sg-hit');
    discPile.append(el('span', String(cards.length), 'sg-pile-num'), el('span', 'IN HAND', 'sg-pile-lbl'));

    handRow.append(deckPile, fan, discPile);
    const kbd = el('div', '[1–4] Cast · [P] Pass · [G] Grimoire · [M] Atlas', 'sg-kbd-legend');
    handStage.append(tBar, handRow, kbd);
    const wait = el('div', state.status || 'Waiting for the next round', 'sg-r5-wait');
    handStage.append(wait);

    const actions = el('div', undefined, 'sg-frame sg-actions sg-hit');
    for(const [label,cls,fn,disabled] of [['PASS TURN [P]','sg-btn-pass',state.onPass,!state.canAct],['GRIMOIRE [G]','',state.onBook,false],['FLEE','sg-btn-flee',state.onLeave,state.busy],['CLASSIC','',state.onClassic,false],['CLOSE','',state.onClose,false]]){const b=el('button',label,'sg-btn '+cls);b.type='button';b.disabled=!!disabled;b.onclick=fn; if(cls==='sg-btn-pass') actions.append(b); else menu.append(b);}

    bottom.append(orbs, handStage, actions);
    root.append(top, mid, bottom);
    mount.append(root);
    return root;
  }


  // Original illustrative realm plates, not a geographic or travel authority.
  function realmPlate(rm) {
    const svg=svgEl('svg',{viewBox:'0 0 180 100','aria-hidden':'true',class:'sg-r6-realm-plate'});
    const color=rm.accent||'#b6aa86',stage=rm.stage;
    svg.append(svgEl('rect',{width:180,height:100,fill:'#0b1310'}),svgEl('circle',{cx:136,cy:25,r:17,fill:color,opacity:'.23'}),svgEl('path',{d:'M0 73L24 48 40 67 66 32 86 62 111 42 145 72 180 49V100H0Z',fill:'#26342c'}),svgEl('path',{d:'M0 87L34 75 65 82 98 72 133 83 180 70V100H0Z',fill:'#111b15'}));
    const silhouettes=[
      'M31 83V55L43 38 55 55V83H69V41L90 12 111 41V83H125V53L138 34 151 53V83Z',
      'M24 83V52H43V31H54V52H67V83H76V29L91 13 106 29V83H117V44H128V22H138V44H155V83Z',
      'M18 83V61L46 41 74 61V83H77V52L90 28 103 52V83H108V61L135 41 163 61V83Z',
      'M34 83V48H58V34H72Q90 2 108 34H122V48H146V83Z',
      'M27 83V51L44 29 61 51V83H73V39L90 5 107 39V83H120V51L137 29 154 51V83Z',
      'M28 83V53L50 29 72 53V83H78V43L90 17 102 43V83H108V53L130 29 152 53V83Z'
    ];
    svg.append(svgEl('path',{d:silhouettes[stage]||silhouettes[0],fill:'#101710',stroke:color,'stroke-width':'.8'}));
    for(const x of [43,90,138])svg.append(svgEl('path',{d:`M${x-4} 77V60Q${x} 50 ${x+4} 60V77Z`,fill:color,opacity:'.52'}));
    for(let j=0;j<12;j++){const x=8+j*15,y=87+(j%3)*3;svg.append(svgEl('path',{d:`M${x} ${y}l3 -6 3 6Z`,fill:color,opacity:'.21'}));}
    svg.append(svgEl('rect',{x:3,y:3,width:174,height:94,rx:3,fill:'none',stroke:'#a99a72','stroke-width':'.7'}));
    return svg;
  }
  function openWorldAtlas(mount, activeStage, onSelectRealm, catalog=REALM_CATALOG, onClose) {
    const existing = mount.querySelector('.sg-atlas-backdrop');
    if (existing) { existing.remove(); return; }
    const bd = el('div', undefined, 'sg-atlas-backdrop sg-hit');
    const card = el('div', undefined, 'sg-atlas-card');
    const head = el('div', undefined, 'sg-atlas-head');
    head.append(el('span', 'SKELLWORLD ATLAS · REALMS OF CULTIVATION', 'sg-atlas-title'));
    const close = el('button', 'CLOSE [ESC]', 'sg-vic-btn secondary');
    close.type = 'button';
    close.style.padding = '6px 14px';
    close.onclick = () => {bd.remove();onClose?.();};
    head.append(close);

    const grid = el('div', undefined, 'sg-atlas-grid');
    const detail=el('section',undefined,'sg-r6-atlas-detail');detail.setAttribute('aria-live','polite');
    const inspect=rm=>{detail.replaceChildren(el('strong',rm.name),el('span',`Guardian: ${rm.boss} · ${rm.lore}`),el('small',onSelectRealm?'Select a realm to travel.':'Illustrative progression atlas · travel remains at world gates.'));};
    if(catalog.length)inspect(catalog.find(r=>r.stage===activeStage)||catalog[0]);
    for (const rm of catalog) {
      const tile = el('button', undefined, 'sg-atlas-tile' + (rm.stage === activeStage ? ' active' : ''));
      tile.type = 'button'; tile.setAttribute('aria-label',`Inspect ${rm.name}`);
      tile.style.borderTopColor = rm.accent;
      tile.append(
        realmPlate(rm),
        el('div', `STAGE ${rm.roman}`, 'sg-atlas-stage'),
        el('div', rm.name, 'sg-atlas-name'),
        el('div', `Boss: ${rm.boss}`, 'sg-atlas-boss'),
        el('div', rm.lore, 'sg-atlas-lore'),
        el('div', rm.stage === activeStage ? 'ACTIVE REALM' : 'TRAVEL VIA WORLD GATES', 'sg-atlas-pill')
      );
      tile.onclick = () => {
        if (onSelectRealm) {bd.remove();onSelectRealm(rm.stage, rm);} else {inspect(rm);for(const t of grid.children)t.setAttribute('aria-pressed',String(t===tile));}
      };
      grid.append(tile);
    }
    card.append(head, grid, detail);
    bd.append(card);
    bd.onclick = (e) => { if (e.target === bd) {bd.remove();onClose?.();} };
    mount.append(bd);
    return bd;
  }

  g.SkellSovereignHud = { renderSovereignHud, buildSovereignCard, openWorldAtlas, REALM_CATALOG, SCHOOLS, realmPlate };
  if (typeof module !== 'undefined' && module.exports) module.exports = g.SkellSovereignHud;
})(typeof globalThis !== 'undefined' ? globalThis : this);
