import { useCallback, useEffect, useRef, useState } from 'react';
import { getBiome } from '../systems/islandMath';
import { resolvePlayerPosition } from '../systems/collision';
import { inputState, fireworksControl, playerTransform } from '../ui/useInputStore';
import { LocalTabTransport } from './localTransport';
import { multiplayerStore } from './multiplayerStore';
import { PeerTransport } from './peerTransport';
import {
  buildInviteUrl,
  generateRoomCode,
  getOrCreatePlayerId,
  loadSavedAvatarType,
  loadSavedColor,
  loadSavedName,
  loadSupabaseCredentials,
  sanitizeRoomCode,
  saveAvatarType,
  saveColor,
  saveName,
  saveSupabaseCredentials,
} from './storage';
import { SupabaseTransport } from './supabaseTransport';
import type {
  AvatarType,
  ChatMessage,
  ConnectionStatus,
  EmoteType,
  NetPacket,
  PlayerIdentity,
  RealtimeTransport,
  RemotePlayerRecord,
  SupabaseCredentials,
  TransportMode,
} from './types';

function readInitialUrlParams(): { room: string; mode: TransportMode | null } {
  try {
    const params = new URLSearchParams(window.location.search);
    const rawRoom = params.get('room');
    const rawMode = params.get('mode');
    const room = rawRoom ? sanitizeRoomCode(rawRoom) : '';
    const mode: TransportMode | null =
      rawMode === 'p2p' || rawMode === 'supabase' || rawMode === 'local' ? rawMode : null;
    return { room, mode };
  } catch {
    return { room: '', mode: null };
  }
}

export interface MultiplayerController {
  localId: string;
  playerName: string;
  setPlayerName: (name: string) => void;
  playerColor: string;
  setPlayerColor: (color: string) => void;
  avatarType: AvatarType;
  setAvatarType: (type: AvatarType) => void;
  holdingHandsWith: string | null;
  requestHoldHands: (peerId: string) => void;
  releaseHands: () => void;
  roomCode: string;
  setRoomCode: (code: string) => void;
  transportMode: TransportMode;
  setTransportMode: (mode: TransportMode) => void;
  status: ConnectionStatus;
  statusDetail: string;
  remotes: RemotePlayerRecord[];
  messages: ChatMessage[];
  supabaseCreds: SupabaseCredentials | null;
  updateSupabaseCreds: (creds: SupabaseCredentials | null) => void;
  openedFromInvite: boolean;
  photoCountdownTarget: number | null;
  clearPhotoCountdown: () => void;
  connectToRoom: (preferHost: boolean, overrideCode?: string, overrideMode?: TransportMode) => Promise<void>;
  disconnect: () => void;
  sendChat: (text: string) => void;
  sendEmote: (type: EmoteType) => void;
  triggerFireworks: (durationSec?: number) => void;
  triggerPhotoCountdown: () => void;
  teleportToRemote: (peerId: string) => void;
  inviteLink: string;
  copyInviteLink: () => Promise<boolean>;
  generateNewCode: () => string;
}

