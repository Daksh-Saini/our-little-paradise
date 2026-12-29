import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../../config/theme';
import { BUILDINGS } from '../../config/worldLayout';
import { getTerrainHeight } from '../../systems/islandMath';
import { createRadialGlowTexture } from '../../systems/proceduralAssets';

interface WindowPaneProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
}

function LitWindow({ position, rotation = [0, 0, 0], width = 0.82, height = 0.92 }: WindowPaneProps): React.ReactElement {
  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <boxGeometry args={[width + 0.16, height + 0.16, 0.12]} />
        <meshStandardMaterial color={PALETTE.woodDark} flatShading />
      </mesh>
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[width, height, 0.08]} />
        <meshBasicMaterial color="#ffe099" fog={false} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[0.07, height + 0.04, 0.04]} />
        <meshStandardMaterial color={PALETTE.woodDark} />
      </mesh>
      <mesh position={[0, 0, 0.09]}>
        <boxGeometry args={[width + 0.04, 0.07, 0.04]} />
        <meshStandardMaterial color={PALETTE.woodDark} />
      </mesh>
      {/* Cute wooden flower box under window */}
      <mesh position={[0, -height * 0.58, 0.16]}>
        <boxGeometry args={[width + 0.12, 0.18, 0.24]} />
        <meshStandardMaterial color={PALETTE.woodMid} flatShading />
      </mesh>
      {[-0.22, 0, 0.22].map((fx, i) => (
        <mesh key={i} position={[fx, -height * 0.45, 0.18]}>
          <octahedronGeometry args={[0.1, 0]} />
          <meshStandardMaterial color={i === 1 ? PALETTE.blossomGold : PALETTE.blossomPink} flatShading />
        </mesh>
      ))}
    </group>
  );
}

