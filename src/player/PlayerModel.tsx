import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../config/theme';
import type { EmoteType } from '../multiplayer/types';
import { createRadialGlowTexture } from '../systems/proceduralAssets';
import { playerTransform } from '../ui/useInputStore';

export interface PlayerAnimSample {
  speed: number;
  isRunning: boolean;
  isGrounded: boolean;
  isSitting?: boolean;
  emote?: EmoteType | null;
}

interface PlayerModelProps {
  jacketColor?: string;
  /** Optional external animation state ref for remote multiplayer peers. */
  animRef?: React.MutableRefObject<PlayerAnimSample>;
}

export function PlayerModel({ jacketColor = PALETTE.playerJacket, animRef }: PlayerModelProps): React.ReactElement {
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const scarfTailRef = useRef<THREE.Mesh>(null);
  const phaseRef = useRef(0);

  const lanternGlowTex = useMemo(
    () =>
      createRadialGlowTexture(
        'rgba(255, 232, 160, 0.92)',
        'rgba(255, 180, 74, 0.35)',
        'rgba(255, 120, 30, 0)',
        64,
      ),
    [],
  );

  useEffect(() => {
    return () => {
      lanternGlowTex.dispose();
    };
  }, [lanternGlowTex]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const sample = animRef ? animRef.current : playerTransform;
    const speed = sample.speed;
    const isRunning = sample.isRunning;
    const isGrounded = sample.isGrounded;
    const isSitting = Boolean(sample.isSitting);
    const emote = animRef ? animRef.current.emote : null;
    const moveBlend = isSitting ? 0 : Math.min(1, speed / 4.2);

    phaseRef.current += dt * (speed > 0.25 && !isSitting ? (isRunning ? 13.5 : 8.8) : 2.1);
    const ph = phaseRef.current;

    const swingAmp = isRunning ? 0.9 : 0.56;
    const legSwing = Math.sin(ph) * swingAmp * moveBlend;
    const armSwing = -Math.sin(ph) * swingAmp * 0.85 * moveBlend;

    if (leftLegRef.current && rightLegRef.current) {
      if (isSitting) {
        // Relaxed seated bench pose (thighs horizontal forward)
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -1.32, dt * 12);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -1.32, dt * 12);
      } else if (!isGrounded) {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -0.35, dt * 12);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0.32, dt * 12);
      } else {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, legSwing, dt * 14);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -legSwing, dt * 14);
      }
    }

    if (leftArmRef.current && rightArmRef.current) {
      if (emote === 'wave') {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, isSitting ? -0.45 : armSwing, dt * 10);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -2.55, dt * 12);
        rightArmRef.current.rotation.z = -0.35 + Math.sin(t * 11) * 0.36;
      } else if (emote === 'cheer' || emote === 'sparkle') {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -2.4, dt * 10);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -2.4, dt * 10);
        leftArmRef.current.rotation.z = 0.25 + Math.sin(t * 9) * 0.14;
        rightArmRef.current.rotation.z = -0.25 - Math.sin(t * 9) * 0.14;
      } else if (isSitting) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -0.52, dt * 10);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -0.52, dt * 10);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, 0.16, dt * 10);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.16, dt * 10);
      } else if (!isGrounded) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -0.85, dt * 10);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -0.85, dt * 10);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, 0.28, dt * 10);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.28, dt * 10);
      } else {
        const idleArm = Math.sin(t * 1.9) * 0.05;
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, armSwing + idleArm, dt * 14);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -armSwing - idleArm, dt * 14);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, 0.08, dt * 10);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.08, dt * 10);
      }
    }

    if (bodyRef.current) {
      const cheerBounce = emote === 'cheer' ? Math.abs(Math.sin(t * 9.5)) * 0.22 : 0;
      const walkBob = Math.abs(Math.sin(ph)) * (isRunning ? 0.11 : 0.055) * moveBlend;
      const idleBreath = Math.sin(t * 2.2) * 0.018 * (1 - moveBlend);
      const sitDrop = isSitting ? -0.14 : 0;
      bodyRef.current.position.y = THREE.MathUtils.lerp(
        bodyRef.current.position.y,
        sitDrop + walkBob + idleBreath + cheerBounce,
        dt * 12,
      );
      const targetLean = isSitting ? -0.06 : isRunning ? 0.19 * moveBlend : 0.07 * moveBlend;
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, targetLean, dt * 10);
      bodyRef.current.rotation.z = isSitting ? Math.sin(t * 1.1) * 0.02 : Math.sin(ph) * 0.04 * moveBlend;
    }

    if (headRef.current) {
      const idleTurn = (1 - moveBlend) * Math.sin(t * 0.85) * 0.14;
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, idleTurn, dt * 6);
    }

    if (scarfTailRef.current) {
      const flutter = Math.sin(t * (isRunning ? 12 : 4.5)) * (isRunning ? 0.25 : 0.1);
      scarfTailRef.current.rotation.x = 0.25 + moveBlend * (isRunning ? 0.65 : 0.35) + flutter;
    }
  });

  // Model faces local +Z
  return (
    <group name="player-model" scale={1.0}>
      <group ref={bodyRef}>
        {/* Torso / cozy jacket */}
        <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.56, 0.62, 0.34]} />
          <meshStandardMaterial color={jacketColor} flatShading roughness={0.82} />
        </mesh>

        {/* Cream shirt hem peek */}
        <mesh position={[0, 0.65, 0]} castShadow>
          <boxGeometry args={[0.52, 0.12, 0.32]} />
          <meshStandardMaterial color={PALETTE.wallCream} flatShading />
        </mesh>

        {/* Cozy golden knit scarf wrap + fluttering tail */}
        <mesh position={[0, 1.28, 0]} castShadow>
          <boxGeometry args={[0.6, 0.15, 0.42]} />
          <meshStandardMaterial color={PALETTE.playerScarf} flatShading roughness={0.9} />
        </mesh>
        <mesh ref={scarfTailRef} position={[0.16, 1.12, -0.22]} rotation={[0.25, 0, -0.1]}>
          <boxGeometry args={[0.14, 0.44, 0.08]} />
          <meshStandardMaterial color={PALETTE.playerScarf} flatShading roughness={0.9} />
        </mesh>

        {/* Adventurer backpack on back (-Z) */}
        <group position={[0, 0.98, -0.24]}>
          <mesh castShadow>
            <boxGeometry args={[0.42, 0.46, 0.22]} />
            <meshStandardMaterial color={PALETTE.playerPack} flatShading roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.12, -0.11]}>
            <boxGeometry args={[0.36, 0.14, 0.05]} />
            <meshStandardMaterial color={PALETTE.woodLight} flatShading />
          </mesh>
          {/* Subtle warm glowing hanging lantern */}
          <mesh position={[-0.18, -0.16, -0.14]}>
            <octahedronGeometry args={[0.09, 0]} />
            <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
          </mesh>
          <sprite position={[-0.18, -0.16, -0.14]} scale={[0.92, 0.92, 1]}>
            <spriteMaterial
              map={lanternGlowTex}
              transparent
              opacity={0.42}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
          {/* Only add a pointLight on the local player to keep mobile light count minimal */}
          {!animRef && (
            <pointLight position={[-0.22, -0.12, -0.45]} color="#ffd080" intensity={0.62} distance={5.0} decay={2} />
          )}
        </group>

        {/* Head */}
        <group ref={headRef} position={[0, 1.56, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.46, 0.46, 0.44]} />
            <meshStandardMaterial color={PALETTE.playerSkin} flatShading roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.16, -0.02]} castShadow>
            <boxGeometry args={[0.5, 0.26, 0.48]} />
            <meshStandardMaterial color={PALETTE.playerHair} flatShading roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.06, -0.18]} castShadow>
            <boxGeometry args={[0.48, 0.28, 0.16]} />
            <meshStandardMaterial color={PALETTE.playerHair} flatShading />
          </mesh>
          <mesh position={[-0.1, 0.0, 0.225]}>
            <boxGeometry args={[0.06, 0.075, 0.02]} />
            <meshBasicMaterial color="#1f1a24" />
          </mesh>
          <mesh position={[0.1, 0.0, 0.225]}>
            <boxGeometry args={[0.06, 0.075, 0.02]} />
            <meshBasicMaterial color="#1f1a24" />
          </mesh>
          <mesh position={[-0.15, -0.07, 0.224]}>
            <boxGeometry args={[0.07, 0.04, 0.01]} />
            <meshBasicMaterial color="#e89a93" />
          </mesh>
          <mesh position={[0.15, -0.07, 0.224]}>
            <boxGeometry args={[0.07, 0.04, 0.01]} />
            <meshBasicMaterial color="#e89a93" />
          </mesh>
        </group>

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.36, 1.18, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <boxGeometry args={[0.18, 0.44, 0.18]} />
            <meshStandardMaterial color={jacketColor} flatShading />
          </mesh>
          <mesh position={[0, -0.45, 0]}>
            <boxGeometry args={[0.15, 0.14, 0.15]} />
            <meshStandardMaterial color={PALETTE.playerSkin} flatShading />
          </mesh>
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.36, 1.18, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <boxGeometry args={[0.18, 0.44, 0.18]} />
            <meshStandardMaterial color={jacketColor} flatShading />
          </mesh>
          <mesh position={[0, -0.45, 0]}>
            <boxGeometry args={[0.15, 0.14, 0.15]} />
            <meshStandardMaterial color={PALETTE.playerSkin} flatShading />
          </mesh>
        </group>

        {/* Left Leg */}
        <group ref={leftLegRef} position={[-0.15, 0.6, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow>
            <boxGeometry args={[0.2, 0.44, 0.22]} />
            <meshStandardMaterial color={PALETTE.playerPants} flatShading />
          </mesh>
          <mesh position={[0, -0.48, 0.04]} castShadow>
            <boxGeometry args={[0.22, 0.16, 0.28]} />
            <meshStandardMaterial color={PALETTE.playerBoots} flatShading />
          </mesh>
        </group>

        {/* Right Leg */}
        <group ref={rightLegRef} position={[0.15, 0.6, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow>
            <boxGeometry args={[0.2, 0.44, 0.22]} />
            <meshStandardMaterial color={PALETTE.playerPants} flatShading />
          </mesh>
          <mesh position={[0, -0.48, 0.04]} castShadow>
            <boxGeometry args={[0.22, 0.16, 0.28]} />
            <meshStandardMaterial color={PALETTE.playerBoots} flatShading />
          </mesh>
        </group>
      </group>
    </group>
  );
}
