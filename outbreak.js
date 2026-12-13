// 방역 작전 — 협력형 전염병 방역 보드게임 엔진 (외부 의존성 없음)
// 규칙 진행은 고전 협력 방역 보드게임과 같고, 이름·문구·지도 연결은 자체 제작
'use strict';
const crypto = require('crypto');

const COLORS = ['blue', 'yellow', 'purple', 'red'];
const COLOR_KO = { blue: '청색', yellow: '황색', purple: '자색', red: '적색' };

// [id, 이름, 색, x, y, 인구(만 명, 대략)] — 지도 좌표는 1100x520 도식 배치
const CITY_LIST = [
  ['sfo', '샌프란시스코', 'blue', 70, 175, 470], ['chi', '시카고', 'blue', 165, 140, 950], ['atl', '애틀랜타', 'blue', 205, 215, 600],
  ['yul', '몬트리올', 'blue', 255, 115, 430], ['was', '워싱턴', 'blue', 290, 190, 630], ['nyc', '뉴욕', 'blue', 335, 140, 2000],
  ['lon', '런던', 'blue', 450, 88, 1400], ['mad', '마드리드', 'blue', 430, 180, 670], ['par', '파리', 'blue', 498, 140, 1100],
  ['ess', '에센', 'blue', 535, 80, 580], ['mil', '밀라노', 'blue', 568, 135, 510], ['led', '상트페테르부르크', 'blue', 625, 55, 540],
  ['lax', '로스앤젤레스', 'yellow', 85, 250, 1300], ['mex', '멕시코시티', 'yellow', 165, 292, 2200], ['mia', '마이애미', 'yellow', 255, 265, 610],
  ['bog', '보고타', 'yellow', 250, 340, 1100], ['lim', '리마', 'yellow', 200, 400, 1100], ['scl', '산티아고', 'yellow', 215, 470, 690],
  ['bue', '부에노스아이레스', 'yellow', 300, 460, 1500], ['sao', '상파울루', 'yellow', 355, 400, 2200], ['los', '라고스', 'yellow', 490, 315, 1500],
  ['kin', '킨샤사', 'yellow', 535, 388, 1700], ['krt', '하르툼', 'yellow', 600, 318, 600], ['jnb', '요하네스버그', 'yellow', 590, 462, 1000],
  ['alg', '알제', 'purple', 515, 218, 300], ['cai', '카이로', 'purple', 590, 245, 2200], ['ist', '이스탄불', 'purple', 605, 165, 1600],
  ['mow', '모스크바', 'purple', 670, 105, 1300], ['bgw', '바그다드', 'purple', 660, 205, 750], ['ruh', '리야드', 'purple', 668, 280, 760],
  ['thr', '테헤란', 'purple', 725, 152, 950], ['khi', '카라치', 'purple', 745, 232, 1700], ['del', '델리', 'purple', 800, 180, 3300],
  ['bom', '뭄바이', 'purple', 760, 298, 2100], ['maa', '첸나이', 'purple', 815, 352, 1200], ['ccu', '콜카타', 'purple', 860, 215, 1500],
  ['pek', '베이징', 'red', 905, 118, 2200], ['sel', '서울', 'red', 975, 112, 2600], ['tyo', '도쿄', 'red', 1042, 142, 3700],
  ['sha', '상하이', 'red', 932, 180, 2900], ['osa', '오사카', 'red', 1050, 205, 1900], ['tpe', '타이베이', 'red', 990, 245, 700],
  ['hkg', '홍콩', 'red', 925, 262, 750], ['bkk', '방콕', 'red', 870, 312, 1100], ['mnl', '마닐라', 'red', 1035, 322, 1400],
  ['sgn', '호찌민', 'red', 930, 348, 900], ['jkt', '자카르타', 'red', 890, 412, 1100], ['syd', '시드니', 'red', 1050, 467, 530],
];
const LINKS = `sfo-chi sfo-lax sfo-tyo sfo-mnl chi-yul chi-atl chi-lax chi-mex atl-was atl-mia yul-nyc yul-was was-nyc was-mia
nyc-lon nyc-mad lon-mad lon-par lon-ess mad-par mad-sao mad-alg par-ess par-mil par-alg ess-mil ess-led mil-ist led-mow led-ist
lax-mex lax-syd mex-mia mex-bog mex-lim mia-bog bog-lim bog-sao bog-bue lim-scl scl-bue bue-sao sao-los los-kin los-krt kin-krt kin-jnb krt-jnb krt-cai
alg-ist alg-cai cai-ist cai-bgw cai-ruh ist-mow ist-bgw mow-thr bgw-thr bgw-ruh bgw-khi ruh-khi thr-khi thr-del khi-del khi-bom bom-del bom-maa
del-ccu maa-ccu maa-bkk maa-jkt ccu-bkk ccu-hkg
pek-sel pek-sha sel-sha sel-tyo tyo-sha tyo-osa sha-hkg sha-tpe osa-tpe tpe-hkg tpe-mnl hkg-bkk hkg-mnl hkg-sgn bkk-sgn bkk-jkt sgn-jkt sgn-mnl mnl-syd jkt-syd`;

