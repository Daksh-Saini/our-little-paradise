import type {
  BenchSpec,
  BushSpec,
  Collider,
  FlowerClusterSpec,
  LampSpec,
  RockSpec,
  TreeSpec,
} from '../types/world';
import { PALETTE } from '../config/theme';
import { getBiome, getTerrainHeight, PLAZA_CENTER } from '../systems/islandMath';

export const SPAWN_POINT = {
  x: 0,
  z: 16.5,
  rotY: Math.PI, // facing North (-Z) straight toward the Clock Tower & Moon!
} as const;

export const CLOCK_TOWER_POS = { x: 0, z: 0, y: PLAZA_CENTER.elevation } as const;

export const BUILDINGS = {
  cafe: { x: -9.5, z: 5.6, rotY: 0.92 },
  fisherman: { x: -10.8, z: -5.4, rotY: 2.05 },
  blossom: { x: 7.8, z: -8.6, rotY: -2.35 },
  market: { x: 6.4, z: 9.8, rotY: -0.92 },
  lighthouse: { x: -12.6, z: -13.2, rotY: 0.65 },
  gazebo: { x: 24.6, z: 3.5, rotY: -Math.PI / 2 },
} as const;

export const CAMPFIRE_POS = { x: -9.8, z: 14.3 } as const;

export const PHOTO_BOOTH_POS = { x: 4.5, z: 12.8, rotY: -0.68 } as const;

export const ROWBOAT_POS = { x: 2.85, z: 27.6, rotY: 0.14 } as const;

