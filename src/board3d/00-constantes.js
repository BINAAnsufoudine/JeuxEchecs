/* Cavalier — échiquier 3D (Three.js). Les personnages sont des modèles 3D animés (models3d.js). */
(function (root) {
  'use strict';

  const TEX = 1024, BORDER = 0.6, SIZE = 8 + BORDER * 2;
  const FILES = 'abcdefgh';
  const ROTATION_SENSITIVITY = 0.3;
  const MAX_ROTATION_STEP = 0.12;
  const PIECE_GLYPHS = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const TERRAINS = {
    forest: { name: 'Forêt', sky: 0x9eb5a1, ground: 0x304b35, wood: 0x493522, frame: ['#765735', '#503a25', '#302218'], squares: ['#c6d3a6', '#58734b'], kind: 'forest' },
    dojo: { id: 'dojo', name: 'Jardin du dojo', sky: 0x9bb8ad, ground: 0x344a3b, wood: 0x563a2b, frame: ['#8f4137', '#64322b', '#39231f'], squares: ['#d6d1a4', '#526b4a'], kind: 'forest' },
    desert: { name: 'Désert', sky: 0xd9bb91, ground: 0xb58b53, wood: 0x78502d, frame: ['#c79b61', '#9a693e', '#70492d'], squares: ['#f0d79e', '#aa7743'], kind: 'desert' },
    prairie: { name: 'Prairie verte', sky: 0xa9c895, ground: 0x6c9651, wood: 0x68482b, frame: ['#98734a', '#72502f', '#4d3825'], squares: ['#d7e6ab', '#78a654'], kind: 'grass' },
    steppe: { name: 'Plaine sèche', sky: 0xd1c194, ground: 0x9c895b, wood: 0x6d5032, frame: ['#a8875d', '#775a39', '#503d2c'], squares: ['#e3d2a3', '#9d8353'], kind: 'steppe' },
    mud: { name: 'Terrain boueux', sky: 0x9ca19a, ground: 0x514b3d, wood: 0x49352b, frame: ['#786451', '#514237', '#342b27'], squares: ['#c7b79d', '#796451'], kind: 'mud' },
    rock: { name: 'Terrain rocheux', sky: 0xa9afb4, ground: 0x62686b, wood: 0x55483c, frame: ['#8a8175', '#5b544d', '#393735'], squares: ['#d0d0c9', '#777c7e'], kind: 'rock' },
    water: { name: 'Terrain avec flaques', sky: 0x9bbbc1, ground: 0x526f66, wood: 0x59432f, frame: ['#806b50', '#5a4734', '#3d3027'], squares: ['#d0dfd8', '#63827a'], kind: 'water' },
    arena: { name: 'Arène du Ciel', sky: 0x4f8fdc, ground: 0x8ea3cc, wood: 0x6a6684, frame: ['#a7a3b8', '#7a7690', '#4e4b62'], squares: ['#c9c2da', '#5a5284'], kind: 'arena' },
    castle: { name: 'Cour du château de Hakuro', sky: 0x6a4a6e, ground: 0x6b5f58, wood: 0x4a3324, frame: ['#7a5234', '#553622', '#38241a'], squares: ['#d9b98a', '#5c3a24'], kind: 'castle' },
    banco: { name: 'Cour royale de Zalimba', sky: 0xb0522e, ground: 0xa87a5a, wood: 0x5a2e14, frame: ['#b8683a', '#7a3a1e', '#4a2412'], squares: ['#e2b07a', '#7a3a1e'], kind: 'banco' },
    volcano: { name: 'Clairière du Volcan', sky: 0x8a4a3a, ground: 0x6f7350, wood: 0x3a3228, frame: ['#6a6256', '#4a443c', '#2e2a26'], squares: ['#c9c4b4', '#55504a'], kind: 'volcano' },
    palais: { name: 'Palais du roi', sky: 0x7fb6e8, ground: 0xd9c49a, wood: 0x6a3a1e, frame: ['#c9a25a', '#9a6a2e', '#5a3a1a'], squares: ['#f1e3c2', '#a8743a'], kind: 'palace' },
    beach: { name: 'Plage tropicale', sky: 0x6cc5e8, ground: 0xa88a54, wood: 0x8a6a42, frame: ['#b98d57', '#8a6238', '#5f4226'], squares: ['#ead6a0', '#b98a4c'], kind: 'beach' },
  };
  // overcast : part de gris dans le ciel ; wind : force du vent (pluie penchée, rafales) ; snow : flocons
  const WEATHERS = {
    sun: { name: 'Soleil', sky: 0x000000, tint: 0x000000, sun: 1.05, hemi: 0.58, rain: 0, cloud: 0, fogFar: 85, overcast: 0, sunColor: 0xfff1d5, sunDisc: 0xffe39a },
    cloudy: { name: 'Ciel nuageux', sky: 0x000000, tint: 0x87939a, sun: 0.42, hemi: 0.42, rain: 0, cloud: 1, fogFar: 78, overcast: 0.36 },
    drizzle: { name: 'Pluie fine', sky: 0x000000, tint: 0x71828a, sun: 0.34, hemi: 0.36, rain: 360, cloud: 1, fogFar: 72, speed: 3.1, overcast: 0.48, rainOpacity: 0.4 },
    heavy: { name: 'Grosse pluie', sky: 0x000000, tint: 0x4c5c65, sun: 0.25, hemi: 0.3, rain: 950, cloud: 1, fogFar: 59, speed: 6.2, overcast: 0.68 },
    heavystorm: { name: 'Grosse pluie orageuse', sky: 0x000000, tint: 0x3a4654, sun: 0.22, hemi: 0.28, rain: 1100, cloud: 1, fogFar: 52, speed: 7, overcast: 0.76, lightning: true },
    windstorm: { name: 'Orage et grand vent', sky: 0x000000, tint: 0x35404c, sun: 0.2, hemi: 0.27, rain: 900, cloud: 1, fogFar: 52, speed: 7.2, overcast: 0.78, lightning: true, wind: 1.6, gusts: 160 },
    sunwind: { name: 'Soleil et vent', sky: 0x000000, tint: 0x000000, sun: 1.0, hemi: 0.56, rain: 0, cloud: 0, fogFar: 85, overcast: 0, sunColor: 0xfff1d5, sunDisc: 0xffe39a, wind: 1.1, gusts: 120, leaves: 40 },
    snow: { name: 'Neige fine', sky: 0x000000, tint: 0xc9d3dc, sun: 0.55, hemi: 0.62, rain: 0, cloud: 1, fogFar: 62, overcast: 0.55, snow: 700 },
    sunset: { name: 'Coucher de soleil', sky: 0x000000, tint: 0xe8916a, sun: 0.85, hemi: 0.46, rain: 0, cloud: 0, fogFar: 80, overcast: 0.55, sunColor: 0xffa060, sunDisc: 0xff8a3c, sunLow: true },
    storm: { name: 'Orage et éclairs', sky: 0x000000, tint: 0x3a4654, sun: 0.22, hemi: 0.28, rain: 820, cloud: 1, fogFar: 55, speed: 6.8, overcast: 0.76, lightning: true },
  };
  const DUEL = 1.3; // durée du coup final de chaque prise (secondes)
  // Avant chaque prise, les deux pièces s'affrontent : l'attaquant frappe, la cible riposte avec sa propre arme
  const X1 = 0.6, X2 = 1.4; // corps à corps : assaut jusqu'à X1, riposte de la cible jusqu'à X2
  const GROUND = -0.06; // le sol arrive au ras du plateau (au lieu d'être 0,5 plus bas)
  const EXR = 1.1;
  // Couleurs des techniques à distance des thèmes de créatures : jet (serpent), salve (bulles, graines,
  // cailloux, plumes) et éclatement à l'impact. w = Blancs, b = Noirs.
  // Attaques de mat des thèmes (w = Blancs, b = Noirs), à la place des techniques ninja
  const THEME_MATE = {
    ocean: { w: 'wave', b: 'whirlpool' },
    plants: { w: 'roots', b: 'jaws' },
    land: { w: 'stampede', b: 'quake' },
    birds: { w: 'eagle', b: 'crows' },
    ancient: { w: 'firearrows', b: 'boulder' },
    modern: { w: 'airstrike', b: 'orbital' },
    auras: { w: 'constellation', b: 'nova' },
    sabres: { w: 'sakura', b: 'lunepourpre' },
    baobabs: { w: 'ancetres', b: 'harmattan' },
    dinos: { w: 'meteores', b: 'couleelave' },
    sissa: { w: 'riz', b: 'riz' }, // la montagne de riz de la légende, dans les deux camps
  };
  // Couleurs de la mise en scène des mats de thème : [lumière, trace au sol]
  const THEME_MATE_COLORS = {
    wave: [0x4fc3f7, 0x0d47a1], whirlpool: [0x7c4dff, 0x1a237e], roots: [0x9ccc65, 0x3e2723], jaws: [0xd81b60, 0x33691e],
    stampede: [0xffcc80, 0x6d4c41], quake: [0xff7043, 0x3e2723], eagle: [0xfff8e1, 0x8d6e63], crows: [0x9575cd, 0x212121],
    firearrows: [0xffa726, 0x3e2723], boulder: [0xbcaaa4, 0x4e342e], airstrike: [0xffab40, 0x263238], orbital: [0xff1744, 0x1a0000],
    constellation: [0x9fe3ff, 0x16306e], nova: [0xff3d3d, 0x1a0712],
    temple: [0xffffff, 0x16306e], nilocomet: [0x4cc3ff, 0x16306e], dawncross: [0xffd27a, 0x5a4210], fortress: [0x7fd8ff, 0x343a4e], cloudbreath: [0xdff4ff, 0x4a6a9e],
    shadeswarm: [0xc04bff, 0x1a0a2e], bounty: [0xff3d6e, 0x2d2219], lasernet: [0x9ef7ff, 0x2a1636], eruption: [0xff7a1a, 0x2b2326], crystalcomet: [0xc04bff, 0x14101f],
    ancetres: [0xffc247, 0x5a2e14], harmattan: [0xd9b25a, 0x3a2414], orage: [0xcfe6ff, 0x1c1a1e], lions: [0xffc247, 0x5a2e14], pietine: [0xd9b27a, 0x3a2414], lance: [0xffc247, 0x6e0a0a], meteores: [0xff8a2a, 0x2a1a14], couleelave: [0xff5a1a, 0x1a0e0a], riz: [0xfff3c4, 0xd9c49a],
    sakura: [0xf9d2dc, 0x4a3324], lunepourpre: [0xff3b3b, 0x050305], dragonw: [0xffe066, 0x3a2410], tigreb: [0xb45cff, 0x120618],
    fracasw: [0xff8a26, 0x1a100a], fracasb: [0xb45cff, 0x120a1c], arcw: [0xffd27a, 0x3a2410], arcb: [0xc98cff, 0x1a0a2e],
    ridew: [0xff8a26, 0x3a2410], rideb: [0xb45cff, 0x1a0a2e], lamew: [0xff8a26, 0x3a2410], lameb: [0xb45cff, 0x1a0a2e],
  };
  // Armes propres aux thèmes guerriers, par pièce (w = Blancs, b = Noirs) ; sinon jet ou salve aux couleurs du thème
  const WAR_PROJ = {
    ancient: { n: { w: 'spear', b: 'spear' }, b: { w: 'bolt', b: 'boulder' }, r: { w: 'arrows', b: 'firepot' }, q: { w: 'spears', b: 'arrows' } },
    auras: { p: { w: 'disc', b: 'darkfire' }, n: { w: 'burst', b: 'hook' }, b: { w: 'slash', b: 'crosslaser' }, r: { w: 'shield', b: 'magma' }, q: { w: 'wave', b: 'mirror' }, k: { w: 'breath', b: 'gravity' } },
    modern: { n: { w: 'missiles', b: 'missiles' }, b: { w: 'missiles', b: 'missiles' }, r: { w: 'shell', b: 'shell' }, q: { w: 'bombs', b: 'bombs' } },
  };
  const THEME_FX = {
    ocean: { w: { jet: 0x3fa9f5, foam: 0xe6f7ff, bub: 0x5cc4ff, charge: 0xbfeaff, boom: [0xd6f2ff, 0x3fa9f5, 0x9fdcff], debris: [0x3fa9f5, 0xe6f7ff], burst: [0xe6f7ff, 0x7fd0ff, 0xbfeaff], bits: [0xbfeaff, 0xffffff] },
             b: { jet: 0x120d1f, foam: 0x8a7fb0, bub: 0x241a3a, charge: 0x6a5a90, boom: [0x6a5a90, 0x1c1530, 0x4a3d6e], debris: [0x1c1530, 0x6a5a90], burst: [0x6a5a90, 0x1c1530, 0x4a3d6e], bits: [0x1c1530, 0x6a5a90] } },
    plants: { w: { jet: 0x5fb83a, foam: 0xf8bbd0, bub: 0x9ccc65, charge: 0xdcedc8, boom: [0xf1f8e9, 0x7cb342, 0xf8bbd0], debris: [0x7cb342, 0xf48fb1], burst: [0xf1f8e9, 0x9ccc65, 0xfff59d], bits: [0x8bc34a, 0xfff59d] },
              b: { jet: 0x2e3b1f, foam: 0x6a1b9a, bub: 0x4e342e, charge: 0x7b5e57, boom: [0x8d6e63, 0x33402c, 0x6a1b9a], debris: [0x3e2723, 0x558b2f], burst: [0x8d6e63, 0x3e2723, 0x6a1b9a], bits: [0x3e2723, 0xbcaaa4] } },
    land: { w: { jet: 0xd9b26a, foam: 0xfff3d6, bub: 0x9e9e9e, charge: 0xe8d5a8, boom: [0xfff3d6, 0xd9b26a, 0xc9a66b], debris: [0xb08850, 0x9e9e9e], burst: [0xf5e6c4, 0xc9a66b, 0xe0c895], bits: [0x9e9e9e, 0xc9a66b] },
            b: { jet: 0x4a3b2c, foam: 0x8d7b5a, bub: 0x424242, charge: 0x6d5f4a, boom: [0x8d7b5a, 0x3b3125, 0x5d4f3a], debris: [0x3b3125, 0x616161], burst: [0x8d7b5a, 0x3b3125, 0x5d4f3a], bits: [0x424242, 0x5d4f3a] } },
    birds: { w: { jet: 0xe3f2fd, foam: 0xffffff, bub: 0xfafafa, charge: 0xffffff, boom: [0xffffff, 0xb3e5fc, 0xfff59d], debris: [0xffffff, 0xffcc80], burst: [0xffffff, 0xe1f5fe, 0xfff9c4], bits: [0xffffff, 0x81d4fa] },
             b: { jet: 0x1b1b22, foam: 0x5e5e6e, bub: 0x26262e, charge: 0x55556a, boom: [0x5e5e6e, 0x17171c, 0x3a3a48], debris: [0x17171c, 0x5e5e6e], burst: [0x5e5e6e, 0x17171c, 0x3a3a48], bits: [0x17171c, 0x5e5e6e] } },
    // Antiquité : traînée de feu des machines et volée de pierres ; moderne : rafale traçante et obus qui explosent
    ancient: { w: { jet: 0xffa726, foam: 0xfff3c4, bub: 0x9e9e9e, charge: 0xffcc80, boom: [0xfff1a8, 0xff8a2a, 0xffc34d], debris: [0x8d6e63, 0x9e9e9e], burst: [0xfff1a8, 0xffb74d, 0xd7ccc8], bits: [0x8d6e63, 0xbdbdbd] },
               b: { jet: 0x6d2a12, foam: 0x3e2723, bub: 0x5d4037, charge: 0x8d6e63, boom: [0xff8a65, 0x4e342e, 0x6d4c41], debris: [0x3e2723, 0x757575], burst: [0xff8a65, 0x5d4037, 0x6d4c41], bits: [0x3e2723, 0x757575] } },
    auras: { w: { jet: 0x4cc3ff, foam: 0xffffff, bub: 0x9fe3ff, charge: 0xbfeaff, boom: [0xffffff, 0x4cc3ff, 0xbfeaff], debris: [0x8d94a6, 0xbfeaff], burst: [0xffffff, 0x4cc3ff, 0xbfeaff], bits: [0xbfeaff, 0xffffff] },
             b: { jet: 0xc04bff, foam: 0xff3d6e, bub: 0x7a2bff, charge: 0xe58bff, boom: [0xff3d6e, 0xc04bff, 0x2a1636], debris: [0x2a1636, 0xc04bff], burst: [0xe58bff, 0xc04bff, 0xff3d6e], bits: [0xc04bff, 0xff3d6e] } },
    dinos: { w: { jet: 0xa8e05a, foam: 0xf0e68c, bub: 0x3f8f4a, charge: 0xf0e68c, boom: [0xf0e68c, 0xa8e05a, 0x2e6b3f], debris: [0x55504a, 0xc9c4b4], burst: [0xf0e68c, 0xa8e05a, 0x2e6b3f], bits: [0x55504a, 0xa8e05a] },
             b: { jet: 0xff6a1a, foam: 0xffd24d, bub: 0x7a1a10, charge: 0xffd24d, boom: [0xffd24d, 0xff6a1a, 0x7a1a10], debris: [0x2a2226, 0xff6a1a], burst: [0xffd24d, 0xff6a1a, 0x7a1a10], bits: [0x2a2226, 0xff6a1a] } },
    sissa: { w: { jet: 0xf2c94c, foam: 0xfff1c8, bub: 0xe0b84a, charge: 0xfff1c8, boom: [0xfff1c8, 0xf2c94c, 0xb8322a], debris: [0xa8743a, 0xf1e3c2], burst: [0xfff1c8, 0xf2c94c, 0xb8322a], bits: [0xf1e3c2, 0xf2c94c] },
             b: { jet: 0x9fc0ff, foam: 0xe8ecf5, bub: 0x5a78c8, charge: 0xe8ecf5, boom: [0xe8ecf5, 0x9fc0ff, 0x26346e], debris: [0x4e5462, 0xc8d0e0], burst: [0xe8ecf5, 0x9fc0ff, 0x26346e], bits: [0x4e5462, 0x9fc0ff] } },
    baobabs: { w: { jet: 0xffc247, foam: 0xfff1a8, bub: 0xe3aa2c, charge: 0xfff1a8, boom: [0xfff1a8, 0xffc247, 0xb8322a], debris: [0x7a3a1e, 0xe2b07a], burst: [0xfff1a8, 0xffc247, 0xb8322a], bits: [0x7a3a1e, 0xffc247] },
               b: { jet: 0xb5793a, foam: 0xe6d7b4, bub: 0x2b3a7a, charge: 0xe6d7b4, boom: [0xe6d7b4, 0xb5793a, 0x2b3a7a], debris: [0x3a2414, 0xb5793a], burst: [0xe6d7b4, 0xb5793a, 0x2b3a7a], bits: [0x3a2414, 0xb5793a] } },
    // L'Âge des Sabres : le feu orange et or des Blancs, le feu violet des Noirs (pour les ripostes dans les mélanges de thèmes)
    sabres: { w: { jet: 0xffb13b, foam: 0xfff1a8, bub: 0xff6a1a, charge: 0xfff1a8, boom: [0xfff1a8, 0xffb13b, 0xff6a1a], debris: [0x5c3a24, 0xd9b98a], burst: [0xfff1a8, 0xffb13b, 0xff6a1a], bits: [0x5c3a24, 0xffb13b] },
              b: { jet: 0xb45cff, foam: 0xead0ff, bub: 0x6a1fd0, charge: 0xead0ff, boom: [0xead0ff, 0xb45cff, 0x6a1fd0], debris: [0x2a2630, 0x8a46a8], burst: [0xead0ff, 0xb45cff, 0x6a1fd0], bits: [0x2a2630, 0xb45cff] } },
    modern: { w: { jet: 0xffd54f, foam: 0xffffff, bub: 0x8d8d7a, charge: 0xfff59d, boom: [0xfff1a8, 0xff6d00, 0xffc34d], debris: [0x5d5d5d, 0xffb74d], burst: [0xfff1a8, 0xff9100, 0xbdbdbd], bits: [0x616161, 0xffcc80] },
              b: { jet: 0x37474f, foam: 0xb0bec5, bub: 0x37474f, charge: 0x78909c, boom: [0xffab40, 0x263238, 0x546e7a], debris: [0x263238, 0xff6d00], burst: [0xffab40, 0x37474f, 0x546e7a], bits: [0x263238, 0xff9100] } },
  }; // à distance : la cible tire d'abord sa propre technique sur l'attaquant
// Saga des Auras : un mat par pièce (celle qui donne le mat)
const AURA_MATE = { P: 'temple', N: 'nilocomet', B: 'dawncross', R: 'fortress', Q: 'constellation', K: 'cloudbreath', p: 'shadeswarm', n: 'bounty', b: 'lasernet', r: 'eruption', q: 'nova', k: 'crystalcomet' };
const AURA_PROJ = new Set(['disc', 'darkfire', 'burst', 'hook', 'slash', 'crosslaser', 'shield', 'magma', 'wave', 'mirror', 'breath', 'gravity']);
const AURA_BEAMS = { wave: { r: 0.08, off: [0] }, mirror: { r: 0.03, off: [-0.5, 0.5] }, crosslaser: { r: 0.018, off: [-0.16, 0.16] } }; // off : écart de chaque rayon au départ
// L'Âge des Sabres : un mat par pièce (celle qui donne le mat) ; le roi a le mat de son camp. [instant du coup, durée]
const SABRE_MATE = { P: 'lamew', N: 'ridew', B: 'arcw', R: 'fracasw', Q: 'dragonw', K: 'sakura', p: 'lameb', n: 'rideb', b: 'arcb', r: 'fracasb', q: 'tigreb', k: 'lunepourpre' };
const SABRE_DRAGON_BORN = 1.15; // Dragon de feu : instant où la naginata lancée devient le dragon
const SABRE_STYLES = new Set(Object.values(SABRE_MATE));
const SABRE_MATE_TIME = { sakura: [3, 5.2], lunepourpre: [3, 5.4], dragonw: [1.75, 5.6], tigreb: [1.6, 5.5], fracasw: [4.2, 6.2], fracasb: [4.2, 6.2], arcw: [3, 5.6], arcb: [3, 5.6], ridew: [4.6, 6.6], rideb: [4.6, 6.6], lamew: [2.9, 5], lameb: [2.9, 5] };
// Thèmes à fiches (12d-kit-attaques.js) : couleurs [principale, seconde, sombre, cœur] et une fiche d'attaque par pièce
const KIT_PAL = {
  baobabs: { w: [0xffc247, 0xfff1a8, 0xb8322a, 0xffffff], b: [0xb5793a, 0xe6d7b4, 0x2b3a7a, 0xffffff] },
  dinos: { w: [0xa8e05a, 0xf0e68c, 0x2e6b3f, 0xffffff], b: [0xff6a1a, 0xffd24d, 0x7a1a10, 0xffe9a8] },
  sissa: { w: [0xf2c94c, 0xfff1c8, 0xb8322a, 0xffffff], b: [0x9fc0ff, 0xe8ecf5, 0x26346e, 0xffffff] },
};
const KIT_ATTACKS = {
  baobabs: {
    K: { shot: 'ray', wind: 0.6, fly: [0.12, 0], end: 'fall', recover: 0.8, big: 1.1 },
    k: { gap: 0.7, wind: 0.6, impact: 'claws', end: 'fall', recover: 0.85 },
    Q: { shot: 'volley', wind: 0.55, fly: [0.25, 0.06], end: 'fall', recover: 0.8, big: 1.1 },
    q: { shot: 'shadow', wind: 0.55, fly: [0.15, 0.05], end: 'fall', recover: 0.8 },
    R: { gap: 0.8, wind: 0.5, end: 'crush', impact: 'cracks', big: 1.3, shake: 0.2, recover: 0.8 },
    r: { gap: 0.85, wind: 0.6, pose: 'trunk', end: 'fling', recover: 1 },
    B: { shot: 'wave', wind: 0.5, fly: [0.25, 0.08], end: 'bounce', recover: 0.8 },
    b: { shot: 'spirit', wind: 0.6, fly: [0.3, 0.07], carry: true, end: 'carry', recover: 0.8 },
    N: { gap: 0.8, leap: 0.9, wind: 0.5, during: 'roar', end: 'fall', recover: 0.8 },
    n: { gap: 0.72, leap: 0.9, wind: 0.45, end: 'crush', impact: 'slash', recover: 0.8 },
    P: { gap: 0.62, wind: 0.55, end: 'fall', recover: 0.7 }, p: { gap: 0.62, wind: 0.55, end: 'fall', recover: 0.7 },
  },
  dinos: {
    K: { gap: 0.8, wind: 0.6, end: 'fall', impact: 'slash', big: 1.1, recover: 0.8 },
    k: { shot: 'flame', wind: 0.6, fly: [0.15, 0], burn: true, end: 'fall', recover: 0.85, big: 1.1 },
    Q: { gap: 0.82, wind: 0.6, spin: true, end: 'fling', recover: 0.9 },
    q: { shot: 'embers', wind: 0.55, fly: [0.25, 0.06], burn: true, end: 'fall', recover: 0.85 },
    R: { gap: 0.75, wind: 0.4, end: 'skyward', big: 1.2, shake: 0.16, recover: 0.8 },
    r: { gap: 0.8, wind: 0.45, end: 'bounce', impact: 'quake', big: 1.2, recover: 0.8 },
    B: { gap: 0.05, leap: 1.6, wind: 0.08, end: 'skyward', recover: 0.5 },
    b: { gap: 0.05, leap: 1.6, wind: 0.08, burn: true, end: 'skyward', during: 'fire', recover: 0.5 },
    N: { gap: 0.72, leap: 1.1, wind: 0.4, end: 'fall', impact: 'slash', recover: 0.75 },
    n: { gap: 0.72, leap: 1.1, wind: 0.4, burn: true, end: 'fall', impact: 'claws', during: 'fire', recover: 0.8 },
    P: { gap: 0.6, leap: 0.55, wind: 0.32, end: 'bounce', recover: 0.7 }, p: { gap: 0.6, leap: 0.55, wind: 0.32, end: 'bounce', recover: 0.7 },
  },
  // Le Royaume de Sissa (mode enfant) : des attaques douces, sans feu ni griffes ; la pièce prise s'envole ou rebondit
  // hors du plateau. Roi : rayon de soleil ou de lune ; dame : coup de sabre ; tour : elle fonce tout droit et pousse ;
  // fou : l'étoile magique du conseiller ; cavalier : saut par-dessus ; pion : coup de lance.
  sissa: {
    K: { shot: 'ray', wind: 0.6, fly: [0.12, 0], end: 'skyward', recover: 0.8, big: 1.1 }, k: { shot: 'ray', wind: 0.6, fly: [0.12, 0], end: 'skyward', recover: 0.8, big: 1.1 },
    Q: { gap: 0.72, wind: 0.55, impact: 'slash', end: 'fall', recover: 0.8 }, q: { gap: 0.72, wind: 0.55, impact: 'slash', end: 'fall', recover: 0.8 },
    R: { gap: 0.78, wind: 0.4, end: 'fling', shake: 0.1, recover: 0.85 }, r: { gap: 0.78, wind: 0.4, end: 'fling', shake: 0.1, recover: 0.85 },
    B: { shot: 'wave', wind: 0.5, fly: [0.25, 0.08], end: 'bounce', recover: 0.8 }, b: { shot: 'wave', wind: 0.5, fly: [0.25, 0.08], end: 'bounce', recover: 0.8 },
    N: { gap: 0.75, leap: 1.0, wind: 0.4, end: 'bounce', recover: 0.8 }, n: { gap: 0.75, leap: 1.0, wind: 0.4, end: 'bounce', recover: 0.8 },
    P: { gap: 0.62, wind: 0.5, end: 'fall', recover: 0.7 }, p: { gap: 0.62, wind: 0.5, end: 'fall', recover: 0.7 },
  },
};
const KIT_STYLES = new Set(['ancetres', 'harmattan', 'orage', 'lions', 'pietine', 'lance', 'meteores', 'couleelave', 'riz']);
// Empire des Baobabs : les reines ont leur propre mat, l'orage (danse, nuages noirs, pluie et vent, éclairs, cendres),
// les cavaliers le leur, la meute (trois lions entrent sur le plateau, attaquent le roi avec le cavalier, le dévorent
// et repartent en laissant une case rouge),
// et les tours le leur : l'éléphant se cabre, piétine trois fois le roi de ses pattes de devant, puis retourne
// sur sa case en laissant un trou à la place du roi ; les pions : courte lutte, puis la lance transperce le roi
const KIT_PIECE_MATE = { baobabs: { Q: 'orage', q: 'orage', N: 'lions', n: 'lions', R: 'pietine', r: 'pietine', P: 'lance', p: 'lance' } };
const KIT_MATE_TIME = { orage: [4.2, 8], lions: [3.4, 6.8], pietine: [3.6, 5.8], lance: [3.1, 5.6], riz: [3.4, 6] }; // [impact, durée]
const AURA_CRATER_PLIES = 6; // Saga des Auras : durée d'un cratère, en demi-coups
const BURN_TIME = 1.8; // durée de la combustion jusqu'aux cendres

