'use strict';
// Headless Chromium CDP live WebGL renderer capture harness for Skell Online R51 (Before) & R52 (After).
// Zero external npm dependencies (uses Node 18 built-in net/http/crypto for RFC6455 WebSocket CDP).
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const net = require('node:net');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');

const GAME_DIR = path.resolve(process.argv[2] || 'work_r51_kit/game');
const PACK_PATH = path.resolve(process.argv[3] || 'work_r51_kit/runtime/candidate-pack.js');
const OUT_DIR = path.resolve(process.argv[4] || 'r52_work/Preview/before');
const SCENE_FILTER = process.argv[5] ? new Set(process.argv[5].split(',')) : null;
const PORT = Number(process.argv[6] || 9226);

fs.mkdirSync(OUT_DIR, { recursive: true });
const TMP_DIR = path.join('/tmp', 'skell-r52-capture-' + process.pid);
fs.mkdirSync(TMP_DIR, { recursive: true });

const delay = ms => new Promise(r => setTimeout(r, ms));

function httpGetJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
      });
    }).on('error', reject);
  });
}

// Minimal RFC6455 WebSocket client for local CDP over 127.0.0.1
function connectWs(wsUrl) {
  return new Promise((resolve, reject) => {
    const u = new URL(wsUrl);
    const key = crypto.randomBytes(16).toString('base64');
    const socket = net.createConnection({ host: u.hostname, port: Number(u.port) }, () => {
      const req = [
        `GET ${u.pathname}${u.search} HTTP/1.1`,
        `Host: ${u.host}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${key}`,
        'Sec-WebSocket-Version: 13',
        '', ''
      ].join('\r\n');
      socket.write(req);
    });
    let upgraded = false;
    let buf = Buffer.alloc(0);
    const listeners = [];
    let fragChunks = [];

    const api = {
      onMessage(fn) { listeners.push(fn); },
      send(text) {
        const payload = Buffer.from(text, 'utf8');
        const mask = crypto.randomBytes(4);
        let header;
        if (payload.length < 126) {
          header = Buffer.alloc(6);
          header[0] = 0x81;
          header[1] = 0x80 | payload.length;
          mask.copy(header, 2);
        } else if (payload.length < 65536) {
          header = Buffer.alloc(8);
          header[0] = 0x81;
          header[1] = 0x80 | 126;
          header.writeUInt16BE(payload.length, 2);
          mask.copy(header, 4);
        } else {
          header = Buffer.alloc(14);
          header[0] = 0x81;
          header[1] = 0x80 | 127;
          header.writeBigUInt64BE(BigInt(payload.length), 2);
          mask.copy(header, 10);
        }
        const masked = Buffer.allocUnsafe(payload.length);
        for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i & 3];
        socket.write(Buffer.concat([header, masked]));
      },
      close() { try { socket.end(); } catch {} }
    };

    function parseFrames() {
      while (buf.length >= 2) {
        const b0 = buf[0], b1 = buf[1];
        const fin = (b0 & 0x80) !== 0;
        const opcode = b0 & 0x0f;
        const masked = (b1 & 0x80) !== 0;
        let len = b1 & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = Number(buf.readBigUInt64BE(2));
          offset = 10;
        }
        if (masked) offset += 4;
        if (buf.length < offset + len) return;
        let payload = buf.subarray(offset, offset + len);
        buf = buf.subarray(offset + len);
        if (opcode === 0x8) { socket.end(); return; }
        if (opcode === 0x9) { // pong
          const pong = Buffer.alloc(2);
          pong[0] = 0x8a; pong[1] = 0x00;
          socket.write(pong);
          continue;
        }
        if (opcode === 0x1 || opcode === 0x0) {
          fragChunks.push(payload);
          if (fin) {
            const msg = Buffer.concat(fragChunks).toString('utf8');
            fragChunks = [];
            for (const fn of listeners) fn(msg);
          }
        }
      }
    }

    socket.on('data', chunk => {
      buf = Buffer.concat([buf, chunk]);
      if (!upgraded) {
        const idx = buf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        const head = buf.subarray(0, idx).toString('utf8');
        if (!head.includes('101')) { reject(new Error('WS upgrade failed: ' + head)); return; }
        upgraded = true;
        buf = buf.subarray(idx + 4);
        resolve(api);
      }
      parseFrames();
    });
    socket.on('error', reject);
  });
}

