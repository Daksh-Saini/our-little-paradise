import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../../config/theme';
import { BENCHES, CAMPFIRE_POS, LAMPS } from '../../config/worldLayout';
import { getTerrainHeight } from '../../systems/islandMath';
import { createRadialGlowTexture } from '../../systems/proceduralAssets';
import { skyCycleState } from '../../systems/skyCycle';

export function Props(): React.ReactElement {
  const flameOuterRef = useRef<THREE.Mesh>(null);
  const flameInnerRef = useRef<THREE.Mesh>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);
  const lampLightsRef = useRef<Array<THREE.PointLight | null>>([]);
  const lampGlowMatsRef = useRef<Array<THREE.SpriteMaterial | null>>([]);

  const glowTex = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 230, 152, 0.96)',
        'rgba(255, 178, 72, 0.36)',
        'rgba(255, 120, 30, 0)',
        128,
      ),
    [],
  );

  const fireGlowTex = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 210, 110, 0.92)',
        'rgba(255, 118, 42, 0.42)',
        'rgba(255, 60, 15, 0)',
        128,
      ),
    [],
  );

  useEffect(() => {
    return () => {
      glowTex.dispose();
      fireGlowTex.dispose();
    };
  }, [glowTex, fireGlowTex]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const nightG = skyCycleState.nightGlow;
    const flicker = 0.88 + Math.sin(t * 9.5) * 0.1 + Math.sin(t * 15.2) * 0.06;
    if (flameOuterRef.current) {
      flameOuterRef.current.scale.set(0.95 + (flicker - 0.9) * 0.6, flicker * 1.15, 0.95 + (flicker - 0.9) * 0.6);
      flameOuterRef.current.rotation.y = t * 1.4;
    }
    if (flameInnerRef.current) {
      flameInnerRef.current.scale.set(0.9, 0.85 + Math.sin(t * 12.1) * 0.18, 0.9);
      flameInnerRef.current.rotation.y = -t * 1.9;
    }
    if (fireLightRef.current) {
      fireLightRef.current.intensity = (15 + Math.sin(t * 8.2) * 3.0) * (0.25 + 0.75 * nightG);
    }
    for (let i = 0; i < lampLightsRef.current.length; i++) {
      const l = lampLightsRef.current[i];
      if (l) l.intensity = 14 * nightG;
    }
    for (let i = 0; i < lampGlowMatsRef.current.length; i++) {
      const m = lampGlowMatsRef.current[i];
      if (m) m.opacity = 0.52 * nightG;
    }
  });

  const campfireY = getTerrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z);

  return (
    <group name="island-props">
      {/* === 1. Warm Glowing Streetlights & Pier Bollards === */}
      {LAMPS.map((lamp, idx) => {
        const y = lamp.baseY ?? getTerrainHeight(lamp.x, lamp.z);
        if (lamp.variant === 'bollard') {
          return (
            <group key={lamp.id} position={[lamp.x, y, lamp.z]}>
              <mesh position={[0, 0.48, 0]} castShadow>
                <cylinderGeometry args={[0.13, 0.15, 0.96, 6]} />
                <meshStandardMaterial color={PALETTE.woodDark} flatShading roughness={0.9} />
              </mesh>
              <mesh position={[0, 1.05, 0]}>
                <boxGeometry args={[0.2, 0.22, 0.2]} />
                <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
              </mesh>
              <mesh position={[0, 1.2, 0]}>
                <coneGeometry args={[0.2, 0.14, 4]} />
                <meshStandardMaterial color="#2c2d3b" flatShading />
              </mesh>
              <sprite position={[0, 1.05, 0]} scale={[2.3, 2.3, 1]}>
                <spriteMaterial
                  map={glowTex}
                  transparent
                  opacity={0.55}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </sprite>
            </group>
          );
        }

        // Tall romantic wrought-iron island lamp post
        return (
          <group key={lamp.id} position={[lamp.x, y, lamp.z]}>
            <mesh position={[0, 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.24, 0.4, 6]} />
              <meshStandardMaterial color="#2a2d3b" flatShading roughness={0.65} />
            </mesh>
            <mesh position={[0, 1.65, 0]} castShadow>
              <cylinderGeometry args={[0.065, 0.095, 2.85, 6]} />
              <meshStandardMaterial color="#2f3344" flatShading metalness={0.35} roughness={0.5} />
            </mesh>
            {/* Ornamental cap collar */}
            <mesh position={[0, 2.95, 0]}>
              <boxGeometry args={[0.36, 0.08, 0.36]} />
              <meshStandardMaterial color="#252836" flatShading />
            </mesh>
            {/* Warm glowing lantern glass */}
            <mesh position={[0, 3.22, 0]}>
              <boxGeometry args={[0.28, 0.42, 0.28]} />
              <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
            </mesh>
            {/* Little pointed lantern roof */}
            <mesh position={[0, 3.56, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[0.32, 0.26, 4]} />
              <meshStandardMaterial color="#252836" flatShading />
            </mesh>
            {/* Soft warm radial glow halo (zero shadow cost!) */}
            <sprite position={[0, 3.22, 0]} scale={[3.4, 3.4, 1]}>
              <spriteMaterial
                ref={(el) => {
                  lampGlowMatsRef.current[idx] = el;
                }}
                map={glowTex}
                transparent
                opacity={0.52}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
            {/* Subtle warm ground light pool disc so every lamp illuminates its stone path for free */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
              <circleGeometry args={[2.1, 16]} />
              <meshBasicMaterial
                map={glowTex}
                transparent
                opacity={0.18}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
            {/* Limited dynamic point lights only on hero plaza lamps for high mobile FPS */}
            {lamp.castDynamicLight && (
              <pointLight
                ref={(el) => {
                  lampLightsRef.current[idx] = el;
                }}
                position={[0, 3.1, 0]}
                color="#ffc873"
                intensity={14}
                distance={14}
                decay={1.8}
              />
            )}
          </group>
        );
      })}

      {/* === 2. Cozy Wooden Park Benches === */}
      {BENCHES.map((bench) => {
        const y = bench.baseY ?? getTerrainHeight(bench.x, bench.z);
        return (
          <group key={bench.id} position={[bench.x, y, bench.z]} rotation={[0, bench.rotY, 0]}>
            {/* Seat slats */}
            <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.65, 0.1, 0.56]} />
              <meshStandardMaterial color={PALETTE.woodLight} flatShading roughness={0.85} />
            </mesh>
            {/* Backrest */}
            <mesh position={[0, 0.82, -0.24]} rotation={[-0.18, 0, 0]} castShadow>
              <boxGeometry args={[1.65, 0.44, 0.08]} />
              <meshStandardMaterial color={PALETTE.woodMid} flatShading roughness={0.85} />
            </mesh>
            {/* Wrought iron legs */}
            {[-0.64, 0.64].map((lx) => (
              <mesh key={lx} position={[lx, 0.22, 0]} castShadow>
                <boxGeometry args={[0.1, 0.44, 0.52]} />
                <meshStandardMaterial color="#2a2d3a" flatShading />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* === 3. Beach Campfire Cove === */}
      <group position={[CAMPFIRE_POS.x, campfireY, CAMPFIRE_POS.z]}>
        {/* Circle of smooth low-poly stones */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const a = (i / 8) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72]} rotation={[0, a, 0]} castShadow>
              <dodecahedronGeometry args={[0.2, 0]} />
              <meshStandardMaterial color={PALETTE.rockMid} flatShading roughness={0.92} />
            </mesh>
          );
        })}
        {/* Crossed firewood logs */}
        {[0, Math.PI / 3, (2 * Math.PI) / 3].map((rot, i) => (
          <mesh key={i} position={[0, 0.18, 0]} rotation={[0.22, rot, Math.PI / 2]}>
            <cylinderGeometry args={[0.08, 0.1, 1.05, 5]} />
            <meshStandardMaterial color={PALETTE.woodDark} flatShading />
          </mesh>
        ))}
        {/* Animated layered low-poly fire cones */}
        <mesh ref={flameOuterRef} position={[0, 0.58, 0]}>
          <coneGeometry args={[0.42, 1.08, 6]} />
          <meshBasicMaterial color={PALETTE.campfireOuter} fog={false} />
        </mesh>
        <mesh ref={flameInnerRef} position={[0, 0.46, 0]}>
          <coneGeometry args={[0.24, 0.72, 5]} />
          <meshBasicMaterial color={PALETTE.campfireCore} fog={false} />
        </mesh>
        <sprite position={[0, 0.65, 0]} scale={[3.8, 3.8, 1]}>
          <spriteMaterial
            map={fireGlowTex}
            transparent
            opacity={0.62}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        <pointLight ref={fireLightRef} position={[0, 1.05, 0]} color="#ff9944" intensity={15} distance={14} decay={1.7} />

        {/* Cozy driftwood log seating facing the fire */}
        {[
          { pos: [1.65, 0.22, 0.75] as const, rot: 1.95 },
          { pos: [-1.55, 0.22, 0.9] as const, rot: 1.05 },
        ].map((log, i) => (
          <mesh key={i} position={[log.pos[0], log.pos[1], log.pos[2]]} rotation={[0, log.rot, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.22, 0.24, 1.65, 6]} />
            <meshStandardMaterial color={PALETTE.woodLight} flatShading roughness={0.92} />
          </mesh>
        ))}
      </group>

      {/* === 4. Charming Wooden Island Signpost near South Promenade === */}
      <group position={[2.6, getTerrainHeight(2.6, 17.6), 17.6]} rotation={[0, -0.35, 0]}>
        <mesh position={[0, 1.05, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.1, 2.1, 6]} />
          <meshStandardMaterial color={PALETTE.woodDark} flatShading />
        </mesh>
        <mesh position={[0.42, 1.72, 0]} rotation={[0, 0.2, 0.04]} castShadow>
          <boxGeometry args={[1.05, 0.28, 0.08]} />
          <meshStandardMaterial color={PALETTE.woodLight} flatShading />
        </mesh>
        <mesh position={[-0.38, 1.38, 0]} rotation={[0, -0.25, -0.05]} castShadow>
          <boxGeometry args={[0.98, 0.26, 0.08]} />
          <meshStandardMaterial color={PALETTE.wallCream} flatShading />
        </mesh>
      </group>
    </group>
  );
}
