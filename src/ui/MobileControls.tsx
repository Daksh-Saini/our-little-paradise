import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Footprints } from 'lucide-react';
import { inputState } from './useInputStore';

const JOYSTICK_RADIUS = 46;

export function MobileControls(): React.ReactElement | null {
  const [isTouchUI, setIsTouchUI] = useState(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintLocked, setSprintLocked] = useState(false);

  const stickRef = useRef<HTMLDivElement>(null);
  const activeStickPointer = useRef<number | null>(null);
  const stickCenterRef = useRef({ x: 0, y: 0 });

  // Multi-touch camera orbit + pinch zoom state
  const touchPointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const prevPinchDistRef = useRef<number | null>(null);

  useEffect(() => {
    const checkTouch = () => {
      const hasCoarse = window.matchMedia('(pointer: coarse)').matches;
      const smallWidth = window.innerWidth <= 860;
      setIsTouchUI(hasCoarse || smallWidth || 'ontouchstart' in window && navigator.maxTouchPoints > 0);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  if (!isTouchUI) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - stickCenterRef.current.x;
    const dy = clientY - stickCenterRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOYSTICK_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const ox = Math.cos(angle) * clamped;
    const oy = Math.sin(angle) * clamped;
    setKnobOffset({ x: ox, y: oy });
    inputState.joystickX = ox / JOYSTICK_RADIUS;
    inputState.joystickY = oy / JOYSTICK_RADIUS;
    inputState.joystickSprint = clamped > JOYSTICK_RADIUS * 0.78;
  };

  const resetStick = () => {
    activeStickPointer.current = null;
    setKnobOffset({ x: 0, y: 0 });
    inputState.joystickX = 0;
    inputState.joystickY = 0;
    inputState.joystickSprint = false;
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = stickRef.current?.getBoundingClientRect();
    if (!rect) return;
    activeStickPointer.current = e.pointerId;
    stickCenterRef.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activeStickPointer.current) return;
    e.stopPropagation();
    updateStick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== activeStickPointer.current) return;
    e.stopPropagation();
    resetStick();
  };

  // Transparent background touch surface for camera look & pinch zoom
  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    touchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (touchPointersRef.current.size === 2) {
      const pts = Array.from(touchPointersRef.current.values());
      prevPinchDistRef.current = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = touchPointersRef.current.get(e.pointerId);
    if (!prev) return;

    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    touchPointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (touchPointersRef.current.size === 1) {
      inputState.pendingYawDelta += dx * 0.0068;
      inputState.pendingPitchDelta += dy * 0.0052;
    } else if (touchPointersRef.current.size === 2) {
      const pts = Array.from(touchPointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (prevPinchDistRef.current !== null) {
        inputState.pendingZoomDelta += (prevPinchDistRef.current - dist) * 0.032;
      }
      prevPinchDistRef.current = dist;
    }
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    touchPointersRef.current.delete(e.pointerId);
    if (touchPointersRef.current.size < 2) {
      prevPinchDistRef.current = null;
    }
  };

  const toggleSprint = () => {
    setSprintLocked((prev) => {
      const next = !prev;
      inputState.sprintPressed = next;
      return next;
    });
  };

  return (
    <div className="mobile-controls">
      {/* Touch look & pinch-zoom zone covering open canvas behind buttons */}
      <div
        className="mobile-look-zone"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        aria-hidden="true"
      />

      {/* Left Virtual Joystick */}
      <div
        ref={stickRef}
        className="virtual-joystick"
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickUp}
        onPointerCancel={handleStickUp}
        role="application"
        aria-label="Movement joystick"
      >
        <div
          className={`virtual-joystick-knob ${Math.hypot(knobOffset.x, knobOffset.y) > JOYSTICK_RADIUS * 0.78 ? 'is-sprinting' : ''}`}
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Right Action Buttons */}
      <div className="mobile-action-cluster">
        <button
          type="button"
          className={`mobile-action-btn ${sprintLocked ? 'is-active' : ''}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            toggleSprint();
          }}
          aria-label="Toggle run speed"
        >
          <Footprints size={20} />
        </button>

        <button
          type="button"
          className="mobile-action-btn mobile-action-btn--primary"
          onPointerDown={(e) => {
            e.stopPropagation();
            inputState.jumpQueued = true;
          }}
          aria-label="Hop"
        >
          <ArrowUp size={22} />
        </button>
      </div>
    </div>
  );
}
