import type { BiomeType, BuildingSite, PathSegment } from '../types/world';

// Central Plaza & Main Structures Coordinates (shared by terrain & layout)
export const PLAZA_CENTER = { x: 0, z: 0, radius: 8.3, elevation: 3.15 } as const;

// East Arched Wooden Bridge spanning Main Island to Lantern Islet
export const EAST_BRIDGE = {
  startX: 11.4,
  endX: 20.2,
  z: 3.5,
  width: 2.7,
  baseElevation: 0.92,
  archHeight: 1.18,
} as const;

// South Wooden Pier extending into the open ocean
export const SOUTH_PIER = {
  x: 0,
  startZ: 18.8,
  endZ: 31.2,
  width: 2.9,
  deckY: 0.85,
  dockCenterZ: 32.3,
  dockHalfW: 3.9,
  dockHalfD: 1.65,
} as const;

// Lantern Islet on the East side
export const LANTERN_ISLET = {
  x: 24.4,
  z: 3.5,
  radius: 7.4,
  peakElevation: 1.72,
} as const;

// Building site leveling pads so every foundation sits flush with zero floating edges
export const BUILDING_SITES: ReadonlyArray<BuildingSite> = [
  { id: 'cafe', x: -9.5, z: 5.6, elevation: 1.68, radius: 3.6, blendWidth: 3.4, rotY: 0.95 },
  { id: 'fisherman', x: -10.8, z: -5.4, elevation: 1.9, radius: 3.3, blendWidth: 3.2, rotY: 2.05 },
  { id: 'blossom', x: 7.8, z: -8.6, elevation: 1.82, radius: 3.3, blendWidth: 3.2, rotY: -2.35 },
  { id: 'market', x: 6.4, z: 9.8, elevation: 1.52, radius: 2.5, blendWidth: 2.6, rotY: -0.9 },
  { id: 'lighthouse', x: -12.6, z: -13.2, elevation: 4.1, radius: 3.1, blendWidth: 4.2, rotY: 0.65 },
  { id: 'gazebo', x: 24.6, z: 3.5, elevation: 1.75, radius: 3.4, blendWidth: 2.8, rotY: -Math.PI / 2 },
  { id: 'campfire', x: -9.8, z: 14.3, elevation: 0.56, radius: 2.8, blendWidth: 2.8, rotY: 0.4 },
  { id: 'northOverlook', x: -0.4, z: -14.8, elevation: 2.25, radius: 2.3, blendWidth: 2.8, rotY: 0 },
];

// Pathways painted cleanly onto terrain vertices & used for lamp/flower placement
export const PATH_SEGMENTS: ReadonlyArray<PathSegment> = [
  // South promenade from Plaza to Pier entrance
  {
    width: 2.4,
    points: [
      [0, 7.6],
      [0.2, 11.4],
      [0, 15.2],
      [0, 19.0],
    ],
  },
  // East path from Plaza to Arched Bridge
  {
    width: 2.1,
    points: [
      [7.4, 2.0],
      [9.4, 2.9],
      [11.4, 3.5],
    ],
  },
  // Lantern Islet path from Bridge to Starlight Gazebo
  {
    width: 2.0,
    points: [
      [20.2, 3.5],
      [22.4, 3.5],
      [24.4, 3.5],
    ],
  },
  // West path from Plaza to Café and down to Beach Campfire Cove
  {
    width: 2.0,
    points: [
      [-7.2, 2.6],
      [-7.2, 5.4],
      [-6.8, 9.2],
      [-8.3, 12.6],
      [-9.6, 14.2],
    ],
  },
  // North-West trail to Fisherman Cottage & Lighthouse
  {
    width: 1.85,
    points: [
      [-6.4, -4.6],
      [-8.8, -5.8],
      [-10.2, -9.2],
      [-11.8, -12.0],
    ],
  },
  // North-East trail to Blossom Cottage
  {
    width: 1.85,
    points: [
      [4.5, -6.5],
      [6.2, -7.8],
      [7.4, -8.3],
    ],
  },
  // North overlook path
  {
    width: 1.85,
    points: [
      [0, -7.6],
      [-0.2, -11.0],
      [-0.4, -14.2],
    ],
  },
  // Promenade branch to Market Stall
  {
    width: 1.7,
    points: [
      [1.0, 10.6],
      [3.8, 10.4],
      [5.4, 10.0],
    ],
  },
];

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// Smooth deterministic organic noise for terrain micro-relief
function organicNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.19 + 0.7) * Math.cos(z * 0.17 - 0.4) * 0.45 +
    Math.sin((x + z) * 0.12 + 1.3) * 0.25 +
    Math.cos((x - z) * 0.23 - 0.8) * 0.15
  );
}