const CITIES = {};
for (const [id, name, color, x, y, pop] of CITY_LIST) CITIES[id] = { id, name, color, x, y, pop, links: [] };
for (const pair of LINKS.split(/\s+/).filter(Boolean)) {
  const [a, b] = pair.split('-');
  if (!CITIES[a] || !CITIES[b]) throw new Error('bad link ' + pair);
  CITIES[a].links.push(b); CITIES[b].links.push(a);
}
const WRAP = ['sfo-tyo', 'sfo-mnl', 'lax-syd'];

const ROLES = {
  medic: { name: '현장의사', desc: '치료할 때 그 색 큐브를 전부 제거해요. 백신이 나온 색은 내가 있는 도시에서 자동으로 사라지고, 새로 놓이지도 않아요.' },
  scientist: { name: '백신학자', desc: '같은 색 도시 카드 4장으로 백신을 만들 수 있어요 (원래 5장).' },
  researcher: { name: '자료 연구원', desc: '카드를 줄 때 지금 도시가 아닌 아무 도시 카드나 줄 수 있어요. 다른 대원도 나에게서 아무 도시 카드나 받아갈 수 있어요.' },
  logistics: { name: '물류팀장', desc: '다른 대원의 말을 내 말처럼 움직일 수 있어요(카드는 내 손패 사용). 또는 아무 말을 다른 말이 있는 도시로 옮길 수 있어요.' },
  engineer: { name: '건설기술자', desc: '카드 없이 지금 도시에 연구소를 지어요. 차례마다 1번, 연구소에서 아무 도시 카드 1장을 버리고 원하는 도시로 이동할 수 있어요.' },
  planner: { name: '위기 기획관', desc: '행동 1번으로 버린 카드 더미의 이벤트 카드 1장을 가져와 보관해요(1장까지, 손패에 포함 안 됨). 보관한 카드는 쓰면 게임에서 빠져요.' },
  quarantine: { name: '방역관', desc: '내가 있는 도시와 인접 도시에는 감염 큐브가 놓이지 않아요 (확산 포함).' },
};

const EVENTS = {
  'ev:airlift': { name: '긴급 수송', desc: '아무 대원이나 원하는 도시로 즉시 옮겨요.' },
  'ev:station': { name: '임시 연구소', desc: '원하는 도시에 연구소를 카드 없이 지어요.' },
  'ev:purge': { name: '감염 기록 삭제', desc: '감염 버림 더미의 카드 1장을 게임에서 없애요. 전염 폭발 도중(다시 섞기 전)에도 쓸 수 있어요.' },
  'ev:quiet': { name: '고요한 하루', desc: '다음 감염 단계를 통째로 건너뛰어요.' },
  'ev:forecast': { name: '감염 예측', desc: '감염 더미 맨 위 6장을 보고 원하는 순서로 다시 놓아요.' },
};

const RATES = [2, 2, 2, 3, 3, 4, 4];
const CUBES_PER_COLOR = 24;
const MAX_OUTBREAKS = 8;
const MAX_STATIONS = 6;
const HAND_LIMIT = 7;
const START = 'atl';

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const cname = id => (CITIES[id] ? CITIES[id].name : EVENTS[id] ? EVENTS[id].name : id);
const isCity = c => !!CITIES[c];

