/* Ata Wawé — personnages 3D du thème Le Royaume de Sissa (mode enfant), d'après l'histoire de Maître Sissa racontée
   dans le parcours enfant : les soldats à pied (pions), les tours de pierre du château (tours), les conseillers malins
   (fous), les cavaliers sur leurs chevaux sauteurs (cavaliers), la reine courageuse (dame) et le roi (roi).
   Blancs : le royaume du Soleil (rouge, crème et or, blason soleil). Noirs : le royaume de la Lune (indigo, argent,
   bleu clair, blason croissant de lune). Créations originales, à l'allure douce pour les enfants.
   Les modèles reprennent les articulations des ninjas ; p.stance donne la garde au repos, p.strike le coup au corps
   à corps. Les outils de base viennent de themes3d.js (ThemeKit). */
(function (root) {
  'use strict';
  let T = null, K = null;
  const M = (c, o) => K.mat(c, o);
  const METAL = { metal: 0.7, rough: 0.3 };
  const CLANS = {
    w: { skin: '#c68a5a', top: '#f3e6c8', cloth: '#b8322a', pants: '#f1ddb0', trim: '#d9a92a', pat: '#f2c94c', pat2: '#7a1a14', dark: '#4a2412', metal: '#e0b84a', wood: '#8a5a2c', horse: '#f2ece0', mane: '#c8a070', shield: '#b8322a', stone: '#eadcc0', stone2: '#cdbb98', dome: '#e0b84a', gem: '#2a7fd4', hair: '#1a1008', beard: '#f1f1f1' },
    b: { skin: '#a8714a', top: '#2c3a7a', cloth: '#26346e', pants: '#3a3a6a', trim: '#c0c8d8', pat: '#9fc0ff', pat2: '#e8ecf5', dark: '#141428', metal: '#c8d0e0', wood: '#4a3a2e', horse: '#3a3436', mane: '#141414', shield: '#26346e', stone: '#6a7080', stone2: '#4e5462', dome: '#c8d0e0', gem: '#e03a5a', hair: '#0e0a08', beard: '#c9c9d4' },
  };

  /* ---------- Étoffes et blasons, dessinés une fois ---------- */
  const cloths = {}, crests = {};
  // étoffe à bordures dorées (ou argentées) et petits motifs ronds
  function clothMat(side, base) {
    const key = side + base;
    if (cloths[key]) return cloths[key];
    const c = CLANS[side], canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    g.fillStyle = c.trim; g.fillRect(0, 0, 128, 10); g.fillRect(0, 118, 128, 10);
    g.fillStyle = c.pat; for (let x = 4; x < 128; x += 12) { g.beginPath(); g.arc(x, 5, 2.5, 0, 7); g.fill(); g.beginPath(); g.arc(x + 6, 123, 2.5, 0, 7); g.fill(); }
    for (let y = 28; y < 110; y += 28) for (let x = (y / 28) % 2 ? 12 : 26; x < 128; x += 28) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.fillStyle = c.trim; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); g.fillStyle = c.pat; }
    const map = new T.CanvasTexture(canvas); map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(2, 1);
    cloths[key] = new T.MeshStandardMaterial({ map, roughness: 0.75, side: T.DoubleSide });
    return cloths[key];
  }
  function crestMat(side) {
    if (crests[side]) return crests[side];
    const c = CLANS[side], canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d'), m = 64;
    if (side === 'w') { // soleil à douze rayons
      g.fillStyle = c.metal; g.strokeStyle = c.metal; g.lineWidth = 8; g.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(m + Math.cos(a) * 32, m + Math.sin(a) * 32); g.lineTo(m + Math.cos(a) * 56, m + Math.sin(a) * 56); g.stroke(); }
      g.beginPath(); g.arc(m, m, 27, 0, 7); g.fill();
    } else { // croissant de lune et étoile
      g.fillStyle = c.metal; g.beginPath(); g.arc(m, m, 46, 0, 7); g.fill();
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(m + 20, m - 10, 40, 0, 7); g.fill();
      g.globalCompositeOperation = 'source-over'; g.fillStyle = c.pat;
      g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 6 : 14; g.lineTo(m + 26 + Math.cos(a) * r, m - 6 + Math.sin(a) * r); } g.fill();
    }
    crests[side] = new T.MeshStandardMaterial({ map: new T.CanvasTexture(canvas), transparent: true, alphaTest: 0.35, roughness: 0.5, side: T.DoubleSide });
    return crests[side];
  }
  function crest(parent, side, size, x, y, z) { const m = new T.Mesh(new T.PlaneGeometry(size, size), crestMat(side)); m.position.set(x, y, z); parent.add(m); return m; }

  /* ---------- Armes (le long de z : le bras levé les tient droites) ---------- */
  function spear(c, len = 0.6) {
    const g = new T.Group();
    const shaft = K.mesh(K.cyl(0.0075, 0.0075, len, 7), M(c.wood)); shaft.rotation.x = Math.PI / 2; shaft.position.z = len * 0.2; g.add(shaft);
    const tip = K.mesh(K.cone(0.018, 0.08, 6), M(c.metal, METAL), 0, 0, len * 0.7 + 0.035); tip.rotation.x = Math.PI / 2; g.add(tip);
    g.add(K.mesh(K.sphere(0.012, 6, 5), M(c.pat), 0, 0, len * 0.7 - 0.012)); // pompon sous la pointe
    const end = new T.Group(); end.position.set(0, 0, len * 0.7 + 0.08); g.add(end); g.userData.tip = end;
    return g;
  }
  // sabre courbe (talwar)
  function talwar(c, len = 0.3) {
    const g = new T.Group();
    g.add(K.mesh(K.cyl(0.009, 0.009, 0.06, 6), M(c.dark), 0, 0, 0));
    g.add(K.mesh(K.box(0.06, 0.012, 0.012), M(c.metal, METAL), 0, 0, 0.032));
    const blade = new T.Group(); blade.position.z = 0.04; g.add(blade);
    for (let i = 0; i < 6; i++) { const k = i / 6, m = K.mesh(K.box(0.008, 0.028 - k * 0.01, len / 6 + 0.006), M('#e6ebf0', METAL), 0, Math.sin(k * 1.2) * 0.05, (k + 0.08) * len); m.rotation.x = -k * 0.25; blade.add(m); }
    g.rotation.x = Math.PI / 2; g.position.z = 0.02;
    const end = new T.Group(); end.position.set(0, -0.06, 0.04 + len); g.add(end); g.userData.tip = end;
    return g;
  }
  function inHand(arm, w) { w.position.set(0, -0.19, 0.01); arm.add(w); return w; }
  function shield(parent, c, s = 1) {
    const g = new T.Group(); g.position.set(-0.014, -0.16, 0.05); g.rotation.y = -0.25; parent.add(g);
    const face = K.mesh(K.cyl(0.085 * s, 0.085 * s, 0.016, 18), M(c.shield, { rough: 0.6 })); face.rotation.x = Math.PI / 2; g.add(face);
    const rim = K.mesh(new T.TorusGeometry(0.085 * s, 0.008, 6, 20), M(c.metal, METAL)); g.add(rim);
    g.add(K.mesh(K.sphere(0.022 * s, 10, 8), M(c.metal, METAL), 0, 0, 0.012));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; g.add(K.mesh(K.sphere(0.01 * s, 6, 5), M(c.metal, METAL), Math.cos(a) * 0.05 * s, Math.sin(a) * 0.05 * s, 0.01)); }
    return g;
  }
  // turban enroulé, avec un joyau et parfois une plume
  function turban(head, c, o = {}) {
    const color = o.color || c.top, h = o.tall || 1;
    K.ell(head, color, 0.078, 0.05 * h, 0.078, 0, 0.045, -0.004);
    for (const [y, s] of [[0.03, 0.08], [0.06 * h, 0.07], [0.085 * h, 0.055]]) { const b = K.ell(head, o.band || c.cloth, s, 0.016, s, 0, y, -0.004); b.rotation.z = 0.12; }
    head.add(K.mesh(K.sphere(0.014, 8, 6), M(c.gem, { emissive: c.gem }), 0, 0.055, 0.074));
    const brooch = K.mesh(K.cyl(0.018, 0.018, 0.006, 10), M(c.metal, METAL), 0, 0.055, 0.07); brooch.rotation.x = Math.PI / 2; head.add(brooch);
    if (o.plume) { const f = K.mesh(K.cone(0.012, 0.11, 6), M(o.plume), 0.01, 0.13 * h, 0.03); f.rotation.z = -0.25; head.add(f); }
  }

  /* ---------- Gabarit ---------- */
  function person(o) {
    const c = o.c, side = o.side, w = o.wide || 1, p = K.base(0.3);
    K.ell(p.torso, c.top, 0.084 * w, 0.1, 0.066 * w, 0, 0.075, 0);
    p.torso.add(K.mesh(K.cyl(0.08 * w, 0.082 * w, 0.02, 14), M(c.trim, METAL), 0, -0.012, 0));
    crest(p.torso, side, 0.065, 0, 0.1, 0.064 * w);
    if (o.robe) {
      const robe = new T.Mesh(new T.CylinderGeometry(0.083 * w, 0.17 * w, 0.31, 18, 1, true), clothMat(side, c.cloth));
      robe.position.y = -0.165; robe.userData.wind = 'skirt'; p.torso.add(robe);
    } else { // dhoti noué
      const kilt = new T.Mesh(new T.CylinderGeometry(0.08, 0.11, 0.14, 14, 1, true), clothMat(side, c.pants)); kilt.position.y = -0.08; kilt.userData.wind = 'skirt'; p.torso.add(kilt);
    }
    p.head.position.set(0, 0.215, 0);
    p.head.add(K.mesh(K.sphere(0.07, 16, 12), M(c.skin)));
    K.eyes(p.head, 0.026, 0.004, 0.058, 0.015, '#1a100a');
    K.smile(p.head, -0.026, 0.064, 0.032);
    if (o.beard) { K.ell(p.head, c.beard, 0.05, 0.05, 0.03, 0, -0.05, 0.045); K.ell(p.head, c.beard, 0.035, 0.008, 0.01, 0, -0.012, 0.066); }
    for (const [g, s] of [[p.armL, -1], [p.armR, 1]]) {
      g.position.set(s * 0.104 * w, 0.14, 0);
      K.stick(g, c.skin, 0.03, 0.026, [0, 0, 0], [0, -0.17, 0]);
      g.add(K.mesh(K.sphere(0.036, 8, 6), M(c.top)));
      g.add(K.mesh(K.cyl(0.03, 0.03, 0.014, 10), M(c.trim, METAL), 0, -0.13, 0)); // bracelet
      g.add(K.mesh(K.sphere(0.028, 8, 6), M(c.skin), 0, -0.185, 0));
    }
    for (const [g, s] of [[p.legL, -1], [p.legR, 1]]) {
      g.position.set(s * 0.05, -0.04, 0);
      K.stick(g, o.robe ? c.dark : c.skin, 0.036, 0.03, [0, 0, 0], [0, -0.12, 0]);
      const knee = new T.Group(); knee.position.y = -0.12; g.add(knee); g.userData.knee = knee;
      K.stick(knee, o.robe ? c.dark : c.skin, 0.03, 0.026, [0, 0, 0], [0, -0.12, 0]);
      const shoe = K.mesh(K.box(0.06, 0.024, 0.1), M(c.trim), 0, -0.13, 0.012); knee.add(shoe);
      const toe = K.mesh(K.cone(0.014, 0.04, 5), M(c.trim), 0, -0.118, 0.07); toe.rotation.x = -0.6; knee.add(toe); // babouche à bout relevé
    }
    p.pose = fighterPose; p.strike = o.strike || 'thrust'; p.stance = o.stance || null;
    return p;
  }
  function cape(p, c, h = 0.33) {
    const g = new T.Group(); g.position.set(0, 0.16, -0.07); g.userData.wind = 'cloak';
    g.add(K.mesh(new T.CylinderGeometry(0.075, 0.13, h, 14, 1, true, Math.PI / 2, Math.PI), M(c.cloth, { double: true }), 0, -h / 2, 0.045));
    g.rotation.x = 0.12; p.torso.add(g);
  }
  function necklace(p, c, y = 0.155, r = 0.052) {
    for (let i = 0; i < 11; i++) { const a = -0.3 + i / 10 * (Math.PI + 0.6); p.torso.add(K.mesh(K.sphere(0.0085, 6, 5), M(i % 3 ? c.metal : c.gem, i % 3 ? METAL : undefined), Math.cos(a) * r, y - Math.sin(a) * 0.02, Math.sin(a) * r * 0.9 + 0.02)); }
  }

  /* ---------- Poses ---------- */
  const STANCES = {
    sceptre(p) { p.armR.rotation.set(-1.45, 0, 0.3); },
    lance(p) { p.armR.rotation.set(-1.1, 0, 0.3); p.armL.rotation.set(-0.9, 0, -0.35); },
    sabre(p) { p.armR.rotation.set(-1.25, 0, 0.35); p.armL.rotation.set(-0.3, 0, -0.25); },
    rouleau(p) { p.armR.rotation.set(-1.2, 0, 0.25); p.armL.rotation.set(-1.0, 0, -0.1); },
  };
  function strikePose(p, k) {
    const hit = Math.floor(k), e = k - hit, s = Math.sin(Math.min(1, e) * Math.PI);
    if (p.strike === 'thrust') { p.armR.rotation.set(-1.5, 0, 0.1); p.root.position.z += 0.06 * s; p.torso.rotation.y = -0.4 * s; }
    else { p.armR.rotation.set(-2.5 + s * 1.5, 0, 0.25); p.torso.rotation.x = 0.25 * s; }
  }
  function kneelPose(p, k) {
    const kl = p.legL.userData.knee, kr = p.legR.userData.knee, b = Math.max(0, Math.min(1, k));
    if (!kl) return;
    p.root.position.y = -0.14 * p.root.scale.y * b;
    p.legL.rotation.set(-1.45 * b, 0, 0); kl.rotation.x = 1.45 * b;
    p.legR.rotation.set(0.15 * b, 0, 0); kr.rotation.x = 1.45 * b;
    p.torso.rotation.x = 0.12 * b;
  }
  function fighterPose(p, t, state, k) {
    if ((state === 'idle' || state === 'select') && p.stance) { STANCES[p.stance](p); if (state === 'select') p.root.position.y = 0; }
    else if (state === 'run') p.armR.rotation.set(-0.9, 0, 0.25);
    else if (state === 'punch') strikePose(p, k);
    else if (state === 'kneel') kneelPose(p, k);
    if (state !== 'kneel' && p.legL.userData.knee) {
      p.legL.userData.knee.rotation.x = Math.max(0, p.legL.rotation.x) * 0.9;
      p.legR.userData.knee.rotation.x = Math.max(0, p.legR.rotation.x) * 0.9;
    }
  }

  /* ---------- Rois ---------- */
  function sceptre(c, top) {
    const g = new T.Group(), s = K.mesh(K.cyl(0.008, 0.009, 0.52, 7), M(c.metal, METAL)); s.rotation.x = Math.PI / 2; s.position.z = 0.1; g.add(s);
    const end = new T.Group(); end.position.z = 0.4; g.add(end); top(end); g.userData.tip = end;
    return g;
  }
  // grande couronne à pointes, chacune ornée d'une perle, et une pierre au front
  function bigCrown(head, c, y = 0.07) {
    head.add(K.mesh(K.cyl(0.066, 0.074, 0.07, 16), M(c.metal, METAL), 0, y, 0));
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, x = Math.cos(a) * 0.064, z = Math.sin(a) * 0.064;
      head.add(K.mesh(K.cone(0.016, 0.06, 5), M(c.metal, METAL), x, y + 0.06, z));
      head.add(K.mesh(K.sphere(0.008, 6, 5), M(c.pat2), x, y + 0.095, z));
    }
    head.add(K.mesh(K.sphere(0.018, 10, 8), M(c.gem, { emissive: c.gem }), 0, y, 0.073));
    head.add(K.mesh(K.sphere(0.026, 10, 8), M(c.cloth), 0, y + 0.03, 0)); // coussin de velours au centre
  }
  function roi(side) {
    const c = CLANS[side], p = person({ c, side, robe: true, stance: 'sceptre', strike: 'staff', beard: side === 'b' });
    cape(p, c); necklace(p, c);
    // moustache du roi du Soleil, comme dans les images de la légende
    if (side === 'w') for (const s of [-1, 1]) { const m = K.ell(p.head, c.hair, 0.022, 0.007, 0.008, s * 0.018, -0.014, 0.066); m.rotation.z = s * 0.3; }
    K.ell(p.head, c.hair, 0.072, 0.05, 0.072, 0, 0.02, -0.012);
    bigCrown(p.head, c); p.crown = p.head;
    const s = sceptre(c, (e) => {
      if (side === 'w') { e.add(K.mesh(K.sphere(0.03, 12, 8), M(c.metal, Object.assign({ emissive: c.metal }, METAL)))); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, r = K.mesh(K.box(0.008, 0.03, 0.006), M(c.metal, METAL), Math.cos(a) * 0.046, Math.sin(a) * 0.046, 0); r.rotation.z = a - Math.PI / 2; e.add(r); } }
      else { const moon = K.mesh(new T.TorusGeometry(0.035, 0.012, 8, 16, Math.PI * 1.3), M(c.metal, Object.assign({ emissive: c.pat }, METAL))); moon.rotation.z = 0.9; e.add(moon); e.add(K.mesh(K.sphere(0.012, 8, 6), M(c.pat, { emissive: c.pat }), 0.012, 0.012, 0)); }
    });
    inHand(p.armR, s); p.aimW = [{ o: s, f: 0 }]; p.tip = s.userData.tip; p.muzzle = p.tip; p.scaleK = 1.06;
    return p;
  }
  /* ---------- Reines courageuses ---------- */
  function reine(side) {
    const c = CLANS[side], p = person({ c, side, robe: true, stance: 'sabre', strike: 'slash' });
    necklace(p, c, 0.16, 0.05);
    // sari : un pan d'étoffe sur l'épaule
    const drape = new T.Mesh(new T.CylinderGeometry(0.09, 0.1, 0.26, 12, 1, true, -0.4, 1.4), clothMat(side, c.cloth)); drape.position.set(0.0, 0.07, 0); drape.rotation.z = 0.5; p.torso.add(drape);
    // longs cheveux nattés et diadème à trois pointes
    K.ell(p.head, c.hair, 0.074, 0.06, 0.074, 0, 0.02, -0.015);
    const braid = new T.Group(); braid.position.set(0, 0.0, -0.065); braid.userData.wind = 'tail'; p.head.add(braid);
    for (let i = 0; i < 5; i++) braid.add(K.mesh(K.sphere(0.022 - i * 0.002, 8, 6), M(c.hair), 0, -0.03 - i * 0.032, -0.01));
    braid.add(K.mesh(K.sphere(0.012, 6, 5), M(c.metal, METAL), 0, -0.19, -0.01));
    const band = K.mesh(new T.TorusGeometry(0.07, 0.007, 6, 20), M(c.metal, METAL), 0, 0.05, 0); band.rotation.x = Math.PI / 2; p.head.add(band);
    for (const [x, h] of [[-0.03, 0.035], [0, 0.055], [0.03, 0.035]]) p.head.add(K.mesh(K.cone(0.012, h, 5), M(c.metal, METAL), x, 0.05 + h / 2, 0.062));
    p.head.add(K.mesh(K.sphere(0.012, 8, 6), M(c.gem, { emissive: c.gem }), 0, 0.06, 0.07));
    p.head.add(K.mesh(K.sphere(0.008, 6, 5), M('#c0392b'), 0, 0.03, 0.069)); // bindi
    const s = talwar(c, 0.28); inHand(p.armR, s); p.aimW = [{ o: s, f: 0 }]; p.tip = s.userData.tip; p.muzzle = p.tip;
    shield(p.armL, c, 0.95);
    p.scaleK = 1.03;
    return p;
  }

  /* ---------- Tours de pierre du château (elles roulent tout droit, comme un train sur ses rails) ---------- */
  function towerPose(p, t, state) {
    for (const k of ['armL', 'armR', 'legL', 'legR']) p[k].rotation.set(0, 0, 0);
    const roll = state === 'run' ? t * 14 : 0;
    for (const w of p.wheels) w.rotation.x = roll;
    p.torso.rotation.z = state === 'run' ? Math.sin(t * 20) * 0.02 : 0;
    if (state === 'punch') p.torso.rotation.x = 0.18;
    else if (state === 'ko') p.torso.rotation.x = 0.3;
    else if (state === 'victory') p.flag.rotation.y = Math.sin(t * 8) * 0.4;
    p.flag.rotation.y = (p.flag.rotation.y || 0) * 0.9 + Math.sin(t * 3 + p.phase) * 0.06;
  }
  function tour(side) {
    const c = CLANS[side], p = K.base(0.3);
    const body = new T.Group(); body.position.y = -0.17; p.torso.add(body);
    // chariot et roues
    body.add(K.mesh(K.box(0.2, 0.04, 0.22), M(c.wood), 0, 0.0, 0));
    p.wheels = [];
    for (const [x, z] of [[-0.11, -0.07], [0.11, -0.07], [-0.11, 0.07], [0.11, 0.07]]) {
      const w = new T.Group(); w.position.set(x, -0.015, z); body.add(w); p.wheels.push(w);
      const disc = K.mesh(K.cyl(0.045, 0.045, 0.02, 14), M(c.wood)); disc.rotation.z = Math.PI / 2; w.add(disc);
      for (let i = 0; i < 4; i++) { const sp = K.mesh(K.box(0.022, 0.08, 0.008), M(c.metal, METAL)); sp.rotation.x = i * Math.PI / 4; w.add(sp); }
    }
    // fût de pierre, créneaux, balcon et dôme
    body.add(K.mesh(K.cyl(0.095, 0.11, 0.26, 16), M(c.stone), 0, 0.15, 0));
    for (const y of [0.07, 0.15, 0.23]) body.add(K.mesh(K.cyl(0.1 + (0.27 - y) * 0.05, 0.1 + (0.27 - y) * 0.05, 0.006, 16), M(c.stone2), 0, y, 0));
    body.add(K.mesh(K.cyl(0.12, 0.1, 0.03, 16), M(c.stone2), 0, 0.295, 0));
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; body.add(K.mesh(K.box(0.03, 0.035, 0.025), M(c.stone), Math.cos(a) * 0.11, 0.325, Math.sin(a) * 0.11)); }
    const dome = K.ell(body, c.dome, 0.075, 0.08, 0.075, 0, 0.36, 0, METAL); dome.scale.y = 0.085;
    body.add(K.mesh(K.cone(0.02, 0.06, 8), M(c.dome, METAL), 0, 0.46, 0));
    body.add(K.mesh(K.sphere(0.012, 6, 5), M(c.gem, { emissive: c.gem }), 0, 0.495, 0));
    // petite fenêtre en arc qui sert d'yeux : la tour regarde où elle va
    const face = new T.Group(); face.position.set(0, 0.17, 0.1); body.add(face);
    face.add(K.mesh(K.box(0.09, 0.05, 0.012), M(c.dark), 0, 0, 0));
    K.eyes(face, 0.022, 0.002, 0.01, 0.014, '#1a100a');
    K.smile(face, -0.05, 0.004, 0.026);
    crest(body, side, 0.06, 0, 0.08, 0.108);
    body.add(K.mesh(K.box(0.05, 0.075, 0.012), M(c.dark), 0, 0.055, 0.108)); // porte
    // étendard
    const flag = new T.Group(); flag.position.set(0.05, 0.42, 0); body.add(flag); p.flag = flag;
    flag.add(K.mesh(K.cyl(0.004, 0.004, 0.16, 5), M(c.dark), 0, 0.08, 0));
    const cloth = K.mesh(K.box(0.07, 0.04, 0.004), M(c.cloth), 0.037, 0.14, 0); flag.add(cloth);
    const tipG = new T.Group(); tipG.position.set(0, 0.2, 0.11); body.add(tipG);
    p.pose = towerPose; p.tip = tipG; p.muzzle = tipG; p.head = face; p.noHeadScale = true; p.scaleK = 1.02;
    return p;
  }

  /* ---------- Conseillers malins ---------- */
  function conseiller(side) {
    const c = CLANS[side], p = person({ c, side, robe: true, stance: 'rouleau', strike: 'staff', beard: true });
    turban(p.head, c, { color: side === 'w' ? '#fbf3e0' : c.pat2, band: c.cloth, tall: 1.35, plume: side === 'w' ? '#e8452c' : '#7fb0ff' });
    // lunettes rondes : il est très malin
    for (const s of [-1, 1]) { const r = K.mesh(new T.TorusGeometry(0.017, 0.003, 5, 14), M(c.metal, METAL), s * 0.026, 0.004, 0.07); p.head.add(r); }
    // bâton à étoile, et rouleau de parchemin dans l'autre main
    const s = sceptre(c, (e) => { for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, m = K.mesh(K.cone(0.012, 0.035, 4), M(c.pat, { emissive: c.pat }), Math.cos(a) * 0.02, Math.sin(a) * 0.02, 0); m.rotation.z = a - Math.PI / 2; e.add(m); } e.add(K.mesh(K.sphere(0.014, 8, 6), M(c.pat, { emissive: c.pat }))); });
    inHand(p.armR, s); p.aimW = [{ o: s, f: 0 }]; p.tip = s.userData.tip; p.muzzle = p.tip;
    const scroll = new T.Group(); scroll.position.set(0, -0.19, 0.03); p.armL.add(scroll);
    const roll = K.mesh(K.cyl(0.016, 0.016, 0.09, 10), M('#f4ead2')); roll.rotation.z = Math.PI / 2; scroll.add(roll);
    for (const x of [-0.05, 0.05]) { const k = K.mesh(K.sphere(0.01, 6, 5), M(c.wood), x, 0, 0); scroll.add(k); }
    scroll.add(K.mesh(K.box(0.06, 0.05, 0.002), M('#f4ead2'), 0, -0.03, 0.012));
    p.scaleK = 1.0;
    return p;
  }

  /* ---------- Cavaliers sur leurs chevaux sauteurs ---------- */
  function horsePose(p, t, state) {
    K.quadPose(p, t, state);
    p.torso.rotation.z = 0;
    if (state === 'punch') { p.armL.rotation.x = -1.3; p.armR.rotation.x = -1.3; p.torso.rotation.x = -0.35; }
    if (state === 'run') p.torso.rotation.x = Math.sin(t * 14) * 0.1;
    p.rider.rotation.x = state === 'punch' ? 0.2 : 0;
  }
  function cavalier(side) {
    const c = CLANS[side];
    const p = K.quad({ h: 0.32, color: c.horse, w: 0.075, bh: 0.085, len: 0.17, leg: c.horse, legR: 0.024, hoof: c.dark, tail: true, tailColor: c.mane, tuft: c.mane, neckY: 0.15 });
    K.stick(p.torso, c.horse, 0.042, 0.052, [0, 0.03, 0.12], [0, 0.15, 0.19]);
    p.head.position.set(0, 0.17, 0.2);
    const hd = K.ell(p.head, c.horse, 0.036, 0.036, 0.07, 0, 0, 0.03); hd.rotation.x = 0.5;
    p.torso.add(K.mesh(K.box(0.016, 0.06, 0.14), M(c.mane), 0, 0.15, 0.13));
    for (const s of [-1, 1]) p.head.add(K.mesh(K.cone(0.012, 0.04, 6), M(c.horse), s * 0.02, 0.045, -0.01));
    K.eyes(p.head, 0.03, 0.012, 0.012, 0.013, '#111', 0.9);
    // plumet et frontal brodé du cheval
    p.head.add(K.mesh(K.cone(0.012, 0.07, 6), M(c.cloth), 0, 0.08, -0.01));
    p.head.add(K.mesh(K.box(0.05, 0.03, 0.01), M(c.trim, METAL), 0, 0.02, 0.06));
    // tapis de selle brodé
    const rug = new T.Mesh(new T.CylinderGeometry(0.08, 0.085, 0.15, 14, 1, true, -1.1, 2.2), clothMat(side, c.cloth)); rug.rotation.x = Math.PI / 2; rug.position.set(0, 0.012, -0.02); p.torso.add(rug);
    // cavalier
    const rider = new T.Group(); rider.position.set(0, 0.095, -0.02); p.torso.add(rider); p.rider = rider;
    K.ell(rider, c.top, 0.052, 0.072, 0.042, 0, 0.075, 0);
    crest(rider, side, 0.042, 0, 0.09, 0.041);
    rider.add(K.mesh(K.cyl(0.048, 0.05, 0.012, 12), M(c.trim, METAL), 0, 0.012, 0));
    for (const s of [-1, 1]) {
      K.stick(rider, c.pants, 0.022, 0.018, [s * 0.04, 0.012, 0], [s * 0.095, -0.05, 0.03]);
      K.stick(rider, c.pants, 0.018, 0.015, [s * 0.095, -0.05, 0.03], [s * 0.095, -0.11, 0]);
      rider.add(K.mesh(K.box(0.026, 0.016, 0.05), M(c.trim), s * 0.095, -0.12, 0.012));
    }
    const head = new T.Group(); head.position.set(0, 0.17, 0); head.scale.setScalar(0.66); rider.add(head);
    head.add(K.mesh(K.sphere(0.07, 14, 10), M(c.skin))); K.eyes(head, 0.026, 0.004, 0.058, 0.015, '#1a100a'); K.smile(head, -0.026, 0.064, 0.032);
    turban(head, c, { color: side === 'w' ? '#fbf3e0' : c.top, band: c.cloth, plume: side === 'w' ? '#f2c94c' : '#9fc0ff' });
    K.stick(rider, c.skin, 0.02, 0.017, [-0.052, 0.115, 0], [-0.03, 0.04, 0.07]);
    K.stick(rider, c.skin, 0.02, 0.017, [0.052, 0.115, 0], [0.075, 0.085, 0.06]);
    const s = spear(c, 0.66); s.position.set(0.075, 0.085, 0.06); rider.add(s); p.spear = s; p.tip = s.userData.tip; p.muzzle = p.tip;
    p.pose = horsePose; p.scaleK = 1.15;
    return p;
  }

  /* ---------- Soldats à pied ---------- */
  function soldat(side) {
    const c = CLANS[side], p = person({ c, side, stance: 'lance' });
    turban(p.head, c, { color: side === 'w' ? c.cloth : c.top, band: side === 'w' ? '#fbf3e0' : c.pat2 });
    const s = spear(c, 0.54); inHand(p.armR, s); p.aimW = [{ o: s, f: 0 }]; p.spear = s; p.tip = s.userData.tip; p.muzzle = p.tip;
    shield(p.armL, c, 0.9);
    p.scaleK = 0.97;
    return p;
  }

  const SET = { K: () => roi('w'), k: () => roi('b'), Q: () => reine('w'), q: () => reine('b'), R: () => tour('w'), r: () => tour('b'), B: () => conseiller('w'), b: () => conseiller('b'), N: () => cavalier('w'), n: () => cavalier('b'), P: () => soldat('w'), p: () => soldat('b') };
  root.ThemeModels = root.ThemeModels || {};
  root.ThemeModels.sissa = { build(THREE, piece) { T = THREE; K = root.ThemeKit; K.use(THREE); return SET[piece](); } };
})(window);
