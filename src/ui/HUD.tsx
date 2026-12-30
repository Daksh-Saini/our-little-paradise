import { useEffect, useState } from 'react';
import {
  Camera,
  Cloud,
  Compass,
  Gauge,
  HelpCircle,
  Image as ImageIcon,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { BiomeType, CameraMode } from '../types/world';
import type { ConnectionStatus } from '../multiplayer/types';
import type { InteractPrompt } from '../player/Player';
import { ambientAudio } from '../systems/ambientAudio';
import {
  formatIstClock,
  formatNewYearCountdownIst,
  getEffectiveIstHour,
  getTimePhaseLabel,
  istClockControl,
} from '../systems/istTime';
import { cameraRigState } from '../camera/FollowCamera';
import { inputState } from './useInputStore';

interface HUDProps {
  biome: BiomeType;
  fps: number;
  isMoving: boolean;
  isRunning: boolean;
  onCameraModeChange: (mode: CameraMode) => void;
  cameraMode: CameraMode;
  mpOpen: boolean;
  onToggleMp: () => void;
  mpStatus: ConnectionStatus;
  playerCount: number;
  onOpenPhotoBooth: () => void;
  onOpenAccount: () => void;
  signedIn: boolean;
  interactPrompt: InteractPrompt | null;
}

const BIOME_LABELS: Record<BiomeType, string> = {
  'deep-ocean': 'Open Sea',
  shallow: 'Moonlit Shoreline',
  sand: 'Sandy Beach',
  grass: 'Island Meadows',
  rock: 'Lighthouse Cliff',
  path: 'Lantern Path',
  plaza: 'Clock Tower Plaza',
  bridge: 'Arched Footbridge',
  pier: 'Starlight Pier',
};

export function HUD({
  biome,
  fps,
  isMoving,
  isRunning,
  onCameraModeChange,
  cameraMode,
  mpOpen,
  onToggleMp,
  mpStatus,
  playerCount,
  onOpenPhotoBooth,
  onOpenAccount,
  signedIn,
  interactPrompt,
}: HUDProps): React.ReactElement {
  const [clockText, setClockText] = useState(() => formatIstClock());
  const [phaseLabel, setPhaseLabel] = useState(() => getTimePhaseLabel(getEffectiveIstHour()));
  const [isTimelapse, setIsTimelapse] = useState(false);
  const [countdownText, setCountdownText] = useState(() => formatNewYearCountdownIst().text);
  const [audioOn, setAudioOn] = useState(false);
  const [showFps, setShowFps] = useState(false);
  const [showHints, setShowHints] = useState(true);

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      setCountdownText(formatNewYearCountdownIst(now).text);
      setClockText(formatIstClock(now));
      setPhaseLabel(getTimePhaseLabel(getEffectiveIstHour(now)));
    };
    const id = window.setInterval(tick, isTimelapse ? 250 : 1000);
    return () => window.clearInterval(id);
  }, [isTimelapse]);

  const handleToggleTimelapse = () => {
    if (istClockControl.mode === 'live') {
      istClockControl.mode = 'timelapse';
      istClockControl.timelapseStartMs = Date.now();
      istClockControl.startHour = 5.2; // Begin right before sunrise!
      setIsTimelapse(true);
    } else {
      istClockControl.mode = 'live';
      setIsTimelapse(false);
    }
    const now = Date.now();
    setClockText(formatIstClock(now));
    setPhaseLabel(getTimePhaseLabel(getEffectiveIstHour(now)));
  };

  const handleToggleAudio = () => {
    const active = ambientAudio.toggle();
    setAudioOn(active);
  };

  const handleToggleOverview = () => {
    const next: CameraMode = cameraMode === 'overview' ? 'follow' : 'overview';
    cameraRigState.mode = next;
    onCameraModeChange(next);
  };

  const handleResetCamera = () => {
    cameraRigState.mode = 'follow';
    onCameraModeChange('follow');
    inputState.resetCameraQueued = true;
  };

  return (
    <div className="hud-layer" aria-label="Island controls overlay">
      {/* Top Bar */}
      <div className="hud-top">
        <div className="hud-left-col">
          <div className="glass-pill hud-brand">
            <div className="brand-dot" aria-hidden="true" />
            <div>
              <h1 className="brand-title">Our Little Paradise</h1>
              <p className="brand-subtitle">
                <Compass size={12} aria-hidden="true" />
                <span>{BIOME_LABELS[biome]}</span>
                <span className="hint-sep" aria-hidden="true">·</span>
                <span>{phaseLabel}</span>
                {isMoving && (
                  <span className="movement-chip">{isRunning ? 'Running' : 'Walking'}</span>
                )}
              </p>
            </div>
          </div>

          {/* Prominent New Year Countdown in exact DDd:HHh:MMm:SSs format (IST) — tucked left so center Clock Tower spire shines unobstructed */}
          <div className="glass-pill hud-countdown" aria-label="Countdown to New Year">
            <span className="hud-countdown-label">New Year</span>
            <span className="hud-countdown-value">{countdownText}</span>
          </div>
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className={`glass-pill hud-clock ${isTimelapse ? 'is-timelapse' : ''}`}
            onClick={handleToggleTimelapse}
            aria-label="IST time and day-night preview toggle"
            title={isTimelapse ? 'Click to return to Live IST time' : 'Live IST time — click to preview Sunrise / Sunset animation'}
          >
            {clockText}
          </button>

          {showFps && (
            <div className="glass-pill hud-fps" aria-label="Frames per second">
              {fps} FPS
            </div>
          )}

          <button
            type="button"
            className={`glass-icon-btn mp-hud-btn ${mpOpen || mpStatus === 'connected' ? 'is-active' : ''}`}
            onClick={onToggleMp}
            aria-label="Open multiplayer panel"
            title="Play together / Multiplayer"
          >
            <Users size={17} />
            {mpStatus === 'connected' && <span className="mp-hud-dot" aria-hidden="true" />}
            {mpStatus === 'connected' && (
              <span className="mp-hud-count">{playerCount}</span>
            )}
          </button>

          <button
            type="button"
            className="glass-icon-btn"
            onClick={onOpenPhotoBooth}
            aria-label="Open couple photo booth"
            title="Couple Photo Booth & Gallery"
          >
            <ImageIcon size={17} />
          </button>

          <button
            type="button"
            className={`glass-icon-btn mp-hud-btn ${signedIn ? 'is-active' : ''}`}
            onClick={onOpenAccount}
            aria-label="Open account and Supabase status"
            title={signedIn ? 'Signed in to Supabase' : 'Sign in / Supabase status'}
          >
            <Cloud size={17} />
            {signedIn && <span className="mp-hud-dot" aria-hidden="true" />}
          </button>

          <button
            type="button"
            className={`glass-icon-btn ${audioOn ? 'is-active' : ''}`}
            onClick={handleToggleAudio}
            aria-label={audioOn ? 'Mute ocean ambience' : 'Play ocean ambience'}
            title={audioOn ? 'Mute night ambience' : 'Play night ambience'}
          >
            {audioOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>

          <button
            type="button"
            className={`glass-icon-btn ${cameraMode === 'overview' ? 'is-active' : ''}`}
            onClick={handleToggleOverview}
            aria-label="Toggle scenic overview camera"
            title={cameraMode === 'overview' ? 'Back to third-person view' : 'Scenic island overview'}
          >
            <Camera size={17} />
          </button>

          <button
            type="button"
            className="glass-icon-btn"
            onClick={handleResetCamera}
            aria-label="Reset camera behind player"
            title="Reset camera (R)"
          >
            <RotateCcw size={17} />
          </button>

          <button
            type="button"
            className={`glass-icon-btn ${showFps ? 'is-active' : ''}`}
            onClick={() => setShowFps((prev) => !prev)}
            aria-label="Toggle FPS counter"
            title="Toggle FPS counter"
          >
            <Gauge size={17} />
          </button>

          <button
            type="button"
            className={`glass-icon-btn desktop-only ${showHints ? 'is-active' : ''}`}
            onClick={() => setShowHints((prev) => !prev)}
            aria-label="Toggle keyboard controls hint"
            title="Toggle controls hint"
          >
            <HelpCircle size={17} />
          </button>
        </div>
      </div>

      {/* Contextual Interaction Pill (Sit on Bench / Photo Booth / Hold Hands) */}
      {interactPrompt && (
        <div className="hud-interact-wrap">
          <button
            type="button"
            className="glass-pill hud-interact-btn"
            onClick={() => {
              if (interactPrompt.kind === 'photobooth') {
                onOpenPhotoBooth();
              } else {
                inputState.interactQueued = true;
              }
            }}
          >
            <kbd className="desktop-only">E</kbd>
            <span>{interactPrompt.label}</span>
          </button>
        </div>
      )}

      {/* Subtle Bottom Controls Hint (Desktop) */}
      {showHints && (
        <div className="hud-bottom desktop-only">
          <div className="glass-pill hud-hints">
            <span><kbd>WASD</kbd> Move</span>
            <span className="hint-sep" aria-hidden="true">·</span>
            <span><kbd>Shift</kbd> Run</span>
            <span className="hint-sep" aria-hidden="true">·</span>
            <span><kbd>Space</kbd> Hop</span>
            <span className="hint-sep" aria-hidden="true">·</span>
            <span><kbd>E</kbd> Sit / Booth / Hold</span>
            <span className="hint-sep" aria-hidden="true">·</span>
            <span>Drag Orbit</span>
            <span className="hint-sep" aria-hidden="true">·</span>
            <span><kbd>R</kbd> Reset</span>
          </div>
        </div>
      )}
    </div>
  );
}
