'use strict';
// ============================================================
// 월드 이벤트 — 1장부터 일정 간격으로 플레이어 주변 세계에서 일어나는 사건.
//  보급 투하 · 상단 방어 · 결정 낙하 · 군락 대이동 · 구조 신호
// 상태는 S.wev 에 저장된다 (진행 중인 사건은 다시 불러와도 이어진다). '_' 로 시작하는 키는 런타임 전용.
// ============================================================
const WEV = {
  drop:     { name: '보급 투하',   col: '#ffd36a', life: 300, w: 3 },
  caravan:  { name: '상단 구원 요청', col: '#7cff9a', life: 260, w: 2 },
  crystal:  { name: '결정 낙하',   col: '#c27aff', life: 420, w: 2 },
  horde:    { name: '군락 대이동', col: '#ff5a3a', life: 600, w: 1.6 },
  distress: { name: '구조 신호',   col: '#9fe6ff', life: 360, w: 2 },
};
function wevNormalize() {
  S.wev = Object.assign({ list: [], nextT: 120, n: 0, done: 0 }, S.wev || {});
}
function wevSpot(minD, maxD, ox, oy) {
  const P = S.player; ox = ox ?? P.x; oy = oy ?? P.y;
  for (let k = 0; k < 60; k++) {
    const a = rand(0, TAU), d = rand(minD, maxD), x = ox + Math.cos(a) * d, y = oy + Math.sin(a) * d;
    if (x < 300 || y < 300 || x > WORLD - 300 || y > WORLD - 300) continue;
    if (navAt(x, y) !== 0 || hazAt(x, y, 90)) continue;
    let ok = true; for (let q = 0; q < 8 && ok; q++) { const qa = q * Math.PI / 4; if (navAt(x + Math.cos(qa) * 110, y + Math.sin(qa) * 70) !== 0 || navAt(x + Math.cos(qa) * 55, y + Math.sin(qa) * 40) !== 0) ok = false; }
    if (!ok) continue;
    const si = sectorAt(x, y); if (si === CORE_SECTOR) continue;
    if (d2(x, y, S.fortress.x, S.fortress.y) < 500 * 500) continue;
    return { x, y, sec: si };
  }
  return null;
}
function wevNew(k) {
  const P = S.player, d = WEV[k];
  let ev = null;
  if (WEV[k].only) { ev = terrWevMake(k); if (!ev) return null; }
  else if (k === 'horde') {
    // 위협 높은 적 영토에서 이웃 영토로 이동하는 무리 — 플레이어 주변(대략 3영토 이내)에서만 고른다
    const ps = sectorAt(P.x, P.y), pc = sectorCenter(ps), cand = [];
    S.sectors.forEach((s, i) => {
      if (i === CORE_SECTOR || s.owner !== 'enemy' || s.threat < 40) return;
      const c = sectorCenter(i); if (d2(c.x, c.y, pc.x, pc.y) > 6500 * 6500) return;
      for (const e of SGRAPH[i]) { const o = secS(e.to); if (e.to !== CORE_SECTOR && o.owner !== 'enemy' && o.owner !== 'sea') cand.push([i, e.to]); }
    });
    if (!cand.length) return null;
    const [from, to] = pick(cand), a = sectorCenter(from), b = sectorCenter(to);
    const size = Math.round(clamp(14 + S.sectors[from].threat * 0.25, 16, 40));
    ev = { k, x: a.x, y: a.y, tx: b.x, ty: b.y, from, to, size, th: S.sectors[from].threat, spd: 26, mat: false, killed: 0 };
  } else {
    const p = wevSpot(k === 'crystal' ? 900 : 1300, k === 'drop' ? 2600 : 3200); if (!p) return null;
    ev = { k, x: p.x, y: p.y, sec: p.sec };
    if (k === 'drop') { ev.fall = 4; ev.guard = false; }
    if (k === 'caravan') { ev.wevHp = true; ev.hp = ev.maxhp = 900; ev.def = 0; ev.wave = 0; ev.started = false; ev.name = pick(['녹슨 바퀴단', '모래길 행렬', '마지막 증기차', '소금 상단']); }
    if (k === 'crystal') { ev.fall = 3.5; ev.n = 3; ev.pulse = 4; }
    if (k === 'distress') { ev.amb = false; ev.who = pick(['정비공', '의무병', '정찰병', '광부', '아이 둘과 노인']); }
  }
  ev.id = ++S.wev.n; ev.t = d.life;
  S.wev.list.push(ev);
  const where = SECTORS[k === 'horde' ? ev.from : ev.sec].name;
  const msg = TERR_WEV_MSG[k] ? TERR_WEV_MSG[k](ev, where) : {
    drop: () => `보급 투하 신호 — ${where}. 투하물을 먼저 확보하라. 군락도 냄새를 맡았다.`,
    caravan: () => `상단 「${ev.name}」이(가) ${where}에서 포위됐다! 다가가서 1분간 지켜 주면 합류한다.`,
    crystal: () => `${where} 상공에 공명 결정 낙하 궤적 감지. 충돌 지점에 결정 광맥이 생긴다.`,
    horde: () => `군락 대이동 — ${SECTORS[ev.from].name} → ${SECTORS[ev.to].name} (약 ${ev.size}개체). 막지 못하면 그곳에 군락이 자리 잡는다.`,
    distress: () => `구조 신호 수신 — ${where}. 「${ev.who}」이(가) 갇혀 있다.`,
  }[k]();
  logEvent(msg, k === 'horde' ? 'warn' : 'info'); SFX.play(k === 'horde' ? 'alarm' : 'level');
  radio('lumen', msg);
  return ev;
}
function wevEnd(ev, ok, text) {
  ev.dead = true;
  if (text) logEvent(text, ok ? 'good' : 'bad');
  if (ok) S.wev.done++;
  G.events = G.events.filter(e => e.key !== 'wev' + ev.id);
  saveGame(true);
}
function updateWorldEvents(dt) {
  if (!S.wev) wevNormalize();
  const W = S.wev, P = S.player;
  if (S.story.ch >= 1 && !G.dg) {
    W.nextT -= dt;
    if (W.nextT <= 0) {
      W.nextT = rand(140, 220);
      if (W.list.filter(e => !e.dead).length < 2) {
        const tk = terrKeyAt(P.x, P.y), tw = TERRAINS[tk].wev || {}, ws = {};
        for (const k in WEV) { if (W.list.some(e => !e.dead && e.k === k)) continue; if (WEV[k].only && !WEV[k].only.includes(tk)) continue; ws[k] = WEV[k].w * (tw[k] || 1); }
        if (Object.keys(ws).length) wevNew(wpick(ws));
      }
    }
  }
  for (const ev of W.list) {
    if (ev.dead) continue;
    ev.t -= dt;
    WEV_FN[ev.k](ev, dt, P);
    if (!ev.dead && ev.t <= 0) WEV_EXPIRE[ev.k](ev);
    if (!ev.dead) pushEvent('wev' + ev.id, wevLabel(ev), ev.x, ev.y, 2);
  }
  W.list = W.list.filter(e => !e.dead);
}
function wevLabel(ev) {
  const d = WEV[ev.k], s = Math.ceil(ev.t);
  if (ev.k === 'caravan' && ev.started) return `${d.name}: 방어 ${Math.ceil(60 - ev.def)}초 · 상단 ${Math.round(ev.hp / ev.maxhp * 100)}%`;
  if (ev.k === 'horde') return `${d.name}: ${SECTORS[ev.to].name}(으)로 이동 중${ev.mat ? ` · 남은 개체 ${wevHordeAlive(ev)}` : ''}`;
  if (ev.k === 'crystal' && ev.fall <= 0) return `${d.name}: 광맥 ${ev.n}회 채굴 가능 · ${s}초`;
  return `${d.name}: ${SECTORS[ev.sec].name} · ${s}초`;
}
function wevNear(ev, r) { const P = S.player; return !G.ib && !P._down && d2(P.x, P.y, ev.x, ev.y) < r * r; }
function wevSpawnRing(ev, n, th, R, goal, types) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = rand(0, TAU), d = rand(R * 0.75, R), x = ev.x + Math.cos(a) * d, y = ev.y + Math.sin(a) * d;
    if (navAt(x, y) !== 0) continue;
    const type = types ? pick(types) : wpick(compWeights(th, sectorAt(x, y)));
    const e = spawnEnemy(type, x, y, th); if (!e) continue;
    if (goal) e.goal = goal;
    out.push(e); addFx('burst', x, y, 14, '#6e2420');
  }
  return out;
}
const WEV_FN = {
  drop(ev, dt) {
    if (ev.fall > 0) { ev.fall -= dt; if (ev.fall <= 0) { addFx('boom', ev.x, ev.y, 90, '#ffd27a'); G.shake = Math.max(G.shake, wevNear(ev, 900) ? 6 : 0); SFX.play('boom'); } return; }
    if (!ev.guard && wevNear(ev, 750)) { ev.guard = true; const th = S.sectors[ev.sec].threat + 10; wevSpawnRing(ev, 5 + Math.floor(th / 15), th, 420); notify('투하물 주변에 군락 개체가 몰려 있다!', 'warn'); }
  },
  caravan(ev, dt) {
    if (!ev.started) { if (wevNear(ev, 450)) { ev.started = true; ev.wave = 0.5; notify(`「${ev.name}」 방어 시작 — 60초 동안 상단을 지켜라!`, 'warn'); SFX.play('alarm'); } return; }
    ev.def += dt; ev.wave -= dt; ev.t = Math.max(ev.t, 30);
    const th = Math.max(20, S.sectors[ev.sec].threat);
    if (ev.wave <= 0 && ev.def < 52) { ev.wave = 7; ev.wevHp = true; wevSpawnRing(ev, 3 + Math.floor(th / 20) + Math.floor(ev.def / 20), th, 620, ev); }
    if (ev.hp <= 0) { ev.state = 'ruined'; addFx('boom', ev.x, ev.y, 100, '#ff8a3d'); wevEnd(ev, false, `상단 「${ev.name}」이(가) 무너졌다...`); return; }
    if (ev.def >= 60) {
      ev.state = 'ruined'; // 적의 목표 해제
      const r = addResident(); S.scrap += 150 * G.ps.scrapMul;
      spill([rollLoot(lootFamily(ev.x, ev.y), { kind: Math.random() < 0.5 ? 'wpn' : 'arm', minR: 1, luck: 0.3 }), rollLoot(lootFamily(ev.x, ev.y), { w: { med: 3, thr: 2, bp: 1 } })], ev.x, ev.y);
      matGive({ alloy: 3, crystal: 2 });
      wevEnd(ev, true, `상단 「${ev.name}」 구출! ${r ? r.name + '이(가) 합류했다' : '감사의 물자를 남겼다'} · 고철 +150 · 합금 +3 · 공명 결정 +2`);
    }
  },
  crystal(ev, dt, P) {
    if (ev.fall > 0) {
      ev.fall -= dt;
      if (!ev._tele && ev.fall < 2.5) { ev._tele = true; G.tele.push({ k: 'circle', x: ev.x, y: ev.y, r: 170, t: ev.fall, t0: ev.fall }); }
      if (ev.fall <= 0) {
        addFx('boom', ev.x, ev.y, 170, '#c27aff'); addFx('nova', ev.x, ev.y, 220, '#c27aff'); SFX.play('boom'); if (wevNear(ev, 1200)) G.shake = Math.max(G.shake, 12);
        if (!G.ib && !P._down && d2(P.x, P.y, ev.x, ev.y) < 180 * 180) hurtPlayer(35, 'hazard');
        queryEnemies(ev.x, ev.y, 180, G.tmp2).slice().forEach(e => { if (!e.dead && !e.still && d2(e.x, e.y, ev.x, ev.y) < 180 * 180) hurtEnemy(e, 200, 'abyss', 'env'); });
        for (const s of G.sGrid.query(ev.x, ev.y, 200, G.tmp3).slice()) if (!s.wreck && d2(s.x, s.y, ev.x, ev.y) < 180 * 180) damageStruct(s, 120, null);
      }
      return;
    }
    // 광맥의 공명 맥동 — 가까이 있으면 주기적으로 피해. 채굴 중 위험 요소
    ev.pulse -= dt;
    if (ev.pulse <= 0) {
      ev.pulse = 4.5; if (wevNear(ev, 1500)) addFx('ring', ev.x, ev.y, 150, '#c27aff');
      if (!G.ib && !P._down && d2(P.x, P.y, ev.x, ev.y) < 150 * 150) { hurtPlayer(8, 'hazard'); notifyOnce('crypulse', '결정 광맥의 공명 맥동 — 짧게 끊어 채굴하라.', 'warn'); }
      if (wevNear(ev, 900) && Math.random() < 0.35) wevSpawnRing(ev, 2, 40, 500, null, ['flyer', 'swarm', 'swarm']);
    }
  },
  horde(ev, dt) {
    if (!ev.mat) {
      const dx = ev.tx - ev.x, dy = ev.ty - ev.y, dd = Math.hypot(dx, dy);
      if (dd < 60) { WEV_EXPIRE.horde(ev, true); return; }
      ev.x += dx / dd * ev.spd * dt; ev.y += dy / dd * ev.spd * dt; ev.t = Math.max(ev.t, 20);
      // 플레이어 · 요새 · 거점 근처에 오면 실체화
      if (!G.dg && nearFocus(ev.x, ev.y, 1700, nestFocus())) {
        ev.mat = true; ev.n0 = 0;
        const goal = wevHordeGoal(ev);
        ev._m = [];
        for (let k = 0; k < ev.size && G.enemies.length < ENEMY_CAP; k++) {
          const a = rand(0, TAU), r = rand(0, 260), x = ev.x + Math.cos(a) * r, y = ev.y + Math.sin(a) * r;
          if (navAt(x, y) !== 0) continue;
          const e = spawnEnemy(wpick(compWeights(ev.th, ev.from)), x, y, ev.th); if (!e) continue;
          e.horde = ev.id; if (goal) e.goal = goal; ev._m.push(e);
        }
        ev.n0 = ev._m.length;
        notify(`군락 대이동 무리와 조우 — ${ev.n0}개체!`, 'warn'); SFX.play('roar');
      }
      return;
    }
    if (!ev._m) { // 불러오기 직후: 실체는 사라졌으므로 남은 수만큼 데이터로 계속 이동
      ev.mat = false; ev.size = Math.max(4, Math.round((ev.n0 || ev.size) - ev.killed)); return;
    }
    let cx = 0, cy = 0, n = 0;
    for (const e of ev._m) if (!e.dead) { cx += e.x; cy += e.y; n++; }
    ev.killed = ev.n0 - n;
    if (n) { ev.x = cx / n; ev.y = cy / n; }
    ev.t = Math.max(ev.t, 20);
    if (n <= Math.floor(ev.n0 * 0.25)) {
      for (const e of ev._m) if (!e.dead) e.goal = null;
      matGive({ bio: 2 + Math.floor(ev.n0 / 10), crystal: 2 }); S.scrap += ev.n0 * 6 * G.ps.scrapMul;
      S.sectors[ev.from].threat = Math.max(5, S.sectors[ev.from].threat - 10);
      wevEnd(ev, true, `군락 대이동 저지! ${SECTORS[ev.to].name}이(가) 무사하다 · 고철 +${Math.round(ev.n0 * 6 * G.ps.scrapMul)}`);
      return;
    }
    if (d2(ev.x, ev.y, ev.tx, ev.ty) < 300 * 300) WEV_EXPIRE.horde(ev, true);
  },
  distress(ev, dt) {
    if (!ev.amb && wevNear(ev, 520)) {
      ev.amb = true; const th = S.sectors[ev.sec].threat + 8;
      for (let k = 0; k < 6 + Math.floor(th / 18); k++) {
        const a = rand(0, TAU), d = rand(220, 380), x = ev.x + Math.cos(a) * d, y = ev.y + Math.sin(a) * d;
        if (navAt(x, y) !== 0) continue;
        G.tele.push({ k: 'circle', x, y, r: 28, t: 0.6 + k * 0.08, t0: 0.6 + k * 0.08, fn: () => { const e = spawnEnemy(wpick(compWeights(th, ev.sec)), x, y, th); if (e) addFx('ring', x, y, 40, '#ff5a3a'); } });
      }
      notify('함정이다 — 신호에 이끌린 군락이 매복해 있었다!', 'warn'); SFX.play('roar');
    }
  },
};
function wevHordeAlive(ev) { return ev._m ? ev._m.filter(e => !e.dead).length : ev.size; }
function wevHordeGoal(ev) {
  const o = S.sectors[ev.to].outpost;
  if (o && o.state === 'active') return o;
  if (sectorAt(S.fortress.x, S.fortress.y) === ev.to) return S.fortress;
  return null;
}
const WEV_EXPIRE = {
  drop(ev) { wevEnd(ev, false, '보급 투하물의 신호가 끊겼다 — 누군가 먼저 가져갔다.'); },
  caravan(ev) { wevEnd(ev, false, `상단 「${ev.name}」의 신호가 사라졌다.`); },
  crystal(ev) { wevEnd(ev, false, '결정 광맥이 공명을 잃고 부서졌다.'); },
  distress(ev) { wevEnd(ev, false, `구조 신호가 끊겼다 — 「${ev.who}」을(를) 구하지 못했다.`); },
  horde(ev, arrived) {
    if (ev._m) for (const e of ev._m) if (!e.dead) { e.goal = null; e.horde = null; }
    if (!arrived) { wevEnd(ev, false, '군락 대이동 무리가 흩어졌다.'); return; }
    const s = S.sectors[ev.to];
    s.threat = Math.min(100, s.threat + 18);
    const op = s.outpost && s.outpost.state === 'active';
    const proGuard = typeof proBase === 'function' && S.story && S.story.ch === 0 && (() => { const b = S.sectors[proBase()], q = b.outpost || b.site; return q && d2(ev.tx, ev.ty, q.x, q.y) < (SECT * 1.5) ** 2; })(); // 프롤로그 기지 옆 군락 금지 (c4)
    if (!op && !proGuard && ev.to !== sectorAt(S.fortress.x, S.fortress.y) && ev.to !== CORE_SECTOR) {
      const p = wevSpot(0, 600, ev.tx, ev.ty);
      if (p && d2(p.x, p.y, S.player.x, S.player.y) > 700 * 700) {
        const n = { x: p.x, y: p.y, hp: ENEMIES.nest.hp, alive: true, lvl: 1 };
        s.nests.push(n); s.owner = 'enemy'; s.cleared = false; s.threat = Math.max(s.threat, 40);
        spawnNestEntity(n, ev.to);
      }
    }
    wevEnd(ev, false, `군락 대이동 무리가 ${SECTORS[ev.to].name}에 도착했다 — 위협 상승${s.owner === 'enemy' ? ', 새 군락 형성' : ''}.`);
  },
};
// 상단 피해 (dealDamageTo 에서 호출)
function wevDamage(ev, d) {
  if (ev.dead) return;
  ev.hp -= d; ev._hit = 0.15;
  if ((ev._warn || 0) < G.t) { ev._warn = G.t + 6; notify(`상단 「${ev.name}」이(가) 공격받고 있다! (${Math.max(0, Math.round(ev.hp / ev.maxhp * 100))}%)`, 'warn'); }
}
function wevInteracts(cand) {
  if (!S.wev) return;
  for (const ev of S.wev.list) {
    if (ev.dead) continue;
    if (ev.k === 'drop' && ev.fall <= 0) cand(ev.x, ev.y, 90, '[F] 보급 상자 개봉 (유지)', () => startChannel(2, '보급 상자 여는 중…', () => wevOpenDrop(ev)), true);
    if (ev.k === 'crystal' && ev.fall <= 0 && ev.n > 0) cand(ev.x, ev.y, 110, `[F] 공명 결정 채굴 (유지 · 남은 ${ev.n})`, () => startChannel(1.6, '결정 채굴 중…', () => wevMine(ev)), true);
    if (ev.k === 'distress') cand(ev.x, ev.y, 85, `[F] ${ev.who} 구조 (유지)`, () => startChannel(2.2, '구조 중…', () => wevRescue(ev)), true);
  }
}
function wevOpenDrop(ev) {
  if (ev.dead) return;
  const fam = lootFamily(ev.x, ev.y), items = [rollLoot(fam, { kind: pick(['wpn', 'arm', 'bp']), minR: 1, luck: 0.4 }), rollLoot(fam, { w: { med: 3, thr: 3, mod: 1, tmod: 1 } })];
  if (Math.random() < 0.5) items.push(rollLoot(fam, { w: { med: 2, thr: 2, pack: 1 } }));
  spill(items, ev.x, ev.y); dropAmmo(ev.x, ev.y, fam); dropAmmo(ev.x + 20, ev.y, fam);
  const sc = randi(60, 120); S.scrap += sc * G.ps.scrapMul; matGive({ alloy: randi(2, 4) });
  addFx('ring', ev.x, ev.y, 70, '#ffd36a'); SFX.play('level');
  wevEnd(ev, true, `보급 상자 확보 — 물자 ${items.length}점 · 탄약 · 합금 · 고철 +${sc}`);
}
function wevMine(ev) {
  if (ev.dead || ev.n <= 0) return;
  ev.n--; const v = randi(3, 5); matGive({ crystal: v });
  addFx('ring', ev.x, ev.y, 60, '#c27aff'); for (let k = 0; k < 6; k++) addFx('spark', ev.x + rand(-30, 30), ev.y + rand(-30, 30), 6, '#e6c8ff');
  addText(ev.x, ev.y - 40, `공명 결정 +${v}`, '#d8a8ff', 1.2); SFX.play('build');
  if (ev.n <= 0) wevEnd(ev, true, '결정 광맥을 모두 채굴했다.'); else saveGame(true);
}
function wevRescue(ev) {
  if (ev.dead) return;
  const r = addResident(); matGive({ alloy: 2 });
  spill([rollLoot(lootFamily(ev.x, ev.y), { w: { med: 3, thr: 2, bp: 1 } })], ev.x, ev.y);
  wevEnd(ev, true, `구조 성공 — ${r ? r.name + '(' + JOBS[r.job].name + ')이(가) 합류했다' : '생존자를 구했다'}.`);
}

