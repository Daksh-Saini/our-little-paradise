/**
 * Zero-re-render mutable input state shared between keyboard listeners,
 * mobile virtual controls, the player controller, camera rig, fireworks, and photo booth.
 */
export interface SharedInputState {
  // Normalized horizontal movement intent (-1..1) from mobile joystick
  joystickX: number;
  joystickY: number;
  joystickSprint: boolean;

  // Toggleable / held actions
  sprintPressed: boolean;
  jumpQueued: boolean;
  resetCameraQueued: boolean;
  interactQueued: boolean;

  // Camera orbit deltas queued by touch right-side drag
  pendingYawDelta: number;
  pendingPitchDelta: number;
  pendingZoomDelta: number;

  // One-shot teleport target (e.g. jump near a friend on the island)
  teleportTarget: { x: number; z: number } | null;

  // Photo Booth couple framing override (set when Photo Booth modal is open)
  photoBoothActive: boolean;
  coupleFrameTarget: { x: number; y: number; z: number; distance: number; yaw: number } | null;
}

export const inputState: SharedInputState = {
  joystickX: 0,
  joystickY: 0,
  joystickSprint: false,
  sprintPressed: false,
  jumpQueued: false,
  resetCameraQueued: false,
  interactQueued: false,
  pendingYawDelta: 0,
  pendingPitchDelta: 0,
  pendingZoomDelta: 0,
  teleportTarget: null,
  photoBoothActive: false,
  coupleFrameTarget: null,
};

export interface PlayerTransformRef {
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  isRunning: boolean;
  isGrounded: boolean;
  isSitting: boolean;
  benchId: string | null;
  seatIndex: 0 | 1 | null;
}

export const playerTransform: PlayerTransformRef = {
  x: 0,
  y: 0.7,
  z: 16.5,
  rotY: Math.PI,
  speed: 0,
  isRunning: false,
  isGrounded: true,
  isSitting: false,
  benchId: null,
  seatIndex: null,
};

/** Optional global callback registered inside R3F Canvas to render + capture crisp WebGL PNG frames. */
export const canvasCaptureBridge: {
  captureDataUrl: (() => string | null) | null;
} = {
  captureDataUrl: null,
};

/** Shared fireworks trigger timestamp (ms epoch) for both daily 12 AM auto-show and manual synced launch. */
export const fireworksControl: {
  manualActiveUntil: number;
  forcePreview: boolean;
} = {
  manualActiveUntil: 0,
  forcePreview: false,
};