class Outbreak {
  constructor(onChange = () => {}) {
    this.onChange = onChange;
    this.players = []; // {id, name, role, city, hand, stored}
    this.phase = 'lobby';
    this.log = [];
    this.difficulty = 5;
  }
  destroy() {}
  p(id) { return this.players.find(x => x.id === id); }
  addLog(msg) { this.log.push({ t: Date.now(), msg }); if (this.log.length > 150) this.log.shift(); }
  playing() { return !['lobby', 'over'].includes(this.phase); }

  addPlayer(id, name) {
    if (this.playing()) throw new Error('이미 게임이 진행 중이에요');
    if (this.players.length >= 4) throw new Error('최대 4명까지 할 수 있어요');
    this.players.push({ id, name, role: null, city: START, hand: [], stored: null });
    this.addLog(`${name} 님이 입장했어요`);
  }

  removePlayer(id, reason = '나갔어요') {
    const i = this.players.findIndex(x => x.id === id);
    if (i < 0) return;
    const pl = this.players[i];
    this.addLog(`${pl.name} 님이 ${reason}`);
    if (!this.playing()) { this.players.splice(i, 1); return; }
    this.playerDiscard.push(...pl.hand);
    const wasTurn = this.turn === i;
    this.players.splice(i, 1);
    if (!this.players.length) { this.phase = 'over'; this.result = { win: false, reason: '모두 나갔어요' }; return; }
    if (this.turn > i) this.turn--;
    if (this.forecast && this.forecast.pid === id) { this.forecast = null; }
    if (this.pendingDiscard === id) this.pendingDiscard = null;
    if (wasTurn) {
      // 차례 중이던 사람이 나가면 다음 사람 차례로 넘어감
      this.forecast = null; this.pendingDiscard = null; this.toDraw = 0;
      this.turn = this.turn % this.players.length;
      this.beginTurn();
      this.checkHands('actions');
    } else if (this.phase === 'discard') this.afterDiscard();
  }

  start({ difficulty } = {}) {
    if (this.playing()) throw new Error('이미 진행 중이에요');
    if (this.players.length < 2) throw new Error('2명 이상 있어야 시작할 수 있어요');
    this.difficulty = [4, 5, 6].includes(Number(difficulty)) ? Number(difficulty) : 5;
    const n = this.players.length;
    const roles = shuffle(Object.keys(ROLES));
    this.players.forEach((pl, i) => { pl.role = roles[i]; pl.city = START; pl.hand = []; pl.stored = null; });
    this.cubes = {}; for (const id in CITIES) this.cubes[id] = { blue: 0, yellow: 0, purple: 0, red: 0 };
    this.supply = { blue: CUBES_PER_COLOR, yellow: CUBES_PER_COLOR, purple: CUBES_PER_COLOR, red: CUBES_PER_COLOR };
    this.stations = [START];
    this.cures = { blue: null, yellow: null, purple: null, red: null };
    this.outbreaks = 0; this.rateIdx = 0; this.result = null;
    this.infDeck = shuffle(Object.keys(CITIES)); this.infDiscard = [];
    this.playerDiscard = []; this.removedCards = [];
    this.skipInfect = false; this.forecast = null; this.opsUsed = false;
    this.toDraw = 0; this.resume = null; this.pendingDiscard = null;
    this.log = this.log.slice(-5);
    this.addLog(`── 작전 개시! (난이도: 전염 카드 ${this.difficulty}장) ──`);
    this.phase = 'setup';
    for (const k of [3, 3, 3, 2, 2, 2, 1, 1, 1]) {
      const c = this.infDeck.pop(); this.infDiscard.push(c);
      this.infect(c, CITIES[c].color, k);
      this.addLog(`🦠 ${CITIES[c].name}에 큐브 ${k}개`);
    }
    const deck = shuffle([...Object.keys(CITIES), ...Object.keys(EVENTS)]);
    const deal = { 2: 4, 3: 3, 4: 2 }[n];
    for (const pl of this.players) pl.hand = deck.splice(0, deal);
    const piles = Array.from({ length: this.difficulty }, () => []);
    deck.forEach((c, i) => piles[i % this.difficulty].push(c));
    this.playerDeck = [];
    for (const pile of piles) { pile.push('epi'); shuffle(pile); this.playerDeck.unshift(...pile); }
    // 첫 플레이어: 인구가 가장 많은 도시 카드를 가진 사람
    let best = -1;
    this.players.forEach((pl, i) => {
      for (const c of pl.hand) if (isCity(c) && CITIES[c].pop > best) { best = CITIES[c].pop; this.turn = i; }
    });
    if (best < 0) this.turn = 0;
    for (const pl of this.players) this.addLog(`${pl.name}: ${ROLES[pl.role].name}`);
    this.beginTurn();
  }

