import type { DataConnection, Peer } from 'peerjs';
import type { NetPacket, PlayerIdentity, RealtimeTransport, TransportCallbacks } from './types';

const STUN_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

function makeHostId(roomCode: string): string {
  const safe = roomCode.toLowerCase().replace(/[^a-z0-9-]/g, '');
  return `olp-paradise-v1-${safe}-host`;
}

/**
 * Zero-account cross-device internet transport using free open-source PeerJS (WebRTC + STUN).
 * The first player in a room automatically becomes the lightweight relay host; if the room host
 * already exists, the peer seamlessly connects as a guest.
 */
export class PeerTransport implements RealtimeTransport {
  public readonly mode = 'p2p' as const;
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private guestConns = new Map<string, DataConnection>();
  private connToPlayerId = new Map<string, string>();
  private isHostNode = false;
  private localIdentity: PlayerIdentity | null = null;
  private destroyed = false;
  private readonly callbacks: TransportCallbacks;

  constructor(callbacks: TransportCallbacks) {
    this.callbacks = callbacks;
  }

  public async connect(roomCode: string, local: PlayerIdentity, preferHost: boolean): Promise<void> {
    this.destroyed = false;
    this.localIdentity = local;
    this.callbacks.onStatus('connecting', preferHost ? 'Creating P2P room…' : 'Joining P2P room…');

    const { default: PeerCtor } = await import('peerjs');
    if (this.destroyed) return;

    const hostId = makeHostId(roomCode);

    if (preferHost) {
      await this.startAsHost(PeerCtor, hostId, roomCode, local);
    } else {
      await this.startAsGuest(PeerCtor, hostId, local);
    }
  }

  private async startAsHost(
    PeerCtor: typeof Peer,
    hostId: string,
    roomCode: string,
    local: PlayerIdentity,
  ): Promise<void> {
    this.isHostNode = true;
    const peer = new PeerCtor(hostId, {
      debug: 0,
      config: STUN_CONFIG,
    });
    this.peer = peer;

    let fellBack = false;

    peer.on('open', () => {
      if (this.destroyed) return;
      this.callbacks.onStatus('connected', `Room ready · Share ${roomCode}`);
    });

    peer.on('connection', (conn) => {
      this.attachGuestConnection(conn);
    });

    peer.on('error', (err) => {
      if (this.destroyed) return;
      if (err.type === 'unavailable-id' && !fellBack) {
        // Another device already created this room — seamlessly join it as a guest!
        fellBack = true;
        peer.destroy();
        this.peer = null;
        this.isHostNode = false;
        void this.startAsGuest(PeerCtor, hostId, local);
        return;
      }
      this.callbacks.onStatus(
        'error',
        `P2P error (${err.type}). Try Supabase Cloud Relay if one device uses strict mobile data.`,
      );
    });

    peer.on('disconnected', () => {
      if (!this.destroyed) {
        try {
          peer.reconnect();
        } catch {
          // ignore
        }
      }
    });
  }

  private attachGuestConnection(conn: DataConnection): void {
    this.guestConns.set(conn.peer, conn);

    conn.on('open', () => {
      if (this.destroyed) return;
      if (this.localIdentity) {
        conn.send({ kind: 'hello', payload: this.localIdentity } satisfies NetPacket);
      }
    });

    conn.on('data', (raw) => {
      const packet = raw as NetPacket;
      if (!packet || typeof packet !== 'object') return;

      const senderPlayerId = this.extractPlayerId(packet);
      if (senderPlayerId) {
        this.connToPlayerId.set(conn.peer, senderPlayerId);
      }

      if (packet.kind === 'leave') {
        this.callbacks.onPeerLeave(packet.payload.senderId);
      } else {
        this.callbacks.onPacket(packet);
      }

      // Relay to every other connected guest in the room
      for (const [peerId, other] of this.guestConns.entries()) {
        if (peerId !== conn.peer && other.open) {
          other.send(packet);
        }
      }
    });

    const cleanup = () => {
      this.guestConns.delete(conn.peer);
      const pid = this.connToPlayerId.get(conn.peer);
      this.connToPlayerId.delete(conn.peer);
      if (pid) {
        this.callbacks.onPeerLeave(pid);
        for (const other of this.guestConns.values()) {
          if (other.open) {
            other.send({ kind: 'leave', payload: { senderId: pid } } satisfies NetPacket);
          }
        }
      }
    };

    conn.on('close', cleanup);
    conn.on('error', cleanup);
  }

