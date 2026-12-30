import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../config/theme';
import { STRING_LIGHT_SPANS } from '../config/worldLayout';
import { createRadialGlowTexture, createRng } from '../systems/proceduralAssets';
import { getTerrainHeight } from '../systems/islandMath';
import { skyCycleState } from '../systems/skyCycle';

const FIREFLY_COUNT = 54;

interface FireflySeed {
  baseX: number;
  baseY: number;
  baseZ: number;
  speed: number;
  radius: number;
  phase: number;
}

interface FloatingLanternSpec {
  x: number;
  z: number;
  phase: number;
  driftRadius: number;
}

const FLOATING_LANTERNS: ReadonlyArray<FloatingLanternSpec> = [
  { x: 15.8, z: 6.8, phase: 0.4, driftRadius: 0.5 },
  { x: 16.5, z: 0.3, phase: 1.9, driftRadius: 0.45 },
  { x: 14.3, z: 9.2, phase: 2.7, driftRadius: 0.55 },
  { x: 6.2, z: 24.4, phase: 0.9, driftRadius: 0.65 },
  { x: -5.8, z: 25.0, phase: 2.2, driftRadius: 0.6 },
  { x: -8.2, z: 21.8, phase: 3.4, driftRadius: 0.55 },
  { x: 9.8, z: 22.2, phase: 4.5, driftRadius: 0.5 },
  { x: 24.5, z: 12.8, phase: 1.3, driftRadius: 0.6 },
  { x: -16.5, z: -2.0, phase: 5.1, driftRadius: 0.5 },
];