  beginTurn() {
    this.phase = 'actions'; this.actionsLeft = 4; this.opsUsed = false; this.resume = null;
    this.addLog(`── ${this.cur().name} 님 차례 ──`);
  }
  cur() { return this.players[this.turn]; }
  rate() { return RATES[Math.min(this.rateIdx, RATES.length - 1)]; }
  holders(card) { return this.players.filter(pl => pl.hand.includes(card) || pl.stored === card); }
  anyEventHeld() { return this.players.some(pl => pl.hand.some(c => EVENTS[c]) || pl.stored); }

  lose(reason) {
    if (this.phase === 'over') return;
    this.phase = 'over'; this.result = { win: false, reason };
    this.addLog(`💀 패배: ${reason}`);
  }

  protectedCity(city, color) {
    for (const pl of this.players) {
      if (pl.role === 'quarantine' && (pl.city === city || CITIES[pl.city].links.includes(city))) return true;
      if (pl.role === 'medic' && pl.city === city && this.cures[color]) return true;
    }
    return false;
  }

  infect(city, color, n) {
    const chain = new Set();
    for (let i = 0; i < n && this.phase !== 'over'; i++) this.addCube(city, color, chain);
  }

  addCube(city, color, chain) {
    if (this.phase === 'over') return;
    if (this.cures[color] === 'eradicated') return;
    if (this.protectedCity(city, color)) return;
    if (this.cubes[city][color] >= 3) return this.outbreak(city, color, chain);
    if (this.supply[color] <= 0) return this.lose(`${COLOR_KO[color]} 큐브가 바닥났어요`);
    this.cubes[city][color]++; this.supply[color]--;
  }

  outbreak(city, color, chain) {
    if (chain.has(city)) return;
    chain.add(city);
    this.outbreaks++;
    this.addLog(`💥 ${CITIES[city].name}에서 ${COLOR_KO[color]} 확산! (확산 ${this.outbreaks}/${MAX_OUTBREAKS})`);
    if (this.outbreaks >= MAX_OUTBREAKS) return this.lose('확산이 8번 일어났어요');
    for (const nb of CITIES[city].links) this.addCube(nb, color, chain);
  }

  removeCubes(city, color, n) {
    const k = Math.min(n, this.cubes[city][color]);
    this.cubes[city][color] -= k; this.supply[color] += k;
    this.checkEradicate(color);
    return k;
  }
  checkEradicate(color) {
    if (this.cures[color] === 'cured' && this.supply[color] === CUBES_PER_COLOR) {
      this.cures[color] = 'eradicated';
      this.addLog(`✨ ${COLOR_KO[color]} 바이러스 박멸! 더 이상 퍼지지 않아요`);
    }
  }
  medicSweep(pl) {
    if (pl.role !== 'medic') return;
    for (const c of COLORS) if (this.cures[c] && this.cubes[pl.city][c]) this.removeCubes(pl.city, c, 3);
  }
  moveTo(pl, city) { pl.city = city; this.medicSweep(pl); }

  discardCard(pl, card) {
    const i = pl.hand.indexOf(card);
    if (i < 0) throw new Error(`${cname(card)} 카드가 없어요`);
    pl.hand.splice(i, 1);
    this.playerDiscard.push(card);
  }

  // ── 명령 처리 ──
  command(pid, b) {
    if (!this.playing() || this.phase === 'setup') throw new Error('게임이 진행 중이 아니에요');
    const pl = this.p(pid);
    if (!pl) throw new Error('플레이어 없음');
    if (this.forecast) {
      if (b.op !== 'forecast') throw new Error(`${this.p(this.forecast.pid).name} 님이 감염 예측 중이에요`);
      return this.finishForecast(pl, b.order);
    }
    if (b.op === 'event') return this.playEvent(pl, b);
    if (b.op === 'continue') return this.continueFlow();
    if (b.op === 'discard') {
      if (this.phase !== 'discard' || this.pendingDiscard !== pid) throw new Error('지금은 버릴 차례가 아니에요');
      this.discardCard(pl, String(b.card));
      this.addLog(`${pl.name}: ${cname(b.card)} 버림`);
      return this.afterDiscard();
    }
    if (b.op === 'act') return this.doAction(pl, String(b.type), b);
    throw new Error('알 수 없는 명령');
  }

