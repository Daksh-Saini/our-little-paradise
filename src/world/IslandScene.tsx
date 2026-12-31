import { lazy, Suspense, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { LIGHTING, PALETTE } from '../config/theme';
import type { AvatarType, EmoteType } from '../multiplayer/types';
import { getEffectiveIstHour } from '../systems/istTime';
import { skyCycleState, updateSkyCycle } from '../systems/skyCycle';
import type { BiomeType } from '../types/world';
import { FollowCamera } from '../camera/FollowCamera';
import { RemotePlayers } from '../multiplayer/RemotePlayers';
import { Player, type InteractPrompt } from '../player/Player';
import { SkyDome } from './SkyDome';
import { Ocean } from './Ocean';
import { Terrain } from './Terrain';
import { Atmosphere } from './Atmosphere';
import { Fireworks } from './Fireworks';
import { ClockTower } from './structures/ClockTower';
import { PhotoBoothKiosk } from './structures/PhotoBoothKiosk';

const LazyBuildings = lazy(() =>
  import('./structures/Buildings').then((m) => ({ default: m.Buildings })),
);
const LazyBridgesAndPier = lazy(() =>
  import('./structures/BridgesAndPier').then((m) => ({ default: m.BridgesAndPier })),
);
const LazyProps = lazy(() =>
  import('./structures/Props').then((m) => ({ default: m.Props })),
);
const LazyVegetation = lazy(() =>
  import('./foliage/Vegetation').then((m) => ({ default: m.Vegetation })),
);

interface IslandSceneProps {
  onSceneReady: () => void;
  playerColor?: string;
  avatarType?: AvatarType;
  onBiomeChange?: (biome: BiomeType) => void;
  onMoveStateChange?: (moving: boolean, running: boolean) => void;
  onInteractPromptChange?: (prompt: InteractPrompt | null) => void;
  onOpenPhotoBooth?: () => void;
  onHoldHands?: (peerId: string) => void;
  onReleaseHands?: () => void;
  onSendEmote?: (type: EmoteType) => void;
  onFpsSample?: (fps: number) => void;
}

export function IslandScene({
  onSceneReady,
  playerColor,
  avatarType,
  onBiomeChange,
  onMoveStateChange,
  onInteractPromptChange,
  onOpenPhotoBooth,
  onHoldHands,
  onReleaseHands,
  onSendEmote,
  onFpsSample,
}: IslandSceneProps): React.ReactElement {
  const readySentRef = useRef(false);
  const fpsAccRef = useRef({ frames: 0, elapsed: 0 });

  const bgColorRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.Fog>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const ambRef = useRef<THREE.AmbientLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);

  useEffect(() => {
    // Initialize sky state immediately for current IST hour on first mount
    updateSkyCycle(getEffectiveIstHour());

    const timer = window.setTimeout(() => {
      if (!readySentRef.current) {
        readySentRef.current = true;
        onSceneReady();
      }
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [onSceneReady]);

  useFrame((_, delta) => {
    if (!readySentRef.current) {
      readySentRef.current = true;
      onSceneReady();
    }

    // Advance continuous IST Day/Night + Sunrise/Sunset/Moonrise lighting
    updateSkyCycle(getEffectiveIstHour());

    if (bgColorRef.current) bgColorRef.current.copy(skyCycleState.fog);
    if (fogRef.current) fogRef.current.color.copy(skyCycleState.fog);

    if (hemiRef.current) {
      hemiRef.current.color.copy(skyCycleState.hemiSky);
      hemiRef.current.groundColor.copy(skyCycleState.hemiGround);
      hemiRef.current.intensity = skyCycleState.hemiInt;
    }
    if (ambRef.current) {
      ambRef.current.intensity = skyCycleState.ambInt;
    }
    if (keyLightRef.current) {
      keyLightRef.current.position.copy(skyCycleState.keyLightDir).multiplyScalar(58);
      keyLightRef.current.color.copy(skyCycleState.keyColor);
      keyLightRef.current.intensity = skyCycleState.keyInt;
    }
    if (fillLightRef.current) {
      fillLightRef.current.color.copy(skyCycleState.fillColor);
      fillLightRef.current.intensity = skyCycleState.fillInt;
    }

    if (onFpsSample) {
      const acc = fpsAccRef.current;
      acc.frames += 1;
      acc.elapsed += delta;
      if (acc.elapsed >= 0.75) {
        onFpsSample(Math.round(acc.frames / acc.elapsed));
        acc.frames = 0;
        acc.elapsed = 0;
      }
    }
  });

  return (
    <>
      <color ref={bgColorRef} attach="background" args={[PALETTE.fogColor]} />
      <fog ref={fogRef} attach="fog" args={[PALETTE.fogColor, LIGHTING.fogNear, LIGHTING.fogFar]} />

      {/* Dynamic IST Sunrise / Day / Sunset / Moonlit Night Lighting */}
      <hemisphereLight ref={hemiRef} args={[LIGHTING.hemiSky, LIGHTING.hemiGround, LIGHTING.hemiIntensity]} />
      <ambientLight ref={ambRef} color="#6b7da8" intensity={0.44} />

      <directionalLight
        ref={keyLightRef}
        position={[LIGHTING.moonDirection[0], LIGHTING.moonDirection[1], LIGHTING.moonDirection[2]]}
        color={LIGHTING.moonColor}
        intensity={LIGHTING.moonIntensity}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-camera-near={5}
        shadow-camera-far={120}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
      />

      <directionalLight
        ref={fillLightRef}
        position={[LIGHTING.fillDirection[0], LIGHTING.fillDirection[1], LIGHTING.fillDirection[2]]}
        color={LIGHTING.fillColor}
        intensity={LIGHTING.fillIntensity}
      />

      <SkyDome />
      <Ocean />
      <Terrain />
      <ClockTower />

      <Suspense fallback={null}>
        <LazyBridgesAndPier />
        <LazyBuildings />
        <LazyProps />
        <PhotoBoothKiosk />
        <LazyVegetation />
        <Atmosphere />
      </Suspense>

      <Fireworks />

      <Player
        jacketColor={playerColor}
        avatarType={avatarType}
        onBiomeChange={onBiomeChange}
        onMoveStateChange={onMoveStateChange}
        onInteractPromptChange={onInteractPromptChange}
        onOpenPhotoBooth={onOpenPhotoBooth}
        onHoldHands={onHoldHands}
        onReleaseHands={onReleaseHands}
        onSendEmote={onSendEmote}
      />
      <RemotePlayers />
      <FollowCamera />
    </>
  );
}
