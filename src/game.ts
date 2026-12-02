// @ts-nocheck
const W = 360, H = 640, TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const hash = (x, y, s = 0) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
const fmt = (t) => { t = Math.floor(t); return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };

const ET = {
  walker: { hp: 16, sp: 42, dmg: 7, r: 9, xp: 1, col: '#6f9440', dk: '#3d5a1f' },
  runner: { hp: 9, sp: 92, dmg: 5, r: 7, xp: 1, col: '#c2693f', dk: '#7a3a1f' },
  tank: { hp: 110, sp: 28, dmg: 14, r: 15, xp: 6, col: '#7d6b92', dk: '#463a57' },
  spitter: { hp: 22, sp: 38, dmg: 0, r: 9, xp: 3, col: '#cdb64a', dk: '#7d6d1c' },
  boss: { hp: 1400, sp: 34, dmg: 22, r: 28, xp: 40, col: '#b03a3a', dk: '#5e1717' },
};

const WEAPONS = {
  pistola: { name: 'Pistola de tuercas', col: '#ffd45e', d: ['Dispara al enemigo más cercano.', '+daño y cadencia.', '+1 disparo.', 'Las balas atraviesan 1 enemigo.', '+1 disparo y mucho más daño.'] },
  escopeta: { name: 'Escopeta recortada', col: '#ff8a4c', d: ['Ráfaga corta de perdigones.', '+perdigones.', '+daño y cadencia.', '+perdigones.', 'Ráfaga devastadora.'] },
  cuchillas: { name: 'Cuchillas de chatarra', col: '#cfd8dc', d: ['2 cuchillas giran a tu alrededor.', '+1 cuchilla.', '+daño y radio.', '+1 cuchilla.', '+velocidad, +daño.'] },
  granada: { name: 'Granadas caseras', col: '#8fd16a', d: ['Lanza una granada explosiva.', '+radio de explosión.', '+daño.', '+1 granada.', 'Explosión enorme.'] },
  tesla: { name: 'Bobina Tesla', col: '#7fe3ff', d: ['Rayo que salta entre enemigos.', '+saltos.', '+daño.', '+saltos y alcance.', 'Tormenta eléctrica.'] },
  fuego: { name: 'Cóctel molotov', col: '#ff5a3c', d: ['Charco de fuego en el suelo.', '+tamaño.', '+duración.', '+daño.', 'Infierno.'] },
};
const PASSIVES = {
  vigor: { name: 'Vigor', col: '#e0525e', d: '+25 vida máxima y te cura.' },
  botas: { name: 'Botas rotas', col: '#c9a36a', d: '+10% velocidad.' },
  polvora: { name: 'Pólvora', col: '#f2b134', d: '+15% de daño.' },
  iman: { name: 'Imán', col: '#8d7bff', d: '+40% radio de recogida.' },
  recarga: { name: 'Recarga rápida', col: '#5ad0c0', d: '-8% de enfriamiento.' },
  regen: { name: 'Kit de reparación', col: '#7ad07a', d: '+0.6 vida por segundo.' },
};