  doAction(pl, type, b) {
    if (this.phase !== 'actions') throw new Error(this.phase === 'discard' ? '손패 정리를 먼저 해야 해요' : '지금은 행동할 수 없어요');
    if (this.cur() !== pl) throw new Error('내 차례가 아니에요');
    if (type === 'pass') { this.addLog(`${pl.name}: 행동 종료`); this.actionsLeft = 0; return this.endActions(); }
    const to = b.to && String(b.to);
    let msg;
    switch (type) {
      case 'move':
        if (!CITIES[pl.city].links.includes(to)) throw new Error('인접한 도시가 아니에요');
        this.moveTo(pl, to); msg = `${CITIES[to].name}(으)로 이동`; break;
      case 'direct':
        if (!CITIES[to] || to === pl.city) throw new Error('도시를 골라주세요');
        if (!pl.hand.includes(to)) throw new Error(`${CITIES[to].name} 카드가 필요해요`);
        this.discardCard(pl, to); this.moveTo(pl, to); msg = `${CITIES[to].name} 카드로 직항`; break;
      case 'charter':
        if (!CITIES[to] || to === pl.city) throw new Error('도시를 골라주세요');
        if (!pl.hand.includes(pl.city)) throw new Error(`지금 도시(${CITIES[pl.city].name}) 카드가 필요해요`);
        this.discardCard(pl, pl.city); this.moveTo(pl, to); msg = `전세기로 ${CITIES[to].name} 이동`; break;
      case 'shuttle':
        if (!this.stations.includes(pl.city) || !this.stations.includes(to) || to === pl.city) throw new Error('연구소끼리만 오갈 수 있어요');
        this.moveTo(pl, to); msg = `연구소 셔틀로 ${CITIES[to].name} 이동`; break;
      case 'opsmove': {
        if (pl.role !== 'engineer') throw new Error('건설기술자만 할 수 있어요');
        if (this.opsUsed) throw new Error('이 이동은 차례마다 1번만 할 수 있어요');
        if (!this.stations.includes(pl.city)) throw new Error('연구소에서만 할 수 있어요');
        const card = String(b.card);
        if (!isCity(card)) throw new Error('도시 카드를 골라주세요');
        if (!CITIES[to] || to === pl.city) throw new Error('도시를 골라주세요');
        this.discardCard(pl, card); this.moveTo(pl, to); this.opsUsed = true;
        msg = `${CITIES[card].name} 카드를 버리고 ${CITIES[to].name}(으)로 특수 이동`; break;
      }
      case 'build': {
        if (this.stations.includes(pl.city)) throw new Error('이미 연구소가 있어요');
        if (pl.role !== 'engineer' && !pl.hand.includes(pl.city)) throw new Error(`${CITIES[pl.city].name} 카드가 필요해요`);
        this.placeStation(pl.city, b.remove);
        if (pl.role !== 'engineer') this.discardCard(pl, pl.city);
        msg = `${CITIES[pl.city].name}에 연구소 건설`; break;
      }
      case 'treat': {
        const c = String(b.color);
        if (!COLORS.includes(c) || !this.cubes[pl.city][c]) throw new Error('치료할 큐브가 없어요');
        const k = this.removeCubes(pl.city, c, pl.role === 'medic' || this.cures[c] ? 3 : 1);
        msg = `${COLOR_KO[c]} 큐브 ${k}개 치료`; break;
      }
      case 'give': case 'take': {
        const other = this.p(String(b.with));
        if (!other || other === pl || other.city !== pl.city) throw new Error('같은 도시에 있는 대원과만 주고받을 수 있어요');
        const giver = type === 'give' ? pl : other, taker = type === 'give' ? other : pl;
        const card = b.card ? String(b.card) : pl.city;
        if (!isCity(card)) throw new Error('도시 카드만 주고받을 수 있어요');
        if (card !== pl.city && giver.role !== 'researcher') throw new Error(`지금 도시(${CITIES[pl.city].name}) 카드만 주고받을 수 있어요`);
        if (!giver.hand.includes(card)) throw new Error(`${giver.name} 님에게 ${CITIES[card].name} 카드가 없어요`);
        giver.hand.splice(giver.hand.indexOf(card), 1); taker.hand.push(card);
        msg = `${giver.name} → ${taker.name}: ${CITIES[card].name} 카드 전달`; break;
      }
      case 'cure': {
        const c = String(b.color);
        if (!COLORS.includes(c)) throw new Error('색을 골라주세요');
        if (this.cures[c]) throw new Error('이미 백신이 있어요');
        if (!this.stations.includes(pl.city)) throw new Error('연구소에서만 백신을 만들 수 있어요');
        const need = pl.role === 'scientist' ? 4 : 5;
        let cards = Array.isArray(b.cards) && b.cards.length ? b.cards.map(String) : pl.hand.filter(x => isCity(x) && CITIES[x].color === c).slice(0, need);
        cards = [...new Set(cards)];
        if (cards.length !== need || !cards.every(x => pl.hand.includes(x) && isCity(x) && CITIES[x].color === c)) throw new Error(`${COLOR_KO[c]} 카드 ${need}장이 필요해요`);
        for (const x of cards) this.discardCard(pl, x);
        this.cures[c] = 'cured';
        for (const m of this.players) this.medicSweep(m);
        this.checkEradicate(c);
        msg = `💉 ${COLOR_KO[c]} 백신 개발!`; break;
      }
      case 'dispatch': {
        if (pl.role !== 'logistics') throw new Error('물류팀장만 할 수 있어요');
        const t = this.p(String(b.target));
        if (!t) throw new Error('옮길 대원을 골라주세요');
        if (!CITIES[to] || to === t.city) throw new Error('도시를 골라주세요');
        const how = String(b.how || 'pawn');
        if (how === 'pawn') {
          if (!this.players.some(x => x !== t && x.city === to)) throw new Error('다른 대원이 있는 도시로만 보낼 수 있어요');
        } else {
          if (t === pl) throw new Error('내 말은 일반 이동을 쓰세요');
          if (how === 'move') { if (!CITIES[t.city].links.includes(to)) throw new Error('인접한 도시가 아니에요'); }
          else if (how === 'direct') { if (!pl.hand.includes(to)) throw new Error(`${CITIES[to].name} 카드가 필요해요`); this.discardCard(pl, to); }
          else if (how === 'charter') { if (!pl.hand.includes(t.city)) throw new Error(`${CITIES[t.city].name} 카드가 필요해요`); this.discardCard(pl, t.city); }
          else if (how === 'shuttle') { if (!this.stations.includes(t.city) || !this.stations.includes(to)) throw new Error('연구소끼리만 오갈 수 있어요'); }
          else throw new Error('알 수 없는 이동');
        }
        this.moveTo(t, to); msg = `${t.name} 님을 ${CITIES[to].name}(으)로 보냄`; break;
      }
      case 'plan': {
        if (pl.role !== 'planner') throw new Error('위기 기획관만 할 수 있어요');
        if (pl.stored) throw new Error('이미 1장을 보관 중이에요');
        const card = String(b.card);
        const i = this.playerDiscard.indexOf(card);
        if (!EVENTS[card] || i < 0) throw new Error('버린 카드 더미의 이벤트 카드를 골라주세요');
        this.playerDiscard.splice(i, 1); pl.stored = card;
        msg = `${EVENTS[card].name} 카드를 회수해 보관`; break;
      }
      default: throw new Error('알 수 없는 행동');
    }
    this.actionsLeft--;
    this.addLog(`${pl.name}: ${msg}`);
    if (Object.values(this.cures).every(Boolean)) { this.phase = 'over'; this.result = { win: true, reason: '4가지 백신을 모두 개발했어요!' }; this.addLog('🎉 승리! 세계를 구했어요'); return; }
    if (this.checkHands('actions')) return;
    if (this.actionsLeft <= 0) this.endActions();
  }

