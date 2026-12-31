import { useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PHYSICS } from '../config/theme';
import { BENCHES, getBenchSeats, PHOTO_BOOTH_POS, SPAWN_POINT, type BenchSeatSlot } from '../config/worldLayout';
import { multiplayerStore } from '../multiplayer/multiplayerStore';
import { EMOTE_OPTIONS, type AvatarType, type EmoteType } from '../multiplayer/types';
import { resolvePlayerPosition } from '../systems/collision';
import { getBiome, getWalkableHeight } from '../systems/islandMath';
import type { BiomeType } from '../types/world';
import { inputState, playerTransform } from '../ui/useInputStore';
import { cameraRigState } from '../camera/FollowCamera';
import { PlayerModel, type PlayerAnimSample } from './PlayerModel';

export interface InteractPrompt {
  kind: 'sit' | 'stand' | 'photobooth' | 'hold' | 'release';
  label: string;
  peerId?: string;
}

const EMOTE_EMOJI_MAP: Record<EmoteType, string> = {
  ...(Object.fromEntries(EMOTE_OPTIONS.map((e) => [e.id, e.emoji])) as Record<EmoteType, string>),
  propose: '💍',
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

interface DustPuff {
  active: boolean;
  age: number;
  x: number;
  y: number;
  z: number;
}

const PUFF_COUNT = 10;

interface PlayerProps {
  jacketColor?: string;
  avatarType?: AvatarType;
  onBiomeChange?: (biome: BiomeType) => void;
  onMoveStateChange?: (moving: boolean, running: boolean) => void;
  onInteractPromptChange?: (prompt: InteractPrompt | null) => void;
  onOpenPhotoBooth?: () => void;
  onHoldHands?: (peerId: string) => void;
  onReleaseHands?: () => void;
  onSendEmote?: (type: EmoteType) => void;
}

function shortestAngleDelta(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export function Player({
  jacketColor,
  avatarType = 'boy',
  onBiomeChange,
  onMoveStateChange,
  onInteractPromptChange,
  onOpenPhotoBooth,
  onHoldHands,
  onReleaseHands,
  onSendEmote,
}: PlayerProps): React.ReactElement {
  const groupRef = useRef<THREE.Group>(null);
  const avatarTypeRef = useRef(avatarType);
  avatarTypeRef.current = avatarType;
  const onSendEmoteRef = useRef(onSendEmote);
  onSendEmoteRef.current = onSendEmote;
  const dustMeshRef = useRef<THREE.InstancedMesh>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const localAnimRef = useRef<PlayerAnimSample>({
    speed: 0,
    isRunning: false,
    isGrounded: true,
    isSitting: false,
    emote: null,
  });
  const [localOverlay, setLocalOverlay] = useState<{ emote: EmoteType | null; bubble: string | null }>({
    emote: null,
    bubble: null,
  });

  const physicsRef = useRef({
    x: SPAWN_POINT.x as number,
    y: getWalkableHeight(SPAWN_POINT.x, SPAWN_POINT.z),
    z: SPAWN_POINT.z as number,
    vx: 0,
    vz: 0,
    vy: 0,
    rotY: SPAWN_POINT.rotY as number,
    grounded: true,
    isSitting: false,
    benchId: null as string | null,
    seatIndex: null as 0 | 1 | null,
    standExit: null as { x: number; z: number } | null,
    promptKey: '',
    dustTimer: 0,
    lastBiome: 'sand' as BiomeType,
    lastMoving: false,
    lastRunning: false,
  });

  const puffsRef = useRef<DustPuff[]>(
    Array.from({ length: PUFF_COUNT }, () => ({ active: false, age: 0, x: 0, y: 0, z: 0 })),
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const startY = getWalkableHeight(SPAWN_POINT.x, SPAWN_POINT.z);
    playerTransform.x = SPAWN_POINT.x;
    playerTransform.y = startY;
    playerTransform.z = SPAWN_POINT.z;
    playerTransform.rotY = SPAWN_POINT.rotY;

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) {
        keysRef.current.clear();
        return;
      }
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      keysRef.current.add(code);
      if (code === 'Space' && physicsRef.current.grounded) {
        inputState.jumpQueued = true;
      }
      if (code === 'KeyR') {
        inputState.resetCameraQueued = true;
      }
      if (code === 'KeyF' || code === 'KeyE') {
        inputState.interactQueued = true;
      }
      // Hidden Boy-only proposal emote shortcut
      if (code === 'KeyP' && avatarTypeRef.current !== 'girl' && !physicsRef.current.isSitting) {
        onSendEmoteRef.current?.('propose');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = physicsRef.current;
    const keys = keysRef.current;

    // 0. Handle one-shot teleport near a multiplayer friend
    if (inputState.teleportTarget) {
      p.isSitting = false;
      p.benchId = null;
      p.seatIndex = null;
      p.vx = 0;
      p.vz = 0;
      p.x = inputState.teleportTarget.x;
      p.z = inputState.teleportTarget.z;
      p.y = getWalkableHeight(p.x, p.z);
      p.vy = 0;
      p.grounded = true;
      inputState.teleportTarget = null;
    }

    // 0b. Detect nearest 2-seat bench or Photo Booth kiosk
    let nearestSeat: BenchSeatSlot | null = null;
    let nearestSeatDist = 2.6;
    let partnerOnBenchName: string | null = null;

    if (!p.isSitting) {
      for (let i = 0; i < BENCHES.length; i++) {
        const b = BENCHES[i];
        const bDist = Math.hypot(p.x - b.x, p.z - b.z);
        if (bDist > 2.8) continue;
        const seats = getBenchSeats(b);
        // Check whether a remote friend already occupies either seat on this bench!
        const occupied = new Map<number, string>();
        for (const r of multiplayerStore.remotes.values()) {
          if (r.state.isSitting && r.state.benchId === b.id && r.state.seatIndex !== null && r.state.seatIndex !== undefined) {
            occupied.set(r.state.seatIndex, r.state.name);
          }
        }
        for (const seat of seats) {
          if (occupied.has(seat.seatIndex)) {
            partnerOnBenchName = occupied.get(seat.seatIndex) ?? null;
            continue;
          }
          const sd = Math.hypot(p.x - seat.x, p.z - seat.z);
          if (sd < nearestSeatDist) {
            nearestSeatDist = sd;
            nearestSeat = seat;
          }
        }
      }
    }

    const boothDist = Math.hypot(p.x - PHOTO_BOOTH_POS.x, p.z - PHOTO_BOOTH_POS.z);
    const nearBooth = !p.isSitting && boothDist < 3.6;

    // 0c. Detect nearest partner for Hold Hands interaction
    const handPartnerId = multiplayerStore.handHoldPartnerId;
    let nearestPeer: { id: string; name: string; dist: number } | null = null;
    if (!p.isSitting && !handPartnerId) {
      for (const r of multiplayerStore.remotes.values()) {
        const d = Math.hypot(p.x - r.state.x, p.z - r.state.z);
        if (d < 3.3 && (!nearestPeer || d < nearestPeer.dist)) {
          nearestPeer = { id: r.state.id, name: r.state.name, dist: d };
        }
      }
    }

    // Update contextual interaction prompt only on change
    let nextPrompt: InteractPrompt | null = null;
    if (p.isSitting) {
      nextPrompt = { kind: 'stand', label: 'Stand up' };
    } else if (handPartnerId) {
      nextPrompt = { kind: 'release', label: 'Let go of hands', peerId: handPartnerId };
    } else if (nearBooth && (!nearestSeat || boothDist < nearestSeatDist + 0.8)) {
      nextPrompt = { kind: 'photobooth', label: 'Photo Booth' };
    } else if (nearestSeat) {
      nextPrompt = {
        kind: 'sit',
        label: partnerOnBenchName ? `Sit beside ${partnerOnBenchName}` : 'Sit on bench',
      };
    } else if (nearestPeer) {
      nextPrompt = {
        kind: 'hold',
        label: `Hold hands with ${nearestPeer.name}`,
        peerId: nearestPeer.id,
      };
    }

    const nextPromptKey = nextPrompt ? `${nextPrompt.kind}:${nextPrompt.label}` : '';
    if (nextPromptKey !== p.promptKey) {
      p.promptKey = nextPromptKey;
      onInteractPromptChange?.(nextPrompt);
    }

    // Handle [E] / [F] / mobile button interaction
    if (inputState.interactQueued) {
      inputState.interactQueued = false;
      if (p.isSitting) {
        p.isSitting = false;
        p.benchId = null;
        p.seatIndex = null;
        if (p.standExit) {
          p.x = p.standExit.x;
          p.z = p.standExit.z;
          p.standExit = null;
        }
      } else if (nextPrompt?.kind === 'release') {
        onReleaseHands?.();
      } else if (nextPrompt?.kind === 'hold' && nextPrompt.peerId) {
        onHoldHands?.(nextPrompt.peerId);
      } else if (nextPrompt?.kind === 'photobooth') {
        onOpenPhotoBooth?.();
      } else if (nearestSeat) {
        p.standExit = { x: p.x, z: p.z };
        p.x = nearestSeat.x;
        p.z = nearestSeat.z;
        p.y = nearestSeat.y;
        p.rotY = nearestSeat.rotY;
        p.vx = 0;
        p.vz = 0;
        p.vy = 0;
        p.grounded = true;
        p.isSitting = true;
        p.benchId = nearestSeat.benchId;
        p.seatIndex = nearestSeat.seatIndex;
      }
    }

    // Update local floating emote / chat bubble safely without thrashing React
    const now = Date.now();
    const activeEmote =
      multiplayerStore.localEmote && multiplayerStore.localEmote.expiresAt > now
        ? multiplayerStore.localEmote.type
        : null;
    const activeBubble =
      multiplayerStore.localBubble && multiplayerStore.localBubble.expiresAt > now
        ? multiplayerStore.localBubble.text
        : null;
    if (localOverlay.emote !== activeEmote || localOverlay.bubble !== activeBubble) {
      setLocalOverlay({ emote: activeEmote, bubble: activeBubble });
    }

    // 1. Read combined keyboard + mobile joystick directional intent
    let inputX = inputState.joystickX;
    let inputZ = inputState.joystickY; // positive = down/back, negative = up/forward

    if (keys.has('KeyW') || keys.has('ArrowUp')) inputZ -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) inputZ += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) inputX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) inputX += 1;

    const inputMag = Math.hypot(inputX, inputZ);
    const hasInput = inputMag > 0.08;
    if (inputMag > 1) {
      inputX /= inputMag;
      inputZ /= inputMag;
    }

    // Moving or hopping stands you up gracefully from any bench
    if (p.isSitting && (hasInput || inputState.jumpQueued)) {
      p.isSitting = false;
      p.benchId = null;
      p.seatIndex = null;
      if (p.standExit) {
        p.x = p.standExit.x;
        p.z = p.standExit.z;
        p.standExit = null;
      }
    }

    // Pressing movement automatically switches back from cinematic overview to follow mode
    if (hasInput && cameraRigState.mode === 'overview') {
      cameraRigState.mode = 'follow';
    }

    // Freeze walking while the Photo Booth modal is framing a shot
    const frozenForBooth = inputState.photoBoothActive;

    // Keyboard sprint (Shift) or mobile outer-ring/button sprint
    const wantsRun =
      keys.has('ShiftLeft') ||
      keys.has('ShiftRight') ||
      inputState.sprintPressed ||
      inputState.joystickSprint;
    const moveSpeed = wantsRun ? PHYSICS.runSpeed : PHYSICS.walkSpeed;

    // 2. Transform input direction relative to active camera yaw
    const yaw = cameraRigState.yaw;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    // inputZ = -1 means forward
    const moveDirX = rightX * inputX + forwardX * -inputZ;
    const moveDirZ = rightZ * inputX + forwardZ * -inputZ;

    const prevX = p.x;
    const prevZ = p.z;

    if (!p.isSitting && !frozenForBooth) {
      // Smooth velocity acceleration / deceleration for silky organic movement
      const clampedMag = Math.min(1, inputMag);
      const targetVx = hasInput ? moveDirX * moveSpeed * clampedMag : 0;
      const targetVz = hasInput ? moveDirZ * moveSpeed * clampedMag : 0;

      const accelRate = hasInput ? 11.5 : 13.0;
      const blend = 1 - Math.exp(-accelRate * dt);
      p.vx += (targetVx - p.vx) * blend;
      p.vz += (targetVz - p.vz) * blend;

      const velMag = Math.hypot(p.vx, p.vz);
      if (velMag > 0.04) {
        const resolved = resolvePlayerPosition(prevX, prevZ, prevX + p.vx * dt, prevZ + p.vz * dt);
        p.x = resolved.x;
        p.z = resolved.z;

        const targetRot = hasInput ? Math.atan2(moveDirX, moveDirZ) : Math.atan2(p.vx, p.vz);
        const turnBlend = 1 - Math.exp(-PHYSICS.turnSpeed * dt);
        p.rotY += shortestAngleDelta(p.rotY, targetRot) * turnBlend;
      } else {
        p.vx = 0;
        p.vz = 0;
      }

      // Gentle coupled walk: when holding hands and standing still, glide shoulder-to-shoulder beside your partner!
      if (!hasInput && handPartnerId) {
        const partner = multiplayerStore.remotes.get(handPartnerId)?.state;
        if (partner && !partner.isSitting) {
          const sideSign = multiplayerStore.handHoldSide === 'left' ? -1 : 1;
          const sideDist = 1.04;
          const rightAngle = partner.rotY - Math.PI / 2;
          const goalX = partner.x + Math.sin(rightAngle) * sideDist * sideSign;
          const goalZ = partner.z + Math.cos(rightAngle) * sideDist * sideSign;
          const gap = Math.hypot(goalX - p.x, goalZ - p.z);
          if (gap > 0.08 && gap < 18) {
            const k = 1 - Math.exp(-7.5 * dt);
            const resolved = resolvePlayerPosition(
              p.x,
              p.z,
              p.x + (goalX - p.x) * k,
              p.z + (goalZ - p.z) * k,
            );
            p.x = resolved.x;
            p.z = resolved.z;
            p.rotY += shortestAngleDelta(p.rotY, partner.rotY) * (1 - Math.exp(-8.5 * dt));
          }
        }
      }
    } else {
      p.vx = 0;
      p.vz = 0;
      // When posing at the Photo Booth kiosk, face outward toward the tripod camera (backdrop behind!)
      if (frozenForBooth && !p.isSitting && boothDist < 4.5) {
        p.rotY += shortestAngleDelta(p.rotY, PHOTO_BOOTH_POS.rotY) * (1 - Math.exp(-10 * dt));
      }
    }

    // Measure actual displacement speed (accounts for wall-sliding smoothly)
    const actualSpeed = Math.hypot(p.x - prevX, p.z - prevZ) / Math.max(dt, 1e-4);

    // 3. Vertical terrain / bridge / pier snapping + playful hop
    const groundY = getWalkableHeight(p.x, p.z);
    if (inputState.jumpQueued && p.grounded) {
      p.vy = PHYSICS.jumpSpeed;
      p.grounded = false;
      inputState.jumpQueued = false;
    }

    if (!p.grounded) {
      p.vy -= PHYSICS.gravity * dt;
      p.y += p.vy * dt;
      if (p.y <= groundY) {
        p.y = groundY;
        p.vy = 0;
        p.grounded = true;
      }
    } else {
      // Silky exponential height follow on slopes, steps, and curved bridges
      p.y = THREE.MathUtils.lerp(p.y, groundY, 1 - Math.exp(-16 * dt));
    }

    // 4. Write shared mutable transform for camera + animation + multiplayer
    playerTransform.x = p.x;
    playerTransform.y = p.y;
    playerTransform.z = p.z;
    playerTransform.rotY = p.rotY;
    playerTransform.speed = p.isSitting ? 0 : actualSpeed;
    playerTransform.isRunning = !p.isSitting && hasInput && wantsRun && actualSpeed > 1.2;
    playerTransform.isGrounded = p.grounded;
    playerTransform.isSitting = p.isSitting;
    playerTransform.benchId = p.benchId;
    playerTransform.seatIndex = p.seatIndex;

    localAnimRef.current.speed = playerTransform.speed;
    localAnimRef.current.isRunning = playerTransform.isRunning;
    localAnimRef.current.isGrounded = playerTransform.isGrounded;
    localAnimRef.current.isSitting = p.isSitting;
    localAnimRef.current.emote = activeEmote;
    localAnimRef.current.holdHandArm =
      handPartnerId && !p.isSitting
        ? multiplayerStore.handHoldSide === 'left'
          ? 'left'
          : 'right'
        : null;

    if (groupRef.current) {
      groupRef.current.position.set(p.x, p.y, p.z);
      groupRef.current.rotation.y = p.rotY;
    }

    // Notify lightweight HUD badges only when state genuinely changes
    const isMovingNow = actualSpeed > 0.35;
    if (isMovingNow !== p.lastMoving || playerTransform.isRunning !== p.lastRunning) {
      p.lastMoving = isMovingNow;
      p.lastRunning = playerTransform.isRunning;
      onMoveStateChange?.(isMovingNow, playerTransform.isRunning);
    }

    const biomeNow = getBiome(p.x, p.z);
    if (biomeNow !== p.lastBiome) {
      p.lastBiome = biomeNow;
      onBiomeChange?.(biomeNow);
    }

    // 5. Footstep dust puffs pool (zero heap allocations)
    const puffs = puffsRef.current;
    if (p.grounded && actualSpeed > 1.6) {
      p.dustTimer -= dt;
      if (p.dustTimer <= 0) {
        p.dustTimer = playerTransform.isRunning ? 0.14 : 0.24;
        const slot = puffs.find((pf) => !pf.active);
        if (slot) {
          slot.active = true;
          slot.age = 0;
          slot.x = p.x + (Math.random() - 0.5) * 0.22;
          slot.y = p.y + 0.08;
          slot.z = p.z + (Math.random() - 0.5) * 0.22;
        }
      }
    }

    const dustMesh = dustMeshRef.current;
    if (dustMesh) {
      for (let i = 0; i < PUFF_COUNT; i++) {
        const pf = puffs[i];
        if (!pf.active) {
          dummy.position.set(0, -100, 0);
          dummy.scale.set(0.001, 0.001, 0.001);
        } else {
          pf.age += dt;
          if (pf.age > 0.55) {
            pf.active = false;
            dummy.scale.set(0.001, 0.001, 0.001);
          } else {
            const t = pf.age / 0.55;
            const s = (1 - t) * (0.14 + t * 0.22);
            dummy.position.set(pf.x, pf.y + t * 0.35, pf.z);
            dummy.scale.set(s, s, s);
          }
        }
        dummy.updateMatrix();
        dustMesh.setMatrixAt(i, dummy.matrix);
      }
      dustMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <group
        ref={groupRef}
        name="player"
        position={[SPAWN_POINT.x, getWalkableHeight(SPAWN_POINT.x, SPAWN_POINT.z), SPAWN_POINT.z]}
        rotation={[0, SPAWN_POINT.rotY, 0]}
      >
        <PlayerModel jacketColor={jacketColor} avatarType={avatarType} animRef={localAnimRef} />
        {(localOverlay.emote || localOverlay.bubble) && (
          <Html
            position={[0, 2.32, 0]}
            center
            distanceFactor={15}
            style={{ pointerEvents: 'none' }}
            zIndexRange={[12, 0]}
          >
            <div className="avatar-overhead">
              {localOverlay.emote && (
                <div className="avatar-emote" aria-hidden="true">
                  {EMOTE_EMOJI_MAP[localOverlay.emote]}
                </div>
              )}
              {localOverlay.bubble && <div className="avatar-bubble">{localOverlay.bubble}</div>}
            </div>
          </Html>
        )}
        {/* Soft grounded contact shadow disc beneath feet */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <circleGeometry args={[0.42, 12]} />
          <meshBasicMaterial color="#0b1021" transparent opacity={0.38} depthWrite={false} />
        </mesh>
      </group>

      {/* Recycled low-poly footstep dust puff pool */}
      <instancedMesh ref={dustMeshRef} args={[undefined, undefined, PUFF_COUNT]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshBasicMaterial color="#e8dcc8" transparent opacity={0.42} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
