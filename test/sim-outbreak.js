const { Outbreak, CITIES, COLORS, CUBES_PER_COLOR, EVENTS } = require('../outbreak');
const ids = Object.keys(CITIES);
if (ids.length !== 48) { console.log('CITY COUNT', ids.length); process.exit(1); }
const seen = new Set(['atl']), q = ['atl'];
while (q.length) for (const n of CITIES[q.shift()].links) if (!seen.has(n)) { seen.add(n); q.push(n); }
if (seen.size !== ids.length) { console.log('MAP NOT CONNECTED'); process.exit(1); }
const pick = a => a[Math.floor(Math.random() * a.length)];
const cardsTotal = 48 + Object.keys(EVENTS).length;
let wins = 0, losses = {}, errs = 0, games = 0, phases = {};
for (let g = 0; g < 2000; g++) {
  const G = new Outbreak();
  const n = 2 + (g % 3);
  for (let i = 0; i < n; i++) G.addPlayer('p' + i, 'P' + i);
  G.start({ difficulty: 4 + (g % 3) });
  let steps = 0;
  while (G.phase !== 'over' && steps++ < 8000) {
    phases[G.phase] = (phases[G.phase] || 0) + 1;
    for (const c of COLORS) { let s = G.supply[c]; for (const id of ids) s += G.cubes[id][c]; if (s !== CUBES_PER_COLOR) { console.log('CUBE LEAK', c, s); process.exit(1); } }
    // 플레이어 카드 보존 (나간 사람 없을 때)
    if (G.players.length === n) {
      const held = G.players.reduce((s, p) => s + p.hand.length + (p.stored ? 1 : 0), 0);
      const tot = held + G.playerDeck.filter(x => x !== 'epi').length + G.playerDiscard.filter(x => x !== 'epi').length + G.removedCards.filter(x => !CITIES[x]).length;
      if (tot !== cardsTotal) { console.log('CARD LEAK', tot, G.phase); process.exit(1); }
    }
    if (G.infDeck.length + G.infDiscard.length + G.removedCards.filter(x => CITIES[x]).length !== 48) { console.log('INF LEAK'); process.exit(1); }
    if (!['actions', 'discard', 'epidemic', 'preinfect'].includes(G.phase)) { console.log('BAD PHASE', G.phase); process.exit(1); }
    try {
      if (G.forecast) { const o = [...G.forecast.cards].sort(() => Math.random() - .5); G.command(G.forecast.pid, { op: 'forecast', order: o }); continue; }
      // 아무나 이벤트 사용
      if (Math.random() < 0.08) {
        const holder = G.players.find(p => p.hand.some(c => EVENTS[c]) || p.stored);
        if (holder) {
          const card = holder.stored && Math.random() < .5 ? holder.stored : holder.hand.find(c => EVENTS[c]) || holder.stored;
          G.command(holder.id, { op: 'event', card, target: card === 'ev:purge' ? pick(G.infDiscard) : pick(G.players).id, to: pick(ids), remove: G.stations[1] });
          continue;
        }
      }
      if (G.phase === 'epidemic' || G.phase === 'preinfect') { G.command(pick(G.players).id, { op: 'continue' }); continue; }
      if (G.phase === 'discard') { const pl = G.p(G.pendingDiscard); G.command(pl.id, { op: 'discard', card: pick(pl.hand) }); continue; }
      const pl = G.cur();
      const r = Math.random();
      const col = COLORS.find(c => !G.cures[c] && pl.hand.filter(x => CITIES[x] && CITIES[x].color === c).length >= (pl.role === 'scientist' ? 4 : 5));
      if (col && G.stations.includes(pl.city)) { G.command(pl.id, { op: 'act', type: 'cure', color: col }); continue; }
      if (col && r < 0.5) { G.command(pl.id, { op: 'act', type: 'shuttle', to: G.stations.find(s => s !== pl.city) || pl.city }); continue; }
      const here = COLORS.filter(c => G.cubes[pl.city][c]);
      const other = G.players.find(x => x !== pl && x.city === pl.city);
      if (here.length && r < 0.45) G.command(pl.id, { op: 'act', type: 'treat', color: here[0] });
      else if (r < 0.52) G.command(pl.id, { op: 'act', type: 'build', remove: G.stations[1] });
      else if (r < 0.58) G.command(pl.id, { op: 'act', type: Math.random() < .5 ? 'give' : 'take', with: other && other.id, card: pick([...pl.hand, ...(other ? other.hand : [])]) });
      else if (r < 0.63) G.command(pl.id, { op: 'act', type: 'direct', to: pick(pl.hand) });
      else if (r < 0.66) G.command(pl.id, { op: 'act', type: 'charter', to: pick(ids) });
      else if (r < 0.70) G.command(pl.id, { op: 'act', type: 'dispatch', target: pick(G.players).id, to: pick(ids), how: pick(['pawn', 'move', 'direct', 'charter', 'shuttle']) });
      else if (r < 0.73) G.command(pl.id, { op: 'act', type: 'opsmove', to: pick(ids), card: pick(pl.hand) });
      else if (r < 0.76) G.command(pl.id, { op: 'act', type: 'plan', card: pick(G.playerDiscard) });
      else if (r < 0.78) G.command(pl.id, { op: 'act', type: 'pass' });
      else G.command(pl.id, { op: 'act', type: 'move', to: pick(CITIES[pl.city].links) });
    } catch (e) {
      errs++;
      if (G.phase === 'actions' && !G.forecast) G.command(G.cur().id, { op: 'act', type: 'move', to: pick(CITIES[G.cur().city].links) });
    }
    if (Math.random() < 0.0003 && G.players.length > 1) G.removePlayer(pick(G.players).id);
  }
  if (G.phase !== 'over') { console.log('NOT FINISHED', G.phase); process.exit(1); }
  games++;
  if (G.result.win) wins++; else losses[G.result.reason] = (losses[G.result.reason] || 0) + 1;
}
console.log({ games, wins, losses, rejectedRandomActions: errs, phases });
