import { useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { BiomeType, CameraMode } from './types/world';
import type { InteractPrompt } from './player/Player';
import { IslandScene } from './world/IslandScene';
import { useMultiplayer } from './multiplayer/useMultiplayer';
import { useSupabaseAuth } from './systems/useAuth';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { LoadingScreen } from './ui/LoadingScreen';
import { HUD } from './ui/HUD';
import { MultiplayerPanel } from './ui/MultiplayerPanel';
import { PhotoBoothModal } from './ui/PhotoBoothModal';
import { AccountModal } from './ui/AccountModal';
import { MobileControls } from './ui/MobileControls';

export function App(): React.ReactElement {
  const [sceneReady, setSceneReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [biome, setBiome] = useState<BiomeType>('sand');
  const [fps, setFps] = useState(60);
  const [isMoving, setIsMoving] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('follow');
  const [fireworksActive, setFireworksActive] = useState(false);
  const [interactPrompt, setInteractPrompt] = useState<InteractPrompt | null>(null);

  const mp = useMultiplayer();
  const auth = useSupabaseAuth();
  const [mpOpen, setMpOpen] = useState<boolean>(() => mp.openedFromInvite);
  const [photoBoothOpen, setPhotoBoothOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const handleMoveState = useCallback((moving: boolean, running: boolean) => {
    setIsMoving(moving);
    setIsRunning(running);
  }, []);

  const handleBiomeChange = useCallback((next: BiomeType) => {
    setBiome(next);
  }, []);

  const handleOpenPhotoBooth = useCallback(() => {
    setMpOpen(false);
    setAccountOpen(false);
    setPhotoBoothOpen(true);
  }, []);

  const handleOpenAccount = useCallback(() => {
    setMpOpen(false);
    setPhotoBoothOpen(false);
    setAccountOpen(true);
  }, []);

  useEffect(() => {
    const preventGesture = (e: Event) => e.preventDefault();
    document.addEventListener('gesturestart', preventGesture);
    return () => document.removeEventListener('gesturestart', preventGesture);
  }, []);

  return (
    <ErrorBoundary>
      <main className="app-shell">
        <div className="canvas-wrapper">
          <Canvas
            shadows="percentage"
            dpr={[1, 2]}
            camera={{ position: [0, 5.4, 29.2], fov: 53, near: 0.25, far: 300 }}
            gl={{
              antialias: true,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.18,
            }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              const onLost = (e: Event) => {
                e.preventDefault();
                setContextLost(true);
              };
              const onRestored = () => {
                setContextLost(false);
              };
              canvas.addEventListener('webglcontextlost', onLost, false);
              canvas.addEventListener('webglcontextrestored', onRestored, false);
            }}
          >
            <IslandScene
              onSceneReady={handleSceneReady}
              playerColor={mp.playerColor}
              avatarType={mp.avatarType}
              onBiomeChange={handleBiomeChange}
              onMoveStateChange={handleMoveState}
              onInteractPromptChange={setInteractPrompt}
              onOpenPhotoBooth={handleOpenPhotoBooth}
              onHoldHands={mp.requestHoldHands}
              onReleaseHands={mp.releaseHands}
              onFireworksChange={setFireworksActive}
              onFpsSample={setFps}
            />
          </Canvas>
        </div>

        {contextLost && (
          <div className="context-lost-banner" role="alert">
            Graphics context paused — restoring scene…
          </div>
        )}

        <HUD
          biome={biome}
          fps={fps}
          isMoving={isMoving}
          isRunning={isRunning}
          cameraMode={cameraMode}
          onCameraModeChange={setCameraMode}
          mpOpen={mpOpen}
          onToggleMp={() => {
            setPhotoBoothOpen(false);
            setAccountOpen(false);
            setMpOpen((prev) => !prev);
          }}
          mpStatus={mp.status}
          playerCount={mp.remotes.length + 1}
          fireworksActive={fireworksActive}
          onLaunchFireworks={() => mp.triggerFireworks(90)}
          onOpenPhotoBooth={handleOpenPhotoBooth}
          onOpenAccount={handleOpenAccount}
          signedIn={Boolean(auth.user)}
          interactPrompt={interactPrompt}
        />

        <MultiplayerPanel mp={mp} isOpen={mpOpen} onClose={() => setMpOpen(false)} />

        <PhotoBoothModal
          isOpen={photoBoothOpen}
          onClose={() => setPhotoBoothOpen(false)}
          mp={mp}
          auth={auth}
          onOpenAccount={handleOpenAccount}
        />

        <AccountModal
          isOpen={accountOpen}
          onClose={() => setAccountOpen(false)}
          auth={auth}
          displayName={mp.playerName}
        />

        <MobileControls />
        <LoadingScreen ready={sceneReady} />
      </main>
    </ErrorBoundary>
  );
}

export default App;
