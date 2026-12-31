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

const HAIR_BOY = '#2d2122';
const HAIR_BOY_HI = '#463434';
const HAIR_GIRL = '#4b2c2a';
const HAIR_GIRL_HI = '#693f3b';
const BOW_PINK = '#ff8fab';
const BOW_DARK = '#e06788';
const SOCK_CREAM = '#f5eee0';
const SOLE_DARK = '#2c2224';
const LEATHER_STRAP = '#8b5e3c';
const BRASS = '#e8bf68';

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
  const scarfTailRef = useRef<THREE.Group>(null);
  const ponytailRef = useRef<THREE.Group>(null);
  const skirtRef = useRef<THREE.Group>(null);
  const lanternRef = useRef<THREE.Group>(null);
  const ringBoxRef = useRef<THREE.Group>(null);
  const ringScaleRef = useRef(0);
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
    const isProposing = !isGirl && emote === 'propose' && !isSitting;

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
    const armSwing = -Math.sin(ph) * swingAmp * 0.78 * moveBlend;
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
      } else if (isProposing) {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, 0.85, limbEase);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -0.95, limbEase);
      } else if (!isGrounded) {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -0.32, limbEase);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0.3, limbEase);
      } else {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, legSwing, limbEase);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -legSwing, limbEase);
      }
    }

    if (leftArmRef.current && rightArmRef.current) {
      let lRx = armSwing + Math.sin(t * 1.9) * 0.045;
      let rRx = -armSwing - Math.sin(t * 1.9) * 0.045;
      let lRz = 0.08;
      let rRz = -0.08;

      if (isSitting) {
        lRx = -0.5;
        rRx = -0.5;
        lRz = 0.14;
        rRz = -0.14;
      } else if (!isGrounded) {
        lRx = -0.82;
        rRx = -0.82;
        lRz = 0.28;
        rRz = -0.28;
      }

      if (isProposing) {
        lRx = -1.28;
        rRx = -1.28;
        lRz = 0.45;
        rRz = -0.45;
      } else {
        if (emote === 'wave') {
          rRx = -2.5;
          rRz = -0.35 + Math.sin(t * 11) * 0.36;
        } else if (emote === 'cheer' || emote === 'sparkle') {
          lRx = -2.35;
          rRx = -2.35;
          lRz = 0.26 + Math.sin(t * 9) * 0.14;
          rRz = -0.26 - Math.sin(t * 9) * 0.14;
        }

        // Romantic holding hands pose — inner arm extends cleanly fingertip-to-fingertip toward partner!
        if (holdHandArm === 'left') {
          lRx = -0.2 + Math.sin(ph) * 0.05 * moveBlend;
          lRz = -0.58;
        } else if (holdHandArm === 'right') {
          rRx = -0.2 + Math.sin(ph) * 0.05 * moveBlend;
          rRz = 0.58;
        }
      }

      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, lRx, limbEase);
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, rRx, limbEase);
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, lRz, limbEase);
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, rRz, limbEase);
    }

    if (bodyRef.current) {
      const cheerBounce = emote === 'cheer' ? Math.abs(Math.sin(t * 9.5)) * 0.22 : 0;
      const walkBob = Math.abs(Math.sin(ph)) * (isRunning ? 0.1 : 0.048) * moveBlend;
      const idleBreath = Math.sin(t * 2.1) * 0.016 * (1 - moveBlend);
      const sitDrop = isSitting ? -0.14 : isProposing ? -0.26 : 0;
      const bodyEase = 1 - Math.exp(-11 * dt);
      bodyRef.current.position.y = THREE.MathUtils.lerp(
        bodyRef.current.position.y,
        sitDrop + walkBob + idleBreath + cheerBounce,
        bodyEase,
      );
      const targetLean = isSitting
        ? isGirl
          ? -0.03
          : -0.05
        : isProposing
          ? 0.14
          : isRunning
            ? 0.16 * moveBlend
            : 0.055 * moveBlend;
      bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, targetLean, bodyEase);
      const sitSway = isSitting && isGirl ? Math.sin(t * 1.35) * 0.032 : Math.sin(t * 1.1) * 0.016;
      bodyRef.current.rotation.z = isSitting ? sitSway : Math.sin(ph) * 0.032 * moveBlend;
    }

    if (headRef.current) {
      const idleTurn = (1 - moveBlend) * Math.sin(t * 0.85) * 0.12;
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, idleTurn, 1 - Math.exp(-6 * dt));
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        isProposing ? -0.16 : 0,
        limbEase,
      );
      headRef.current.rotation.z = isSitting && isGirl ? Math.sin(t * 1.35) * 0.04 : 0;
    }

    ringScaleRef.current = THREE.MathUtils.lerp(
      ringScaleRef.current,
      isProposing ? 1 : 0,
      1 - Math.exp(-12 * dt),
    );
    if (ringBoxRef.current) {
      ringBoxRef.current.visible = ringScaleRef.current > 0.03;
      const pulse = 1 + Math.sin(t * 4.5) * 0.035;
      ringBoxRef.current.scale.setScalar(ringScaleRef.current * pulse);
    }

    if (scarfTailRef.current) {
      const flutter = Math.sin(t * (isRunning ? 12 : 4.2)) * (isRunning ? 0.22 : 0.08);
      scarfTailRef.current.rotation.x = 0.2 + moveBlend * (isRunning ? 0.58 : 0.3) + flutter;
    }

    if (ponytailRef.current) {
      const sway = Math.sin(t * (isRunning ? 11 : 3.0)) * (0.06 + moveBlend * 0.16);
      ponytailRef.current.rotation.x = 0.16 + moveBlend * 0.34 + sway * 0.5;
      ponytailRef.current.rotation.z = sway;
    }

    if (skirtRef.current) {
      skirtRef.current.rotation.z = Math.sin(ph) * 0.05 * moveBlend + (isSitting && isGirl ? Math.sin(t * 2.7) * 0.025 : 0);
    }

    if (lanternRef.current) {
      lanternRef.current.rotation.z = Math.sin(t * 3.1) * (0.07 + moveBlend * 0.12);
    }
  });

  // Model faces local +Z
  return (
    <group name="player-model" scale={isGirl ? 0.96 : 1.0}>
      <group ref={bodyRef}>
        {/* === Torso: Sculpted Tapered Jacket / Cardigan === */}
        {isGirl ? (
          <group position={[0, 0.95, 0]}>
            {/* Cropped fitted cardigan body */}
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.21, 0.24, 0.52, 10]} />
              <meshStandardMaterial color={jacketColor} flatShading roughness={0.78} />
            </mesh>
            {/* Soft cream blouse front panel */}
            <mesh position={[0, 0.02, 0.16]}>
              <boxGeometry args={[0.14, 0.48, 0.1]} />
              <meshStandardMaterial color={PALETTE.wallCream} roughness={0.86} />
            </mesh>
            {/* Tiny golden clasp buttons */}
            {[0.12, -0.02, -0.14].map((by, i) => (
              <mesh key={i} position={[0, by, 0.215]}>
                <sphereGeometry args={[0.02, 6, 6]} />
                <meshStandardMaterial color={BRASS} metalness={0.65} roughness={0.3} />
              </mesh>
            ))}
          </group>
        ) : (
          <group position={[0, 0.96, 0]}>
            {/* Sculpted cozy bomber jacket */}
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[0.27, 0.25, 0.56, 10]} />
              <meshStandardMaterial color={jacketColor} flatShading roughness={0.8} />
            </mesh>
            {/* Cream henley shirt front peek */}
            <mesh position={[0, 0.03, 0.19]}>
              <boxGeometry args={[0.15, 0.49, 0.1]} />
              <meshStandardMaterial color={PALETTE.wallCream} roughness={0.86} />
            </mesh>
            {/* Jacket hem cuff */}
            <mesh position={[0, -0.27, 0]}>
              <cylinderGeometry args={[0.265, 0.25, 0.08, 10]} />
              <meshStandardMaterial color={PALETTE.wallCream} flatShading roughness={0.86} />
            </mesh>
            {/* Brass jacket snaps */}
            {[0.12, -0.04].map((by, i) => (
              <mesh key={i} position={[-0.09, by, 0.22]}>
                <sphereGeometry args={[0.02, 6, 6]} />
                <meshStandardMaterial color={BRASS} metalness={0.65} roughness={0.3} />
              </mesh>
            ))}
          </group>
        )}

        {/* === Girl Flared Pleated Skirt with Gold Belt & Bow === */}
        {isGirl && (
          <group ref={skirtRef} position={[0, 0.69, 0]}>
            {/* Gold waist ribbon belt */}
            <mesh position={[0, 0.01, 0]}>
              <cylinderGeometry args={[0.245, 0.255, 0.065, 10]} />
              <meshStandardMaterial color={BRASS} roughness={0.48} metalness={0.35} />
            </mesh>
            {/* Flared bell skirt */}
            <mesh position={[0, -0.15, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.23, 0.43, 0.34, 12]} />
              <meshStandardMaterial color={jacketColor} flatShading roughness={0.84} />
            </mesh>
            {/* Scalloped cream lace trim hem */}
            <mesh position={[0, -0.32, 0]}>
              <cylinderGeometry args={[0.415, 0.445, 0.055, 12]} />
              <meshStandardMaterial color={PALETTE.wallCream} flatShading roughness={0.9} />
            </mesh>
            {/* Tiny front ribbon bow on waist */}
            <group position={[0, 0.01, 0.24]}>
              <mesh position={[-0.045, 0, 0]} rotation={[0, 0, 0.3]}>
                <sphereGeometry args={[0.042, 6, 6]} />
                <meshStandardMaterial color={BOW_PINK} />
              </mesh>
              <mesh position={[0.045, 0, 0]} rotation={[0, 0, -0.3]}>
                <sphereGeometry args={[0.042, 6, 6]} />
                <meshStandardMaterial color={BOW_PINK} />
              </mesh>
            </group>
          </group>
        )}

        {/* === Cozy Chunky Knit Golden Scarf === */}
        <group position={[0, 1.24, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[isGirl ? 0.19 : 0.21, 0.068, 7, 12]} />
            <meshStandardMaterial color={PALETTE.playerScarf} flatShading roughness={0.9} />
          </mesh>
          <group ref={scarfTailRef} position={[0.14, -0.02, -0.16]} rotation={[0.2, 0, -0.1]}>
            <mesh position={[0, -0.18, 0]} castShadow>
              <boxGeometry args={[0.12, 0.38, 0.055]} />
              <meshStandardMaterial color={PALETTE.playerScarf} flatShading roughness={0.9} />
            </mesh>
            {/* Soft cream fringe tip */}
            <mesh position={[0, -0.38, 0]}>
              <boxGeometry args={[0.13, 0.05, 0.06]} />
              <meshStandardMaterial color={PALETTE.wallCream} />
            </mesh>
          </group>
        </group>

        {/* === Rounded Adventurer Backpack + Detailed Mini Brass Lantern === */}
        <group position={[0, 0.96, isGirl ? -0.22 : -0.25]} scale={isGirl ? 0.84 : 0.96}>
          {/* Main soft rounded pack */}
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.42, 0.2]} />
            <meshStandardMaterial color={isGirl ? '#c97b84' : PALETTE.playerPack} flatShading roughness={0.86} />
          </mesh>
          {/* Curved top flap */}
          <mesh position={[0, 0.18, -0.01]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.105, 0.105, 0.4, 8]} />
            <meshStandardMaterial color={LEATHER_STRAP} flatShading roughness={0.82} />
          </mesh>
          {/* Leather twin straps & brass buckles */}
          {[-0.1, 0.1].map((sx, i) => (
            <group key={i} position={[sx, 0.04, -0.105]}>
              <mesh>
                <boxGeometry args={[0.045, 0.24, 0.025]} />
                <meshStandardMaterial color={LEATHER_STRAP} />
              </mesh>
              <mesh position={[0, -0.08, -0.012]}>
                <boxGeometry args={[0.058, 0.045, 0.02]} />
                <meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.3} />
              </mesh>
            </group>
          ))}
          {/* Rolled travel blanket strapped on top */}
          <mesh position={[0, 0.29, -0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.068, 0.068, 0.36, 8]} />
            <meshStandardMaterial color={isGirl ? '#f2d9b8' : '#d8c3a2'} flatShading />
          </mesh>
          {/* Swinging caged mini brass lantern */}
          <group ref={lanternRef} position={[-0.17, -0.06, -0.14]}>
            <mesh position={[0, -0.05, 0]}>
              <cylinderGeometry args={[0.058, 0.068, 0.03, 6]} />
              <meshStandardMaterial color={SOLE_DARK} metalness={0.4} roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.12, 0]}>
              <octahedronGeometry args={[0.068, 0]} />
              <meshBasicMaterial color={PALETTE.warmBulb} fog={false} />
            </mesh>
            <mesh position={[0, -0.19, 0]}>
              <cylinderGeometry args={[0.064, 0.055, 0.03, 6]} />
              <meshStandardMaterial color={SOLE_DARK} metalness={0.4} roughness={0.5} />
            </mesh>
            <sprite position={[0, -0.12, 0]} scale={[0.88, 0.88, 1]}>
              <spriteMaterial
                map={lanternGlowTex}
                transparent
                opacity={0.42}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
            {!animRef && (
              <pointLight position={[-0.08, -0.12, -0.35]} color="#ffd080" intensity={0.62} distance={5.0} decay={2} />
            )}
          </group>
        </group>

        {/* === Head: Soft Rounded Chibi Silhouette + Expressive Face + Detailed Hair === */}
        <group ref={headRef} position={[0, 1.56, 0]}>
          {/* Smooth rounded stylized head */}
          <mesh castShadow scale={[1.04, 0.98, 0.96]}>
            <sphereGeometry args={[0.265, 14, 12]} />
            <meshStandardMaterial color={PALETTE.playerSkin} roughness={0.78} />
          </mesh>

          {/* Cute little side ears */}
          {[-0.255, 0.255].map((ex, i) => (
            <mesh key={i} position={[ex, -0.02, -0.01]} scale={[0.55, 0.8, 0.6]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <meshStandardMaterial color={PALETTE.playerSkin} roughness={0.8} />
            </mesh>
          ))}

          {/* Tiny button nose */}
          <mesh position={[0, -0.038, 0.246]}>
            <sphereGeometry args={[0.024, 6, 6]} />
            <meshStandardMaterial color="#e6b095" roughness={0.85} />
          </mesh>

          {/* Expressive glossy eyes with sparkling white catchlights */}
          {[-0.095, 0.095].map((ex, i) => (
            <group key={i} position={[ex, 0.006, 0.232]}>
              <mesh scale={[1, isGirl ? 1.24 : 1.08, 0.55]}>
                <sphereGeometry args={[0.036, 8, 8]} />
                <meshBasicMaterial color="#1f1a24" />
              </mesh>
              {/* Primary bright eye glint */}
              <mesh position={[0.012, 0.018, 0.016]}>
                <sphereGeometry args={[0.012, 6, 6]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
              {/* Secondary soft micro glint (girl) */}
              {isGirl && (
                <mesh position={[-0.012, -0.014, 0.015]}>
                  <sphereGeometry args={[0.007, 5, 5]} />
                  <meshBasicMaterial color="#ffd9e6" />
                </mesh>
              )}
              {/* Delicate eyebrows */}
              <mesh position={[0, isGirl ? 0.068 : 0.06, -0.008]} rotation={[0, 0, i === 0 ? 0.1 : -0.1]}>
                <boxGeometry args={[0.062, isGirl ? 0.012 : 0.018, 0.012]} />
                <meshBasicMaterial color={isGirl ? HAIR_GIRL : HAIR_BOY} />
              </mesh>
            </group>
          ))}

          {/* Soft rosy cheeks */}
          {[-0.148, 0.148].map((cx, i) => (
            <mesh key={i} position={[cx, -0.056, 0.215]} scale={[1.35, 0.72, 0.4]}>
              <sphereGeometry args={[0.032, 8, 8]} />
              <meshBasicMaterial color={isGirl ? '#f599aa' : '#ec9c94'} transparent opacity={0.62} />
            </mesh>
          ))}

          {/* Gentle warm smile */}
          <mesh position={[0, -0.088, 0.232]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.038, 0.008, 6, 10, Math.PI]} />
            <meshBasicMaterial color="#6e3b3b" />
          </mesh>

          {/* === Detailed Hairstyles === */}
          {isGirl ? (
            <group name="girl-hair">
              {/* Soft sculpted chestnut crown cap */}
              <mesh position={[0, 0.06, -0.03]} scale={[1.08, 0.96, 1.04]} castShadow>
                <sphereGeometry args={[0.27, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
                <meshStandardMaterial color={HAIR_GIRL} flatShading roughness={0.82} />
              </mesh>
              {/* Soft swept front bangs */}
              <mesh position={[-0.11, 0.16, 0.2]} rotation={[0.28, -0.2, 0.22]} castShadow>
                <boxGeometry args={[0.19, 0.095, 0.09]} />
                <meshStandardMaterial color={HAIR_GIRL_HI} flatShading />
              </mesh>
              <mesh position={[0.1, 0.16, 0.2]} rotation={[0.28, 0.22, -0.24]} castShadow>
                <boxGeometry args={[0.19, 0.095, 0.09]} />
                <meshStandardMaterial color={HAIR_GIRL} flatShading />
              </mesh>
              {/* Face-framing curved side locks */}
              {[-0.25, 0.25].map((sx, i) => (
                <mesh key={i} position={[sx, -0.04, 0.09]} rotation={[0.1, 0, i === 0 ? 0.12 : -0.12]} castShadow>
                  <capsuleGeometry args={[0.055, 0.22, 4, 6]} />
                  <meshStandardMaterial color={HAIR_GIRL} flatShading />
                </mesh>
              ))}
              {/* Full rounded back hair */}
              <mesh position={[0, -0.02, -0.19]} scale={[1.1, 1.05, 0.72]} castShadow>
                <sphereGeometry args={[0.24, 10, 8]} />
                <meshStandardMaterial color={HAIR_GIRL} flatShading />
              </mesh>
              {/* Lush swaying ponytail + sculpted pink & gold bow */}
              <group ref={ponytailRef} position={[0, 0.12, -0.27]}>
                {/* Bow knot */}
                <mesh position={[0, 0.03, -0.02]}>
                  <sphereGeometry args={[0.048, 8, 8]} />
                  <meshStandardMaterial color={BRASS} metalness={0.45} roughness={0.35} />
                </mesh>
                {/* Left & right pleated bow loops */}
                <mesh position={[-0.11, 0.04, -0.02]} rotation={[0, 0.15, 0.22]} scale={[1.3, 0.78, 0.55]}>
                  <sphereGeometry args={[0.078, 8, 8]} />
                  <meshStandardMaterial color={BOW_PINK} flatShading />
                </mesh>
                <mesh position={[0.11, 0.04, -0.02]} rotation={[0, -0.15, -0.22]} scale={[1.3, 0.78, 0.55]}>
                  <sphereGeometry args={[0.078, 8, 8]} />
                  <meshStandardMaterial color={BOW_PINK} flatShading />
                </mesh>
                {/* Fluttering ribbon tails */}
                <mesh position={[-0.06, -0.07, -0.035]} rotation={[0.15, 0, 0.22]}>
                  <boxGeometry args={[0.055, 0.18, 0.02]} />
                  <meshStandardMaterial color={BOW_DARK} flatShading />
                </mesh>
                <mesh position={[0.06, -0.07, -0.035]} rotation={[0.15, 0, -0.22]}>
                  <boxGeometry args={[0.055, 0.18, 0.02]} />
                  <meshStandardMaterial color={BOW_DARK} flatShading />
                </mesh>
                {/* Teardrop swaying ponytail volume */}
                <mesh position={[0, -0.18, -0.08]} castShadow>
                  <capsuleGeometry args={[0.115, 0.26, 5, 8]} />
                  <meshStandardMaterial color={HAIR_GIRL} flatShading roughness={0.82} />
                </mesh>
                <mesh position={[0, -0.34, -0.11]} rotation={[0.25, 0, 0]}>
                  <coneGeometry args={[0.09, 0.18, 7]} />
                  <meshStandardMaterial color={HAIR_GIRL_HI} flatShading />
                </mesh>
              </group>
            </group>
          ) : (
            <group name="boy-hair">
              {/* Sculpted layered dark hair dome */}
              <mesh position={[0, 0.07, -0.02]} scale={[1.06, 0.94, 1.03]} castShadow>
                <sphereGeometry args={[0.268, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
                <meshStandardMaterial color={HAIR_BOY} flatShading roughness={0.84} />
              </mesh>
              {/* Back hair taper */}
              <mesh position={[0, -0.01, -0.19]} scale={[1.04, 0.9, 0.65]} castShadow>
                <sphereGeometry args={[0.22, 10, 8]} />
                <meshStandardMaterial color={HAIR_BOY} flatShading />
              </mesh>
              {/* Dynamic windswept front fringe tufts */}
              <mesh position={[-0.09, 0.18, 0.19]} rotation={[0.42, -0.25, 0.28]} castShadow>
                <coneGeometry args={[0.09, 0.22, 6]} />
                <meshStandardMaterial color={HAIR_BOY_HI} flatShading />
              </mesh>
              <mesh position={[0.08, 0.2, 0.18]} rotation={[0.38, 0.22, -0.32]} castShadow>
                <coneGeometry args={[0.095, 0.24, 6]} />
                <meshStandardMaterial color={HAIR_BOY} flatShading />
              </mesh>
              {/* Playful top cowlick tuft */}
              <mesh position={[0.03, 0.32, 0.02]} rotation={[0.2, 0.3, -0.42]} castShadow>
                <coneGeometry args={[0.075, 0.2, 6]} />
                <meshStandardMaterial color={HAIR_BOY_HI} flatShading />
              </mesh>
            </group>
          )}
        </group>

        {/* === Arms: Rounded Tapered Sleeves + Cream Cuffs + Cute Rounded Hands === */}
        <group ref={leftArmRef} position={[isGirl ? -0.26 : -0.29, 1.16, 0]}>
          {/* Shoulder puff */}
          <mesh position={[0, -0.02, 0]} castShadow>
            <sphereGeometry args={[isGirl ? 0.082 : 0.092, 8, 8]} />
            <meshStandardMaterial color={jacketColor} flatShading />
          </mesh>
          {/* Tapered sleeve */}
          <mesh position={[0, -0.2, 0]} castShadow>
            <cylinderGeometry args={[isGirl ? 0.068 : 0.082, isGirl ? 0.06 : 0.074, 0.36, 8]} />
            <meshStandardMaterial color={jacketColor} flatShading />
          </mesh>
          {/* Cream wrist cuff */}
          <mesh position={[0, -0.37, 0]}>
            <cylinderGeometry args={[isGirl ? 0.066 : 0.078, isGirl ? 0.066 : 0.078, 0.055, 8]} />
            <meshStandardMaterial color={PALETTE.wallCream} flatShading />
          </mesh>
          {/* Rounded hand */}
          <mesh position={[0, -0.44, 0]}>
            <sphereGeometry args={[isGirl ? 0.064 : 0.072, 8, 8]} />
            <meshStandardMaterial color={PALETTE.playerSkin} roughness={0.8} />
          </mesh>
        </group>

        <group ref={rightArmRef} position={[isGirl ? 0.26 : 0.29, 1.16, 0]}>
          <mesh position={[0, -0.02, 0]} castShadow>
            <sphereGeometry args={[isGirl ? 0.082 : 0.092, 8, 8]} />
            <meshStandardMaterial color={jacketColor} flatShading />
          </mesh>
          <mesh position={[0, -0.2, 0]} castShadow>
            <cylinderGeometry args={[isGirl ? 0.068 : 0.082, isGirl ? 0.06 : 0.074, 0.36, 8]} />
            <meshStandardMaterial color={jacketColor} flatShading />
          </mesh>
          <mesh position={[0, -0.37, 0]}>
            <cylinderGeometry args={[isGirl ? 0.066 : 0.078, isGirl ? 0.066 : 0.078, 0.055, 8]} />
            <meshStandardMaterial color={PALETTE.wallCream} flatShading />
          </mesh>
          <mesh position={[0, -0.44, 0]}>
            <sphereGeometry args={[isGirl ? 0.064 : 0.072, 8, 8]} />
            <meshStandardMaterial color={PALETTE.playerSkin} roughness={0.8} />
          </mesh>
        </group>

        {/* === Hidden Boy-Only Proposal Ring Box (held forward between hands) === */}
        {!isGirl && (
          <group ref={ringBoxRef} position={[0, 1.05, 0.45]} visible={false}>
            {/* Crimson velvet lower case */}
            <mesh castShadow>
              <boxGeometry args={[0.18, 0.08, 0.16]} />
              <meshStandardMaterial color="#8e1b3a" roughness={0.65} />
            </mesh>
            {/* Gold rim trim */}
            <mesh position={[0, 0.034, 0]}>
              <boxGeometry args={[0.19, 0.016, 0.17]} />
              <meshStandardMaterial color={BRASS} metalness={0.7} roughness={0.28} />
            </mesh>
            {/* Cream satin cushion */}
            <mesh position={[0, 0.038, 0]}>
              <boxGeometry args={[0.145, 0.02, 0.125]} />
              <meshStandardMaterial color="#fff6ea" roughness={0.85} />
            </mesh>
            {/* Hinged open velvet lid with silk lining */}
            <group position={[0, 0.04, -0.075]} rotation={[-1.95, 0, 0]}>
              <mesh position={[0, 0.018, 0.075]} castShadow>
                <boxGeometry args={[0.18, 0.034, 0.16]} />
                <meshStandardMaterial color="#8e1b3a" roughness={0.65} />
              </mesh>
              <mesh position={[0, 0.002, 0.075]}>
                <boxGeometry args={[0.15, 0.008, 0.13]} />
                <meshStandardMaterial color="#fff6ea" roughness={0.85} />
              </mesh>
            </group>
            {/* Gold ring band & sparkling diamond */}
            <mesh position={[0, 0.068, 0.01]}>
              <torusGeometry args={[0.03, 0.0075, 8, 16]} />
              <meshStandardMaterial color="#ffd76a" metalness={0.78} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.104, 0.01]}>
              <octahedronGeometry args={[0.023, 0]} />
              <meshStandardMaterial
                color="#eefaff"
                emissive="#bce8ff"
                emissiveIntensity={0.95}
                roughness={0.1}
                metalness={0.2}
              />
            </mesh>
            <sprite position={[0, 0.106, 0.01]} scale={[0.34, 0.34, 1]}>
              <spriteMaterial
                map={lanternGlowTex}
                color="#d8f4ff"
                transparent
                opacity={0.75}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          </group>
        )}

        {/* === Legs: Tapered Trousers / Knee Socks + Detailed Boots === */}
        {[-1, 1].map((side) => {
          const isLeft = side === -1;
          const x = side * (isGirl ? 0.125 : 0.145);
          return (
            <group
              key={side}
              ref={isLeft ? leftLegRef : rightLegRef}
              position={[x, 0.61, 0]}
            >
              {isGirl ? (
                <>
                  {/* Upper leg skin peek */}
                  <mesh position={[0, -0.14, 0]}>
                    <cylinderGeometry args={[0.072, 0.066, 0.24, 8]} />
                    <meshStandardMaterial color={PALETTE.playerSkin} roughness={0.8} />
                  </mesh>
                  {/* Cozy cream knee sock */}
                  <mesh position={[0, -0.33, 0]} castShadow>
                    <cylinderGeometry args={[0.072, 0.068, 0.2, 8]} />
                    <meshStandardMaterial color={SOCK_CREAM} flatShading />
                  </mesh>
                  {/* Cute ankle boot with sole & cream toe trim */}
                  <mesh position={[0, -0.49, 0.035]} castShadow>
                    <boxGeometry args={[0.145, 0.13, 0.23]} />
                    <meshStandardMaterial color="#6e3f44" flatShading />
                  </mesh>
                  <mesh position={[0, -0.555, 0.038]}>
                    <boxGeometry args={[0.155, 0.04, 0.25]} />
                    <meshStandardMaterial color={SOLE_DARK} />
                  </mesh>
                </>
              ) : (
                <>
                  {/* Tapered cuffed trousers */}
                  <mesh position={[0, -0.22, 0]} castShadow>
                    <cylinderGeometry args={[0.095, 0.084, 0.42, 8]} />
                    <meshStandardMaterial color={PALETTE.playerPants} flatShading />
                  </mesh>
                  {/* Rolled cuff ring */}
                  <mesh position={[0, -0.4, 0]}>
                    <cylinderGeometry args={[0.092, 0.092, 0.06, 8]} />
                    <meshStandardMaterial color="#4c6082" flatShading />
                  </mesh>
                  {/* Detailed explorer boot with sole */}
                  <mesh position={[0, -0.49, 0.04]} castShadow>
                    <boxGeometry args={[0.175, 0.135, 0.26]} />
                    <meshStandardMaterial color={PALETTE.playerBoots} flatShading />
                  </mesh>
                  <mesh position={[0, -0.555, 0.042]}>
                    <boxGeometry args={[0.185, 0.04, 0.28]} />
                    <meshStandardMaterial color={SOLE_DARK} />
                  </mesh>
                </>
              )}
            </group>
          );
        })}
      </group>
    </group>
  );
}
