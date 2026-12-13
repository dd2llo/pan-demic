const { Outbreak, CITIES } = require('../outbreak');
const assert = (c, m) => { if (!c) { console.log('FAIL:', m); process.exitCode = 1; } else console.log('ok -', m); };
function game(n = 2) { const G = new Outbreak(); for (let i = 0; i < n; i++) G.addPlayer('p' + i, 'P' + i); G.start({ difficulty: 4 }); return G; }

// 첫 플레이어 = 인구 최대 카드
{ const G = game(3); let best = null; G.players.forEach(p => p.hand.forEach(c => { if (CITIES[c] && (!best || CITIES[c].pop > CITIES[best].pop)) best = c; }));
  assert(!best || G.cur().hand.includes(best), '인구 최대 도시 카드를 가진 사람이 먼저 시작'); }
// 2명 미만 시작 불가
{ const G = new Outbreak(); G.addPlayer('a', 'A'); let t = false; try { G.start({}); } catch { t = true; } assert(t, '1명이면 시작 불가'); }
// 감염 예측
{ const G = game(); const pl = G.cur(); pl.hand.push('ev:forecast');
  G.command(pl.id, { op: 'event', card: 'ev:forecast' });
  const v = G.view(pl.id), other = G.view(G.players.find(x => x !== pl).id);
  assert(v.forecast.cards.length === 6 && other.forecast.cards === null, '예측: 본인만 6장을 봄');
  let blocked = false; try { G.command(pl.id, { op: 'act', type: 'pass' }); } catch { blocked = true; } assert(blocked, '예측 중엔 다른 행동 불가');
  const order = [...v.forecast.cards].reverse(); G.command(pl.id, { op: 'forecast', order });
  assert(G.infDeck[G.infDeck.length - 1] === order[0] && G.infDeck[G.infDeck.length - 6] === order[5], '예측: 정한 순서대로 맨 위에 놓임'); }
// 고요한 하루
{ const G = game(); const pl = G.cur(); pl.hand.push('ev:quiet'); G.command(pl.id, { op: 'event', card: 'ev:quiet' });
  const before = G.infDiscard.length; G.playerDeck.push('nyc', 'lon'); G.command(pl.id, { op: 'act', type: 'pass' });
  if (G.phase === 'preinfect') G.command(pl.id, { op: 'continue' });
  assert(G.infDiscard.length === before && G.cur() !== pl, '고요한 하루: 감염 없이 다음 차례'); }
// 감염 기록 삭제를 전염 폭발 도중 사용
{ const G = game(); const pl = G.cur(); const other = G.players.find(x => x !== pl); other.hand.push('ev:purge');
  G.playerDeck.push('nyc', 'epi'); G.command(pl.id, { op: 'act', type: 'pass' });
  assert(G.phase === 'epidemic', '전염 폭발 후 다시 섞기 전에 멈춤');
  const target = G.infDiscard[G.infDiscard.length - 1];
  G.command(other.id, { op: 'event', card: 'ev:purge', target });
  G.command(pl.id, { op: 'continue' });
  assert(!G.infDeck.includes(target) && !G.infDiscard.includes(target), '삭제한 카드는 다시 섞이지 않음'); }
// 위기 기획관
{ const G = game(); const pl = G.cur(); pl.role = 'planner'; G.playerDiscard.push('ev:airlift');
  G.command(pl.id, { op: 'act', type: 'plan', card: 'ev:airlift' });
  assert(pl.stored === 'ev:airlift' && !G.playerDiscard.includes('ev:airlift'), '기획관: 이벤트 회수·보관');
  G.command(pl.id, { op: 'event', card: 'ev:airlift', target: pl.id, to: 'syd' });
  assert(pl.city === 'syd' && pl.stored === null && G.removedCards.includes('ev:airlift') && !G.playerDiscard.includes('ev:airlift'), '기획관: 보관 카드는 쓰면 게임에서 빠짐'); }
// 건설기술자 특수 이동 (차례당 1번)
{ const G = game(); const pl = G.cur(); pl.role = 'engineer'; pl.hand = ['nyc', 'lon'];
  G.command(pl.id, { op: 'act', type: 'opsmove', to: 'syd', card: 'nyc' });
  assert(pl.city === 'syd', '건설기술자: 연구소에서 아무 카드로 어디든 이동');
  G.command(pl.id, { op: 'act', type: 'build' }); G.command(pl.id, { op: 'act', type: 'shuttle', to: 'atl' });
  let t = false; try { G.command(pl.id, { op: 'act', type: 'opsmove', to: 'tyo', card: 'lon' }); } catch { t = true; } assert(t, '건설기술자: 특수 이동은 차례당 1번'); }
// 자료 연구원: 아무 도시 카드 주기/받기
{ const G = game(); const pl = G.cur(); const o = G.players.find(x => x !== pl); pl.role = 'researcher'; pl.hand = ['tyo', 'syd'];
  G.command(pl.id, { op: 'act', type: 'give', with: o.id, card: 'tyo' });
  assert(o.hand.includes('tyo'), '연구원: 다른 도시 카드도 줄 수 있음');
  let t = false; pl.role = 'medic'; try { G.command(pl.id, { op: 'act', type: 'give', with: o.id, card: 'syd' }); } catch { t = true; } assert(t, '일반 대원은 지금 도시 카드만');
  pl.role = 'medic'; o.role = 'researcher'; o.hand.push('pek');
  G.command(pl.id, { op: 'act', type: 'take', with: o.id, card: 'pek' }); assert(pl.hand.includes('pek'), '연구원에게서 아무 카드 받아오기'); }
// 물류팀장
{ const G = game(3); const pl = G.cur(); pl.role = 'logistics'; const [a, b] = G.players.filter(x => x !== pl);
  b.city = 'tyo'; G.command(pl.id, { op: 'act', type: 'dispatch', target: a.id, to: 'tyo', how: 'pawn' });
  assert(a.city === 'tyo', '물류팀장: 다른 말이 있는 도시로 보내기');
  pl.hand.push('syd'); G.command(pl.id, { op: 'act', type: 'dispatch', target: a.id, to: 'syd', how: 'direct' });
  assert(a.city === 'syd' && !pl.hand.includes('syd'), '물류팀장: 내 카드로 남의 말 직항'); }
// 방역관
{ const G = game(); const q = G.players[0]; q.role = 'quarantine'; q.city = 'nyc'; G.cubes.lon.blue = 0; G.addCube('lon', 'blue', new Set());
  assert(G.cubes.lon.blue === 0, '방역관: 인접 도시 보호'); }
// 백신학자 4장
{ const G = game(); const pl = G.cur(); pl.role = 'scientist'; pl.city = 'atl'; pl.hand = ['nyc', 'lon', 'par', 'mad'];
  G.command(pl.id, { op: 'act', type: 'cure', color: 'blue' }); assert(G.cures.blue, '백신학자: 4장으로 백신'); }