export interface BenchSeatSlot {
  benchId: string;
  seatIndex: 0 | 1;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

/** Computes both side-by-side seat coordinates on any bench so 2 players can sit together. */
export function getBenchSeats(bench: BenchSpec): [BenchSeatSlot, BenchSeatSlot] {
  const baseY = bench.baseY ?? getTerrainHeight(bench.x, bench.z);
  const cos = Math.cos(bench.rotY);
  const sin = Math.sin(bench.rotY);
  // Local offsets: left seat (-0.42, 0.06), right seat (+0.42, 0.06) facing local +Z
  const makeSlot = (seatIndex: 0 | 1, lx: number): BenchSeatSlot => ({
    benchId: bench.id,
    seatIndex,
    x: bench.x + lx * cos + 0.06 * sin,
    y: baseY,
    z: bench.z - lx * sin + 0.06 * cos,
    rotY: bench.rotY,
  });
  return [makeSlot(0, -0.42), makeSlot(1, 0.42)];
}

export const TREES: ReadonlyArray<TreeSpec> = [
  // South Beach framing palms (frame the clock tower without blocking sightline!)
  { id: 'palm-s1', x: -5.4, z: 17.6, scale: 1.08, rotY: 0.7, lean: 0.24, variant: 'curved' },
  { id: 'palm-s2', x: 5.2, z: 17.2, scale: 1.02, rotY: -0.9, lean: 0.26, variant: 'curved' },
  { id: 'palm-s3', x: 9.4, z: 14.4, scale: 0.92, rotY: -1.4, lean: 0.28, variant: 'tall' },
  { id: 'palm-s4', x: 11.4, z: 10.6, scale: 0.85, rotY: 2.2, lean: 0.2, variant: 'short' },
  { id: 'palm-s5', x: -14.2, z: 11.6, scale: 1.04, rotY: 1.1, lean: 0.3, variant: 'twin' },
  { id: 'palm-s6', x: -6.2, z: 14.6, scale: 0.84, rotY: 0.2, lean: 0.22, variant: 'short' },

  // West side framing Café & Fisherman Cottage
  { id: 'palm-w1', x: -14.8, z: 3.2, scale: 1.12, rotY: 1.8, lean: 0.24, variant: 'curved' },
  { id: 'palm-w2', x: -15.6, z: -3.0, scale: 0.96, rotY: 2.1, lean: 0.26, variant: 'tall' },
  { id: 'palm-w3', x: -13.6, z: 8.6, scale: 0.9, rotY: 0.9, lean: 0.22, variant: 'short' },
  { id: 'palm-w4', x: -7.4, z: -10.8, scale: 0.98, rotY: 2.6, lean: 0.18, variant: 'twin' },

  // North & North-East lush backdrop
  { id: 'palm-n1', x: -5.6, z: -15.8, scale: 1.1, rotY: 3.0, lean: 0.24, variant: 'curved' },
  { id: 'palm-n2', x: 4.4, z: -15.2, scale: 1.05, rotY: -2.6, lean: 0.26, variant: 'tall' },
  { id: 'palm-n3', x: 11.8, z: -11.8, scale: 1.08, rotY: -1.8, lean: 0.28, variant: 'curved' },
  { id: 'palm-n4', x: 12.6, z: -5.2, scale: 0.95, rotY: -1.2, lean: 0.24, variant: 'twin' },
  { id: 'palm-n5', x: 10.6, z: -1.2, scale: 0.86, rotY: -0.6, lean: 0.2, variant: 'short' },
  { id: 'palm-n6', x: -16.2, z: -10.2, scale: 0.92, rotY: 2.3, lean: 0.28, variant: 'curved' },

  // Lantern Islet tropical cluster framing the Gazebo
  { id: 'palm-i1', x: 22.8, z: -1.2, scale: 0.96, rotY: -2.3, lean: 0.26, variant: 'curved' },
  { id: 'palm-i2', x: 28.4, z: 0.4, scale: 1.06, rotY: -1.4, lean: 0.28, variant: 'tall' },
  { id: 'palm-i3', x: 27.6, z: 7.4, scale: 0.94, rotY: -0.4, lean: 0.28, variant: 'curved' },
  { id: 'palm-i4', x: 21.8, z: 8.2, scale: 0.84, rotY: 0.6, lean: 0.24, variant: 'short' },
];

export const LAMPS: ReadonlyArray<LampSpec> = [
  // Central plaza 4 warm lamps around the Clock Tower
  { id: 'lamp-p1', x: -4.8, z: 4.8, variant: 'post', castDynamicLight: true },
  { id: 'lamp-p2', x: 4.8, z: 4.8, variant: 'post', castDynamicLight: true },
  { id: 'lamp-p3', x: -4.8, z: -4.8, variant: 'post', castDynamicLight: false },
  { id: 'lamp-p4', x: 4.8, z: -4.8, variant: 'post', castDynamicLight: false },

  // South promenade guiding eye to Clock Tower
  { id: 'lamp-s1', x: -1.9, z: 10.6, variant: 'post', castDynamicLight: false },
  { id: 'lamp-s2', x: 1.9, z: 10.6, variant: 'post', castDynamicLight: false },
  { id: 'lamp-s3', x: -2.0, z: 15.6, variant: 'post', castDynamicLight: false },
  { id: 'lamp-s4', x: 2.0, z: 15.6, variant: 'post', castDynamicLight: false },

  // East path & Bridge entry
  { id: 'lamp-e1', x: 9.2, z: 1.3, variant: 'post', castDynamicLight: false },
  { id: 'lamp-e2', x: 11.4, z: 5.1, variant: 'post', castDynamicLight: false },
  { id: 'lamp-e3', x: 20.6, z: 1.9, variant: 'post', castDynamicLight: false },

  // West path past Café & Campfire
  { id: 'lamp-w1', x: -5.4, z: 6.4, variant: 'post', castDynamicLight: false },
  { id: 'lamp-w2', x: -5.6, z: 11.2, variant: 'post', castDynamicLight: false },

  // NW & NE trails
  { id: 'lamp-nw1', x: -8.0, z: -4.0, variant: 'post', castDynamicLight: false },
  { id: 'lamp-nw2', x: -10.4, z: -10.8, variant: 'post', castDynamicLight: false },
  { id: 'lamp-ne1', x: 5.2, z: -6.2, variant: 'post', castDynamicLight: false },
  { id: 'lamp-no1', x: -1.9, z: -12.8, variant: 'post', castDynamicLight: false },

  // South Pier warm glowing bollards
  { id: 'lamp-pier1', x: -1.35, z: 22.8, baseY: 0.85, variant: 'bollard' },
  { id: 'lamp-pier2', x: 1.35, z: 22.8, baseY: 0.85, variant: 'bollard' },
  { id: 'lamp-pier3', x: -1.35, z: 28.0, baseY: 0.85, variant: 'bollard' },
  { id: 'lamp-pier4', x: 1.35, z: 28.0, baseY: 0.85, variant: 'bollard' },
  { id: 'lamp-pier5', x: -3.55, z: 33.4, baseY: 0.85, variant: 'bollard' },
  { id: 'lamp-pier6', x: 3.55, z: 33.4, baseY: 0.85, variant: 'bollard' },
];

export const BENCHES: ReadonlyArray<BenchSpec> = [
  // Central Plaza benches facing outward/tower
  { id: 'bench-p1', x: -6.4, z: 0.2, rotY: Math.PI / 2 },
  { id: 'bench-p2', x: 6.4, z: -0.2, rotY: -Math.PI / 2 },
  { id: 'bench-p3', x: -2.9, z: 6.3, rotY: 2.68 },
  { id: 'bench-p4', x: 2.9, z: 6.3, rotY: -2.68 },
  // Romantic North Overlook bench facing the moonlit sea
  { id: 'bench-north', x: -0.4, z: -15.4, rotY: Math.PI },
  // Pier dock bench watching the horizon
  { id: 'bench-pier', x: -2.0, z: 33.3, rotY: Math.PI, baseY: 0.85 },
  // Lantern Islet sunset/moonlight bench
  { id: 'bench-islet', x: 22.8, z: 6.6, rotY: 0.45 },
];

export const ROCKS: ReadonlyArray<RockSpec> = [
  // Shoreline coastal boulders
  { id: 'r-1', x: 12.8, z: 12.8, scaleX: 1.9, scaleY: 1.2, scaleZ: 1.6, rotY: 0.4, isCliff: true },
  { id: 'r-2', x: 14.2, z: 10.6, scaleX: 1.2, scaleY: 0.85, scaleZ: 1.1, rotY: 1.3 },
  { id: 'r-3', x: -16.8, z: 8.6, scaleX: 2.0, scaleY: 1.3, scaleZ: 1.7, rotY: 2.1, isCliff: true },
  { id: 'r-4', x: -17.4, z: 6.2, scaleX: 1.3, scaleY: 0.9, scaleZ: 1.1, rotY: 0.8 },
  { id: 'r-5', x: -17.8, z: -7.5, scaleX: 2.2, scaleY: 1.7, scaleZ: 1.9, rotY: 1.6, isCliff: true },
  { id: 'r-6', x: -15.2, z: -16.4, scaleX: 2.8, scaleY: 2.4, scaleZ: 2.4, rotY: 0.5, isCliff: true },
  { id: 'r-7', x: -9.8, z: -17.2, scaleX: 2.3, scaleY: 1.9, scaleZ: 2.0, rotY: 1.9, isCliff: true },
  { id: 'r-8', x: -4.2, z: -18.8, scaleX: 1.8, scaleY: 1.2, scaleZ: 1.6, rotY: 2.7 },
  { id: 'r-9', x: 7.4, z: -16.8, scaleX: 2.1, scaleY: 1.3, scaleZ: 1.7, rotY: 0.3, isCliff: true },
  { id: 'r-10', x: 13.6, z: -8.6, scaleX: 1.8, scaleY: 1.25, scaleZ: 1.4, rotY: 1.1, isCliff: true },
  { id: 'r-11', x: 13.2, z: -0.6, scaleX: 1.5, scaleY: 0.95, scaleZ: 1.3, rotY: 2.4 },
  { id: 'r-12', x: 12.2, z: 7.2, scaleX: 1.2, scaleY: 0.78, scaleZ: 1.1, rotY: 0.9 },
  { id: 'r-13', x: 29.8, z: 3.6, scaleX: 1.7, scaleY: 1.1, scaleZ: 1.5, rotY: 1.4, isCliff: true },
  { id: 'r-14', x: 26.8, z: -3.2, scaleX: 1.5, scaleY: 0.9, scaleZ: 1.2, rotY: 0.2 },
  { id: 'r-15', x: 20.8, z: 8.8, scaleX: 1.1, scaleY: 0.75, scaleZ: 1.0, rotY: 2.1 },
  { id: 'r-16', x: -13.5, z: 16.4, scaleX: 1.6, scaleY: 0.9, scaleZ: 1.3, rotY: 0.7 },
  { id: 'r-17', x: 7.8, z: 18.2, scaleX: 1.5, scaleY: 0.85, scaleZ: 1.3, rotY: 1.9 },
  // Offshore scenic sea stacks
  { id: 'r-sea1', x: -24.5, z: -8.5, scaleX: 3.6, scaleY: 2.6, scaleZ: 2.8, rotY: 0.6, isCliff: true },
  { id: 'r-sea2', x: 21.5, z: -15.5, scaleX: 3.2, scaleY: 2.1, scaleZ: 2.6, rotY: 1.8, isCliff: true },
  { id: 'r-sea3', x: 15.8, z: 22.8, scaleX: 2.5, scaleY: 1.4, scaleZ: 2.1, rotY: 2.4, isCliff: true },
  { id: 'r-sea4', x: -21.0, z: 18.4, scaleX: 2.6, scaleY: 1.5, scaleZ: 2.2, rotY: 0.3, isCliff: true },
];

export const BUSHES: ReadonlyArray<BushSpec> = [
  { x: -3.6, z: 9.0, scale: 0.95, rotY: 0.4, hasBlossoms: true },
  { x: 3.5, z: 8.8, scale: 0.88, rotY: 1.8, hasBlossoms: true },
  { x: -4.2, z: 13.5, scale: 0.85, rotY: 2.2 },
  { x: 4.1, z: 13.8, scale: 0.92, rotY: 0.9, hasBlossoms: true },
  { x: 9.0, z: 6.2, scale: 1.0, rotY: 1.2, hasBlossoms: true },
  { x: 8.8, z: -1.4, scale: 0.96, rotY: 2.5 },
  { x: -12.6, z: 2.8, scale: 1.08, rotY: 0.2, hasBlossoms: true },
  { x: -13.2, z: -1.8, scale: 0.92, rotY: 1.5 },
  { x: -7.8, z: -8.8, scale: 0.94, rotY: 0.7, hasBlossoms: true },
  { x: -4.4, z: -11.4, scale: 0.88, rotY: 2.8 },
  { x: 2.8, z: -11.2, scale: 1.02, rotY: 1.1, hasBlossoms: true },
  { x: 10.6, z: -7.2, scale: 0.96, rotY: 0.6, hasBlossoms: true },
  { x: 10.8, z: -10.8, scale: 0.9, rotY: 2.1 },
  { x: 22.8, z: 0.6, scale: 0.88, rotY: 0.4, hasBlossoms: true },
  { x: 26.8, z: 6.2, scale: 0.9, rotY: 1.6, hasBlossoms: true },
  { x: 26.8, z: 0.8, scale: 0.82, rotY: 2.4 },
  { x: -9.8, z: 10.2, scale: 0.9, rotY: 0.3 },
  { x: 8.4, z: 12.6, scale: 0.92, rotY: 1.7, hasBlossoms: true },
  { x: -1.8, z: -17.0, scale: 0.92, rotY: 2.2, hasBlossoms: true },
  { x: 1.6, z: -16.8, scale: 0.85, rotY: 0.8 },
];

export const FLOWER_CLUSTERS: ReadonlyArray<FlowerClusterSpec> = [
  { x: -3.2, z: 11.4, color: PALETTE.blossomPink, scale: 1.0, count: 6 },
  { x: 3.1, z: 12.2, color: PALETTE.blossomGold, scale: 0.95, count: 5 },
  { x: 7.4, z: 5.0, color: PALETTE.blossomCoral, scale: 1.05, count: 6 },
  { x: -6.8, z: 3.2, color: PALETTE.blossomLav, scale: 1.0, count: 5 },
  { x: -7.6, z: -3.2, color: PALETTE.blossomPink, scale: 0.95, count: 5 },
  { x: 4.8, z: -9.6, color: PALETTE.blossomPink, scale: 1.1, count: 7 },
  { x: 9.2, z: -6.0, color: PALETTE.blossomGold, scale: 1.0, count: 6 },
  { x: 2.6, z: -13.2, color: PALETTE.blossomLav, scale: 0.95, count: 6 },
  { x: -3.0, z: -13.6, color: PALETTE.blossomCoral, scale: 0.95, count: 5 },
  { x: 23.0, z: 5.6, color: PALETTE.blossomPink, scale: 1.05, count: 6 },
  { x: 25.8, z: 1.2, color: PALETTE.blossomGold, scale: 1.0, count: 6 },
  { x: 27.2, z: 3.6, color: PALETTE.blossomLav, scale: 0.95, count: 5 },
  { x: -11.6, z: 8.6, color: PALETTE.blossomCoral, scale: 0.95, count: 5 },
  { x: 7.6, z: 11.6, color: PALETTE.blossomPink, scale: 1.0, count: 5 },
];

// Fairy string light catenaries radiating from Clock Tower & connecting scenic poles
export const STRING_LIGHT_SPANS: ReadonlyArray<{
  from: readonly [number, number, number];
  to: readonly [number, number, number];
  sag: number;
  count: number;
}> = [
  // Radial festive lights from Clock Tower mid-cornice down to Plaza lamp posts
  { from: [-1.9, 8.6, 1.9], to: [-4.8, 6.2, 4.8], sag: 0.95, count: 9 },
  { from: [1.9, 8.6, 1.9], to: [4.8, 6.2, 4.8], sag: 0.95, count: 9 },
  { from: [-1.9, 8.6, -1.9], to: [-4.8, 6.2, -4.8], sag: 0.95, count: 9 },
  { from: [1.9, 8.6, -1.9], to: [4.8, 6.2, -4.8], sag: 0.95, count: 9 },
  // Plaza ring fairy lights between lamp posts
  { from: [-4.8, 6.1, 4.8], to: [-4.8, 6.1, -4.8], sag: 0.85, count: 12 },
  { from: [4.8, 6.1, 4.8], to: [4.8, 6.1, -4.8], sag: 0.85, count: 12 },
  { from: [-4.8, 6.1, -4.8], to: [4.8, 6.1, -4.8], sag: 0.85, count: 12 },
  // Promenade welcome arch near South Plaza entrance
  { from: [-1.9, 4.55, 10.6], to: [1.9, 4.55, 10.6], sag: 0.45, count: 7 },
  { from: [-2.0, 3.85, 15.6], to: [2.0, 3.85, 15.6], sag: 0.45, count: 7 },
  // Café patio string lights
  { from: [-7.2, 4.4, 5.2], to: [-5.4, 4.65, 6.4], sag: 0.35, count: 5 },
  // Bridge festive drape
  { from: [11.4, 3.8, 5.1], to: [20.6, 3.75, 1.9], sag: 1.05, count: 14 },
];

// Single source of truth for world obstacle colliders
export const WORLD_COLLIDERS: ReadonlyArray<Collider> = [
  // Central Clock Tower solid stone base
  { id: 'clock-tower', kind: 'box', x: CLOCK_TOWER_POS.x, z: CLOCK_TOWER_POS.z, halfW: 2.35, halfD: 2.35 },

  // Buildings
  { id: 'cafe', kind: 'box', x: BUILDINGS.cafe.x, z: BUILDINGS.cafe.z, halfW: 2.55, halfD: 2.15, rotY: BUILDINGS.cafe.rotY },
  { id: 'fisherman', kind: 'box', x: BUILDINGS.fisherman.x, z: BUILDINGS.fisherman.z, halfW: 2.25, halfD: 1.95, rotY: BUILDINGS.fisherman.rotY },
  { id: 'blossom', kind: 'box', x: BUILDINGS.blossom.x, z: BUILDINGS.blossom.z, halfW: 2.25, halfD: 1.95, rotY: BUILDINGS.blossom.rotY },
  { id: 'market', kind: 'box', x: BUILDINGS.market.x, z: BUILDINGS.market.z, halfW: 1.55, halfD: 1.05, rotY: BUILDINGS.market.rotY },
  { id: 'lighthouse', kind: 'circle', x: BUILDINGS.lighthouse.x, z: BUILDINGS.lighthouse.z, radius: 1.95 },

  // Gazebo corner pillars (so player CAN walk inside the romantic gazebo!)
  ...[0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    return {
      id: `gazebo-post-${i}`,
      kind: 'circle' as const,
      x: BUILDINGS.gazebo.x + Math.cos(a) * 2.45,
      z: BUILDINGS.gazebo.z + Math.sin(a) * 2.45,
      radius: 0.24,
    };
  }),