export function distanceToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export function getPathFactor(x: number, z: number): number {
  let best = 0;
  for (let i = 0; i < PATH_SEGMENTS.length; i++) {
    const seg = PATH_SEGMENTS[i];
    const hw = seg.width * 0.5;
    for (let j = 0; j < seg.points.length - 1; j++) {
      const a = seg.points[j];
      const b = seg.points[j + 1];
      const d = distanceToSegment(x, z, a[0], a[1], b[0], b[1]);
      if (d < hw + 0.65) {
        const f = 1 - smoothstep(hw * 0.65, hw + 0.65, d);
        if (f > best) best = f;
      }
    }
  }
  return best;
}

export function getBridgeDeckHeight(x: number, z: number): number | null {
  const halfW = EAST_BRIDGE.width * 0.5;
  if (x >= EAST_BRIDGE.startX - 0.35 && x <= EAST_BRIDGE.endX + 0.35 && Math.abs(z - EAST_BRIDGE.z) <= halfW) {
    const t = clamp((x - EAST_BRIDGE.startX) / (EAST_BRIDGE.endX - EAST_BRIDGE.startX), 0, 1);
    return EAST_BRIDGE.baseElevation + Math.sin(t * Math.PI) * EAST_BRIDGE.archHeight;
  }
  return null;
}

export function isOnPier(x: number, z: number): boolean {
  const inWalkway =
    Math.abs(x - SOUTH_PIER.x) <= SOUTH_PIER.width * 0.5 &&
    z >= SOUTH_PIER.startZ - 0.4 &&
    z <= SOUTH_PIER.endZ + 0.2;
  const inDock =
    Math.abs(x - SOUTH_PIER.x) <= SOUTH_PIER.dockHalfW &&
    Math.abs(z - SOUTH_PIER.dockCenterZ) <= SOUTH_PIER.dockHalfD;
  return inWalkway || inDock;
}

