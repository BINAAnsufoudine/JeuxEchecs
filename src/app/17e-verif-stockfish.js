  /* ---------- Vérification des fautes par Stockfish ----------
     L'analyse rapide (moteur maison, peu profond) prend souvent un sacrifice gagnant pour une faute.
     Chaque coup qu'elle signale est revu par Stockfish à pleine force : s'il juge le coup bon, la faute
     disparaît (un sacrifice juste devient même « coup brillant »), sinon il donne le vrai meilleur coup.
     Un moteur à part, chargé à la demande et libéré après une minute d'inactivité. */
  let sfvWorker = null, sfvFailed = false, sfvQueue = Promise.resolve(), sfvIdle = 0;
  const SFV_CLASSES = [[15, 'best'], [60, 'good'], [150, 'inaccuracy'], [320, 'mistake'], [Infinity, 'blunder']];
  const SFV_VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  function sfvAvailable() { return !sfvFailed && typeof WebAssembly === 'object' && typeof Worker === 'function'; }
  function sfvEngine() {
    if (!sfvWorker) {
      sfvWorker = new Worker('stockfish.js');
      sfvWorker.onerror = () => { sfvFailed = true; try { sfvWorker.terminate(); } catch { /* déjà arrêté */ } sfvWorker = null; };
      sfvWorker.postMessage('uci');
      sfvWorker.postMessage('setoption name Hash value 16');
    }
    clearTimeout(sfvIdle);
    return sfvWorker;
  }
  function sfvRelease() {
    clearTimeout(sfvIdle);
    sfvIdle = setTimeout(() => { if (sfvWorker) { sfvWorker.terminate(); sfvWorker = null; } }, 60000);
  }
  // Évaluation (centipions, du point de vue du camp qui doit jouer) et meilleur coup d'une position
  function sfvEval(fen, moves = [], depth = 18, ms = 2000) {
    const run = () => new Promise((resolve) => {
      if (!sfvAvailable()) { resolve(null); return; }
      let w;
      try { w = sfvEngine(); } catch { sfvFailed = true; resolve(null); return; }
      let score = null, done = false;
      const finish = (val) => {
        if (done) return;
        done = true; clearTimeout(guard); w.removeEventListener('message', onMsg); resolve(val);
      };
      const onMsg = (e) => {
        const line = String(e.data);
        if (line.startsWith('info') && / score /.test(line) && !/ lowerbound| upperbound/.test(line)) {
          const m = line.match(/ score (cp|mate) (-?\d+)/);
          if (m) score = m[1] === 'cp' ? +m[2] : (+m[2] > 0 ? 10000 - +m[2] * 10 : -10000 - +m[2] * 10);
        } else if (line.startsWith('bestmove')) {
          const best = line.split(' ')[1];
          // plus aucun coup : mat ou pat
          if (!best || best === '(none)') finish({ score: score == null ? 0 : score, best: null });
          else finish(score == null ? null : { score, best });
        }
      };
      const guard = setTimeout(() => { try { w.postMessage('stop'); } catch { /* moteur perdu */ } setTimeout(() => finish(score == null ? null : { score, best: null }), 400); }, ms + 4000);
      w.addEventListener('message', onMsg);
      w.postMessage('ucinewgame');
      w.postMessage(`position fen ${fen}${moves.length ? ` moves ${moves.join(' ')}` : ''}`);
      w.postMessage(`go depth ${depth} movetime ${ms}`);
    });
    const p = sfvQueue.then(run, run);
    sfvQueue = p.then(() => {}, () => {});
    return p;
  }
  const sfvClamp = (x) => Math.max(-1500, Math.min(1500, x));
  // Perte du coup joué selon Stockfish ; null si le moteur n'a pas pu répondre
  async function sfvLoss(fen, uci) {
    const before = await sfvEval(fen);
    if (!before) return null;
    if (before.best === uci) return { loss: 0, best: uci, bestScore: before.score, playedScore: before.score };
    const after = await sfvEval(fen, [uci]);
    if (!after) return null;
    const bestScore = before.score, playedScore = -after.score;
    let loss = Math.max(0, bestScore - playedScore);
    // déjà largement gagnant dans les deux cas : pas une faute
    if (Math.abs(bestScore) < 9000 && bestScore > 600 && playedScore > 600) loss = 0;
    return { loss: Math.min(1000, loss), best: before.best || uci, bestScore, playedScore };
  }
  // Vrai sacrifice : la pièce jouée (cavalier ou plus) peut être prise juste après, et l'échange coûte du
  // matériel (elle vaut plus que ce qu'elle a pris, et la case n'est pas défendue ou l'attaquant vaut moins).
  // Une parade forcée à un échec ne compte pas.
  function sfvOffersPiece(fen, uci) {
    try {
      const g = new Game(fen);
      if (g.inCheck()) return false;
      if (!g.playUci(uci)) return false;
      const last = g.lastMove(), val = (p) => (p ? SFV_VALUE[p.toLowerCase()] || 0 : 0);
      const mine = val(last.piece), took = val(last.captured);
      if (mine < 300 || mine <= took + 100) return false;
      const takers = window.Chess.legalMoves(g.state).filter((m) => m.to === last.to && m.captured);
      if (!takers.length) return false;
      const cheapest = takers.reduce((a, m) => (val(m.piece) < val(a.piece) ? m : a));
      if (val(cheapest.piece) < mine) return true;
      const after = new Game(window.Chess.toFen(g.state));
      after.playUci(window.Chess.toUci(cheapest));
      return !window.Chess.legalMoves(after.state).some((m) => m.to === last.to && m.captured);
    } catch { return false; }
  }

  // Revue d'une partie : chaque coup est repris par Stockfish (qualité, meilleur coup, courbe, précision)
  async function sfRefineReview(fen0, moves, review, onProgress) {
    if (!review || review.sf || !Array.isArray(review.marks) || !sfvAvailable()) return review;
    const g = new Game(fen0), fens = [];
    for (const u of moves) { fens.push(window.Chess.toFen(g.state)); if (!g.playUci(u)) break; }
    // Une évaluation Stockfish par position (≈ 1 s chacune) : la perte d'un coup = meilleur score avant
    // le coup moins le score obtenu après. Toute la partie est revue, pas seulement les fautes signalées.
    const n = Math.min(review.marks.length, fens.length, 160);
    fens.push(window.Chess.toFen(g.state));
    const evals = [];
    for (let i = 0; i <= n; i++) {
      if (onProgress) onProgress(i, n + 1, true);
      evals[i] = await sfvEval(fens[i], [], 16, 1000);
      if (!evals[i] && sfvFailed) { sfvRelease(); return review; }
    }
    if (onProgress) onProgress(n + 1, n + 1, true);
    for (let i = 0; i < n; i++) {
      const before = evals[i], after = evals[i + 1], mark = review.marks[i];
      if (!before || !after || !mark) continue;
      const bestScore = before.score, playedScore = -after.score;
      let loss = before.best === moves[i] ? 0 : Math.max(0, bestScore - playedScore);
      if (bestScore > 600 && playedScore > 600) loss = 0; // déjà largement gagnant
      loss = Math.min(1000, loss);
      let quality = (SFV_CLASSES.find(([limit]) => loss <= limit) || SFV_CLASSES[SFV_CLASSES.length - 1])[1];
      if (loss <= 15) quality = sfvOffersPiece(fens[i], moves[i]) ? 'brilliant' : 'excellent';
      mark[0] = quality; mark[1] = Math.round(loss); mark[2] = before.best || moves[i];
    }
    // évaluations du point de vue des Blancs
    if (Array.isArray(review.ev)) for (let i = 0; i <= n && i < review.ev.length; i++) {
      if (evals[i]) review.ev[i] = sfvClamp(fens[i].split(' ')[1] === 'w' ? evals[i].score : -evals[i].score);
    }
    sfvRelease();
    // précision recalculée avec les pertes corrigées
    const sums = { w: [0, 0], b: [0, 0] };
    review.marks.forEach((m, i) => {
      if (!m || !fens[i] || i >= n) return;
      const c = fens[i].split(' ')[1];
      sums[c][0] += 100 * Math.exp(-(m[1] || 0) / 300); sums[c][1]++;
    });
    review.accuracy = { w: sums.w[1] ? Math.round(sums.w[0] / sums.w[1]) : null, b: sums.b[1] ? Math.round(sums.b[0] / sums.b[1]) : null };
    review.sf = true;
    return review;
  }

  // Fautes relevées dans une partie (programme, problèmes personnels) : celles que Stockfish juge
  // correctes sont retirées ; pour les autres, la solution proposée est celle de Stockfish si l'ancienne était fausse.
  async function sfFilterErrors(errors) {
    if (!Array.isArray(errors) || !errors.length || !sfvAvailable()) return errors;
    const kept = [];
    for (const e of errors.slice(0, 25)) {
      const r = await sfvLoss(e.fen, e.played);
      if (!r) { kept.push(e); if (sfvFailed) { kept.push(...errors.slice(errors.indexOf(e) + 1)); break; } continue; }
      if (r.loss < 150) continue; // sacrifice correct ou faute minime
      e.loss = Math.round(r.loss); e.sf = true;
      const first = Array.isArray(e.line) && e.line[0];
      if (r.best && first !== r.best) {
        const alt = first ? await sfvEval(e.fen, [first]) : null;
        // la solution maison perd plus de 60 centipions : on garde le coup de Stockfish seul
        if (!alt || r.bestScore - (-alt.score) > 60) { e.line = [r.best]; e.best = r.best; e.alts = []; }
        else if (!e.alts || !e.alts.includes(r.best)) e.alts = (e.alts || []).concat(r.best);
      }
      kept.push(e);
    }
    if (errors.length > 25) kept.push(...errors.slice(25));
    sfvRelease();
    return kept;
  }

  // Fautes déjà enregistrées avant cette vérification : revues une fois par Stockfish, en arrière-plan,
  // quelques-unes par séance. Celles qui n'en étaient pas disparaissent, les autres reçoivent la bonne solution.
  let sfRecheckDone = false;
  async function sfRecheckMistakes() {
    if (sfRecheckDone || !sfvAvailable()) return;
    sfRecheckDone = true;
    const todo = store.get('mistakes', []).filter((m) => !m.solved && !m.sf && !m.sfChecked).slice(-12)
      .map((m) => ({ id: m.id, fen: m.fen, played: uciOf(m), line: (m.line || []).slice(), alts: (m.alts || []).slice() }))
      .filter((e) => e.played);
    if (!todo.length) return;
    const kept = await sfFilterErrors(todo.map((e) => ({ ...e })));
    if (sfvFailed) return;
    const keptById = new Map(kept.map((e) => [e.id, e]));
    const all = store.get('mistakes', []);
    const next = all.filter((m) => !todo.some((e) => e.id === m.id) || keptById.has(m.id)).map((m) => {
      const e = keptById.get(m.id);
      if (!e) return m;
      return Object.assign(m, { line: e.line, alts: e.alts, sfChecked: true, sf: !!e.sf });
    });
    store.set('mistakes', next);
  }
  // pas pendant une partie, pour ne pas ralentir l'ordinateur adverse
  (function sfRecheckLater() {
    setTimeout(() => {
      if (document.body.dataset.screen === 'game' || document.hidden) return sfRecheckLater();
      sfRecheckMistakes().catch(() => {});
    }, 45000);
  })();
