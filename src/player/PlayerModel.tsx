import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE } from '../config/theme';
import type { AvatarType, EmoteType } from '../multiplayer/types';
import { createRadialGlowTexture } from '../systems/proceduralAssets';
import { playerTransform } from '../ui/useInputStore';

export interface PlayerAnimSample {
  speed: number;
  isRunning: boolean;
  isGrounded: boolean;
  isSitting?: boolean;
  emote?: EmoteType | null;
  holdHandArm?: 'left' | 'right' | null;
}

interface PlayerModelProps {
  jacketColor?: string;
  avatarType?: AvatarType;
  /** Optional external animation state ref for remote multiplayer peers or seated state. */
  animRef?: React.MutableRefObject<PlayerAnimSample>;
}

export function PlayerModel({
  jacketColor = PALETTE.playerJacket,
  avatarType = 'boy',
  animRef,
}: PlayerModelProps): React.ReactElement {
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const scarfTailRef = useRef<THREE.Mesh>(null);
  const ponytailRef = useRef<THREE.Group>(null);
  const skirtRef = useRef<THREE.Mesh>(null);
  const phaseRef = useRef(0);
  const smoothMoveRef = useRef(0);
  const smoothSpeedRef = useRef(0);

  const isGirl = avatarType === 'girl';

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
    const holdHandArm = animRef ? animRef.current.holdHandArm : null;

    // Smooth stride & speed damping eliminates jitter on start/stop & remote packet updates
    const speedBlend = 1 - Math.exp(-10 * dt);
    smoothSpeedRef.current += (isSitting ? 0 : speed - smoothSpeedRef.current) * speedBlend;
    const targetMoveBlend = isSitting ? 0 : Math.min(1, smoothSpeedRef.current / 4.2);
    smoothMoveRef.current += (targetMoveBlend - smoothMoveRef.current) * (1 - Math.exp(-9 * dt));
    const moveBlend = smoothMoveRef.current;

    phaseRef.current += dt * (smoothSpeedRef.current > 0.2 && !isSitting ? (isRunning ? 12.6 : 8.4) : 2.0);
    const ph = phaseRef.current;

    const swingAmp = isRunning ? 0.86 : 0.54;
    const legSwing = Math.sin(ph) * swingAmp * moveBlend;
    const armSwing = -Math.sin(ph) * swingAmp * 0.8 * moveBlend;
    const limbEase = 1 - Math.exp(-13 * dt);

    if (leftLegRef.current && rightLegRef.current) {
      if (isSitting) {
        if (isGirl) {
          // Adorable gentle alternating leg swing while sitting on the bench!
          const swing = Math.sin(t * 2.7) * 0.28;
          leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -1.26 + swing, limbEase);
          rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -1.26 - swing, limbEase);
        } else {
          leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -1.32, limbEase);
          rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -1.32, limbEase);
        }
      } else if (!isGrounded) {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -0.32, limbEase);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0.3, limbEase);
      } else {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, legSwing, limbEase);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -legSwing, limbEase);
      }
    }

    if (leftArmRef.current && rightArmRef.current) {
      // Base arm animation
      let lRx = armSwing + Math.sin(t * 1.9) * 0.05;
      let rRx = -armSwing - Math.sin(t * 1.9) * 0.05;
      let lRz = 0.08;
      let rRz = -0.08;

      if (isSitting) {
        lRx = -0.52;
        rRx = -0.52;
        lRz = 0.16;
        rRz = -0.16;
      } else if (!isGrounded) {
        lRx = -0.85;
        rRx = -0.85;
        lRz = 0.28;
        rRz = -0.28;
      }

      // Emote overrides
      if (emote === 'wave') {
        rRx = -2.55;
        rRz = -0.35 + Math.sin(t * 11) * 0.36;
      } else if (emote === 'cheer' || emote === 'sparkle') {
        lRx = -2.4;
        rRx = -2.4;
        lRz = 0.25 + Math.sin(t * 9) * 0.14;
        rRz = -0.25 - Math.sin(t * 9) * 0.14;
      }

      // Romantic holding hands pose — inner arm extends cleanly fingertip-to-fingertip toward partner!
      if (holdHandArm === 'left') {
        lRx = -0.22 + Math.sin(ph) * 0.05 * moveBlend;
        lRz = -0.55;
      } else if (holdHandArm === 'right') {
        rRx = -0.22 + Math.sin(ph) * 0.05 * moveBlend;
        rRz = 0.55;
      }

      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, lRx, limbEase);
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rRx, limbEase);
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, lRz, limbEase);
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, rRz, limbEase);
    }

    if (bodyRef.current) {
      const cheerBounce = emote === 'cheer' ? Math.abs(Math.sin(t * 9.5)) * 0.22 : 0;
      const walkBob = Math.abs(Math.sin(ph)) * (isRunning ? 0.1 : 0.05) * moveBlend;
      const idleBreath = Math.sin(t * 2.1) * 0.018 * (1 - moveBlend);
      const sitDrop = isSitting ? -0.14 : 0;
      const bodyEase = 1 - Math.exp(-11 * dt);
      bodyRef.current.position.y = THREE.MathUtils.lerp(
        bodyRef.current.position.y,
        sitDrop + walkBob + idleBreath + cheerBounce,
        bodyEase,
      );
      const targetLean = isSitting ? (isGirl ? -0.04 : -0.06) : isRunning ? 0.18 * moveBlend : 0.065 * moveBlend;
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, targetLean, bodyEase);
      const sitSway = isSitting && isGirl ? Math.sin(t * 1.35) * 0.032 : Math.sin(t * 1.1) * 0.018;
      bodyRef.current.rotation.z = isSitting ? sitSway : Math.sin(ph) * 0.036 * moveBlend;
    }

    if (headRef.current) {
      const idleTurn = (1 - moveBlend) * Math.sin(t * 0.85) * 0.14;
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, idleTurn, dt * 6);
    }

    if (scarfTailRef.current) {
      const flutter = Math.sin(t * (isRunning ? 12 : 4.5)) * (isRunning ? 0.25 : 0.1);
      scarfTailRef.current.rotation.x = 0.25 + moveBlend * (isRunning ? 0.65 : 0.35) + flutter;
    }

    if (ponytailRef.current) {
      const sway = Math.sin(t * (isRunning ? 11 : 3.2)) * (0.08 + moveBlend * 0.18);
      ponytailRef.current.rotation.x = 0.14 + moveBlend * 0.34 + sway * 0.6;
      ponytailRef.current.rotation.z = sway;
    }

    if (skirtRef.current) {
      skirtRef.current.rotation.z = Math.sin(ph) * 0.055 * moveBlend;
    }
  });

  // Model faces local +Z
  return (
    <group name="player-model" scale={isGirl ? 0.96 : 1.0}>
      <group ref={bodyRef}>
        {/* Torso / cozy jacket (slightly slimmer waist for girl avatar) */}
        <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
          <boxGeometry args={[isGirl ? 0.5 : 0.56, 0.6, isGirl ? 0.31 : 0.34]} />
          <meshStandardMaterial color={jacketColor} flatShading roughness={0.82} />
        </mesh>

        {/* Cream shirt hem peek (boy) OR flared pleated low-poly skirt (girl) */}
        {isGirl ? (
          <mesh ref={skirtRef} position={[0, 0.56, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.25, 0.42, 0.36, 8]} />
            <meshStandardMaterial color={jacketColor} flatShading roughness={0.86} />
          </mesh>
        ) : (
          <mesh position={[0, 0.65, 0]} castShadow>
            <boxGeometry args={[0.52, 0.12, 0.32]} />
            <meshStandardMaterial color={PALETTE.wallCream} flatShading />
          </mesh>
        )}

        {/* Cute cream skirt ribbon trim on girl */}
        {isGirl && (
          <mesh position={[0, 0.41, 0]}>
            <cylinderGeometry args={[0.39, 0.42, 0.05, 8]} />
            <meshStandardMaterial color={PALETTE.wallCream} flatShading />
          </mesh>
        )}

        {/* Cozy golden knit scarf wrap + fluttering tail */}
        <mesh position={[0, 1.28, 0]} castShadow>
          <boxGeometry args={[isGirl ? 0.54 : 0.6, 0.14, isGirl ? 0.38 : 0.42]} />
          <meshStandardMaterial color={PALETTE.playerScarf} flatShading roughness={0.9} />
        </mesh>
        <mesh ref={scarfTailRef} position={[0.15, 1.12, -0.2]} rotation={[0.25, 0, -0.1]}>
          <boxGeometry args={[0.13, 0.42, 0.08]} />
          <meshStandardMaterial color={PALETTE.playerScarf} flatShading roughness={0.9} />
        </mesh>

        {/* Adventurer backpack on back (-Z) */}
        <group position={[0, 0.99, isGirl ? -0.22 : -0.24]} scale={isGirl ? 0.88 : 1}>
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

          {isGirl ? (
            /* Girl: soft warm chestnut hair, side bangs, flowing ponytail & cute pink-gold ribbon bow */
            <>
              <mesh position={[0, 0.18, -0.02]} castShadow>
                <boxGeometry args={[0.52, 0.24, 0.5]} />
                <meshStandardMaterial color="#4a2e2c" flatShading roughness={0.86} />
              </mesh>
              {/* Side framing locks */}
              <mesh position={[-0.24, -0.02, 0.04]} castShadow>
                <boxGeometry args={[0.1, 0.44, 0.34]} />
                <meshStandardMaterial color="#4a2e2c" flatShading />
              </mesh>
              <mesh position={[0.24, -0.02, 0.04]} castShadow>
                <boxGeometry args={[0.1, 0.44, 0.34]} />
                <meshStandardMaterial color="#4a2e2c" flatShading />
              </mesh>
              {/* Cute forehead side-swept bang */}
              <mesh position={[-0.1, 0.16, 0.22]}>
                <boxGeometry args={[0.28, 0.1, 0.08]} />
                <meshStandardMaterial color="#4a2e2c" flatShading />
              </mesh>
              {/* Flowing back hair + swaying ponytail + bow */}
              <mesh position={[0, 0.0, -0.22]} castShadow>
                <boxGeometry args={[0.5, 0.44, 0.14]} />
                <meshStandardMaterial color="#4a2e2c" flatShading />
              </mesh>
              <group ref={ponytailRef} position={[0, 0.14, -0.28]}>
                <mesh position={[0, -0.18, -0.08]} castShadow>
                  <boxGeometry args={[0.22, 0.46, 0.18]} />
                  <meshStandardMaterial color="#4a2e2c" flatShading />
                </mesh>
                {/* Cute hair bow */}
                <mesh position={[-0.1, 0.04, -0.03]}>
                  <boxGeometry args={[0.14, 0.1, 0.08]} />
                  <meshStandardMaterial color="#ff96b0" flatShading />
                </mesh>
                <mesh position={[0.1, 0.04, -0.03]}>
                  <boxGeometry args={[0.14, 0.1, 0.08]} />
                  <meshStandardMaterial color="#ff96b0" flatShading />
                </mesh>
                <mesh position={[0, 0.04, -0.05]}>
                  <boxGeometry args={[0.07, 0.08, 0.08]} />
                  <meshStandardMaterial color="#f5cf76" flatShading />
                </mesh>
              </group>
            </>
          ) : (
            /* Boy: layered short dark hair with textured top tuft */
            <>
              <mesh position={[0, 0.16, -0.02]} castShadow>
                <boxGeometry args={[0.5, 0.26, 0.48]} />
                <meshStandardMaterial color={PALETTE.playerHair} flatShading roughness={0.88} />
              </mesh>
              <mesh position={[0.08, 0.3, 0.06]} rotation={[0.15, 0.2, -0.12]} castShadow>
                <boxGeometry args={[0.26, 0.12, 0.24]} />
                <meshStandardMaterial color={PALETTE.playerHair} flatShading />
              </mesh>
              <mesh position={[0, 0.06, -0.18]} castShadow>
                <boxGeometry args={[0.48, 0.28, 0.16]} />
                <meshStandardMaterial color={PALETTE.playerHair} flatShading />
              </mesh>
            </>
          )}

          {/* Expressive eyes facing +Z */}
          <mesh position={[-0.1, 0.0, 0.225]}>
            <boxGeometry args={[0.06, isGirl ? 0.088 : 0.075, 0.02]} />
            <meshBasicMaterial color="#1f1a24" />
          </mesh>
          <mesh position={[0.1, 0.0, 0.225]}>
            <boxGeometry args={[0.06, isGirl ? 0.088 : 0.075, 0.02]} />
            <meshBasicMaterial color="#1f1a24" />
          </mesh>
          {/* Soft rosy cheeks */}
          <mesh position={[-0.15, -0.07, 0.224]}>
            <boxGeometry args={[0.07, 0.04, 0.01]} />
            <meshBasicMaterial color={isGirl ? '#f29ea0' : '#e89a93'} />
          </mesh>
          <mesh position={[0.15, -0.07, 0.224]}>
            <boxGeometry args={[0.07, 0.04, 0.01]} />
            <meshBasicMaterial color={isGirl ? '#f29ea0' : '#e89a93'} />
          </mesh>
        </group>

        {/* Left Arm */}
        <group ref={leftArmRef} position={[isGirl ? -0.33 : -0.36, 1.18, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <boxGeometry args={[isGirl ? 0.15 : 0.18, 0.44, isGirl ? 0.15 : 0.18]} />
            <meshStandardMaterial color={jacketColor} flatShading />
          </mesh>
          <mesh position={[0, -0.45, 0]}>
            <boxGeometry args={[isGirl ? 0.13 : 0.15, 0.14, isGirl ? 0.13 : 0.15]} />
            <meshStandardMaterial color={PALETTE.playerSkin} flatShading />
          </mesh>
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[isGirl ? 0.33 : 0.36, 1.18, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow>
            <boxGeometry args={[isGirl ? 0.15 : 0.18, 0.44, isGirl ? 0.15 : 0.18]} />
            <meshStandardMaterial color={jacketColor} flatShading />
          </mesh>
          <mesh position={[0, -0.45, 0]}>
            <boxGeometry args={[isGirl ? 0.13 : 0.15, 0.14, isGirl ? 0.13 : 0.15]} />
            <meshStandardMaterial color={PALETTE.playerSkin} flatShading />
          </mesh>
        </group>

        {/* Left Leg */}
        <group ref={leftLegRef} position={[isGirl ? -0.13 : -0.15, 0.6, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow>
            <boxGeometry args={[isGirl ? 0.16 : 0.2, 0.44, isGirl ? 0.18 : 0.22]} />
            <meshStandardMaterial color={isGirl ? '#f5ccb0' : PALETTE.playerPants} flatShading />
          </mesh>
          <mesh position={[0, -0.48, 0.04]} castShadow>
            <boxGeometry args={[isGirl ? 0.19 : 0.22, 0.16, isGirl ? 0.25 : 0.28]} />
            <meshStandardMaterial color={isGirl ? '#5b3c36' : PALETTE.playerBoots} flatShading />
          </mesh>
        </group>

        {/* Right Leg */}
        <group ref={rightLegRef} position={[isGirl ? 0.13 : 0.15, 0.6, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow>
            <boxGeometry args={[isGirl ? 0.16 : 0.2, 0.44, isGirl ? 0.18 : 0.22]} />
            <meshStandardMaterial color={isGirl ? '#f5ccb0' : PALETTE.playerPants} flatShading />
          </mesh>
          <mesh position={[0, -0.48, 0.04]} castShadow>
            <boxGeometry args={[isGirl ? 0.19 : 0.22, 0.16, isGirl ? 0.25 : 0.28]} />
            <meshStandardMaterial color={isGirl ? '#5b3c36' : PALETTE.playerBoots} flatShading />
          </mesh>
        </group>
      </group>
    </group>
  );
}