export function getTerrainHeight(x: number, z: number): number {
  // 1. Main island organic mask
  const mx = x + 1.4;
  const mz = z;
  const mAngle = Math.atan2(mz, mx);
  const mLobe =
    1 +
    0.09 * Math.cos(mAngle * 3 + 0.4) +
    0.06 * Math.sin(mAngle * 2 - 0.9) +
    0.04 * Math.cos(mAngle * 5 + 1.1);
  const mDist = Math.hypot(mx / (19.0 * mLobe), mz / (21.6 * mLobe));

  // Softly drop below sea level beyond island coastline
  const mainMask = 1 - smoothstep(0.62, 1.07, mDist);
  const beachShelf = 1 - smoothstep(0.86, 1.14, mDist);
  let h = -2.2 + mainMask * 4.35 + beachShelf * 1.15;

  // Add subtle natural rolling hills on land
  const landPresence = smoothstep(0.05, 0.45, mainMask);
  h += organicNoise(x, z) * 0.42 * landPresence;

  // Sculpt elevated North-West lighthouse rocky knoll
  const nwDist = Math.hypot(x + 12.6, z + 13.2);
  h += (1 - smoothstep(2.0, 9.2, nwDist)) * 2.15;

  // Gentle dip on South Beach for wide romantic sandy shore
  const southBeachMask = smoothstep(11.0, 19.5, z) * (1 - smoothstep(0.0, 16.0, Math.abs(x)));
  h = lerp(h, lerp(0.95, 0.35, smoothstep(14.0, 20.5, z)), southBeachMask * 0.72);

  // Carve lagoon inlet channel between main island & Lantern Islet
  const channelCenterX = 15.8 + Math.sin(z * 0.17) * 0.65;
  const channelDistX = Math.abs(x - channelCenterX);
  const channelMaskZ = 1 - smoothstep(6.5, 13.5, Math.abs(z - 3.5));
  const channelCarve = (1 - smoothstep(1.3, 4.4, channelDistX)) * channelMaskZ;
  h = lerp(h, -1.25, channelCarve * 0.96);

  // 2. Lantern Islet (East island connected by arched bridge)
  const ix = x - LANTERN_ISLET.x;
  const iz = z - LANTERN_ISLET.z;
  const iAngle = Math.atan2(iz, ix);
  const iLobe = 1 + 0.08 * Math.cos(iAngle * 3 - 0.5) + 0.05 * Math.sin(iAngle * 2 + 0.9);
  const iDist = Math.hypot(ix, iz) / (LANTERN_ISLET.radius * iLobe);
  const isletMask = 1 - smoothstep(0.32, 1.03, iDist);
  const isletH = -2.2 + isletMask * 3.95 + organicNoise(x * 1.2, z * 1.2) * 0.18 * isletMask;
  if (isletH > h) {
    h = isletH;
  }

  // Smooth flat rocky shelf under South Beach Campfire Cove
  const coveDist = Math.hypot(x + 9.8, z - 14.3);
  h = lerp(h, 0.56, (1 - smoothstep(2.0, 5.2, coveDist)) * 0.85);

  // 3. Level building sites cleanly
  for (let i = 0; i < BUILDING_SITES.length; i++) {
    const site = BUILDING_SITES[i];
    const d = Math.hypot(x - site.x, z - site.z);
    if (d < site.radius + site.blendWidth) {
      const t = 1 - smoothstep(site.radius, site.radius + site.blendWidth, d);
      h = lerp(h, site.elevation, t);
    }
  }

  // 4. Gently smooth out Bridge abutments so wooden decks meet solid ground seamlessly
  const westAbutDist = Math.hypot(x - EAST_BRIDGE.startX, z - EAST_BRIDGE.z);
  h = lerp(h, EAST_BRIDGE.baseElevation, 1 - smoothstep(1.1, 2.8, westAbutDist));
  const eastAbutDist = Math.hypot(x - EAST_BRIDGE.endX, z - EAST_BRIDGE.z);
  h = lerp(h, EAST_BRIDGE.baseElevation, 1 - smoothstep(1.1, 2.8, eastAbutDist));

  // Ensure South Pier shoreline ramp smoothly meets pier deck approach
  const pierAbutDist = Math.hypot(x - SOUTH_PIER.x, z - SOUTH_PIER.startZ);
  h = lerp(h, 0.56, 1 - smoothstep(1.3, 3.3, pierAbutDist));

  // 5. Central Clock Tower elevated stone plaza plateau
  const plazaDist = Math.hypot(x - PLAZA_CENTER.x, z - PLAZA_CENTER.z);
  if (plazaDist < PLAZA_CENTER.radius + 4.4) {
    const t = 1 - smoothstep(PLAZA_CENTER.radius - 0.15, PLAZA_CENTER.radius + 4.4, plazaDist);
    h = lerp(h, PLAZA_CENTER.elevation, t);
  }

  // 6. Keep sandy beach floor below sea level along deep outer ocean floor
  const outerDist = Math.hypot(x - 3.5, z);
  const oceanDrop = smoothstep(32, 46, outerDist);
  h = lerp(h, -3.2, oceanDrop);

  // Subtle flat terrace on top of Central Plaza for clean clock tower footing
  if (plazaDist < PLAZA_CENTER.radius - 0.3) {
    h = PLAZA_CENTER.elevation;
  }

  return h;
}

export function getWalkableHeight(x: number, z: number): number {
  const terrain = getTerrainHeight(x, z);
  const bridge = getBridgeDeckHeight(x, z);
  const pier = isOnPier(x, z) ? SOUTH_PIER.deckY : null;

  let h = terrain;
  if (bridge !== null && bridge > h) h = bridge;
  if (pier !== null && pier > h) h = pier;
  return h;
}

export function getBiome(x: number, z: number, height?: number): BiomeType {
  if (getBridgeDeckHeight(x, z) !== null) return 'bridge';
  if (isOnPier(x, z)) return 'pier';

  const h = height ?? getTerrainHeight(x, z);
  const plazaDist = Math.hypot(x - PLAZA_CENTER.x, z - PLAZA_CENTER.z);
  if (plazaDist <= PLAZA_CENTER.radius - 0.25) return 'plaza';

  if (h < -0.55) return 'deep-ocean';
  if (h < 0.08) return 'shallow';

  if (getPathFactor(x, z) > 0.45 && h > 0.32) return 'path';
  if (h < 0.86) return 'sand';

  // NW cliff rocky face around lighthouse
  const nwDist = Math.hypot(x + 12.6, z + 13.2);
  if (h > 3.25 && nwDist < 7.2) return 'rock';
  if (h > 2.4 && z < -15.5) return 'rock';

  return 'grass';
}
