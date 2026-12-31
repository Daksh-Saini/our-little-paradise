import { useEffect, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { PlayerModel, type PlayerAnimSample } from '../player/PlayerModel';
import { playerTransform } from '../ui/useInputStore';
import { multiplayerStore } from './multiplayerStore';
import { EMOTE_OPTIONS, type AvatarType, type EmoteType, type RemotePlayerRecord } from './types';

function shortestAngleDelta(current: number, target: number): number {
  let diff = (target - current + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

const EMOTE_EMOJI_MAP: Record<EmoteType, string> = {
  ...(Object.fromEntries(EMOTE_OPTIONS.map((e) => [e.id, e.emoji])) as Record<EmoteType, string>),
  propose: '💍',
};

function RemotePeerAvatar({ peerId }: { peerId: string }): React.ReactElement | null {
  const groupRef = useRef<THREE.Group>(null);
  const heartRef = useRef<THREE.Mesh>(null);
  const animRef = useRef<PlayerAnimSample>({
    speed: 0,
    isRunning: false,
    isGrounded: true,
    emote: null,
    holdHandArm: null,
  });
  const smoothPosRef = useRef<{ x: number; y: number; z: number; rotY: number } | null>(null);
  const [overlay, setOverlay] = useState<{
    name: string;
    color: string;
    avatarType: AvatarType;
    emote: EmoteType | null;
    bubble: string | null;
    holding: boolean;
  }>(() => {
    const rec = multiplayerStore.remotes.get(peerId);
    return {
      name: rec?.state.name ?? 'Friend',
      color: rec?.state.color ?? '#64a8d9',
      avatarType: rec?.state.avatarType ?? 'boy',
      emote: null,
      bubble: null,
      holding: false,
    };
  });

  useFrame((state, delta) => {
    const rec = multiplayerStore.remotes.get(peerId);
    if (!rec || !groupRef.current) return;

    const dt = Math.min(delta, 0.05);
    const target = rec.state;

    if (!smoothPosRef.current) {
      smoothPosRef.current = { x: target.x, y: target.y, z: target.z, rotY: target.rotY };
    } else {
      const k = 1 - Math.exp(-dt * 9.5);
      smoothPosRef.current.x += (target.x - smoothPosRef.current.x) * k;
      smoothPosRef.current.y += (target.y - smoothPosRef.current.y) * k;
      smoothPosRef.current.z += (target.z - smoothPosRef.current.z) * k;
      smoothPosRef.current.rotY += shortestAngleDelta(smoothPosRef.current.rotY, target.rotY) * (1 - Math.exp(-dt * 10.5));
    }

    groupRef.current.position.set(smoothPosRef.current.x, smoothPosRef.current.y, smoothPosRef.current.z);
    groupRef.current.rotation.y = smoothPosRef.current.rotY;

    const now = Date.now();
    const activeEmote = rec.activeEmote && rec.activeEmote.expiresAt > now ? rec.activeEmote.type : null;
    const activeBubble = rec.activeBubble && rec.activeBubble.expiresAt > now ? rec.activeBubble.text : null;
    const isHoldingWithLocal = multiplayerStore.handHoldPartnerId === peerId;

    animRef.current.speed += (target.speed - animRef.current.speed) * (1 - Math.exp(-dt * 10));
    animRef.current.isRunning = target.isRunning;
    animRef.current.isGrounded = target.isGrounded;
    animRef.current.isSitting = Boolean(target.isSitting);
    animRef.current.emote = activeEmote;
    // Partner extends opposite arm toward local player
    animRef.current.holdHandArm =
      isHoldingWithLocal && !target.isSitting
        ? multiplayerStore.handHoldSide === 'left'
          ? 'right'
          : 'left'
        : null;

    if (heartRef.current) {
      heartRef.current.visible = isHoldingWithLocal && !target.isSitting;
      if (heartRef.current.visible) {
        const mx = (playerTransform.x + smoothPosRef.current.x) * 0.5;
        const my = (playerTransform.y + smoothPosRef.current.y) * 0.5 + 1.05 + Math.sin(state.clock.elapsedTime * 3.4) * 0.08;
        const mz = (playerTransform.z + smoothPosRef.current.z) * 0.5;
        heartRef.current.position.set(mx, my, mz);
        const s = 0.85 + Math.sin(state.clock.elapsedTime * 4.2) * 0.16;
        heartRef.current.scale.setScalar(s);
      }
    }

    const avatarType: AvatarType = target.avatarType === 'girl' ? 'girl' : 'boy';
    if (
      overlay.name !== target.name ||
      overlay.color !== target.color ||
      overlay.avatarType !== avatarType ||
      overlay.emote !== activeEmote ||
      overlay.bubble !== activeBubble ||
      overlay.holding !== isHoldingWithLocal
    ) {
      setOverlay({
        name: target.name,
        color: target.color,
        avatarType,
        emote: activeEmote,
        bubble: activeBubble,
        holding: isHoldingWithLocal,
      });
    }
  });

  const initial = multiplayerStore.remotes.get(peerId)?.state;
  if (!initial) return null;

  return (
    <>
      <group ref={groupRef} position={[initial.x, initial.y, initial.z]} rotation={[0, initial.rotY, 0]}>
        <PlayerModel jacketColor={overlay.color} avatarType={overlay.avatarType} animRef={animRef} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <circleGeometry args={[0.42, 12]} />
          <meshBasicMaterial color="#0b1021" transparent opacity={0.38} depthWrite={false} />
        </mesh>

        <Html
          position={[0, 2.28, 0]}
          center
          distanceFactor={15}
          style={{ pointerEvents: 'none' }}
          zIndexRange={[10, 0]}
        >
          <div className="avatar-overhead">
            {overlay.emote && (
              <div className="avatar-emote" aria-hidden="true">
                {EMOTE_EMOJI_MAP[overlay.emote]}
              </div>
            )}
            {overlay.bubble && <div className="avatar-bubble">{overlay.bubble}</div>}
            <div className="avatar-nametag">
              <span className="avatar-dot" style={{ backgroundColor: overlay.color }} />
              <span>{overlay.name}</span>
              {overlay.holding && <span aria-label="holding hands">💞</span>}
            </div>
          </div>
        </Html>
      </group>

      {/* Soft glowing heart pulsing between joined hands */}
      <mesh ref={heartRef} visible={false}>
        <octahedronGeometry args={[0.13, 0]} />
        <meshBasicMaterial color="#ff9cb8" fog={false} />
      </mesh>
    </>
  );
}

export function RemotePlayers(): React.ReactElement {
  const [peerIds, setPeerIds] = useState<string[]>(() => Array.from(multiplayerStore.remotes.keys()));

  useEffect(() => {
    const sync = () => {
      const next = Array.from(multiplayerStore.remotes.keys());
      setPeerIds((prev) => {
        if (prev.length === next.length && prev.every((id, i) => id === next[i])) {
          return prev;
        }
        return next;
      });
    };
    const unsubscribe = multiplayerStore.subscribe(sync);
    const prune = window.setInterval(sync, 1200);
    return () => {
      unsubscribe();
      window.clearInterval(prune);
    };
  }, []);

  return (
    <group name="remote-players">
      {peerIds.map((id) => (
        <RemotePeerAvatar key={id} peerId={id} />
      ))}
    </group>
  );
}

export type { RemotePlayerRecord };
