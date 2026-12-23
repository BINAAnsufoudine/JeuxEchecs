  /* ---------- IA contre IA : pause, vitesse, commentaires, devinettes, reprise en main ---------- */
  let watchPaused = false, watchStepOnce = false, watchGuess = null, watchGuessNote = '', watchLastOpening = '';
  const WATCH_SPEEDS = { slow: 2200, normal: 700, fast: 150 };
  const watchDelay = () => WATCH_SPEEDS[setup.watchSpeed] || WATCH_SPEEDS.normal;
  const wSide = (c) => (c === 'w' ? L('les Blancs', 'White') : L('les Noirs', 'Black'));
  const wSideC = (c) => (c === 'w' ? L('Les Blancs', 'White') : L('Les Noirs', 'Black'));
  const WP_NAME = { p: ['pion', 'pawn'], n: ['cavalier', 'knight'], b: ['fou', 'bishop'], r: ['tour', 'rook'], q: ['dame', 'queen'], k: ['roi', 'king'] };
  // « le cavalier blanc », « la dame noire » / « the white knight »
  function wPiece(p) {
    const t = p.toLowerCase(), c = colorOf(p), fem = t === 'r' || t === 'q';
    return L(`${fem ? 'la' : 'le'} ${WP_NAME[t][0]} ${c === 'w' ? (fem ? 'blanche' : 'blanc') : (fem ? 'noire' : 'noir')}`, `the ${c === 'w' ? 'white' : 'black'} ${WP_NAME[t][1]}`);
  }
  const wCap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

  // Une partie IA contre IA (re)commence : rien en pause, pas de devinette en cours
  function resetWatch() { watchPaused = false; watchStepOnce = false; watchGuess = null; watchGuessNote = ''; watchLastOpening = ''; }

  // Faut-il arrêter la partie avant le prochain coup (pause ou devinette) ? Renvoie true si l'ordinateur ne doit pas jouer maintenant.
  function watchHold() {
    if (!cfg.watch || result) return false;
    if (watchGuess) return true;
    if (watchPaused && !watchStepOnce) { renderStatus(); renderWatchBar(); return true; }
    watchStepOnce = false;
    // De temps en temps, on demande au joueur de deviner le coup qui va être joué
    const n = game.history.length;
    if (setup.watchGuess && n >= 4 && n - (cfg.lastGuessPly ?? -9) >= 4 && Math.random() < 0.35) {
      watchGuess = { ply: n, uci: null };
      cfg.lastGuessPly = n;
      selected = -1;
      setCoachMessage(L(`À toi de deviner : quel coup vont jouer ${wSide(game.turn)} ? Joue-le sur l'échiquier.`, `Your turn to guess: which move will ${wSide(game.turn)} play? Play it on the board.`), 'happy', settings.voice);
      render();
      return true;
    }
    return false;
  }

  // Le joueur a proposé un coup : on le garde, puis l'ordinateur joue le sien
  function watchSubmitGuess(from, to, promo) {
    const legal = game.movesFrom(from).find((m) => m.to === to && (!m.promo || m.promo === (promo || 'q')));
    if (!legal || !watchGuess) return;
    const probe = new Game(window.Chess.toFen(game.state));
    const res = probe.play(from, to, promo);
    watchGuess.uci = window.Chess.toUci(legal);
    watchGuess.san = res ? res.san : watchGuess.uci;
    selected = -1;
    thinking = true;
    render();
    ask('move', aiLevel());
  }
  // Appelé quand l'ordinateur a joué : compare avec la proposition du joueur
  function watchCheckGuess(res) {
    if (!watchGuess || !watchGuess.uci) return;
    const who = wSideC(colorOf(res.move.piece));
    const ok = window.Chess.toUci(res.move) === watchGuess.uci;
    cfg.guessN = (cfg.guessN || 0) + 1;
    if (ok) {
      cfg.guessOk = (cfg.guessOk || 0) + 1;
      reward(3, 5, L('Coup deviné', 'Move guessed'));
      watchGuessNote = L(`Bravo, tu as trouvé ! ${who} ont bien joué ${res.san}.`, `Well done, you found it! ${who} played ${res.san}.`);
    } else watchGuessNote = L(`${who} ont joué ${res.san} ; tu proposais ${watchGuess.san}.`, `${who} played ${res.san}; you suggested ${watchGuess.san}.`);
    watchGuess = null;
  }
  function watchSkipGuess() {
    if (!watchGuess || watchGuess.uci) return;
    watchGuess = null; selected = -1;
    render();
    maybeAiMove();
  }

  // Commentaire de Maître Sissa sur le coup qui vient d'être joué (seulement les coups qui apprennent quelque chose)
  function watchComment(res) {
    const before = game.states[game.states.length - 2], m = res.move;
    const C = window.Coach, parts = [];
    if (watchGuessNote) { parts.push(watchGuessNote); watchGuessNote = ''; }
    const opening = C && C.openingName ? C.openingName(game.uciList()) : '';
    if (opening && opening !== watchLastOpening) { watchLastOpening = opening; parts.push(L(`Ouverture : ${opening}.`, `Opening: ${opening}.`)); }
    const who = wSideC(colorOf(m.piece)), ply = game.history.length;
    const sq = sqName(m.to);
    let motif = '';
    try {
      if (C && C.isFork(before, m)) motif = L(`Fourchette ! ${wCap(wPiece(m.piece))} attaque deux pièces à la fois.`, `Fork! ${wCap(wPiece(m.piece))} attacks two pieces at once.`);
      else if (C && C.isPin(before, m)) motif = L(`Clouage : ${wPiece(m.piece)} immobilise une pièce adverse devant une pièce plus précieuse.`, `Pin: ${wPiece(m.piece)} freezes an enemy piece in front of a more valuable one.`);
    } catch { /* motif non reconnu */ }
    if (m.flag === 'castle') parts.push(L(`${who} roquent : le roi est à l'abri et la tour entre dans le jeu.`, `${who} castle: the king is safe and the rook joins the game.`));
    else if (m.promo) parts.push(L(`Promotion ! Le pion devient une ${WP_NAME[m.promo.toLowerCase()][0]}.`, `Promotion! The pawn becomes a ${WP_NAME[m.promo.toLowerCase()][1]}.`));
    else if (m.captured) {
      parts.push(L(`${wCap(wPiece(m.piece))} prend ${wPiece(m.captured)} en ${sq}.`, `${wCap(wPiece(m.piece))} takes ${wPiece(m.captured)} on ${sq}.`));
      const bal = C ? Math.round(C.balance(game.state.board, 'w') / 100) : 0;
      parts.push(bal === 0 ? L('Le matériel est égal.', 'Material is equal.') : L(`${wSideC(bal > 0 ? 'w' : 'b')} ont ${Math.abs(bal)} point${Math.abs(bal) > 1 ? 's' : ''} d'avance en matériel.`, `${wSideC(bal > 0 ? 'w' : 'b')} are ${Math.abs(bal)} point${Math.abs(bal) > 1 ? 's' : ''} up in material.`));
    } else if (ply <= 14 && 'nb'.includes(m.piece.toLowerCase()) && (m.from >> 3 === 7 || m.from >> 3 === 0)) {
      parts.push(L(`${wCap(wPiece(m.piece))} se développe en ${sq}.`, `${wCap(wPiece(m.piece))} develops to ${sq}.`));
    } else if (ply <= 10 && m.piece.toLowerCase() === 'p' && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(sq)) {
      parts.push(L(`${who} prennent le centre avec le pion ${sq}.`, `${who} take the centre with the pawn on ${sq}.`));
    }
    if (motif) parts.push(motif);
    if (result && result.reason === 'mat') parts.push(L(`Échec et mat : ${wSide(colorOf(m.piece))} gagnent !`, `Checkmate: ${wSide(colorOf(m.piece))} win!`));
    else if (game.inCheck()) parts.push(L(`Échec au roi ${game.turn === 'w' ? 'blanc' : 'noir'}.`, `Check to the ${game.turn === 'w' ? 'white' : 'black'} king.`));
    if (parts.length) setCoachMessage(parts.join(' '), motif ? 'happy' : '', settings.voice);
  }

  // Barre de contrôle sous l'échiquier
  function renderWatchBar() {
    const bar = $('watch-bar');
    if (!bar) return;
    const on = !!(cfg && cfg.watch && !replay && !pz);
    bar.hidden = !on;
    if (!on) return;
    const over = !!result;
    $('btn-watch-pause').textContent = watchPaused ? L('▶ Reprendre', '▶ Resume') : L('⏸ Pause', '⏸ Pause');
    $('btn-watch-pause').disabled = over;
    $('btn-watch-step').hidden = !watchPaused;
    $('btn-watch-step').disabled = over || thinking || !!watchGuess;
    bar.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('on', b.dataset.speed === (setup.watchSpeed || 'normal')));
    $('btn-watch-guess').classList.toggle('on', !!setup.watchGuess);
    $('btn-watch-guess').setAttribute('aria-pressed', setup.watchGuess ? 'true' : 'false');
    $('btn-watch-skip').hidden = !(watchGuess && !watchGuess.uci);
    $('btn-watch-take').disabled = over;
    $('watch-score').textContent = cfg.guessN ? L(`🎯 ${cfg.guessOk || 0} / ${cfg.guessN} trouvés`, `🎯 ${cfg.guessOk || 0} / ${cfg.guessN} found`) : '';
  }

  // Le joueur prend la place de l'un des deux ordinateurs ; la partie continue contre l'autre (sans compter pour l'Elo)
  function watchTakeOver(c) {
    if (!cfg.watch || result) return;
    cancelAi(); resetWatch();
    const lv = c === 'w' ? cfg.levelB : cfg.levelW;
    cfg = { ...cfg, mode: 'ai', watch: false, fromWatch: true, playerColor: c, level: lv };
    flipped = c === 'b';
    $('game-title').textContent = gameTitle(cfg);
    setCoachMessage(L(`À toi : tu joues ${wSide(c)} contre ${LEVEL_NAMES[lv]}.`, `Over to you: you play ${wSide(c)} against ${LEVEL_NAMES[lv]}.`), 'happy', settings.voice);
    render(); save();
    maybeAiMove();
  }

  $('btn-watch-pause').onclick = () => {
    watchPaused = !watchPaused;
    renderWatchBar(); renderStatus();
    if (!watchPaused && !thinking) maybeAiMove();
  };
  $('btn-watch-step').onclick = () => { if (!thinking && !watchGuess) { watchStepOnce = true; maybeAiMove(); } };
  $('watch-bar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-speed]');
    if (!b) return;
    setup.watchSpeed = b.dataset.speed; store.set('setup', setup);
    renderWatchBar();
  });
  $('btn-watch-guess').onclick = () => {
    setup.watchGuess = !setup.watchGuess; store.set('setup', setup);
    toast(setup.watchGuess ? L('Devinettes activées : de temps en temps, tu devras trouver le coup suivant.', 'Guessing on: now and then, you will have to find the next move.') : L('Devinettes désactivées.', 'Guessing off.'));
    if (!setup.watchGuess && watchGuess && !watchGuess.uci) { watchSkipGuess(); return; }
    renderWatchBar();
  };
  $('btn-watch-skip').onclick = watchSkipGuess;
  $('btn-watch-take').onclick = () => {
    if (!cfg.watch || result) return;
    const was = watchPaused;
    watchPaused = true; renderWatchBar();
    modal({
      title: L('Prendre la main', 'Take over'),
      text: L('Choisis le camp que tu veux jouer. Tu continues la partie contre l’autre ordinateur ; elle ne compte pas pour ton Elo.', 'Pick the side you want to play. You continue the game against the other computer; it does not count for your Elo.'),
      actions: [
        { label: L('Jouer les Blancs', 'Play White'), primary: game.turn === 'w', onClick: () => watchTakeOver('w') },
        { label: L('Jouer les Noirs', 'Play Black'), primary: game.turn === 'b', onClick: () => watchTakeOver('b') },
        { label: L('Annuler', 'Cancel'), ghost: true, onClick: () => { watchPaused = was; renderWatchBar(); renderStatus(); if (!was && !thinking) maybeAiMove(); } },
      ],
    });
  };


  /* ---------- IA contre IA : ouverture choisie pour chaque ordinateur ---------- */
  // Chaque ouverture : le camp qui la choisit et une ou plusieurs suites de coups (depuis la position de départ).
  // Un ordinateur suit sa suite tant que la partie la respecte, puis joue à son idée.
  // Pour que l'ouverture des Blancs ne s'arrête pas au premier coup quand les Noirs répondent autre chose
  const E4_REPLIES = ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4', 'e4 e6 d4 d5 Nc3 Nf6 Bg5', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4', 'e4 d6 d4 Nf6 Nc3 g6 Nf3', 'e4 Nf6 e5 Nd5 d4 d6 Nf3', 'e4 g6 d4 Bg7 Nc3 d6'];
  const D4_REPLIES = ['d4 f5 g3 Nf6 Bg2 e6 Nf3', 'd4 e6 c4 Nf6 Nc3 Bb4', 'd4 g6 c4 Bg7 Nc3 d6 e4'];
  const WATCH_OPENINGS = [
    { id: 'italienne', c: 'w', fr: 'Partie italienne', en: 'Italian Game', lines: ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Nc3', ...E4_REPLIES] },
    { id: 'espagnole', c: 'w', fr: 'Partie espagnole', en: 'Ruy Lopez', lines: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O', ...E4_REPLIES] },
    { id: 'ecossaise', c: 'w', fr: 'Partie écossaise', en: 'Scotch Game', lines: ['e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5', ...E4_REPLIES] },
    { id: 'gambit-roi', c: 'w', fr: 'Gambit du roi', en: 'King’s Gambit', lines: ['e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6', ...E4_REPLIES] },
    { id: 'gambit-dame', c: 'w', fr: 'Gambit dame', en: 'Queen’s Gambit', lines: ['d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3', 'd4 d5 c4 c6 Nf3 Nf6 Nc3', ...D4_REPLIES] },
    { id: 'londres', c: 'w', fr: 'Système de Londres', en: 'London System', lines: ['d4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6 Bg3', 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6', 'd4 Nf6 Bf4 e6 e3 c5 c3 Nc6 Nd2', 'd4 Nf6 Bf4 d5 e3 e6 Nf3', 'd4 f5 Bf4 Nf6 e3 e6 Nf3', 'd4 e6 Bf4 Nf6 e3 c5 c3', 'd4 g6 Bf4 Bg7 e3 d6 Nf3'] },
    { id: 'anglaise', c: 'w', fr: 'Partie anglaise', en: 'English Opening', lines: ['c4 e5 Nc3 Nf6 g3 d5 cxd5 Nxd5 Bg2 Nb6', 'c4 Nf6 Nc3 g6 g3 Bg7 Bg2 O-O', 'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7', 'c4 e6 Nc3 d5 d4 Nf6'] },
    { id: 'reti', c: 'w', fr: 'Ouverture Réti', en: 'Réti Opening', lines: ['Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O', 'Nf3 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'Nf3 c5 c4 Nc6 Nc3', 'Nf3 g6 g3 Bg7 Bg2'] },
    { id: 'ouverte', c: 'b', fr: 'Partie ouverte (1…e5)', en: 'Open Game (1…e5)', vs: 'e4', lines: ['e4 e5 Nf3 Nc6'] },
    { id: 'sicilienne', c: 'b', fr: 'Défense sicilienne', en: 'Sicilian Defence', vs: 'e4', lines: ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'] },
    { id: 'francaise', c: 'b', fr: 'Défense française', en: 'French Defence', vs: 'e4', lines: ['e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7'] },
    { id: 'carokann', c: 'b', fr: 'Défense Caro-Kann', en: 'Caro-Kann Defence', vs: 'e4', lines: ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6'] },
    { id: 'scandinave', c: 'b', fr: 'Défense scandinave', en: 'Scandinavian Defence', vs: 'e4', lines: ['e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6'] },
    { id: 'pirc', c: 'b', fr: 'Défense Pirc', en: 'Pirc Defence', vs: 'e4', lines: ['e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O'] },
    { id: 'alekhine', c: 'b', fr: 'Défense Alekhine', en: 'Alekhine’s Defence', vs: 'e4', lines: ['e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4'] },
    { id: 'dame-refuse', c: 'b', fr: 'Gambit dame refusé', en: 'Queen’s Gambit Declined', vs: 'd4', lines: ['d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7', 'd4 d5 Nf3 Nf6 c4 e6', 'd4 d5 Bf4 Nf6 e3 e6'] },
    { id: 'slave', c: 'b', fr: 'Défense slave', en: 'Slav Defence', vs: 'd4', lines: ['d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5', 'd4 d5 Nf3 Nf6 c4 c6', 'd4 d5 Bf4 Nf6 e3 c6'] },
    { id: 'est-indienne', c: 'b', fr: 'Défense est-indienne', en: 'King’s Indian Defence', vs: 'd4', lines: ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5', 'd4 Nf6 Nf3 g6 c4 Bg7', 'd4 Nf6 Bf4 g6 e3 Bg7', 'c4 Nf6 Nc3 g6 e4 d6', 'Nf3 Nf6 c4 g6 Nc3 Bg7'] },
    { id: 'nimzo', c: 'b', fr: 'Défense nimzo-indienne', en: 'Nimzo-Indian Defence', vs: 'd4', lines: ['d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5'] },
    { id: 'hollandaise', c: 'b', fr: 'Défense hollandaise', en: 'Dutch Defence', vs: 'd4', lines: ['d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O', 'd4 f5 c4 Nf6 g3 e6', 'd4 f5 Nf3 Nf6 g3 e6'] },
  ];
  const watchOpening = (id) => WATCH_OPENINGS.find((o) => o.id === id);
  const watchOpeningName = (o) => (o ? L(o.fr, o.en) : '');
  // les suites converties en UCI (calculées une fois)
  const watchUciCache = {};
  function watchOpeningUci(id) {
    if (watchUciCache[id]) return watchUciCache[id];
    const o = watchOpening(id); if (!o) return [];
    return (watchUciCache[id] = o.lines.map((line) => { const g = new Game(); for (const s of line.split(' ')) if (!g.playSan(s)) break; return g.uciList(); }));
  }
  // « Au hasard » est tiré au début de la partie, pour que la reprise garde la même ouverture
  function watchPickOpening(v, c) {
    if (v !== 'random') return watchOpening(v) && watchOpening(v).c === c ? v : '';
    const list = WATCH_OPENINGS.filter((o) => o.c === c);
    return list[Math.floor(Math.random() * list.length)].id;
  }
  // Prochain coup de la suite choisie par l'ordinateur qui a le trait (null s'il est sorti de sa suite)
  function watchNextBook(id, played) {
    const next = watchOpeningUci(id).filter((line) => line.length > played.length && played.every((u, i) => line[i] === u)).map((line) => line[played.length]);
    return next.length ? next[Math.floor(Math.random() * next.length)] : null;
  }
  function watchBookMove() {
    if (!cfg.watch || cfg.fen) return null;
    const id = game.turn === 'w' ? cfg.openW : cfg.openB;
    return id ? watchNextBook(id, game.uciList()) : null;
  }
  // Début de partie attendu avec les deux choix (pour l'écran de configuration)
  function watchOpeningPreview(w, b) {
    if (w === 'random' || b === 'random') return L('Une ouverture sera tirée au hasard au début de la partie.', 'An opening will be drawn at random when the game starts.');
    if (!w && !b) return L('Chaque ordinateur choisit ses coups lui-même dès le premier coup.', 'Each computer picks its own moves from the very first move.');
    if (!w) { const o = watchOpening(b); return L(`Les Noirs joueront « ${o.fr} » si les Blancs commencent par 1.${o.vs}.`, `Black will play the “${o.en}” if White starts with 1.${o.vs}.`); }
    const g = new Game(); const sans = []; let bOk = !b;
    for (let i = 0; i < 40; i++) {
      const id = g.turn === 'w' ? w : b;
      const u = id && watchNextBook(id, g.uciList());
      if (!u) break;
      if (g.turn === 'b') bOk = true;
      g.playUci(u); sans.push(g.history[g.history.length - 1].san);
    }
    const txt = sans.map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}.${s}` : s)).join(' ');
    const ob = watchOpening(b);
    let msg = sans.length ? L(`Début prévu : ${txt}, puis les ordinateurs jouent à leur idée.`, `Expected start: ${txt}, then the computers play on their own.`) : '';
    if (!bOk && ob) msg += (msg ? ' ' : '') + L(`« ${ob.fr} » se joue contre 1.${ob.vs} : avec cette ouverture des Blancs, les Noirs joueront à leur idée.`, `“${ob.en}” is played against 1.${ob.vs}: with this White opening, Black will play on its own.`);
    return msg || L('Les ordinateurs jouent à leur idée.', 'The computers play on their own.');
  }
  // Remplit une liste d'ouvertures pour un camp
  function fillWatchOpenings(sel, c, value) {
    if (!sel.options.length) {
      const opt = (v, t) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); };
      opt('', L('Au choix de l’ordinateur', 'Computer’s choice'));
      opt('random', L('🎲 Au hasard', '🎲 Random'));
      for (const o of WATCH_OPENINGS.filter((x) => x.c === c)) opt(o.id, watchOpeningName(o) + (o.vs ? ` (${L('contre', 'against')} 1.${o.vs})` : ''));
    }
    sel.value = value === 'random' || (watchOpening(value) && watchOpening(value).c === c) ? value : '';
  }
