import type { AvatarType, EmoteType, PlayerNetState, RemotePlayerRecord } from './types';

/**
 * Shared zero-re-render mutable multiplayer state read directly inside R3F useFrame loops.
 */
class MultiplayerStore {
  public readonly remotes = new Map<string, RemotePlayerRecord>();
  public localEmote: { type: EmoteType; expiresAt: number } | null = null;
  public localBubble: { text: string; expiresAt: number } | null = null;
  public localName = 'Traveler';
  public localColor = '#ee796e';
  public localAvatarType: AvatarType = 'boy';

  // Active hand-holding pair (id of partner, plus deterministic side assignment)
  public handHoldPartnerId: string | null = null;
  public handHoldSide: 'left' | 'right' = 'right';

  private listeners = new Set<() => void>();
  public version = 0;

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  public notify(): void {
    this.version += 1;
    for (const fn of this.listeners) {
      fn();
    }
  }

  public upsertState(state: PlayerNetState): void {
    const existing = this.remotes.get(state.id);
    if (existing) {
      existing.state = state;
      existing.lastSeen = Date.now();
    } else {
      this.remotes.set(state.id, {
        state,
        lastSeen: Date.now(),
      });
      this.notify();
    }
  }

  public setRemoteEmote(senderId: string, type: EmoteType): void {
    const rec = this.remotes.get(senderId);
    if (!rec) return;
    if (type === 'propose' && rec.state.avatarType === 'girl') return;
    rec.activeEmote = { type, expiresAt: Date.now() + (type === 'propose' ? 6500 : 3400) };
    this.notify();
  }

  public setRemoteBubble(senderId: string, text: string): void {
    const rec = this.remotes.get(senderId);
    if (!rec) return;
    rec.activeBubble = { text, expiresAt: Date.now() + 6500 };
    this.notify();
  }

  public setHandHold(partnerId: string | null, side: 'left' | 'right' = 'right'): void {
    this.handHoldPartnerId = partnerId;
    this.handHoldSide = side;
    this.notify();
  }

  public removeRemote(peerId: string): boolean {
    const deleted = this.remotes.delete(peerId);
    if (this.handHoldPartnerId === peerId) {
      this.handHoldPartnerId = null;
    }
    if (deleted) this.notify();
    return deleted;
  }

  public clearRemotes(): void {
    if (this.remotes.size === 0 && !this.handHoldPartnerId) return;
    this.remotes.clear();
    this.handHoldPartnerId = null;
    this.notify();
  }

  public pruneStale(maxAgeMs = 15000): boolean {
    const now = Date.now();
    let changed = false;
    for (const [id, rec] of this.remotes.entries()) {
      if (now - rec.lastSeen > maxAgeMs) {
        this.remotes.delete(id);
        if (this.handHoldPartnerId === id) {
          this.handHoldPartnerId = null;
        }
        changed = true;
      }
    }
    if (changed) this.notify();
    return changed;
  }
}

export const multiplayerStore = new MultiplayerStore();