export function useMultiplayer(): MultiplayerController {
  const localIdRef = useRef<string>(getOrCreatePlayerId());
  const transportRef = useRef<RealtimeTransport | null>(null);

  const initialUrl = useRef(readInitialUrlParams());
  const initialSupa = loadSupabaseCredentials();

  const [playerName, setPlayerNameState] = useState<string>(() => loadSavedName());
  const [playerColor, setPlayerColorState] = useState<string>(() => loadSavedColor());
  const [avatarType, setAvatarTypeState] = useState<AvatarType>(() => loadSavedAvatarType());
  const [holdingHandsWith, setHoldingHandsWith] = useState<string | null>(null);
  const [roomCode, setRoomCodeState] = useState<string>(() => initialUrl.current.room || generateRoomCode());
  const [transportMode, setTransportMode] = useState<TransportMode>(
    () => initialUrl.current.mode ?? (initialSupa ? 'supabase' : 'p2p'),
  );
  const [supabaseCreds, setSupabaseCreds] = useState<SupabaseCredentials | null>(initialSupa);

  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [statusDetail, setStatusDetail] = useState('');
  const [remotes, setRemotes] = useState<RemotePlayerRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [photoCountdownTarget, setPhotoCountdownTarget] = useState<number | null>(null);

  const identityRef = useRef<PlayerIdentity>({
    id: localIdRef.current,
    name: playerName,
    color: playerColor,
    avatarType,
  });

  useEffect(() => {
    identityRef.current = { id: localIdRef.current, name: playerName, color: playerColor, avatarType };
    multiplayerStore.localName = playerName;
    multiplayerStore.localColor = playerColor;
    multiplayerStore.localAvatarType = avatarType;
  }, [playerName, playerColor, avatarType]);

  const appendSystemMessage = useCallback((text: string) => {
    setMessages((prev) => [
      ...prev.slice(-39),
      {
        id: `sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: 'system',
        senderName: 'Island',
        senderColor: '#ffd27a',
        text,
        ts: Date.now(),
        system: true,
      },
    ]);
  }, []);

  const makeLocalStatePacket = useCallback((): NetPacket => {
    const id = identityRef.current;
    return {
      kind: 'state',
      payload: {
        id: id.id,
        name: id.name || 'Traveler',
        color: id.color,
        avatarType: id.avatarType ?? 'boy',
        x: Math.round(playerTransform.x * 100) / 100,
        y: Math.round(playerTransform.y * 100) / 100,
        z: Math.round(playerTransform.z * 100) / 100,
        rotY: Math.round(playerTransform.rotY * 100) / 100,
        speed: Math.round(playerTransform.speed * 100) / 100,
        isRunning: playerTransform.isRunning,
        isGrounded: playerTransform.isGrounded,
        isSitting: playerTransform.isSitting,
        benchId: playerTransform.benchId,
        seatIndex: playerTransform.seatIndex,
        holdingHandsWith: multiplayerStore.handHoldPartnerId,
        biome: getBiome(playerTransform.x, playerTransform.z),
        ts: Date.now(),
      },
    };
  }, []);

  const setPlayerName = useCallback((next: string) => {
    const cleaned = next.slice(0, 18);
    setPlayerNameState(cleaned);
    saveName(cleaned || 'Traveler');
    transportRef.current?.send({
      kind: 'hello',
      payload: { ...identityRef.current, name: cleaned || 'Traveler' },
    });
  }, []);

  const setPlayerColor = useCallback((color: string) => {
    setPlayerColorState(color);
    saveColor(color);
    transportRef.current?.send(makeLocalStatePacket());
  }, [makeLocalStatePacket]);

  const setAvatarType = useCallback((type: AvatarType) => {
    setAvatarTypeState(type);
    saveAvatarType(type);
    multiplayerStore.localAvatarType = type;
    identityRef.current = { ...identityRef.current, avatarType: type };
    transportRef.current?.send(makeLocalStatePacket());
  }, [makeLocalStatePacket]);

  const requestHoldHands = useCallback(
    (peerId: string) => {
      const id = identityRef.current;
      // Deterministic side: smaller player ID takes left side (extends right hand)
      const mySide: 'left' | 'right' = id.id < peerId ? 'left' : 'right';
      multiplayerStore.setHandHold(peerId, mySide);
      setHoldingHandsWith(peerId);
      const partnerName = multiplayerStore.remotes.get(peerId)?.state.name ?? 'your friend';
      appendSystemMessage(`You held ${partnerName}'s hand! 💞`);
      transportRef.current?.send({
        kind: 'handHold',
        payload: {
          senderId: id.id,
          senderName: id.name || 'Traveler',
          targetId: peerId,
          active: true,
          ts: Date.now(),
        },
      });
      transportRef.current?.send(makeLocalStatePacket());
    },
    [appendSystemMessage, makeLocalStatePacket],
  );

  const releaseHands = useCallback(() => {
    const partnerId = multiplayerStore.handHoldPartnerId;
    if (!partnerId) return;
    const id = identityRef.current;
    multiplayerStore.setHandHold(null);
    setHoldingHandsWith(null);
    appendSystemMessage('You let go of hands.');
    transportRef.current?.send({
      kind: 'handHold',
      payload: {
        senderId: id.id,
        senderName: id.name || 'Traveler',
        targetId: partnerId,
        active: false,
        ts: Date.now(),
      },
    });
    transportRef.current?.send(makeLocalStatePacket());
  }, [appendSystemMessage, makeLocalStatePacket]);

  const setRoomCode = useCallback((code: string) => {
    setRoomCodeState(sanitizeRoomCode(code));
  }, []);

  const updateSupabaseCreds = useCallback((creds: SupabaseCredentials | null) => {
    setSupabaseCreds(creds);
    saveSupabaseCredentials(creds);
  }, []);

  const disconnect = useCallback(() => {
    if (transportRef.current) {
      transportRef.current.disconnect();
      transportRef.current = null;
    }
    multiplayerStore.clearRemotes();
    setRemotes([]);
    setMessages([]);
    setStatus('disconnected');
    setStatusDetail('');
  }, []);

  const connectToRoom = useCallback(
    async (preferHost: boolean, overrideCode?: string, overrideMode?: TransportMode) => {
      const targetCode = sanitizeRoomCode(overrideCode ?? roomCode) || generateRoomCode();
      const targetMode = overrideMode ?? transportMode;
      setRoomCodeState(targetCode);
      setTransportMode(targetMode);

      if (transportRef.current) {
        transportRef.current.disconnect();
        transportRef.current = null;
      }
      multiplayerStore.clearRemotes();
      setRemotes([]);

      const callbacks = {
        onStatus: (nextStatus: ConnectionStatus, detail?: string) => {
          setStatus(nextStatus);
          setStatusDetail(detail ?? '');
          if (nextStatus === 'connected') {
            appendSystemMessage(`Joined room ${targetCode} (${targetMode.toUpperCase()}).`);
            // Broadcast immediate presence state
            window.setTimeout(() => {
              transportRef.current?.send(makeLocalStatePacket());
            }, 120);
          }
        },
        onPacket: (packet: NetPacket) => {
          if (packet.kind === 'state') {
            const wasNew = !multiplayerStore.remotes.has(packet.payload.id);
            multiplayerStore.upsertState(packet.payload);
            if (wasNew) {
              appendSystemMessage(`${packet.payload.name} arrived on the island.`);
              transportRef.current?.send(makeLocalStatePacket());
            }
          } else if (packet.kind === 'hello') {
            if (!multiplayerStore.remotes.has(packet.payload.id)) {
              multiplayerStore.upsertState({
                ...packet.payload,
                x: 0,
                y: 0.7,
                z: 16.5,
                rotY: Math.PI,
                speed: 0,
                isRunning: false,
                isGrounded: true,
                biome: 'sand',
                ts: Date.now(),
              });
              appendSystemMessage(`${packet.payload.name} arrived on the island.`);
            }
            // Reply immediately with our position so newcomers place us instantly
            transportRef.current?.send(makeLocalStatePacket());
          } else if (packet.kind === 'chat') {
            setMessages((prev) => [...prev.slice(-39), packet.payload]);
            multiplayerStore.setRemoteBubble(packet.payload.senderId, packet.payload.text);
          } else if (packet.kind === 'emote') {
            multiplayerStore.setRemoteEmote(packet.payload.senderId, packet.payload.type);
            appendSystemMessage(`${packet.payload.senderName} sent a ${packet.payload.type}!`);
          } else if (packet.kind === 'fireworks') {
            fireworksControl.manualActiveUntil = Date.now() + packet.payload.durationSec * 1000;
            appendSystemMessage(`${packet.payload.senderName} launched fireworks over the lagoon!`);
          } else if (packet.kind === 'photoCountdown') {
            setPhotoCountdownTarget(packet.payload.targetTs);
            appendSystemMessage(`${packet.payload.senderName} started a 3-2-1 couple photo!`);
          } else if (packet.kind === 'handHold') {
            const myId = identityRef.current.id;
            if (packet.payload.targetId === myId) {
              if (packet.payload.active) {
                const mySide: 'left' | 'right' = myId < packet.payload.senderId ? 'left' : 'right';
                multiplayerStore.setHandHold(packet.payload.senderId, mySide);
                setHoldingHandsWith(packet.payload.senderId);
                appendSystemMessage(`${packet.payload.senderName} held your hand! 💞`);
              } else if (multiplayerStore.handHoldPartnerId === packet.payload.senderId) {
                multiplayerStore.setHandHold(null);
                setHoldingHandsWith(null);
                appendSystemMessage(`${packet.payload.senderName} let go of your hand.`);
              }
            }
          }
        },
        onPeerLeave: (peerId: string) => {
          const existing = multiplayerStore.remotes.get(peerId);
          const removed = multiplayerStore.removeRemote(peerId);
          if (removed && existing) {
            appendSystemMessage(`${existing.state.name} left the island.`);
          }
        },
      };

      let transport: RealtimeTransport;
      if (targetMode === 'supabase') {
        const creds = supabaseCreds ?? loadSupabaseCredentials();
        if (!creds) {
          setStatus('error');
          setStatusDetail('Add your free Supabase URL & anon key first, or use Instant P2P Link.');
          return;
        }
        transport = new SupabaseTransport(creds, callbacks);
      } else if (targetMode === 'local') {
        transport = new LocalTabTransport(callbacks);
      } else {
        transport = new PeerTransport(callbacks);
      }

      transportRef.current = transport;
      await transport.connect(targetCode, { ...identityRef.current, name: playerName.trim() || 'Traveler' }, preferHost);
    },
    [roomCode, transportMode, supabaseCreds, playerName, appendSystemMessage, makeLocalStatePacket],
  );

  // Sync React remotes list softly at ~1.5Hz (for player list zone labels) + instant on join/leave/emote
  useEffect(() => {
    const syncList = () => {
      setRemotes(Array.from(multiplayerStore.remotes.values()));
      setHoldingHandsWith(multiplayerStore.handHoldPartnerId);
    };
    const unsubscribe = multiplayerStore.subscribe(syncList);
    const interval = window.setInterval(() => {
      multiplayerStore.pruneStale(18000);
      if (multiplayerStore.remotes.size > 0) syncList();
    }, 1000);
    return () => {
      unsubscribe();
      window.clearInterval(interval);
    };
  }, []);

  // Broadcast player transform at ~12Hz while moving, 1.5s heartbeat while idle
  useEffect(() => {
    if (status !== 'connected') return;
    let lastSent = 0;
    let lastX = playerTransform.x;
    let lastZ = playerTransform.z;
    let lastRot = playerTransform.rotY;
    let lastGrounded = playerTransform.isGrounded;

    const timer = window.setInterval(() => {
      const transport = transportRef.current;
      if (!transport) return;

      const now = Date.now();
      const moved =
        Math.hypot(playerTransform.x - lastX, playerTransform.z - lastZ) > 0.03 ||
        Math.abs(playerTransform.rotY - lastRot) > 0.04 ||
        playerTransform.isGrounded !== lastGrounded;

      if ((moved && now - lastSent >= 75) || now - lastSent >= 1500) {
        lastSent = now;
        lastX = playerTransform.x;
        lastZ = playerTransform.z;
        lastRot = playerTransform.rotY;
        lastGrounded = playerTransform.isGrounded;
        transport.send(makeLocalStatePacket());
      }
    }, 65);

    return () => window.clearInterval(timer);
  }, [status, makeLocalStatePacket]);

  // Cleanly notify peers on tab close / reload
  useEffect(() => {
    const onBeforeUnload = () => {
      transportRef.current?.disconnect();
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      transportRef.current?.disconnect();
    };
  }, []);

  const sendChat = useCallback((rawText: string) => {
    const text = rawText.trim().slice(0, 140);
    if (!text) return;
    const id = identityRef.current;
    const msg: ChatMessage = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: id.id,
      senderName: id.name || 'Traveler',
      senderColor: id.color,
      text,
      ts: Date.now(),
    };
    setMessages((prev) => [...prev.slice(-39), msg]);
    multiplayerStore.localBubble = { text, expiresAt: Date.now() + 6500 };
    multiplayerStore.notify();
    transportRef.current?.send({ kind: 'chat', payload: msg });
  }, []);

  const sendEmote = useCallback((type: EmoteType) => {
    const id = identityRef.current;
    multiplayerStore.localEmote = { type, expiresAt: Date.now() + 3400 };
    multiplayerStore.notify();
    transportRef.current?.send({
      kind: 'emote',
      payload: {
        senderId: id.id,
        senderName: id.name || 'Traveler',
        senderColor: id.color,
        type,
        ts: Date.now(),
      },
    });
  }, []);

  const triggerFireworks = useCallback(
    (durationSec = 90) => {
      fireworksControl.manualActiveUntil = Date.now() + durationSec * 1000;
      const id = identityRef.current;
      appendSystemMessage('Fireworks launched over the lagoon!');
      transportRef.current?.send({
        kind: 'fireworks',
        payload: {
          senderId: id.id,
          senderName: id.name || 'Traveler',
          durationSec,
          ts: Date.now(),
        },
      });
    },
    [appendSystemMessage],
  );

  const triggerPhotoCountdown = useCallback(() => {
    const targetTs = Date.now() + 3400;
    setPhotoCountdownTarget(targetTs);
    const id = identityRef.current;
    transportRef.current?.send({
      kind: 'photoCountdown',
      payload: {
        senderId: id.id,
        senderName: id.name || 'Traveler',
        targetTs,
        ts: Date.now(),
      },
    });
  }, []);

  const clearPhotoCountdown = useCallback(() => {
    setPhotoCountdownTarget(null);
  }, []);

  const teleportToRemote = useCallback((peerId: string) => {
    const rec = multiplayerStore.remotes.get(peerId);
    if (!rec) return;
    const tx = rec.state.x + 1.25;
    const tz = rec.state.z + 0.65;
    const safe = resolvePlayerPosition(rec.state.x, rec.state.z, tx, tz);
    inputState.teleportTarget = { x: safe.x, z: safe.z };
  }, []);

  const inviteLink = buildInviteUrl(roomCode, transportMode);

  const copyInviteLink = useCallback(async (): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(inviteLink);
        return true;
      }
    } catch {
      // Fall through to execCommand fallback below
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = inviteLink;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }, [inviteLink]);

  const generateNewCode = useCallback((): string => {
    const code = generateRoomCode();
    setRoomCodeState(code);
    return code;
  }, []);

  return {
    localId: localIdRef.current,
    playerName,
    setPlayerName,
    playerColor,
    setPlayerColor,
    avatarType,
    setAvatarType,
    holdingHandsWith,
    requestHoldHands,
    releaseHands,
    roomCode,
    setRoomCode,
    transportMode,
    setTransportMode,
    status,
    statusDetail,
    remotes,
    messages,
    supabaseCreds,
    updateSupabaseCreds,
    openedFromInvite: Boolean(initialUrl.current.room),
    photoCountdownTarget,
    clearPhotoCountdown,
    connectToRoom,
    disconnect,
    sendChat,
    sendEmote,
    triggerFireworks,
    triggerPhotoCountdown,
    teleportToRemote,
    inviteLink,
    copyInviteLink,
    generateNewCode,
  };
}
