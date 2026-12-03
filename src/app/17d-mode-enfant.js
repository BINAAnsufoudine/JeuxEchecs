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
  kidCtaTitle.textContent = `🧒 ${L('Mon parcours enfant', 'My children’s path')}`;
  kidCtaSub.textContent = L('Apprends les pièces avec Maître Sissa', 'Learn the pieces with Master Sissa');
  kidCta.append(kidCtaTitle, kidCtaSub);
  kidCta.onclick = () => openKidPath();
  // juste sous le « Bonjour » (qui change de place entre téléphone et ordinateur)
  function placeKidCta() { const line = document.querySelector('#home .home-topline'); if (line) line.after(kidCta); }
  placeKidCta();
  function applyKidMode() { document.body.classList.toggle('kid-mode', !!settings.kidMode); kidCta.hidden = !settings.kidMode; }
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
    // l'enfant joue toujours les Blancs, en bas de l'échiquier
    const steps = stage.steps.map((st) => ({ ...st, side: 'w' }));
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
