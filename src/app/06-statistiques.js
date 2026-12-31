  /* ---------- Statistiques ---------- */
  function estimatedElo() {
    const player = playerProfile();
    let rating = player.rating;
    if (rating === null) {
      const gameRating = gamePerformance();
      const done = store.get('pzdone', {}), bank = window.PUZZLES || [];
      const outcomes = Object.entries(done).map(([id, outcome]) => {
        const puzzle = bank.find((item) => item.id === id);
        return puzzle ? { challenge: 400 + Math.max(1, puzzle.rating || puzzle.level * 3 - 1) * 200, score: outcome === 's' ? 1 : 0 } : null;
      }).filter(Boolean);
      const puzzleRating = outcomes.length
        ? outcomes.reduce((sum, item) => sum + item.challenge, 0) / outcomes.length + 250 * (outcomes.reduce((sum, item) => sum + item.score, 0) / outcomes.length - 0.5)
        : null;
      rating = gameRating === null ? puzzleRating : puzzleRating === null ? gameRating : (gameRating * 0.75 + puzzleRating * 0.25);
    }
    return Math.round(Math.max(100, Math.min(3000, rating === null ? 600 : rating)) / 10) * 10;
  }
  function updatePlayerRating(opponentElo, score, k, kind) {
    const player = playerProfile();
    const current = player.rating === null ? (gamePerformance() ?? 600) : player.rating;
    const expected = 1 / (1 + Math.pow(10, (opponentElo - current) / 400));
    player.rating = Math.round(Math.max(100, Math.min(3000, current + k * (score - expected))) / 10) * 10;
    player[kind] = (player[kind] || 0) + 1;
    store.set('player', player);
    // courbe de progression : l'Elo après chaque partie (le point de départ est ajouté à la première)
    const hist = store.get('eloHist', []);
    if (!hist.length) hist.push({ t: Date.now() - 1000, r: Math.round(current / 10) * 10 });
    hist.push({ t: Date.now(), r: player.rating, s: score });
    store.set('eloHist', hist.slice(-300));
    // le même Elo est visible des autres joueurs, quel que soit le mode où il a changé
    if (window.Online && window.Online.user) window.Online.setElo(estimatedElo());
  }
  // Les problèmes et leçons ne changent plus l'Elo : il ne dépend que des parties jouées
  function countPuzzle() { const p = playerProfile(); p.puzzles = (p.puzzles || 0) + 1; store.set('player', p); }
  function recordStat(level, outcome) {
    const stats = store.get('stats', {});
    const row = stats[level] || { win: 0, loss: 0, draw: 0 };
    row[outcome]++;
    stats[level] = row;
    store.set('stats', stats);
  }
  /* Araignée des compétences : mesurée uniquement sur tes parties contre l'ordinateur.
     Base = ta performance (force des niveaux affrontés et résultats), puis chaque thème
     est corrigé selon la fréquence de ses fautes dans tes parties analysées. */
  function gamePerformance() {
    const stats = store.get('stats', {});
    let n = 0, opp = 0, score = 0;
    for (const [l, r] of Object.entries(stats)) {
      if (!LEVEL_NAMES[l]) continue;
      const k = r.win + r.draw + r.loss;
      n += k; opp += LEVEL_ELO[+l] * k; score += r.win - r.loss;
    }
    return n ? Math.round(opp / n + (400 * score) / n) : null;
  }
  function skillOf(row, base) {
    const recent = row.recent.slice(-10);
    const games = recent.length;
    if (!games || base === null) return { value: base || 800, data: false };
    const avg = recent.reduce((x, y) => x + y, 0) / games; // fautes par partie dans ce thème
    const r = base + 150 - Math.min(500, avg * 300);
    return { value: Math.round(Math.max(100, Math.min(3000, r)) / 10) * 10, data: true };
  }
  // Problèmes d'un thème : même calcul que pour l'Elo estimé (difficulté moyenne affrontée, corrigée par la réussite)
  function puzzleSkills() {
    const done = store.get('pzdone', {}), byTheme = {};
    for (const p of BANK) {
      const outcome = done[p.id];
      if (!outcome || !p.theme) continue;
      const t = byTheme[p.theme] || (byTheme[p.theme] = { n: 0, challenge: 0, score: 0 });
      t.n++; t.challenge += 400 + Math.max(1, p.rating || p.level * 3 - 1) * 200; t.score += outcome === 's' ? 1 : 0;
    }
    const out = {};
    for (const [k, t] of Object.entries(byTheme)) out[k] = { n: t.n, value: Math.round(Math.max(100, Math.min(3000, t.challenge / t.n + 250 * (t.score / t.n - 0.5))) / 10) * 10 };
    return out;
  }
  function skillRadar() {
    const c = loadCoach();
    const SHORT = L({ mat: 'Mat', defense: 'Défense', prise: 'Prises', fourchette: 'Fourchettes', clouage: 'Clouages', tactique: 'Combinaisons', finale: 'Finales' }, { mat: 'Mates', defense: 'Defense', prise: 'Captures', fourchette: 'Forks', clouage: 'Pins', tactique: 'Combinations', finale: 'Endgames' });
    const base = gamePerformance(), puzzles = puzzleSkills();
    // chaque thème combine tes parties analysées et tes problèmes de ce thème (60 / 40 quand les deux existent)
    const axes = PZ_KEYS.map((k) => {
      const game = skillOf(themeRow(c, k), base), pz = puzzles[k];
      const value = game.data && pz ? Math.round((game.value * 0.6 + pz.value * 0.4) / 10) * 10 : pz && !game.data ? pz.value : game.value;
      return { k, name: SHORT[k] || PZ[k].name, value, data: game.data || !!pz, puzzles: pz ? pz.n : 0 };
    });
    const puzzleCount = Object.values(puzzles).reduce((sum, t) => sum + t.n, 0);
    const any = axes.some((a) => a.data);
    const W = 340, H = 300, cx = W / 2, cy = 158, R = 96, MIN = 0, MAX = 3000;
    const n = axes.length, ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const at = (i, v) => { const r = (R * (v - MIN)) / (MAX - MIN); return [cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r]; };
    let g = '';
    for (const v of [750, 1500, 2250, 3000]) g += `<polygon points="${axes.map((_, i) => at(i, v).join(',')).join(' ')}" class="rd-grid"/>`;
    axes.forEach((_, i) => { const [x, y] = at(i, MAX); g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" class="rd-grid"/>`; });
    for (const v of [750, 1500, 2250, 3000]) g += `<text x="${cx + 3}" y="${cy - (R * (v - MIN)) / (MAX - MIN) + 10}" class="rd-scale">${v}</text>`;
    const pts = axes.map((a, i) => at(i, a.value));
    g += `<polygon points="${pts.map((p) => p.join(',')).join(' ')}" class="rd-area${any ? '' : ' empty'}"/>`;
    g += pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" class="rd-dot"/>`).join('');
    axes.forEach((a, i) => {
      const [x, y0] = at(i, MAX + 430), cos = Math.cos(ang(i)), y = y0 - (i === 0 ? 14 : 0);
      const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
      g += `<text x="${x}" y="${y}" text-anchor="${anchor}" class="rd-label">${a.name}</text><text x="${x}" y="${y + 14}" text-anchor="${anchor}" class="rd-val">${a.data ? a.value : '—'}</text>`;
    });
    const best = axes.filter((a) => a.data).sort((a, b) => b.value - a.value);
    const sources = [
      c.games ? L(`tes ${c.games} partie${c.games > 1 ? 's' : ''} analysée${c.games > 1 ? 's' : ''}${base !== null ? ` (performance ${base})` : ''}`, `your ${c.games} analysed game${c.games === 1 ? '' : 's'}${base !== null ? ` (performance ${base})` : ''}`) : '',
      puzzleCount ? L(`tes ${puzzleCount} problème${puzzleCount > 1 ? 's' : ''}`, `your ${puzzleCount} puzzle${puzzleCount === 1 ? '' : 's'}`) : '',
    ].filter(Boolean).join(L(' et ', ' and '));
    const note = !any ? L("Joue des parties contre l'ordinateur ou résous des problèmes : chaque thème recevra une note.", 'Play games against the computer or solve puzzles: each theme will get a rating.')
      : L(`Mesuré sur ${sources}. Point fort : ${best[0].name} (${best[0].value}). À travailler : ${best[best.length - 1].name} (${best[best.length - 1].value}).`,
        `Measured on ${sources}. Strength: ${best[0].name} (${best[0].value}). To work on: ${best[best.length - 1].name} (${best[best.length - 1].value}).`);
    return `<h3 class="pz-section">${L('Mes compétences par thème', 'My skills by theme')}</h3><svg class="radar" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L('Araignée des compétences par thème', 'Skills radar by theme')}">${g}</svg><p class="pz-cap">${note}</p>`;
  }
  // Tactiques : problèmes réussis ou ratés par thème (programme, parcours, thèmes) et entraînements (mats, finales, ouvertures)
  function tacticsStats() {
    const c = loadCoach(), pct = (ok, n) => (n ? `${Math.round((100 * ok) / n)} %` : '—');
    const rows = PZ_KEYS.map((k) => ({ k, row: c.themes[k] })).filter((x) => x.row && (x.row.solved || x.row.failed));
    const drills = store.get('drills', {});
    const kinds = [['mate', L('Mats', 'Checkmates')], ['end', L('Finales', 'Endgames')], ['open', L('Ouvertures', 'Openings')]].filter(([k]) => drills[k] && drills[k].tot);
    const total = playerProfile().puzzles || 0;
    if (!rows.length && !kinds.length) return `<h3 class="pz-section">${L('Tactiques', 'Tactics')}</h3><p class="empty">${L('Résous des problèmes ou fais un entraînement : tes résultats par thème apparaîtront ici.', 'Solve puzzles or do some training: your results by theme will appear here.')}</p>`;
    let html = `<h3 class="pz-section">${L('Tactiques', 'Tactics')}</h3><p class="pz-cap">${L(`${total} problème${total > 1 ? 's' : ''} joué${total > 1 ? 's' : ''} au total.`, `${total} puzzle${total === 1 ? '' : 's'} played in all.`)}</p>`;
    if (rows.length) html += `<table class="stats-table"><thead><tr><th>${L('Thème', 'Theme')}</th><th>${L('Réussis', 'Solved')}</th><th>${L('Ratés', 'Missed')}</th><th>%</th><th>${L('Niveau', 'Level')}</th></tr></thead><tbody>${rows.map(({ k, row }) => `<tr><td>${escHtml(PZ[k].name)}</td><td>${row.solved || 0}</td><td>${row.failed || 0}</td><td>${pct(row.solved || 0, (row.solved || 0) + (row.failed || 0))}</td><td>${row.level || 1}</td></tr>`).join('')}</tbody></table>`;
    if (kinds.length) html += `<table class="stats-table"><thead><tr><th>${L('Entraînement', 'Training')}</th><th>${L('Réussis', 'Solved')}</th><th>${L('Joués', 'Played')}</th><th>%</th><th>${L('Niveau', 'Level')}</th></tr></thead><tbody>${kinds.map(([k, name]) => { const d = drills[k]; return `<tr><td>${name}</td><td>${d.ok || 0}</td><td>${d.tot}</td><td>${pct(d.ok || 0, d.tot)}</td><td>${Math.round(d.level || 1)}</td></tr>`; }).join('')}</tbody></table>`;
    return html;
  }
  /* ---------- Progression : courbe de l'Elo et bilan de la semaine ---------- */
  // Niveau montré dans une partie analysée (précision des coups du joueur), pour la seconde courbe
  function recordGamePerf(marks, side, fen) {
    if (!Array.isArray(marks) || !side) return;
    // la partie peut commencer par un coup noir (position libre)
    const shift = fen && fen.split(' ')[1] === 'b' ? 1 : 0;
    const elo = gameElo(shift ? [null].concat(marks) : marks, side);
    if (elo == null) return;
    const list = store.get('perfHist', []);
    list.push({ t: Date.now(), e: elo });
    store.set('perfHist', list.slice(-200));
  }
  function progressChart() {
    const hist = store.get('eloHist', []), perf = store.get('perfHist', []);
    if (hist.length < 2 && perf.length < 2) return `<h3 class="pz-section">${L('Ma progression', 'My progress')}</h3><p class="empty">${L('Joue quelques parties contre l’ordinateur ou en ligne : la courbe de ton Elo apparaîtra ici, partie après partie.', 'Play a few games against the computer or online: your Elo curve will appear here, game after game.')}</p>`;
    const W = 340, H = 150, pad = 30;
    const all = hist.map((h) => h.r).concat(perf.map((p) => p.e));
    let lo = Math.min(...all), hi = Math.max(...all);
    if (hi - lo < 100) { lo -= 50; hi += 50; }
    lo = Math.floor(lo / 50) * 50; hi = Math.ceil(hi / 50) * 50;
    const y = (v) => H - 18 - ((v - lo) / (hi - lo)) * (H - 30);
    const line = (vals) => vals.map((v, i) => `${(pad + (vals.length < 2 ? 0 : (i / (vals.length - 1)) * (W - pad - 8))).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    let g = '';
    for (const v of [lo, Math.round((lo + hi) / 100) * 50, hi]) g += `<line class="pg-grid" x1="${pad}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}"/><text class="pg-scale" x="${pad - 4}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    const perfVals = perf.slice(-40).map((p) => p.e);
    if (perfVals.length >= 2) g += `<polyline class="pg-perf" points="${line(perfVals)}"/>`;
    const eloVals = hist.slice(-60).map((h) => h.r);
    if (eloVals.length >= 2) g += `<polyline class="pg-elo" points="${line(eloVals)}"/>`;
    const last = eloVals[eloVals.length - 1], first = eloVals[0];
    const delta = eloVals.length >= 2 ? last - first : 0;
    const legend = `<span class="pg-key elo"></span>${L('Elo', 'Elo')}${perfVals.length >= 2 ? ` <span class="pg-key perf"></span>${L('niveau montré dans chaque partie analysée', 'level shown in each analysed game')}` : ''}`;
    const note = eloVals.length >= 2 ? L(`Sur tes ${eloVals.length - 1} dernières parties : ${delta >= 0 ? '+' : ''}${delta} points (de ${first} à ${last}).`, `Over your last ${eloVals.length - 1} games: ${delta >= 0 ? '+' : ''}${delta} points (from ${first} to ${last}).`) : '';
    return `<h3 class="pz-section">${L('Ma progression', 'My progress')}</h3><svg class="progress-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L('Courbe de l’Elo partie après partie', 'Elo curve game after game')}">${g}</svg><p class="pz-cap">${legend}<br>${note}</p>`;
  }
  // Bilan des 7 derniers jours, comparé aux 7 jours d'avant
  function weeklyReport() {
    const now = Date.now(), WEEK = 7 * 86400000, from = now - WEEK, prev = from - WEEK;
    const games = store.get('archive', []).concat(store.get('onlineArchive', []).map((g) => ({ ...g, mode: 'online' })));
    const inWeek = games.filter((g) => g.id >= from), lastWeek = games.filter((g) => g.id >= prev && g.id < from);
    if (!inWeek.length) return `<h3 class="pz-section">${L('Bilan de la semaine', 'This week')}</h3><p class="empty">${L('Aucune partie ces 7 derniers jours. Une partie, et ton bilan de la semaine se remplit.', 'No game in the last 7 days. Play one and your weekly review fills up.')}</p>`;
    let w = 0, d = 0, l = 0;
    for (const g of inWeek) {
      if (g.result === '1/2-1/2') d++;
      else if (g.result === '1-0' || g.result === '0-1') ((g.result === '1-0') === (g.color === 'w') ? w++ : l++);
    }
    // ouvertures jouées
    const openings = new Map();
    for (const g of inWeek) {
      if (g.fen || !g.moves || g.moves.length < 4 || !window.Coach) continue;
      const name = window.Coach.openingName(g.moves);
      if (name) openings.set(name, (openings.get(name) || 0) + 1);
    }
    const topOpenings = [...openings.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, k]) => `${escHtml(n)}${k > 1 ? ` ×${k}` : ''}`);
    // fautes par partie analysée, et la phase de jeu qui en concentre le plus
    const mistakes = store.get('mistakes', []);
    const perGame = (list) => {
      const ids = new Set(list.filter((g) => g.analysed && g.mode !== 'online').map((g) => g.id));
      if (!ids.size) return null;
      return mistakes.filter((m) => ids.has(m.date)).length / ids.size;
    };
    const now7 = perGame(inWeek), before7 = perGame(lastWeek);
    const phases = { ouverture: 0, milieu: 0, finale: 0 };
    for (const m of mistakes) if (m.date >= from && phases[m.phase] != null) phases[m.phase]++;
    const weakest = Object.entries(phases).sort((a, b) => b[1] - a[1])[0];
    const PHASE = { ouverture: L('l’ouverture', 'the opening'), milieu: L('le milieu de partie', 'the middlegame'), finale: L('la finale', 'the endgame') };
    const hist = store.get('eloHist', []).filter((h) => h.t >= from);
    const before = store.get('eloHist', []).filter((h) => h.t < from).pop();
    const eloDelta = hist.length ? hist[hist.length - 1].r - (before ? before.r : hist[0].r) : null;
    const puzzles = Object.values(store.get('drills', {})).reduce((n, k) => n + (k.tot || 0), 0);
    const rows = [
      [L('Parties', 'Games'), `${inWeek.length} <small>(${w} ${L('V', 'W')} · ${d} ${L('N', 'D')} · ${l} ${L('D', 'L')})</small>${lastWeek.length ? ` <small>${L(`semaine d’avant : ${lastWeek.length}`, `week before: ${lastWeek.length}`)}</small>` : ''}`],
      eloDelta != null ? [L('Elo', 'Elo'), `${eloDelta >= 0 ? '+' : ''}${eloDelta} ${L('points', 'points')}`] : null,
      topOpenings.length ? [L('Ouvertures jouées', 'Openings played'), topOpenings.join(', ')] : null,
      now7 != null ? [L('Fautes par partie', 'Mistakes per game'), `${NUM(Math.round(now7 * 10) / 10)}${before7 != null ? ` <small>(${L('avant', 'before')} ${NUM(Math.round(before7 * 10) / 10)}${now7 < before7 ? L(' : tu en évites plus 👍', ': you avoid more of them 👍') : now7 > before7 ? L(' : plus d’attention', ': take more care') : ''})</small>` : ''}`] : null,
      weakest && weakest[1] ? [L('Phase à travailler', 'Phase to work on'), `${PHASE[weakest[0]]} <small>(${weakest[1]} ${L(`faute${weakest[1] > 1 ? 's' : ''}`, `mistake${weakest[1] > 1 ? 's' : ''}`)})</small>`] : null,
      puzzles ? [L('Entraînements (total)', 'Training (total)'), `${puzzles}`] : null,
    ].filter(Boolean);
    return `<h3 class="pz-section">${L('Bilan de la semaine', 'This week')}</h3><table class="stats-table week-table"><tbody>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</tbody></table>`;
  }
  function renderStats() {
    const stats = store.get('stats', {});
    const body = $('stats-body');
    const levels = Object.keys(stats).filter((l) => LEVEL_NAMES[l]).sort((a, b) => a - b);
    const radar = progressChart() + weeklyReport() + skillRadar() + tacticsStats();
    if (!levels.length) {
      body.innerHTML = radar + L('<p class="empty">Aucune partie terminée contre l\'ordinateur pour l\'instant.<br>Vos résultats apparaîtront ici.</p>', '<p class="empty">No finished game against the computer yet.<br>Your results will appear here.</p>');
      return;
    }
    let total = { win: 0, loss: 0, draw: 0 };
    let rows = '';
    for (const l of levels) {
      const s = stats[l];
      total.win += s.win; total.loss += s.loss; total.draw += s.draw;
      const n = s.win + s.loss + s.draw;
      rows += `<tr><td>${LEVEL_NAMES[l]} <small>(${LEVEL_ELO[l]})</small></td><td>${s.win}</td><td>${s.draw}</td><td>${s.loss}</td><td>${n ? Math.round((100 * s.win) / n) : 0} %</td></tr>`;
    }
    const n = total.win + total.loss + total.draw;
    body.innerHTML = radar + `<h3 class="pz-section">${L("Résultats contre l'ordinateur", 'Results against the computer')}</h3><table class="stats-table"><thead><tr><th>${L('Niveau', 'Level')}</th><th>${L('V', 'W')}</th><th>${L('N', 'D')}</th><th>${L('D', 'L')}</th><th>${L('Réussite', 'Win rate')}</th></tr></thead><tbody>${rows}</tbody>
      <tfoot><tr><td><b>Total</b></td><td>${total.win}</td><td>${total.draw}</td><td>${total.loss}</td><td>${Math.round((100 * total.win) / n)} %</td></tr></tfoot></table>
      <button class="btn ghost wide" id="btn-reset-stats">${L('Remettre à zéro', 'Reset')}</button>`;
    $('btn-reset-stats').onclick = () => modal({
      title: L('Effacer les statistiques ?', 'Clear the statistics?'), actions: [
        { label: L('Effacer', 'Clear'), primary: true, onClick: () => { store.del('stats'); renderStats(); } },
        { label: L('Annuler', 'Cancel'), ghost: true },
      ],
    });
  }

