import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../../config/theme';
import { PHOTO_BOOTH_POS } from '../../config/worldLayout';
import { getTerrainHeight } from '../../systems/islandMath';
import { createRadialGlowTexture } from '../../systems/proceduralAssets';
import { inputState } from '../../ui/useInputStore';

function createMarqueeSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep twilight velvet plaque
    const grad = ctx.createLinearGradient(0, 0, 512, 128);
    grad.addColorStop(0, '#2a1d38');
    grad.addColorStop(0.5, '#3b2442');
    grad.addColorStop(1, '#261a34');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 128);

    // Ornamental gold frame
    ctx.strokeStyle = '#f2c878';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 108);

    ctx.strokeStyle = 'rgba(255, 198, 214, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, 476, 92);

    ctx.fillStyle = '#fff5e0';
    ctx.font = '600 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PHOTO BOOTH', 256, 56);

    ctx.fillStyle = '#ffc0cf';
    ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('✦  SNAP A MEMORY TOGETHER  ✦', 256, 92);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function PhotoBoothKiosk(): React.ReactElement {
  const flashRef = useRef<THREE.Mesh>(null);
  const balloonsRef = useRef<THREE.Group>(null);
  const tripodRef = useRef<THREE.Group>(null);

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
  const signTex = useMemo(() => createMarqueeSignTexture(), []);

  useEffect(() => {
    return () => {
      glowTex.dispose();
      signTex.dispose();
    };
  }, [glowTex, signTex]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (flashRef.current) {
      const pulse = Math.pow(Math.max(0, Math.sin(t * 1.15)), 18);
      flashRef.current.scale.setScalar(0.75 + pulse * 0.95);
    }
    if (balloonsRef.current) {
      balloonsRef.current.position.y = 2.05 + Math.sin(t * 1.35) * 0.1;
      balloonsRef.current.rotation.z = Math.sin(t * 0.9) * 0.05;
    }
    if (tripodRef.current) {
      tripodRef.current.visible = !inputState.photoBoothActive;
    }
  });

  const y = getTerrainHeight(PHOTO_BOOTH_POS.x, PHOTO_BOOTH_POS.z);

  return (
    <group
      name="photo-booth-kiosk"
      position={[PHOTO_BOOTH_POS.x, y, PHOTO_BOOTH_POS.z]}
      rotation={[0, PHOTO_BOOTH_POS.rotY, 0]}
    >
      {/* Red-carpet runner inviting couples from the Lantern Path */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.032, 2.35]} receiveShadow>
        <planeGeometry args={[1.35, 2.3]} />
        <meshStandardMaterial color="#8c3b4c" flatShading roughness={0.95} />
      </mesh>

      {/* Warm circular couple photo rug wide enough for 2 players side-by-side */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 1.3]} receiveShadow>
        <circleGeometry args={[1.82, 24]} />
        <meshStandardMaterial color="#964253" flatShading roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 1.3]} receiveShadow>
        <ringGeometry args={[1.64, 1.8, 24]} />
        <meshStandardMaterial color={PALETTE.towerGold} flatShading roughness={0.55} />
      </mesh>

      {/* Two subtle golden standing markers showing where Boy & Girl pose together */}
      {[-0.56, 0.56].map((mx, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[mx, 0.055, 1.12]}>
          <ringGeometry args={[0.2, 0.28, 12]} />
          <meshBasicMaterial color={i === 0 ? '#ffd888' : '#ffb0c4'} transparent opacity={0.78} />
        </mesh>
      ))}

      {/* Low wooden platform base */}
      <mesh position={[0, 0.14, 0]} receiveShadow castShadow>
        <boxGeometry args={[3.45, 0.28, 1.15]} />
        <meshStandardMaterial color={PALETTE.woodDark} flatShading />
      </mesh>

      {/* Romantic twilight-cream backdrop wall with gold wainscoting */}
      <mesh position={[0, 1.62, -0.34]} castShadow receiveShadow>
        <boxGeometry args={[3.15, 2.75, 0.2]} />
        <meshStandardMaterial color="#f5ebdc" flatShading roughness={0.86} />
      </mesh>
      <mesh position={[0, 0.72, -0.22]}>
        <boxGeometry args={[3.12, 0.92, 0.08]} />
        <meshStandardMaterial color={PALETTE.woodMid} flatShading />
      </mesh>
      <mesh position={[0, 1.19, -0.18]}>
        <boxGeometry args={[3.16, 0.08, 0.1]} />
        <meshStandardMaterial color={PALETTE.towerGold} flatShading metalness={0.4} roughness={0.4} />
      </mesh>

      {/* Draped burgundy velvet side curtains framing the backdrop */}
      {[-1.22, 1.22].map((cx, i) => (
        <group key={i} position={[cx, 1.62, -0.14]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 2.55, 0.22]} />
            <meshStandardMaterial color="#873549" flatShading roughness={0.92} />
          </mesh>
          {/* Gold tieback sash */}
          <mesh position={[i === 0 ? -0.05 : 0.05, -0.2, 0.06]}>
            <boxGeometry args={[0.46, 0.09, 0.26]} />
            <meshStandardMaterial color={PALETTE.towerGold} flatShading />
          </mesh>
        </group>
      ))}

      {/* Twin vertical timber frame posts */}
      {[-1.58, 1.58].map((px) => (
        <mesh key={px} position={[px, 1.78, -0.2]} castShadow>
          <boxGeometry args={[0.22, 3.28, 0.28]} />
          <meshStandardMaterial color={PALETTE.woodDark} flatShading />
        </mesh>
      ))}

      {/* Vintage painted marquee sign ("PHOTO BOOTH") */}
      <mesh position={[0, 3.04, 0.16]} castShadow>
        <boxGeometry args={[2.86, 0.72, 0.14]} />
        <meshStandardMaterial color={PALETTE.woodDark} flatShading />
      </mesh>
      <mesh position={[0, 3.04, 0.24]}>
        <planeGeometry args={[2.72, 0.64]} />
        <meshBasicMaterial map={signTex} fog={false} />
      </mesh>

      {/* Striped romantic coral-and-cream canopy roof */}
      {[-1.35, -0.81, -0.27, 0.27, 0.81, 1.35].map((sx, idx) => (
        <mesh key={idx} position={[sx, 3.46, -0.02]} rotation={[0.18, 0, 0]} castShadow>
          <boxGeometry args={[0.52, 0.14, 1.05]} />
          <meshStandardMaterial color={idx % 2 === 0 ? '#cf5b62' : '#fff3e0'} flatShading />
        </mesh>
      ))}

      {/* Marquee warm fairy bulbs lining the sign beam */}
      {[-1.35, -0.9, -0.45, 0, 0.45, 0.9, 1.35].map((bx, idx) => (
        <group key={idx} position={[bx, 2.66, 0.28]}>
          <mesh>
            <sphereGeometry args={[0.072, 6, 6]} />
            <meshBasicMaterial color={idx % 2 === 0 ? PALETTE.warmBulb : PALETTE.fairyRose} fog={false} />
          </mesh>
          <sprite scale={[0.72, 0.72, 1]}>
            <spriteMaterial
              map={glowTex}
              transparent
              opacity={0.45}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        </group>
      ))}

      {/* Cute warm low-poly heart emblem atop the marquee */}
      <group position={[0, 3.92, 0.06]} scale={0.78}>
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

      {/* Soft warm spotlight illuminating couples standing on the photo rug */}
      <pointLight position={[0, 2.6, 1.4]} color="#ffe0ad" intensity={10} distance={8.5} decay={1.8} />

      {/* Gently bobbing romantic balloon bouquet tied beside the booth */}
      <group ref={balloonsRef} position={[-1.92, 2.05, 0.2]}>
        {[
          { x: -0.12, y: 0.22, z: 0.05, col: '#ff94b0' },
          { x: 0.18, y: 0.34, z: -0.06, col: '#ffd27a' },
          { x: 0.04, y: 0.02, z: 0.12, col: '#c7a4f0' },
        ].map((b, i) => (
          <group key={i} position={[b.x, b.y, b.z]}>
            <mesh>
              <dodecahedronGeometry args={[0.24, 0]} />
              <meshStandardMaterial color={b.col} flatShading roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.58, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.9, 4]} />
              <meshBasicMaterial color="#f5ebd6" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Decorative glowing floral garlands framing backdrop corners */}
      {[
        [-1.12, 2.25, -0.05],
        [-0.95, 2.42, -0.05],
        [1.12, 2.25, -0.05],
        [0.95, 2.42, -0.05],
      ].map(([fx, fy, fz], idx) => (
        <mesh key={idx} position={[fx, fy, fz]}>
          <octahedronGeometry args={[0.16, 0]} />
          <meshStandardMaterial color={idx % 2 === 0 ? PALETTE.blossomPink : PALETTE.blossomGold} flatShading />
        </mesh>
      ))}

      {/* Upgraded vintage brass-trimmed tripod camera facing the couple rug */}
      <group ref={tripodRef} position={[0, 0, 3.2]} rotation={[0, Math.PI, 0]}>
        {[0, 2.09, 4.19].map((a, i) => (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.25, 0.66, Math.sin(a) * 0.25]}
            rotation={[Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]}
          >
            <cylinderGeometry args={[0.03, 0.042, 1.4, 5]} />
            <meshStandardMaterial color={PALETTE.woodDark} flatShading />
          </mesh>
        ))}
        {/* Camera body */}
        <mesh position={[0, 1.4, 0]} castShadow>
          <boxGeometry args={[0.52, 0.36, 0.38]} />
          <meshStandardMaterial color="#272b3d" flatShading />
        </mesh>
        {/* Top brass rangefinder plate */}
        <mesh position={[0, 1.61, 0]}>
          <boxGeometry args={[0.48, 0.07, 0.32]} />
          <meshStandardMaterial color={PALETTE.towerGold} metalness={0.62} roughness={0.32} />
        </mesh>
        {/* Brass lens barrel + dark glass */}
        <mesh position={[0, 1.39, 0.22]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.14, 0.16, 12]} />
          <meshStandardMaterial color={PALETTE.towerGold} metalness={0.65} roughness={0.28} />
        </mesh>
        <mesh position={[0, 1.39, 0.31]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.02, 12]} />
          <meshBasicMaterial color="#17243e" />
        </mesh>
        {/* Subtle pulsing camera shutter flash glint */}
        <mesh ref={flashRef} position={[0.18, 1.54, 0.22]}>
          <octahedronGeometry args={[0.08, 0]} />
          <meshBasicMaterial color="#fff8d6" fog={false} />
        </mesh>
      </group>
    </group>
  );
}