  placeStation(city, remove) {
    if (this.stations.length >= MAX_STATIONS) {
      if (!remove || !this.stations.includes(remove)) throw new Error('연구소는 6개까지예요. 없앨 연구소를 골라주세요');
      this.stations = this.stations.filter(x => x !== remove);
    }
    this.stations.push(city);
  }

  playEvent(pl, b) {
    const card = String(b.card);
    const fromStore = pl.stored === card;
    if (!EVENTS[card] || (!pl.hand.includes(card) && !fromStore)) throw new Error('그 이벤트 카드가 없어요');
    if (!['actions', 'discard', 'epidemic', 'preinfect'].includes(this.phase)) throw new Error('지금은 쓸 수 없어요');
    let msg;
    if (card === 'ev:airlift') {
      const t = this.p(String(b.target)), to = String(b.to);
      if (!t || !CITIES[to] || t.city === to) throw new Error('대원과 도시를 골라주세요');
      this.moveTo(t, to); msg = `${t.name} 님을 ${CITIES[to].name}(으)로 긴급 수송`;
    } else if (card === 'ev:station') {
      const to = String(b.to);
      if (!CITIES[to] || this.stations.includes(to)) throw new Error('연구소가 없는 도시를 골라주세요');
      this.placeStation(to, b.remove); msg = `${CITIES[to].name}에 임시 연구소`;
    } else if (card === 'ev:purge') {
      const c = String(b.target);
      const i = this.infDiscard.indexOf(c);
      if (i < 0) throw new Error('감염 버림 더미에서 카드를 골라주세요');
      this.infDiscard.splice(i, 1); this.removedCards.push(c); msg = `감염 기록에서 ${CITIES[c].name} 영구 삭제`;
    } else if (card === 'ev:quiet') {
      if (this.skipInfect) throw new Error('이미 이번 감염 단계를 건너뛰기로 했어요');
      this.skipInfect = true; msg = '다음 감염 단계를 건너뛰어요';
    } else if (card === 'ev:forecast') {
      if (!this.infDeck.length) throw new Error('감염 더미가 비어 있어요');
      this.forecast = { pid: pl.id, cards: this.infDeck.slice(-6).reverse() }; // 맨 위부터
      msg = '감염 더미 맨 위 카드를 살펴보는 중…';
    }
    if (fromStore) { pl.stored = null; this.removedCards.push(card); }
    else this.discardCard(pl, card);
    this.addLog(`⚡ ${pl.name}: ${EVENTS[card].name} — ${msg}`);
    if (this.phase === 'discard' && !this.forecast) this.afterDiscard();
  }