// ---------- 그리기 ----------
function drawWorldEvents(c, v) {
  if (!S.wev || G.ib || G.dg || G.up) return;
  for (const ev of S.wev.list) {
    if (ev.dead || ev.x < v.x0 - 300 || ev.x > v.x1 + 300 || ev.y < v.y0 - 300 || ev.y > v.y1 + 300) continue;
    const x = ev.x, y = ev.y;
    if (TERR_WEV_MSG[ev.k]) { drawTerrWev(c, ev); continue; }
    if (ev.k === 'drop') {
      if (ev.fall > 0) { // 낙하 중: 연기 꼬리를 단 상자와 신호탄 기둥
        const h = ev.fall * 220; c.globalCompositeOperation = 'lighter'; glow(c, x, y, 40 + Math.sin(G.t * 10) * 6, 'rgba(255,90,40,0.5)'); c.globalCompositeOperation = 'source-over';
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(x, y + 8, 22 - ev.fall * 3, 9, 0, 0, TAU); c.fill();
        drawCrate(c, x, y - h); continue;
      }
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x + 4, y + 14, 30, 11, 0, 0, TAU); c.fill();
      // 낙하산 천
      c.fillStyle = '#c9b48a'; c.strokeStyle = '#6a5a3a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x + 18, y - 4); c.quadraticCurveTo(x + 60, y - 22, x + 70, y + 12); c.quadraticCurveTo(x + 48, y + 20, x + 22, y + 8); c.closePath(); c.fill(); c.stroke();
      drawCrate(c, x, y);
      // 신호 연기
      if (Math.random() < 0.3) addFx('smoke', x - 14, y - 26, 14, 'rgba(255,120,70,0.45)');
      c.globalCompositeOperation = 'lighter'; glow(c, x - 14, y - 22, 16 + Math.sin(G.t * 8) * 4, 'rgba(255,110,60,0.7)'); c.globalCompositeOperation = 'source-over';
    } else if (ev.k === 'caravan') {
      drawWagon(c, x, y, ev);
      if (ev.started) hpBar(c, x, y - 62, 90, Math.max(0, ev.hp / ev.maxhp), '#7cff9a');
    } else if (ev.k === 'crystal') {
      if (ev.fall > 0) { const h = ev.fall * 380; c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(194,122,255,0.6)'; c.lineWidth = 10; c.beginPath(); c.moveTo(x + h * 0.6, y - h - 140); c.lineTo(x + h * 0.6 * 0.1, y - h); c.stroke(); glow(c, x + h * 0.06, y - h, 46, 'rgba(220,170,255,0.9)'); c.globalCompositeOperation = 'source-over'; continue; }
      drawCrystalVein(c, x, y, ev.n);
    } else if (ev.k === 'distress') {
      drawDistress(c, x, y);
    }
  }
}
function drawCrate(c, x, y) {
  c.fillStyle = '#5a6a3a'; c.fillRect(x - 22, y - 16, 44, 30);
  c.fillStyle = '#6f8248'; c.fillRect(x - 22, y - 22, 44, 8);
  c.strokeStyle = '#1e2410'; c.lineWidth = 2; c.strokeRect(x - 22, y - 22, 44, 36);
  c.strokeStyle = '#2e3818'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 22, y - 14); c.lineTo(x + 22, y - 14); c.moveTo(x - 8, y - 22); c.lineTo(x - 8, y + 14); c.moveTo(x + 8, y - 22); c.lineTo(x + 8, y + 14); c.stroke();
  c.fillStyle = '#e8e0c0'; c.fillRect(x - 5, y - 6, 10, 10); c.fillStyle = '#c0392b'; c.fillRect(x - 1.5, y - 5, 3, 8); c.fillRect(x - 4, y - 2.5, 8, 3);
}
function drawWagon(c, x, y, ev) {
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x + 4, y + 22, 58, 14, 0, 0, TAU); c.fill();
  for (const wx of [-34, 30]) { c.fillStyle = '#2a1d12'; c.beginPath(); c.arc(x + wx, y + 14, 12, 0, TAU); c.fill(); c.strokeStyle = '#8a6a3a'; c.lineWidth = 2; c.stroke(); c.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4 + G.t * 0.2; c.moveTo(x + wx + Math.cos(a) * 11, y + 14 + Math.sin(a) * 11); c.lineTo(x + wx - Math.cos(a) * 11, y + 14 - Math.sin(a) * 11); } c.stroke(); }
  c.fillStyle = ev._hit > 0 ? '#c0503a' : '#6a4a2a'; c.fillRect(x - 50, y - 6, 100, 18); c.strokeStyle = '#2a1a0c'; c.lineWidth = 2; c.strokeRect(x - 50, y - 6, 100, 18);
  // 캔버스 덮개
  c.fillStyle = '#cbb894'; c.beginPath(); c.moveTo(x - 46, y - 6); c.quadraticCurveTo(x - 40, y - 44, x, y - 46); c.quadraticCurveTo(x + 40, y - 44, x + 46, y - 6); c.closePath(); c.fill();
  c.strokeStyle = '#7a6a48'; c.lineWidth = 1.5; c.stroke(); c.beginPath(); for (const k of [-24, 0, 24]) { c.moveTo(x + k, y - 6); c.lineTo(x + k * 0.9, y - 45); } c.stroke();
  // 굴뚝 + 증기
  c.fillStyle = '#3a3a3a'; c.fillRect(x + 36, y - 30, 7, 24); if (Math.random() < 0.15) addFx('smoke', x + 40, y - 34, 10, 'rgba(200,200,200,0.4)');
  if (ev._hit > 0) ev._hit -= 1 / 60;
  // 생존자 두 명
  for (const [px, col] of [[-62, '#7cff9a'], [62, '#ffd36a']]) { c.fillStyle = '#3a2a1a'; c.beginPath(); c.arc(x + px, y + 6, 8, 0, TAU); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(x + px, y + 3, 4, 0, TAU); c.fill(); }
}
function drawCrystalVein(c, x, y, n) {
  c.fillStyle = 'rgba(30,10,40,0.55)'; c.beginPath(); c.ellipse(x, y + 6, 90, 46, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(194,122,255,0.35)'; c.lineWidth = 2; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 95, y + Math.sin(a) * 50); c.stroke(); }
  c.globalCompositeOperation = 'lighter'; glow(c, x, y - 10, 70 + Math.sin(G.t * 3) * 8, 'rgba(170,90,255,0.45)'); c.globalCompositeOperation = 'source-over';
  const shards = [[-26, 4, 12, 40, -0.3], [0, -6, 16, 62, 0.05], [24, 6, 11, 38, 0.35], [-10, 16, 9, 26, -0.6], [14, 18, 8, 24, 0.7]].slice(0, 2 + n);
  for (const [dx, dy, w, h, r] of shards) {
    c.save(); c.translate(x + dx, y + dy); c.rotate(r);
    c.fillStyle = '#6a2ea8'; c.beginPath(); c.moveTo(-w, 0); c.lineTo(0, -h); c.lineTo(w, 0); c.lineTo(0, w * 0.6); c.closePath(); c.fill();
    c.fillStyle = '#c89cff'; c.beginPath(); c.moveTo(-w * 0.2, -2); c.lineTo(0, -h); c.lineTo(w, 0); c.closePath(); c.fill();
    c.strokeStyle = '#2a0c48'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-w, 0); c.lineTo(0, -h); c.lineTo(w, 0); c.lineTo(0, w * 0.6); c.closePath(); c.stroke();
    c.restore();
  }
}
function drawDistress(c, x, y) {
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x + 3, y + 10, 26, 9, 0, 0, TAU); c.fill();
  c.strokeStyle = '#5a5a5a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 14, y + 8); c.lineTo(x, y - 44); c.lineTo(x + 14, y + 8); c.moveTo(x - 8, y - 14); c.lineTo(x + 8, y - 14); c.stroke();
  c.fillStyle = (G.t * 2 | 0) % 2 ? '#ff5a3a' : '#5a1a10'; c.beginPath(); c.arc(x, y - 46, 5, 0, TAU); c.fill();
  const k = (G.t * 0.8) % 1; c.strokeStyle = `rgba(159,230,255,${0.6 * (1 - k)})`; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 46, 10 + k * 60, -2.6, -0.5); c.stroke();
  // 몸을 웅크린 생존자
  c.fillStyle = '#3a2e22'; c.beginPath(); c.arc(x + 20, y + 4, 9, 0, TAU); c.fill(); c.fillStyle = '#d8b48a'; c.beginPath(); c.arc(x + 20, y - 2, 4.5, 0, TAU); c.fill();
}
function drawWorldEventsOnMap(g, sc, R, big, vis) {
  if (!S.wev) return;
  for (const ev of S.wev.list) {
    if (ev.dead) continue;
    const d = WEV[ev.k], x = ev.x * sc, y = ev.y * sc;
    g.fillStyle = d.col; g.strokeStyle = '#000'; g.lineWidth = 1;
    if (ev.k === 'horde') {
      const a = Math.atan2(ev.ty - ev.y, ev.tx - ev.x);
      g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(7 * R, 0); g.lineTo(-5 * R, -5 * R); g.lineTo(-2 * R, 0); g.lineTo(-5 * R, 5 * R); g.closePath(); g.fill(); g.stroke(); g.restore();
      if (big) { g.setLineDash([4, 4]); g.strokeStyle = 'rgba(255,90,58,0.6)'; g.beginPath(); g.moveTo(x, y); g.lineTo(ev.tx * sc, ev.ty * sc); g.stroke(); g.setLineDash([]); }
    } else {
      const p = 1 + ((G.t * 2 | 0) % 2) * 0.3;
      g.beginPath(); g.arc(x, y, 4.5 * R * p, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, 1.6 * R, 0, TAU); g.fill();
    }
    if (big) { g.fillStyle = d.col; g.fillText(d.name, x, y - 10); }
  }
}
function wevIndicators(items) {
  if (!S.wev) return;
  for (const ev of S.wev.list) if (!ev.dead && d2(ev.x, ev.y, S.player.x, S.player.y) < 5000 * 5000) items.push({ x: ev.x, y: ev.y, col: WEV[ev.k].col, label: WEV[ev.k].name });
}