  // Campfire ring
  { id: 'campfire', kind: 'circle', x: CAMPFIRE_POS.x, z: CAMPFIRE_POS.z, radius: 0.85 },

  // Photo Booth kiosk back wall (keeps front open so 2 players can step right in front!)
  { id: 'photo-booth', kind: 'box', x: PHOTO_BOOTH_POS.x, z: PHOTO_BOOTH_POS.z, halfW: 1.55, halfD: 0.52, rotY: PHOTO_BOOTH_POS.rotY },

  // Palm tree trunks
  ...TREES.map((t) => ({
    id: `col-${t.id}`,
    kind: 'circle' as const,
    x: t.x,
    z: t.z,
    radius: t.variant === 'twin' ? 0.56 : 0.36 * t.scale,
  })),

  // Lamp posts (tiny trunk collision)
  ...LAMPS.filter((l) => l.variant === 'post').map((l) => ({
    id: `col-${l.id}`,
    kind: 'circle' as const,
    x: l.x,
    z: l.z,
    radius: 0.22,
  })),

  // Larger coastal rocks
  ...ROCKS.filter((r) => r.scaleX >= 1.2).map((r) => ({
    id: `col-${r.id}`,
    kind: 'circle' as const,
    x: r.x,
    z: r.z,
    radius: Math.min(r.scaleX, r.scaleZ) * 0.72,
  })),