  finishForecast(pl, order) {
    const f = this.forecast;
    if (f.pid !== pl.id) throw new Error('예측 중인 사람만 정할 수 있어요');
    const o = Array.isArray(order) ? order.map(String) : f.cards;
    if (o.length !== f.cards.length || [...o].sort().join() !== [...f.cards].sort().join()) throw new Error('카드 순서가 잘못됐어요');
    this.infDeck.splice(this.infDeck.length - f.cards.length, f.cards.length, ...[...o].reverse());
    this.forecast = null;
    this.addLog(`🔮 ${pl.name} 님이 감염 더미 순서를 정했어요`);
    if (this.phase === 'discard') this.afterDiscard();
  }

  // 손패 7장 초과 → 정리 단계
  checkHands(resume) {
    const over = this.players.find(x => x.hand.length > HAND_LIMIT);
    if (!over) return false;
    if (resume && this.phase !== 'discard') this.resume = resume;
    this.phase = 'discard'; this.pendingDiscard = over.id;
    return true;
  }

  afterDiscard() {
    if (this.checkHands()) return;
    this.pendingDiscard = null;
    const r = this.resume; this.resume = null;
    if (r === 'draw') return this.drawLoop();
    if (r === 'preinfect') return this.toPreinfect();
    this.phase = 'actions';
    if (this.actionsLeft <= 0) this.endActions();
  }

  endActions() {
    this.toDraw = 2;
    this.drawLoop();
  }

  drawLoop() {
    const pl = this.cur();
    this.phase = 'drawing';
    while (this.toDraw > 0) {
      if (!this.playerDeck.length) return this.lose('플레이어 카드 더미가 떨어졌어요 (시간 초과)');
      const c = this.playerDeck.pop();
      this.toDraw--;
      if (c === 'epi') {
        this.epidemicStart();
        if (this.phase === 'over') return;
        if (this.holders('ev:purge').length) {
          this.phase = 'epidemic'; this.pausedUntil = Date.now() + 30000;
          this.addLog('⏸ 다시 섞기 전에 “감염 기록 삭제”를 쓸 수 있어요');
          return;
        }
        this.epidemicIntensify();
      } else {
        pl.hand.push(c);
        this.addLog(`${pl.name}: ${cname(c)} 카드를 받음`);
        if (pl.hand.length > HAND_LIMIT) { this.checkHands('draw'); return; }
      }
    }
    this.toPreinfect();
  }

