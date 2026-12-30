import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { clamp, getTerrainHeight } from '../systems/islandMath';
import type { CameraMode } from '../types/world';
import { canvasCaptureBridge, inputState, playerTransform } from '../ui/useInputStore';

// Shared lightweight mutable camera rig state (read by Player & HUD without re-rendering React)
export const cameraRigState: {
  yaw: number;
  pitch: number;
  distance: number;
  mode: CameraMode;
  overviewAngle: number;
} = {
  yaw: 0.0, // South of player looking North (-Z) toward Clock Tower & Sun/Moon!
  pitch: 0.06,
  distance: 15.2,
  mode: 'follow',
  overviewAngle: 0.56,
};

export function FollowCamera(): null {
  const { camera, gl, scene } = useThree();

  // Register crisp snapshot capture bridge for the 2-player Photo Booth
  useEffect(() => {
    canvasCaptureBridge.captureDataUrl = () => {
      try {
        gl.render(scene, camera);
        return gl.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    };
    return () => {
      canvasCaptureBridge.captureDataUrl = null;
    };
  }, [gl, scene, camera]);
  const keysRef = useRef<Set<string>>(new Set());
  const smoothTarget = useRef(new THREE.Vector3(playerTransform.x, playerTransform.y + 4.1, playerTransform.z));
  const smoothPos = useRef(new THREE.Vector3(0, 5.5, 31.6));
  const desiredPos = useRef(new THREE.Vector3());
  const desiredTarget = useRef(new THREE.Vector3());
  const initializedRef = useRef(false);

  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastX: number;
    lastY: number;
  }>({ active: false, pointerId: null, lastX: 0, lastY: 0 });

  useEffect(() => {
    const dom = gl.domElement;

    const onPointerDown = (e: PointerEvent) => {
      // Only start mouse orbit from primary/right button on canvas itself
      if (e.pointerType === 'touch') return;
      if (e.button !== 0 && e.button !== 2) return;
      dragRef.current.active = true;
      dragRef.current.pointerId = e.pointerId;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragRef.current.active || e.pointerId !== dragRef.current.pointerId) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;

      cameraRigState.yaw -= dx * 0.0055;
      cameraRigState.pitch = clamp(cameraRigState.pitch + dy * 0.0045, 0.08, 1.02);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === dragRef.current.pointerId) {
        dragRef.current.active = false;
        dragRef.current.pointerId = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraRigState.distance = clamp(cameraRigState.distance + e.deltaY * 0.012, 5.4, 24.0);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        keysRef.current.clear();
        return;
      }
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // Apply queued touch drag & pinch deltas from MobileControls
    if (inputState.pendingYawDelta !== 0 || inputState.pendingPitchDelta !== 0) {
      cameraRigState.yaw -= inputState.pendingYawDelta;
      cameraRigState.pitch = clamp(cameraRigState.pitch + inputState.pendingPitchDelta, 0.08, 1.02);
      inputState.pendingYawDelta = 0;
      inputState.pendingPitchDelta = 0;
    }
    if (inputState.pendingZoomDelta !== 0) {
      cameraRigState.distance = clamp(cameraRigState.distance + inputState.pendingZoomDelta, 5.4, 24.0);
      inputState.pendingZoomDelta = 0;
    }

    // Keyboard gentle orbit keys (Q / E when not standing on an interactable)
    if (keysRef.current.has('KeyQ')) cameraRigState.yaw += dt * 1.45;
    if (keysRef.current.has('KeyE') && !inputState.interactQueued) cameraRigState.yaw -= dt * 1.45;

    // Reset camera behind player heading
    if (inputState.resetCameraQueued) {
      cameraRigState.mode = 'follow';
      cameraRigState.yaw = playerTransform.rotY - Math.PI;
      cameraRigState.pitch = 0.06;
      cameraRigState.distance = 15.2;
      inputState.resetCameraQueued = false;
    }

    if (inputState.coupleFrameTarget) {
      // Smooth front-facing portrait framing for the Photo Booth (eye-level on characters' faces!)
      const cf = inputState.coupleFrameTarget;
      const targetOffsetY = cf.targetOffsetY ?? 1.55;
      const camOffsetY = cf.camOffsetY ?? 2.35;
      desiredTarget.current.set(cf.x, cf.y + targetOffsetY, cf.z);
      desiredPos.current.set(
        cf.x + Math.sin(cf.yaw) * cf.distance,
        cf.y + camOffsetY,
        cf.z + Math.cos(cf.yaw) * cf.distance,
      );
      const groundAtCam = Math.max(0.25, getTerrainHeight(desiredPos.current.x, desiredPos.current.z));
      if (desiredPos.current.y < groundAtCam + 0.65) {
        desiredPos.current.y = groundAtCam + 0.65;
      }
    } else if (cameraRigState.mode === 'overview') {
      // Sweeping romantic postcard panorama framing the entire night island, pier, bridge, gazebo & lighthouse
      cameraRigState.overviewAngle += dt * 0.12;
      const a = cameraRigState.overviewAngle;
      const radius = 46;
      desiredPos.current.set(Math.sin(a) * radius + 3.5, 22.8, Math.cos(a) * radius + 4.5);
      desiredTarget.current.set(3.5, 3.6, 4.5);
    } else {
      const cosPitch = Math.cos(cameraRigState.pitch);
      const sinPitch = Math.sin(cameraRigState.pitch);
      const dist = cameraRigState.distance;

      // Focus slightly above player so the full Clock Tower Countdown Crown + spire + Sun/Moon fit cleanly!
      desiredTarget.current.set(
        playerTransform.x,
        playerTransform.y + 4.1,
        playerTransform.z,
      );
      desiredPos.current.set(
        desiredTarget.current.x + Math.sin(cameraRigState.yaw) * cosPitch * dist,
        desiredTarget.current.y + sinPitch * dist,
        desiredTarget.current.z + Math.cos(cameraRigState.yaw) * cosPitch * dist,
      );

      // Keep camera safely above ocean waves & terrain slopes
      const groundAtCam = Math.max(0.25, getTerrainHeight(desiredPos.current.x, desiredPos.current.z));
      if (desiredPos.current.y < groundAtCam + 1.35) {
        desiredPos.current.y = groundAtCam + 1.35;
      }
    }

    if (!initializedRef.current) {
      // Opening vista: gorgeous frame of player, pier, palm trees, Clock Tower, fairy lights & Moon!
      smoothTarget.current.copy(desiredTarget.current);
      smoothPos.current.copy(desiredPos.current);
      initializedRef.current = true;
    } else {
      const lerpAmt = 1 - Math.exp(-dt * (cameraRigState.mode === 'overview' ? 2.5 : 8.5));
      smoothTarget.current.lerp(desiredTarget.current, lerpAmt);
      smoothPos.current.lerp(desiredPos.current, lerpAmt);
    }

    camera.position.copy(smoothPos.current);
    camera.lookAt(smoothTarget.current);
  });

  return null;
}
