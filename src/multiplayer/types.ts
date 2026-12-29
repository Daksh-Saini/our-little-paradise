import type { BiomeType } from '../types/world';

export type TransportMode = 'p2p' | 'supabase' | 'local';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export type EmoteType = 'wave' | 'heart' | 'sparkle' | 'cheer';

export type AvatarType = 'boy' | 'girl';

export interface OutfitOption {
  id: string;
  label: string;
  color: string;
}

export const OUTFIT_COLORS: ReadonlyArray<OutfitOption> = [
  { id: 'coral', label: 'Coral', color: '#ee796e' },
  { id: 'sky', label: 'Lagoon', color: '#64a8d9' },
  { id: 'lavender', label: 'Twilight', color: '#a58be3' },
  { id: 'sage', label: 'Palm', color: '#6fb087' },
  { id: 'honey', label: 'Lantern', color: '#ebb359' },
  { id: 'berry', label: 'Hibiscus', color: '#db6e9c' },
];

export const EMOTE_OPTIONS: ReadonlyArray<{ id: EmoteType; emoji: string; label: string }> = [
  { id: 'wave', emoji: '👋', label: 'Wave' },
  { id: 'heart', emoji: '❤️', label: 'Heart' },
  { id: 'sparkle', emoji: '✨', label: 'Sparkle' },
  { id: 'cheer', emoji: '🌟', label: 'Star' },
];

export interface PlayerIdentity {
  id: string;
  name: string;
  color: string;
  avatarType?: AvatarType;
}

export interface PlayerNetState {
  id: string;
  name: string;
  color: string;
  avatarType?: AvatarType;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  isRunning: boolean;
  isGrounded: boolean;
  isSitting?: boolean;
  benchId?: string | null;
  seatIndex?: 0 | 1 | null;
  holdingHandsWith?: string | null;
  biome: BiomeType;
  ts: number;
}

export interface RemotePlayerRecord {
  state: PlayerNetState;
  lastSeen: number;
  isHost?: boolean;
  activeEmote?: {
    type: EmoteType;
    expiresAt: number;
  };
  activeBubble?: {
    text: string;
    expiresAt: number;
  };
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  ts: number;
  system?: boolean;
}

export type NetPacket =
  | { kind: 'state'; payload: PlayerNetState }
  | { kind: 'chat'; payload: { id: string; senderId: string; senderName: string; senderColor: string; text: string; ts: number } }
  | { kind: 'emote'; payload: { senderId: string; senderName: string; senderColor: string; type: EmoteType; ts: number } }
  | { kind: 'fireworks'; payload: { senderId: string; senderName: string; durationSec: number; ts: number } }
  | { kind: 'photoCountdown'; payload: { senderId: string; senderName: string; targetTs: number; ts: number } }
  | { kind: 'handHold'; payload: { senderId: string; senderName: string; targetId: string; active: boolean; ts: number } }
  | { kind: 'leave'; payload: { senderId: string } }
  | { kind: 'hello'; payload: PlayerIdentity };

export interface TransportCallbacks {
  onStatus: (status: ConnectionStatus, detail?: string) => void;
  onPacket: (packet: NetPacket) => void;
  onPeerLeave: (peerId: string) => void;
}

export interface RealtimeTransport {
  readonly mode: TransportMode;
  connect(roomCode: string, local: PlayerIdentity, isHost: boolean): Promise<void>;
  send(packet: NetPacket): void;
  disconnect(): void;
}

export interface SupabaseCredentials {
  url: string;
  anonKey: string;
}
