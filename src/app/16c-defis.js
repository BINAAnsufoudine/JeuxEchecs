  /* ---------- Défis contre l'ordinateur : finales, ouvertures, milieux de jeu ----------
     Chaque défi est une vraie partie contre l'ordinateur, notée de 0 à 3 étoiles :
     - finales : gagner (ou annuler) ; les étoiles dépendent du nombre de coups, comparé au chemin le plus court ;
     - ouvertures : jouer les coups de l'ouverture de mémoire (l'ordinateur suit la théorie), puis six coups
       libres ; étoiles : défi terminé, aucune erreur de théorie, position correcte à la fin selon Stockfish ;
     - milieux de jeu : reprendre une partie célèbre au milieu, dix coups contre l'ordinateur, puis Stockfish
       compare la position finale à celle de départ.
     Ces parties ne comptent pas pour l'Elo. Meilleur résultat de chaque défi dans store « challenges ». */
  const CHAL_END = [
    { id: 'kqk', par: 7 }, { id: 'krk', par: 14 }, { id: 'kbbk', par: 17 },
    { id: 'kpk', par: 19, fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', color: 'w', goal: 'win', name: L('Roi et pion contre roi', 'King and pawn against king') },
    { id: 'lucena', par: 22 }, { id: 'philidor', par: 0 },
  ];
  const CHAL_MID_PLIES = 20, CHAL_OPEN_EXTRA = 12;
  function challengeList() {
    const TRN = window.TRAINER || { ENDGAMES: [], OPENINGS: [], FAMOUS: [] }, out = [];
    for (const c of CHAL_END) {
      const e = c.fen ? c : TRN.ENDGAMES.find((x) => x.id === c.id);
      if (e) out.push({ id: `end:${c.id}`, kind: 'end', name: e.name, fen: e.fen, color: e.color, goal: e.goal, par: c.par });
    }
    for (const o of TRN.OPENINGS) {
      const g = new Game(), book = [];
      for (const s of o.san) { const r = g.playSan(s); if (!r) break; book.push(window.Chess.toUci(r.move)); }
      if (book.length >= 4) out.push({ id: `open:${o.id}`, kind: 'open', name: o.name, color: o.color, book });
    }
    for (const f of TRN.FAMOUS) {
      const ucis = [], g = new Game();
      for (const s of f.san) { const r = g.playSan(s); if (!r) break; ucis.push(window.Chess.toUci(r.move)); }
      [12, 18].forEach((move, k) => {
        const ply = (move - 1) * 2 + (f.color === 'b' ? 1 : 0);
        if (ply + 8 > ucis.length) return;
        const pos = new Game(); ucis.slice(0, ply).forEach((u) => pos.playUci(u));
        out.push({ id: `mid:${f.id}:${k}`, kind: 'mid', name: `${f.name} · ${L(`coup ${move}`, `move ${move}`)}`, players: f.players, fen: window.Chess.toFen(pos.state), color: f.color });
      });
    }
    return out;
  }
  let challengeCache = null;
  const challengeById = (id) => (challengeCache || (challengeCache = challengeList())).find((c) => c.id === id);
  const challengeStars = (id) => (store.get('challenges', {})[id] || {}).stars || 0;
  const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
  // Niveau de l'ordinateur : un peu au-dessus de l'Elo estimé du joueur (finales : le plus fort)
  function challengeLevel(kind) {
    if (kind === 'end') return MAX_GAME_LEVEL;
    const target = estimatedElo() + 100;
    let best = 1;
    for (let l = 1; l <= MAX_GAME_LEVEL; l++) if (Math.abs(LEVEL_ELO[l] - target) < Math.abs(LEVEL_ELO[best] - target)) best = l;
    return best;
  }
  function challengesHtml() {
    if (!challengeCache) challengeCache = challengeList();
    const groups = [
      ['end', L('Finales', 'Endgames'), L('Gagne (ou annule) contre l’ordinateur le plus fort. 3 étoiles si tu vas presque aussi vite que le chemin le plus court.', 'Win (or draw) against the strongest computer. 3 stars if you are almost as fast as the shortest path.')],
      ['open', L('Ouvertures', 'Openings'), L('Joue les coups de l’ouverture de mémoire, puis six coups libres. Une étoile pour finir, une sans erreur de théorie, une si ta position reste bonne.', 'Play the opening moves from memory, then six free moves. One star for finishing, one with no theory mistake, one if your position stays good.')],
      ['mid', L('Milieux de jeu', 'Middlegames'), L('Reprends une partie célèbre au milieu et joue dix coups contre l’ordinateur : garde ou augmente l’avantage.', 'Take over a famous game in the middle and play ten moves against the computer: keep or increase the advantage.')],
    ];
    const total = (challengeCache || []).reduce((n, c) => n + challengeStars(c.id), 0);
    let html = `<p class="level-help">${L(`Étoiles gagnées : ${total} / ${(challengeCache || []).length * 3}`, `Stars earned: ${total} / ${(challengeCache || []).length * 3}`)}</p>`;
    for (const [kind, title, help] of groups) {
      const items = (challengeCache || []).filter((c) => c.kind === kind);
      if (!items.length) continue;
      html += `<h3 class="pz-section">${escHtml(title)}</h3><p class="level-help">${escHtml(help)}</p><div class="replay-items">`;
      html += items.map((c) => {
        const s = challengeStars(c.id);
        const sub = c.kind === 'end' ? (c.goal === 'draw' ? L(`Tu joues les ${c.color === 'w' ? 'Blancs' : 'Noirs'} · obtiens la nulle`, `You play ${c.color === 'w' ? 'White' : 'Black'} · get the draw`) : L(`Tu joues les ${c.color === 'w' ? 'Blancs' : 'Noirs'} · mat en ${c.par} coups au mieux`, `You play ${c.color === 'w' ? 'White' : 'Black'} · mate in ${c.par} moves at best`))
          : c.kind === 'open' ? L(`Avec les ${c.color === 'w' ? 'Blancs' : 'Noirs'} · ${Math.ceil(c.book.length / 2)} coups de théorie`, `With ${c.color === 'w' ? 'White' : 'Black'} · ${Math.ceil(c.book.length / 2)} theory moves`)
            : `${c.players} · ${L(`tu joues les ${c.color === 'w' ? 'Blancs' : 'Noirs'}`, `you play ${c.color === 'w' ? 'White' : 'Black'}`)}`;
        return `<button type="button" class="btn replay-item" data-train="chal:${c.id.replace(/:/g, '|')}"><strong>${escHtml(c.name)} <span class="chal-stars${s ? ' got' : ''}">${starText(s)}</span></strong><span>${escHtml(sub)}</span></button>`;
      }).join('');
      html += '</div>';
    }
    return html;
  }
  function startChallenge(id) {
    const c = challengeById(id);
    if (!c) return;
    const conf = { mode: 'ai', playerColor: c.color, level: challengeLevel(c.kind), challenge: { id: c.id, kind: c.kind, errors: 0 } };
    if (c.fen) conf.fen = c.fen;
    const intro = c.kind === 'end'
      ? (c.goal === 'draw' ? L('Défends-toi et obtiens la nulle contre l’ordinateur le plus fort.', 'Defend and get the draw against the strongest computer.') : L(`Donne le mat le plus vite possible : le chemin le plus court fait ${c.par} coups.`, `Deliver mate as fast as you can: the shortest path is ${c.par} moves.`))
      : c.kind === 'open' ? L(`Joue la ${c.name} de mémoire : l’ordinateur suit la théorie. Si tu te trompes, tu rejoues ton coup.`, `Play the ${c.name} from memory: the computer follows the theory. If you go wrong, you replay your move.`)
        : L(`Tu reprends la partie (${c.players}). Joue dix coups contre l’ordinateur et garde l’avantage.`, `You take over the game (${c.players}). Play ten moves against the computer and keep the advantage.`);
    modal({
      title: c.name, text: intro,
      actions: [
        { label: L('Commencer', 'Start'), primary: true, onClick: () => {
          startGame(conf, [], null, c.color === 'b');
          $('game-title').textContent = `${L('Défi', 'Challenge')} · ${c.name}`;
          // milieu de jeu : évaluation de départ, pour comparer à la fin
          if (c.kind === 'mid') sfvEval(c.fen, [], 16, 1500).then((r) => { if (r && cfg && cfg.challenge && cfg.challenge.id === c.id) { cfg.challenge.startEval = r.score; save(); } sfvRelease(); });
        } },
        { label: L('Annuler', 'Cancel'), ghost: true },
      ],
    });
  }
  // Ouvertures : coup de l'ordinateur tiré de la théorie, tant qu'on y est
  function challengeBookMove() {
    const ch = cfg && cfg.challenge, c = ch && challengeById(ch.id);
    if (!c || c.kind !== 'open') return null;
    const ply = game.history.length;
    return ply < c.book.length ? c.book[ply] : null;
  }
  // Ouvertures : un coup du joueur qui sort de la théorie est repris
  function challengeRejects(res) {
    const ch = cfg.challenge, c = challengeById(ch.id);
    if (!c || c.kind !== 'open' || colorOf(res.move.piece) !== cfg.playerColor) return false;
    const ply = game.history.length - 1;
    if (ply >= c.book.length || window.Chess.toUci(res.move) === c.book[ply]) return false;
    game.undo();
    ch.errors = (ch.errors || 0) + 1;
    ch.missN = ch.lastMissPly === ply ? (ch.missN || 1) + 1 : 1; ch.lastMissPly = ply;
    let san = '';
    try { const g = new Game(cfg.fen); c.book.slice(0, ply).forEach((u) => g.playUci(u)); san = g.playUci(c.book[ply]).san; } catch { /* coup illisible */ }
    sounds.lose();
    toast(ch.missN >= 2 && san ? L(`Le coup de la théorie est ${san}.`, `The theory move is ${san}.`) : L(`Ce n'est pas le coup de la ${c.name}. Réessaie.`, `That is not the ${c.name} move. Try again.`));
    selected = -1; render();
    return true;
  }
  // Ouvertures et milieux : la partie s'arrête après le nombre de coups prévu, quand c'est au joueur de jouer
  function challengeLimitReached() {
    const ch = cfg.challenge, c = challengeById(ch.id);
    if (!c || c.kind === 'end' || game.turn !== cfg.playerColor) return false;
    const limit = c.kind === 'open' ? c.book.length + CHAL_OPEN_EXTRA : CHAL_MID_PLIES;
    return game.history.length >= limit;
  }
  function challengeStop() {
    result = { result: '*', reason: 'challenge' };
    render(); save();
    challengeEnd(null);
  }
  // Résultat : étoiles, meilleur score gardé, petite récompense quand on fait mieux
  async function challengeEnd(outcome) {
    const ch = cfg.challenge, c = challengeById(ch.id), snapCfg = { ...cfg };
    if (!c) return;
    let stars = 0, detail = '';
    const myMoves = Math.ceil(game.history.length / 2);
    if (c.kind === 'end') {
      const ok = c.goal === 'draw' ? outcome === 'draw' : outcome === 'win';
      if (ok) stars = c.goal === 'draw' || myMoves <= c.par + 4 ? 3 : myMoves <= Math.round(c.par * 1.6) + 6 ? 2 : 1;
      detail = ok ? (c.goal === 'draw' ? L('Nulle obtenue.', 'Draw secured.') : L(`Mat en ${myMoves} coups (le plus court : ${c.par}).`, `Mate in ${myMoves} moves (shortest: ${c.par}).`)) : L('Objectif manqué. Relis la méthode dans « Finales de base » et réessaie.', 'Goal missed. Reread the method in “Basic endgames” and try again.');
    } else {
      if (outcome === 'loss') { stars = 0; detail = L('Partie perdue.', 'Game lost.'); }
      else if (outcome === 'win') { stars = c.kind === 'open' ? (ch.errors ? 2 : 3) : 3; detail = L('Tu as gagné la partie !', 'You won the game!'); }
      else {
        modal({ title: L('Défi terminé', 'Challenge over'), text: L('Stockfish évalue la position…', 'Stockfish is evaluating the position…'), actions: [] });
        const fen = window.Chess.toFen(game.state);
        const r = await sfvEval(fen, [], 16, 1500);
        sfvRelease();
        const mine = r ? (game.turn === cfg.playerColor ? r.score : -r.score) : null;
        const fmt = (v) => (Math.abs(v) >= 9000 ? (v > 0 ? L('mat pour toi', 'mate for you') : L('mat contre toi', 'mate against you')) : `${v > 0 ? '+' : ''}${NUM(Math.round(v) / 100)}`);
        if (c.kind === 'open') {
          stars = 1 + (ch.errors ? 0 : 1) + (mine == null || mine >= -30 ? 1 : 0);
          detail = `${ch.errors ? L(`${ch.errors} erreur${ch.errors > 1 ? 's' : ''} de théorie.`, `${ch.errors} theory mistake${ch.errors > 1 ? 's' : ''}.`) : L('Aucune erreur de théorie.', 'No theory mistake.')} ${mine == null ? '' : L(`Position finale : ${fmt(mine)} pour toi.`, `Final position: ${fmt(mine)} for you.`)}`;
        } else {
          const start = ch.startEval;
          if (mine == null) { stars = 2; detail = L('Défi terminé (évaluation indisponible).', 'Challenge over (evaluation unavailable).'); }
          else {
            const delta = start == null ? mine : mine - start;
            stars = delta >= 50 || mine >= 9000 ? 3 : delta >= -60 ? 2 : delta >= -200 ? 1 : 0;
            detail = start == null ? L(`Position finale : ${fmt(mine)} pour toi.`, `Final position: ${fmt(mine)} for you.`)
              : L(`Au départ : ${fmt(start)}, à la fin : ${fmt(mine)} pour toi.`, `At the start: ${fmt(start)}, at the end: ${fmt(mine)} for you.`);
          }
        }
      }
    }
    const all = store.get('challenges', {}), prev = all[c.id] || { stars: 0 };
    if (stars > prev.stars) reward(5 * (stars - prev.stars), 10 * (stars - prev.stars), L('Défi contre l’ordinateur', 'Challenge against the computer'));
    all[c.id] = { stars: Math.max(prev.stars, stars), last: stars, at: Date.now() };
    store.set('challenges', all);
    const moves = game.uciList();
    setTimeout(() => modal({
      title: `${c.name} · ${starText(stars)}`,
      text: `${detail}${prev.stars && stars <= prev.stars ? L(`\nTon record : ${starText(prev.stars)}`, `\nYour best: ${starText(prev.stars)}`) : stars > prev.stars && prev.stars ? L('\nNouveau record !', '\nNew best!') : ''}`,
      actions: [
        { label: L('Rejouer le défi', 'Retry the challenge'), primary: true, onClick: () => startChallenge(c.id) },
        { label: L('Autres défis', 'Other challenges'), onClick: () => { returnTo = 'home'; renderTrain('challenges'); show('train'); } },
        ...(moves.length ? [{ label: L('Analyser', 'Analyse'), onClick: () => startReplay({ moves, fen: snapCfg.fen, result: (result && result.result) || '*', title: `${L('Défi', 'Challenge')} · ${c.name}`, flipped }, () => show('home')) }] : []),
        { label: L('Voir le plateau', 'View the board'), ghost: true },
      ],
    }), outcome ? Math.max(450, (b3d ? b3d.busyLeftMs() : 0) + 400) : 50);
  }
