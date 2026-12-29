import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../../config/theme';
import { PHOTO_BOOTH_POS } from '../../config/worldLayout';
import { getTerrainHeight } from '../../systems/islandMath';
import { createRadialGlowTexture } from '../../systems/proceduralAssets';

export function PhotoBoothKiosk(): React.ReactElement {
  const flashRef = useRef<THREE.Mesh>(null);
  const glowTex = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 224, 152, 0.96)',
        'rgba(255, 168, 128, 0.34)',
        'rgba(255, 120, 90, 0)',
        128,
      ),
    [],
  );

  useEffect(() => {
    return () => {
      glowTex.dispose();
    };
  }, [glowTex]);

  useFrame((state) => {
    if (!flashRef.current) return;
    // Gentle twinkling camera lens glint inviting couples over
    const pulse = Math.pow(Math.max(0, Math.sin(state.clock.elapsedTime * 1.15)), 18);
    flashRef.current.scale.setScalar(0.75 + pulse * 0.85);
  });

  const y = getTerrainHeight(PHOTO_BOOTH_POS.x, PHOTO_BOOTH_POS.z);

  return (
    <group
      name="photo-booth-kiosk"
      position={[PHOTO_BOOTH_POS.x, y, PHOTO_BOOTH_POS.z]}
      rotation={[0, PHOTO_BOOTH_POS.rotY, 0]}
    >
      {/* Warm circular couple photo rug wide enough for 2 players side-by-side */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 1.35]} receiveShadow>
        <circleGeometry args={[1.65, 20]} />
        <meshStandardMaterial color="#8f4a56" flatShading roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 1.35]} receiveShadow>
        <ringGeometry args={[1.48, 1.62, 20]} />
        <meshStandardMaterial color={PALETTE.towerGold} flatShading roughness={0.6} />
      </mesh>

      {/* Low wooden platform base */}
      <mesh position={[0, 0.14, 0]} receiveShadow castShadow>
        <boxGeometry args={[3.2, 0.28, 1.1]} />
        <meshStandardMaterial color={PALETTE.woodDark} flatShading />
      </mesh>

      {/* Back backdrop wall (cream with warm wood wainscoting) */}
      <mesh position={[0, 1.55, -0.34]} castShadow receiveShadow>
        <boxGeometry args={[2.95, 2.6, 0.2]} />
        <meshStandardMaterial color={PALETTE.wallCream} flatShading roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.72, -0.22]}>
        <boxGeometry args={[2.92, 0.9, 0.08]} />
        <meshStandardMaterial color={PALETTE.woodMid} flatShading />
      </mesh>

      {/* Twin vertical timber frame posts */}
      {[-1.48, 1.48].map((px) => (
        <mesh key={px} position={[px, 1.68, -0.2]} castShadow>
          <boxGeometry args={[0.2, 3.05, 0.26]} />
          <meshStandardMaterial color={PALETTE.woodDark} flatShading />
        </mesh>
      ))}

      {/* Striped romantic coral-and-cream marquee canopy */}
      {[-1.25, -0.75, -0.25, 0.25, 0.75, 1.25].map((sx, idx) => (
        <mesh key={idx} position={[sx, 3.12, -0.02]} rotation={[0.18, 0, 0]} castShadow>
          <boxGeometry args={[0.48, 0.14, 0.95]} />
          <meshStandardMaterial color={idx % 2 === 0 ? '#d8666a' : '#fff2dc'} flatShading />
        </mesh>
      ))}

      {/* Marquee warm fairy bulbs along the top beam */}
      {[-1.18, -0.72, -0.24, 0.24, 0.72, 1.18].map((bx, idx) => (
        <group key={idx} position={[bx, 2.86, 0.26]}>
          <mesh>
            <sphereGeometry args={[0.075, 6, 6]} />
            <meshBasicMaterial color={idx % 2 === 0 ? PALETTE.warmBulb : PALETTE.fairyRose} fog={false} />
          </mesh>
          <sprite scale={[0.72, 0.72, 1]}>
            <spriteMaterial
              map={glowTex}
              transparent
              opacity={0.48}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        </group>
      ))}

      {/* Cute low-poly heart emblem atop the booth sign */}
      <group position={[0, 3.55, 0.04]} scale={0.72}>
        <mesh position={[-0.22, 0.12, 0]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.42, 0.42, 0.18]} />
          <meshBasicMaterial color="#ff96b0" fog={false} />
        </mesh>
        <mesh position={[0.22, 0.12, 0]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.42, 0.42, 0.18]} />
          <meshBasicMaterial color="#ff96b0" fog={false} />
        </mesh>
        <mesh position={[0, -0.1, 0]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.48, 0.48, 0.18]} />
          <meshBasicMaterial color="#ff96b0" fog={false} />
        </mesh>
      </group>

      {/* Cute decorative glowing blossoms framing both backdrop edges */}
      {[
        [-1.15, 1.95, -0.16],
        [-1.25, 1.45, -0.14],
        [1.15, 1.9, -0.16],
        [1.24, 1.4, -0.14],
      ].map(([fx, fy, fz], idx) => (
        <mesh key={idx} position={[fx, fy, fz]}>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color={idx % 2 === 0 ? PALETTE.blossomPink : PALETTE.blossomGold} flatShading />
        </mesh>
      ))}

      {/* Vintage tripod camera stand facing the couple photo rug */}
      <group position={[0, 0, 3.05]} rotation={[0, Math.PI, 0]}>
        {[0, 2.09, 4.19].map((a, i) => (
          <mesh key={i} position={[Math.cos(a) * 0.24, 0.65, Math.sin(a) * 0.24]} rotation={[Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]}>
            <cylinderGeometry args={[0.03, 0.04, 1.38, 5]} />
            <meshStandardMaterial color={PALETTE.woodDark} flatShading />
          </mesh>
        ))}
        <mesh position={[0, 1.38, 0]} castShadow>
          <boxGeometry args={[0.46, 0.34, 0.34]} />
          <meshStandardMaterial color="#2a2d3e" flatShading />
        </mesh>
        <mesh position={[0, 1.38, 0.2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.11, 0.13, 0.14, 10]} />
          <meshStandardMaterial color={PALETTE.towerGold} metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Subtle camera shutter glint */}
        <mesh ref={flashRef} position={[0.15, 1.5, 0.22]}>
          <octahedronGeometry args={[0.075, 0]} />
          <meshBasicMaterial color="#fff8d6" fog={false} />
        </mesh>
      </group>
    </group>
  );
}