  // Benches
  ...BENCHES.map((b) => ({
    id: `col-${b.id}`,
    kind: 'box' as const,
    x: b.x,
    z: b.z,
    halfW: 0.85,
    halfD: 0.38,
    rotY: b.rotY,
  })),
];

// Deterministic decorative grass tufts scattered safely across grassy land
export function generateGrassTufts(): Array<{ x: number; y: number; z: number; scale: number; rotY: number }> {
  const tufts: Array<{ x: number; y: number; z: number; scale: number; rotY: number }> = [];
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 420 && tufts.length < 150; i++) {
    const x = -18 + rand() * 48;
    const z = -19 + rand() * 38;
    const h = getTerrainHeight(x, z);
    const biome = getBiome(x, z, h);
    if (biome !== 'grass') continue;

    // Avoid overlapping buildings/tower
    let blocked = Math.hypot(x, z) < PLAZA_CENTER.radius + 0.6;
    if (!blocked) {
      for (const key of Object.keys(BUILDINGS) as Array<keyof typeof BUILDINGS>) {
        const b = BUILDINGS[key];
        if (Math.hypot(x - b.x, z - b.z) < 3.4) {
          blocked = true;
          break;
        }
      }
    }
    if (blocked) continue;

    tufts.push({
      x,
      y: h - 0.03,
      z,
      scale: 0.65 + rand() * 0.65,
      rotY: rand() * Math.PI * 2,
    });
  }
  return tufts;
}
