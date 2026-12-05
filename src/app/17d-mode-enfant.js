  /* ---------- Mode enfant : parcours guidé, une pièce à la fois, avec l'histoire de Maître Sissa ---------- */
  // Réglage « Mode enfant » : boutons et textes plus grands, voix plus lente, et l'accueil mène au parcours enfant.
  // Le parcours (TR.KIDS dans trainer.js) débloque les étapes dans l'ordre : le pion, la tour, le fou, le cavalier,
  // la dame, le roi, puis l'échec et mat. Chaque étape : un épisode de l'histoire, la pièce expliquée simplement,
  // puis une chasse aux étoiles.
  const KIDS = TR.KIDS || [];
  const kidDone = () => store.get('kidPath', {});
  const kidUnlocked = (index) => index === 0 || !!kidDone()[KIDS[index - 1].id];
  // En mode enfant, un grand bouton en haut de l'accueil mène au parcours (sur téléphone aussi, hors des panneaux repliés)
  const kidCta = document.createElement('button');
  kidCta.type = 'button'; kidCta.id = 'kid-home-cta'; kidCta.className = 'btn primary kid-home-cta'; kidCta.hidden = true;
  const kidCtaTitle = document.createElement('span'), kidCtaSub = document.createElement('small');
  kidCtaTitle.textContent = `🧒 ${L('Mode enfant', 'Children’s mode')}`;
  kidCtaSub.textContent = L('Tuto débutant, jouer seul ou jouer à deux', 'Beginner tutorial, play alone or play with a friend');
  kidCta.append(kidCtaTitle, kidCtaSub);
  kidCta.onclick = () => openKidHub();
  // juste sous le « Bonjour » (qui change de place entre téléphone et ordinateur)
  function placeKidCta() { const line = document.querySelector('#home .home-topline'); if (line) line.after(kidCta); }
  placeKidCta();
  let kidModeApplied = false;
  function applyKidMode() {
    document.body.classList.toggle('kid-mode', !!settings.kidMode); kidCta.hidden = !settings.kidMode;
    // les thèmes proposés changent avec le mode enfant (pas au chargement : l'accueil n'est pas encore prêt)
    if (kidModeApplied) renderHomeRewards();
    kidModeApplied = true;
  }
  applyKidMode();
  function kidPathHtml() {
    const done = kidDone();
    const next = KIDS.findIndex((stage) => !done[stage.id]);
    const stars = Object.keys(done).filter((id) => KIDS.some((stage) => stage.id === id)).length;
    let html = `<p class="kid-progress">${'⭐'.repeat(stars)}${'☆'.repeat(Math.max(0, KIDS.length - stars))} <span>${escHtml(L(`${stars} étape${stars > 1 ? 's' : ''} sur ${KIDS.length}`, `${stars} of ${KIDS.length} stages`))}</span></p>`;
    html += `<div class="replay-items kid-path">${KIDS.map((stage, i) => {
      const open = kidUnlocked(i), finished = !!done[stage.id], current = i === next;
      const state = finished ? L('Terminé ✓', 'Done ✓') : current ? L('À toi de jouer !', 'Your turn!') : L('Termine l’étape d’avant pour l’ouvrir', 'Finish the previous stage to open it');
      return `<button type="button" class="btn replay-item kid-stage${finished ? ' done' : ''}${current ? ' current' : ''}${open ? '' : ' locked'}" data-train="kid:${stage.id}"><strong><span class="kid-icon" aria-hidden="true">${open ? stage.icon : '🔒'}</span> ${escHtml(`${i + 1}. ${stage.name}`)}</strong><span>${escHtml(state)}</span></button>`;
    }).join('')}</div>`;
    return html;
  }
  function startKidStage(id) {
    const index = KIDS.findIndex((stage) => stage.id === id);
    if (index < 0) return;
    if (!kidUnlocked(index)) { toast(L('Termine d’abord l’étape d’avant !', 'Finish the previous stage first!')); return; }
    const stage = KIDS[index];
    // l'enfant joue toujours les Blancs, en bas de l'échiquier. Un épisode de l'histoire n'a pas d'échiquier à lui :
    // il montre celui de l'étape suivante (la pièce présentée), sinon l'écran garderait la fin de l'étape d'avant.
    const steps = stage.steps.map((st, i) => {
      const fen = st.fen || (stage.steps.slice(i + 1).find((next) => next.fen) || {}).fen;
      return { ...st, side: 'w', ...(fen && !st.fen ? { fen } : {}) };
    });
    startTrainer({ title: `${stage.icon} ${stage.name}`, theme: 'mat', resume: `kid:${stage.id}`, back: 'train' }, steps, () => {
      const done = kidDone(), first = !done[stage.id];
      done[stage.id] = Date.now(); store.set('kidPath', done);
      if (first) reward(15, 20, L(`Étape réussie : ${stage.name}`, `Stage complete: ${stage.name}`));
      const nextStage = KIDS[index + 1];
      toast(nextStage ? L(`Bravo ! Nouvelle étape ouverte : ${nextStage.name}`, `Well done! New stage open: ${nextStage.name}`) : L('Bravo, tu as fini tout le parcours !', 'Well done, you finished the whole path!'));
      renderTrain('kids'); show('train');
    });
  }
  function openKidPath() { returnTo = 'home'; renderTrain('kids'); show('train'); }
  // Accueil du mode enfant : trois grands choix, le tuto débutant (le parcours ci-dessus), jouer seul contre
  // l'ordinateur au niveau le plus facile, et jouer à deux sur le même appareil
  function kidHubHtml() {
    const done = Object.keys(kidDone()).filter((id) => KIDS.some((stage) => stage.id === id)).length;
    const card = (key, icon, title, sub) => `<button type="button" class="btn replay-item kid-choice" data-train="${key}"><strong><span class="kid-icon" aria-hidden="true">${icon}</span> ${escHtml(title)}</strong><span>${escHtml(sub)}</span></button>`;
    return `<div class="replay-items kid-hub">${[
      card('kidhub:tuto', '📚', L('Tuto débutant', 'Beginner tutorial'), L(`Apprends les pièces une par une avec Maître Sissa · ${done}/${KIDS.length} étapes`, `Learn the pieces one by one with Master Sissa · ${done}/${KIDS.length} stages`)),
      card('kidhub:solo', '🤖', L('Jouer seul', 'Play alone'), L('Contre l’ordinateur, au niveau le plus facile, avec moins de pièces', 'Against the computer, at the easiest level, with fewer pieces')),
      card('kidhub:duo', '👫', L('Jouer à deux', 'Play with a friend'), L('À deux sur le même écran, chacun son tour, avec moins de pièces', 'Two players on the same screen, taking turns, with fewer pieces')),
    ].join('')}</div>`;
  }
  function openKidHub() { returnTo = 'home'; renderTrain('kidhub'); show('train'); }
  // Parties enfant : elles commencent près de la finale, avec peu de pièces, pour que l'enfant joue des positions
  // simples avant d'affronter les ouvertures. Une position tirée au hasard parmi trois, équilibrées et calmes :
  // aucune pièce n'en attaque une autre au départ (pas de tours face à face), quel que soit le camp qui joue.
  const KID_GAME_FENS = [
    '4r1k1/p4ppp/2n5/8/8/2N5/P4PPP/3R2K1 w - - 0 1', // une tour, un cavalier et 4 pions chacun
    '3r2k1/1p3ppp/4b3/8/8/4B3/1P3PPP/2R3K1 w - - 0 1', // une tour, un fou et 4 pions chacun
    '6k1/pp2bppp/2n5/8/8/2N5/PP2BPPP/6K1 w - - 0 1', // un cavalier, un fou et 5 pions chacun
  ];
  function kidHubChoice(id) {
    if (id === 'tuto') { renderTrain('kids'); show('train'); return; }
    if (id !== 'solo' && id !== 'duo') return;
    startGame({ mode: id === 'solo' ? 'ai' : 'local', playerColor: 'w', level: 1, fen: KID_GAME_FENS[Math.floor(Math.random() * KID_GAME_FENS.length)], kid: true }, [], null, false);
    // le coach n'est pas affiché dans ces parties : un message court explique la position de départ
    toast(L('La partie commence déjà avancée, près de la fin : il ne reste que quelques pièces. À toi de jouer !', 'The game starts already well under way, near the end: only a few pieces are left. Your move!'));
  }