  private async startAsGuest(
    PeerCtor: typeof Peer,
    hostId: string,
    local: PlayerIdentity,
  ): Promise<void> {
    this.isHostNode = false;
    this.callbacks.onStatus('connecting', 'Connecting to room host…');

    const peer = new PeerCtor({
      debug: 0,
      config: STUN_CONFIG,
    });
    this.peer = peer;

    const timeout = window.setTimeout(() => {
      if (!this.destroyed && (!this.hostConn || !this.hostConn.open)) {
        this.callbacks.onStatus(
          'error',
          'Could not reach room host. Ask them to create/keep the room open, or switch to Cloud Relay (Supabase).',
        );
      }
    }, 12000);

    peer.on('open', () => {
      if (this.destroyed) return;
      const conn = peer.connect(hostId, { reliable: true });
      this.hostConn = conn;

      conn.on('open', () => {
        window.clearTimeout(timeout);
        if (this.destroyed) return;
        this.callbacks.onStatus('connected', 'Connected to island room (P2P)');
        conn.send({ kind: 'hello', payload: local } satisfies NetPacket);
      });

      conn.on('data', (raw) => {
        const packet = raw as NetPacket;
        if (!packet || typeof packet !== 'object') return;
        const senderPlayerId = this.extractPlayerId(packet);
        if (senderPlayerId && senderPlayerId === this.localIdentity?.id) return;

        if (packet.kind === 'leave') {
          this.callbacks.onPeerLeave(packet.payload.senderId);
        } else {
          this.callbacks.onPacket(packet);
        }
      });

      conn.on('close', () => {
        window.clearTimeout(timeout);
        if (!this.destroyed) {
          this.callbacks.onStatus('error', 'Room host disconnected.');
        }
      });

      conn.on('error', () => {
        window.clearTimeout(timeout);
        if (!this.destroyed) {
          this.callbacks.onStatus(
            'error',
            'Direct P2P blocked by network NAT. Switch to Cloud Relay (Supabase) for mobile data.',
          );
        }
      });
    });

    peer.on('error', (err) => {
      window.clearTimeout(timeout);
      if (this.destroyed) return;
      if (err.type === 'peer-unavailable') {
        this.callbacks.onStatus('error', 'Room not found yet. Have your friend click Create Room first!');
      } else {
        this.callbacks.onStatus('error', `P2P signaling error (${err.type}).`);
      }
    });
  }

  private extractPlayerId(packet: NetPacket): string | null {
    switch (packet.kind) {
      case 'state':
      case 'hello':
        return packet.payload.id;
      case 'chat':
      case 'emote':
      case 'leave':
        return packet.payload.senderId;
      default:
        return null;
    }
  }

  public send(packet: NetPacket): void {
    if (this.isHostNode) {
      for (const conn of this.guestConns.values()) {
        if (conn.open) {
          conn.send(packet);
        }
      }
    } else if (this.hostConn && this.hostConn.open) {
      this.hostConn.send(packet);
    }
  }

  public disconnect(): void {
    this.destroyed = true;
    if (this.localIdentity) {
      this.send({ kind: 'leave', payload: { senderId: this.localIdentity.id } });
    }
    this.hostConn?.close();
    this.hostConn = null;
    for (const conn of this.guestConns.values()) {
      conn.close();
    }
    this.guestConns.clear();
    this.connToPlayerId.clear();
    this.peer?.destroy();
    this.peer = null;
  }
}
