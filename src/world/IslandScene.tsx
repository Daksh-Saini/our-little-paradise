import { lazy, Suspense, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { LIGHTING, PALETTE } from '../config/theme';
import type { BiomeType } from '../types/world';
import { FollowCamera } from '../camera/FollowCamera';
import { RemotePlayers } from '../multiplayer/RemotePlayers';
import type { AvatarType } from '../multiplayer/types';
import { Player, type InteractPrompt } from '../player/Player';
import { SkyDome } from './SkyDome';
import { Ocean } from './Ocean';
import { Terrain } from './Terrain';
import { Atmosphere } from './Atmosphere';
import { Fireworks } from './Fireworks';
import { ClockTower } from './structures/ClockTower';
import { PhotoBoothKiosk } from './structures/PhotoBoothKiosk';

// Lazy-load heavier world chunks so initial frame mounts fast and scales cleanly for future GLB assets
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
  onFireworksChange?: (active: boolean) => void;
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
  onFireworksChange,
  onFpsSample,
}: IslandSceneProps): React.ReactElement {
  const readySentRef = useRef(false);
  const fpsAccRef = useRef({ frames: 0, elapsed: 0 });

  useEffect(() => {
    // Allow React to finish painting lazy chunks; fallback safety call if frame callback delayed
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
      {/* Seamless night twilight sky background & exponential-like linear distance fog */}
      <color attach="background" args={[PALETTE.fogColor]} />
      <fog attach="fog" args={[PALETTE.fogColor, LIGHTING.fogNear, LIGHTING.fogFar]} />

      {/* Cinematic Three-Point Moonlight + Cool Fill + Warm Island Practical Contrast */}
      <hemisphereLight args={[LIGHTING.hemiSky, LIGHTING.hemiGround, LIGHTING.hemiIntensity]} />
      <ambientLight color="#4f679c" intensity={0.44} />

      {/* Key directional moonlight aligned to visible Moon azimuth */}
      <directionalLight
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

      {/* Soft opposite sky bounce so South faces & character read clearly */}
      <directionalLight
        position={[LIGHTING.fillDirection[0], LIGHTING.fillDirection[1], LIGHTING.fillDirection[2]]}
        color={LIGHTING.fillColor}
        intensity={LIGHTING.fillIntensity}
      />

      {/* Core environment */}
      <SkyDome />
      <Ocean />
      <Terrain />
      <ClockTower />

      {/* Lazy-loaded rich environmental details */}
      <Suspense fallback={null}>
        <LazyBridgesAndPier />
        <LazyBuildings />
        <LazyProps />
        <PhotoBoothKiosk />
        <LazyVegetation />
        <Atmosphere />
      </Suspense>

      {/* Daily 12:00 AM (+ synced preview) fireworks over the lagoon */}
      <Fireworks onShowActiveChange={onFireworksChange} />

      {/* Third-person local player, remote friends & smooth orbit camera */}
      <Player
        jacketColor={playerColor}
        avatarType={avatarType}
        onBiomeChange={onBiomeChange}
        onMoveStateChange={onMoveStateChange}
        onInteractPromptChange={onInteractPromptChange}
        onOpenPhotoBooth={onOpenPhotoBooth}
        onHoldHands={onHoldHands}
        onReleaseHands={onReleaseHands}
      />
      <RemotePlayers />
      <FollowCamera />
    </>
  );
}
