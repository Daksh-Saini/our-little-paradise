export const PALETTE = {
  // Sky & atmosphere
  skyZenith: '#0a132c',
  skyMid: '#152852',
  skyHorizon: '#1d325c',
  skyGlow: '#486094',
  fogColor: '#1d325c',
  moonCore: '#fff7e0',
  moonHalo: '#c2d8ff',

  // Water
  waterDeep: '#092442',
  waterMid: '#11446c',
  waterShallow: '#21798f',
  waterFoam: '#c8eef5',

  // Terrain
  sandWet: '#8c7a62',
  sandDry: '#cbb089',
  sandLight: '#dcc49b',
  grassDark: '#264d42',
  grassMid: '#31654c',
  grassLight: '#457e58',
  grassHighlight: '#55915f',
  rockDark: '#394154',
  rockMid: '#4f586e',
  rockLight: '#69738a',
  plazaStone: '#86808a',
  plazaBorder: '#5f5b67',
  pathStone: '#a89989',
  pathEdge: '#72655d',

  // Architecture
  towerStone: '#cfc6ba',
  towerTrim: '#8b8391',
  towerWood: '#5c3c2e',
  towerRoof: '#2c3d59',
  towerGold: '#e7b863',
  clockFace: '#fff4dc',
  clockHand: '#1e2433',

  woodDark: '#4f3326',
  woodMid: '#764e36',
  woodLight: '#9c6c47',
  plankDeck: '#85593c',
  rope: '#c8aa7a',

  wallCream: '#e8dcc8',
  wallPeach: '#e5bfb0',
  wallBlue: '#b8ced6',
  roofTerracotta: '#b85c48',
  roofTeal: '#2d5d6b',
  roofThatch: '#b5925b',
  roofPlum: '#63425c',

  lighthouseRed: '#c44d47',
  lighthouseWhite: '#ebe5d9',

  // Lights & accents
  warmBulb: '#ffdf9a',
  warmAmber: '#ffae52',
  lanternGlow: '#ffc973',
  fairyWhite: '#fff0cc',
  fairyGold: '#ffbe6b',
  fairyRose: '#ff9bb3',
  campfireCore: '#fff0a6',
  campfireOuter: '#ff7034',
  firefly: '#ffe27a',

  // Foliage
  palmTrunkA: '#855f44',
  palmTrunkB: '#9e7353',
  palmLeafDark: '#2b6b4a',
  palmLeafMid: '#3a8b56',
  palmLeafLight: '#56a664',
  bushDark: '#2c664a',
  bushLight: '#498c5c',
  blossomPink: '#f38ba8',
  blossomCoral: '#f29e79',
  blossomGold: '#f5d278',
  blossomLav: '#c7a4f0',

  // Player character
  playerSkin: '#f5ccb0',
  playerHair: '#3d2c2b',
  playerJacket: '#ee796e',
  playerScarf: '#f8d57e',
  playerPants: '#384a6b',
  playerBoots: '#5d3e31',
  playerPack: '#799c7c',
} as const;

export const LIGHTING = {
  moonDirection: [24, 17, -46] as const, // Visible majestically in upper-right opening vista
  moonColor: '#c4daff',
  moonIntensity: 1.65,
  fillDirection: [-20, 19, 28] as const,
  fillColor: '#8cb0eb',
  fillIntensity: 1.05,
  hemiSky: '#6d91d4',
  hemiGround: '#27344f',
  hemiIntensity: 1.28,
  fogNear: 44,
  fogFar: 132,
} as const;

export const PHYSICS = {
  walkSpeed: 4.8,
  runSpeed: 8.6,
  jumpSpeed: 5.8,
  gravity: 17.0,
  playerRadius: 0.42,
  waterWalkLimit: -0.22,
  turnSpeed: 12.0,
} as const;
