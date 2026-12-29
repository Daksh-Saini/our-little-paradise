import { PHYSICS } from '../config/theme';
import { WORLD_COLLIDERS } from '../config/worldLayout';
import type { Collider, Vec2 } from '../types/world';
import {
  clamp,
  EAST_BRIDGE,
  getBridgeDeckHeight,
  getTerrainHeight,
  isOnPier,
  SOUTH_PIER,
} from './islandMath';

function resolveCircleVsCircle(
  px: number,
  pz: number,
  pRadius: number,
  cx: number,
  cz: number,
  cRadius: number,
  out: Vec2,
): boolean {
  const dx = px - cx;
  const dz = pz - cz;
  const minDist = pRadius + cRadius;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) return false;

  const dist = Math.sqrt(distSq);
  if (dist < 1e-5) {
    out.x = cx + minDist;
    out.z = cz;
  } else {
    const push = minDist - dist;
    out.x = px + (dx / dist) * push;
    out.z = pz + (dz / dist) * push;
  }
  return true;
}

function resolveCircleVsBox(
  px: number,
  pz: number,
  pRadius: number,
  bx: number,
  bz: number,
  halfW: number,
  halfD: number,
  rotY: number,
  out: Vec2,
): boolean {
  const cos = Math.cos(-rotY);
  const sin = Math.sin(-rotY);
  const dx = px - bx;
  const dz = pz - bz;

  // Transform player into box local coordinates
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;

  const cx = clamp(lx, -halfW, halfW);
  const cz = clamp(lz, -halfD, halfD);

  let diffX = lx - cx;
  let diffZ = lz - cz;
  const distSq = diffX * diffX + diffZ * diffZ;

  if (distSq >= pRadius * pRadius) return false;

  let pushLx = lx;
  let pushLz = lz;

  if (distSq < 1e-8) {
    // Center is inside box: push out along nearest edge
    const penX = halfW - Math.abs(lx);
    const penZ = halfD - Math.abs(lz);
    if (penX < penZ) {
      pushLx = (lx >= 0 ? halfW : -halfW) + (lx >= 0 ? pRadius : -pRadius);
    } else {
      pushLz = (lz >= 0 ? halfD : -halfD) + (lz >= 0 ? pRadius : -pRadius);
    }
  } else {
    const dist = Math.sqrt(distSq);
    const push = pRadius - dist;
    pushLx = lx + (diffX / dist) * push;
    pushLz = lz + (diffZ / dist) * push;
  }

  // Transform back to world coordinates
  const invCos = Math.cos(rotY);
  const invSin = Math.sin(rotY);
  out.x = bx + pushLx * invCos - pushLz * invSin;
  out.z = bz + pushLx * invSin + pushLz * invCos;
  return true;
}

const tempOut: Vec2 = { x: 0, z: 0 };

function isWalkablePoint(x: number, z: number): boolean {
  if (getBridgeDeckHeight(x, z) !== null) return true;
  if (isOnPier(x, z)) return true;
  return getTerrainHeight(x, z) >= PHYSICS.waterWalkLimit;
}

export function resolvePlayerPosition(prevX: number, prevZ: number, nextX: number, nextZ: number): Vec2 {
  const r = PHYSICS.playerRadius;
  let x = nextX;
  let z = nextZ;

  // Keep player safely inside wooden railings when crossing the East Arched Bridge
  const onBridgePrev =
    prevX >= EAST_BRIDGE.startX + 0.1 &&
    prevX <= EAST_BRIDGE.endX - 0.1 &&
    Math.abs(prevZ - EAST_BRIDGE.z) <= EAST_BRIDGE.width * 0.5 + 0.25;
  if (onBridgePrev && x >= EAST_BRIDGE.startX + 0.1 && x <= EAST_BRIDGE.endX - 0.1) {
    const railLimit = EAST_BRIDGE.width * 0.5 - r * 0.72;
    z = clamp(z, EAST_BRIDGE.z - railLimit, EAST_BRIDGE.z + railLimit);
  }

  // Keep player safely on the South Pier & T-dock above ocean water
  const onPierPrev = isOnPier(prevX, prevZ);
  if (onPierPrev && z > SOUTH_PIER.startZ + 0.25) {
    const inDockZone = z >= SOUTH_PIER.dockCenterZ - SOUTH_PIER.dockHalfD - 0.1;
    if (inDockZone) {
      x = clamp(x, -SOUTH_PIER.dockHalfW + r, SOUTH_PIER.dockHalfW - r);
      z = clamp(z, SOUTH_PIER.dockCenterZ - SOUTH_PIER.dockHalfD + r * 0.2, SOUTH_PIER.dockCenterZ + SOUTH_PIER.dockHalfD - r);
    } else {
      x = clamp(x, -SOUTH_PIER.width * 0.5 + r * 0.7, SOUTH_PIER.width * 0.5 - r * 0.7);
      z = clamp(z, SOUTH_PIER.startZ - 0.5, SOUTH_PIER.dockCenterZ + SOUTH_PIER.dockHalfD - r);
    }
  }

  // Two relaxation passes against static world colliders for crisp corner sliding
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < WORLD_COLLIDERS.length; i++) {
      const col: Collider = WORLD_COLLIDERS[i];
      const hit =
        col.kind === 'circle'
          ? resolveCircleVsCircle(x, z, r, col.x, col.z, col.radius, tempOut)
          : resolveCircleVsBox(x, z, r, col.x, col.z, col.halfW, col.halfD, col.rotY ?? 0, tempOut);
      if (hit) {
        x = tempOut.x;
        z = tempOut.z;
      }
    }
  }

  // Enforce shoreline / deep-water boundary with smooth axis sliding
  if (!isWalkablePoint(x, z)) {
    if (isWalkablePoint(x, prevZ)) {
      z = prevZ;
    } else if (isWalkablePoint(prevX, z)) {
      x = prevX;
    } else {
      x = prevX;
      z = prevZ;
    }
  }

  return { x, z };
}