export function Atmosphere(): React.ReactElement {
  const fireflyMeshRef = useRef<THREE.InstancedMesh>(null);
  const fireflyMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lanternsRef = useRef<THREE.Group>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const glowTex = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 232, 160, 0.95)',
        'rgba(255, 178, 72, 0.35)',
        'rgba(255, 128, 32, 0)',
        128,
      ),
    [],
  );

  // Deterministic firefly orbits scattered gently over grass, gazebo, campfire & bridges
  const fireflies = useMemo<FireflySeed[]>(() => {
    const rng = createRng(7741);
    const list: FireflySeed[] = [];
    for (let i = 0; i < 200 && list.length < FIREFLY_COUNT; i++) {
      const x = -16 + rng() * 44;
      const z = -16 + rng() * 34;
      const h = getTerrainHeight(x, z);
      if (h < 0.25) continue;
      list.push({
        baseX: x,
        baseY: h + 1.0 + rng() * 2.4,
        baseZ: z,
        speed: 0.45 + rng() * 0.75,
        radius: 0.6 + rng() * 1.1,
        phase: rng() * Math.PI * 2,
      });
    }
    return list;
  }, []);

  // Precompute fairy string light cable curves & glowing bulb positions
  const stringData = useMemo(() => {
    const cables: THREE.TubeGeometry[] = [];
    const bulbs: Array<{ pos: [number, number, number]; color: string }> = [];
    const bulbColors = [PALETTE.fairyWhite, PALETTE.fairyGold, PALETTE.fairyRose];

    STRING_LIGHT_SPANS.forEach((span, spanIdx) => {
      const start = new THREE.Vector3(...span.from);
      const end = new THREE.Vector3(...span.to);
      const pts: THREE.Vector3[] = [];
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const p = new THREE.Vector3().lerpVectors(start, end, t);
        p.y -= Math.sin(t * Math.PI) * span.sag;
        pts.push(p);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      cables.push(new THREE.TubeGeometry(curve, 14, 0.025, 4, false));

      for (let i = 1; i < span.count; i++) {
        const t = i / span.count;
        const bp = curve.getPoint(t);
        bulbs.push({
          pos: [bp.x, bp.y - 0.08, bp.z],
          color: bulbColors[(i + spanIdx) % bulbColors.length],
        });
      }
    });

    return { cables, bulbs };
  }, []);

  // Build subtle warm glowing mist sprites over the lagoon water for cinematic depth
  const mistPositions = useMemo(
    () => [
      [15.8, 1.0, 3.5] as const,
      [0, 1.2, 26.5] as const,
      [-10.2, 1.4, 14.3] as const,
    ],
    [],
  );

  useEffect(() => {
    return () => {
      glowTex.dispose();
      stringData.cables.forEach((c) => c.dispose());
    };
  }, [glowTex, stringData.cables]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const nightG = skyCycleState.nightGlow;

    if (fireflyMatRef.current) {
      fireflyMatRef.current.opacity = nightG;
    }

    // Update instanced fireflies with zero allocations (fade gently during sunny daytime)
    const mesh = fireflyMeshRef.current;
    if (mesh) {
      mesh.visible = nightG > 0.06;
      if (mesh.visible) {
        for (let i = 0; i < fireflies.length; i++) {
          const f = fireflies[i];
          const a = t * f.speed + f.phase;
          dummy.position.set(
            f.baseX + Math.sin(a) * f.radius,
            f.baseY + Math.sin(a * 1.7 + f.phase) * 0.45,
            f.baseZ + Math.cos(a * 0.85) * f.radius,
          );
          const pulse = 0.55 + 0.45 * Math.sin(t * 2.6 + f.phase * 2.1);
          const s = (0.04 + pulse * 0.038) * Math.min(1, nightG * 1.2);
          dummy.scale.set(s, s, s);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Gently bob floating water lanterns along the shoreline & lagoon
    const group = lanternsRef.current;
    if (group) {
      for (let i = 0; i < group.children.length; i++) {
        const spec = FLOATING_LANTERNS[i];
        const child = group.children[i];
        if (!spec) continue;
        child.position.x = spec.x + Math.sin(t * 0.35 + spec.phase) * spec.driftRadius;
        child.position.z = spec.z + Math.cos(t * 0.28 + spec.phase) * spec.driftRadius;
        child.position.y = 0.14 + Math.sin(t * 1.4 + spec.phase) * 0.06;
        child.rotation.y = t * 0.18 + spec.phase;
      }
    }
  });

  return (
    <group name="atmosphere">
      {/* Drifting golden fireflies */}
      <instancedMesh ref={fireflyMeshRef} args={[undefined, undefined, fireflies.length]} frustumCulled={false}>
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial ref={fireflyMatRef} color={PALETTE.firefly} transparent fog={false} />
      </instancedMesh>

      {/* Romantic fairy string lights overhead */}
      <group name="fairy-string-lights">
        {stringData.cables.map((geo, idx) => (
          <mesh key={idx} geometry={geo}>
            <meshBasicMaterial color="#2a2835" />
          </mesh>
        ))}
        {stringData.bulbs.map((b, idx) => (
          <group key={idx} position={b.pos}>
            <mesh>
              <sphereGeometry args={[0.078, 6, 6]} />
              <meshBasicMaterial color={b.color} fog={false} />
            </mesh>
            <sprite scale={[0.62, 0.62, 1]}>
              <spriteMaterial
                map={glowTex}
                color={b.color}
                transparent
                opacity={0.42}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          </group>
        ))}
      </group>

      {/* Floating paper water lanterns drifting on the moonlit sea */}
      <group ref={lanternsRef} name="floating-water-lanterns">
        {FLOATING_LANTERNS.map((spec, idx) => (
          <group key={idx} position={[spec.x, 0.14, spec.z]}>
            {/* Wooden square float raft */}
            <mesh position={[0, -0.04, 0]}>
              <boxGeometry args={[0.52, 0.06, 0.52]} />
              <meshStandardMaterial color={PALETTE.woodDark} flatShading roughness={0.9} />
            </mesh>
            {/* Glowing paper lantern body */}
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[0.32, 0.42, 0.32]} />
              <meshBasicMaterial color="#ffd78c" fog={false} />
            </mesh>
            {/* Wooden rim cap */}
            <mesh position={[0, 0.44, 0]}>
              <boxGeometry args={[0.36, 0.05, 0.36]} />
              <meshStandardMaterial color={PALETTE.woodDark} flatShading />
            </mesh>
            <sprite position={[0, 0.25, 0]} scale={[2.2, 2.2, 1]}>
              <spriteMaterial
                map={glowTex}
                transparent
                opacity={0.5}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          </group>
        ))}
      </group>

      {/* Ultra-soft atmospheric warm glow haze sprites near key landmarks */}
      {mistPositions.map((pos, idx) => (
        <sprite key={idx} position={[pos[0], pos[1], pos[2]]} scale={[11, 4.5, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#ffba6b"
            transparent
            opacity={0.075}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      ))}
    </group>
  );
}
