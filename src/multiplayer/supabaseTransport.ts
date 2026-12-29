import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type {
  NetPacket,
  PlayerIdentity,
  RealtimeTransport,
  SupabaseCredentials,
  TransportCallbacks,
} from './types';

/**
 * Reliable global internet transport using Supabase Realtime Broadcast + Presence (Free Tier).
 * Works across Wi-Fi, 4G/5G cellular CGNAT, and corporate firewalls with zero database tables needed.
 */
export class SupabaseTransport implements RealtimeTransport {
  public readonly mode = 'supabase' as const;
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private localIdentity: PlayerIdentity | null = null;
  private readonly creds: SupabaseCredentials;
  private readonly callbacks: TransportCallbacks;

  constructor(creds: SupabaseCredentials, callbacks: TransportCallbacks) {
    this.creds = creds;
    this.callbacks = callbacks;
  }

  public async connect(roomCode: string, local: PlayerIdentity): Promise<void> {
    this.localIdentity = local;
    this.callbacks.onStatus('connecting', 'Connecting to Supabase Realtime…');

    try {
      const { createClient } = await import('@supabase/supabase-js');
      const client = createClient(this.creds.url, this.creds.anonKey, {
        realtime: {
          params: {
            eventsPerSecond: 15,
          },
        },
      });
      this.client = client;

      const channel = client.channel(`olp-island-${roomCode.toLowerCase()}`, {
        config: {
          broadcast: { self: false, ack: false },
          presence: { key: local.id },
        },
      });
      this.channel = channel;

      channel.on('broadcast', { event: 'pkt' }, (msg) => {
        const packet = msg.payload as NetPacket;
        if (!packet || typeof packet !== 'object') return;
        if (packet.kind === 'leave') {
          this.callbacks.onPeerLeave(packet.payload.senderId);
        } else {
          this.callbacks.onPacket(packet);
        }
      });

      channel.on('presence', { event: 'leave' }, ({ key }) => {
        if (key && key !== local.id) {
          this.callbacks.onPeerLeave(key);
        }
      });

      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            id: local.id,
            name: local.name,
            color: local.color,
            joinedAt: Date.now(),
          });
          this.callbacks.onStatus('connected', 'Connected via Supabase Realtime');
          this.send({ kind: 'hello', payload: local });
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          this.callbacks.onStatus(
            'error',
            'Supabase connection failed. Check your Project URL & anon key.',
          );
        }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      this.callbacks.onStatus('error', `Supabase error: ${msg}`);
    }
  }

  public send(packet: NetPacket): void {
    if (!this.channel) return;
    void this.channel.send({
      type: 'broadcast',
      event: 'pkt',
      payload: packet,
    });
  }

  public disconnect(): void {
    if (this.localIdentity && this.channel) {
      this.send({ kind: 'leave', payload: { senderId: this.localIdentity.id } });
    }
    if (this.channel && this.client) {
      void this.client.removeChannel(this.channel);
    }
    this.channel = null;
    this.client = null;
  }
}
