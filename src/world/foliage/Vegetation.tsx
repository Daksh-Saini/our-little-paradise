import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../../config/theme';
import { BUSHES, FLOWER_CLUSTERS, generateGrassTufts, ROCKS, TREES } from '../../config/worldLayout';
import type { TreeSpec } from '../../types/world';
import { getTerrainHeight } from '../../systems/islandMath';
import { buildLowPolyRockGeometry, buildPalmFrondGeometry, createRng } from '../../systems/proceduralAssets';

interface PalmCrownProps {
  frondGeo: THREE.BufferGeometry;
  y: number;
  offsetX: number;
  offsetZ: number;
  scale: number;
  phase: number;
  crownsRef: React.MutableRefObject<Array<THREE.Group | null>>;
  crownIdx: number;
}

function PalmCrown({
  frondGeo,
  y,
  offsetX,
  offsetZ,
  scale,
  phase,
  crownsRef,
  crownIdx,
}: PalmCrownProps): React.ReactElement {
  const frondAngles = useMemo(() => [0, 0.88, 1.78, 2.68, 3.55, 4.45, 5.38], []);
  return (
    <group
      ref={(el) => {
        crownsRef.current[crownIdx] = el;
      }}
      userData={{ phase }}
      position={[offsetX, y, offsetZ]}
      scale={scale}
    >
      {/* Cute cluster of 3 coconuts tucked beneath the fronds */}
      {[0, 2.1, 4.2].map((a, idx) => (
        <mesh key={idx} position={[Math.cos(a) * 0.24, -0.18, Math.sin(a) * 0.24]}>
          <dodecahedronGeometry args={[0.19, 0]} />
          <meshStandardMaterial color="#583c26" flatShading roughness={0.9} />
        </mesh>
      ))}
      {frondAngles.map((a, idx) => (
        <mesh
          key={idx}
          geometry={frondGeo}
          rotation={[idx % 2 === 0 ? -0.18 : 0.08, a, 0]}
          scale={[1, idx % 2 === 0 ? 1.05 : 0.88, idx % 3 === 0 ? 1.12 : 0.94]}
          castShadow
        >
          <meshStandardMaterial
            color={idx % 3 === 0 ? PALETTE.palmLeafDark : idx % 2 === 0 ? PALETTE.palmLeafMid : PALETTE.palmLeafLight}
            flatShading
            side={THREE.DoubleSide}
            roughness={0.8}
          />
        </mesh>
      ))}
    </group>
  );
}

function SinglePalmTrunk({
  height,
  lean,
  segments = 6,
  frondGeo,
  crownIdx,
  crownsRef,
  phase,
  offsetX = 0,
  offsetZ = 0,
  yaw = 0,
}: {
  height: number;
  lean: number;
  segments?: number;
  frondGeo: THREE.BufferGeometry;
  crownIdx: number;
  crownsRef: React.MutableRefObject<Array<THREE.Group | null>>;
  phase: number;
  offsetX?: number;
  offsetZ?: number;
  yaw?: number;
}): React.ReactElement {
  const segs = useMemo(() => {
    const list: Array<{ x: number; y: number; rBot: number; rTop: number; h: number; tilt: number }> = [];
    let cx = 0;
    let cy = 0;
    const stepH = height / segments;
    for (let i = 0; i < segments; i++) {
      const t = i / segments;
      const tilt = lean * (0.35 + t * 1.1);
      list.push({
        x: cx,
        y: cy + stepH * 0.5,
        rBot: 0.34 - t * 0.14,
        rTop: 0.31 - t * 0.14,
        h: stepH * 1.12,
        tilt,
      });
      cx += Math.sin(tilt) * stepH * 0.92;
      cy += Math.cos(tilt) * stepH * 0.96;
    }
    return { list, topX: cx, topY: cy };
  }, [height, lean, segments]);

  return (
    <group position={[offsetX, 0, offsetZ]} rotation={[0, yaw, 0]}>
      {segs.list.map((s, idx) => (
        <mesh
          key={idx}
          position={[s.x, s.y, 0]}
          rotation={[0, 0, -s.tilt]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[s.rTop, s.rBot, s.h, 6]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? PALETTE.palmTrunkA : PALETTE.palmTrunkB}
            flatShading
            roughness={0.92}
          />
        </mesh>
      ))}
      <PalmCrown
        frondGeo={frondGeo}
        y={segs.topY}
        offsetX={segs.topX}
        offsetZ={0}
        scale={0.96}
        phase={phase}
        crownsRef={crownsRef}
        crownIdx={crownIdx}
      />
    </group>
  );
}

