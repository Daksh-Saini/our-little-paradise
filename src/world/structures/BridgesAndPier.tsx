import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../../config/theme';
import { ROWBOAT_POS } from '../../config/worldLayout';
import { EAST_BRIDGE, SOUTH_PIER } from '../../systems/islandMath';
import { createRadialGlowTexture } from '../../systems/proceduralAssets';

export function BridgesAndPier(): React.ReactElement {
  const boatRef = useRef<THREE.Group>(null);
  const glowTex = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 224, 148, 0.95)',
        'rgba(255, 174, 68, 0.34)',
        'rgba(255, 120, 30, 0)',
        128,
      ),
    [],
  );

  // Build arched wooden planks matching exact walk curve getBridgeDeckHeight(x, z)
  const bridgePlanks = useMemo(() => {
    const count = 24;
    const span = EAST_BRIDGE.endX - EAST_BRIDGE.startX;
    const list: Array<{ x: number; y: number; slopeAngle: number }> = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = EAST_BRIDGE.startX + t * span;
      const y = EAST_BRIDGE.baseElevation + Math.sin(t * Math.PI) * EAST_BRIDGE.archHeight;
      const dyDx = (Math.PI * EAST_BRIDGE.archHeight * Math.cos(t * Math.PI)) / span;
      list.push({ x, y, slopeAngle: Math.atan(dyDx) });
    }
    return list;
  }, []);

  // Build continuous curved wooden handrails on both sides of the East Arched Bridge
  const railGeometries = useMemo(() => {
    const makeRail = (zOffset: number, yOffset: number) => {
      const pts: THREE.Vector3[] = [];
      const span = EAST_BRIDGE.endX - EAST_BRIDGE.startX;
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const x = EAST_BRIDGE.startX + t * span;
        const y = EAST_BRIDGE.baseElevation + Math.sin(t * Math.PI) * EAST_BRIDGE.archHeight + yOffset;
        pts.push(new THREE.Vector3(x, y, EAST_BRIDGE.z + zOffset));
      }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.075, 5, false);
    };
    const hw = EAST_BRIDGE.width * 0.5 - 0.06;
    return [
      makeRail(-hw, 0.92),
      makeRail(hw, 0.92),
      makeRail(-hw, 0.48),
      makeRail(hw, 0.48),
      makeRail(-hw, -0.06),
      makeRail(hw, -0.06),
    ];
  }, []);

  // Build wooden bridge support posts & pilings
  const bridgePosts = useMemo(() => {
    const count = 8;
    const span = EAST_BRIDGE.endX - EAST_BRIDGE.startX;
    const hw = EAST_BRIDGE.width * 0.5 - 0.06;
    const posts: Array<{ x: number; y: number; z: number; isCenter: boolean; hasPiling: boolean }> = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = EAST_BRIDGE.startX + t * span;
      const y = EAST_BRIDGE.baseElevation + Math.sin(t * Math.PI) * EAST_BRIDGE.archHeight;
      const isCenter = i === 0 || i === 4 || i === 8;
      const hasPiling = i === 2 || i === 4 || i === 6;
      posts.push({ x, y, z: EAST_BRIDGE.z - hw, isCenter, hasPiling });
      posts.push({ x, y, z: EAST_BRIDGE.z + hw, isCenter, hasPiling });
    }
    return posts;
  }, []);

  // South wooden pier cross planks
  const pierPlanks = useMemo(() => {
    const list: number[] = [];
    for (let z = SOUTH_PIER.startZ; z <= SOUTH_PIER.endZ; z += 0.46) {
      list.push(z);
    }
    return list;
  }, []);

  useEffect(() => {
    return () => {
      glowTex.dispose();
      railGeometries.forEach((g) => g.dispose());
    };
  }, [glowTex, railGeometries]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (boatRef.current) {
      boatRef.current.position.y = 0.08 + Math.sin(t * 1.15) * 0.085;
      boatRef.current.rotation.z = Math.sin(t * 0.9) * 0.045;
      boatRef.current.rotation.x = Math.cos(t * 0.72) * 0.025;
    }
  });

  return (
    <group name="bridges-and-pier">
      {/* === 1. East Arched Wooden Bridge (Main Island <-> Lantern Islet) === */}
      <group name="east-arched-bridge">
        {bridgePlanks.map((p, idx) => (
          <mesh
            key={idx}
            position={[p.x, p.y - 0.07, EAST_BRIDGE.z]}
            rotation={[0, 0, p.slopeAngle]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.34, 0.14, EAST_BRIDGE.width]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? PALETTE.plankDeck : PALETTE.woodLight}
              flatShading
              roughness={0.88}
            />
          </mesh>
        ))}

        {/* Curved side rails & under-deck arch beams */}
        {railGeometries.map((geo, idx) => (
          <mesh key={idx} geometry={geo} castShadow>
            <meshStandardMaterial color={idx >= 4 ? PALETTE.woodDark : PALETTE.woodMid} flatShading roughness={0.86} />
          </mesh>
        ))}

        {/* Vertical railing posts, glowing arch lanterns, and lagoon pilings */}
        {bridgePosts.map((post, idx) => (
          <group key={idx}>
            <mesh position={[post.x, post.y + (post.isCenter ? 0.62 : 0.48), post.z]} castShadow>
              <boxGeometry args={[0.16, post.isCenter ? 1.32 : 1.02, 0.16]} />
              <meshStandardMaterial color={PALETTE.woodDark} flatShading />
            </mesh>
            {post.hasPiling && (
              <mesh position={[post.x, post.y - 1.55, post.z]} castShadow>
                <cylinderGeometry args={[0.13, 0.15, 3.1, 6]} />
                <meshStandardMaterial color={PALETTE.woodDark} flatShading roughness={0.92} />
              </mesh>
            )}
            {post.isCenter && (
              <group position={[post.x, post.y + 1.42, post.z]}>
                <mesh>
                  <boxGeometry args={[0.24, 0.28, 0.24]} />
                  <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
                </mesh>
                <sprite scale={[1.85, 1.85, 1]}>
                  <spriteMaterial
                    map={glowTex}
                    transparent
                    opacity={0.48}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                  />
                </sprite>
              </group>
            )}
          </group>
        ))}
      </group>

      {/* === 2. South Wooden Pier & T-Dock === */}
      <group name="south-wooden-pier">
        {/* Shoreline wooden entry ramp meeting sandy South Beach */}
        <mesh position={[SOUTH_PIER.x, 0.66, SOUTH_PIER.startZ - 0.55]} rotation={[0.26, 0, 0]} receiveShadow>
          <boxGeometry args={[SOUTH_PIER.width + 0.1, 0.16, 1.4]} />
          <meshStandardMaterial color={PALETTE.woodLight} flatShading roughness={0.88} />
        </mesh>

        {/* Main walkway planks */}
        {pierPlanks.map((z, idx) => (
          <mesh key={idx} position={[SOUTH_PIER.x, SOUTH_PIER.deckY - 0.08, z]} receiveShadow castShadow>
            <boxGeometry args={[SOUTH_PIER.width, 0.16, 0.39]} />
            <meshStandardMaterial
              color={idx % 3 === 0 ? PALETTE.woodMid : idx % 2 === 0 ? PALETTE.plankDeck : PALETTE.woodLight}
              flatShading
              roughness={0.88}
            />
          </mesh>
        ))}

        {/* Twin stringer beams running beneath pier */}
        {[-1.15, 1.15].map((bx) => (
          <mesh key={bx} position={[bx, SOUTH_PIER.deckY - 0.22, (SOUTH_PIER.startZ + SOUTH_PIER.endZ) * 0.5]}>
            <boxGeometry args={[0.24, 0.24, SOUTH_PIER.endZ - SOUTH_PIER.startZ + 0.4]} />
            <meshStandardMaterial color={PALETTE.woodDark} flatShading />
          </mesh>
        ))}

        {/* Wide cross-T dock platform */}
        <mesh position={[SOUTH_PIER.x, SOUTH_PIER.deckY - 0.09, SOUTH_PIER.dockCenterZ]} receiveShadow castShadow>
          <boxGeometry args={[SOUTH_PIER.dockHalfW * 2, 0.2, SOUTH_PIER.dockHalfD * 2]} />
          <meshStandardMaterial color={PALETTE.plankDeck} flatShading roughness={0.88} />
        </mesh>
        {/* Dock plank grooves for crisp detail */}
        {[-1.2, -0.6, 0, 0.6, 1.2].map((dz, idx) => (
          <mesh key={idx} position={[0, SOUTH_PIER.deckY - 0.01, SOUTH_PIER.dockCenterZ + dz]} receiveShadow>
            <boxGeometry args={[SOUTH_PIER.dockHalfW * 1.98, 0.03, 0.48]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? PALETTE.woodLight : PALETTE.plankDeck}
              flatShading
              roughness={0.9}
            />
          </mesh>
        ))}

        {/* Pier support pilings anchored deep into seabed */}
        {[20.6, 24.4, 28.2, 31.2, 33.4].flatMap((z) =>
          (z >= 31.0 ? [-3.55, -1.35, 1.35, 3.55] : [-1.3, 1.3]).map((x) => (
            <mesh key={`pile-${x}-${z}`} position={[x, -0.55, z]} castShadow>
              <cylinderGeometry args={[0.17, 0.2, 3.2, 7]} />
              <meshStandardMaterial color={PALETTE.woodDark} flatShading roughness={0.95} />
            </mesh>
          )),
        )}

        {/* Pier side decorative rope rails */}
        {[-1.36, 1.36].map((rx) => (
          <mesh key={`rope-${rx}`} position={[rx, SOUTH_PIER.deckY + 0.56, 25.4]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 10.6, 5]} />
            <meshStandardMaterial color={PALETTE.rope} roughness={0.92} />
          </mesh>
        ))}

        {/* Harbor props on the T-dock: wooden cargo crates & coiled rope */}
        <group position={[2.8, SOUTH_PIER.deckY, 31.4]}>
          <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.68, 0.68, 0.68]} />
            <meshStandardMaterial color={PALETTE.woodLight} flatShading roughness={0.88} />
          </mesh>
          <mesh position={[-0.6, 0.24, 0.25]} rotation={[0, 0.32, 0]} castShadow>
            <boxGeometry args={[0.48, 0.48, 0.48]} />
            <meshStandardMaterial color={PALETTE.woodMid} flatShading />
          </mesh>
          <mesh position={[0.05, 0.72, -0.05]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.22, 0.06, 6, 12]} />
            <meshStandardMaterial color={PALETTE.rope} flatShading />
          </mesh>
        </group>

        {/* === 3. Bobbing Moored Wooden Rowboat === */}
        <group ref={boatRef} position={[ROWBOAT_POS.x, 0.08, ROWBOAT_POS.z]} rotation={[0, ROWBOAT_POS.rotY, 0]}>
          {/* Boat hull */}
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[1.45, 0.48, 3.05]} />
            <meshStandardMaterial color={PALETTE.woodMid} flatShading roughness={0.85} />
          </mesh>
          {/* Tapered bow */}
          <mesh position={[0, 0.22, -1.78]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <boxGeometry args={[1.02, 0.48, 1.02]} />
            <meshStandardMaterial color={PALETTE.woodMid} flatShading />
          </mesh>
          {/* Inner deck recess */}
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[1.18, 0.12, 2.68]} />
            <meshStandardMaterial color={PALETTE.woodDark} flatShading />
          </mesh>
          {/* Cream painted trim strip */}
          <mesh position={[0, 0.48, 0]}>
            <boxGeometry args={[1.5, 0.08, 3.1]} />
            <meshStandardMaterial color={PALETTE.wallCream} flatShading />
          </mesh>
          {/* Wooden bench thwarts */}
          {[-0.65, 0.45].map((tz) => (
            <mesh key={tz} position={[0, 0.46, tz]}>
              <boxGeometry args={[1.28, 0.08, 0.36]} />
              <meshStandardMaterial color={PALETTE.woodLight} flatShading />
            </mesh>
          ))}
          {/* Tiny glowing bow lantern */}
          <mesh position={[0, 0.88, -1.72]}>
            <cylinderGeometry args={[0.04, 0.04, 0.65, 5]} />
            <meshStandardMaterial color={PALETTE.woodDark} />
          </mesh>
          <mesh position={[0, 1.15, -1.72]}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
          </mesh>
          <sprite position={[0, 1.15, -1.72]} scale={[1.8, 1.8, 1]}>
            <spriteMaterial
              map={glowTex}
              transparent
              opacity={0.55}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        </group>
      </group>
    </group>
  );
}
