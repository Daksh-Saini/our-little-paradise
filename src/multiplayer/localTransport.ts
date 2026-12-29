import type { NetPacket, PlayerIdentity, RealtimeTransport, TransportCallbacks } from './types';

/**
 * Zero-setup same-device multi-tab transport using the standard BroadcastChannel API.
 * Great for side-by-side local testing and instant offline demos.
 */
export class LocalTabTransport implements RealtimeTransport {
  public readonly mode = 'local' as const;
  private channel: BroadcastChannel | null = null;
  private localId = '';
  private readonly callbacks: TransportCallbacks;

  constructor(callbacks: TransportCallbacks) {
    this.callbacks = callbacks;
  }

  public async connect(roomCode: string, local: PlayerIdentity): Promise<void> {
    if (typeof BroadcastChannel === 'undefined') {
      this.callbacks.onStatus('error', 'BroadcastChannel is not supported in this browser.');
      return;
    }

    this.localId = local.id;
    this.callbacks.onStatus('connecting', 'Opening local tab channel…');

    const ch = new BroadcastChannel(`olp-local-room-${roomCode.toLowerCase()}`);
    this.channel = ch;

    ch.onmessage = (event: MessageEvent<NetPacket>) => {
      const packet = event.data;
      if (!packet || typeof packet !== 'object') return;
      if (packet.kind === 'leave') {
        if (packet.payload.senderId !== this.localId) {
          this.callbacks.onPeerLeave(packet.payload.senderId);
        }
        return;
      }
      if (packet.kind === 'state' && packet.payload.id === this.localId) return;
      if (packet.kind === 'hello' && packet.payload.id === this.localId) return;
      if ((packet.kind === 'chat' || packet.kind === 'emote') && packet.payload.senderId === this.localId) {
        return;
      }
      this.callbacks.onPacket(packet);
    };

    this.callbacks.onStatus('connected', 'Synced across open browser tabs');
    this.send({ kind: 'hello', payload: local });
  }

  public send(packet: NetPacket): void {
    this.channel?.postMessage(packet);
  }

  public disconnect(): void {
    if (this.channel && this.localId) {
      this.channel.postMessage({ kind: 'leave', payload: { senderId: this.localId } } satisfies NetPacket);
    }
    this.channel?.close();
    this.channel = null;
  }
}