(async () => {
  const { REGIONS, tiles } = require(path.join(GAME_DIR, 'server/city_regions.cjs'));
  const geomDir = path.join(TMP_DIR, 'geometry');
  execFileSync('python3', [
    '-c',
    'import sys; from pathlib import Path; sys.path.insert(0, sys.argv[1]); from generate_geometry import generate; generate(Path(sys.argv[2]))',
    path.join(GAME_DIR, 'scripts'),
    geomDir
  ]);
  const models = {};
  for (const name of fs.readdirSync(geomDir).filter(n => n.endsWith('.obj'))) {
    const v = [], f = [];
    for (const l of fs.readFileSync(path.join(geomDir, name), 'utf8').split('\n')) {
      if (l.startsWith('v ')) v.push(l.slice(2).trim().split(/\s+/).map(Number));
      if (l.startsWith('f ')) f.push(l.slice(2).trim().split(/\s+/).map(x => Number(x) - 1));
    }
    models[name.slice(0, -4)] = { v, f };
  }

  const assetRendererSrc = fs.readFileSync(path.join(GAME_DIR, 'web/asset_renderer.js'), 'utf8');
  const world3dSrc = fs.readFileSync(path.join(GAME_DIR, 'web/world3d.js'), 'utf8');
  const districts = Object.fromEntries(Object.entries(REGIONS).map(([k, r]) => [k, { ...r, tiles: tiles(r) }]));
  const packText = fs.readFileSync(PACK_PATH, 'utf8');
  const pack = JSON.parse(packText.slice(packText.indexOf('=') + 1, packText.lastIndexOf(';')));

  const chromeBin = process.env.CHROME_BIN || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : '/usr/bin/google-chrome');
  const mesa=process.env.SKELL_CAPTURE_MESA==='1';
  const chrome = spawn(chromeBin, [
    ...(mesa?['--ozone-platform=x11']:['--headless=new']),
    '--no-sandbox',
    '--disable-gpu-sandbox',
    '--use-gl=angle',
    '--use-angle='+(mesa?'gl':'swiftshader'),
    '--enable-unsafe-swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${path.join(TMP_DIR, 'profile')}`,
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  let chromeLog = '';
  chrome.stderr.on('data', d => { chromeLog += d.toString(); });

  try {
    let page = null;
    for (let i = 0; i < 40; i++) {
      await delay(250);
      try {
        const list = await httpGetJson(`http://127.0.0.1:${PORT}/json/list`);
        page = list.find(p => p.type === 'page');
        if (page) break;
      } catch {}
    }
    assert(page, 'Chromium CDP page did not appear: ' + chromeLog);

    const ws = await connectWs(page.webSocketDebuggerUrl);
    let seq = 0;
    const pending = new Map();
    const errors = [];
    ws.onMessage(raw => {
      const m = JSON.parse(raw);
      if (m.id && pending.has(m.id)) {
        const { resolve, reject } = pending.get(m.id);
        pending.delete(m.id);
        m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result);
      }
      if (m.method === 'Runtime.exceptionThrown') {
        errors.push(m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description || ''));
      }
    });
    const call = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });

    await call('Runtime.enable');
    await call('Page.enable');
    await call('Page.navigate', { url: 'about:blank' });
    await delay(250);

    const evalJs = async expression => {
      const r = await call('Runtime.evaluate', { expression, returnByValue: true });
      assert(!r.exceptionDetails, JSON.stringify(r.exceptionDetails));
      return r.result.value;
    };

    await evalJs(`document.body.innerHTML='<canvas id="scene" style="width:100vw;height:100vh;display:block"></canvas>';document.body.style.margin='0';document.body.style.overflow='hidden';document.body.style.background='#111';true`);
    await evalJs('globalThis.SKELL_CANDIDATES={models:{},audio:{}};const nativeRaf=requestAnimationFrame;window.__captureAt=null;window.requestAnimationFrame=cb=>nativeRaf(t=>cb(window.__captureAt??t));true');
    await evalJs(assetRendererSrc + '\n' + world3dSrc + '\ntrue');

    const harnessCode = `
      window.__models = ${JSON.stringify(models)};
      window.__regions = ${JSON.stringify(districts)};
      window.__renderer = null;
      window.__setupScene = function(cfg) {
        window.__captureAt=null;if (window.__renderer) window.__renderer.dispose();
        const old = document.getElementById('scene');
        const c = old.cloneNode(false);
        for (const k of Object.keys(c.dataset)) delete c.dataset[k];
        old.replaceWith(c);
        const r = createWorld3D(c, window.__models, {}, !!cfg.soft);
        window.__renderer = r;
        const base = {
          expedition: true, mask: 7, target: -1, guards: [], markers: [], peers: cfg.peers || [],
          x: 6, z: 7.3, ex: 6, ez: 2.5, enemyHp: 0,
          worldClock: cfg.clock || { minute: 1080, phase: 'dusk', weather: 'clear' }
        };
        if (cfg.kind === 'ritual') {
          r.setView('cinematic');
          const players = cfg.adaptive ? Array.from({length:cfg.adaptive},(_,id)=>({id,hp:120,robe:['verdant','crimson','ash'][id%3],ready:id%2===0})) : cfg.squad ? [
            { id: 0, hp: 120, robe: 'verdant', ready: true, familiar: 'bone-moth', familiarRank: 5 },
            { id: 1, hp: 110, robe: 'crimson', ready: true, familiar: 'lantern-wisp', familiarRank: 3 },
            { id: 2, hp: 115, robe: 'ash', ready: false, familiar: 'grave-raven', familiarRank: 5 },
            { id: 3, hp: 105, robe: 'verdant', ready: false }
          ] : [
            { id: 0, hp: 120, robe: 'verdant', ready: true, familiar: 'bone-moth', familiarRank: 5 },
            { id: 1, hp: 110, robe: 'crimson', ready: false }
          ];
          r.update({
            ...base, chapter: 9, width: 13, height: 11, tiles: Array(143).fill(1),
            ritual: {
              stage: cfg.stage ?? 0,
              mode: cfg.adaptive ? 'adaptive' : cfg.squad ? 'squad' : 'duel',
              enemy: { hp: 120 },
              ...(cfg.adaptive?{rosterSize:cfg.adaptive,adds:Array.from({length:cfg.adaptive-1},()=>({hp:82}))}:{}),
              ...(cfg.directed?{...cfg.directed}:{}),
              players,
              events: cfg.art ? [{ type: 'attack', actor: 0, target: 0, artId: cfg.art, enemyTarget:cfg.directed?-[cfg.directed.enemy,...cfg.directed.adds].findIndex(f=>f.hp>0)-1:cfg.adaptive?-cfg.adaptive:-1, amount: 50 }] : []
            }
          });
          if (cfg.art) r.animate(7, cfg.elapsed ?? 0.95);
        } else {
          const reg = window.__regions[cfg.region];
          r.setView(cfg.view || 'follow');
          r.update({
            ...base, ...reg, district: cfg.region, interior: !reg.outdoor,
            town: true, resonant: true, buildings: [],
            x: cfg.x ?? reg.x, z: cfg.z ?? reg.z,
            sites: reg.sites,
            site: cfg.dialogueSite || '',
            conversation: cfg.dialogueSite ? { site: cfg.dialogueSite, complete: false } : null,
            familiar: cfg.familiar || null,
            lit: false
          });
        }
        return true;
      };
      true;
    `;
    await evalJs(harnessCode);

    const loadedModels = new Set();
    const ensureModels = async keys => {
      for (const key of keys) {
        if (loadedModels.has(key) || !pack.models[key]) continue;
        await evalJs('SKELL_CANDIDATES.models[' + JSON.stringify(key) + ']=' + JSON.stringify(pack.models[key]) + ';true');
        loadedModels.add(key);
      }
    };

    const {beginAdaptive}=require(path.join(GAME_DIR,'server/ritual_combat.cjs'));
    function directedScene(name,n,formation,width=1200,height=760,art=null,wave=0){const r={mode:'adaptive',status:'waiting',stage:0,players:Array.from({length:n},(_,id)=>({id}))};beginAdaptive(r,formation);if(wave==='victory'){for(const f of [r.enemy,...r.adds]){f.hp=0;delete f.reserve;}r.waveIndex=r.waveCount-1;r.status='victory';}else if(wave==='hazard'){r.bossPhase=2;r.hazard={round:2,targets:[0,1],phase:2};}else if(wave){r.waveIndex=wave;for(const f of [r.enemy,...r.adds]){f.hp=f.wave===wave?f.maxHp:0;if(f.wave>wave)f.reserve=true;else delete f.reserve;}}const models=['returned-ash','returned-ash-low','returned-crimson','returned-verdant','hollow-initiate','bound-echo','veiled-sentinel','inkbound-revenant','ritual_dais_floor',...(art?[art]:[])];const require=[...(r.enemy.hp>0?['hollow-initiate']:[]),'ritual_dais_floor',...new Set(r.adds.filter(f=>f.hp>0).map(f=>f.role==='guardian'?'veiled-sentinel':f.role==='mender'?'inkbound-revenant':'bound-echo')),...(art?[art]:[])];return {name,width,height,cfg:{kind:'ritual',adaptive:n,stage:0,directed:r,...(art?{art,elapsed:.92}:{})},models,require};}
    function shotScene(name,art,elapsed,expected,width=1200,height=760){const s=directedScene(name,3,'cohort',width,height,art);s.cfg.elapsed=elapsed;s.shot=expected;if(expected==='impact'||expected==='invocation')s.require=s.require.filter(k=>k!==art);return s;}
    const SCENES = [
      ...[1,2,3,4,5].map(stage=>{const s=directedScene('regional-arena-'+stage,3,'cohort');const boss=['hollow-initiate','veiled-sentinel','keeper-of-the-threshold','inkbound-revenant','buried-bellkeeper','nameless-reliquary-guardian'][stage];s.cfg.directed.stage=stage;s.cfg.stage=stage;s.models.push(boss);s.require=s.require.filter(k=>k!=='hollow-initiate');s.require.push(boss);s.architecture=['cloister','forge','ossuary','archive','belfry','reliquary'][stage];return s;}),

      shotScene('phoenix-invoke','storm-phoenix',.30,'invocation'),shotScene('phoenix-reveal','storm-phoenix',1.02,'summon-reveal'),shotScene('phoenix-impact','storm-phoenix',1.75,'impact'),shotScene('colossus-reveal','iron-colossus',1.02,'summon-reveal'),shotScene('serpent-reveal','void-serpent',1.02,'summon-reveal'),shotScene('phoenix-narrow','storm-phoenix',1.02,'summon-reveal',430,844),...['grave-host','sun-crown','mirror-wraith','choir-of-echoes'].map(id=>shotScene(id+'-reveal',id,1.02,'summon-reveal')),
      directedScene('solo-ambush-1v3',1,'ambush'),directedScene('trio-cohort-3v5',3,'cohort'),directedScene('six-elite-6v1',6,'boss'),directedScene('six-horde-6v12',6,'horde'),directedScene('six-horde-narrow',6,'horde',430,844),directedScene('six-horde-phoenix',6,'horde',1200,760,'storm-phoenix'),directedScene('six-horde-wave-3',6,'horde',1200,760,null,2),directedScene('six-horde-victory',6,'horde',1200,760,null,'victory'),directedScene('six-boss-warning',6,'boss',1200,760,null,'hazard'),directedScene('two-wave-reinforcements',2,'waves'),
      ...[1,2,3,4,5,6].map(n=>({name:'adaptive-'+n+'v'+n,width:1200,height:760,cfg:{kind:'ritual',adaptive:n,stage:0},models:['returned-ash','returned-ash-low','returned-crimson','returned-verdant','hollow-initiate','bound-echo','ritual_dais_floor'],require:['hollow-initiate','ritual_dais_floor',...(n>1?['bound-echo']:[])]})),
      {name:'adaptive-6v6-narrow',width:430,height:844,cfg:{kind:'ritual',adaptive:6,stage:0},models:['returned-ash','returned-ash-low','returned-crimson','returned-verdant','hollow-initiate','bound-echo','ritual_dais_floor'],require:['hollow-initiate','bound-echo','ritual_dais_floor']},
      {name:'adaptive-6v6-phoenix',width:1200,height:760,cfg:{kind:'ritual',adaptive:6,stage:0,art:'storm-phoenix',elapsed:.92},models:['returned-ash','returned-ash-low','returned-crimson','returned-verdant','hollow-initiate','bound-echo','ritual_dais_floor','storm-phoenix'],require:['hollow-initiate','bound-echo','ritual_dais_floor','storm-phoenix']},
      {
        name: 'cathedral', width: 1200, height: 760,
        cfg: { region: 'cathedral', x: 11, z: 16 },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'gothic_fluted_pillar', 'gothic_ribbed_vault'],
        require: ['gothic_fluted_pillar', 'gothic_ribbed_vault']
      },
      {
        name: 'cantor-dialogue', width: 1200, height: 760,
        cfg: { region: 'cathedral', x: 11, z: 8, dialogueSite: 'cathedral-cantor' },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'gothic_fluted_pillar', 'gothic_ribbed_vault'],
        require: ['gothic_fluted_pillar'],
        dialogue: true
      },
      {
        name: 'woodland', width: 1200, height: 760,
        cfg: { region: 'woodland', x: 16, z: 20, clock: { minute: 1080, phase: 'dusk', weather: 'clear' } },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'hollowwood_gnarled_tree', 'graveyard_headstone', 'ruined_causeway_arch'],
        require: ['hollowwood_gnarled_tree', 'graveyard_headstone', 'ruined_causeway_arch']
      },
      {
        name: 'garden', width: 1200, height: 760,
        cfg: { region: 'garden', x: 12, z: 15, clock: { minute: 660, phase: 'day', weather: 'clear' } },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant'],
        require: []
      },
      {
        name: 'hall', width: 1200, height: 760,
        cfg: { region: 'hall', x: 9, z: 11 },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'gothic_fluted_pillar', 'gothic_wall_lancet', 'gothic_floor_tile', 'gothic_lantern_post', 'bone-archivist', 'dawn-custodian', 'veiled-oracle', 'ember-warden', 'iron-pilgrim', 'mirror-sage', 'silent-conductor'],
        require: ['gothic_fluted_pillar', 'gothic_wall_lancet']
      },
      {
        name: 'archive', width: 1200, height: 760,
        cfg: { region: 'archive', x: 8, z: 10 },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'archive_bookshelf', 'archive_lectern', 'bone-archivist', 'mirror-sage'],
        require: ['archive_bookshelf', 'archive_lectern']
      },
      {
        name: 'crypt', width: 1200, height: 760,
        cfg: { region: 'crypt', x: 9, z: 11 },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'catacomb_sarcophagus', 'catacomb_ritual_brazier', 'ember-warden', 'silent-conductor'],
        require: ['catacomb_sarcophagus', 'catacomb_ritual_brazier']
      },
      {
        name: 'ritual-void-serpent', width: 1200, height: 760,
        cfg: { kind: 'ritual', art: 'void-serpent', elapsed: 0.92, stage: 0 },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'hollow-initiate', 'void-serpent', 'bone-moth_rank5', 'ritual_dais_floor'],
        require: ['void-serpent', 'ritual_dais_floor']
      },
      {
        name: 'ritual-storm-phoenix', width: 1200, height: 760,
        cfg: { kind: 'ritual', art: 'storm-phoenix', elapsed: 0.92, stage: 1 },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'veiled-sentinel', 'storm-phoenix', 'bone-moth_rank5', 'ritual_dais_floor'],
        require: ['storm-phoenix', 'ritual_dais_floor']
      },
      {
        name: 'ritual-squad-4p', width: 1200, height: 760,
        cfg: { kind: 'ritual', squad: true, art: 'sun-crown', elapsed: 0.92, stage: 2 },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'keeper-of-the-threshold', 'sun-crown', 'bone-moth_rank5', 'lantern-wisp_rank3', 'grave-raven_rank5', 'ritual_dais_floor'],
        require: ['sun-crown', 'ritual_dais_floor']
      },
      {
        name: 'four-account-exploration', width:1200, height:760,
        cfg:{region:'cathedral',x:11,z:16,peers:[{id:1,x:10,z:15},{id:2,x:12,z:15},{id:3,x:11,z:13}]},
        models:['returned-ash','returned-ash-low','returned-crimson','returned-verdant','gothic_fluted_pillar','gothic_ribbed_vault'],
        require:['returned-crimson','gothic_fluted_pillar'],remote:3
      },
      {
        name: 'cathedral-narrow', width: 430, height: 844,
        cfg: { region: 'cathedral', x: 11, z: 16 },
        models: ['returned-ash', 'returned-ash-low', 'returned-crimson', 'returned-verdant', 'gothic_fluted_pillar', 'gothic_ribbed_vault'],
        require: ['gothic_fluted_pillar']
      }
    ];

    const shots = [];
    for (const s of SCENES) {
      if (SCENE_FILTER && !SCENE_FILTER.has(s.name)) continue;
      await call('Emulation.setDeviceMetricsOverride', {
        width: s.width, height: s.height, deviceScaleFactor: 1, mobile: s.width < 600
      });
      await ensureModels(s.models);
      await evalJs(`window.__setupScene(${JSON.stringify(s.cfg)})`);
      let info = {};
      for (let i = 0; i < 80; i++) {
        if (s.cfg.kind === 'ritual' && s.cfg.art && i % 6 === 0) {
          await evalJs(`window.__renderer.animate(7, ${s.cfg.elapsed ?? 0.90}); true`);
        }
        await delay(120);
        info = await evalJs('({...document.getElementById("scene").dataset})');
        const loadedIds = (info.assetIds || '').split(',');
        const reqOk = s.require.every(k => loadedIds.includes(k));
        const diagOk = !s.dialogue || info.dialogueShot === 'two-shot';
        if (info.renderer === 'webgl' && +info.skinnedActors > 0 && reqOk && diagOk && !info.assetError) break;
      }
      if (s.cfg.kind === 'ritual' && s.cfg.art) {
        if(s.shot){await evalJs(`window.__captureAt=null;window.__renderer.animate(7, ${Math.max(0,s.cfg.elapsed-.25)});window.__shotStart=performance.now();true`);await delay(250);await evalJs('window.__captureAt=window.__shotStart+250;true');await delay(300);}else{await evalJs(`window.__renderer.animate(7, ${s.cfg.elapsed ?? 0.92}); true`);await delay(220);}
      } else {
        await delay(350);
      }
      info = await evalJs('({...document.getElementById("scene").dataset})');
      assert.equal(info.renderer,'webgl',s.name+' renderer');
      assert(+info.skinnedActors>0,s.name+' skinned actors');
      assert(s.require.every(k=>(info.assetIds||'').split(',').includes(k)),s.name+' required models: '+info.assetIds);
      assert(!info.assetError,s.name+' asset error '+info.assetError);
      if(s.architecture)assert.equal(info.arenaArchitecture,s.architecture);if(s.dialogue)assert.equal(info.dialogueShot,'two-shot');if(s.shot)assert.equal(info.duelShot,s.shot,s.name+' shot');
      if(s.remote!==undefined)assert.equal(+info.remotePlayers,s.remote,'Four-account exploration visibility');
      if(s.cfg.adaptive){const p=JSON.parse(info.ritualSeats),e=JSON.parse(info.ritualFoeSeats);assert.equal(p.length,s.cfg.adaptive);const live=s.cfg.directed?[s.cfg.directed.enemy,...s.cfg.directed.adds].filter(f=>f.hp>0).length:s.cfg.adaptive;assert.equal(e.length,live);assert.equal(new Set(p.map(a=>a.join(','))).size,p.length);assert.equal(new Set(e.map(a=>a.join(','))).size,e.length);assert(+info.skinnedActors>=s.cfg.adaptive+live,s.name+' all models skinned');}
      if(s.cfg.squad)assert.equal(new Set(JSON.parse(info.ritualSeats).map(p=>p[0])).size,4,'Four distinct ritual positions');
      const png = await call('Page.captureScreenshot', { format: 'png', fromSurface: true });
      const bytes = Buffer.from(png.data, 'base64');
      assert(bytes.length > 2000, s.name + ' empty capture');
      fs.writeFileSync(path.join(OUT_DIR, s.name + '.png'), bytes);
      shots.push({ name: s.name, width: s.width, height: s.height, bytes: bytes.length, ...info });
      console.log(`[CAPTURE] ${s.name} (${s.width}x${s.height}) tris=${info.assetTriangles} draws=${info.drawCalls} shadow=${info.shadowDraws} skinned=${info.skinnedActors} err=${info.assetError || 'none'}`);
    }

    fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(shots, null, 2));
    assert.deepEqual(errors, [], 'Runtime errors: ' + errors.join('\n'));
    ws.close();
    console.log(`Captured ${shots.length} live WebGL scenes to ${OUT_DIR}`);
  } finally {
    chrome.kill();
    try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
  }
})().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