export function Buildings(): React.ReactElement {
  const beamRef = useRef<THREE.Group>(null);
  const glowTex = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 228, 158, 0.95)',
        'rgba(255, 178, 72, 0.32)',
        'rgba(255, 120, 30, 0)',
        128,
      ),
    [],
  );

  const beamTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, 'rgba(255, 238, 178, 0.95)');
      grad.addColorStop(0.45, 'rgba(255, 228, 158, 0.35)');
      grad.addColorStop(1, 'rgba(255, 220, 140, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 16, 128);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => {
    return () => {
      glowTex.dispose();
      beamTex.dispose();
    };
  }, [glowTex, beamTex]);

  useFrame((_, delta) => {
    if (beamRef.current) {
      beamRef.current.rotation.y += Math.min(delta, 0.05) * 0.36;
    }
  });

  const cafeY = getTerrainHeight(BUILDINGS.cafe.x, BUILDINGS.cafe.z);
  const fishY = getTerrainHeight(BUILDINGS.fisherman.x, BUILDINGS.fisherman.z);
  const blossomY = getTerrainHeight(BUILDINGS.blossom.x, BUILDINGS.blossom.z);
  const marketY = getTerrainHeight(BUILDINGS.market.x, BUILDINGS.market.z);
  const lightY = getTerrainHeight(BUILDINGS.lighthouse.x, BUILDINGS.lighthouse.z);
  const gazeboY = getTerrainHeight(BUILDINGS.gazebo.x, BUILDINGS.gazebo.z);

  return (
    <group name="island-buildings">
      {/* === 1. Cozy Moonlit Beach Café / Bakery === */}
      <group position={[BUILDINGS.cafe.x, cafeY, BUILDINGS.cafe.z]} rotation={[0, BUILDINGS.cafe.rotY, 0]}>
        {/* Stone foundation */}
        <mesh position={[0, 0.12, 0]} receiveShadow castShadow>
          <boxGeometry args={[4.6, 0.44, 3.8]} />
          <meshStandardMaterial color={PALETTE.plazaBorder} flatShading />
        </mesh>
        {/* Cream stucco walls */}
        <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.2, 2.55, 3.4]} />
          <meshStandardMaterial color={PALETTE.wallCream} flatShading roughness={0.86} />
        </mesh>
        {/* Terracotta sloped roof */}
        <mesh position={[0, 3.42, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[3.45, 1.9, 4]} />
          <meshStandardMaterial color={PALETTE.roofTerracotta} flatShading roughness={0.78} />
        </mesh>
        {/* Chimney */}
        <mesh position={[-1.2, 3.85, -0.8]} castShadow>
          <boxGeometry args={[0.56, 1.25, 0.56]} />
          <meshStandardMaterial color={PALETTE.towerTrim} flatShading />
        </mesh>
        {/* Warm door */}
        <mesh position={[-0.75, 1.15, 1.72]}>
          <boxGeometry args={[0.98, 1.75, 0.12]} />
          <meshStandardMaterial color={PALETTE.woodMid} flatShading />
        </mesh>
        <mesh position={[-0.75, 1.38, 1.78]}>
          <boxGeometry args={[0.62, 0.85, 0.06]} />
          <meshBasicMaterial color="#ffe099" fog={false} />
        </mesh>
        {/* Striped café awning over front terrace */}
        {[-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map((sx, idx) => (
          <mesh key={idx} position={[sx, 2.28, 2.22]} rotation={[0.32, 0, 0]} castShadow>
            <boxGeometry args={[0.58, 0.12, 1.25]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#c95c50' : '#f4ead8'} flatShading />
          </mesh>
        ))}
        {/* Awning support poles */}
        {[-1.7, 1.7].map((px) => (
          <mesh key={px} position={[px, 1.18, 2.68]}>
            <cylinderGeometry args={[0.055, 0.055, 2.05, 5]} />
            <meshStandardMaterial color={PALETTE.woodDark} />
          </mesh>
        ))}
        {/* Glowing café windows */}
        <LitWindow position={[0.95, 1.48, 1.72]} width={1.08} height={0.92} />
        <LitWindow position={[2.12, 1.48, 0]} rotation={[0, Math.PI / 2, 0]} width={1.0} height={0.86} />
        <LitWindow position={[-2.12, 1.48, 0]} rotation={[0, -Math.PI / 2, 0]} width={0.9} height={0.86} />
        {/* Warm glow halo under awning */}
        <sprite position={[0.1, 2.0, 2.25]} scale={[4.4, 3.0, 1]}>
          <spriteMaterial
            map={glowTex}
            transparent
            opacity={0.34}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        {/* Outdoor tiny bistro table with glowing candle */}
        <group position={[1.1, 0.02, 2.85]}>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.06, 0.12, 0.78, 6]} />
            <meshStandardMaterial color={PALETTE.woodDark} />
          </mesh>
          <mesh position={[0, 0.8, 0]}>
            <cylinderGeometry args={[0.48, 0.48, 0.08, 10]} />
            <meshStandardMaterial color={PALETTE.wallCream} flatShading />
          </mesh>
          <mesh position={[0, 0.92, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.16, 6]} />
            <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
          </mesh>
        </group>
      </group>

      {/* === 2. Fisherman's Blue Coastal Cottage === */}
      <group position={[BUILDINGS.fisherman.x, fishY, BUILDINGS.fisherman.z]} rotation={[0, BUILDINGS.fisherman.rotY, 0]}>
        <mesh position={[0, 0.14, 0]} receiveShadow castShadow>
          <boxGeometry args={[4.1, 0.46, 3.5]} />
          <meshStandardMaterial color={PALETTE.rockDark} flatShading />
        </mesh>
        <mesh position={[0, 1.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.7, 2.25, 3.0]} />
          <meshStandardMaterial color={PALETTE.wallBlue} flatShading roughness={0.86} />
        </mesh>
        <mesh position={[0, 3.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[3.15, 1.75, 4]} />
          <meshStandardMaterial color={PALETTE.roofTeal} flatShading roughness={0.78} />
        </mesh>
        {/* Front wooden porch overhang */}
        <mesh position={[0, 2.08, 1.92]} rotation={[0.28, 0, 0]} castShadow>
          <boxGeometry args={[3.2, 0.14, 0.95]} />
          <meshStandardMaterial color={PALETTE.roofTeal} flatShading />
        </mesh>
        <mesh position={[-0.6, 1.1, 1.52]}>
          <boxGeometry args={[0.88, 1.62, 0.12]} />
          <meshStandardMaterial color={PALETTE.woodDark} flatShading />
        </mesh>
        <LitWindow position={[0.85, 1.38, 1.52]} width={0.82} height={0.82} />
        <LitWindow position={[1.88, 1.38, 0]} rotation={[0, Math.PI / 2, 0]} width={0.78} height={0.8} />
        {/* Red-and-white life preserver ring on front wall */}
        <mesh position={[-1.25, 1.55, 1.56]}>
          <torusGeometry args={[0.26, 0.08, 6, 12]} />
          <meshStandardMaterial color={PALETTE.lighthouseRed} flatShading />
        </mesh>
        <sprite position={[0.2, 1.75, 2.05]} scale={[3.4, 2.6, 1]}>
          <spriteMaterial map={glowTex} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>

      {/* === 3. Blossom Peach Cottage === */}
      <group position={[BUILDINGS.blossom.x, blossomY, BUILDINGS.blossom.z]} rotation={[0, BUILDINGS.blossom.rotY, 0]}>
        <mesh position={[0, 0.14, 0]} receiveShadow castShadow>
          <boxGeometry args={[4.1, 0.44, 3.4]} />
          <meshStandardMaterial color={PALETTE.plazaStone} flatShading />
        </mesh>
        <mesh position={[0, 1.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.7, 2.35, 3.0]} />
          <meshStandardMaterial color={PALETTE.wallPeach} flatShading roughness={0.86} />
        </mesh>
        <mesh position={[0, 3.22, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[3.1, 1.85, 4]} />
          <meshStandardMaterial color={PALETTE.roofPlum} flatShading roughness={0.78} />
        </mesh>
        <mesh position={[1.05, 3.65, -0.65]} castShadow>
          <boxGeometry args={[0.5, 1.15, 0.5]} />
          <meshStandardMaterial color={PALETTE.towerStone} flatShading />
        </mesh>
        <mesh position={[0, 1.1, 1.52]}>
          <boxGeometry args={[0.9, 1.65, 0.12]} />
          <meshStandardMaterial color={PALETTE.woodMid} flatShading />
        </mesh>
        <mesh position={[0, 1.35, 1.58]}>
          <boxGeometry args={[0.55, 0.65, 0.06]} />
          <meshBasicMaterial color="#ffdf9b" fog={false} />
        </mesh>
        <LitWindow position={[-1.08, 1.4, 1.52]} width={0.72} height={0.8} />
        <LitWindow position={[1.08, 1.4, 1.52]} width={0.72} height={0.8} />
        {/* Blooming pink vine cluster */}
        {[
          [-1.55, 2.15, 1.65],
          [-1.25, 2.35, 1.72],
          [1.45, 2.1, 1.65],
          [1.25, 2.4, 1.72],
        ].map(([bx, by, bz], idx) => (
          <mesh key={idx} position={[bx, by, bz]}>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color={PALETTE.blossomPink} flatShading />
          </mesh>
        ))}
        <sprite position={[0, 1.8, 2.0]} scale={[3.6, 2.8, 1]}>
          <spriteMaterial map={glowTex} transparent opacity={0.32} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      </group>

      {/* === 4. Island Postcard & Souvenir Market Stall === */}
      <group position={[BUILDINGS.market.x, marketY, BUILDINGS.market.z]} rotation={[0, BUILDINGS.market.rotY, 0]}>
        <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 1.04, 1.35]} />
          <meshStandardMaterial color={PALETTE.woodLight} flatShading roughness={0.88} />
        </mesh>
        {/* Countertop */}
        <mesh position={[0, 1.06, 0.05]} castShadow>
          <boxGeometry args={[3.05, 0.12, 1.6]} />
          <meshStandardMaterial color={PALETTE.woodMid} flatShading />
        </mesh>
        {/* Four canopy posts */}
        {[
          [-1.32, -0.58],
          [1.32, -0.58],
          [-1.32, 0.58],
          [1.32, 0.58],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, 1.62, pz]}>
            <boxGeometry args={[0.12, 2.25, 0.12]} />
            <meshStandardMaterial color={PALETTE.woodDark} flatShading />
          </mesh>
        ))}
        {/* Striped fabric canopy */}
        {[-1.12, -0.67, -0.22, 0.22, 0.67, 1.12].map((cx, idx) => (
          <mesh key={idx} position={[cx, 2.75, 0.05]} rotation={[0.18, 0, 0]} castShadow>
            <boxGeometry args={[0.44, 0.1, 1.9]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#e59a58' : '#fff2dc'} flatShading />
          </mesh>
        ))}
        {/* Warm hanging bulbs under canopy */}
        {[-0.85, 0, 0.85].map((lx, idx) => (
          <group key={idx} position={[lx, 2.42, 0.62]}>
            <mesh>
              <sphereGeometry args={[0.1, 6, 6]} />
              <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
            </mesh>
            <sprite scale={[1.25, 1.25, 1]}>
              <spriteMaterial map={glowTex} transparent opacity={0.48} depthWrite={false} blending={THREE.AdditiveBlending} />
            </sprite>
          </group>
        ))}
        {/* Cute bottles/trinkets on counter */}
        <mesh position={[-0.75, 1.26, 0.2]}>
          <boxGeometry args={[0.38, 0.28, 0.3]} />
          <meshStandardMaterial color={PALETTE.blossomCoral} flatShading />
        </mesh>
        <mesh position={[0.42, 1.28, 0.18]}>
          <cylinderGeometry args={[0.1, 0.12, 0.32, 6]} />
          <meshStandardMaterial color={PALETTE.blossomGold} flatShading />
        </mesh>
      </group>

      {/* === 5. Starlight Hexagonal Gazebo on Lantern Islet === */}
      <group position={[BUILDINGS.gazebo.x, gazeboY, BUILDINGS.gazebo.z]} rotation={[0, BUILDINGS.gazebo.rotY, 0]}>
        {/* Raised timber hexagonal deck */}
        <mesh position={[0, 0.22, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[2.85, 3.05, 0.44, 6]} />
          <meshStandardMaterial color={PALETTE.woodMid} flatShading roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.45, 0]} receiveShadow>
          <cylinderGeometry args={[2.68, 2.75, 0.08, 6]} />
          <meshStandardMaterial color={PALETTE.woodLight} flatShading roughness={0.85} />
        </mesh>
        {/* 6 slender timber columns */}
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          return (
            <group key={i} position={[Math.cos(a) * 2.42, 0.45, Math.sin(a) * 2.42]}>
              <mesh position={[0, 1.65, 0]} castShadow>
                <cylinderGeometry args={[0.13, 0.16, 3.3, 6]} />
                <meshStandardMaterial color={PALETTE.wallCream} flatShading />
              </mesh>
            </group>
          );
        })}
        {/* Partial railing panels leaving the bridge side invitingly open */}
        {[1, 2, 3, 4].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(a) * 2.1, 1.05, Math.sin(a) * 2.1]}
              rotation={[0, -a + Math.PI / 2, 0]}
            >
              <boxGeometry args={[2.25, 0.14, 0.12]} />
              <meshStandardMaterial color={PALETTE.wallCream} flatShading />
            </mesh>
          );
        })}
        {/* Sweeping hexagonal slate dome roof */}
        <mesh position={[0, 4.65, 0]} castShadow>
          <coneGeometry args={[3.45, 2.25, 6]} />
          <meshStandardMaterial color={PALETTE.towerRoof} flatShading roughness={0.75} />
        </mesh>
        {/* Gold eaves ring & finial */}
        <mesh position={[0, 3.62, 0]}>
          <cylinderGeometry args={[2.9, 2.95, 0.18, 6]} />
          <meshStandardMaterial color={PALETTE.towerGold} flatShading metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 5.95, 0]}>
          <octahedronGeometry args={[0.28, 0]} />
          <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
        </mesh>
        {/* Hanging romantic chandelier lantern inside the gazebo */}
        <mesh position={[0, 3.1, 0]}>
          <octahedronGeometry args={[0.38, 0]} />
          <meshBasicMaterial color="#ffe5a0" fog={false} />
        </mesh>
        <sprite position={[0, 3.1, 0]} scale={[4.8, 4.8, 1]}>
          <spriteMaterial map={glowTex} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        <pointLight position={[0, 2.6, 0]} color="#ffc870" intensity={18} distance={15} decay={1.6} />
      </group>

      {/* === 6. North-West Rocky Cliff Lighthouse === */}
      <group position={[BUILDINGS.lighthouse.x, lightY, BUILDINGS.lighthouse.z]} rotation={[0, BUILDINGS.lighthouse.rotY, 0]}>
        {/* Heavy stone plinth */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.05, 2.35, 1.1, 8]} />
          <meshStandardMaterial color={PALETTE.rockDark} flatShading roughness={0.92} />
        </mesh>
        {/* Alternating cream & crimson tapered tower bands */}
        <mesh position={[0, 2.0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.68, 1.92, 2.05, 10]} />
          <meshStandardMaterial color={PALETTE.lighthouseWhite} flatShading roughness={0.82} />
        </mesh>
        <mesh position={[0, 4.0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.42, 1.68, 2.0, 10]} />
          <meshStandardMaterial color={PALETTE.lighthouseRed} flatShading roughness={0.82} />
        </mesh>
        <mesh position={[0, 6.0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.18, 1.42, 2.0, 10]} />
          <meshStandardMaterial color={PALETTE.lighthouseWhite} flatShading roughness={0.82} />
        </mesh>
        {/* Observation gallery deck */}
        <mesh position={[0, 7.12, 0]} castShadow>
          <cylinderGeometry args={[1.65, 1.45, 0.34, 10]} />
          <meshStandardMaterial color={PALETTE.rockDark} flatShading />
        </mesh>
        {/* Glowing glass lantern room */}
        <mesh position={[0, 8.05, 0]}>
          <cylinderGeometry args={[1.02, 1.02, 1.55, 8]} />
          <meshBasicMaterial color="#fff0b8" fog={false} />
        </mesh>
        {/* Conical red cap */}
        <mesh position={[0, 9.55, 0]} castShadow>
          <coneGeometry args={[1.38, 1.65, 8]} />
          <meshStandardMaterial color={PALETTE.lighthouseRed} flatShading />
        </mesh>
        {/* Lighthouse lantern glow halo */}
        <sprite position={[0, 8.1, 0]} scale={[7.5, 7.5, 1]}>
          <spriteMaterial map={glowTex} transparent opacity={0.62} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
        {/* Sweeping soft volumetric beacon cone with gradient fade */}
        <group ref={beamRef} position={[0, 8.1, 0]}>
          <mesh position={[11, -0.7, 0]} rotation={[0, 0, Math.PI / 2 - 0.08]}>
            <coneGeometry args={[3.4, 22, 14, 1, true]} />
            <meshBasicMaterial
              map={beamTex}
              color="#ffe9aa"
              transparent
              opacity={0.14}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          <mesh position={[-11, -0.7, 0]} rotation={[0, 0, -Math.PI / 2 + 0.08]}>
            <coneGeometry args={[3.4, 22, 14, 1, true]} />
            <meshBasicMaterial
              map={beamTex}
              color="#ffe9aa"
              transparent
              opacity={0.1}
              side={THREE.DoubleSide}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
