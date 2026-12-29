import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { PALETTE } from '../config/theme';
import { createRng } from '../systems/proceduralAssets';
import { getPathFactor, getTerrainHeight, PLAZA_CENTER } from '../systems/islandMath';

const TERRAIN_SPAN = 76;
const TERRAIN_SEGMENTS = 92;

function createPlazaStoneTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const c = size * 0.5;
  ctx.fillStyle = '#6c6673';
  ctx.fillRect(0, 0, size, size);

  // Concentric cobblestone rings for warm European-tropical charm
  const rng = createRng(303);
  const rings = [
    { r: 245, step: 22, count: 48, col: '#7d757f' },
    { r: 215, step: 24, count: 42, col: '#9a8e8a' },
    { r: 185, step: 24, count: 36, col: '#8d8487' },
    { r: 155, step: 24, count: 30, col: '#a4958c' },
    { r: 125, step: 22, count: 24, col: '#92878a' },
    { r: 95, step: 22, count: 18, col: '#ab9c8e' },
  ];

  for (const ring of rings) {
    for (let i = 0; i < ring.count; i++) {
      const a0 = (i / ring.count) * Math.PI * 2 + 0.015;
      const a1 = ((i + 1) / ring.count) * Math.PI * 2 - 0.015;
      ctx.beginPath();
      ctx.arc(c, c, ring.r, a0, a1);
      ctx.arc(c, c, ring.r - ring.step, a1, a0, true);
      ctx.closePath();

      const shade = 0.9 + rng() * 0.2;
      const col = new THREE.Color(ring.col).multiplyScalar(shade);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fill();
    }
  }

  // Compass star medallion at center around clock tower
  ctx.strokeStyle = '#c4a778';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 198, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function Terrain(): React.ReactElement {
  const { terrainGeometry } = useMemo(() => {
    const plane = new THREE.PlaneGeometry(TERRAIN_SPAN, TERRAIN_SPAN, TERRAIN_SEGMENTS, TERRAIN_SEGMENTS);
    plane.rotateX(-Math.PI / 2);

    // Displace vertices with exact analytical island height function
    const pos = plane.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let y = getTerrainHeight(x, z);
      // Slightly steepen underwater shoreline shelf so low-poly beach triangles never z-fight the ocean
      if (y < 0.02) {
        y -= 0.18 * Math.min(1, (0.02 - y) / 0.4 + 0.25);
      }
      pos.setY(i, y);
    }
    pos.needsUpdate = true;

    // Convert to non-indexed so every triangle gets crisp flat shading & individual biome tint
    const rawNonIndexed = plane.toNonIndexed();
    plane.dispose();

    const pAttr = rawNonIndexed.attributes.position as THREE.BufferAttribute;
    const keptPositions: number[] = [];
    const keptColors: number[] = [];

    const cSandWet = new THREE.Color(PALETTE.sandWet);
    const cSandDry = new THREE.Color(PALETTE.sandDry);
    const cSandLight = new THREE.Color(PALETTE.sandLight);
    const cGrassDark = new THREE.Color(PALETTE.grassDark);
    const cGrassMid = new THREE.Color(PALETTE.grassMid);
    const cGrassLight = new THREE.Color(PALETTE.grassLight);
    const cRockDark = new THREE.Color(PALETTE.rockDark);
    const cRockLight = new THREE.Color(PALETTE.rockLight);
    const cPath = new THREE.Color(PALETTE.pathStone);
    const cPlaza = new THREE.Color(PALETTE.plazaStone);
    const tempColor = new THREE.Color();

    const rng = createRng(8841);

    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const faceNormal = new THREE.Vector3();

    for (let i = 0; i < pAttr.count; i += 3) {
      vA.fromBufferAttribute(pAttr, i);
      vB.fromBufferAttribute(pAttr, i + 1);
      vC.fromBufferAttribute(pAttr, i + 2);

      // Cull deep submerged ocean triangles well outside the beach for speed
      if (vA.y < -1.6 && vB.y < -1.6 && vC.y < -1.6) {
        continue;
      }

      const cx = (vA.x + vB.x + vC.x) / 3;
      const cy = (vA.y + vB.y + vC.y) / 3;
      const cz = (vA.z + vB.z + vC.z) / 3;

      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      faceNormal.crossVectors(e1, e2).normalize();
      const slope = 1 - Math.abs(faceNormal.y); // 0 = flat, 1 = vertical

      const jitter = (rng() - 0.5) * 0.065;
      const plazaDist = Math.hypot(cx - PLAZA_CENTER.x, cz - PLAZA_CENTER.z);
      const pathF = getPathFactor(cx, cz);

      if (cy < -0.1) {
        tempColor.copy(cSandWet).lerp(new THREE.Color('#275b6e'), Math.min(1, (-cy - 0.1) * 0.7));
      } else if (cy < 0.25) {
        tempColor.copy(cSandWet).lerp(cSandDry, (cy + 0.1) / 0.35);
      } else if (cy < 0.85) {
        tempColor.copy(cSandDry).lerp(cSandLight, rng() * 0.4);
      } else if ((slope > 0.24 && cy > 0.92) || (cy > 3.2 && Math.hypot(cx + 12.6, cz + 13.2) < 7.2)) {
        tempColor.copy(cRockDark).lerp(cRockLight, Math.min(1, slope * 1.4 + rng() * 0.35));
      } else {
        // Lush layered tropical grass
        const hMix = Math.min(1, Math.max(0, (cy - 0.85) / 2.2));
        tempColor.copy(cGrassDark).lerp(cGrassMid, 0.35 + hMix * 0.45).lerp(cGrassLight, rng() * 0.35);
      }

      if (plazaDist < PLAZA_CENTER.radius + 0.15) {
        tempColor.copy(cPlaza);
      } else if (pathF > 0.12 && cy > 0.32) {
        tempColor.lerp(cPath, Math.min(1, pathF * 1.15));
      }

      // Subtle per-facet low-poly tonal variation
      tempColor.multiplyScalar(1 + jitter);

      keptPositions.push(vA.x, vA.y, vA.z, vB.x, vB.y, vB.z, vC.x, vC.y, vC.z);
      keptColors.push(
        tempColor.r, tempColor.g, tempColor.b,
        tempColor.r, tempColor.g, tempColor.b,
        tempColor.r, tempColor.g, tempColor.b,
      );
    }

    rawNonIndexed.dispose();

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(keptPositions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(keptColors, 3));
    geo.computeVertexNormals();
    return { terrainGeometry: geo };
  }, []);

  const plazaTexture = useMemo(() => createPlazaStoneTexture(), []);

  useEffect(() => {
    return () => {
      terrainGeometry.dispose();
      plazaTexture.dispose();
    };
  }, [terrainGeometry, plazaTexture]);

  return (
    <group name="island-terrain">
      {/* Main flat-shaded low-poly sculpted island + Lantern Islet */}
      <mesh geometry={terrainGeometry} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.92} metalness={0.02} />
      </mesh>

      {/* Ornate raised cobblestone Central Plaza disc matching exact walk plateau y = 3.15 */}
      <group position={[PLAZA_CENTER.x, PLAZA_CENTER.elevation - 0.015, PLAZA_CENTER.z]}>
        {/* Outer stone curb cylinder */}
        <mesh position={[0, -0.35, 0]} receiveShadow>
          <cylinderGeometry args={[PLAZA_CENTER.radius + 0.18, PLAZA_CENTER.radius + 0.52, 0.72, 24]} />
          <meshStandardMaterial color={PALETTE.plazaBorder} flatShading roughness={0.9} />
        </mesh>
        {/* Top mosaic cobblestone floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <circleGeometry args={[PLAZA_CENTER.radius - 0.05, 32]} />
          <meshStandardMaterial map={plazaTexture} roughness={0.86} metalness={0.05} />
        </mesh>
      </group>

      {/* Scenic stone stepping slabs along the four cardinal approaches to the Central Plaza */}
      {[
        { pos: [0, 2.5, 9.2] as const, rot: [0.32, 0, 0] as const, size: [2.7, 0.35, 2.8] as const },
        { pos: [9.0, 2.55, 2.6] as const, rot: [0, -0.32, -0.32] as const, size: [2.6, 0.35, 2.2] as const },
        { pos: [-8.8, 2.55, 2.5] as const, rot: [0, -0.3, 0.3] as const, size: [2.6, 0.35, 2.2] as const },
        { pos: [0, 2.55, -9.1] as const, rot: [-0.28, 0, 0] as const, size: [2.4, 0.35, 2.6] as const },
      ].map((slab, idx) => (
        <mesh key={idx} position={[slab.pos[0], slab.pos[1], slab.pos[2]]} rotation={[slab.rot[0], slab.rot[1], slab.rot[2]]} receiveShadow>
          <boxGeometry args={[slab.size[0], slab.size[1], slab.size[2]]} />
          <meshStandardMaterial color={PALETTE.pathStone} flatShading roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}