  toPreinfect() {
    if (this.checkHands('preinfect')) return;
    if (this.anyEventHeld() && !this.skipInfect) {
      this.phase = 'preinfect'; this.pausedUntil = Date.now() + 15000;
      return;
    }
    this.infectStep();
  }

  // 멈춤 단계는 일정 시간이 지나면 자동으로 진행
  tick() {
    if ((this.phase === 'epidemic' || this.phase === 'preinfect') && !this.forecast && Date.now() > this.pausedUntil) {
      this.continueFlow();
      return true;
    }
    return false;
  }

  continueFlow() {
    if (this.phase === 'epidemic') { this.epidemicIntensify(); return this.drawLoop(); }
    if (this.phase === 'preinfect') return this.infectStep();
    throw new Error('지금은 진행할 단계가 아니에요');
  }

  epidemicStart() {
    this.playerDiscard.push('epi');
    this.rateIdx++;
    const c = this.infDeck.shift(); // 맨 아래 카드
    this.addLog(`☣️ 전염 폭발! ${CITIES[c].name}에 ${COLOR_KO[CITIES[c].color]} 큐브 3개 (감염 속도 ${this.rate()})`);
    this.infDiscard.push(c);
    this.infect(c, CITIES[c].color, 3);
  }
  epidemicIntensify() {
    this.infDeck.push(...shuffle(this.infDiscard.splice(0)));
  }

  infectStep() {
    if (this.skipInfect) {
      this.skipInfect = false;
      this.addLog('🌙 고요한 하루 — 이번 감염 단계는 건너뛰어요');
    } else {
      const n = this.rate();
      for (let k = 0; k < n && this.phase !== 'over'; k++) {
        if (!this.infDeck.length) break;
        const c = this.infDeck.pop();
        this.infDiscard.push(c);
        const col = CITIES[c].color;
        const before = this.outbreaks;
        if (this.cures[col] === 'eradicated') this.addLog(`🦠 ${CITIES[c].name} — 박멸된 바이러스라 무사`);
        else if (this.protectedCity(c, col)) this.addLog(`🦠 ${CITIES[c].name} — 방어 성공`);
        else { this.infect(c, col, 1); if (this.outbreaks === before && this.phase !== 'over') this.addLog(`🦠 ${CITIES[c].name}에 ${COLOR_KO[col]} 큐브 1개`); }
      }
    }
    if (this.phase === 'over') return;
    this.turn = (this.turn + 1) % this.players.length;
    this.beginTurn();
  }

  view(forId) {
    const started = this.phase !== 'lobby';
    return {
      phase: this.phase, difficulty: this.difficulty,
      players: this.players.map(pl => ({ id: pl.id, name: pl.name, role: pl.role, city: pl.city, hand: pl.hand, stored: pl.stored })),
      turn: started && this.cur() ? this.cur().id : null, actionsLeft: this.actionsLeft, opsUsed: !!this.opsUsed,
      cubes: this.cubes || null, supply: this.supply || null, stations: this.stations || [], cures: this.cures || null,
      outbreaks: this.outbreaks || 0, rate: started ? this.rate() : 2, rateIdx: this.rateIdx || 0,
      playerDeck: this.playerDeck ? this.playerDeck.length : 0,
      epidemicsLeft: this.playerDeck ? this.playerDeck.filter(x => x === 'epi').length : 0,
      infDiscard: this.infDiscard || [], infDeckCount: this.infDeck ? this.infDeck.length : 0,
      discardEvents: this.playerDiscard ? this.playerDiscard.filter(c => EVENTS[c]) : [],
      skipInfect: !!this.skipInfect, pausedUntil: this.pausedUntil || 0,
      forecast: this.forecast ? { pid: this.forecast.pid, cards: this.forecast.pid === forId ? this.forecast.cards : null } : null,
      pendingDiscard: this.pendingDiscard || null, result: this.result || null,
      log: this.log.slice(-70),
    };
  }
}

module.exports = { Outbreak, CITIES, ROLES, EVENTS, COLORS, WRAP, CUBES_PER_COLOR, RATES };
