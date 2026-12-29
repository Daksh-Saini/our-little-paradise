import type { AvatarType, SupabaseCredentials } from './types';

const STORAGE_NAME_KEY = 'olp_player_name';
const STORAGE_COLOR_KEY = 'olp_player_color';
const STORAGE_AVATAR_KEY = 'olp_avatar_type';
const STORAGE_ID_KEY = 'olp_player_id';
const STORAGE_SUPA_URL_KEY = 'olp_supabase_url';
const STORAGE_SUPA_KEY_KEY = 'olp_supabase_anon_key';

const DEFAULT_NAMES = [
  'Stargazer',
  'Moonbeam',
  'Horizon',
  'Driftwood',
  'Coral',
  'Lantern',
  'Solstice',
  'Seabreeze',
];

export function sanitizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 16);
}

export function generateRoomCode(): string {
  const words = ['MOON', 'STAR', 'COVE', 'TIDE', 'PALM', 'GLOW', 'WAVE', 'DAWN'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = 1000 + Math.floor(Math.random() * 9000);
  return `${word}-${num}`;
}

export function getOrCreatePlayerId(): string {
  try {
    // Use sessionStorage so two tabs on the same browser get unique player IDs!
    const existing = sessionStorage.getItem(STORAGE_ID_KEY);
    if (existing) return existing;
    const id = `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    sessionStorage.setItem(STORAGE_ID_KEY, id);
    return id;
  } catch {
    return `p_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function loadSavedName(): string {
  try {
    const saved = localStorage.getItem(STORAGE_NAME_KEY);
    if (saved && saved.trim()) return saved.trim().slice(0, 18);
  } catch {
    // ignore storage errors
  }
  return DEFAULT_NAMES[Math.floor(Math.random() * DEFAULT_NAMES.length)];
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(STORAGE_NAME_KEY, name.trim().slice(0, 18));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedColor(): string {
  try {
    const saved = localStorage.getItem(STORAGE_COLOR_KEY);
    if (saved && /^#[0-9a-fA-F]{6}$/.test(saved)) return saved;
  } catch {
    // ignore storage errors
  }
  return '#ee796e';
}

export function saveColor(color: string): void {
  try {
    localStorage.setItem(STORAGE_COLOR_KEY, color);
  } catch {
    // ignore storage errors
  }
}

export function loadSavedAvatarType(): AvatarType {
  try {
    const saved = localStorage.getItem(STORAGE_AVATAR_KEY);
    if (saved === 'girl' || saved === 'boy') return saved;
  } catch {
    // ignore storage errors
  }
  return 'boy';
}

export function saveAvatarType(type: AvatarType): void {
  try {
    localStorage.setItem(STORAGE_AVATAR_KEY, type);
  } catch {
    // ignore storage errors
  }
}

export function loadSupabaseCredentials(): SupabaseCredentials | null {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envPub = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim();
  const envAnon = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  const envKey = envPub || envAnon;
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey };
  }
  try {
    const url = localStorage.getItem(STORAGE_SUPA_URL_KEY)?.trim();
    const anonKey = localStorage.getItem(STORAGE_SUPA_KEY_KEY)?.trim();
    if (url && anonKey) return { url, anonKey };
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveSupabaseCredentials(creds: SupabaseCredentials | null): void {
  try {
    if (!creds) {
      localStorage.removeItem(STORAGE_SUPA_URL_KEY);
      localStorage.removeItem(STORAGE_SUPA_KEY_KEY);
    } else {
      localStorage.setItem(STORAGE_SUPA_URL_KEY, creds.url.trim());
      localStorage.setItem(STORAGE_SUPA_KEY_KEY, creds.anonKey.trim());
    }
  } catch {
    // ignore storage errors
  }
}

export function buildInviteUrl(roomCode: string, mode: 'p2p' | 'supabase' | 'local'): string {
  const url = new URL(window.location.href);
  url.searchParams.set('room', sanitizeRoomCode(roomCode));
  url.searchParams.set('mode', mode);
  return url.toString();
}
