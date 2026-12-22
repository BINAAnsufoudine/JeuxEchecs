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