function getPalmHeight(variant: TreeSpec['variant']): number {
  switch (variant) {
    case 'tall':
      return 6.6;
    case 'short':
      return 4.2;
    case 'twin':
      return 5.6;
    default:
      return 5.4;
  }
}

export function Vegetation(): React.ReactElement {
  const crownsRef = useRef<Array<THREE.Group | null>>([]);
  const grassMeshRef = useRef<THREE.InstancedMesh>(null);

  const frondGeo = useMemo(() => buildPalmFrondGeometry(), []);
  const rockGeoA = useMemo(() => buildLowPolyRockGeometry(1, 1, 17), []);
  const rockGeoB = useMemo(() => buildLowPolyRockGeometry(1, 0, 42), []);
  const grassTufts = useMemo(() => generateGrassTufts(), []);

  // Precompute deterministic flower positions inside each cluster
  const flowerPoints = useMemo(() => {
    const rng = createRng(621);
    const items: Array<{ x: number; y: number; z: number; color: string; scale: number }> = [];
    for (const cluster of FLOWER_CLUSTERS) {
      for (let i = 0; i < cluster.count; i++) {
        const a = rng() * Math.PI * 2;
        const r = rng() * 1.15;
        const x = cluster.x + Math.cos(a) * r;
        const z = cluster.z + Math.sin(a) * r;
        items.push({
          x,
          y: getTerrainHeight(x, z) + 0.14,
          z,
          color: cluster.color,
          scale: cluster.scale * (0.7 + rng() * 0.55),
        });
      }
    }
    return items;
  }, []);

  // Populate single instanced mesh for lush low-poly grass tufts
  useEffect(() => {
    const mesh = grassMeshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < grassTufts.length; i++) {
      const g = grassTufts[i];
      dummy.position.set(g.x, g.y + 0.18 * g.scale, g.z);
      dummy.rotation.set(0, g.rotY, 0);
      dummy.scale.set(0.24 * g.scale, 0.44 * g.scale, 0.24 * g.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [grassTufts]);

  useEffect(() => {
    return () => {
      frondGeo.dispose();
      rockGeoA.dispose();
      rockGeoB.dispose();
    };
  }, [frondGeo, rockGeoA, rockGeoB]);

  // Gentle swaying island breeze on palm crowns
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const list = crownsRef.current;
    for (let i = 0; i < list.length; i++) {
      const g = list[i];
      if (!g) continue;
      const phase = (g.userData.phase as number) || 0;
      g.rotation.z = Math.sin(t * 1.05 + phase) * 0.055;
      g.rotation.x = Math.cos(t * 0.85 + phase * 1.3) * 0.04;
    }
  });

  let crownCounter = 0;

  return (
    <group name="island-vegetation">
      {/* === 1. Stylised Curved Palm Trees === */}
      {TREES.map((tree, idx) => {
        const y = getTerrainHeight(tree.x, tree.z) - 0.15;
        const primaryIdx = crownCounter++;
        const secondaryIdx = tree.variant === 'twin' ? crownCounter++ : -1;
        return (
          <group key={tree.id} position={[tree.x, y, tree.z]} rotation={[0, tree.rotY, 0]} scale={tree.scale}>
            <SinglePalmTrunk
              height={getPalmHeight(tree.variant)}
              lean={tree.lean}
              frondGeo={frondGeo}
              crownIdx={primaryIdx}
              crownsRef={crownsRef}
              phase={idx * 0.7}
            />
            {tree.variant === 'twin' && (
              <SinglePalmTrunk
                height={3.9}
                lean={0.34}
                segments={5}
                frondGeo={frondGeo}
                crownIdx={secondaryIdx}
                crownsRef={crownsRef}
                phase={idx * 0.7 + 1.4}
                offsetX={0.28}
                offsetZ={0.18}
                yaw={2.35}
              />
            )}
          </group>
        );
      })}

      {/* === 2. Tropical Layered Bushes & Hibiscus === */}
      {BUSHES.map((bush, idx) => {
        const y = getTerrainHeight(bush.x, bush.z);
        return (
          <group key={idx} position={[bush.x, y, bush.z]} rotation={[0, bush.rotY, 0]} scale={bush.scale}>
            <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
              <dodecahedronGeometry args={[0.58, 0]} />
              <meshStandardMaterial color={PALETTE.bushDark} flatShading roughness={0.9} />
            </mesh>
            <mesh position={[0.42, 0.28, 0.2]} castShadow>
              <dodecahedronGeometry args={[0.4, 0]} />
              <meshStandardMaterial color={PALETTE.bushLight} flatShading roughness={0.88} />
            </mesh>
            <mesh position={[-0.36, 0.26, -0.18]} castShadow>
              <dodecahedronGeometry args={[0.38, 0]} />
              <meshStandardMaterial color={PALETTE.palmLeafMid} flatShading roughness={0.88} />
            </mesh>
            {bush.hasBlossoms && (
              <>
                <mesh position={[0.18, 0.65, 0.26]}>
                  <octahedronGeometry args={[0.14, 0]} />
                  <meshStandardMaterial color={idx % 2 === 0 ? PALETTE.blossomPink : PALETTE.blossomCoral} flatShading />
                </mesh>
                <mesh position={[-0.24, 0.56, 0.22]}>
                  <octahedronGeometry args={[0.12, 0]} />
                  <meshStandardMaterial color={PALETTE.blossomGold} flatShading />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* === 3. Tropical Night Flower Clusters === */}
      {flowerPoints.map((fl, idx) => (
        <mesh key={idx} position={[fl.x, fl.y, fl.z]} scale={fl.scale}>
          <octahedronGeometry args={[0.15, 0]} />
          <meshStandardMaterial
            color={fl.color}
            emissive={fl.color}
            emissiveIntensity={0.28}
            flatShading
            roughness={0.7}
          />
        </mesh>
      ))}

      {/* === 4. Coastal Low-Poly Boulders & Offshore Sea Stacks === */}
      {ROCKS.map((rock, idx) => {
        const y = getTerrainHeight(rock.x, rock.z);
        const groundedY = rock.id.startsWith('r-sea') ? -0.15 : y + rock.scaleY * 0.14;
        return (
          <mesh
            key={rock.id}
            geometry={idx % 2 === 0 ? rockGeoA : rockGeoB}
            position={[rock.x, groundedY, rock.z]}
            rotation={[0, rock.rotY, 0]}
            scale={[rock.scaleX, rock.scaleY, rock.scaleZ]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              color={rock.isCliff ? PALETTE.rockDark : PALETTE.rockMid}
              flatShading
              roughness={0.94}
            />
          </mesh>
        );
      })}

      {/* === 5. Single-Draw-Call Instanced Grass Tufts === */}
      <instancedMesh ref={grassMeshRef} args={[undefined, undefined, grassTufts.length]} receiveShadow>
        <coneGeometry args={[1, 1, 3]} />
        <meshStandardMaterial color={PALETTE.grassHighlight} flatShading roughness={0.9} />
      </instancedMesh>
    </group>
  );
}