export function startGame(canvas, initial, onSave) {
  const ctx = canvas.getContext('2d');
  let sx = 1, sy = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.max(2, Math.round(r.width * dpr));
    canvas.height = Math.max(2, Math.round(r.height * dpr));
    sx = canvas.width / W; sy = canvas.height / H;
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(canvas);

  const save = { best: 0, bestKills: 0, runs: 0, ...(initial || {}) };
  let best = save.best;

  let state = 'menu';
  let S;
  const joy = { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };
  const keys = {};
  let menuT = 0, deadAt = 0;

  function newRun() {
    S = {
      t: 0, kills: 0, xp: 0, lvl: 1, shake: 0, banner: '', bannerT: 0,
      p: { x: 0, y: 0, vx: 0, vy: 0, hp: 100, maxhp: 100, r: 10, ax: 1, ay: 0, fa: 0, hurt: 0, rec: 0, dust: 0, walk: 0 },
      cam: { x: 0, y: 0 }, freeze: 0, hurtFlash: 0, xpFlash: 0, luT: 0, decals: [],
      mods: { dmg: 1, speed: 1, magnet: 1, cd: 1, regen: 0 },
      lv: { pistola: 1 }, pl: {},
      wt: {}, blade: 0,
      enemies: [], bullets: [], ebullets: [], gems: [], picks: [], pools: [], nades: [], fx: [], floats: [], parts: [], bolts: [],
      spawnAcc: 0, nextBoss: 90, bossN: 0, nextSwarm: 40, choices: [], paused: false,
    };
  }
  newRun();

  function dmgMul() { return S.mods.dmg; }
  function cdMul() { return S.mods.cd; }

  function xpNeed(l) { return 4 + l * 3 + Math.floor(l * l / 6); }

  function addFloat(x, y, text, col, big) {
    if (S.floats.length > 45) return;
    S.floats.push({ x, y, text, col: col || '#fff', life: 0.7, big });
  }
  function burst(x, y, col, n, sp = 90) {
    for (let i = 0; i < n && S.parts.length < 260; i++) {
      const a = rnd(0, TAU), v = rnd(sp * 0.3, sp);
      S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(0.25, 0.55), col, s: rnd(1.5, 3) });
    }
  }

  function spawnEnemy(type, x, y) {
    const T = ET[type];
    const k = 1 + S.t / 100;
    const hpm = type === 'boss' ? 1 + S.bossN * 0.9 : k;
    S.enemies.push({ type, x, y, hp: T.hp * hpm, maxhp: T.hp * hpm, r: T.r, sp: T.sp * rnd(0.92, 1.08), kx: 0, ky: 0, flash: 0, vx: 0, vy: 0, age: 0, sq: 0, cd: 0, bc: 0, shoot: rnd(1, 2.5), ph: rnd(0, TAU) });
  }
  function spawnRing() {
    const a = rnd(0, TAU), d = 400;
    return [S.p.x + Math.cos(a) * d, S.p.y + Math.sin(a) * d];
  }
  function pickType() {
    const t = S.t, pool = [['walker', 10]];
    if (t > 15) pool.push(['runner', 4 + t / 60]);
    if (t > 40) pool.push(['spitter', 2 + t / 120]);
    if (t > 55) pool.push(['tank', 1.2 + t / 90]);
    let tot = 0; pool.forEach(p => tot += p[1]);
    let r = Math.random() * tot;
    for (const p of pool) { r -= p[1]; if (r <= 0) return p[0]; }
    return 'walker';
  }

  function damageEnemy(e, d, kx = 0, ky = 0) {
    if (e.hp <= 0) return;
    d *= dmgMul();
    const crit = Math.random() < 0.12; if (crit) d *= 2;
    e.hp -= d; e.flash = 0.09; e.sq = 1;
    const m = e.type === 'boss' ? 0.15 : e.type === 'tank' ? 0.5 : 1;
    e.kx += kx * m; e.ky += ky * m;
    addFloat(e.x + rnd(-6, 6), e.y - e.r, Math.round(d), crit ? '#ffd23f' : '#fff6d0', crit);
    for (let i = 0; i < (crit ? 5 : 2); i++) { const a = rnd(0, TAU); S.parts.push({ x: e.x, y: e.y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, life: 0.2, col: crit ? '#ffd23f' : '#fff', s: 2 }); }
    if (crit) S.shake = Math.max(S.shake, 0.05);
    if (e.hp <= 0) killEnemy(e);
  }
  function killEnemy(e) {
    e.dead = true; S.kills++;
    if (S.decals.length < 70) S.decals.push({ x: e.x, y: e.y, r: e.r * rnd(0.8, 1.4), col: ET[e.type].dk, life: 9 });
    if (e.type === 'boss') S.freeze = 0.25;
    const T = ET[e.type];
    { const a = rnd(0, TAU); S.gems.push({ x: e.x, y: e.y, v: T.xp, fly: false, sp: 60, px: Math.cos(a) * 60, py: Math.sin(a) * 60 }); }
    if (e.type === 'boss') {
      S.picks.push({ x: e.x + 14, y: e.y, kind: 'heal' });
      for (let i = 0; i < 8; i++) { const a = rnd(0, TAU); S.gems.push({ x: e.x, y: e.y, v: 5, fly: false, sp: 60, px: Math.cos(a) * 140, py: Math.sin(a) * 140 }); }
      S.shake = 0.6; burst(e.x, e.y, '#ff6a4a', 30, 200);
    } else {
      if (Math.random() < (e.type === 'tank' ? 0.1 : 0.012)) S.picks.push({ x: e.x, y: e.y, kind: 'heal' });
      burst(e.x, e.y, T.col, 9, 110);
    }
  }

  function nearestEnemies(x, y, range, n) {
    const arr = [];
    for (const e of S.enemies) {
      if (e.dead) continue;
      const d = dist(e.x, e.y, x, y);
      if (d < range) arr.push([d, e]);
    }
    arr.sort((a, b) => a[0] - b[0]);
    return arr.slice(0, n).map(a => a[1]);
  }

  function explode(x, y, r, d) {
    S.fx.push({ kind: 'boom', x, y, r, life: 0.35, max: 0.35 });
    S.shake = Math.max(S.shake, 0.18);
    for (const e of S.enemies) {
      if (e.dead) continue;
      const dd = dist(e.x, e.y, x, y);
      if (dd < r + e.r) { const a = Math.atan2(e.y - y, e.x - x); damageEnemy(e, d, Math.cos(a) * 160, Math.sin(a) * 160); }
    }
    burst(x, y, '#ffb347', 14, 160);
  }

  function updateWeapons(dt) {
    const p = S.p, L = S.lv;
    const tick = (id, cd) => { S.wt[id] = (S.wt[id] ?? 0.2) - dt; if (S.wt[id] <= 0) { S.wt[id] = cd * cdMul(); return true; } return false; };
    if (L.pistola) {
      const l = L.pistola;
      if (tick('pistola', 0.55 * (1 - 0.09 * (l - 1)))) {
        const shots = l >= 5 ? 4 : l >= 3 ? 2 + (l >= 4 ? 0 : 0) : 1;
        const ns = nearestEnemies(p.x, p.y, 330, shots);
        if (ns.length) for (let i = 0; i < shots; i++) {
          const t = ns[i % ns.length];
          const a = Math.atan2(t.y - p.y, t.x - p.x) + (i - (shots - 1) / 2) * 0.1;
          S.bullets.push({ x: p.x, y: p.y, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440, life: 0.9, d: 13 + 3 * (l - 1) + (l >= 5 ? 6 : 0), pierce: l >= 4 ? 1 : 0, r: 3, col: '#ffe48a', hit: [] });
          p.ax = Math.cos(a); p.ay = Math.sin(a); p.rec = 1;
        }
      }
    }
    if (L.escopeta) {
      const l = L.escopeta;
      if (tick('escopeta', 1.5 - 0.1 * (l - 1))) {
        const ns = nearestEnemies(p.x, p.y, 200, 1);
        if (ns.length) {
          const t = ns[0], base = Math.atan2(t.y - p.y, t.x - p.x), n = 4 + l;
          for (let i = 0; i < n; i++) {
            const a = base + rnd(-0.32, 0.32), v = rnd(360, 440);
            S.bullets.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.3, d: 7 + 2 * l, pierce: 0, r: 3, col: '#ff9d5c', hit: [] });
          }
          p.ax = Math.cos(base); p.ay = Math.sin(base); p.rec = 1; S.shake = Math.max(S.shake, 0.08); S.p.vx -= Math.cos(base) * 25; S.p.vy -= Math.sin(base) * 25;
        }
      }
    }
    if (L.cuchillas) {
      const l = L.cuchillas, n = l >= 4 ? 4 + (l >= 5 ? 1 : 0) : l >= 2 ? 2 + (l >= 2 ? 1 : 0) + 0 : 2;
      const cnt = [2, 3, 3, 4, 5][l - 1], rad = 52 + 4 * l;
      S.blade += dt * (2.6 + 0.35 * l);
      for (let k = 0; k < cnt; k++) {
        const a = S.blade + k * TAU / cnt, bx = p.x + Math.cos(a) * rad, by = p.y + Math.sin(a) * rad;
        S.fx.push({ kind: 'blade', x: bx, y: by, life: 0.001, a });
        for (const e of S.enemies) {
          if (e.dead || e.bc > 0) continue;
          if (dist(e.x, e.y, bx, by) < e.r + 9) { e.bc = 0.4; damageEnemy(e, 8 + 2.2 * l, Math.cos(a + 1.57) * 120, Math.sin(a + 1.57) * 120); }
        }
      }
    }
    if (L.granada) {
      const l = L.granada;
      if (tick('granada', 2.3 - 0.2 * (l - 1))) {
        const cnt = l >= 4 ? 2 : 1;
        const ns = nearestEnemies(p.x, p.y, 260, 12);
        for (let i = 0; i < cnt; i++) {
          let tx, ty;
          if (ns.length) { const t = ns[Math.floor(Math.random() * ns.length)]; tx = t.x; ty = t.y; } else { const a = rnd(0, TAU); tx = p.x + Math.cos(a) * 120; ty = p.y + Math.sin(a) * 120; }
          S.nades.push({ sx: p.x, sy: p.y, tx, ty, t: 0, dur: 0.7, r: 48 + 9 * (l - 1) + (l >= 5 ? 14 : 0), d: 30 + 10 * l });
        }
      }
    }
    if (L.tesla) {
      const l = L.tesla;
      if (tick('tesla', 1.7 - 0.12 * (l - 1))) {
        const first = nearestEnemies(p.x, p.y, 200 + (l >= 4 ? 40 : 0), 1)[0];
        if (first) {
          const hits = [first]; let cx = p.x, cy = p.y, cur = first;
          const jumps = 2 + l + (l >= 4 ? 1 : 0);
          for (let i = 0; i < jumps && cur; i++) {
            S.bolts.push({ x1: cx, y1: cy, x2: cur.x, y2: cur.y, life: 0.16 });
            damageEnemy(cur, 14 + 4 * l);
            cx = cur.x; cy = cur.y;
            let nx = null, nd = 130;
            for (const e of S.enemies) { if (e.dead || hits.includes(e)) continue; const d = dist(e.x, e.y, cx, cy); if (d < nd) { nd = d; nx = e; } }
            if (nx) hits.push(nx);
            cur = nx;
          }
        }
      }
    }
    if (L.fuego) {
      const l = L.fuego;
      if (tick('fuego', 3.1 - 0.25 * (l - 1))) {
        const ns = nearestEnemies(p.x, p.y, 260, 10);
        let tx, ty;
        if (ns.length) { const t = ns[Math.floor(Math.random() * ns.length)]; tx = t.x; ty = t.y; } else { const a = rnd(0, TAU); tx = p.x + Math.cos(a) * 110; ty = p.y + Math.sin(a) * 110; }
        S.pools.push({ x: tx, y: ty, r: 34 + 6 * l, life: 3 + 0.5 * l + (l >= 3 ? 0.6 : 0), tick: 0, d: 5 + 1.8 * l + (l >= 4 ? 3 : 0), delay: 0.35 });
      }
    }
  }

  function buildGrid() {
    const g = new Map();
    for (const e of S.enemies) { if (e.dead) continue; const k = Math.floor(e.x / 40) * 100003 + Math.floor(e.y / 40); let c = g.get(k); if (!c) { c = []; g.set(k, c); } c.push(e); }
    return g;
  }
  function near(g, x, y, fn) {
    const cx = Math.floor(x / 40), cy = Math.floor(y / 40);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const c = g.get((cx + i) * 100003 + (cy + j)); if (c) for (const e of c) fn(e); }
  }

  function update(dt) {
    const p = S.p, m = S.mods;
    S.t += dt;
    // input
    let ix = 0, iy = 0;
    if (joy.on) { ix = joy.dx; iy = joy.dy; }
    else {
      ix = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
      iy = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
      const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
    }
    const sp = 112 * m.speed, moving = ix || iy;
    const k = 1 - Math.exp(-dt * (moving ? 13 : 9));
    p.vx += (ix * sp - p.vx) * k; p.vy += (iy * sp - p.vy) * k;
    p.x += p.vx * dt; p.y += p.vy * dt;
    const spd = Math.hypot(p.vx, p.vy);
    if (moving) { const l = Math.hypot(ix, iy); p.ax = ix / l; p.ay = iy / l; }
    // facing: toward nearest enemy if close, else movement
    let ta = Math.atan2(p.ay, p.ax);
    let nd = 190, ne = null;
    for (const e of S.enemies) { if (e.dead) continue; const d = dist(e.x, e.y, p.x, p.y); if (d < nd) { nd = d; ne = e; } }
    if (ne) ta = Math.atan2(ne.y - p.y, ne.x - p.x);
    let da = ta - p.fa; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
    p.fa += da * (1 - Math.exp(-dt * 16));
    p.rec = Math.max(0, p.rec - dt * 9);
    p.walk += spd * dt * 0.12;
    p.dust -= dt;
    if (spd > 40 && p.dust <= 0) { p.dust = 0.11; S.parts.push({ x: p.x - p.vx * 0.05, y: p.y + 8, vx: -p.vx * 0.15, vy: -8, life: 0.4, col: 'rgba(200,170,120,0.6)', s: 3 }); }
    // camera
    const lk = 1 - Math.exp(-dt * 6);
    S.cam.x += (p.x + p.vx * 0.3 - S.cam.x) * lk; S.cam.y += (p.y + p.vy * 0.3 - S.cam.y) * lk;
    S.hurtFlash = Math.max(0, S.hurtFlash - dt * 2.5); S.xpFlash = Math.max(0, S.xpFlash - dt * 3);
    p.hurt = Math.max(0, p.hurt - dt);
    p.hp = Math.min(p.maxhp, p.hp + m.regen * dt);
    S.shake = Math.max(0, S.shake - dt);
    S.bannerT = Math.max(0, S.bannerT - dt);

    // spawns
    const rate = 1.8 + S.t * 0.035;
    S.spawnAcc += rate * dt;
    while (S.spawnAcc >= 1) {
      S.spawnAcc -= 1;
      if (S.enemies.length < 210) { const [x, y] = spawnRing(); spawnEnemy(pickType(), x, y); }
    }
    if (S.t >= S.nextSwarm) {
      S.nextSwarm += 45;
      S.banner = '¡HORDA!'; S.bannerT = 2;
      const a0 = rnd(0, TAU), n = 18 + Math.floor(S.t / 20);
      for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; spawnEnemy('runner', p.x + Math.cos(a) * 380, p.y + Math.sin(a) * 380); }
    }
    if (S.t >= S.nextBoss) {
      S.nextBoss += 90; S.banner = '¡EL COLOSO!'; S.bannerT = 2.5;
      const [x, y] = spawnRing(); spawnEnemy('boss', x, y); S.bossN++;
    }

    updateWeapons(dt);

    // enemies
    for (const e of S.enemies) {
      if (e.dead) continue;
      e.flash = Math.max(0, e.flash - dt); e.bc = Math.max(0, e.bc - dt); e.cd = Math.max(0, e.cd - dt);
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      let mv = e.sp;
      if (e.type === 'spitter') {
        if (d < 170) mv = -e.sp * 0.6; else if (d < 210) mv = 0;
        e.shoot -= dt;
        if (e.shoot <= 0 && d < 300) { e.shoot = 2.2; S.ebullets.push({ x: e.x, y: e.y, vx: dx / d * 150, vy: dy / d * 150, life: 3, d: 8 }); }
      }
      e.age += dt; e.sq = Math.max(0, e.sq - dt * 7);
      const wob = Math.sin(S.t * 3 + e.ph) * 0.35 * (e.type === 'runner' ? 0.6 : 1);
      const tvx = (dx / d * mv) + (-dy / d * mv * wob), tvy = (dy / d * mv) + (dx / d * mv * wob);
      const ek = 1 - Math.exp(-dt * 7);
      e.vx += (tvx - e.vx) * ek; e.vy += (tvy - e.vy) * ek;
      e.x += e.vx * dt + e.kx * dt; e.y += e.vy * dt + e.ky * dt;
      const kd = Math.pow(0.03, dt); e.kx *= kd; e.ky *= kd;
      if (ET[e.type].dmg && d < e.r + p.r && e.cd <= 0) { e.cd = 0.8; hurtPlayer(ET[e.type].dmg); }
    }
    // separation
    const grid = buildGrid();
    for (const e of S.enemies) {
      if (e.dead) continue;
      near(grid, e.x, e.y, o => {
        if (o === e) return;
        const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), min = (e.r + o.r) * 0.85;
        if (d < min && d > 0.01) { const f = (min - d) * 0.5; e.x += dx / d * f * 0.35; e.y += dy / d * f * 0.35; }
      });
    }
    // bullets
    for (const b of S.bullets) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      near(grid, b.x, b.y, e => {
        if (b.life <= 0 || e.dead || b.hit.includes(e)) return;
        if (dist(e.x, e.y, b.x, b.y) < e.r + b.r) {
          b.hit.push(e); damageEnemy(e, b.d, b.vx * 0.5, b.vy * 0.5);
          if (b.pierce > 0) b.pierce--; else b.life = 0;
        }
      });
    }
    S.bullets = S.bullets.filter(b => b.life > 0);
    for (const b of S.ebullets) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (dist(b.x, b.y, p.x, p.y) < p.r + 4) { b.life = 0; hurtPlayer(b.d); }
    }
    S.ebullets = S.ebullets.filter(b => b.life > 0);
    // grenades
    for (const n of S.nades) {
      n.t += dt;
      if (n.t >= n.dur) { n.done = true; explode(n.tx, n.ty, n.r, n.d); }
    }
    S.nades = S.nades.filter(n => !n.done);
    // pools
    for (const f of S.pools) {
      if (f.delay > 0) { f.delay -= dt; continue; }
      f.life -= dt; f.tick -= dt;
      if (f.tick <= 0) {
        f.tick = 0.3;
        for (const e of S.enemies) if (!e.dead && dist(e.x, e.y, f.x, f.y) < f.r + e.r * 0.5) damageEnemy(e, f.d);
      }
      if (Math.random() < 0.3) S.parts.push({ x: f.x + rnd(-f.r, f.r) * 0.7, y: f.y + rnd(-f.r, f.r) * 0.5, vx: 0, vy: -30, life: 0.4, col: '#ff9a3c', s: 2.5 });
    }
    S.pools = S.pools.filter(f => f.life > 0);
    S.enemies = S.enemies.filter(e => !e.dead);
    // gems
    const mag = 70 * m.magnet;
    for (const g of S.gems) {
      const d = dist(g.x, g.y, p.x, p.y);
      g.x += (g.px || 0) * dt; g.y += (g.py || 0) * dt; const pk = Math.pow(0.02, dt); g.px = (g.px || 0) * pk; g.py = (g.py || 0) * pk;
      if (d < mag) g.fly = true;
      if (g.fly) { g.sp = Math.min(520, (g.sp || 60) + 1100 * dt); const a = Math.atan2(p.y - g.y, p.x - g.x); g.x += Math.cos(a) * g.sp * dt; g.y += Math.sin(a) * g.sp * dt; }
      if (d < p.r + 6) { g.got = true; S.xp += g.v; S.xpFlash = 1; S.parts.push({ x: p.x, y: p.y - 4, vx: 0, vy: -40, life: 0.25, col: '#8fe8ff', s: 3 }); }
    }
    S.gems = S.gems.filter(g => !g.got);
    if (S.gems.length > 400) S.gems.splice(0, S.gems.length - 400);
    for (const k of S.picks) {
      if (dist(k.x, k.y, p.x, p.y) < p.r + 8) { k.got = true; p.hp = Math.min(p.maxhp, p.hp + 30); addFloat(p.x, p.y - 14, '+30', '#7be07b'); }
    }
    S.picks = S.picks.filter(k => !k.got);
    // fx
    for (const d of S.decals) d.life -= dt; S.decals = S.decals.filter(d => d.life > 0);
    for (const f of S.fx) f.life -= dt; S.fx = S.fx.filter(f => f.life > 0);
    for (const f of S.floats) { f.life -= dt; f.y -= 28 * dt; } S.floats = S.floats.filter(f => f.life > 0);
    for (const q of S.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.92; q.vy *= 0.92; } S.parts = S.parts.filter(q => q.life > 0);
    for (const b of S.bolts) b.life -= dt; S.bolts = S.bolts.filter(b => b.life > 0);

    if (S.xp >= xpNeed(S.lvl)) { S.xp -= xpNeed(S.lvl); S.lvl++; openLevelUp(); }
    if (p.hp <= 0) {
      state = 'dead'; deadAt = performance.now(); joy.on = false;
      save.runs++; if (S.t > best) { best = S.t; save.best = best; } if (S.kills > save.bestKills) save.bestKills = S.kills; if (onSave) onSave({ ...save });
    }
  }

  function hurtPlayer(d) {
    const p = S.p; if (p.hurt > 0.12) return; p.hp -= d; p.hurt = 0.25; S.hurtFlash = 1; S.freeze = Math.max(S.freeze, 0.05); S.shake = Math.max(S.shake, 0.12);
    burst(p.x, p.y, '#ff4a4a', 5, 90);
  }

  function openLevelUp() {
    const opts = [];
    for (const id in WEAPONS) { const l = S.lv[id] || 0; if (l < 5) opts.push({ kind: 'w', id, lvl: l + 1 }); }
    for (const id in PASSIVES) { const l = S.pl[id] || 0; if (l < 5) opts.push({ kind: 'p', id, lvl: l + 1 }); }
    opts.sort(() => Math.random() - 0.5);
    // prefer owned weapons a bit
    const owned = opts.filter(o => o.kind === 'w' && S.lv[o.id]);
    let ch = opts.slice(0, 3);
    if (owned.length && !ch.some(o => o.kind === 'w' && S.lv[o.id]) && Math.random() < 0.7) ch[2] = owned[0];
    if (!ch.length) ch = [{ kind: 'h', id: 'heal', lvl: 1 }];
    S.choices = ch; state = 'levelup'; S.luT = 0; S.freeze = 0; joy.on = false; joy.dx = joy.dy = 0;
  }
  function applyChoice(o) {
    if (o.kind === 'w') S.lv[o.id] = o.lvl;
    else if (o.kind === 'p') {
      S.pl[o.id] = o.lvl; const m = S.mods, p = S.p;
      if (o.id === 'vigor') { p.maxhp += 25; p.hp = Math.min(p.maxhp, p.hp + 25); }
      if (o.id === 'botas') m.speed += 0.1;
      if (o.id === 'polvora') m.dmg += 0.15;
      if (o.id === 'iman') m.magnet += 0.4;
      if (o.id === 'recarga') m.cd *= 0.92;
      if (o.id === 'regen') m.regen += 0.6;
    } else S.p.hp = S.p.maxhp;
    state = 'play';
  }

  // ---------- drawing ----------
  let vign = null;
  function makeVignette() {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); const g = x.createRadialGradient(W / 2, H / 2, 150, W / 2, H / 2, 420);
    g.addColorStop(0, 'rgba(20,10,0,0)'); g.addColorStop(1, 'rgba(20,8,0,0.6)');
    x.fillStyle = g; x.fillRect(0, 0, W, H); return c;
  }
  vign = makeVignette();

  function drawGround(cx, cy) {
    ctx.fillStyle = '#4a3a2b'; ctx.fillRect(0, 0, W, H);
    const C = 80;
    const x0 = Math.floor(cx / C) - 1, x1 = Math.floor((cx + W) / C) + 1, y0 = Math.floor(cy / C) - 1, y1 = Math.floor((cy + H) / C) + 1;
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) {
      const h = hash(i, j), px = i * C - cx, py = j * C - cy;
      ctx.fillStyle = h < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,220,160,0.035)';
      if (h > 0.25 && h < 0.75) ctx.fillRect(px, py, C, C);
      const ox = hash(i, j, 1) * (C - 20) + 10, oy = hash(i, j, 2) * (C - 20) + 10, k = hash(i, j, 3);
      if (k < 0.16) { ctx.fillStyle = '#5d4d3c'; ctx.beginPath(); ctx.ellipse(px + ox, py + oy, 9, 6, 0.3, 0, TAU); ctx.fill(); ctx.fillStyle = '#6e5d49'; ctx.beginPath(); ctx.ellipse(px + ox - 2, py + oy - 2, 5, 3, 0.3, 0, TAU); ctx.fill(); }
      else if (k < 0.3) { ctx.strokeStyle = 'rgba(20,10,0,0.45)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px + ox, py + oy); ctx.lineTo(px + ox + 14, py + oy + 6); ctx.lineTo(px + ox + 22, py + oy + 2); ctx.moveTo(px + ox + 14, py + oy + 6); ctx.lineTo(px + ox + 18, py + oy + 16); ctx.stroke(); }
      else if (k < 0.38) { ctx.strokeStyle = '#cfc3a8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + ox, py + oy); ctx.lineTo(px + ox + 10, py + oy + 3); ctx.moveTo(px + ox + 2, py + oy + 5); ctx.lineTo(px + ox + 9, py + oy - 2); ctx.stroke(); }
      else if (k < 0.45) { ctx.strokeStyle = '#7d7a3a'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let q = -1; q <= 1; q++) { ctx.moveTo(px + ox, py + oy); ctx.lineTo(px + ox + q * 4, py + oy - 9); } ctx.stroke(); }
      else if (k < 0.48) { ctx.fillStyle = '#7a3d22'; ctx.fillRect(px + ox, py + oy, 12, 14); ctx.fillStyle = '#9a5230'; ctx.fillRect(px + ox, py + oy + 4, 12, 2); ctx.fillRect(px + ox, py + oy + 9, 12, 2); }
    }
  }

  function shadow(x, y, r) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.7, r, r * 0.5, 0, 0, TAU); ctx.fill(); }

  function drawEnemy(e, cx, cy) {
    const T = ET[e.type], x = e.x - cx, y = e.y - cy;
    if (x < -50 || x > W + 50 || y < -50 || y > H + 50) return;
    shadow(x, y, e.r);
    const sp = Math.min(1, e.age * 5 + 0.25), bob = Math.sin(S.t * 8 + e.ph) * 1.2;
    const sw = 1 + 0.22 * e.sq, sh = 1 - 0.18 * e.sq;
    ctx.save(); ctx.translate(x, y + bob); ctx.scale(sw * sp, sh * sp);
    ctx.fillStyle = e.flash > 0 ? '#ffffff' : T.col;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = e.flash > 0 ? '#ddd' : T.dk; ctx.stroke();
    const a = Math.atan2(S.p.y - e.y, S.p.x - e.x), ex = Math.cos(a) * e.r * 0.35, ey = Math.sin(a) * e.r * 0.35;
    if (e.type === 'tank') { ctx.fillStyle = '#58496b'; ctx.fillRect(-e.r * 0.7, -3, e.r * 1.4, 6); }
    if (e.type === 'boss') { ctx.fillStyle = '#5e1717'; for (let k = 0; k < 8; k++) { const q = k * TAU / 8 + S.t; ctx.beginPath(); ctx.moveTo(Math.cos(q) * e.r, Math.sin(q) * e.r); ctx.lineTo(Math.cos(q + 0.2) * (e.r + 9), Math.sin(q + 0.2) * (e.r + 9)); ctx.lineTo(Math.cos(q + 0.4) * e.r, Math.sin(q + 0.4) * e.r); ctx.fill(); } }
    ctx.fillStyle = e.type === 'spitter' ? '#3cff6a' : '#ff3b2f';
    const er = Math.max(1.8, e.r * 0.17);
    ctx.beginPath(); ctx.arc(ex - e.r * 0.28, ey - 2, er, 0, TAU); ctx.arc(ex + e.r * 0.28, ey - 2, er, 0, TAU); ctx.fill();
    ctx.restore();
    if (e.type === 'boss') { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 24, y - e.r - 12, 48, 5); ctx.fillStyle = '#ff5a4a'; ctx.fillRect(x - 24, y - e.r - 12, 48 * Math.max(0, e.hp / e.maxhp), 5); }
  }

  function drawPlayer(cx, cy) {
    const p = S.p, x = p.x - cx, y = p.y - cy;
    const spd = Math.hypot(p.vx, p.vy), st = Math.min(1, spd / 100);
    const bob = Math.sin(p.walk * 2) * 1.6 * st, sq = 1 + Math.sin(p.walk * 2) * 0.06 * st;
    shadow(x, y, 10);
    ctx.save(); ctx.translate(x, y - Math.abs(bob)); ctx.scale(1 / sq, sq);
    ctx.fillStyle = p.hurt > 0.12 ? '#ff8080' : '#e8a33d';
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#7a4a10'; ctx.stroke();
    ctx.rotate(p.fa); const rc = -4 * p.rec;
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(6 + rc, -2.5, 13, 5);
    if (p.rec > 0.6) { ctx.fillStyle = '#fff2a8'; ctx.beginPath(); ctx.arc(21, 0, 4 * p.rec, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#7fe3ff'; ctx.fillRect(2, -6, 5, 4); ctx.fillRect(2, 2, 5, 4); ctx.restore();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(x - 12, y + 12, 24, 3); ctx.fillStyle = '#5be07b'; ctx.fillRect(x - 12, y + 12, 24 * p.hp / p.maxhp, 3);
  }

  function wpnIcon(id, x, y, lvl, col, size = 22, isP = false) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x, y, size, size);
    ctx.fillStyle = col; ctx.beginPath(); if (isP) ctx.rect(x + 5, y + 5, size - 10, size - 10); else ctx.arc(x + size / 2, y + size / 2, size / 2 - 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#000'; ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lvl, x + size / 2, y + size / 2 + 1);
  }

  function drawWorld() {
    const p = S.p;
    const cam = S.cam || p;
    let cx = cam.x - W / 2, cy = cam.y - H / 2;
    if (S.shake > 0) { cx += rnd(-1, 1) * S.shake * 14; cy += rnd(-1, 1) * S.shake * 14; }
    drawGround(cx, cy);
    for (const d of S.decals) { ctx.globalAlpha = Math.min(0.5, d.life * 0.2); ctx.fillStyle = d.col; ctx.beginPath(); ctx.ellipse(d.x - cx, d.y - cy, d.r * 1.3, d.r * 0.8, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
    for (const f of S.pools) {
      const x = f.x - cx, y = f.y - cy;
      if (f.delay > 0) { ctx.strokeStyle = 'rgba(255,120,60,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, f.r, 0, TAU); ctx.stroke(); continue; }
      const fl = 0.5 + 0.2 * Math.sin(S.t * 12 + f.x);
      ctx.fillStyle = `rgba(255,90,30,${0.35 * fl + 0.2})`; ctx.beginPath(); ctx.ellipse(x, y, f.r, f.r * 0.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,200,80,0.35)'; ctx.beginPath(); ctx.ellipse(x, y, f.r * 0.55, f.r * 0.42, 0, 0, TAU); ctx.fill();
    }
    for (const g of S.gems) { const x = g.x - cx, y = g.y - cy + Math.sin(S.t * 5 + g.x) * 1.5; if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue; ctx.fillStyle = g.v >= 5 ? '#ff9de0' : g.v >= 3 ? '#ffe06a' : '#5ae0ff'; ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 4, y); ctx.fill(); }
    for (const k of S.picks) { const x = k.x - cx, y = k.y - cy; ctx.fillStyle = '#f4f4f0'; ctx.fillRect(x - 7, y - 6, 14, 12); ctx.fillStyle = '#d83a3a'; ctx.fillRect(x - 1.5, y - 4, 3, 8); ctx.fillRect(x - 4, y - 1.5, 8, 3); }
    for (const e of S.enemies) drawEnemy(e, cx, cy);
    for (const n of S.nades) { const t = n.t / n.dur, x = n.sx + (n.tx - n.sx) * t - cx, y = n.sy + (n.ty - n.sy) * t - cy - Math.sin(t * Math.PI) * 40; ctx.fillStyle = '#8fd16a'; ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,100,50,0.35)'; ctx.beginPath(); ctx.arc(n.tx - cx, n.ty - cy, n.r, 0, TAU); ctx.stroke(); }
    for (const b of S.bullets) { ctx.fillStyle = b.col; ctx.beginPath(); ctx.arc(b.x - cx, b.y - cy, b.r, 0, TAU); ctx.fill(); }
    for (const b of S.ebullets) { ctx.fillStyle = '#7bff4a'; ctx.beginPath(); ctx.arc(b.x - cx, b.y - cy, 4, 0, TAU); ctx.fill(); }
    drawPlayer(cx, cy);
    for (const f of S.fx) {
      if (f.kind === 'blade') { ctx.save(); ctx.translate(f.x - cx, f.y - cy); ctx.rotate(f.a * 3); ctx.fillStyle = '#dfe7ea'; ctx.fillRect(-9, -2.5, 18, 5); ctx.fillStyle = '#8a9498'; ctx.fillRect(-9, -2.5, 4, 5); ctx.restore(); }
      else if (f.kind === 'boom') { const t = 1 - f.life / f.max; ctx.fillStyle = `rgba(255,170,60,${0.6 * (1 - t)})`; ctx.beginPath(); ctx.arc(f.x - cx, f.y - cy, f.r * (0.4 + 0.6 * t), 0, TAU); ctx.fill(); ctx.strokeStyle = `rgba(255,240,180,${1 - t})`; ctx.lineWidth = 3; ctx.stroke(); }
    }
    for (const b of S.bolts) { ctx.strokeStyle = '#bff3ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(b.x1 - cx, b.y1 - cy); const n = 4; for (let i = 1; i < n; i++) { const t = i / n; ctx.lineTo(b.x1 + (b.x2 - b.x1) * t - cx + rnd(-6, 6), b.y1 + (b.y2 - b.y1) * t - cy + rnd(-6, 6)); } ctx.lineTo(b.x2 - cx, b.y2 - cy); ctx.stroke(); }
    for (const q of S.parts) { ctx.globalAlpha = Math.min(1, q.life * 3); ctx.fillStyle = q.col; ctx.fillRect(q.x - cx - q.s / 2, q.y - cy - q.s / 2, q.s, q.s); } ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of S.floats) { ctx.globalAlpha = Math.min(1, f.life * 3); ctx.fillStyle = f.col; const sz = (f.big ? 16 : 11) * (1 + Math.max(0, f.life - 0.55) * 4); ctx.font = `bold ${sz}px system-ui, sans-serif`; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.strokeText(f.text, f.x - cx, f.y - cy); ctx.fillText(f.text, f.x - cx, f.y - cy); } ctx.globalAlpha = 1;
    // dust tint + vignette
    ctx.drawImage(vign, 0, 0, W, H);
    if (S.hurtFlash > 0) { ctx.fillStyle = `rgba(220,20,20,${0.28 * S.hurtFlash})`; ctx.fillRect(0, 0, W, H); }
    if (S.p.hp < S.p.maxhp * 0.3) { ctx.fillStyle = `rgba(200,0,0,${0.12 + 0.08 * Math.sin(S.t * 8)})`; ctx.fillRect(0, 0, W, H); }
  }

  function txt(s, x, y, size, col, align = 'center', weight = 'bold') {
    ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = col; ctx.fillText(s, x, y);
  }
  function button(x, y, w, h, label, col = '#e8a33d') {
    ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
    txt(label, x + w / 2, y + h / 2 + 1, 18, '#241505');
  }

  const BTN = { x: 80, y: 430, w: 200, h: 54 };
  const PAUSE = { x: W - 40, y: 24, w: 30, h: 30 };

  function drawHUD() {
    const need = xpNeed(S.lvl);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, 10);
    ctx.fillStyle = S.xpFlash > 0 ? '#bff4ff' : '#4fd2ff'; ctx.fillRect(0, 0, W * S.xp / need, 10 + S.xpFlash * 2);
    txt('NIV ' + S.lvl, 8, 5.5, 9, '#fff', 'left');
    txt(fmt(S.t), W / 2, 30, 22, '#fff4d6');
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(10, 20, 100, 10); ctx.fillStyle = '#c0392b'; ctx.fillRect(10, 20, 100, 10); ctx.fillStyle = '#5be07b'; ctx.fillRect(10, 20, 100 * Math.max(0, S.p.hp) / S.p.maxhp, 10);
    txt(Math.ceil(S.p.hp) + '/' + S.p.maxhp, 60, 25.5, 9, '#fff');
    txt('☠ ' + S.kills, 10, 44, 13, '#ffd7a0', 'left');
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(PAUSE.x, PAUSE.y, PAUSE.w, PAUSE.h); ctx.fillStyle = '#fff'; ctx.fillRect(PAUSE.x + 9, PAUSE.y + 8, 4, 14); ctx.fillRect(PAUSE.x + 17, PAUSE.y + 8, 4, 14);
    let i = 0;
    for (const id in S.lv) { wpnIcon(id, 8 + i * 25, H - 56, S.lv[id], WEAPONS[id].col); i++; }
    i = 0;
    for (const id in S.pl) { wpnIcon(id, 8 + i * 25, H - 30, S.pl[id], PASSIVES[id].col, 22, true); i++; }
    if (S.bannerT > 0) { ctx.globalAlpha = Math.min(1, S.bannerT); txt(S.banner, W / 2, 110, 30, '#ff6a4a'); ctx.globalAlpha = 1; }
    if (joy.on) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 38, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(joy.ox + joy.dx * 38, joy.oy + joy.dy * 38, 18, 0, TAU); ctx.fill();
    }
  }

  const cardRect = (i) => ({ x: 20, y: 150 + i * 125, w: 320, h: 110 });
  function drawLevelUp() {
    ctx.fillStyle = 'rgba(10,5,0,0.78)'; ctx.fillRect(0, 0, W, H);
    txt('¡SUBES DE NIVEL!', W / 2, 90, 26, '#ffd45e');
    txt('Elige una mejora', W / 2, 120, 13, '#e8d9b8', 'center', 'normal');
    S.choices.forEach((o, i) => {
      const r = cardRect(i);
      const ea = Math.min(1, Math.max(0, (S.luT - i * 0.07) * 5)), ee = 1 - Math.pow(1 - ea, 3);
      ctx.save(); ctx.globalAlpha = ee; ctx.translate(0, (1 - ee) * 36);
      ctx.fillStyle = '#2a1f14'; ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 12); ctx.fill();
      const col = o.kind === 'w' ? WEAPONS[o.id].col : o.kind === 'p' ? PASSIVES[o.id].col : '#5be07b';
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
      wpnIcon(o.id, r.x + 12, r.y + 12, o.lvl, col, 40, o.kind !== 'w');
      const name = o.kind === 'w' ? WEAPONS[o.id].name : o.kind === 'p' ? PASSIVES[o.id].name : 'Botiquín';
      const desc = o.kind === 'w' ? WEAPONS[o.id].d[o.lvl - 1] : o.kind === 'p' ? PASSIVES[o.id].d : 'Recuperas toda la vida.';
      txt(name, r.x + 62, r.y + 28, 16, '#fff4d6', 'left');
      txt(o.kind === 'w' ? (o.lvl === 1 ? 'NUEVA ARMA' : 'ARMA · NIV ' + o.lvl) : o.kind === 'p' ? 'PASIVA · NIV ' + o.lvl : 'CURA', r.x + 62, r.y + 48, 10, col, 'left');
      wrap(desc, r.x + 14, r.y + 78, r.w - 28, 14, '#d9cbb0');
      ctx.restore();
    });
  }
  function wrap(s, x, y, maxw, lh, col) {
    ctx.font = `13px system-ui, sans-serif`; ctx.textAlign = 'left'; ctx.fillStyle = col; ctx.textBaseline = 'middle';
    const words = s.split(' '); let line = '';
    for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxw) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t; }
    ctx.fillText(line, x, y);
  }

  function draw() {
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    if (state === 'menu') {
      const save = S; S = { ...S, cam: null, decals: [], hurtFlash: 0, xpFlash: 0, p: { x: menuT * 30, y: menuT * 18, vx: 30, vy: 18, hp: 1, maxhp: 1, ax: 1, ay: 0, fa: 0, hurt: 0, rec: 0, walk: menuT * 4 }, enemies: [], gems: [], picks: [], pools: [], nades: [], bullets: [], ebullets: [], fx: [], floats: [], parts: [], bolts: [], shake: 0, lv: {}, pl: {} };
      drawWorld(); S = save;
      ctx.fillStyle = 'rgba(10,5,0,0.55)'; ctx.fillRect(0, 0, W, H);
      txt('WASTELAND', W / 2, 190, 40, '#ffb347');
      txt('SURVIVORS', W / 2, 232, 40, '#ff6a4a');
      txt('Sobrevive a la horda del yermo', W / 2, 280, 14, '#e8d9b8', 'center', 'normal');
      button(BTN.x, BTN.y, BTN.w, BTN.h, 'JUGAR');
      txt('Arrastra el dedo para moverte', W / 2, 520, 13, '#cdbd9c', 'center', 'normal');
      txt('Las armas disparan solas', W / 2, 540, 13, '#cdbd9c', 'center', 'normal');
      if (best > 0) txt('Récord: ' + fmt(best) + '  ·  Más bajas: ' + save.bestKills, W / 2, 580, 14, '#ffd45e');
      return;
    }
    drawWorld(); drawHUD();
    if (state === 'levelup') drawLevelUp();
    if (state === 'pause') {
      ctx.fillStyle = 'rgba(10,5,0,0.7)'; ctx.fillRect(0, 0, W, H);
      txt('PAUSA', W / 2, 250, 34, '#ffd45e');
      button(BTN.x, 330, BTN.w, BTN.h, 'CONTINUAR');
      button(BTN.x, 400, BTN.w, BTN.h, 'REINICIAR', '#8a7a64');
    }
    if (state === 'dead') {
      ctx.fillStyle = 'rgba(30,0,0,0.78)'; ctx.fillRect(0, 0, W, H);
      txt('HAS CAÍDO', W / 2, 170, 36, '#ff5a4a');
      txt('Aguantaste ' + fmt(S.t), W / 2, 240, 22, '#fff4d6');
      txt('Mutantes abatidos: ' + S.kills, W / 2, 280, 16, '#e8d9b8', 'center', 'normal');
      txt('Nivel alcanzado: ' + S.lvl, W / 2, 308, 16, '#e8d9b8', 'center', 'normal');
      txt((S.t >= best && S.t > 0 ? '¡NUEVO RÉCORD! ' : 'Récord: ') + fmt(Math.max(best, S.t)), W / 2, 346, 16, '#ffd45e');
      button(BTN.x, 420, BTN.w, BTN.h, 'REINTENTAR');
    }
  }

  // ---------- input ----------
  const pt = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const inR = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  function down(e) {
    e.preventDefault();
    const [x, y] = pt(e);
    if (state === 'menu') { if (inR(x, y, BTN)) { newRun(); state = 'play'; } return; }
    if (state === 'dead') { if (performance.now() - deadAt > 900 && inR(x, y, { x: BTN.x, y: 420, w: BTN.w, h: BTN.h })) { newRun(); state = 'play'; } return; }
    if (state === 'pause') { if (inR(x, y, { x: BTN.x, y: 330, w: BTN.w, h: BTN.h })) state = 'play'; else if (inR(x, y, { x: BTN.x, y: 400, w: BTN.w, h: BTN.h })) { newRun(); state = 'play'; } return; }
    if (state === 'levelup') { if (S.luT < 0.3) return; S.choices.forEach((o, i) => { if (inR(x, y, cardRect(i))) applyChoice(o); }); return; }
    if (state === 'play') {
      if (x > PAUSE.x - 10 && y < PAUSE.y + PAUSE.h + 10) { state = 'pause'; return; }
      if (joy.on) return;
      joy.on = true; joy.id = e.pointerId; joy.ox = x; joy.oy = y; joy.dx = 0; joy.dy = 0;
      try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
    }
  }
  function move(e) {
    if (!joy.on || e.pointerId !== joy.id) return;
    const [x, y] = pt(e); let dx = x - joy.ox, dy = y - joy.oy; const l = Math.hypot(dx, dy);
    const R = 38; if (l > R) { joy.ox += dx / l * (l - R); joy.oy += dy / l * (l - R); dx = dx / l * R; dy = dy / l * R; }
    const mg = Math.min(1, Math.max(0, (Math.min(l, R) - 3) / (R * 0.75)));
    const nl = Math.hypot(dx, dy) || 1; joy.dx = dx / nl * mg; joy.dy = dy / nl * mg;
  }
  function up(e) { if (e.pointerId === joy.id) { joy.on = false; joy.dx = joy.dy = 0; } }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  const kd = (e) => {
    const k = e.key.toLowerCase(); keys[k] = true;
    if (k === 'p' || k === 'escape') { if (state === 'play') state = 'pause'; else if (state === 'pause') state = 'play'; }
    if (k === 'enter' && (state === 'menu' || state === 'dead')) { newRun(); state = 'play'; }
    if (state === 'levelup' && ['1', '2', '3'].includes(k) && S.choices[+k - 1]) applyChoice(S.choices[+k - 1]);
    if (k.startsWith('arrow')) e.preventDefault();
  };
  const ku = (e) => { keys[e.key.toLowerCase()] = false; };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
  const vis = () => { if (document.hidden && state === 'play') state = 'pause'; };
  document.addEventListener('visibilitychange', vis);

  // test hook
  canvas.__ws = { start: () => { newRun(); state = 'play'; }, skip: (t) => { for (let i = 0; i < t * 20; i++) { if (state === 'levelup') applyChoice(S.choices[0]); if (state === 'play') { joy.on = false; update(0.05); } } }, state: () => state, S: () => S };

  let last = performance.now(), raf = 0;
  function frame(now) {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    menuT += dt;
    if (state === 'levelup') S.luT += dt;
    if (state === 'play') { if (S.freeze > 0) { S.freeze -= dt; dt *= 0.12; } update(dt); }
    draw();
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); document.removeEventListener('visibilitychange', vis); };
}
